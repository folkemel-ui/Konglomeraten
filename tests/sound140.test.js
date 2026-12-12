// Fase 140: logglinjene sier selv hvilken lyd de har, uavhengig av teksten.
var T = require('./run');
var test = T.test, assert = T.assert;

function newest(s, from) { return s.log.slice(0, s.log.length - from); }

test('Lyd 140: Engine.log tar med lyden, og vanlige linjer har ingen', function () {
  var w = T.world(), s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  w.Engine.log(s, 'good', 'Noe helt annet uten ikon', 'achievement');
  w.Engine.log(s, 'bad', 'Krise i teksten, men ingen lyd');
  assert.equal(s.log[1].sound, 'achievement');
  assert.equal(s.log[0].sound, undefined);
});

test('Lyd 140: prestasjon gir achievement', function () {
  var w = T.world(), s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.money = 1e7;   // nok til en prestasjon om kassa
  var n = s.log.length;
  w.Achievements.check(s);
  var fresh = newest(s, n).filter(function (l) { return /Prestasjon låst opp/.test(l.text); });
  assert.ok(fresh.length > 0, 'en prestasjon ble låst opp');
  assert.ok(fresh.every(function (l) { return l.sound === 'achievement'; }));
});

test('Lyd 140: krisene gir crisis, og rekord gir record', function () {
  var w = T.world(), s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.day = 300;
  ['storm', 'financial-crisis', 'pandemic'].forEach(function (id) {
    var ev = w.Events.EVENTS.find(function (e) { return e.id === id; });
    var n = s.log.length;
    ev.run(s, Math.random);
    var bad = newest(s, n).filter(function (l) { return l.type === 'bad'; });
    assert.ok(bad.length && bad.every(function (l) { return l.sound === 'crisis'; }), id);
  });
  s.personalWealth = 5e7;
  assert.ok(w.Football.buy(s, 'sentrum'));
  w.Football.recordsAfterMatch(s, 'V', 4, 0, 'Vik', 'league');   // første storseier: bare utgangspunkt
  var before = s.log.length;
  w.Football.recordsAfterMatch(s, 'V', 7, 0, 'Berg', 'league');  // slår den: rekord
  var rec = s.log.slice(0, s.log.length - before).filter(function (l) { return /Klubbrekord/.test(l.text); });
  assert.ok(rec.length === 1 && rec[0].sound === 'record', JSON.stringify(rec));
});
