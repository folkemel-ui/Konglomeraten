// Fase 64: børsen – store valg med tydelige følger.
var T = require('./run');
var test = T.test, assert = T.assert;

function listed(w, share) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 5e6;
  w.Group.establish(s, 'kaffebar', 'sverige');
  w.Group.establish(s, 'bakeri', 'danmark');
  s.lastMonthProfit = 300000;
  return s;
}

test('Fase 64: notering – planen stemmer med det som skjer', function () {
  var w = T.world();
  var s = listed(w);
  var plan = w.Stock.ipoPlan(s, 0.3), money = s.money;
  assert.near(plan.ownershipAfter, 70, 0.001);
  assert.equal(plan.canBeFired, false);
  assert.equal(plan.growth, w.Config.stock.expectedGrowth);
  assert.equal(plan.limit, w.Config.stock.pressureLimit);
  assert.ok(w.Stock.ipo(s, 0.3));
  assert.equal(s.money - money, plan.raised);
  T.noNaN(plan);
  // Selger du nok, kan du bli sparket
  var s2 = listed(w);
  s2.ownership = 80;
  assert.ok(w.Stock.ipoPlan(s2, 0.4).canBeFired);
});

test('Fase 64: emisjon og utbytte – planene stemmer', function () {
  var w = T.world();
  var s = listed(w);
  w.Stock.ipo(s, 0.2);
  var ip = w.Stock.issuePlan(s), money = s.money;
  assert.near(ip.ownershipAfter, 80 / 1.1, 0.001);
  assert.ok(w.Stock.issueShares(s));
  assert.equal(s.money - money, ip.raised);
  assert.near(s.ownership, ip.ownershipAfter, 0.001);
  var dp = w.Stock.dividendPlan(s), wealth = s.personalWealth;
  assert.equal(dp.problem, null);
  assert.ok(w.Stock.payDividend(s, dp.amount));
  assert.equal(s.personalWealth - wealth, dp.yours);
  s.money = 0;
  assert.ok(/^Mangler /.test(w.Stock.dividendPlan(s).problem));
});

test('Fase 64: kvartalsmålet som fremdrift', function () {
  var w = T.world();
  var s = listed(w);
  w.Stock.ipo(s, 0.3);
  var q = w.Stock.quarterProgress(s);
  assert.equal(q.target, null);   // før første rapport
  assert.equal(q.daysLeft, w.Config.stock.quarterDays);
  s.stock.lastQuarterProfit = 100000;
  s.stock.quarterProfit = 60000;
  s.month.revenue = 0; s.month.cost = 0;
  s.day += 45;   // halvveis
  q = w.Stock.quarterProgress(s);
  assert.near(q.target, 105000, 0.01);
  assert.near(q.share, 60000 / 105000, 0.001);
  assert.equal(q.daysLeft, 45);
  assert.near(q.pace, 120000, 0.01);
  assert.equal(q.onTrack, true);
  s.stock.quarterProfit = 30000;
  assert.equal(w.Stock.quarterProgress(s).onTrack, false);
  T.noNaN(w.Stock.quarterProgress(s));
});

test('Fase 64: presset sier hva det fører til', function () {
  var w = T.world();
  var s = listed(w);
  w.Stock.ipo(s, 0.3);
  var p = w.Stock.pressureNote(s);
  assert.equal(p.level, 'good');
  assert.ok(/3 bom på rad → styret krever tiltak/.test(p.text) && /over 50 %/.test(p.text), p.text);
  s.ownership = 40; s.stock.pressure = 2;
  p = w.Stock.pressureNote(s);
  assert.equal(p.level, 'warn');
  assert.ok(p.canBeFired && /kan du bli sparket/.test(p.text) && /^2 bom på rad\. 1 til → styret krever tiltak/.test(p.text), p.text);
});
