// Produktutvikling: nye produkter og bedre kvalitet. Ett prosjekt om gangen (state.research).
// Ren logikk. Effektene leses av Engine.expectedDemand via demandFactor og priceFactor.
var Products = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.products; }

  function list(state) { return cfg()[state.industry] || []; }
  function find(state, id) { return list(state).find(function (p) { return p.id === id; }); }
  function has(state, id) { return !!state.research.done[id]; }
  function busy(state) { return !!state.research.current; }

  function qualityCost(state) {
    return Math.round(cfg().qualityBaseCost * Math.pow(cfg().qualityCostGrowth, state.research.qualityLevel) / 1000) * 1000;
  }

  // Hvorfor noe ikke kan startes (null = kan startes). id 'quality' = kvalitetsforbedring.
  function problem(state, id) {
    if (busy(state)) return 'Du utvikler allerede noe';
    if (id === 'quality') {
      if (state.research.qualityLevel >= cfg().qualityMaxLevel) return 'Høyeste kvalitet er nådd';
      return state.money >= qualityCost(state) ? null : 'Ikke nok penger';
    }
    var p = find(state, id);
    if (!p) return 'Ukjent produkt';
    if (has(state, id)) return 'Allerede utviklet';
    return state.money >= p.cost ? null : 'Ikke nok penger';
  }

  function label(state, id) { return id === 'quality' ? 'Bedre kvalitet' : find(state, id).label; }

  function start(state, id) {
    if (problem(state, id)) return false;
    var cost = id === 'quality' ? qualityCost(state) : find(state, id).cost;
    var days = id === 'quality' ? cfg().qualityDays : find(state, id).days;
    state.money -= cost;
    Engine.addInvest(state, cost);   // fase 70
    state.research.current = { id: id, daysLeft: days, days: days };
    Engine.log(state, 'info', '🔬 Du startet utviklingen av ' + label(state, id).toLowerCase() + ' (' + fmt(cost) + ', ' + days + ' dager).');
    return true;
  }

  function effectText(p) {
    var parts = [];
    if (p.demand) parts.push('+' + Math.round(p.demand * 100) + ' % kunder');
    if (p.price) parts.push('godtar ' + Math.round(p.price * 100) + ' % høyere pris');
    return parts.join(', ');
  }

  function tick(state) {
    var c = state.research.current;
    if (!c) return;
    c.daysLeft -= 1;
    if (c.daysLeft > 0) return;
    state.research.current = null;
    if (c.id === 'quality') {
      state.research.qualityLevel += 1;
      Engine.log(state, 'good', '🔬 Kvaliteten er forbedret (nivå ' + state.research.qualityLevel + '): +' +
        Math.round(cfg().qualityStep * 100) + ' % kunder.');
    } else {
      state.research.done[c.id] = state.day;
      var p = find(state, c.id);
      Engine.log(state, 'good', '🚀 ' + p.label + ' er lansert! ' + Engine.capitalize(effectText(p)) + '.');
    }
  }

  // ---------- Effekter ----------
  function demandFactor(state) {
    var f = 1 + state.research.qualityLevel * cfg().qualityStep;
    list(state).forEach(function (p) { if (has(state, p.id)) f *= 1 + p.demand; });
    return f * GroupRD.homeFactor(state);   // fase 21: konsernets forskning i samme bransje
  }

  // Ganges med referanseprisen: kundene godtar høyere pris.
  function priceFactor(state) {
    var f = 1;
    list(state).forEach(function (p) { if (has(state, p.id)) f *= 1 + p.price; });
    return f;
  }

  return {
    list: list, find: find, has: has, busy: busy, problem: problem, start: start, tick: tick, label: label,
    qualityCost: qualityCost, effectText: effectText, demandFactor: demandFactor, priceFactor: priceFactor
  };
})();
// Fase 144: faktorene modulen melder inn (Engine.addFactor)
Engine.addFactor('demand', 'products', Products.demandFactor, { order: 10, label: 'Produktene' });
