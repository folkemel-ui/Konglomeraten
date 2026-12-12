// Fase 112: Engine.tick er en fast liste med navngitte steg (Engine.SYSTEMS).
var T = require('./run');
var test = T.test, assert = T.assert;

// Pakker inn hvert steg så rekkefølgen de kjøres i, kan leses av. extra[id] kjøres etter steget.
function spy(w, extra) {
  var ran = [];
  w.Engine.SYSTEMS.forEach(function (sys) {
    var run = sys.daily;
    sys.daily = function (c) { ran.push(sys.id); if (run) run(c); if (extra && extra[sys.id]) extra[sys.id](c); };
  });
  return ran;
}
function game(w) {
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  s.day = 100;
  return s;
}

test('Systemer 112: lista har unike navn, og den faste rekkefølgen holder', function () {
  var w = T.world(), L = w.Engine.SYSTEMS, ids = L.map(function (x) { return x.id; });
  assert.equal(new Set(ids).size, ids.length, 'unike id-er');
  L.forEach(function (x) { assert.ok((x.daily || x.monthEnd || x.yearEnd) && x.label, x.id); });   // fase 113: krokene
  var at = function (id) { var i = ids.indexOf(id); assert.ok(i >= 0, id); return i; };
  assert.ok(at('supply-deliver') === 0);
  assert.ok(at('production') < at('sales') && at('sales') < at('waste'));
  assert.ok(at('group') < at('month-bills') && at('month-bills') < at('pay-bills') && at('pay-bills') < at('credit'));
  assert.ok(at('books') < at('staff') && at('marketing') < at('manager-record'));
  assert.ok(at('charity') < at('close-month') && at('close-month') < at('stock') && at('stock') < at('rivals'));
  assert.equal(ids[ids.length - 1], 'day-end');
});

test('Systemer 112: en vanlig dag kjører alle stegene i listens rekkefølge', function () {
  var w = T.world(), ran = spy(w), s = game(w);
  w.Engine.tick(s);
  assert.equal(ran.join(','), w.Engine.SYSTEMS.map(function (x) { return x.id; }).join(','));
  assert.equal(s.day, 101);
});

test('Systemer 112: konkurs midt på dagen hopper over resten, men dagen avsluttes', function () {
  var w = T.world(), ran = spy(w), s = game(w);
  s.money = 0;
  w.Engine.addBill(s, 'rent', 'Husleie', 80000, s.day - w.Config.graceDays - 2);
  w.Engine.tick(s);
  assert.ok(s.gameOver);
  ['staff', 'marketing', 'personal', 'close-month', 'stock', 'achievements'].forEach(function (id) { assert.ok(ran.indexOf(id) < 0, id + ' kjøres ikke'); });
  ['credit', 'books', 'investor', 'day-end'].forEach(function (id) { assert.ok(ran.indexOf(id) >= 0, id + ' kjøres'); });
  assert.equal(s.day, 100, 'dagen telles ikke opp når spillet er slutt');
});

test('Systemer 112: slutter spillet i privatlivet, går resten av den blokka som før, men ikke månedsslutten', function () {
  var w = T.world();
  var ran = spy(w, { personal: function (c) { w.Engine.endGame(c.state, 'died', 'Test'); } });
  var s = game(w);
  s.day = 120;   // månedsslutt
  w.Engine.tick(s);
  assert.ok(ran.indexOf('football') >= 0 && ran.indexOf('charity') >= 0, 'samme sjekk for hele blokka, som før');
  assert.ok(ran.indexOf('close-month') < 0 && ran.indexOf('stock') < 0);
  assert.equal(s.monthHistory.length, 0, 'ingen månedsslutt');
});
