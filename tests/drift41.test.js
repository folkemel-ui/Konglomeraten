// Fase 41: plass til flere timer og kassaprognosen med vanlig salg.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Fase 41: hoursRoom sier hvor mye en oppgave kan få', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.hours.production = 4; s.hours.sales = 3; s.hours.admin = 3;
  var used = 10;
  assert.equal(w.Engine.hoursRoom(s, 'production'), w.Config.hoursPerDay - used + 4);
  w.Engine.setHours(s, 'production', 99);
  assert.equal(s.hours.production, w.Engine.hoursRoom(s, 'production'));
  assert.ok(s.hours.production + 6 <= w.Config.hoursPerDay);
});

test('Fase 41: salget de siste 7 dagene lagres og gir en prognose', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  assert.equal(w.Engine.avgSales(s), null);
  assert.equal(w.Engine.salesForecast(s, 5).join(','), '0,0,0,0,0');
  T.run(w, s, 10);
  assert.equal(s.salesDays.length, 7);
  var avg = w.Engine.avgSales(s);
  assert.ok(avg.cash > 0, 'kontantsalg');
  var f = w.Engine.salesForecast(s, 30);
  assert.equal(f.length, 30);
  var lag = w.Config.invoiceEveryDays + (w.Engine.industry(s).creditDays || 0);
  assert.ok(Math.abs(f[0] - (avg.cash - avg.ordered)) < 1e-6);
  if (lag < 30 && avg.credit > 0) assert.ok(f[29] > f[0], 'kredittsalget kommer etter kredittiden');
  T.noNaN(s);
});
