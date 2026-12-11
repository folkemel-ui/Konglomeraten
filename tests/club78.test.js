// Fase 78: kundeklubben – inn og ut siste 30 dager, minigraf, varsel om tomme hyller og hele tall.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.money = 1e6;
  w.Engine.ensureFields(s);
  s.ui.unlocked.marked = 1;
  w.Marketing.setProgram(s, 'lojalitet', true);
  s.programs.lojalitet.level = 1;
  return s;
}

test('Klubb 78: inn og ut de siste 30 dagene, og medlemmene per dag til minigrafen', function () {
  var w = T.world(), C = w.Club;
  var s = game(w);
  w.Config.club.capPerCustomer = 1000;   // god plass, så klubben vokser hele tiden
  for (var d = 0; d < 45; d++) C.tick(s, { sold: 60, demand: 60, lostCustomers: 0 });
  var cl = s.club;
  assert.equal(cl.days.length, 30);
  assert.equal(cl.hist.length, 45);
  var r = C.recent(s);
  assert.above(r.joined, r.left);
  assert.above(cl.hist[44], cl.hist[10], 'vokser');
  assert.near(r.net, r.joined - r.left, 1e-9);
  assert.equal(cl.hist[cl.hist.length - 1], Math.round(cl.members));
  for (d = 0; d < 30; d++) C.tick(s, { sold: 60, demand: 60, lostCustomers: 0 });
  assert.equal(cl.hist.length, 60, 'høyst 60 dager');
  // Summen av inn og ut stemmer med medlemstallet over de 30 dagene
  var before = cl.hist[cl.hist.length - 31];
  assert.near(before + C.recent(s).net, cl.members, 31 * 0.01 + 1);
});

test('Klubb 78: tomme hyller gir et varsel i Drift og Marked med lenke til produksjonen', function () {
  var w = T.world(), C = w.Club, A = w.Advisor;
  var s = game(w);
  s.club.members = 200; s.club.cap = 300;
  C.tick(s, { sold: 60, demand: 60, lostCustomers: 0 });
  assert.ok(!A.alerts(s).some(function (a) { return a.id === 'club-empty'; }));
  C.tick(s, { sold: 30, demand: 60, lostCustomers: 30 });
  var al = A.alerts(s).find(function (a) { return a.id === 'club-empty'; });
  assert.ok(al, 'varsel');
  assert.equal(al.tab, 'drift');
  assert.equal(al.focus, 'production');
  assert.ok(A.alertLine(s, 'marked').some(function (a) { return a.id === 'club-empty'; }), 'også i Marked');
  assert.ok(A.alertLine(s, 'drift').some(function (a) { return a.id === 'club-empty'; }) ||
    (A.headStatus(s, 'drift') || {}).topic === 'club-empty', 'i Drift');
  // Går bort når hyllene er fulle igjen i noen dager
  for (var d = 0; d < 3; d++) C.tick(s, { sold: 60, demand: 60, lostCustomers: 0 });
  assert.ok(!A.alerts(s).some(function (a) { return a.id === 'club-empty'; }));
});

test('Klubb 78: besøk fra stamkundene i hele tall per måned', function () {
  var w = T.world(), C = w.Club;
  var s = game(w);
  s.club.members = 18;
  assert.equal(C.monthlyVisits(s), Math.round(18 * w.Config.club.visitRate * 30));
  assert.equal(C.monthlyVisits(s) % 1, 0);
});

// Funnet i en ekte lagring fra år 45: varselet sto 305 av 360 dager for omtrent én tapt kunde om dagen.
test('Klubb 78: ett tapt medlem i en stor klubb gir ikke varsel', function () {
  var w = T.world(), C = w.Club, A = w.Advisor;
  var s = game(w);
  s.club.members = 400; s.club.cap = 500;
  for (var d = 0; d < 3; d++) C.tick(s, { sold: 100, demand: 101, lostCustomers: 1 });
  assert.ok(C.emptyLoss(s) > 0);
  assert.ok(!A.alerts(s).some(function (a) { return a.id === 'club-empty'; }), 'ingen varsel for småtap');
  for (d = 0; d < 3; d++) C.tick(s, { sold: 70, demand: 100, lostCustomers: 30 });
  assert.ok(A.alerts(s).some(function (a) { return a.id === 'club-empty'; }), 'varsel når mange går');
});
