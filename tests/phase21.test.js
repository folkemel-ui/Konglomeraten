// Fase 21: felles forskning i konsernet og rangering mot rivalene.
var T = require('./run');
var test = T.test, assert = T.assert;

function withSub(w, sector) {
  var s = w.Engine.newGame('kaffebar');
  s.money = 5e6;
  w.DevTools.apply(s, 'unlock');
  assert.ok(w.Group.establish(s, sector || 'kaffebar', 'sverige'));
  return s;
}

test('FoU: krever datterselskap i bransjen, ett prosjekt om gangen', function () {
  var w = T.world();
  var s = withSub(w, 'kaffebar');
  assert.equal(w.GroupRD.problem(s, 'hotell'), 'Du har ingen datterselskaper i bransjen');
  assert.equal(w.GroupRD.sectors(s).join(), 'kaffebar');
  var cost = w.GroupRD.cost(s, 'kaffebar'), money = s.money;
  assert.ok(cost > 0);
  assert.ok(w.GroupRD.start(s, 'kaffebar'));
  assert.equal(s.money, money - cost);
  assert.equal(s.month.costs.investering, cost);   // fase 70: forskning er en investering
  assert.equal(w.GroupRD.problem(s, 'kaffebar'), 'Konsernet forsker allerede på noe');
  assert.ok(!w.GroupRD.start(s, 'kaffebar'));
});

test('FoU: ferdig nivå gir datterselskapene mer omsetning og hjemmebedriften flere kunder', function () {
  var w = T.world();
  var s = withSub(w, 'kaffebar');
  var sub = s.subsidiaries[0];
  var before = w.Group.expected(s, sub).revenue, home = w.Products.demandFactor(s);
  var days = w.GroupRD.days(s, 'kaffebar');
  w.GroupRD.start(s, 'kaffebar');
  for (var i = 0; i < days; i++) w.GroupRD.tick(s);
  assert.equal(w.GroupRD.level(s, 'kaffebar'), 1);
  assert.equal(s.groupRD.current, null);
  var after = w.Group.expected(s, sub).revenue;
  assert.ok(Math.abs(after / before - (1 + w.Config.groupRD.step)) < 1e-9, 'omsetningen øker med ett steg');
  assert.ok(w.Products.demandFactor(s) > home, 'hjemmebedriften i samme bransje får flere kunder');
  assert.ok(w.GroupRD.cost(s, 'kaffebar') > 0 && w.GroupRD.days(s, 'kaffebar') > days, 'neste nivå tar lenger tid');
});

test('FoU: produktene hjemme hjelper datterselskap i samme bransje, men ikke andre', function () {
  var w = T.world();
  var s = withSub(w, 'kaffebar');
  w.Group.establish(s, 'hotell', 'sverige');
  var kb = s.subsidiaries[0], ho = s.subsidiaries[1];
  var k0 = w.GroupRD.subFactor(s, kb), h0 = w.GroupRD.subFactor(s, ho);
  s.research.done.bakst = s.day;
  s.research.done.app = s.day;
  assert.ok(Math.abs(w.GroupRD.subFactor(s, kb) - k0 * (1 + 2 * w.Config.groupRD.homeSynergy)) < 1e-9);
  assert.equal(w.GroupRD.subFactor(s, ho), h0);
});

test('FoU: høyeste nivå stopper, og gamle lagringer får feltet', function () {
  var w = T.world();
  var s = withSub(w, 'kaffebar');
  s.groupRD.levels.kaffebar = w.Config.groupRD.maxLevel;
  assert.equal(w.GroupRD.problem(s, 'kaffebar'), 'Høyeste nivå er nådd');
  var old = JSON.parse(JSON.stringify(s));
  delete old.groupRD; delete old.ranking;
  w.Engine.ensureFields(old);
  assert.equal(JSON.stringify(old.groupRD), JSON.stringify({ levels: {}, current: null }));
  assert.ok(old.ranking && old.ranking.rank >= 1);
  assert.equal(w.GroupRD.subFactor({ subsidiaries: [] }, old.subsidiaries[0]), 1);
});

test('Rangering: du starter nederst, rivalene vokser, og tabellen er sortert', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var n = w.Rivals.total();
  assert.equal(n, w.Config.rivals.list.length + 1);
  assert.equal(s.ranking.rank, n, 'nederst ved start');
  var t = w.Rivals.table(s);
  assert.equal(t.length, n);
  for (var i = 1; i < t.length; i++) assert.ok(t[i - 1].value >= t[i].value, 'sortert');
  assert.ok(t[n - 1].you);
  var start = s.ranking.values.nordlys;
  T.run(w, s, 360);
  assert.ok(s.ranking.history.length >= 11, 'én plass per måned');
  assert.ok(s.ranking.values.nordlys !== start, 'rivalene endrer verdi');
  T.noNaN(s.ranking, 'rangering');
  var nx = w.Rivals.next(s);
  assert.ok(nx && nx.gap > 0, 'det er noen å gå forbi');
});

test('Rangering: du klatrer og får beskjed når verdien passerer rivalene', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.lastMonthProfit = 2e6;   // verdi ca. 24 mill.: forbi de tre minste
  s.day = 30;
  w.Rivals.monthly(s);
  var expected = w.Rivals.place(s);
  assert.equal(s.ranking.rank, expected);
  assert.ok(expected < w.Rivals.total(), 'har klatret');
  assert.equal(s.ranking.best, expected);
  assert.ok(/^📈 Forbi .*: nummer \d+ av \d+/.test(s.log[0].text), 'logglinje: ' + s.log[0].text);   // fase 85: kortere
  // Toppen
  s.lastMonthProfit = 1e11;
  s.day = 60;
  w.Rivals.monthly(s);
  assert.equal(s.ranking.rank, 1);
  assert.equal(w.Rivals.next(s), null);
  assert.ok(/Størst av alle/.test(s.log[0].text), s.log[0].text);
});
