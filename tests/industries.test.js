// Fase 14: flere startbransjer (app-utvikling, matbil, bilverksted).
var T = require('./run');
var test = T.test, assert = T.assert;

var REQUIRED = ['label', 'icon', 'defaultName', 'description', 'unit', 'unitSingular', 'unitCost', 'startPrice', 'referencePrice',
  'baseDemand', 'elasticity', 'unitsPerHour', 'startProduction', 'rent', 'adminNeeded', 'startHours', 'rawLabel', 'storageBase',
  'startRawStock', 'defaultSupplier', 'suppliers', 'competitorNames', 'season', 'outletLabel', 'outletCost', 'outletRent', 'texts'];

test('Bransjer: alle seks finnes og har alle feltene', function () {
  var w = T.world();
  var ids = Object.keys(w.Config.industries);
  ['kaffebar', 'klesmerke', 'app', 'matbil', 'verksted', 'bakeri'].forEach(function (id) { assert.ok(ids.indexOf(id) >= 0, id); });
  ids.forEach(function (id) {
    var b = w.Config.industries[id];
    REQUIRED.forEach(function (k) { assert.ok(b[k] !== undefined, id + '.' + k); });
    assert.equal(b.season.length, 12, id + ': sesong');
    var avg = b.season.reduce(function (a, x) { return a + x; }, 0) / 12;
    assert.near(avg, 1, 0.01, id + ': snittet av sesongen');
    assert.ok(b.suppliers.some(function (s) { return s.id === b.defaultSupplier; }), id + ': standardleverandør');
    assert.ok(b.elasticity > 1.2, id + ': elastisitet over 1,2 (ellers lønner det seg å sette prisen skyhøyt)');
    assert.ok(b.startHours.admin >= b.adminNeeded, id + ': starttimene dekker papirarbeidet');
    ['rawPrices', 'repairBill', 'repairLog', 'complaint', 'bigClients', 'machine'].forEach(function (k) {
      assert.ok(b.texts[k], id + '.texts.' + k);
    });
    assert.equal((w.Config.products[id] || []).length, 5, id + ': fem produkter');
  });
});

test('Bransjer: et halvt år med starttimene gir overskudd i alle bransjene', function () {
  Object.keys(T.world().Config.industries).forEach(function (id) {
    var w = T.world({ seed: 3 });
    var s = w.Engine.newGame(id, 'Test', 'Testesen');
    T.run(w, s, 180);
    assert.ok(!s.gameOver, id + ': ikke konkurs (' + s.gameOverReason + ')');
    assert.above(s.money, 30000, id + ': kassa etter et halvt år');
    T.noNaN(s, id);
  });
});

test('Bransjer: alle hendelser kan utløses i alle bransjene', function () {
  var w = T.world();
  Object.keys(w.Config.industries).forEach(function (id) {
    var s = w.Engine.newGame(id);
    s.money = 1e7;
    w.DevTools.apply(s, 'subsidiary', null, w.rand);
    w.Staff.hire(s, s.candidates[0].id);
    w.Supply.order(s, w.Engine.industry(s).defaultSupplier, 100, false, w.rand);
    w.Events.EVENTS.forEach(function (e) { w.DevTools.apply(s, 'event', e.id, w.rand); });
    while (s.decisions.length) w.Engine.resolveDecision(s, s.decisions[0].id, s.decisions[0].choices[0].id);
    T.noNaN(s, id);
    assert.ok(!s.log.some(function (l) { return /undefined|null|NaN/.test(l.text); }), id + ': ingen tomme tekster i loggen');
  });
});

test('Bakeri: rester selges billig i stedet for å kastes', function () {
  var w = T.world();
  var s = w.Engine.newGame('bakeri');
  s.business.production = 60;
  s.supply.rawStock = 1000;
  T.run(w, s, 1);
  var t = s.today;
  assert.ok(t.leftover > 0, 'noe ble solgt billig');
  assert.equal(t.leftoverRevenue, Math.round(t.leftover * s.business.price * 0.4));
  assert.ok(t.wasted >= 0);
  var k = w.Engine.newGame('kaffebar');
  T.run(w, k, 1);
  assert.equal(k.today.leftover, undefined, 'bare bakeriet har regelen');
});
