// Fase 80: daglig leder prøver prisen opp og ned, husker hvordan kundene svarte, og forteller hva den lærte.
var T = require('./run');
var test = T.test, assert = T.assert;

function hired(w) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.money = 1e6;
  w.Manager.hire(s);
  return s;
}
// En uke med salg: sold kunder om dagen (alle som kom, ble betjent).
function week(w, s, customers) {
  for (var i = 0; i < w.Config.manager.priceEvery; i++) w.Manager.record(s, { demand: customers, sold: customers });
}

test('Leder 80: måler en uke, prøver en ny pris en uke, og beholder den når den tjente mer', function () {
  var w = T.world(), M = w.Manager;
  var s = hired(w);
  var p0 = s.business.price, cost = w.Engine.unitCost(s);
  week(w, s, 100);
  var p1 = s.business.price;
  assert.equal(p1, Math.round(p0 * 1.05), 'prøver litt høyere');
  assert.ok(/Prøver/.test(M.trialStatus(s).now));
  // Litt færre kunder, men mer per kunde: tjener mer
  var fewer = Math.floor(100 * (p0 - cost) / (p1 - cost)) + 2;
  week(w, s, fewer);
  var l = M.trialStatus(s).lesson;
  assert.ok(l.kept, l.text);
  assert.equal(s.business.price, p1);
  assert.ok(/^Prøvde \d+ kr: \d+ færre kunder om dagen, men \+[\d  ]+ kr\/dag\. Beholder \d+ kr\.$/.test(l.text), l.text);
  assert.ok(s.log.some(function (x) { return /Beholder/.test(x.text); }), 'i loggen');
  assert.equal(M.trialStatus(s).memory.length, 2);
});

test('Leder 80: går tilbake når testen tapte, prøver motsatt vei, og hviler etter to bom', function () {
  var w = T.world(), M = w.Manager;
  var s = hired(w);
  var p0 = s.business.price;
  week(w, s, 100);
  week(w, s, 70);   // mye færre kunder: tap
  var l = M.trialStatus(s).lesson;
  assert.ok(!l.kept);
  assert.equal(s.business.price, p0, 'tilbake til den gamle prisen');
  assert.ok(/Går tilbake til/.test(l.text), l.text);
  week(w, s, 100);
  assert.equal(s.business.price, Math.round(p0 * 0.95), 'prøver lavere neste gang');
  week(w, s, 100);   // like mange kunder til lavere pris: tap igjen
  assert.equal(s.business.price, p0);
  assert.ok(/[Pp]røver igjen om en måned/.test(M.trialStatus(s).lesson.text));
  assert.ok(/sitter/.test(M.trialStatus(s).now));
  week(w, s, 100);
  assert.equal(s.business.price, p0, 'hviler');
});

test('Leder 80: du endrer prisen selv – lederen begynner å måle fra den', function () {
  var w = T.world(), M = w.Manager;
  var s = hired(w);
  week(w, s, 100);
  w.Engine.setPrice(s, s.business.price + 7);
  var mine = s.business.price;
  w.Manager.record(s, { demand: 100, sold: 100 });
  assert.equal(s.business.price, mine);
  assert.ok(/Måler/.test(M.trialStatus(s).now));
});

test('Leder 80: altfor høy pris rettes med regnestykket, og et halvt år i spillet går uten feil', function () {
  var w = T.world(), M = w.Manager;
  var s = hired(w);
  s.business.price = Math.round(s.business.price * 3);
  var p0 = s.business.price;
  week(w, s, 20);
  assert.below(s.business.price, p0);
  assert.ok(/langt unna/.test(M.trialStatus(s).lesson.text));
  var g = hired(w);
  T.run(w, g, 180);
  T.noNaN(g.business.manager);
  assert.ok(g.log.some(function (x) { return /Prøvde/.test(x.text); }) || g.business.manager.pricing.rest > 0, 'har prøvd seg fram');
});

// Funnet i en ekte lagring fra år 45: prisen sto på taket (5 000 kr), og lederen begynte på nytt hver uke uten å lære noe.
test('Leder 80: på pristaket prøver lederen nedover i stedet for å stå fast', function () {
  var w = T.world(), M = w.Manager;
  var s = hired(w);
  s.business.price = w.Config.manager.trial.maxPrice;
  s.business.manager.pricing = null;
  w.Engine.capacity = function () { return 5; };   // som i lagringen: kundene vil ha mer enn du lager
  w.Engine.expectedDemand = function () { return 50; };
  w.Supply.capacity = function () { return 1e6; };
  week(w, s, 5);
  assert.equal(s.business.price, Math.round(5000 * 0.95), 'tester under taket');
  week(w, s, 5);   // like mange kunder til lavere pris: tap, tilbake til taket
  assert.equal(s.business.price, 5000);
  assert.ok(/Går tilbake til 5 000 kr/.test(M.trialStatus(s).lesson.text.replace(/\u00a0/g, ' ')), M.trialStatus(s).lesson.text);
  assert.ok(s.log.some(function (x) { return /👔/.test(x.text); }), 'lærdommen står i loggen');
});
