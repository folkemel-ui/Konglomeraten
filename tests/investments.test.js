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
  assert.near(f.rente.value, 1e6, 1e6 * 0.006, 'rentefondet er nesten upåvirket av krisen');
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
  assert.equal(a.length, 5);
  assert.above(a[2].value, 0, 'boligene er med i fordelingen');
});

// ---------- Fase 18 ----------

test('Syklus: fasene kommer etter hverandre, og renta ligger etter', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var mk = s.investments.market;
  assert.ok(mk.period >= 72 && mk.period <= 120);
  var seen = {}, rates = [];
  for (var m = 0; m < 130; m++) {
    s.day += 30;
    w.Investments.monthly(s, function () { return 0.5; });
    seen[w.Investments.marketPhase(s).id] = true;
    rates.push(mk.rate);
  }
  assert.equal(Object.keys(seen).length, 4, 'alle fire fasene');
  var c = w.Config.investments.cycle;
  assert.ok(Math.min.apply(null, rates) >= c.baseRate - c.rateAmp - 1e-9 && Math.max.apply(null, rates) <= c.baseRate + c.rateAmp + 1e-9);
  assert.near(w.Investments.mortgageRate(s), mk.rate + c.mortgageMargin, 1e-9);
});

test('Syklus: indeksfondet går bedre i oppgang enn i nedgang, og boligprisene følger med', function () {
  var w = T.world();
  function month(pos) {
    var s = w.Engine.newGame('kaffebar');
    s.personalWealth = 1e7;
    w.Investments.deposit(s, 1e6, 'indeks');
    s.investments.market.pos = pos;
    var price = w.Investments.propertyPrice(s, 'leilighet', 'norge');
    s.day = 30;
    w.Investments.monthly(s, function () { return 0.5; });
    return { fund: s.investments.funds.indeks.value, idx: s.investments.market.propIndex, price: price };
  }
  var up = month(Math.PI / 2 - 0.2), down = month(3 * Math.PI / 2 - 0.2);
  assert.above(up.fund, down.fund);
  assert.above(up.idx, 1);
  assert.below(down.idx, 1);
});

test('Utbytte i desember: reinvesteres som standard, eller tas ut', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 1e7;
  w.Investments.deposit(s, 1e6, 'indeks');
  w.Investments.deposit(s, 1e6, 'rente');
  assert.ok(w.Investments.setReinvest(s, 'rente', false));
  assert.ok(!w.Investments.setReinvest(s, 'gull', false), 'gull gir ikke utbytte');
  s.day = 360;   // siste dag i desember
  var cash = s.personalWealth;
  w.Investments.monthly(s, function () { return 0.5; });
  var d = s.investments.dividends;
  assert.above(d.last.indeks, 0);
  assert.above(d.last.rente, 0);
  assert.near(s.personalWealth - cash, d.last.rente, 1, 'bare rentefondets utbytte ble utbetalt');
  assert.equal(d.total, d.last.rente);
  assert.ok(s.log.some(function (l) { return /Utbytte/.test(l.text); }));
  s.day = 390;
  var c2 = s.personalWealth;
  w.Investments.monthly(s, function () { return 0.5; });
  assert.near(s.personalWealth, c2, 1, 'ikke utbytte i januar');
});

test('Utbygging: tomt, bygging, forsinkelser og salg med fortjeneste', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 5e7;
  var fin = w.Build.finishedValue(s, 'boligprosjekt', 'norge');
  assert.ok(w.Build.buyPlot(s, 'boligprosjekt', 'norge'));
  var p = s.investments.projects[0];
  assert.equal(p.stage, 'tomt');
  assert.ok(w.Build.problem(s, 'sell', p.id), 'kan ikke selge før det er ferdig');
  assert.ok(w.Build.start(s, p.id));
  assert.equal(p.stage, 'bygger');
  var net = w.Investments.value(s);
  assert.near(net, p.paid, 1, 'under bygging er prosjektet verdt det du har betalt');
  for (var m = 0; m < 20 && p.stage !== 'ferdig'; m++) { s.day += 30; w.Investments.monthly(s, function () { return 0.5; }); }
  assert.equal(p.stage, 'ferdig');
  assert.ok(m >= 6, 'minst seks måneder');
  var before = s.personalWealth;
  assert.ok(w.Build.sell(s, p.id));
  assert.equal(s.investments.projects.length, 0);
  assert.above(s.personalWealth - before, p.paid, 'fortjeneste (ca. 25 % før forsinkelser)');
  assert.near((s.personalWealth - before) / fin, 0.95, 0.15);
});

test('Utbygging: behold gir boliger, og mangler du penger står byggingen stille', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 5e7;
  w.Build.buyPlot(s, 'naeringsprosjekt', 'sverige');
  var p = s.investments.projects[0];
  w.Build.start(s, p.id);
  p.waiting = 100000;
  s.personalWealth = 0;
  var left = p.monthsLeft;
  s.day += 30;
  w.Investments.monthly(s, function () { return 0.5; });
  assert.equal(p.monthsLeft, left, 'står stille');
  assert.equal(p.waiting, 100000);
  s.personalWealth = 1e6;
  s.day += 30;
  w.Investments.monthly(s, function () { return 0.5; });
  assert.equal(p.waiting, 0, 'betalt når pengene kom');
  p.stage = 'ferdig';
  var n = s.investments.properties.length;
  assert.ok(w.Build.keep(s, p.id));
  assert.equal(s.investments.properties.length, n + 1);
  assert.equal(s.investments.properties[n].type, 'naering');
});

test('Samleobjekter: auksjon, skjult verdi, salg tar tid, og de gir ro', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 5e7;
  var lots = w.Collect.lots(s);
  assert.equal(lots.length, w.Config.investments.lotsPerMonth);
  assert.equal(w.Collect.lots(s), lots, 'samme auksjon resten av måneden');
  var lot = lots[0];
  var est = w.Collect.estimate(lot);
  assert.ok(est[0] < lot.price && est[1] > lot.price);
  var relief0 = w.Personal.stressChange(s);
  assert.ok(w.Collect.buy(s, lot.id));
  assert.ok(!w.Collect.buy(s, lot.id), 'kan ikke kjøpe to ganger');
  var x = s.investments.collection[0];
  assert.near(x.value, lot.price * lot.q, 1);
  assert.below(w.Personal.stressChange(s), relief0, 'mindre stress');
  assert.ok(w.Collect.sell(s, x.id));
  var months = w.Collect.typeDef(x.type).sellMonths;
  var cash = s.personalWealth;
  for (var m = 0; m < months; m++) { s.day += 30; w.Investments.monthly(s, function () { return 0.5; }); }
  assert.equal(s.investments.collection.length, 0, 'solgt etter ' + months + ' mnd');
  assert.above(s.personalWealth, cash);
  s.day += 30;
  assert.ok(w.Collect.lots(s)[0].id !== lot.id, 'ny auksjon neste måned');
});

test('Fase 18: lange spill med utbygging og samling gir ingen NaN, og arv deler alt', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 8e7;
  w.Build.buyPlot(s, 'boligprosjekt', 'danmark');
  w.Build.start(s, s.investments.projects[0].id);
  w.Collect.lots(s).forEach(function (l) { w.Collect.buy(s, l.id); });
  w.Investments.deposit(s, 2e6, 'indeks');
  T.run(w, s, 720);
  T.noNaN(s.investments);
  assert.ok(isFinite(w.Personal.netWorth(s)));
  assert.ok(isFinite(w.Investments.risk(s)));
});

test('Oversikt: varsel for boliglån nær taket og ferdig prosjekt, og tall for Privat', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  w.DevTools.apply(s, 'unlock');
  s.personalWealth = 4e7;
  w.Investments.buyProperty(s, 'leilighet', 'norge');
  w.Investments.borrow(s, s.investments.properties[0].id);
  w.Build.buyPlot(s, 'boligprosjekt', 'norge');
  s.investments.projects[0].stage = 'ferdig';
  var ids = w.Advisor.alerts(s).map(function (a) { return a.id; });
  assert.ok(ids.indexOf('mortgage') >= 0, 'lånevarsel');
  assert.ok(ids.indexOf('build-done-' + s.investments.projects[0].id) >= 0, 'prosjektvarsel');
  var fig = w.Advisor.tabFigures(s).find(function (f) { return f.tab === 'privat'; });
  assert.ok(/investert/.test(fig.value), fig.value);
});
