// Fase 15: oversiktsfanen – gjør nå og ett tall per fane.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Oversikt: låses opp etter to måneder (fase 51)', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  assert.ok(!s.ui.unlocked.oversikt, 'ikke fra start');
  for (var d = 0; d < 61; d++) { T.run(w, s, 1); w.Advisor.unlockTabs(s); }
  assert.ok(s.ui.unlocked.oversikt, 'etter to måneder');
  assert.ok(s.ui.unlocked.oversikt > 60, 'ikke før: dag ' + s.ui.unlocked.oversikt);
  var days = ['marked', 'ansatte', 'oversikt'].map(function (t) { return s.ui.unlocked[t]; }).filter(Boolean);
  assert.equal(days.length, new Set(days).size, 'ulike dager: ' + days);
});

test('Oversikt: gjør nå gir maks tre, det som haster først, ett per emne', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  ['oversikt', 'marked', 'ansatte', 'konsern', 'privat'].forEach(function (t) { s.ui.unlocked[t] = 1; });
  w.Engine.addBill(s, 'other', 'Testregning', 5000, s.day - 1);
  s.bills[s.bills.length - 1].overdue = true;
  s.adminBacklog = 99; s.person.stress = 95;
  var list = w.Advisor.todo(s, 3);
  assert.ok(list.length <= 3 && list.length > 0);
  assert.equal(list[0].tone, 'bad', 'det som haster står først');
  var topics = list.map(function (x) { return x.topic; }).filter(Boolean);
  assert.equal(topics.length, new Set(topics).size, 'ingen emner to ganger: ' + topics.join());
  list.forEach(function (x) { assert.ok(!x.action || s.ui.unlocked[x.action.tab], 'peker bare til åpne faner'); });
});

test('Oversikt: ett tall per åpen fane, med tone fra rådet', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e7;
  w.DevTools.apply(s, 'unlock');
  w.DevTools.apply(s, 'subsidiary', null, w.rand);
  T.run(w, s, 40);
  var figs = w.Advisor.tabFigures(s);
  assert.equal(figs.map(function (f) { return f.tab; }).join(), 'drift,marked,ansatte,konsern,finans,privat,logg');
  figs.forEach(function (f) { assert.ok(f.value && !/NaN|undefined/.test(f.value), f.tab + ': ' + f.value); });
  s.subsidiaries.forEach(function (x) { x.management = 'none'; });
  var k = w.Advisor.tabFigures(s).filter(function (f) { return f.tab === 'konsern'; })[0];
  assert.equal(k.tone, 'warn');
  assert.ok(/uten leder/.test(k.value), k.value);
});

test('Oversikt: Drift gir bare råd om hjemmebedriften når oversikten finnes', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.person.stress = 80;   // rådet om stress peker til Privat
  s.ui.unlocked.privat = 1;
  assert.equal(w.Advisor.headStatus(s, 'drift').topic, 'stress', 'uten oversikt: det viktigste for hele spillet');
  s.ui.unlocked.oversikt = 1;
  var st = w.Advisor.headStatus(s, 'drift');
  assert.ok(st.topic !== 'stress' && (!st.action || st.action.tab === 'drift'), JSON.stringify(st));
});

test('Fanemerker: antall og hvor det første som venter, ligger', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e7;
  w.DevTools.apply(s, 'subsidiary', null, w.rand);
  w.DevTools.apply(s, 'subsidiary', null, w.rand);
  s.subsidiaries.forEach(function (x) { x.management = 'none'; });
  w.Engine.addBill(s, 'other', 'Testregning', 5000, s.day - 1);
  s.bills[s.bills.length - 1].overdue = true;
  var c = w.Advisor.tabCounts(s);
  assert.equal(c.konsern.n, 2);
  assert.equal(c.konsern.focus, 'directors');
  assert.ok(c.drift.n >= 1);
  assert.equal(c.drift.focus, 'cashflow', 'regningen først');
  assert.ok(!c.ansatte, 'ingenting i Ansatte');
});
