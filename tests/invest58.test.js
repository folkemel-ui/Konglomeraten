// Fase 58: investeringene – tall som kan stå synlig på kortet.
var T = require('./run');
var test = T.test, assert = T.assert;

function withHome(w) {
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 1e7;
  assert.ok(w.Investments.buyProperty(s, 'leilighet', 'norge'));
  return { s: s, p: s.investments.properties[0] };
}

test('Investering 58: salg nå tar med salgskostnaden og lånet', function () {
  var w = T.world(), o = withHome(w), p = o.p;
  var sale = w.Investments.sellNow(p);
  assert.equal(sale.cost, Math.round(p.value - Math.round(p.value * w.Config.investments.property.sellShare)));
  assert.ok(sale.cost > 0 && sale.got === p.value - sale.cost);
  w.Investments.borrow(o.s, p.id, 1e6);
  assert.equal(w.Investments.sellNow(p).got, p.value - sale.cost - 1e6);
  // Det som vises, er det salget faktisk gir.
  var before = o.s.personalWealth, got = w.Investments.sellNow(p).got;
  w.Investments.sellProperty(o.s, p.id);
  assert.equal(o.s.personalWealth - before, got);
});

test('Investering 58: oppussing viser verdi og leie den gir', function () {
  var w = T.world(), o = withHome(w), p = o.p, c = w.Config.investments.renovation;
  var g = w.Investments.renovationGain(p);
  assert.equal(g.cost, w.Investments.renovationCost(p));
  assert.equal(g.value, Math.round(p.value * c.valueGain));
  assert.ok(g.rent > 0 && g.months === c.months, JSON.stringify(g));
});

test('Investering 58: netto per måned etter tomgang, vedlikehold og renter', function () {
  var w = T.world(), o = withHome(w), p = o.p;
  var n = w.Investments.propertyNet(o.s, p);
  assert.ok(n.rent < w.Investments.propertyRent(p), 'tomgang trekkes fra');
  assert.ok(n.upkeep > 0 && n.interest === 0);
  assert.equal(n.net, Math.round(n.rent - n.upkeep - n.interest));
  assert.ok(n.yearly > 0.02 && n.yearly < 0.05, String(n.yearly));
  w.Investments.borrow(o.s, p.id, 1e6);
  var n2 = w.Investments.propertyNet(o.s, p);
  assert.ok(n2.interest > 0 && n2.net < n.net, 'renta trekkes fra');
  T.noNaN(n2);
});

test('Investering 58: prisnivå og valuta per land, og grunnen til at kjøp ikke går', function () {
  var w = T.world(), s = w.Engine.newGame('kaffebar');
  var no = w.Investments.marketLevel(s, 'norge', 'leilighet');
  assert.ok(Math.abs(no.diff) < 1e-9 && no.currency === w.World.market('norge').currency);
  var us = w.Investments.marketLevel(s, 'usa', 'leilighet');
  assert.equal(us.currency, w.World.market('usa').currency);
  assert.ok(us.diff !== 0);
  s.personalWealth = 1000;
  assert.ok(/Mangler/.test(w.Investments.buyProblem(s, 'leilighet', 'norge')));
  s.personalWealth = 1e9;
  assert.equal(w.Investments.buyProblem(s, 'leilighet', 'norge'), null);
});
