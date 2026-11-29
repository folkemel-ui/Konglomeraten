// Privatliv og arv: alder, stress, ferie, eiendeler, etterfølger og død.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Du blir ett år eldre på et spillår', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var start = w.Personal.age(s);
  T.run(w, s, w.Config.person.daysPerYear);
  if (!s.gameOver) assert.near(w.Personal.age(s), start + 1, 0.01);
});

test('Ferie koster privat formue og gjør deg borte fra jobb', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 100000;
  assert.ok(w.Personal.vacation(s));
  assert.equal(s.personalWealth, 100000 - w.Config.person.vacationCost);
  assert.equal(w.Personal.efficiency(s), 0);
  assert.equal(w.Engine.totalHours(s, 'production'), 0, 'ingen produksjon fra deg på ferie');
  assert.ok(!w.Personal.vacation(s), 'kan ikke ta ferie to ganger samtidig');
});

test('Høyt stress gir mindre effektivitet', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.person.stress = 20;
  var calm = w.Personal.efficiency(s);
  s.person.stress = 90;
  assert.below(w.Personal.efficiency(s), calm);
});

test('Eiendeler kan kjøpes og selges', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 5000000;
  assert.ok(w.Personal.buy(s, 'hytte'));
  assert.ok(s.person.possessions.hytte);
  assert.ok(!w.Personal.buy(s, 'hytte'), 'ikke to hytter');
  assert.ok(!w.Personal.buy(s, 'yacht'), 'ikke råd til yacht');
  var wealth = s.personalWealth;
  w.Personal.sell(s, 'hytte');
  assert.near(s.personalWealth - wealth, 3000000 * 0.8, 1);
});

test('Lønn fra selskapet går til privat formue etter skatt', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1000000;
  w.Personal.setSalary(s, 30000);
  T.run(w, s, 30);
  assert.near(s.personalWealth, 30000 * (1 - w.Config.person.incomeTax), 50);
});

function withAdultChild(w) {
  var s = w.Engine.newGame('kaffebar', 'Firma', 'Gammel Forelder');
  s.person.startAge = 60;
  s.person.lastBirthday = 60;
  s.personalWealth = 1000000;
  s.person.children.push({ id: 900, name: 'Ung Forelder', birthDay: s.day - 360 * 25, talent: 4, trainee: true, interest: 'app' });
  s.person.children.push({ id: 901, name: 'Lita Forelder', birthDay: s.day - 360 * 5, talent: 2, trainee: false, interest: 'bakeri' });
  return s;
}

test('Pensjon: et voksent barn tar over, og du spiller videre', function () {
  var w = T.world();
  var s = withAdultChild(w);
  assert.ok(w.Personal.retire(s));
  var d = s.decisions[0];
  var ids = d.choices.map(function (c) { return c.id; });
  assert.ok(ids.indexOf('child:900') >= 0, 'det voksne barnet er et valg');
  assert.ok(ids.indexOf('child:901') < 0, 'barnet som ikke er voksent, er ikke et valg');
  w.Engine.resolveDecision(s, d.id, 'child:900');
  assert.equal(s.person.name, 'Ung Forelder');
  assert.equal(s.person.generation, 2);
  assert.equal(s.personalWealth, 500000, 'formuen deles likt mellom to barn');
  assert.equal(s.dynasty.length, 1);
  assert.ok(!s.gameOver);
  T.run(w, s, 30);
  assert.ok(!s.gameOver, 'spillet fortsetter med neste generasjon');
});

test('Pensjon er bare mulig fra pensjonsalder', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  assert.ok(!w.Personal.retire(s));
});

test('Død uten voksen arving avslutter spillet', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.person.health = 0;
  w.Engine.tick(s, w.rand);
  assert.ok(s.gameOver);
  assert.equal(s.gameOverKind, 'died');
  assert.equal(s.dynasty.length, 1);
});

test('Død med voksen arving gir valg om etterfølger', function () {
  var w = T.world();
  var s = withAdultChild(w);
  s.person.health = 0;
  w.Engine.tick(s, w.rand);
  assert.ok(!s.gameOver);
  assert.equal(s.decisions[0].type, 'succession');
  assert.ok(!s.decisions[0].choices.some(function (c) { return c.id === 'continue'; }), 'ingen «jobb litt til» når du er død');
});

test('Barn blir født med partner over tid', function () {
  var w = T.world({ seed: 11 });
  var s = w.Engine.newGame('kaffebar');
  s.person.partner = { name: 'Kim', happiness: 90, sinceDay: 1 };
  s.hours.sales -= 3; // fritid holder partneren fornøyd
  T.run(w, s, 360 * 8, function (d) { return d.choices[d.choices.length - 1].id; });
  assert.ok(s.person.children.length > 0 || s.gameOver, 'minst ett barn på åtte år');
});
