// Fase 10 grensesnitt: råd i hver fane, innføringer og historikk per år.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Råd i Marked: tomt lager haster', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.supply.rawStock = 0;
  s.supply.orders = [];
  var st = w.Advisor.tabStatus(s, 'marked');
  assert.equal(st.tone, 'bad');
  assert.equal(st.action.tab, 'marked');
});

test('Råd i Marked: varsler om Black Friday i forkant', function () {
  var w = T.world();
  var s = w.Engine.newGame('klesmerke');
  s.day = 10 * 30 + 18;   // 18. november
  var st = w.Advisor.tabStatus(s, 'marked');
  assert.ok(st && /Black Friday/.test(st.text), st && st.text);
});

test('Råd i Ansatte, Konsern og Privatliv', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.employees.push({ id: 1, name: 'Ida Lie', role: 'sales', skill: 3, salary: 5000, motivation: 20, loyalty: 50, hiredDay: 1, sickDays: 0 });
  assert.equal(w.Advisor.tabStatus(s, 'ansatte').tone, 'warn');
  assert.ok(/datterselskap/.test(w.Advisor.tabStatus(s, 'konsern').text));
  s.person.health = 20;
  assert.equal(w.Advisor.tabStatus(s, 'privat').tone, 'bad');
  assert.equal(w.Advisor.tabStatus(s, 'logg'), null, 'Logg har ingen råd');
});

test('Alle faneråd kjører uten feil gjennom et langt spill', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  for (var i = 0; i < 12; i++) {
    T.run(w, s, 30);
    ['marked', 'ansatte', 'konsern', 'privat'].forEach(function (tab) { w.Advisor.tabStatus(s, tab); });
  }
});

test('Innføring vises én gang per fane, og børs/arv kommer når de blir aktuelle', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var it = w.Advisor.intro(s, 'konsern');
  assert.equal(it.id, 'konsern');
  w.Advisor.dismissIntro(s, 'konsern');
  assert.equal(w.Advisor.intro(s, 'konsern'), null, 'børsen er ikke aktuell ennå');
  assert.equal(w.Advisor.intro(s, 'privat').id, 'privat');
  w.Advisor.dismissIntro(s, 'privat');
  s.person.startAge = 70;
  assert.equal(w.Advisor.intro(s, 'privat').id, 'arv');
});

test('Gamle lagringer slipper innføring i faner de allerede bruker', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 40);
  s.ui.unlocked.marked = 30;
  delete s.ui.intros;
  w.Engine.ensureFields(s);
  assert.equal(w.Advisor.intro(s, 'marked'), null);
});

test('Historikk per år lagres ved nyttår', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 365);
  if (s.gameOver) return;
  assert.equal(s.yearHistory.length, 1);
  var y = s.yearHistory[0];
  assert.equal(y.year, 1);
  assert.equal(y.generation, 1);
  var months = s.monthHistory.filter(function (m) { return m.endDay <= 360; });
  assert.equal(y.revenue, months.reduce(function (a, m) { return a + m.revenue; }, 0));
  var now = w.Engine.yearSnapshot(s, true);
  assert.equal(now.year, 2);
  assert.ok(now.partial);
  T.noNaN(y, 'år');
});

test('Årsrapport etter første år', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 359);
  assert.ok(!w.Advisor.yearJustEnded(s));
  T.run(w, s, 1);
  assert.ok(w.Advisor.yearJustEnded(s), 'året er slutt');
  var r = w.Advisor.yearReport(s);
  assert.equal(r.year, 1);
  assert.equal(r.prev, null);
  assert.ok(r.achievements.length > 0, 'prestasjoner i år 1');
  T.run(w, s, 1);
  assert.ok(!w.Advisor.yearJustEnded(s));
});
