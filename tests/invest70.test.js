// Fase 70: investeringer er ikke driftskostnad.
var T = require('./run');
var test = T.test, assert = T.assert;

function rich(w) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 5e9;
  s.day = 30;
  s.month.revenue = 1e6; s.month.cost = 4e5;
  return s;
}

test('Fase 70: investeringer føres for seg og er med i kostnadene', function () {
  var w = T.world();
  var s = rich(w);
  w.Engine.addInvest(s, 3e5);
  assert.equal(s.month.costs.investering, 3e5);
  assert.equal(s.month.cost, 7e5);
  assert.equal(s.month.invest, 3e5);
  assert.equal(w.Engine.monthOperating(s), 6e5);
});

test('Fase 70: romdeler, megaprosjekter og produktutvikling er investeringer', function () {
  var w = T.world();
  var s = rich(w);
  var p = w.Projects.find('hovedkontor');
  w.Projects.build(s, 'hovedkontor');
  assert.equal(s.month.invest, p.cost);
  w.Space.found(s);
  assert.above(s.month.invest, p.cost);
  assert.equal(s.month.costs.utvikling || 0, 0, 'ingen av dem er «utvikling» lenger');
});

test('Fase 70: en måned med store investeringer gir ikke lavere verdi eller dårligere kvartal', function () {
  var w = T.world();
  var a = rich(w), b = rich(w);
  w.Engine.addInvest(b, 5e8);   // bare i regnskapet: kassa er lik i begge, så bare resultatet skiller
  w.Engine.tick(a, w.rand); w.Engine.tick(b, w.rand);
  assert.below(b.lastMonthProfit, a.lastMonthProfit - 4e8, 'resultatet tar med investeringen');
  // Investeringen trekkes fra skatten, så driftsresultatet blir minst like godt (ikke 500 mill. lavere)
  assert.ok(b.lastMonthOperating >= a.lastMonthOperating - 1e5, b.lastMonthOperating + ' mot ' + a.lastMonthOperating);
  assert.ok(w.Engine.operatingValue(b) >= w.Engine.operatingValue(a) - 2e6);
  var m = b.monthHistory[b.monthHistory.length - 1];
  assert.equal(m.invest, 5e8);
  assert.equal(m.operating, m.profit + 5e8);
});

test('Fase 70: månedsrapporten har investeringene og driftsresultatet', function () {
  var w = T.world();
  var s = rich(w);
  w.Engine.addInvest(s, 2e6);
  w.Engine.tick(s, w.rand);
  var r = w.Advisor.monthReport(s);
  assert.equal(r.invest, 2e6);
  assert.equal(r.operating, r.profit + 2e6);
  var inv = r.costs.list.find(function (c) { return c.id === 'investering'; });
  assert.ok(inv && !inv.grew, 'investeringen står i kostnadene, men markeres ikke som økning');
});

test('Fase 70: gamle lagringer uten driftsresultat bruker resultatet', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.lastMonthProfit = 1e5; delete s.lastMonthOperating;
  s.day = 65; s.monthHistory = [{ endDay: 30, profit: 3e5 }];
  assert.equal(w.Engine.avgProfit(s), 2e5);
});

test('Fase 70: lånegrensen og kredittvurderingen ser hele resultatet', function () {
  var w = T.world();
  var a = rich(w), b = rich(w);
  a.money = b.money = 0;
  w.Engine.addInvest(b, 5e6);
  w.Engine.tick(a, w.rand); w.Engine.tick(b, w.rand);
  assert.ok(w.Engine.operatingValue(b) >= w.Engine.operatingValue(a) - 1e5, 'verdien straffes ikke');
  assert.below(w.Engine.creditValue(b), w.Engine.creditValue(a), 'banken ser investeringen');
  assert.ok(w.Engine.maxDebt(b) <= w.Engine.maxDebt(a));
});
