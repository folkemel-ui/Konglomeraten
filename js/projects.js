// Megaprosjekter: store engangskjøp med varig effekt (Config.megaprojects).
// Effektene leses av andre moduler via faktorene under.
var Projects = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };

  function list() { return Config.megaprojects; }
  function find(id) { return list().find(function (p) { return p.id === id; }); }
  function has(state, id) { return !!(state.megaprojects && state.megaprojects[id]); }

  function canBuild(state, id) {
    var p = find(id);
    return !!p && !has(state, id) && state.money >= p.cost;
  }

  function build(state, id) {
    if (!canBuild(state, id)) return false;
    var p = find(id);
    state.money -= p.cost;
    state.megaprojects[id] = state.day;
    if (id === 'hovedkontor') {
      Marketing.changeReputation(state, 10);
      Personal.changeRep(state, 10);
    }
    Engine.log(state, 'good', '🏗️ ' + p.label + ' er ferdig (' + fmt(p.cost) + '). ' + p.text);
    Timeline.add(state, '🏗️', p.label + ' sto ferdig.', { key: 'mega:' + id });
    return true;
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
    list: list, find: find, has: has, canBuild: canBuild, build: build,
    valuationFactor: valuationFactor, subRevenueFactor: subRevenueFactor, unitCostFactor: unitCostFactor,
    subVarCostFactor: subVarCostFactor, campaignCostFactor: campaignCostFactor, brandDecayFactor: brandDecayFactor,
    keepsWealthTogether: keepsWealthTogether, directorBonus: directorBonus, adminFactor: adminFactor, foreignFactor: foreignFactor, rentIncome: rentIncome
  };
})();
