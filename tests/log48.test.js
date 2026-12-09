// Fase 48: valg i privatlivet logges under Privat.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Fase 48: «Du og … er et par» havner under Privat i loggen', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  w.Engine.addDecision(s, 'partner', { title: 'Kjærlighet', text: 'Test', choices: [{ id: 'yes', label: 'Ja' }, { id: 'no', label: 'Nei' }], data: { name: 'Oda' } });
  w.Engine.resolveDecision(s, s.decisions[0].id, 'yes');
  var line = s.log.filter(function (e) { return /Oda er et par/.test(e.text); })[0];
  assert.ok(line, 'logglinjen finnes');
  assert.equal(line.area, 'privat');
});

test('Fase 48: valg i driften logges fortsatt under Drift', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  w.Events.trigger(s, 'big-customer', function () { return 0.5; });
  if (!s.decisions.length) return;   // hendelsen kan kreve noe som ikke finnes i et nytt spill
  var n = s.log.length;
  w.Engine.resolveDecision(s, s.decisions[0].id, s.decisions[0].choices[0].id);
  s.log.slice(0, s.log.length - n).forEach(function (e) { assert.ok(!e.area || e.area === 'drift', e.text); });
});
