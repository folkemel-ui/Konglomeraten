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

  // Fase 65: hvorfor «Bygg» er grå.
  function buildProblem(state, id) {
    var p = find(id);
    if (!p) return 'Finnes ikke';
    if (has(state, id)) return 'Bygget';
    if (building(state, id)) return 'Bygges nå';
    if (state.money < p.cost) return 'Mangler ' + Engine.formatMoney(p.cost - state.money);
    return null;
  }

  // Fase 65: nytten i kroner med dagens tall. Er prosjektet bygget, er det effekten det gir nå.
  // value = mer i selskapsverdi, monthly = mer resultat i måneden, hours = timer papirarbeid spart per dag,
  // applies = { n, total } for prosjekter som bare gjelder noen selskaper, payback = måneder (bare fra monthly).
  function lastCosts(state) {
    var m = state.monthHistory && state.monthHistory[state.monthHistory.length - 1];
    return (m && m.costs) || {};
  }
  function subsGain(state, pick, gainOf) {
    var n = 0, monthly = 0, ml = Config.monthLength;
    state.subsidiaries.forEach(function (sub) {
      if (!pick(sub)) return;
      n += 1;
      var e = Group.expected(state, sub), rev = e.revenue * ml, margin = 1 - Group.varCostRate(state, sub);
      monthly += gainOf(sub, rev, margin);
    });
    return { n: n, monthly: monthly };
  }
  function gain(state, id) {
    var p = find(id);
    if (!p) return null;
    var built = has(state, id), V = Engine.operatingValue(state), total = state.subsidiaries.length;
    var g = { value: 0, monthly: 0, hours: 0, applies: null, heir: null };
    // Fra en faktor f: hva den gir (bygget: allerede med i tallet, så x − x/f; ellers x·(f − 1)).
    var by = function (x, f) { return built ? x - x / f : x * (f - 1); };
    if (id === 'hovedkontor') g.value = by(V, 1.1);
    else if (id === 'skyskraper') { g.value = by(V, 1.15); g.monthly = 1500000; }
    else if (id === 'forskning') {
      var fo = subsGain(state, function () { return true; }, function (s, rev, m) { return by(rev, 1.1) * m; });
      g.monthly = fo.monthly; g.applies = { n: fo.n, total: total };
    } else if (id === 'havn') {
      var hv = subsGain(state, function (s) { return s.market !== 'norge'; }, function (s, rev, m) { return by(rev, 1.08) * m; });
      g.monthly = hv.monthly; g.applies = { n: hv.n, total: total };
    } else if (id === 'akademi') {
      var ak = subsGain(state, function (s) { return s.management === 'director' && s.director; }, function (s, rev, m) {
        return rev * 0.06 / Group.managementFactor(s, state) * m;
      });
      g.monthly = ak.monthly; g.applies = { n: ak.n, total: total };
    } else if (id === 'logistikk') {
      var home = (lastCosts(state).varer || 0);
      var lg = subsGain(state, function () { return true; }, function (s, rev) {
        var vc = rev * Group.varCostRate(state, s);
        return built ? vc / 0.95 * 0.05 : vc * 0.05;
      });
      g.monthly = (built ? home / 0.8 * 0.2 : home * 0.2) + lg.monthly;
    } else if (id === 'mediehus') {
      var mk = lastCosts(state).markedsforing || 0;
      g.monthly = built ? mk : mk * 0.5;
    } else if (id === 'datasenter') {
      var adm = Engine.adminNeeded(state);
      g.hours = built ? adm / 0.6 * 0.4 : adm * 0.4;
    } else if (id === 'stiftelse') {
      var kids = state.person && state.person.children ? state.person.children.length : 0;
      g.heir = { children: kids, extra: kids > 1 ? Math.round(state.personalWealth * (1 - 1 / kids)) : 0 };
    }
    g.value = Math.round(g.value); g.monthly = Math.round(g.monthly); g.hours = Math.round(g.hours * 10) / 10;
    g.payback = g.monthly > 0 ? p.cost / g.monthly : null;
    // Poeng til sorteringen «passer best»: fem års resultat pluss verdien, per krone.
    g.fit = (g.monthly * 60 + g.value) / p.cost;
    return g;
  }

  // Betaler alt med en gang; effekten kommer når bygget står ferdig.
  function build(state, id) {
    if (!canBuild(state, id)) return false;
    var p = find(id);
    state.money -= p.cost;
    Engine.addInvest(state, p.cost);   // fase 70: med i måneden, men ikke i driftsresultatet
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
    buildProblem: buildProblem, gain: gain,
    list: list, find: find, has: has, canBuild: canBuild, build: build, building: building, progress: progress, daysLeft: daysLeft, finish: finish, tick: tick,
    valuationFactor: valuationFactor, subRevenueFactor: subRevenueFactor, unitCostFactor: unitCostFactor,
    subVarCostFactor: subVarCostFactor, campaignCostFactor: campaignCostFactor, brandDecayFactor: brandDecayFactor,
    keepsWealthTogether: keepsWealthTogether, directorBonus: directorBonus, adminFactor: adminFactor, foreignFactor: foreignFactor, rentIncome: rentIncome
  };
})();
// Fase 144: faktorene modulen melder inn (Engine.addFactor)
Engine.addFactor('subRevenue', 'projects', Projects.subRevenueFactor, { order: 80, label: 'Megaprosjekter', same: true });
Engine.addFactor('subRevenue', 'port', Projects.foreignFactor, { order: 100, label: 'Containerhavn' });   // fase 22
Engine.addFactor('subVarCost', 'projects', Projects.subVarCostFactor, { order: 10, label: 'Megaprosjekter', same: true });
Engine.addFactor('homeCost', 'projects', Projects.unitCostFactor, { order: 20, label: 'Megaprosjekter' });
