// Fase 109: sluttspillet – når kassa er mye større enn det spillet kan bruke. Hvor mye den har vokst,
// om den ligger stille (mange års resultat), de store målene som er igjen, og utbytte til deg selv.
var Endgame = (function () {
  function cfg() { return Config.endgame; }
  // Store beløp kort («14,3 mrd. kr»), som UIKit.fmt (logikken bruker ikke UIKit).
  function fmt(n) {
    var a = Math.abs(n), s = n < 0 ? '−' : '';
    if (a >= 1e9) return s + Engine.num(Math.round(a / 1e8) / 10) + ' mrd. kr';
    if (a >= 1e6) return s + Engine.num(Math.round(a / 1e5) / 10) + ' mill. kr';
    return Engine.formatMoney(n);
  }

  // Resultatet siste 12 måneder (null før det finnes 6 måneder å regne på).
  function yearProfit(state) {
    var mh = state.monthHistory || [];
    if (mh.length < 6) return null;
    var last = mh.slice(-12), sum = last.reduce(function (a, m) { return a + (m.profit || 0); }, 0);
    return Math.round(sum * 12 / last.length);
  }
  // Hvor mange års resultat kassa er (null uten overskudd).
  function cashYears(state) {
    var y = yearProfit(state);
    return y && y > 0 ? state.money / y : null;
  }
  function idle(state) {
    var y = cashYears(state);
    return state.money >= cfg().minCash && y !== null && y >= cfg().idleYears;
  }
  // Kassa nå mot for 12 måneder siden (eller den eldste måneden som finnes).
  function cashGrowth(state) {
    var mh = state.monthHistory || [];
    if (mh.length < 2) return null;
    var i = Math.max(0, mh.length - 13), before = mh[i].cash, months = mh.length - 1 - i;
    var change = state.money - before;
    return { before: before, now: state.money, change: change, months: months, pct: before > 0 ? change / before : null };
  }

  // ---------- Utbytte til deg selv ----------
  function reserve(state) { return Math.max(0, (yearProfit(state) || 0) * cfg().reserveYears); }
  function ownerPlan(state, share) {
    var spare = Math.max(0, state.money - reserve(state));
    var amount = Math.floor(spare * share / 1e6) * 1e6, tax = Math.round(amount * cfg().dividendTax);
    var problem = state.stock && state.stock.listed ? 'Konsernet er på børs: utbytte går til alle aksjonærene (se Børs)'
      : amount <= 0 ? 'Kassa trengs i driften: ' + cfg().reserveYears + ' års resultat (' + fmt(reserve(state)) + ') blir stående'
      : null;
    return { share: share, amount: amount, tax: tax, yours: amount - tax, reserve: reserve(state), problem: problem };
  }
  function ownerDividend(state, share) {
    var p = ownerPlan(state, share);
    if (p.problem) return false;
    state.money -= p.amount;
    Wallet.add(state, p.yours, 'utbytte');
    state.ownerPaid = (state.ownerPaid || 0) + p.amount;
    Engine.inArea('privat', function () {
      Engine.log(state, 'good', 'Utbytte til deg: ' + fmt(p.amount) + ' fra kassa, ' + fmt(p.yours) + ' etter skatt i privat formue.');
    });
    return true;
  }

  // ---------- De store målene ----------
  // Hvert mål: { id, icon, title, text, cost, can, tab, focus, go }. Det som er gjort eller ikke finnes, er ikke med.
  function rivalGoal(state) {
    if (typeof Rivals === 'undefined') return null;
    var plans = Rivals.active(state).map(function (r) { return { r: r, p: Rivals.takeoverPlan(state, r.id) }; });
    if (!plans.length) return null;
    // Det største konsernet du kan kjøpe nå; ellers det billigste (med grunnen til at det ikke går).
    var ok = plans.filter(function (x) { return !x.p.problem; }).sort(function (a, b) { return b.p.price - a.p.price; });
    var best = ok[0] || plans.sort(function (a, b) { return a.p.price - b.p.price; })[0];
    return { id: 'rival', icon: best.r.icon || '🏢', title: 'Kjøp ' + best.r.name, cost: best.p.price, can: !best.p.problem,
      text: best.p.problem ? best.p.problem + '.' : 'Hele konsernet for ' + fmt(best.p.price) + ', med selskapene og utbyttet.',
      tab: 'konsern', focus: 'ranking', go: 'Til rangeringen' };
  }
  function cityGoal(state) {
    if (state.newCity) return null;   // bygges eller er ferdig
    if (!NewCity.unlocked(state)) {
      var left = Projects.list().filter(function (x) { return !Projects.has(state, x.id) && !Projects.building(state, x.id); });
      if (!left.length) return null;   // de siste bygges nå
      var p = left.slice().sort(function (a, b) { return a.cost - b.cost; })[0];
      return { id: 'mega', icon: '🏗', title: 'Megaprosjektene', cost: p.cost, can: state.money >= p.cost,
        text: (Config.megaprojects.length - left.length) + ' av ' + Config.megaprojects.length + ' er bygd. Når alle står, kan du bygge en ny by. Neste: ' + p.label.toLowerCase() + '.',
        tab: 'konsern', focus: 'megaprojects', go: 'Til megaprosjektene' };
    }
    var cheapest = NewCity.sites().map(function (s) { return NewCity.budget(s.id); }).sort(function (a, b) { return a - b; })[0];
    return { id: 'city', icon: '🏙', title: 'Bygg en ny by', cost: cheapest, can: state.money >= NewCity.stageCost(NewCity.sites()[0].id, 0),
      text: 'Fra bunnen, i fem etapper over rundt fire år. Budsjettet er fra ' + fmt(cheapest) + '.',
      tab: 'konsern', focus: 'newcity-card', go: 'Til den nye byen' };
  }
  function marsGoal(state) {
    if (!Focus.on(state, 'space') || !state.space) return null;
    if (Mars.open(state)) {
      if (Mars.subs(state).length || Mars.orders(state).length) return null;
      var best = Mars.fits().sort(function (a, b) { return b.fit - a.fit; })[0], cost = Group.setupCost(best.id, 'mars');
      return { id: 'mars', icon: '🔴', title: 'Et selskap på Mars', cost: cost, can: state.money >= cost,
        text: 'Kolonistene betaler mye. ' + best.label + ' passer best der.', tab: 'konsern', focus: 'mars-inset', go: 'Til Mars' };
    }
    if (!Space.founded(state)) return null;
    return { id: 'mars-reach', icon: '🚀', title: 'Mars som marked', cost: null, can: true,
      text: 'Når kolonien har landet, kan konsernet starte selskaper på Mars.', tab: 'konsern', focus: 'space', go: 'Til romselskapet' };
  }
  function flagshipGoal(state) {
    var cand = state.subsidiaries.filter(Group.canFlagship);
    if (!cand.length) return null;
    var cost = Math.min.apply(null, cand.map(Group.flagshipCost));
    return { id: 'flagship', icon: '⭐', title: 'Flaggskip', cost: cost, can: state.money >= cost,
      text: cand.length + (cand.length === 1 ? ' selskap' : ' selskaper') + ' på nivå 20 kan bli flaggskip. Dyrt, og gir lite, men det synes.',
      tab: 'konsern', focus: 'subsidiaries', go: 'Til selskapene' };
  }
  function dividendGoal(state) {
    if (state.stock && state.stock.listed) {
      var d = Stock.dividendPlan(state);
      return { id: 'dividend', icon: '💰', title: 'Utbytte til aksjonærene', cost: d.amount, can: !d.problem,
        text: 'Din del er ' + fmt(d.yours) + ', til privat formue.', tab: 'konsern', focus: 'stock-panel', go: 'Til børsen' };
    }
    var o = ownerPlan(state, cfg().dividendShares[1]);
    return { id: 'dividend', icon: '💰', title: 'Utbytte til deg selv', cost: o.amount, can: !o.problem,
      text: o.problem ? o.problem + '.' : 'Ta ut ' + fmt(o.amount) + ' og få ' + fmt(o.yours) + ' etter skatt til privat formue.',
      tab: 'finans', focus: 'owner-div', go: 'Til utbyttet' };
  }
  function goals(state) {
    return [cityGoal(state), rivalGoal(state), marsGoal(state), flagshipGoal(state), dividendGoal(state)].filter(Boolean);
  }
  // Det neste store målet: det første du har råd til, ellers det første på listen.
  function next(state) {
    var list = goals(state);
    return list.filter(function (g) { return g.can && g.id !== 'dividend'; })[0] || list.filter(function (g) { return g.id !== 'dividend'; })[0] || list[0] || null;
  }
  // Rådet når kassa ligger stille.
  function advice(state) {
    if (!idle(state)) return null;
    var n = next(state);
    if (!n) return null;
    var years = Math.floor(cashYears(state));
    return { topic: 'idle-cash', tone: 'good', text: 'Kassa er ' + fmt(state.money) + ', mer enn ' + years + ' års resultat, og ligger stille. Neste store mål: ' +
      n.title.charAt(0).toLowerCase() + n.title.slice(1) + (n.cost ? ' (' + fmt(n.cost) + ')' : '') + '.', action: { label: n.go, tab: n.tab, focus: n.focus } };
  }
  function show(state) { return state.money >= cfg().minCash && (state.monthHistory || []).length >= 6; }

  return { yearProfit: yearProfit, cashYears: cashYears, idle: idle, cashGrowth: cashGrowth, reserve: reserve,
    ownerPlan: ownerPlan, ownerDividend: ownerDividend, fmt: fmt, goals: goals, next: next, advice: advice, show: show };
})();
