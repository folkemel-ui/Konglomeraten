// Fase 113: stegene i Engine.SYSTEMS har daily, monthEnd og yearEnd; et steg kan skrus av, og tiden per steg kan måles.
var T = require('./run');
var test = T.test, assert = T.assert;

// Pakker inn alle krokene og noterer «id:krok» i den rekkefølgen de kjøres.
function spy(w) {
  var ran = [];
  w.Engine.SYSTEMS.forEach(function (sys) {
    ['daily', 'monthEnd', 'yearEnd'].forEach(function (k) {
      var fn = sys[k];
      if (fn) sys[k] = function (c) { ran.push(sys.id + ':' + k); fn(c); };
    });
  });
  return ran;
}
function game(w, day) {
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  s.day = day;
  return s;
}

test('Systemer 113: månedsslutten og årsslutten kjøres bare på riktig dag, i stegets plass i lista', function () {
  var w = T.world(), ran = spy(w);
  var s = game(w, 95);
  w.Engine.tick(s);
  assert.ok(!ran.some(function (x) { return /:(monthEnd|yearEnd)$/.test(x); }), 'vanlig dag');
  ran.length = 0;
  s = game(w, 120);
  w.Engine.tick(s);
  var me = ran.filter(function (x) { return /:monthEnd$/.test(x); });
  assert.equal(me.join(','), 'month-bills:monthEnd,close-month:monthEnd,new-month:monthEnd,wallet:monthEnd');   // fase 127: privatøkonomien sist
  assert.ok(ran.indexOf('month-bills:monthEnd') > ran.indexOf('mars:daily') && ran.indexOf('month-bills:monthEnd') < ran.indexOf('loans:daily'));
  assert.ok(ran.indexOf('close-month:monthEnd') > ran.indexOf('charity:daily') && ran.indexOf('new-month:monthEnd') < ran.indexOf('investor:daily'));
  assert.ok(ran.indexOf('close-month:yearEnd') < 0);
  assert.equal(s.monthHistory.length, 1);
  assert.equal(s.month.revenue, 0, 'ny måned');
  ran.length = 0;
  s = game(w, 360);
  w.Engine.tick(s);
  var i = ran.indexOf('close-month:monthEnd'), j = ran.indexOf('close-month:yearEnd'), k = ran.indexOf('new-month:monthEnd');
  assert.ok(i >= 0 && i < j && j < k, 'måned, så år, så ny måned');
  assert.equal(s.yearHistory.length, 1);
});

test('Systemer 113: et steg kan skrus av og på igjen', function () {
  var w = T.world(), E = w.Engine;
  assert.ok(!E.setSystem('finnes-ikke', false));
  assert.ok(E.setSystem('competitors', false));
  assert.ok(!E.systemIsOn('competitors'));
  var ran = spy(w), s = game(w, 95);
  E.tick(s);
  assert.ok(ran.indexOf('competitors:daily') < 0);
  E.setSystem('competitors', true);
  ran.length = 0;
  E.tick(s);
  assert.ok(ran.indexOf('competitors:daily') >= 0);
  assert.ok(E.system('football').focus === 'football' && E.system('space').focus === 'space', 'merket med systemet i fokusmodusen');
});

test('Systemer 113: tid per steg kan måles, og målingen slås av igjen', function () {
  var w = T.world(), E = w.Engine, tt = 0;
  E.startTiming(function () { return tt++; });
  var s = game(w, 95);
  E.tick(s);
  var tm = E.stopTiming();
  assert.ok(tm.group >= 1 && tm['day-end'] >= 1);
  assert.equal(Object.keys(tm).length, E.SYSTEMS.length, 'ett tall per steg som kjørte');
  var before = tt;
  E.tick(s);
  assert.equal(tt, before, 'ingen måling etter stopp');
});
