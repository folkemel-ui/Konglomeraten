// Megaprosjekter: store engangskjøp med varig effekt (Config.megaprojects).
// Effektene leses av andre moduler via faktorene under.
var Projects = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };

  function list() { return Config.megaprojects; }
  function find(id) { return list().find(function (p) { return p.id === id; }); }
  function has(state, id) { return !!(state.megaprojects && state.megaprojects[id]); }
  // Fase 29: prosjektene tar tid å bygge. state.megaBuilding = { id: { start, end } }.
  function building(state, id) { return (state.megaBuilding || {})[id] || null; }
  function progress(state, id) {
    var b = building(state, id);
    if (!b) return has(state, id) ? 1 : 0;
    return Math.max(0, Math.min(1, (state.day - b.start) / Math.max(1, b.end - b.start)));
  }
  function daysLeft(state, id) { var b = building(state, id); return b ? Math.max(0, b.end - state.day) : 0; }

  function canBuild(state, id) {
    var p = find(id);
    return !!p && !has(state, id) && !building(state, id) && state.money >= p.cost;
  }

  // Betaler alt med en gang; effekten kommer når bygget står ferdig.
  function build(state, id) {
    if (!canBuild(state, id)) return false;
    var p = find(id);
    state.money -= p.cost;
    if (!state.megaBuilding) state.megaBuilding = {};
    state.megaBuilding[id] = { start: state.day, end: state.day + (p.days || 60) };
    Engine.log(state, 'info', '🏗️ Byggingen av ' + p.label.toLowerCase() + ' har startet (' + fmt(p.cost) + ', ' + (p.days || 60) + ' dager).');
    return true;
  }

  function finish(state, id) {
    var p = find(id);
    if (!p || has(state, id)) return false;
    if (state.megaBuilding) delete state.megaBuilding[id];
    state.megaprojects[id] = state.day;
    if (id === 'hovedkontor') {
      Marketing.changeReputation(state, 10);
      Personal.changeRep(state, 10);
    }
    Engine.log(state, 'good', '🏗️ ' + p.label + ' står ferdig! ' + p.text);
    Timeline.add(state, '🏗️', p.label + ' sto ferdig.', { key: 'mega:' + id });
    return true;
  }

  function tick(state) {
    Object.keys(state.megaBuilding || {}).forEach(function (id) {
      if (state.day >= state.megaBuilding[id].end) finish(state, id);
    });
  }

  // ---------- Effekter ----------
  function valuationFactor(state) { return (has(state, 'hovedkontor') ? 1.1 : 1) * (has(state, 'skyskraper') ? 1.15 : 1); }
  // Fase 22
  function directorBonus(state) { return state && has(state, 'akademi') ? 0.06 : 0; }
  function adminFactor(state) { return has(state, 'datasenter') ? 0.6 : 1; }
  function foreignFactor(state, sub) { return sub.market !== 'norge' && has(state, 'havn') ? 1.08 : 1; }
  function rentIncome(state) { return has(state, 'skyskraper') ? 1500000 : 0; }
  function subRevenueFactor(state) { return has(state, 'forskning') ? 1.1 : 1; }
  function unitCostFactor(state) { return has(state, 'logistikk') ? 0.8 : 1; }
  function subVarCostFactor(state) { return has(state, 'logistikk') ? 0.95 : 1; }
  function campaignCostFactor(state) { return has(state, 'mediehus') ? 0.5 : 1; }
  function brandDecayFactor(state) { return has(state, 'mediehus') ? 0.5 : 1; }
  function keepsWealthTogether(state) { return has(state, 'stiftelse'); }

  return {
    list: list, find: find, has: has, canBuild: canBuild, build: build, building: building, progress: progress, daysLeft: daysLeft, finish: finish, tick: tick,
    valuationFactor: valuationFactor, subRevenueFactor: subRevenueFactor, unitCostFactor: unitCostFactor,
    subVarCostFactor: subVarCostFactor, campaignCostFactor: campaignCostFactor, brandDecayFactor: brandDecayFactor,
    keepsWealthTogether: keepsWealthTogether, directorBonus: directorBonus, adminFactor: adminFactor, foreignFactor: foreignFactor, rentIncome: rentIncome
  };
})();
