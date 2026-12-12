// Ytelsestest for spillmotoren: et stort konsern sent i spillet.
// Kjør med:  node tests/perf.js
// Måler hvor lang tid én spilldag tar. På 20x har spillet 125 ms per dag, men én dag bør ta
// langt under 5 ms så det er plass til å tegne skjermen og ikke hakker.
'use strict';
var T = require('./run');

function bigEmpire(w, subs) {
  var s = w.Engine.newGame('kaffebar', 'Storkonsern', 'Test');
  var rand = w.rand;
  w.DevTools.apply(s, 'unlock');
  s.money = 1e9;
  var sectors = Object.keys(w.Config.sectors);
  var markets = w.Config.markets.map(function (m) { return m.id; });
  for (var i = 0; i < subs; i++) {
    w.Group.establish(s, sectors[i % sectors.length], markets[i % markets.length]);
    var sub = s.subsidiaries[s.subsidiaries.length - 1];
    sub.level = 1 + (i % 12);
    sub.management = 'director';
    sub.director = { id: 1000 + i, name: 'Direktør ' + i, skill: 3, personality: 'lojal', salary: 20000 };
  }
  for (var e = 0; e < 12; e++) { if (s.candidates.length) w.Staff.hire(s, s.candidates[0].id); else w.Staff.refreshCandidates(s, rand); }
  s.lastMonthProfit = 2e6;
  w.Stock.ipo(s, 0.3);
  // Fase 30: forsikring, stiftelse og kredittvurdering er med i målingen.
  w.Config.insurance.types.forEach(function (t) { w.Insurance.setActive(s, t.id, true); });
  s.personalWealth = 5e7;
  w.Charity.fund(s, 2e7, 'helse');
  return s;
}

function now() { return Number(process.hrtime.bigint()) / 1e6; }

function measure(label, subs, days, bySystem) {
  var w = T.world({ seed: 5 });
  var s = bigEmpire(w, subs);
  // Varm opp
  T.run(w, s, 30);
  var t0 = process.hrtime.bigint();
  T.run(w, s, days);
  var ms = Number(process.hrtime.bigint() - t0) / 1e6;
  // Fase 113: tid per steg i Engine.SYSTEMS (egen runde, så målingen ikke gjør tallet over tregere)
  var sysLine = null;
  if (bySystem) {
    w.Engine.startTiming(now);
    T.run(w, s, days);
    var tm = w.Engine.stopTiming(), total = Object.keys(tm).reduce(function (a, k) { return a + tm[k]; }, 0);
    var top = Object.keys(tm).sort(function (a, b) { return tm[b] - tm[a]; }).slice(0, bySystem);
    sysLine = ('    Tid per steg (' + label.toLowerCase() + ', ' + days + ' dager): ' + top.map(function (k) {
      return k + ' ' + (tm[k] / days).toFixed(3) + ' ms (' + Math.round(tm[k] / total * 100) + ' %)'; }).join(', '));
  }
  var per = ms / days;
  var t1 = process.hrtime.bigint();
  var json = w.Save.wrap ? w.Save.wrap(s) : JSON.stringify(s);
  var saveMs = Number(process.hrtime.bigint() - t1) / 1e6;
  console.log('  ' + label + ': ' + subs + ' datterselskaper, ' + days + ' dager på ' + ms.toFixed(0) + ' ms = ' +
    per.toFixed(3) + ' ms per dag, lagring ' + Math.round(json.length / 1024) + ' kB på ' + saveMs.toFixed(1) + ' ms' +
    (s.gameOver ? ' (spillet sluttet: ' + s.gameOverKind + ')' : ''));
  if (sysLine) console.log(sysLine);
  return per;
}

console.log('Ytelse i spillmotoren:');
measure('Lite', 0, 360);
measure('Middels', 10, 360);
var big = measure('Stort', 40, 360);
var huge = measure('Enormt', 100, 360, 6);
console.log(big < 5 && huge < 10 ? '\nOK – godt innenfor budsjettet.' : '\nFOR TREGT – se på hva som tar tid.');
