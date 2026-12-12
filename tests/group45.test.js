// Fase 45: hva en utvidelse gir igjen, selskaper til salgs med og uten leder, konsernnavn og børskravet om regninger.
var T = require('./run');
var test = T.test, assert = T.assert;

function rich(w) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 5e8;
  return s;
}

test('Fase 45: «Utvid» regner ut mer resultat i måneden og tilbakebetalingstid', function () {
  var w = T.world();
  var s = rich(w);
  w.Group.establish(s, 'hotell', 'japan');
  var sub = s.subsidiaries[0];
  sub.management = 'manual';
  var g = w.Group.upgradeGain(s, sub);
  var before = w.Group.expectedMonthlyProfit(s, sub);
  assert.equal(g.cost, w.Group.upgradeCost(sub));
  assert.ok(g.gain > 0, 'mer overskudd på nivå 2');
  assert.ok(Math.abs(g.months - g.cost / g.gain) < 1e-9);
  w.Group.upgrade(s, sub.id);
  assert.ok(Math.abs(w.Group.expectedMonthlyProfit(s, sub) - before - g.gain) < 1, 'gevinsten stemmer med nivå 2');
  sub.level = w.Config.group.maxLevel;
  assert.ok(!w.Group.upgradeGain(s, sub).max, 'fase 108: på nivå 20 kommer flaggskiptrinnene');
  sub.flagship = w.Config.group.flagship.steps;
  assert.ok(w.Group.upgradeGain(s, sub).max);
  T.noNaN(g);
});

test('Fase 45: selskaper til salgs viser resultat uten leder og med direktør', function () {
  var w = T.world();
  var s = rich(w);
  s.directorCandidates = [];
  var c = { id: 900, name: 'Test', sector: 'hotell', market: 'japan', level: 3, director: null, reputation: 50, price: 1e6 };
  var fp = w.Group.forSaleProfit(s, c);
  assert.ok(fp.director > fp.none, 'direktør gir mer');
  assert.ok(fp.typical && !fp.own, 'vanlig direktør når ingen søker');
  c.director = { id: 901, name: 'Dir Test', skill: 5, personality: Object.keys(w.Config.personalities)[0], salary: 50000 };
  fp = w.Group.forSaleProfit(s, c);
  assert.ok(fp.own && fp.name === 'Dir Test');
  T.noNaN(fp);
});

test('Fase 45: konsernnavn – nye selskaper får det, og egne selskaper får nytt navn', function () {
  var w = T.world();
  var s = rich(w);
  assert.equal(s.groupName, null);
  w.Group.establish(s, 'bank', 'uk');
  var sub = s.subsidiaries[0];
  assert.equal(sub.name, 'Bank ' + sub.city, 'uten konsernnavn: bransje og by');
  w.Group.setGroupName(s, '  Nordlys   Gruppen ');
  assert.equal(s.groupName, 'Nordlys Gruppen');
  assert.equal(sub.name, 'Nordlys Gruppen Bank ' + sub.city);
  w.Group.establish(s, 'kaffebar', 'sverige');
  assert.equal(s.subsidiaries[1].name.indexOf('Nordlys Gruppen Kaffebar '), 0);
  sub.name = 'Mitt eget navn';   // navn spilleren har fått på annen måte, røres ikke
  w.Group.setGroupName(s, '');
  assert.equal(s.groupName, null);
  assert.equal(sub.name, 'Mitt eget navn');
  assert.equal(s.subsidiaries[1].name, 'Kaffebar ' + s.subsidiaries[1].city);
});

test('Fase 45: gamle lagringer – «Kaffebaren Bank London» blir «Bank London»', function () {
  var w = T.world();
  var s = rich(w);
  w.Group.establish(s, 'bank', 'uk');
  w.Group.establish(s, 'hotell', 'japan');
  var sub = s.subsidiaries[0], other = s.subsidiaries[1];
  sub.name = 'Kaffebaren Bank ' + sub.city;
  other.name = 'Kaffebaren Hotell ' + other.city;
  other.acquired = true;   // kjøpte selskaper beholder navnet
  delete s.groupName;
  w.Engine.ensureFields(s);
  assert.equal(sub.name, 'Bank ' + sub.city);
  assert.equal(other.name, 'Kaffebaren Hotell ' + other.city);
  assert.equal(s.groupName, null);
});

test('Fase 45: børskravet om regninger har en nøkkel', function () {
  var w = T.world();
  var s = rich(w);
  var req = w.Stock.requirements(s).filter(function (r) { return r.key === 'bills'; })[0];
  assert.ok(req && req.ok);
  s.bills.push({ id: 77, text: 'Test', amount: 1000, dueDay: 1, overdue: true });
  assert.ok(!w.Stock.requirements(s).filter(function (r) { return r.key === 'bills'; })[0].ok);
});
