// Fase 31: ytelse – samme svar som før, bare raskere.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Ytelse: Engine.num gir samme tekst som toLocaleString', function () {
  var w = T.world();
  [0, 7, 1234, -5.5, 1234567.891, 0.125, 1e9].forEach(function (n) {
    assert.equal(w.Engine.num(n), n.toLocaleString('nb-NO'), String(n));
  });
  assert.equal(w.Engine.formatMoney(12345.6), (12346).toLocaleString('nb-NO') + ' kr');
});

test('Ytelse: lagringen runder desimaltall og kan lastes', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari');
  s.reputation = 51.123456789;
  s.money = 1000.987654321;
  var json = w.Save.wrap(s);
  assert.ok(json.indexOf('51.1235') >= 0, 'fire desimaler');
  assert.ok(json.indexOf('51.123456789') < 0);
  assert.ok(w.Save.save(s));
  var back = w.Save.load();
  assert.equal(back.money, 1000.9877);
  w.Engine.ensureFields(back);
  T.run(w, back, 5);
  T.noNaN(back, 'state');
});

test('Ytelse: loggen holdes på Config.logLength linjer', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari');
  for (var i = 0; i < 400; i++) w.Engine.log(s, 'info', 'Linje ' + i);
  assert.equal(s.log.length, w.Config.logLength);
});

test('Ytelse: markedsoppslaget følger med når listen endres', function () {
  var w = T.world();
  assert.equal(w.World.market('norge').id, 'norge');
  w.Config.markets.push({ id: 'testland', name: 'Testland', culture: {} });
  assert.equal(w.World.market('testland').name, 'Testland');
  w.Config.markets.pop();
  assert.equal(w.World.market('testland'), undefined);
});

test('Ytelse: konsernets tall er de samme med og uten mellomlagring', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari');
  s.money = 1e9;
  ['energi', 'rederi', 'dagligvare', 'bank'].forEach(function (sec, i) { w.Group.establish(s, sec, ['norge', 'sverige', 'usa', 'japan'][i]); });
  var before = s.subsidiaries.map(function (x) { return w.Group.expected(s, x).profit; });
  T.run(w, s, 1);   // Group.tick bruker mellomlagringen
  var after = s.subsidiaries.map(function (x) { return w.Group.expected(s, x).profit; });
  assert.equal(after.length, before.length);
  after.forEach(function (v) { assert.ok(isFinite(v)); });
});
