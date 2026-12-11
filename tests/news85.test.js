// Fase 85: avisen som lokalavis (varierte overskrifter, «Kaffebaren i Storgata utvider – igjen») og kortere logglinjer.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w, ind) {
  var s = w.Engine.newGame(ind || 'kaffebar', 'Bønna', 'Kari Berg');
  w.Engine.ensureFields(s);
  s.money = 1e7;
  s.day = 40;
  return s;
}

test('Avis 85: nytt utsalg gir en lokal sak – første gang om stedet, så «igjen» eller nummeret', function () {
  var w = T.world(), N = w.News;
  var s = game(w);
  var street = N.street(s);
  assert.ok(w.Config.news.streets.indexOf(street) >= 0, street);
  assert.equal(N.local(s), 'Kaffebaren i ' + street);
  assert.ok(w.Engine.openOutlet(s, 'sentrum'));
  var first = s.news.list[0];
  assert.ok(/i sentrum/.test(first.head) && first.tag === 'Lokalt', first.head);
  s.day += 30;
  assert.ok(w.Engine.openOutlet(s, 'kjopesenter'));
  var again = s.news.list[0].head;
  assert.ok(/igjen|Nummer 3|enda et sted|Ingen stopp/.test(again), again);
  assert.ok(!/\{/.test(first.head + again), 'ingen uferdige felt');
});

test('Avis 85: samme overskrift kommer ikke to ganger på rad, og gata er fast for bedriften', function () {
  var w = T.world(), N = w.News;
  var s = game(w), prev = null;
  for (var i = 0; i < 30; i++) {
    s.day++;
    var h = N.say(s, 'competitor', { c: 'KaffeKupp' });
    assert.ok(h && h !== prev, 'likt på rad: ' + h);
    assert.ok(/KaffeKupp/.test(h), h);
    prev = h;
  }
  var s2 = game(w);
  assert.equal(N.street(s2), N.street(s), 'samme navn, samme gate');
});

test('Avis 85: kjente øyeblikk fra tidslinjen får avisens egne overskrifter', function () {
  var w = T.world();
  var s = game(w);
  w.Timeline.add(s, '🤝', 'Den første ansatte var på plass.', { key: 'ach:first-hire' });
  var head = s.news.list[0].head;
  assert.ok(head !== 'Den første ansatte var på plass' && /Bønna|Kaffebaren/.test(head), head);
  w.Timeline.add(s, '🧭', 'Noe helt nytt skjedde.', { key: 'ukjent-nokkel' });
  assert.equal(s.news.list[0].head, 'Noe helt nytt skjedde', 'ukjente øyeblikk som før');
});

test('Avis 85: kredittvurderingen gir høyst én sak per creditGap dager', function () {
  var w = T.world(), C = w.Credit;
  var s = game(w);
  var news = function () { return s.news.list.filter(function (n) { return n.tag === 'Finans'; }).length; };
  var c = C.ensure(s), changes = 0;
  C.update(s);
  var real = c.grade, other = real === 'BB' ? 'BBB' : 'BB';   // en annen karakter (ikke under B, ikke AAA)
  for (var i = 0; i < 4; i++) { s.day += 10; c.grade = other; C.update(s); if (c.grade !== other) changes++; }
  assert.equal(changes, 4, 'karakteren endret seg hver gang');
  assert.equal(news(), real === 'AAA' ? 0 : 1, 'saker: ' + news());
});

test('Logg 85: de vanligste linjene er korte, og forsinkelser har dato i stedet for dagnummer', function () {
  var w = T.world();
  var s = game(w);
  var sup = w.Supply.list(s)[0];
  w.Supply.order(s, sup.id, 100, true);
  var line = s.log[0].text;
  assert.ok(/^Autobestilt: 100 /.test(line) && line.length <= 80, line);
  var o = s.supply.orders[s.supply.orders.length - 1];
  o.eta = s.day; o.arrival = s.day + 4;
  s.day += 1;
  w.Supply.deliver(s);
  var late = s.log.find(function (l) { return /^Forsinket/.test(l.text); });
  assert.ok(late && /om 3 d \(\d+\. \w+\)/.test(late.text) && !/dag \d{3}/.test(late.text), late ? late.text : 'ingen linje');
});
