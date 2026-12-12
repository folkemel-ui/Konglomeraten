// Fase 100: romselskapet – navn midt i en setning beholder stor forbokstav inni («mannskap til Mars»).
var T = require('./run');
var test = T.test, assert = T.assert;

test('Rom 100: lowerName gjør bare første bokstav liten', function () {
  var w = T.world(), S = w.Space;
  var v7 = w.Config.space.versions.find(function (v) { return v.id === 'v7'; });
  assert.equal(S.lowerName(v7), 'mannskap til Mars');
  assert.equal(S.lowerName({ label: 'Koloni på Mars' }), 'koloni på Mars');
  assert.equal(S.lowerName('Månelanding'), 'månelanding');
});
