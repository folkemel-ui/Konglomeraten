// Fase 19: bedre månedsrapport – kostnader per kategori, konsernet for seg, privatlinje, grupperte hendelser,
// stemning og rekorder.
var T = require('./run');
var test = T.test, assert = T.assert;

function untilMonthEnd(w, s) {
  do { T.run(w, s, 1); } while (!w.Advisor.monthJustEnded(s) && !s.gameOver);
}

test('Rapport: kostnadene deles opp og summerer til totalen', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  untilMonthEnd(w, s);
  var m = s.monthHistory[s.monthHistory.length - 1];
  var sum = Object.keys(m.costs).reduce(function (a, k) { return a + m.costs[k]; }, 0);
  assert.ok(Math.abs(sum - m.cost) <= Object.keys(m.costs).length, 'kategoriene (' + sum + ') = totalen (' + m.cost + ')');
  var ids = w.Config.costCategories.map(function (c) { return c.id; });
  Object.keys(m.costs).forEach(function (k) { assert.ok(ids.indexOf(k) >= 0, 'kjent kategori: ' + k); });
  assert.ok(m.costs.husleie > 0, 'husleie er med');
  var r = w.Advisor.monthReport(s);
  assert.ok(r.costs && r.costs.list.length > 0);
  assert.ok(Math.abs(r.costs.list.reduce(function (a, c) { return a + c.share; }, 0) - 1) < 1e-9, 'andelene blir 100 %');
});

test('Rapport: kostnaden som økte mest blir markert', function () {
  var w = T.world();
  var c = w.Config.costCategories;
  var prev = { endDay: 30, profit: 1000, costs: { lonn: 10000, husleie: 5000 } };
  var m = { endDay: 60, profit: 500, costs: { lonn: 30000, husleie: 5200 } };
  var s = w.Engine.newGame('kaffebar');
  s.monthHistory = [prev, m];
  var r = w.Advisor.monthReport(s);
  assert.equal(r.costs.grew, 'lonn');
  m.costs.lonn = 10500;   // liten økning: ingen markering
  r = w.Advisor.monthReport(s);
  assert.equal(r.costs.grew, null);
  assert.ok(c.length >= 8);
});

test('Rapport: hjemmebedriften og datterselskapene hver for seg', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 5e6;
  w.DevTools.apply(s, 'unlock');
  assert.ok(w.Group.establish(s, 'kaffebar', 'sverige'));
  untilMonthEnd(w, s);
  var m = s.monthHistory[s.monthHistory.length - 1];
  assert.ok(m.subRevenue > 0, 'datterselskapet hadde inntekt');
  var r = w.Advisor.monthReport(s);
  assert.ok(r.split, 'delt opp');
  assert.equal(r.split.home.revenue + r.split.group.revenue, r.revenue);
  assert.equal(r.split.home.cost + r.split.group.cost, r.cost);
  assert.equal(r.split.count, 1);
  // Uten datterselskaper: ingen deling
  var s2 = w.Engine.newGame('kaffebar');
  untilMonthEnd(w, s2);
  assert.equal(w.Advisor.monthReport(s2).split, null);
});

test('Rapport: stemning etter resultatet', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  function mood(profit, prevProfit, records) {
    s.monthHistory = [{ endDay: 30, profit: prevProfit, revenue: 1, cost: 1 }, { endDay: 60, profit: profit, revenue: 1, cost: 1, records: records || [] }];
    return w.Advisor.monthReport(s).mood.id;
  }
  assert.equal(mood(100, 50, ['bestProfit']), 'record');
  assert.equal(mood(100, -50, ['firstProfit']), 'first');
  assert.equal(mood(-100, -50), 'heavy');
  assert.equal(mood(-100, 50), 'loss');
  assert.equal(mood(130, 100), 'good');
  assert.equal(mood(70, 100), 'weaker');
  assert.equal(mood(100, 100), 'steady');
  assert.equal(mood(10, -100), 'turn');
});

test('Rapport: rekorder krever noe å slå', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  assert.equal(JSON.stringify(s.records), JSON.stringify({ hadProfit: false, bestProfit: 0, bestRevenue: 0 }));
  var seen = {};
  for (var mth = 0; mth < 18 && !s.gameOver; mth++) {
    untilMonthEnd(w, s);
    var m = s.monthHistory[s.monthHistory.length - 1];
    (m.records || []).forEach(function (id) { seen[id] = (seen[id] || 0) + 1; });
    if (mth === 0) assert.ok((m.records || []).indexOf('bestRevenue') < 0, 'første måned er ingen omsetningsrekord');
  }
  assert.ok(!seen.firstProfit || seen.firstProfit === 1, 'første overskudd skjer bare én gang');
  assert.ok(s.records.bestRevenue >= Math.max.apply(null, s.monthHistory.map(function (x) { return x.revenue; })));
  // Gamle lagringer: rekordene hentes fra historikken
  var old = JSON.parse(JSON.stringify(s));
  delete old.records;
  w.Engine.ensureFields(old);
  assert.equal(old.records.bestRevenue, Math.max.apply(null, old.monthHistory.map(function (x) { return x.revenue; })));
});

test('Rapport: hendelsene grupperes etter område', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e6;
  w.Engine.inArea('ansatte', function () { w.Engine.log(s, 'good', 'Ansatt-test'); });
  w.Engine.inArea('privat', function () { w.Engine.log(s, 'bad', 'Privat-test'); });
  w.Engine.log(s, 'good', 'Drift-test');
  assert.equal(s.log[0].area, undefined, 'drift lagres uten område');
  assert.equal(s.log[2].area, 'ansatte');
  s.monthHistory = [{ profit: 1, revenue: 1, cost: 0, endDay: s.day + 1 }];
  var r = w.Advisor.monthReport(s);
  var ids = r.groups.map(function (g) { return g.id; });
  assert.equal(ids.join(','), 'drift,ansatte,privat');
  assert.ok(r.events.length <= 5);
  // inArea setter området tilbake, også ved feil
  try { w.Engine.inArea('konsern', function () { throw new Error('x'); }); } catch (e) { /* forventet */ }
  w.Engine.log(s, 'good', 'Etterpå');
  assert.equal(s.log[0].area, undefined);
});

test('Rapport: privatlinje med lønn, formue, investeringer og stress', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  assert.equal(w.Advisor.monthReport({ monthHistory: [], log: [] }), null);
  s.ui.unlocked.privat = 1;
  s.personalWealth = 2e6;
  w.Investments.deposit(s, 1e6, 'indeks');
  untilMonthEnd(w, s);
  untilMonthEnd(w, s);
  var r = w.Advisor.monthReport(s);
  assert.ok(r.personal, 'privatlinjen vises');
  assert.ok(typeof r.personal.invest === 'number', 'avkastning denne måneden');
  assert.ok(r.personal.stress >= 0);
  s.ui.unlocked.privat = 0;
  assert.equal(w.Advisor.monthReport(s).personal, null);
  T.noNaN(r, 'rapport');
});

test('Fase 20: månedshistorikken har gjeld, verdi, ansatte og formue, og datterselskapene har resultat per måned', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 5e6;
  w.DevTools.apply(s, 'unlock');
  w.Engine.takeLoan(s, 10000, 'bank');
  assert.ok(w.Group.establish(s, 'kaffebar', 'sverige'));
  for (var i = 0; i < 14; i++) untilMonthEnd(w, s);
  var m = s.monthHistory[s.monthHistory.length - 1];
  ['debt', 'valuation', 'employees', 'netWorth'].forEach(function (k) { assert.ok(typeof m[k] === 'number' && isFinite(m[k]), k); });
  var sub = s.subsidiaries[0];
  assert.equal(sub.profitHistory.length, 12, 'høyst 12 måneder');
  assert.equal(sub.profitHistory[11], Math.round(sub.lastMonthProfit));
});
