// Lagring: lagringsplasser, eksport/import, gamle lagringer og oppgradering av gamle spill.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Lagre og laste gir samme spill tilbake', function () {
  var w = T.world();
  var s = T.run(w, w.Engine.newGame('kaffebar', 'Lagret AS'), 50);
  assert.ok(w.Save.save(s));
  var loaded = w.Save.load();
  assert.equal(loaded.day, s.day);
  assert.equal(loaded.money, s.money);
  assert.equal(loaded.business.name, 'Lagret AS');
});

test('Lagringsplasser er uavhengige av hverandre', function () {
  var w = T.world();
  var a = w.Engine.newGame('kaffebar', 'Plass En');
  var b = w.Engine.newGame('klesmerke', 'Plass To');
  w.Save.save(a, 1);
  w.Save.save(b, 2);
  var list = w.Save.listSlots();
  assert.equal(list[0].company, 'Plass En');
  assert.equal(list[1].company, 'Plass To');
  assert.ok(list[2].empty);
  w.Save.setActive(2);
  assert.equal(w.Save.load().business.name, 'Plass To');
  w.Save.clear(2);
  assert.ok(w.Save.listSlots()[1].empty);
  assert.equal(w.Save.load(1).business.name, 'Plass En', 'plass 1 er urørt');
});

test('Eksport og import gir samme spill, og ugyldige filer avvises', function () {
  var w = T.world();
  var s = T.run(w, w.Engine.newGame('klesmerke', 'Eksport AS'), 40);
  var text = w.Save.exportText(s);
  var back = w.Save.importText(text);
  assert.equal(back.day, s.day);
  assert.equal(back.business.name, 'Eksport AS');
  assert.equal(w.Save.importText('ikke json'), null);
  assert.equal(w.Save.importText('{"version":2,"state":{}}'), null, 'mangler bedrift');
  assert.equal(w.Save.importText(JSON.stringify({ version: 999, state: s })), null, 'feil versjon');
});

test('Gammel lagring (før lagringsplasser) flyttes til plass 1', function () {
  var first = T.world();
  var s = first.Engine.newGame('kaffebar', 'Gammel AS');
  var legacy = JSON.stringify({ version: 2, state: s });
  var w = T.world({ storage: { 'konglomerat-save': legacy } });
  assert.equal(w.Save.load().business.name, 'Gammel AS');
  assert.equal(w.localStorage.getItem('konglomerat-save'), null, 'gammel nøkkel er fjernet');
  assert.ok(w.localStorage.getItem('konglomerat-save-1'));
});

test('Spill lagret i fase 1 oppgraderes og kan spilles videre', function () {
  var w = T.world();
  // Slik så state ut etter fase 1 – uten ansatte, lager, konsern, privatliv osv.
  var old = {
    day: 50, money: 42000, gameOver: false, gameOverReason: '', industry: 'klesmerke',
    business: { name: 'Gamle Søm', price: 349, production: 4, stock: 3 },
    hours: { production: 3, sales: 4, admin: 3 }, adminBacklog: 0,
    bills: [], receivables: [{ id: 5, text: 'Faktura til butikker', amount: 3000, dueDay: 60 }],
    supplierOpen: 2400, salesOpen: 800, loans: [], ownership: 100, investorNextDay: 20, nextId: 10,
    today: null, month: { revenue: 1000, cost: 500, startCash: 40000 }, lastMonthProfit: 18000,
    totals: { revenue: 50000, cost: 30000, sold: 140 }, history: [42000], log: []
  };
  var s = w.Engine.ensureFields(old);
  assert.ok(s.supply && s.person && s.ui && s.stock, 'nye felter er lagt til');
  assert.ok(s.ui.unlocked.konsern, 'gamle spill får se alle faner');
  assert.equal(s.ui.hintStep, -1, 'ingen innføring for gamle spill');
  assert.equal(s.supplierOpen, 0);
  assert.ok(s.bills.some(function (b) { return b.kind === 'supplier' && b.amount === 2400; }), 'ufakturert stoff ble en regning');
  T.run(w, s, 120);
  T.noNaN(s, 'state');
  assert.ok(s.day > 100 || s.gameOver);
});

test('ensureFields er trygt å kjøre flere ganger', function () {
  var w = T.world();
  var s = T.run(w, w.Engine.newGame('kaffebar'), 30);
  var money = s.money, employees = s.employees.length, bills = s.bills.length;
  w.Engine.ensureFields(s);
  w.Engine.ensureFields(s);
  assert.equal(s.money, money);
  assert.equal(s.employees.length, employees);
  assert.equal(s.bills.length, bills);
});

test('Lagringskode: spillet kan pakkes i en kode og hentes ut igjen', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Kodefirma');
  T.run(w, s, 120);
  var c = w.Save.compact(s);
  assert.ok(c.log.length <= 30, 'loggen er kortet ned');
  assert.equal(c.money, s.money);
  // Node har btoa/atob, TextEncoder og CompressionStream; gi dem til verdenen og test hele veien.
  ['btoa', 'atob', 'TextEncoder', 'TextDecoder', 'CompressionStream', 'DecompressionStream', 'Blob', 'Response'].forEach(function (k) { w[k] = global[k]; });
  return w.Save.toCode(s).then(function (code) {
    assert.ok(/^K1\./.test(code), 'komprimert kode');
    return w.Save.fromCode('https://x.test/#spill=' + code);
  }).then(function (back) {
    assert.equal(back.business.name, 'Kodefirma');
    assert.equal(back.day, s.day);
    assert.equal(Math.round(back.money), Math.round(s.money));
    return w.Save.fromCode('tull');
  }).then(function (bad) {
    assert.equal(bad, null, 'ugyldig kode gir null');
  });
});
