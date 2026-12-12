// Fase 115: kredittvurderingen regner marginen av driftsresultatet, så en investering betalt kontant ikke er et tap.
var T = require('./run');
var test = T.test, assert = T.assert;

function profitPart(w, s) { return w.Credit.calc(s).parts.find(function (p) { return p.id === 'profit'; }); }

test('Kreditt 115: en stor investering endrer ikke resultatdelen', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  T.run(w, s, 120);
  var before = profitPart(w, s).points;
  // Neste måned: en investering på ti ganger omsetningen, betalt kontant.
  s.money += 50e6;
  var start = s.day;
  for (var i = 0; i < 31 && Engine_day(w, s) !== w.Config.monthLength; i++) w.Engine.tick(s, w.rand);
  assert.equal(Engine_day(w, s), w.Config.monthLength, 'siste dag i måneden');
  var rev = s.month.revenue;
  w.Engine.addInvest(s, Math.max(1e6, rev * 10));
  s.money -= Math.max(1e6, rev * 10);
  w.Engine.tick(s, w.rand);   // månedsslutt
  var m = s.monthHistory[s.monthHistory.length - 1];
  assert.above(m.invest, 0, 'måneden har investeringen');
  assert.below(m.profit, 0, 'hele resultatet er i minus');
  var after = profitPart(w, s);
  assert.ok(after.points >= before - 3, 'resultatdelen faller ikke: ' + before + ' → ' + after.points + ' (dag ' + start + ')');
  assert.ok(after.points >= 0, 'ingen minuspoeng for en investering: ' + after.points);
});

test('Kreditt 115: gamle måneder uten operating bruker profit', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.monthHistory = [{ revenue: 100000, profit: -20000 }, { revenue: 100000, profit: -20000 }];
  assert.below(profitPart(w, s).points, 0);
  s.monthHistory.forEach(function (m) { m.operating = 20000; });
  assert.above(profitPart(w, s).points, 0);
});

function Engine_day(w, s) { return w.Engine.calendar(s.day).dayOfMonth; }
