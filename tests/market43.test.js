// Fase 43: anslag for markedsføring, sparing med fast avtale og konkurrentenes størrelse i ord.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Fase 43: kampanjeanslaget følger kapasiteten', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var oldCap = w.Engine.capacity;
  var demand = w.Engine.expectedDemand(s);
  w.Engine.capacity = function () { return demand * 3; };
  var e = w.Marketing.campaignEstimate(s, w.Config.marketing.channels[0].id);
  assert.ok(e.customers > 0 && !e.noRoom);
  assert.ok(Math.abs(e.sellable - e.customers) < 1e-9, 'nok kapasitet: alle kan få varer');
  assert.equal(e.profit, Math.round(e.sellable * e.margin * e.days));
  assert.ok(e.cost > 0);
  w.Engine.capacity = function () { return demand; };   // ingen ledig kapasitet
  var e2 = w.Marketing.campaignEstimate(s, w.Config.marketing.channels[0].id);
  assert.ok(e2.noRoom);
  assert.equal(e2.profit, 0);
  w.Engine.capacity = oldCap;
  T.noNaN(e);
});

test('Fase 43: programmer uten egen etterspørsel gir ikke anslag', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  assert.equal(w.Marketing.programEstimate(s, 'lojalitet'), null);
  var e = w.Marketing.programEstimate(s, 'folgere');
  assert.equal(e.days, w.Config.monthLength);
  assert.equal(e.cost, w.Marketing.programMonthly(s, 'folgere'));
});

test('Fase 43: fast avtale sparer rabatten på hele mengden', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var sup = w.Supply.list(s)[0], qty = 100;
  var save = w.Supply.contractSaving(s, sup.id, qty);
  assert.ok(save > 0);
  assert.equal(save, Math.round((w.Supply.price(s, sup.id) - w.Supply.contractUnitPrice(s, sup.id)) * qty));
});

test('Fase 43: konkurrentenes størrelse i ord', function () {
  var w = T.world();
  assert.equal(w.Competitors.sizeLabel({ size: 0.5 }), 'Liten');
  assert.equal(w.Competitors.sizeLabel({ size: 1 }), 'Middels');
  assert.equal(w.Competitors.sizeLabel({ size: 2 }), 'Stor');
  assert.equal(w.Competitors.sizeLabel({ size: 3 }), 'Svært stor');
});
