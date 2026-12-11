// Fase 73: stadion hele året, fotballskole og sesongrapport.
var T = require('./run');
var test = T.test, assert = T.assert;

function owner(w, day) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.personalWealth = 5e7;
  s.money = 1e8;
  if (day) s.day = day;
  assert.ok(w.Football.buy(s, 'sentrum'), 'kjøpt');
  return s;
}

test('Fotball 73: konserter på stadion i desember–mars, ikke om sommeren', function () {
  var w = T.world();
  var s = owner(w, 1);
  s.football.account = 1e7;
  T.run(w, s, 30);                       // til og med 30. januar
  assert.ok(s.football.lastMonth.inc.arrangementer > 0, 'januar har arrangementer');
  var s2 = owner(w, 151);                // juni
  s2.football.account = 1e7;
  T.run(w, s2, 30);
  assert.ok(!s2.football.lastMonth.inc.arrangementer, 'ikke i juni');
  // Større stadion tjener mer per sete
  var F = w.Football;
  assert.above(F.eventIncomeAt(20) / F.capacityAt(20), F.eventIncomeAt(2) / F.capacityAt(2));
  var g = F.stadiumGain(s);
  assert.above(g.events, 0, 'utbyggingen gir mer fra konsertene');
});

test('Fotball 73: fotballskolen koster litt, gir omdømme og supportere over tid', function () {
  var w = T.world();
  var s = owner(w, 1), c = s.football;
  c.account = 50;
  assert.ok(/mangler/.test(w.Football.schoolProblem(s)));
  c.account = 1e7;
  var given = s.charity ? s.charity.given : 0;
  assert.ok(w.Football.setSchool(s, true));
  assert.equal(s.charity.byCause.lokal, w.Config.football.school.start);
  assert.ok(s.timeline.list.some(function (e) { return /fotballskole/.test(e.text); }));
  assert.equal(w.Football.monthlyPlan(s).cost.fotballskole, w.Football.schoolMonthly(c));
  var rep = s.reputation;
  s.day = 1 + 360;                       // et år senere: full effekt
  w.Football.monthly(s);
  assert.equal(w.Football.schoolRamp(s), 1);
  assert.above(s.reputation, rep);
  assert.equal(c.school.kids, w.Config.football.school.kids[1]);
  assert.equal(c.lastMonth.costs.fotballskole, w.Config.football.school.start + w.Football.schoolMonthly(c), 'oppstart + første måned');
  assert.above(s.charity.given, given + w.Config.football.school.start);
  assert.ok(w.Football.setSchool(s, false));
  assert.equal(w.Football.monthlyPlan(s).cost.fotballskole, 0);
});

test('Fotball 73: sesongrapporten 30. november', function () {
  var w = T.world();
  var s = owner(w, 1), c = s.football;
  c.account = 1e8; c.budget = 2e6;
  T.run(w, s, 330);
  var r = w.Football.reportDue(s);
  assert.ok(r, 'rapporten er klar på dag 330');
  assert.equal(r.year, 1);
  assert.equal(r.w + r.d + r.l, 26);
  assert.ok(r.pos >= 1 && r.pos <= 14);
  assert.ok(r.top && r.top.goals > 0, 'toppscorer');
  assert.ok(r.bigWin && r.bigWin.gf > r.bigWin.ga, 'største seier');
  assert.above(r.money.inc, 0);
  assert.ok(r.fans.start > 0 && r.fans.end > 0);
  assert.equal(r.party, r.moved === 'up' || r.trophies.length > 0);
  T.noNaN(r);
  s.ui.seasonSeen = 1;
  assert.equal(w.Football.reportDue(s), null);
  assert.equal(w.Football.report(s, 1), r);
  assert.equal(c.reports.length, 1);
});
