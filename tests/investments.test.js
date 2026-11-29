// Fase 11: private investeringer.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Aksjefond: inn og ut, og verdien svinger', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 2e6;
  assert.ok(w.Investments.deposit(s, 1e6));
  assert.equal(s.personalWealth, 1e6);
  var net = w.Personal.netWorth(s);
  for (var m = 0; m < 24; m++) w.Investments.monthly(s, w.rand);
  assert.ok(s.investments.fund !== 1e6, 'verdien endrer seg');
  assert.ok(w.Investments.withdraw(s, s.investments.fund));
  assert.equal(s.investments.fund, 0);
  assert.ok(!w.Investments.deposit(s, 1e9) || s.personalWealth >= 0, 'kan ikke sette inn mer enn du har');
  assert.ok(net > 0);
});

test('Utleiebolig gir leie, og salg gir litt mindre enn verdien', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 1e7;
  assert.ok(w.Investments.buyProperty(s));
  var before = s.personalWealth;
  w.Investments.monthly(s, function () { return 0.5; });
  assert.above(s.personalWealth, before, 'leie kom inn');
  var value = s.investments.properties[0].value;
  var w0 = s.personalWealth;
  assert.ok(w.Investments.sellProperty(s, s.investments.properties[0].id));
  assert.near(s.personalWealth - w0, value * 0.95, 1);
});

test('Oppstartsselskaper gir svar etter noen år', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 1e7;
  for (var i = 0; i < 5; i++) assert.ok(w.Investments.invest(s, w.rand));
  assert.equal(s.investments.startups.length, 5);
  s.day += 360 * 5;
  w.Investments.monthly(s, w.rand);
  assert.equal(s.investments.startups.length, 0);
  assert.ok(s.log.some(function (l) { return /🚀|🦄/.test(l.text); }));
});

test('Investeringer teller med i formuen og deles ved arv', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 1e7;
  var net = w.Personal.netWorth(s);
  w.Investments.deposit(s, 4e6);
  assert.near(w.Personal.netWorth(s), net, 1);
  s.person.children.push({ id: 7, name: 'A Berg', birthDay: -360 * 30, talent: 3, trainee: false, interest: 'kaffebar', trait: 'sosial' });
  s.person.children.push({ id: 8, name: 'B Berg', birthDay: -360 * 30, talent: 3, trainee: false, interest: 'kaffebar', trait: 'sosial' });
  w.Personal.resolveSuccession(s, 'child:7', {});
  assert.near(s.investments.fund, 2e6, 1, 'halvparten av fondet');
});
