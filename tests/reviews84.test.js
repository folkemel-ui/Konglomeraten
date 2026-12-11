// Fase 84: anmeldelser med stemme – bygget av produktene, prisen, hyllene og bransjen, og sjelden samme tekst på rad.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w, ind) {
  var s = w.Engine.newGame(ind || 'bakeri', 'Bakst', 'Kari Berg');
  w.Engine.ensureFields(s);
  s.day = 100;
  return s;
}
var CALM = { price: 0, shelves: 0, quality: 0, products: 0, admin: 0 };
function parts(o) { var p = {}; Object.keys(CALM).forEach(function (k) { p[k] = o && o[k] !== undefined ? o[k] : 0; }); return p; }
function seq(vals) { var i = 0; return function () { return vals[i++ % vals.length]; }; }

test('Anmeldelser 84: en prisøkning siden sist gir en anmeldelse om prisen, med kronebeløpet', function () {
  var w = T.world(), R = w.Reviews;
  var s = game(w), sat = w.Satisfaction.ensure(s);
  sat.priceSeen = 59;
  s.business.price = 79;
  var r = R.write(s, sat, parts({ price: -9 }), 2, seq([0.1, 0.3, 0.5, 0.7]));
  assert.equal(r.topic, 'price_bad', r.text);
  assert.ok(/79 kr|Prisen/.test(r.text.replace(/ /g, ' ')), r.text);
  assert.equal(sat.priceSeen, 79, 'prisen huskes til neste gang');
});

test('Anmeldelser 84: nytt produkt og høy pris gir «nytt, men dyrt» med navnet på produktet', function () {
  var w = T.world(), R = w.Reviews;
  var s = game(w), sat = w.Satisfaction.ensure(s);
  var prod = w.Config.products.bakeri[1];
  s.research.done[prod.id] = s.day - 5;
  s.business.price = 112;
  var seen = {};
  for (var i = 0; i < 40; i++) { var r = R.write(s, sat, parts({ price: -9 }), 2, w.Investments.dayNoise(i, 7100)); seen[r.topic] = r.text; }
  assert.ok(seen.new_price, 'emnet finnes: ' + Object.keys(seen).join(','));
  assert.ok(seen.new_price.toLowerCase().indexOf(prod.label.toLowerCase()) >= 0 && /112 kr/.test(seen.new_price.replace(/ /g, ' ')), seen.new_price);
});

test('Anmeldelser 84: samme mal kommer ikke igjen før minst fire andre har vært brukt', function () {
  var w = T.world(), R = w.Reviews, n = 4;
  ['kaffebar', 'bakeri', 'matbil', 'verksted', 'klesmerke', 'app'].forEach(function (ind) {
    var s = game(w, ind), sat = w.Satisfaction.ensure(s), ids = [], r;
    for (var i = 0; i < 120; i++) {
      var stars = [4, 3, 4, 2, 5, 3][i % 6];
      r = R.write(s, sat, parts({ price: i % 5 === 0 ? -8 : 1, shelves: i % 7 === 0 ? -8 : 0 }), stars, w.Investments.dayNoise(i, 7000));
      assert.ok(r.text && r.text.indexOf('{') < 0, ind + ': tom eller uferdig tekst: ' + r.text);
      ids.push(r.id);
    }
    for (i = 1; i < ids.length; i++) {
      var back = ids.slice(Math.max(0, i - n), i);
      assert.ok(back.indexOf(ids[i]) < 0, ind + ': ' + ids[i] + ' kom igjen etter færre enn ' + n);
    }
  });
});

test('Anmeldelser 84: bransjens egne ord, og appen får ikke tekster om sted og betjening', function () {
  var w = T.world(), R = w.Reviews;
  var app = game(w, 'app'), sa = w.Satisfaction.ensure(app), texts = [];
  for (var i = 0; i < 80; i++) texts.push(R.write(app, sa, parts({ shelves: i % 3 ? 0 : -8 }), [4, 3, 2, 5][i % 4], w.Investments.dayNoise(i, 7000)).text);
  assert.ok(!texts.some(function (t) { return /betjening|faste sted|svigermor|Stedet/.test(t); }), texts.filter(function (t) { return /betjening|faste sted|svigermor|Stedet/.test(t); }).join(' | '));
  assert.ok(texts.some(function (t) { return /lisens|appen|versjon|kundestøtten|oppdatering/i.test(t); }), 'appens egne ord');
  var mb = game(w, 'matbil'), sm = w.Satisfaction.ensure(mb), shelf = R.write(mb, sm, parts({ shelves: -20 }), 2, seq([0.05, 0.1, 0.2, 0.3]));
  assert.equal(shelf.topic, 'shelves', shelf.text);
  assert.ok(/mat|luka|igjen/i.test(shelf.text), shelf.text);
});

test('Anmeldelser 84: et år i spillet gir mange ulike tekster og aldri samme to ganger på rad', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.money = 2e6;
  delete s.satisfaction;   // som en gammel lagring
  T.run(w, s, 360);
  var texts = [], orig;
  T.noNaN(s.satisfaction);
  var w2 = T.world(), s2 = w2.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg'); s2.money = 2e6;
  orig = w2.Reviews.write;
  w2.Reviews.write = function () { var r = orig.apply(null, arguments); texts.push(r.text); return r; };
  T.run(w2, s2, 360);
  var uniq = {}; texts.forEach(function (t) { uniq[t] = 1; });
  assert.above(Object.keys(uniq).length, 20, 'ulike tekster');
  for (var i = 1; i < texts.length; i++) assert.ok(texts[i] !== texts[i - 1], 'likt på rad: ' + texts[i]);
});
