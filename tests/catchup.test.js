// Fase 14: «Mens du spolte» – oppsummering når spilleren setter ned farten.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Mens du spolte: ingen oppsummering etter få dager', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var start = w.Advisor.catchUpStart(s);
  T.run(w, s, 3);
  assert.equal(w.Advisor.catchUp(s, start), null);
  assert.equal(w.Advisor.catchUp(s, null), null);
});

test('Mens du spolte: viser dager, kassa og de viktigste hendelsene', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var start = w.Advisor.catchUpStart(s);
  T.run(w, s, 60);
  w.Engine.log(s, 'bad', 'Noe gikk galt.');
  var r = w.Advisor.catchUp(s, start);
  assert.ok(r);
  assert.equal(r.days, s.day - start.day);
  assert.equal(r.cards[0].label, 'Kassa');
  assert.near(r.cards[0].delta, s.money - start.money, 0.001);
  assert.ok(r.events.length > 0 && r.events.length <= 6);
  assert.ok(r.events.some(function (e) { return e.text === 'Noe gikk galt.'; }), 'dårlige hendelser kommer med');
  assert.ok(!r.events.some(function (e) { return / år \d+: /.test(e.text); }), 'månedslinjene er tatt ut');
  for (var i = 1; i < r.events.length; i++) assert.ok(r.events[i].day >= r.events[i - 1].day, 'i tidsrekkefølge');
  assert.ok(typeof r.advice === 'string' && r.advice.length);
  T.noNaN(r, 'oppsummering');
});

test('Mens du spolte: ansatte telles én gang', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e6;
  var start = w.Advisor.catchUpStart(s);
  w.Staff.hire(s, s.candidates[0].id);
  w.Staff.hire(s, s.candidates[1].id);
  T.run(w, s, 10);
  var r = w.Advisor.catchUp(s, start);
  var card = r.cards.filter(function (c) { return /Ansatte/.test(c.label); })[0];
  assert.equal(card.delta, s.employees.length - 0, 'endringen er antall nye ansatte');
  assert.equal(Number(card.value), w.Group.employeeCount(s));
});
