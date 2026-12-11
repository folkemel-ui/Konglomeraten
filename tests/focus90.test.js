// Fase 90: fokusmodus – systemene spilleren kan skru av (state.ui.systems).
var T = require('./run');
var test = T.test, assert = T.assert;

test('Fokus 90: alle systemer er på i et nytt spill, og valget lagres i state.ui', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  assert.equal(JSON.stringify(s.ui.systems), '{}');
  w.Focus.list().forEach(function (x) { assert.ok(w.Focus.on(s, x.id), x.id); });
  assert.ok(w.Focus.set(s, 'football', false));
  assert.ok(!w.Focus.on(s, 'football'));
  assert.ok(!w.Focus.set(s, 'football', false), 'ingen endring andre gang');
  assert.equal(w.Focus.offCount(s), 1);
  var back = JSON.parse(JSON.stringify(s));
  w.Engine.ensureFields(back);
  assert.ok(!w.Focus.on(back, 'football'), 'valget overlever lagring');
  assert.ok(w.Focus.set(s, 'football', true));
  assert.ok(w.Focus.on(s, 'football'));
  assert.ok(!w.Focus.set(s, 'nope', false), 'ukjent system');
});

test('Fokus 90: valget ved start, og gamle lagringer får alle på', function () {
  var w = T.world();
  var s = w.Engine.newGame('bakeri', 'Testbakst', 'Kari Berg');
  w.Focus.apply(s, { space: false, society: false, football: true });
  assert.ok(!w.Focus.on(s, 'space') && !w.Focus.on(s, 'society') && w.Focus.on(s, 'football'));
  var old = JSON.parse(JSON.stringify(s));
  delete old.ui.systems;
  w.Engine.ensureFields(old);
  assert.equal(JSON.stringify(old.ui.systems), '{}');
  w.Focus.list().forEach(function (x) { assert.ok(w.Focus.on(old, x.id)); });
});

test('Fokus 90: et system i bruk spør før det skrus av', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  T.run(w, s, 5);
  w.Focus.list().forEach(function (x) { assert.equal(w.Focus.offQuestion(s, x.id), null, x.id + ' er ikke i bruk ennå'); });
  w.DevTools.apply(s, 'unlock');
  s.personalWealth = 1e9;
  assert.ok(w.Football.buy(s, 'sentrum'), 'kjøpte klubben');
  var q = w.Focus.offQuestion(s, 'football');
  assert.ok(/Du eier .+\. Det du eier, beholder du.+skru fotballklubben på igjen/.test(q), q);
  assert.ok(/beholder du/.test(q));
  s.franchise = { list: [{ id: 1 }], abroad: [], sold: 1 };
  assert.ok(/1 franchisetaker\./.test(w.Focus.inUse(s, 'franchise')));
  s.person.roles = [{ id: 'styre' }];
  assert.ok(/1 verv/.test(w.Focus.inUse(s, 'society')));
});

// Fase 91: avskrudde systemer forsvinner fra varsler, råd og prestasjoner.
test('Fokus 91: varsler og råd om et avskrudd system vises ikke', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  w.DevTools.apply(s, 'unlock');
  s.personalWealth = 1e9;
  assert.ok(w.Football.buy(s, 'sentrum'));
  T.run(w, s, 31);
  assert.ok(w.Advisor.monthReport(s).personal.club, 'månedsrapporten har klubben');
  s.football.account = 0;
  s.personalWealth = 0;
  var has = function () { return w.Advisor.alerts(s).some(function (a) { return a.id === 'football-money'; }); };
  assert.ok(has(), 'varselet om klubbens lønninger finnes');
  w.Focus.set(s, 'football', false);
  assert.ok(!has(), 'borte når klubben er skrudd av');
  assert.ok(w.Advisor.alerts(s).every(function (a) { return !w.Focus.hides(s, a.focus); }));
  assert.equal(w.Advisor.monthReport(s).personal.club, null, 'månedsrapporten nevner ikke klubben');
  w.Focus.set(s, 'football', true);
  assert.ok(has());
  assert.ok(w.Focus.hides(s, 'space') === false);
  w.Focus.set(s, 'space', false);
  assert.ok(w.Focus.hides(s, 'space') && w.Focus.hides(s, 'ov-space-card') && !w.Focus.hides(s, 'cashflow'));
});

test('Fokus 91: låste prestasjoner fra avskrudde systemer telles ikke som mangler', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  var all = w.Achievements.LIST.length;
  assert.equal(w.Focus.achievements(s).length, all);
  var sys = w.Achievements.LIST.filter(function (a) { return a.system; });
  assert.ok(sys.length >= 10, 'rom og fotball har system');
  w.Focus.set(s, 'football', false);
  var fb = sys.filter(function (a) { return a.system === 'football'; }).length;
  assert.equal(w.Focus.achievements(s).length, all - fb);
  s.achievements['football-owner'] = 10;   // den du alt har, står
  assert.equal(w.Focus.achievements(s).length, all - fb + 1);
  assert.ok(new RegExp('av ' + (all - fb + 1) + ' prestasjoner').test(w.Score.card(s).achievements), w.Score.card(s).achievements);
});
