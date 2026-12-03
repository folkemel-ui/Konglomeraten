// Fase 11: private investeringer.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Aksjefond: inn og ut, og verdien svinger', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 2e6;
  assert.ok(w.Investments.deposit(s, 1e6));
  assert.equal(s.personalWealth, 1e6);
  var net = w.Personal.netWorth(s);
  for (var m = 0; m < 24; m++) w.Investments.monthly(s, w.rand);
  assert.ok(s.investments.funds.indeks.value !== 1e6, 'verdien endrer seg');
  assert.ok(w.Investments.withdraw(s, s.investments.funds.indeks.value));
  assert.equal(s.investments.funds.indeks.value, 0);
  assert.ok(!w.Investments.deposit(s, 1e9) || s.personalWealth >= 0, 'kan ikke sette inn mer enn du har');
  assert.ok(net > 0);
});

test('Utleiebolig gir leie, og salg gir litt mindre enn verdien', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 1e7;
  assert.ok(w.Investments.buyProperty(s));
  var before = s.personalWealth;
  w.Investments.monthly(s, function () { return 0.5; });
  assert.above(s.personalWealth, before, 'leie kom inn');
  s.investments.properties[0].loan = 0;
  var value = s.investments.properties[0].value;
  var w0 = s.personalWealth;
  assert.ok(w.Investments.sellProperty(s, s.investments.properties[0].id));
  assert.near(s.personalWealth - w0, value * 0.95, 1);
});

test('Oppstartsselskaper gir svar etter noen år', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 1e7;
  for (var i = 0; i < 5; i++) assert.ok(w.Investments.invest(s, w.rand));
  assert.equal(s.investments.startups.length, 5);
  s.day += 360 * 5;
  w.Investments.monthly(s, w.rand);
  assert.equal(s.investments.startups.length, 0);
  assert.ok(s.log.some(function (l) { return /🚀|🦄/.test(l.text); }));
});

test('Investeringer teller med i formuen og deles ved arv', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 1e7;
  var net = w.Personal.netWorth(s);
  w.Investments.deposit(s, 4e6);
  assert.near(w.Personal.netWorth(s), net, 1);
  s.person.children.push({ id: 7, name: 'A Berg', birthDay: -360 * 30, talent: 3, trainee: false, interest: 'kaffebar', trait: 'sosial' });
  s.person.children.push({ id: 8, name: 'B Berg', birthDay: -360 * 30, talent: 3, trainee: false, interest: 'kaffebar', trait: 'sosial' });
  w.Personal.resolveSuccession(s, 'child:7', {});
  assert.near(s.investments.funds.indeks.value, 2e6, 1, 'halvparten av fondet');
});

// ---------- Fase 16 ----------

test('Gamle lagringer: aksjefondet blir indeksfond, boligene får type og land', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.investments = { fund: 500000, fundPaid: 400000, properties: [{ id: 3, value: 3e6, boughtDay: 1 }], startups: [] };
  w.Engine.ensureFields(s);
  var i = s.investments;
  assert.equal(i.fund, undefined);
  assert.equal(i.funds.indeks.value, 500000);
  assert.equal(i.funds.indeks.paid, 400000);
  assert.equal(i.funds.gull.value, 0);
  assert.equal(i.properties[0].type, 'leilighet');
  assert.equal(i.properties[0].market, 'norge');
  assert.equal(i.paidIn, 3.4e6);
  assert.near(w.Investments.gain(s), 100000, 1, 'gevinsten fra det gamle fondet');
});

test('Krise: aksjefond faller, gull og obligasjoner stiger', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 1e7;
  ['indeks', 'gull', 'obligasjon', 'rente'].forEach(function (id) { w.Investments.deposit(s, 1e6, id); });
  s.modifiers.push({ id: 99, label: 'Finanskrise', daysLeft: 60, demandMult: 0.75, costMult: 1, good: false });
  var mid = function () { return 0.5; };   // ingen tilfeldig svingning
  w.Investments.monthly(s, mid);
  var f = s.investments.funds;
  assert.below(f.indeks.value, 1e6, 'indeksfondet faller');
  assert.above(f.gull.value, 1e6 * 1.04, 'gull stiger');
  assert.above(f.obligasjon.value, 1e6 * 1.01, 'obligasjoner stiger');
  assert.near(f.rente.value, 1e6 * (1 + 0.035 / 12), 1, 'rentefondet går som vanlig');
});

test('Bransjefondet følger konsernet, fremvoksende markeder følger valutaen', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 1e7;
  w.Investments.deposit(s, 1e6, 'bransje');
  w.Investments.deposit(s, 1e6, 'fremvoksende');
  var mid = function () { return 0.5; };
  s.monthHistory = [{ revenue: 100000, profit: 0 }];
  w.Investments.monthly(s, mid);              // første måned: bare grunnlaget
  var b0 = s.investments.funds.bransje.value, e0 = s.investments.funds.fremvoksende.value;
  s.monthHistory.push({ revenue: 50000, profit: 0 });   // omsetningen halvert
  w.Config.markets.forEach(function (m) { if (m.id !== 'norge') s.fx[m.id] = 0.9; });   // valutaene faller 10 %
  w.Investments.monthly(s, mid);
  assert.below(s.investments.funds.bransje.value, b0, 'bransjefondet falt med konsernet');
  assert.below(s.investments.funds.fremvoksende.value, e0 * 0.9, 'fremvoksende falt med valutaen');
});

test('Boliger: type og land, oppussing, lån og salg', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 5e7;
  var dk = w.Investments.propertyPrice(s, 'naering', 'danmark');
  var no = w.Investments.propertyPrice(s, 'leilighet', 'norge');
  assert.above(dk, no, 'næringsbygg koster mer');
  assert.ok(w.Investments.buyProperty(s, 'naering', 'danmark'));
  var p = s.investments.properties[0];
  assert.equal(p.type, 'naering');
  assert.equal(p.market, 'danmark');
  // Oppussing: ingen leie i to måneder, så høyere verdi og leie
  var y0 = w.Investments.propertyYield(p);
  assert.ok(w.Investments.renovate(s, p.id));
  assert.equal(w.Investments.propertyRent(p), 0);
  assert.ok(!w.Investments.renovate(s, p.id), 'kan ikke pusse opp to ganger samtidig');
  var noise = function () { return 0.5; };
  w.Investments.monthly(s, noise);
  w.Investments.monthly(s, noise);
  assert.equal(p.level, 1);
  assert.above(w.Investments.propertyYield(p), y0);
  // Lån: pengene går til formuen, nettoverdien endres ikke, renta trekkes hver måned
  var net0 = w.Personal.netWorth(s);
  var cash0 = s.personalWealth;
  assert.ok(w.Investments.borrow(s, p.id));
  assert.above(s.personalWealth, cash0);
  assert.near(w.Personal.netWorth(s), net0, 1, 'lån endrer ikke nettoformuen');
  assert.ok(p.loan <= p.value * 0.6 + 1);
  assert.equal(w.Investments.maxLoan(p), 0, 'kan ikke låne mer enn 60 %');
  // Salg: lånet betales først
  var loan = p.loan, value = p.value, before = s.personalWealth;
  assert.ok(w.Investments.sellProperty(s, p.id));
  assert.near(s.personalWealth - before, value * 0.95 - loan, 1);
});

test('Rente på boliglån legges til lånet når du ikke har penger', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 3e6;
  w.Investments.buyProperty(s, 'leilighet', 'norge');
  var p = s.investments.properties[0];
  w.Investments.borrow(s, p.id, 1e6);
  s.personalWealth = 0;
  var before = p.loan;
  w.Investments.monthly(s, function () { return 0.99; });   // ingen tomgang eller skade (0.99 > sjansene)
  assert.above(p.loan, before);
  assert.ok(s.personalWealth >= 0);
});

test('Fast sparing: en andel av lønna går til valgt fond hver måned', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.person.salary = 100000;
  s.personalWealth = 1e6;
  w.Investments.setAutoSave(s, 0.3, 'rente');
  assert.equal(w.Investments.autoSaveAmount(s), Math.round(100000 * (1 - w.Config.person.incomeTax) * 0.3));
  w.Investments.monthly(s, function () { return 0.5; });
  assert.above(s.investments.funds.rente.value, 0);
  w.Investments.setAutoSave(s, 0.9);
  assert.equal(s.investments.autoSave.share, w.Config.investments.autoSaveMax, 'høyst halve lønna');
  s.personalWealth = 0;
  w.Investments.monthly(s, function () { return 0.5; });
  assert.ok(s.personalWealth >= 0, 'sparer ikke penger du ikke har');
});

test('Portefølje: historikk, avkastning i år og risiko', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 1e7;
  assert.equal(w.Investments.risk(s), 0);
  w.Investments.deposit(s, 2e6, 'rente');
  var low = w.Investments.risk(s);
  w.Investments.deposit(s, 2e6, 'fremvoksende');
  assert.above(w.Investments.risk(s), low, 'mer risiko med fremvoksende markeder');
  assert.equal(w.Investments.riskLabel(low), 'Lav');
  for (var m = 0; m < 14; m++) { s.day += 30; w.Investments.monthly(s, w.rand); }
  assert.equal(s.investments.history.length, 14);
  assert.near(w.Investments.gain(s), w.Investments.value(s) - s.investments.paidIn, 1);
  T.noNaN(s.investments);
  assert.ok(isFinite(w.Investments.gainThisYear(s)));
});

test('Lange spill med investeringer gir ingen NaN', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 3e7;
  s.person.salary = 60000;
  w.Investments.setAutoSave(s, 0.2, 'indeks');
  w.Investments.buyProperty(s, 'feriebolig', 'brasil');
  w.Investments.borrow(s, s.investments.properties[0].id);
  ['bransje', 'gull'].forEach(function (id) { w.Investments.deposit(s, 1e6, id); });
  T.run(w, s, 720);
  T.noNaN(s.investments);
  assert.ok(isFinite(w.Personal.netWorth(s)));
});

test('Avkastning i år starter på null ved nyttår', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 1e7;
  w.Investments.deposit(s, 5e6, 'indeks');
  s.day = 330;
  w.Investments.monthly(s, w.rand);           // november
  var total = w.Investments.gain(s);
  assert.near(w.Investments.gainThisYear(s), total, 1, 'første år: alt teller som i år');
  s.day = 360;
  w.Investments.monthly(s, w.rand);           // siste dag i desember
  s.day = 361;
  assert.near(w.Investments.gainThisYear(s), 0, 1, 'nytt år begynner på null');
  s.day = 390;
  w.Investments.monthly(s, w.rand);
  assert.near(w.Investments.gainThisYear(s), w.Investments.gain(s) - s.investments.yearStart.gain, 1);
});

// ---------- Fase 17 ----------

test('Kurser for alle fondene, også de du ikke eier, og minigraf-data', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  for (var m = 0; m < 14; m++) { s.day += 30; w.Investments.monthly(s, w.rand); }
  var idx = s.investments.fundIndex;
  w.Config.investments.funds.forEach(function (f) { assert.ok(idx[f.id] > 0 && idx[f.id] !== 1, f.id + ' har en kurs'); });
  assert.equal(w.Investments.fundSeries(s, 'gull', 12).length, 12);
  assert.equal(s.investments.funds.gull.value, 0, 'du eier fortsatt ingenting');
});

test('Boliger husker kjøpspris og tomme måneder, oppstart har fremdrift og historikk', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 2e7;
  w.Investments.buyProperty(s, 'feriebolig', 'norge');
  var p = s.investments.properties[0];
  assert.equal(p.paid, p.value);
  w.Investments.monthly(s, function () { return 0.01; });   // alt slår til: tom og skadet
  assert.ok(p.lastEmpty, 'sto tom');
  assert.above(p.lastDamage, 0, 'skade');
  w.Investments.invest(s, w.rand);
  var st = s.investments.startups[0];
  assert.equal(w.Investments.startupProgress(s, st), 0);
  s.day = Math.round((st.day + st.resolveDay) / 2);
  assert.near(w.Investments.startupProgress(s, st), 0.5, 0.01);
  s.day = st.resolveDay;
  w.Investments.monthly(s, w.rand);
  assert.equal(s.investments.startupLog.length, 1);
  assert.equal(s.investments.startupLog[0].name, st.name);
  var a = w.Investments.allocation(s);
  assert.equal(a.length, 4);
  assert.above(a[2].value, 0, 'boligene er med i fordelingen');
});
