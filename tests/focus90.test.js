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
