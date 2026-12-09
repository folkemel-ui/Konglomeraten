// Fase 51: leverandørtilbudet viser et anslag, og bransjene har vanskelighetsgrad.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Start 51: leverandørtilbudet sier hvor mye du sparer', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 10);
  s.money = 50000;
  var ev = w.Events.EVENTS.filter(function (e) { return e.id === 'supplier-deal'; })[0];
  ev.run(s);
  var d = s.decisions[s.decisions.length - 1];
  var hint = d.choices[0].hint;
  var save = w.Events.dealSaving(s, 0.25, 60);
  assert.ok(save > 0, 'sparer noe: ' + save);
  assert.ok(/sparer ca\./.test(hint), hint);
  assert.ok(hint.indexOf(w.Engine.formatMoney(save)) >= 0, hint);
});

test('Start 51: hver bransje har vanskelighetsgrad, og én er anbefalt', function () {
  var w = T.world();
  var ids = Object.keys(w.Config.industries);
  ids.forEach(function (id) { assert.ok(['lett', 'middels', 'krevende'].indexOf(w.Config.industries[id].difficulty) >= 0, id); });
  assert.equal(ids.filter(function (id) { return w.Config.industries[id].recommended; }).length, 1);
});
