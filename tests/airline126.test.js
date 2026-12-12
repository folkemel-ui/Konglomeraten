// Fase 126: «Ny rute» foreslår den beste ruten du kan åpne, og land utenfor rekkevidde står nederst.
var T = require('./run');
var test = T.test, assert = T.assert;

function airline(w) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 2e9;
  ['sverige', 'tyskland'].forEach(function (m) { assert.ok(w.Group.establish(s, 'kaffebar', m), m); });
  w.Airline.start(s); w.Airline.buyPlane(s, 'regional');
  return s;
}

test('Fly 126: rutene du kan åpne står først, best resultat øverst', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  var list = A.rankDestinations(s);
  assert.ok(list.length > 5);
  assert.equal(list[0].kind, 'open', list[0].city);
  assert.ok(!list[0].plan.problem);
  var open = list.filter(function (d) { return d.kind === 'open'; });
  for (var i = 1; i < open.length; i++) assert.ok(open[i - 1].monthly >= open[i].monthly, open[i].city);
  // rekkefølgen: open → plane → far
  var rank = { open: 0, plane: 1, far: 2 };
  for (var j = 1; j < list.length; j++) assert.ok(rank[list[j - 1].kind] <= rank[list[j].kind], list[j].city);
  assert.ok(list.some(function (d) { return d.kind === 'far'; }), 'noen er for langt');
  assert.equal(list[list.length - 1].kind, 'far');
  assert.ok(list.every(function (d) { return !d.open; }));
  T.noNaN(list.filter(function (d) { return d.monthly !== null; }).map(function (d) { return d.monthly; }));
});

test('Fly 126: ruter som trenger et annet fly står etter dem du kan åpne', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  var reg = w.Config.airline.types.find(function (t) { return t.id === 'regional'; });
  var plane = A.rankDestinations(s).filter(function (d) { return d.kind === 'plane'; });
  assert.ok(plane.length > 0);
  assert.ok(plane.every(function (d) { return d.km > reg.range; }), 'lenger enn regionalflyet');
  // med et langdistansefly blir de åpne
  var big = w.Config.airline.types[w.Config.airline.types.length - 1];
  A.buyPlane(s, big.id);
  var after = A.rankDestinations(s).filter(function (d) { return d.kind === 'plane'; });
  assert.ok(after.length < plane.length, plane.length + ' → ' + after.length);
});
