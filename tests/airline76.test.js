// Fase 76: flyselskapet – navn på flyene, flåtelisten og milepælene.
var T = require('./run');
var test = T.test, assert = T.assert;

function airline(w) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren', 'Kari Berg');
  s.money = 5e9;
  s.day = 10;   // avisen tar ikke med det som skjer dag 1
  ['sverige', 'tyskland'].forEach(function (m) { w.Group.establish(s, 'kaffebar', m); });
  assert.ok(w.Airline.start(s));
  return s;
}

test('Fly 76: flyene får registrering og kan døpes – navnet kommer på tidslinjen og i avisen', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  A.buyPlane(s, 'regional'); A.leasePlane(s, 'regional');
  var p = s.airline.planes[0], q = s.airline.planes[1];
  assert.ok(/^LN-[A-Z]{3}$/.test(p.reg));
  assert.ok(p.reg !== q.reg);
  assert.equal(A.planeLabel(p), p.reg);
  var sug = A.nameSuggestions(s);
  assert.equal(sug[0].name, 'Kari Berg');
  assert.equal(sug[0].who, 'deg');
  assert.ok(sug.some(function (x) { return x.who === 'sted'; }));
  assert.ok(A.namePlane(s, p.id, 'Kari Berg'));
  assert.equal(A.planeLabel(p), '«Kari Berg»');
  assert.ok(/allerede/.test(A.nameProblem(s, q.id, 'Kari Berg')));
  assert.ok(/Skriv/.test(A.nameProblem(s, q.id, '  ')));
  assert.ok(/Høyst/.test(A.nameProblem(s, q.id, 'x'.repeat(40))));
  assert.ok(A.nameSuggestions(s)[0].used);
  var last = s.timeline.list[s.timeline.list.length - 1];
  assert.ok(/døpte regionalflyet LN-[A-Z]{3} «Kari Berg» – etter eieren selv/.test(last.text), last.text);
  assert.ok(s.news.list.some(function (n) { return /Kari Berg/.test(n.head); }));
  assert.ok(A.namePlane(s, p.id, 'Lofoten'));
  assert.ok(/døpte om flyet «Kari Berg» til «Lofoten»/.test(s.timeline.list[s.timeline.list.length - 1].text));
});

test('Fly 76: flåtelisten viser type, alder og hvilke ruter hvert fly flyr', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  A.buyPlane(s, 'regional'); A.buyPlane(s, 'regional');
  A.openRoute(s, 'sverige', 'regional', 14, 980);
  A.openRoute(s, 'tyskland', 'regional', 10, 1290);
  var list = A.fleetList(s);
  assert.equal(list.length, 2);
  var hours = list.reduce(function (x, f) { return x + f.hours; }, 0);
  assert.near(hours, A.hoursUsed(s, 'regional'), 1e-6);
  assert.ok(list[0].routes.indexOf('sverige') >= 0);
  assert.ok(list.some(function (f) { return f.routes.indexOf('tyskland') >= 0; }));
  assert.ok(list.every(function (f) { return f.hours <= 90 + 1e-9; }));
  s.day += 720;
  assert.near(A.fleetList(s)[0].age, 2, 1e-9);
  T.noNaN(A.fleetList(s));
});

test('Fly 76: milepæler – første rute, første langdistanse, 1 mill. passasjerer og alle kontinenter', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  function big(key) { return !!s.timeline.seen[key]; }
  A.buyPlane(s, 'regional'); A.buyPlane(s, 'medium'); A.buyPlane(s, 'long');
  A.openRoute(s, 'sverige', 'regional', 2, 980);
  assert.ok(big('air-first-route'));
  var e = s.timeline.list.find(function (x) { return /første rute/.test(x.text); });
  assert.ok(e.big);
  assert.ok(s.news.list.some(function (n) { return /første rute/.test(n.head); }));
  assert.ok(!big('air-first-long'));
  A.openRoute(s, 'usa', 'medium', 2, 6000);
  assert.ok(!big('air-first-long'), 'mellomdistansefly er ikke langdistanse');
  A.setRoute(s, s.airline.routes[1].id, { type: 'long' });
  assert.ok(big('air-first-long'));
  // Oseania er utenfor rekkevidde og teller ikke
  var c = A.continents(s);
  assert.ok(c.all.every(function (x) { return x.id !== 'oseania'; }));
  assert.equal(c.all.length, 5);
  assert.equal(c.have.length, 2);
  s.airline.totalPax = 999999;
  A.milestones(s);
  assert.ok(!big('air-million'));
  s.airline.totalPax = 1e6;
  A.milestones(s);
  assert.ok(big('air-million'));
  s.airline.routes.push({ id: 90, to: 'japan', type: 'long', weekly: 1, price: 9000, opened: s.day, month: {}, last: null, total: 0, lcc: null });
  s.airline.routes.push({ id: 91, to: 'brasil', type: 'long', weekly: 1, price: 9000, opened: s.day, month: {}, last: null, total: 0, lcc: null });
  A.milestones(s);
  assert.ok(!big('air-continents'));
  s.airline.routes.push({ id: 92, to: 'nigeria', type: 'long', weekly: 1, price: 9000, opened: s.day, month: {}, last: null, total: 0, lcc: null });
  A.milestones(s);
  assert.ok(big('air-continents'));
  var n = s.timeline.list.filter(function (x) { return x.big && /^(🛫|🌏|🎉|🗺️)$/.test(x.icon); }).length;
  A.milestones(s);
  assert.equal(s.timeline.list.filter(function (x) { return x.big && /^(🛫|🌏|🎉|🗺️)$/.test(x.icon); }).length, n, 'bare én gang');
});

test('Fly 76: lagringer fra fase 75 får registrering og plass til navn', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  A.buyPlane(s, 'regional');
  delete s.airline.planes[0].reg; delete s.airline.planes[0].name;
  w.Engine.ensureFields(s);
  assert.ok(/^LN-/.test(s.airline.planes[0].reg));
  assert.equal(s.airline.planes[0].name, null);
});
