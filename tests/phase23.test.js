// Fase 23: leverandører du kan kjøpe, og dynastiets tidslinje.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Leverandør: kjøp gir billigere råvarer, sikker levering og egen inntekt', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var price0 = w.Supply.price(s, 'grossist');
  var cost = w.Supply.buyPrice(s, 'grossist');
  assert.ok(cost > 100000, 'en leverandør koster noe: ' + cost);
  assert.ok(w.Supply.buyProblem(s, 'grossist'), 'for lite penger i starten');
  assert.ok(!w.Supply.showBuy(s, 'grossist'), 'knappen vises ikke helt i starten');
  s.money = cost + 1000;
  var value0 = w.Engine.operatingValue(s);
  assert.ok(w.Supply.buy(s, 'grossist'));
  assert.equal(s.money, 1000);
  assert.ok(w.Supply.owns(s, 'grossist'));
  assert.ok(!w.Supply.buy(s, 'grossist'), 'kan ikke kjøpe to ganger');
  assert.ok(w.Supply.price(s, 'grossist') < price0, 'billigere råvarer');
  assert.ok(w.Engine.operatingValue(s) > value0, 'leverandøren teller med i selskapsverdien');
  // Kan ikke stenges av hendelser
  assert.equal(w.Supply.makeUnavailable(s, 'grossist', 45), false);
  assert.ok(w.Supply.isAvailable(s, 'grossist'));
  assert.ok(w.Supply.ownedIncome(s) > 0);
  // Tidslinjen har fått kjøpet
  assert.ok(s.timeline.list.some(function (e) { return /Storkjøkken-grossisten/.test(e.text); }));
});

test('Leverandør: inntekten kommer ved månedsslutt, og salg gir tilbake en del', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 2e6;
  w.Supply.buy(s, 'brenner');
  var paid = s.supply.owned.brenner.paid;
  T.run(w, s, 29);
  var rev = s.month.revenue;
  T.run(w, s, 1);
  T.noNaN(s);
  var money = s.money;
  var back = w.Supply.sellPrice(s, 'brenner');
  assert.equal(back, Math.round(paid * w.Config.supply.buyout.sellShare / 1000) * 1000);
  assert.ok(w.Supply.sell(s, 'brenner'));
  assert.equal(s.money, money + back);
  assert.ok(!w.Supply.owns(s, 'brenner'));
  assert.ok(rev >= 0);
});

test('Leverandør: konkurshendelsen rammer bare leverandører du ikke eier', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e7;
  w.Supply.list(s).forEach(function (x) { w.Supply.buy(s, x.id); });
  var ev = w.Events.EVENTS.find(function (e) { return e.id === 'supplier-bankrupt'; });
  assert.ok(!ev.when(s), 'ingen leverandør kan gå konkurs');
  assert.ok(s.achievements['own-supplier'] === undefined, 'prestasjonen sjekkes i tick');
  w.Achievements.check(s);
  assert.ok(s.achievements['own-supplier']);
});

test('Leverandør: alle bransjer har en fornuftig kjøpesum', function () {
  var w = T.world();
  Object.keys(w.Config.industries).forEach(function (id) {
    var s = w.Engine.newGame(id);
    w.Supply.list(s).forEach(function (x) {
      var p = w.Supply.buyPrice(s, x.id);
      assert.ok(p >= 50000 && p <= 2000000, id + '/' + x.id + ': ' + p);
    });
  });
});

test('Tidslinje: nytt spill starter med grunnleggelsen, milepæler kommer til', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Nordmann');
  assert.equal(s.timeline.list.length, 1);
  assert.equal(s.timeline.list[0].day, 1);
  assert.ok(/Kari Nordmann startet Bønna/.test(s.timeline.list[0].text), s.timeline.list[0].text);
  T.run(w, s, 120);
  T.noNaN(s);
  assert.ok(s.timeline.seen['ach:first-sale'], 'første salg står på tidslinjen');
  for (var i = 1; i < s.timeline.list.length; i++) assert.ok(s.timeline.list[i].day >= s.timeline.list[i - 1].day, 'sortert etter dag');
  var n = s.timeline.list.length;
  w.Timeline.check(s);
  assert.equal(s.timeline.list.length, n, 'ingenting legges til to ganger');
});

test('Tidslinje: gamle lagringer fylles ut med prestasjoner, generasjoner og familie', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.day = 900;
  s.achievements['first-sale'] = 2;
  s.achievements.ipo = 700;
  s.records.hadProfit = true;
  s.dynasty = [{ name: 'Ola Gründer', generation: 1, fromDay: 1, toDay: 500, age: 70, how: 'pensjonerte seg', netWorth: 1e6 }];
  s.person.generation = 2; s.person.startDay = 500; s.person.name = 'Per Arving';
  s.person.partner = { name: 'Lise', happiness: 70, sinceDay: 600 };
  s.megaprojects = { hovedkontor: 650 };
  delete s.timeline;
  w.Engine.ensureFields(s);
  var texts = s.timeline.list.map(function (e) { return e.day + ' ' + e.text; });
  assert.ok(/Ola Gründer startet/.test(s.timeline.list[0].text), texts.join(' | '));
  assert.ok(texts.some(function (t) { return /^500 Per Arving tok over som generasjon 2/.test(t); }), texts.join(' | '));
  assert.ok(texts.some(function (t) { return /^700 .*børsnotert/.test(t); }));
  assert.ok(texts.some(function (t) { return /^600 Per Arving og Lise/.test(t); }));
  assert.ok(texts.some(function (t) { return /^650 /.test(t); }));
  assert.ok(!texts.some(function (t) { return /overskudd/.test(t); }), 'første overskudd har ingen kjent dag og hoppes over');
  var ipo = s.timeline.list.find(function (e) { return e.day === 700; });
  assert.equal(ipo.gen, 2, 'børsnoteringen skjedde under generasjon 2');
  var years = w.Timeline.byYear(s);
  assert.ok(years[0].year >= years[years.length - 1].year, 'nyeste år først');
});

test('Tidslinje: generasjonsskifte og slutten på spillet havner på tidslinjen', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.person.children.push({ id: 999, name: 'Emma Etterfølger', birthDay: 1, talent: 3, trainee: false, interest: 'kaffebar', trait: Object.keys(w.Config.childTraits)[0] });
  s.person.startAge = 70;
  s.day = 400;
  w.Personal.resolveSuccession(s, 'child:999', { voluntary: true });
  assert.ok(s.timeline.list.some(function (e) { return /Emma Etterfølger tok over som generasjon 2/.test(e.text) && e.big; }));
  w.Engine.endGame(s, 'sold', 'Selskapet ble solgt.');
  var last = s.timeline.list[s.timeline.list.length - 1];
  assert.equal(last.text, 'Selskapet ble solgt.');
  assert.equal(last.icon, '🤝');
});
