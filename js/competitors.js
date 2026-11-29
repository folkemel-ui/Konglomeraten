// AI-konkurrenter med ulike strategier: lavpris (priskrig), premium og oppkjøper (fiendtlig oppkjøp).
var Competitors = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.competitors; }

  function active(state) { return state.competitors; }

  function strategy(c) { return cfg().strategies[c.strategy]; }

  // Hvor stor andel av kundene dine en konkurrent tar.
  function steal(state, c) {
    var ourPrice = Math.max(1, state.business.price);
    var ourRep = Math.max(5, state.reputation);
    var s = c.size * cfg().stealPerSize *
      Math.pow(ourPrice / Math.max(1, c.price), cfg().priceSensitivity) *
      Math.sqrt(c.reputation / ourRep);
    if (c.campaignDays > 0) s *= 1.3;
    s /= 1 + state.brand / cfg().brandProtection; // lojale kunder går ikke så lett til andre
    return Math.min(cfg().maxSteal, s);
  }

  function demandMult(state) {
    return state.competitors.reduce(function (m, c) { return m * (1 - steal(state, c)); }, 1);
  }

  // Konkurrentens antatte salg per dag.
  function customers(state, c) {
    var b = Engine.industry(state);
    var d = c.size * b.baseDemand * 0.8 * Math.pow(b.referencePrice / Math.max(1, c.price), b.elasticity);
    var vsUs = Math.pow(c.price / Math.max(1, state.business.price), -0.5);
    return d * Math.max(0.5, Math.min(1.5, vsUs));
  }

  function marketShare(state) {
    var ours = Engine.expectedDemand(state);
    var theirs = state.competitors.reduce(function (s, c) { return s + customers(state, c); }, 0);
    return ours / Math.max(1, ours + theirs);
  }

  function spawn(state, key, suffix) {
    var b = Engine.industry(state);
    var st = cfg().strategies[key];
    var c = {
      id: state.nextId++, strategy: key, name: b.competitorNames[key] + (suffix || ''),
      price: Math.round(b.referencePrice * st.priceFactor), reputation: st.reputation, size: st.size,
      cash: st.cash, campaignDays: 0, aggressiveDays: 0, monthProfit: 0, priceWarLogged: false
    };
    state.competitors.push(c);
    var what = { lavpris: 'og lover de laveste prisene i byen', premium: 'og satser på kvalitet og høye priser', holding: 'og har mye penger i ryggen' }[key];
    Engine.log(state, key === 'premium' && state.day <= 1 ? 'info' : 'warn', 'Ny konkurrent: ' + c.name + ' har åpnet ' + what + '.');
  }

  function stepToward(value, target, maxStep) {
    if (Math.abs(target - value) <= maxStep) return target;
    return value + (target > value ? maxStep : -maxStep);
  }

  function tick(state, rand) {
    var b = Engine.industry(state);
    var c = cfg();

    // Nye konkurrenter etablerer seg
    Object.keys(c.entryDays).forEach(function (key) {
      var exists = state.competitors.some(function (x) { return x.strategy === key; });
      if (!exists && state.competitors.length < c.maxCount && state.day >= state.competitorNext[key]) {
        spawn(state, key, state.competitorEntries[key] ? ' (ny eier)' : '');
        state.competitorEntries[key] = (state.competitorEntries[key] || 0) + 1;
      }
    });

    state.competitors.forEach(function (comp) {
      var st = strategy(comp);
      if (comp.campaignDays > 0) comp.campaignDays -= 1;
      if (comp.aggressiveDays > 0) comp.aggressiveDays -= 1;

      // Prisstrategi (justeres hver tredje dag)
      if (state.day % 3 === 0) {
        var ref = b.referencePrice;
        var floor = b.unitCost * 1.1;
        var target;
        if (comp.strategy === 'lavpris') {
          target = Math.min(ref * st.priceFactor, state.business.price * 0.95);
        } else if (comp.strategy === 'premium') {
          target = ref * st.priceFactor;
        } else {
          target = comp.aggressiveDays > 0 ? state.business.price * 0.85 : (ref + state.business.price) / 2;
        }
        target = Math.max(floor, target);
        comp.price = Math.round(stepToward(comp.price, target, Math.max(1, comp.price * 0.05)));
        if (comp.strategy === 'lavpris' && comp.price < ref * 0.72 && !comp.priceWarLogged) {
          comp.priceWarLogged = true;
          Engine.log(state, 'bad', 'Priskrig! ' + comp.name + ' selger nå til ' + fmt(comp.price) + ' for å knuse deg.');
        }
      }

      // Omdømme og kampanjer
      comp.reputation += (st.reputation - comp.reputation) * 0.01;
      if (comp.strategy === 'premium' && state.reputation > comp.reputation + 5 && comp.campaignDays === 0 && comp.cash > 20000) {
        comp.cash -= 20000;
        comp.campaignDays = 30;
        comp.reputation = Math.min(100, comp.reputation + 5);
        Engine.log(state, 'warn', comp.name + ' starter en stor reklamekampanje for å ta igjen omdømmet ditt.');
      }

      // Økonomi
      var sold = customers(state, comp);
      var fixed = comp.size * b.baseDemand * 0.8 * (b.referencePrice - b.unitCost) * c.fixedCostShare;
      var profit = sold * (comp.price - b.unitCost) - fixed;
      if (comp.strategy === 'holding') profit += 400 * comp.size; // inntekter fra andre selskaper i gruppen
      comp.cash += profit;
      comp.monthProfit += profit;
    });

    // Månedlig vekst eller tilbakegang
    if (state.day % Config.monthLength === 0) {
      state.competitors.forEach(function (comp) {
        comp.size = Math.max(0.3, Math.min(c.maxSize, comp.size * (comp.monthProfit > 0 ? c.growth : c.decline)));
        comp.monthProfit = 0;
      });
    }

    // Konkurs hos konkurrenter
    state.competitors = state.competitors.filter(function (comp) {
      if (comp.cash >= 0) return true;
      Engine.log(state, 'good', comp.name + ' har gått konkurs! Kundene deres leter etter et nytt sted å handle.');
      state.stats.competitorsBeaten = (state.stats.competitorsBeaten || 0) + 1;
      state.competitorNext[comp.strategy] = state.day + c.reentryDays;
      return false;
    });

    // Fiendtlig oppkjøp
    if (state.day % Config.monthLength === 15 && state.day >= 180) {
      var holding = state.competitors.find(function (x) { return x.strategy === 'holding'; });
      var pending = state.decisions.some(function (d) { return d.type === 'takeover'; });
      if (holding && !pending && rand() < c.takeoverChancePerMonth) {
        var offer = Math.round(Engine.valuation(state) * c.takeoverPremium / 1000) * 1000;
        if (holding.cash >= offer) offerTakeover(state, holding, offer);
      }
    }
  }

  function buybackCost(state) {
    return Math.round((50.1 - state.ownership) / 100 * Engine.valuation(state) * 1.5 / 1000) * 1000;
  }

  function offerTakeover(state, holding, offer) {
    var yours = Math.round(offer * state.ownership / 100);
    var choices = [{ id: 'sell', label: 'Selg selskapet', hint: 'Spillet er over. Du får ' + fmt(yours) + ' for din andel.' }];
    var text = holding.name + ' vil kjøpe hele ' + state.business.name + ' for ' + fmt(offer) + '.';
    if (state.ownership > 50) {
      choices.push({ id: 'refuse', label: 'Nei – jeg bygger videre', hint: holding.name + ' kan svare med priskrig.' });
    } else {
      var cost = buybackCost(state);
      text += ' Investorene dine eier over halvparten og vil selge. Du kan bare stoppe det ved å kjøpe tilbake nok aksjer til å få flertall.';
      choices.push({ id: 'buyback', label: 'Kjøp tilbake aksjer (' + fmt(cost) + ')',
        hint: state.money >= cost ? 'Du får 50,1 % og kontrollen tilbake.' : 'Du har ikke råd – da blir selskapet solgt.' });
    }
    Engine.addDecision(state, 'takeover', {
      title: 'Fiendtlig oppkjøp!', text: text, choices: choices,
      data: { competitorId: holding.id, offer: offer }
    });
  }

  function resolveTakeover(state, choice, data) {
    var holding = state.competitors.find(function (x) { return x.id === data.competitorId; });
    var name = holding ? holding.name : 'Oppkjøperen';
    if (choice === 'refuse') {
      if (holding) holding.aggressiveDays = 60;
      Engine.log(state, 'warn', 'Du sa nei til ' + name + '. De svarer med å kutte prisene sine kraftig de neste 60 dagene.');
      return;
    }
    if (choice === 'buyback') {
      var cost = buybackCost(state);
      if (state.money >= cost) {
        state.money -= cost;
        state.ownership = 50.1;
        if (holding) holding.aggressiveDays = 60;
        Engine.log(state, 'good', 'Du kjøpte tilbake aksjer for ' + fmt(cost) + ' og har kontrollen igjen.');
        return;
      }
    }
    var yours = Math.round(data.offer * state.ownership / 100);
    Engine.endGame(state, 'sold', state.business.name + ' ble solgt til ' + name + ' for ' + fmt(data.offer) +
      '. Din andel på ' + Engine.formatPercent(state.ownership) + ' ga deg ' + fmt(yours) + '.');
  }

  return {
    steal: steal, demandMult: demandMult, customers: customers, marketShare: marketShare,
    tick: tick, resolveTakeover: resolveTakeover, strategy: strategy, offerTakeover: offerTakeover
  };
})();
