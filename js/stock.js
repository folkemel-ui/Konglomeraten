// Børsnotering: aksjekurs, kvartalsrapporter, aksjonærpress, utbytte og emisjon.
var Stock = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.stock; }

  function requirements(state) {
    var c = cfg();
    var value = Engine.valuation(state);
    return [
      { text: 'Selskapsverdi minst ' + fmt(c.minValuation), ok: value >= c.minValuation, now: fmt(value) },
      { text: 'Minst ' + c.minSubsidiaries + ' datterselskaper', ok: state.subsidiaries.length >= c.minSubsidiaries, now: String(state.subsidiaries.length) },
      { key: 'bills', text: 'Ingen forfalte regninger', ok: !state.bills.some(function (b) { return b.overdue; }), now: '' }
    ];
  }

  function canIpo(state) {
    return !state.stock.listed && requirements(state).every(function (r) { return r.ok; });
  }

  function marketCap(state) { return state.stock.price * state.stock.shares; }

  // Fase 29: kursen hver 3. dag (høyst 120 punkter = et år) og hendelsene som vises på grafen.
  function ensure(state) {
    var st = state.stock;
    if (!st.chart) {
      var h = st.history || [], start = state.day - h.length + 1;
      st.chart = h.map(function (p, i) { return { d: start + i, p: p }; }).filter(function (x, i) { return i % 3 === (h.length - 1) % 3; });
    }
    if (!st.events) st.events = [];
  }
  function mark(state, kind, text) {
    ensure(state);
    state.stock.events.push({ d: state.day, kind: kind, text: text });
    if (state.stock.events.length > 40) state.stock.events.shift();
  }

  function ipo(state, share) {
    if (!canIpo(state) || cfg().shareOptions.indexOf(share) < 0) return false;
    var st = state.stock;
    var value = Engine.valuation(state);
    var raised = Math.round(value * share / (1 - share) * cfg().ipoDiscount);
    var preShares = Math.round(value / cfg().startPrice);
    st.listed = true;
    st.shares = Math.round(preShares / (1 - share));
    st.price = cfg().startPrice;
    st.ipoPrice = cfg().startPrice;
    st.listedDay = state.day;
    st.nextQuarterDay = state.day + cfg().quarterDays;
    st.quarterProfit = 0;
    st.lastQuarterProfit = null;
    st.pressure = 0;
    st.history = [st.price];
    st.chart = [{ d: state.day, p: st.price }];
    st.events = [];
    mark(state, 'ipo', 'Børsnotert');
    state.money += raised;
    state.ownership = state.ownership * (1 - share);
    state.stats.ipoDay = state.day;
    Engine.log(state, 'good', '🔔 ' + state.business.name + ' er børsnotert! Du solgte ' + Math.round(share * 100) + ' % av selskapet til nye aksjonærer og hentet ' +
      fmt(raised) + '. Du eier nå ' + Engine.formatPercent(state.ownership) + '.');
    return true;
  }

  function tick(state, rand) {
    var st = state.stock;
    if (!st.listed) return;
    var fundamental = Engine.valuation(state) / st.shares;
    var drift = (fundamental / st.price - 1) * 0.02;
    st.price = Math.max(1, st.price * (1 + drift + (rand() * 2 - 1) * cfg().dailyVolatility * 1.7));
    st.history.push(Math.round(st.price * 100) / 100);
    if (st.history.length > Config.historyLength) st.history.shift();
    if (state.day % 3 === 0) {
      ensure(state);
      st.chart.push({ d: state.day, p: Math.round(st.price * 100) / 100 });
      if (st.chart.length > 120) st.chart.shift();
    }

    if (state.day % Config.monthLength === 0) st.quarterProfit += state.lastMonthProfit;
    if (state.day >= st.nextQuarterDay) quarterReport(state, rand);
  }

  function quarterTarget(st) {
    if (st.lastQuarterProfit === null) return null;
    var last = st.lastQuarterProfit;
    return last > 0 ? last * (1 + cfg().expectedGrowth) : last + Math.abs(last) * cfg().expectedGrowth + 1;
  }

  function quarterReport(state, rand) {
    var st = state.stock;
    var target = quarterTarget(st);
    var q = st.quarterProfit;
    if (target === null) {
      mark(state, 'report', 'Første kvartalsrapport: ' + fmt(q));
      Engine.log(state, 'info', 'Første kvartalsrapport: resultat ' + fmt(q) + '. Neste kvartal forventer aksjonærene minst ' +
        Math.round(cfg().expectedGrowth * 100) + ' % vekst.');
    } else if (q >= target) {
      var up = 0.08 + rand() * 0.1;
      st.price *= 1 + up;
      st.pressure = Math.max(0, st.pressure - 1);
      mark(state, 'beat', 'Kvartal over forventning: +' + Math.round(up * 100) + ' %');
      Engine.log(state, 'good', 'Kvartalsrapport: ' + fmt(q) + ' slo forventningene (' + fmt(target) + '). Aksjen steg ' + Math.round(up * 100) + ' %!');
    } else {
      var down = 0.08 + rand() * 0.14;
      st.price *= 1 - down;
      st.pressure += 1;
      mark(state, 'miss', 'Kvartal under forventning: −' + Math.round(down * 100) + ' %');
      Engine.log(state, 'bad', 'Kvartalsrapport: ' + fmt(q) + ' var under forventningene (' + fmt(target) + '). Aksjen falt ' + Math.round(down * 100) + ' %.');
      if (st.pressure >= cfg().pressureLimit) {
        if (state.ownership < 50 && st.pressure > cfg().pressureLimit) {
          Engine.endGame(state, 'fired', 'Aksjonærene har mistet tålmodigheten. Styret, der de har flertall, har sparket deg som toppsjef.');
          Engine.log(state, 'bad', 'Du er sparket av styret!');
          return;
        }
        shareholderRevolt(state);
      }
    }
    st.lastQuarterProfit = q;
    st.quarterProfit = 0;
    st.nextQuarterDay = state.day + cfg().quarterDays;
  }

  function dividendSize(state) {
    return Math.round(marketCap(state) * 0.03 / 1000) * 1000;
  }

  function shareholderRevolt(state) {
    var div = dividendSize(state);
    var choices = [
      { id: 'dividend', label: 'Betal ekstra utbytte (' + fmt(div) + ')', hint: 'Roer aksjonærene. Du får selv din andel.' },
      { id: 'cut', label: 'Selg det dårligste datterselskapet', hint: 'Viser handlekraft' },
      { id: 'promise', label: 'Lov bedre tall neste kvartal', hint: 'Ingen kostnad nå, men aksjen faller' }
    ];
    var warning = state.ownership < 50 ? ' Aksjonærene eier over halvparten. Bommer du igjen, kan de sparke deg.' : '';
    Engine.addDecision(state, 'shareholders', {
      title: 'Misfornøyde aksjonærer',
      text: 'Du har bommet på forventningene ' + state.stock.pressure + ' kvartaler på rad. Styret krever tiltak.' + warning,
      choices: choices,
      data: {}
    });
  }

  function resolveShareholders(state, choice) {
    var st = state.stock;
    if (choice === 'dividend' && payDividend(state, dividendSize(state))) {
      st.pressure = Math.max(0, st.pressure - 2);
      return;
    }
    if (choice === 'cut' && state.subsidiaries.length) {
      var worst = state.subsidiaries.slice().sort(function (a, b) { return a.lastMonthProfit - b.lastMonthProfit; })[0];
      Group.sell(state, worst.id);
      st.pressure = Math.max(0, st.pressure - 1);
      return;
    }
    st.price *= 0.95;
    Engine.log(state, 'warn', 'Du lovet bedre tall. Markedet er skeptisk, og aksjen falt 5 %.');
  }

  function payDividend(state, amount) {
    var st = state.stock;
    if (!st.listed || amount <= 0 || state.money < amount) return false;
    state.money -= amount;
    var yours = Math.round(amount * state.ownership / 100);
    state.personalWealth += yours;
    st.price *= 1 + amount / marketCap(state) * 0.5;
    st.dividendsPaid = (st.dividendsPaid || 0) + amount;
    mark(state, 'dividend', 'Utbytte ' + fmt(amount));
    Engine.log(state, 'info', 'Utbytte på ' + fmt(amount) + ' betalt til aksjonærene. Din andel: ' + fmt(yours) + '.');
    return true;
  }

  function issueShares(state) {
    var st = state.stock;
    if (!st.listed) return false;
    var newShares = Math.round(st.shares * cfg().issueShare);
    var raised = Math.round(newShares * st.price * 0.95);
    st.shares += newShares;
    state.money += raised;
    state.ownership = state.ownership / (1 + cfg().issueShare);
    st.price *= 0.97;
    mark(state, 'issue', 'Emisjon: ' + fmt(raised));
    Engine.log(state, 'info', 'Emisjon: ' + Engine.num(newShares) + ' nye aksjer ga ' + fmt(raised) + '. Du eier nå ' + Engine.formatPercent(state.ownership) + '.');
    return true;
  }

  // Fase 32: tilbakekjøp. Selskapet kjøper aksjer fra de andre aksjonærene. Du eier ikke flere aksjer,
  // men det er færre av dem, så eierandelen din og verdien per aksje stiger.
  function buybackPlan(state) {
    var st = state.stock, c = cfg();
    if (!st.listed) return null;
    var others = st.shares * (1 - state.ownership / 100);
    var keep = st.shares * c.freeFloat / 100;
    var n = Math.min(Math.round(st.shares * c.buybackShare), Math.floor(others - keep));
    if (n <= 0) return { shares: 0, cost: 0, ownership: state.ownership, problem: 'Minst ' + c.freeFloat + ' % av aksjene må være på børsen' };
    var cost = Math.round(n * st.price * (1 + c.buybackPremium));
    var mine = st.shares * state.ownership / 100;
    var plan = { shares: n, cost: cost, ownership: mine / (st.shares - n) * 100, problem: null };
    if (state.money < cost) plan.problem = 'Ikke nok penger';
    return plan;
  }

  function buyback(state) {
    var plan = buybackPlan(state);
    if (!plan || plan.problem) return false;
    var st = state.stock;
    state.money -= plan.cost;
    st.shares -= plan.shares;
    state.ownership = plan.ownership;
    st.price *= 1 + cfg().buybackBump;
    st.buybacks = (st.buybacks || 0) + plan.cost;
    mark(state, 'buyback', 'Tilbakekjøp: ' + fmt(plan.cost));
    Engine.log(state, 'good', 'Tilbakekjøp: selskapet kjøpte ' + Engine.num(plan.shares) + ' aksjer for ' + fmt(plan.cost) + '. Du eier nå ' +
      Engine.formatPercent(state.ownership) + ', og aksjen steg ' + Math.round(cfg().buybackBump * 100) + ' %.');
    return true;
  }

  return {
    buybackPlan: buybackPlan, buyback: buyback,
    requirements: requirements, canIpo: canIpo, marketCap: marketCap, ipo: ipo, tick: tick, ensure: ensure, mark: mark,
    quarterTarget: quarterTarget, dividendSize: dividendSize, payDividend: payDividend, issueShares: issueShares,
    resolveShareholders: resolveShareholders
  };
})();
