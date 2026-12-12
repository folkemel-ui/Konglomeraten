// Fase 132: noe å strekke seg etter på toppen – sluttspill i Europa, klubbrekorder og motstand etter dominans.
var T = require('./run');
var test = T.test, assert = T.assert;

function owner(w, day) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.personalWealth = 5e7;
  s.money = 1e8;
  if (day) s.day = day;
  assert.ok(w.Football.buy(s, 'sentrum'), 'kjøpt');
  return s;
}
// Første onsdag på eller etter dag-i-året doy i år 1.
function wednesday(doy) { var d = doy; while ((d - 1) % 7 !== 2) d++; return d; }

test('Fotball 132: nok poeng i gruppa gir sluttspill, og kampene står i kampprogrammet', function () {
  var w = T.world(), F = w.Football, K = w.Config.football.europe;
  var s = owner(w, 200), c = s.football;
  c.div = 4;
  c.season.europe = { played: K.matches - 1, pts: 15, results: [], ko: null };
  s.day = wednesday(K.start + (K.matches - 1) * K.every);
  F.tick(s);
  assert.equal(c.season.europe.played, K.matches, 'siste gruppekamp spilt');
  var e = c.season.europe;
  if (e.pts >= K.knockout.advance) {
    assert.ok(e.ko && e.ko.round === 0, 'videre');
    var fx = F.fixtures(s, 10).filter(function (f) { return f.kind === 'europa'; });
    assert.equal(fx[0].label, 'Kvartfinale');
    assert.ok(fx.length === 3 && fx[2].label === 'Finale', fx.map(function (f) { return f.label; }).join(','));
    assert.ok(w.Config.football.seasonEnd > K.start + K.matches * K.every + 2 * K.knockout.every, 'finalen før sesongslutt');
  }
  // For få poeng: ingen sluttspill
  var s2 = owner(w, 200), c2 = s2.football;
  c2.season.europe = { played: K.matches - 1, pts: 0, results: [], ko: null };
  s2.day = wednesday(K.start + (K.matches - 1) * K.every);
  F.tick(s2);
  assert.ok(c2.season.europe.pts < K.knockout.advance ? !c2.season.europe.ko : true);
});

test('Fotball 132: sluttspillet ender med ute eller seier, og seier gir trofé og penger', function () {
  var w = T.world(), F = w.Football, kk = w.Config.football.europe.knockout;
  var outcomes = { won: 0, out: 0 };
  for (var t = 0; t < 40 && !(outcomes.won && outcomes.out); t++) {
    var s = owner(w, 200), c = s.football;
    c.div = 4; c.str = 99;   // en toppklubb
    c.season.europe = { played: 6, pts: 15, results: [], ko: { round: 0, out: false, won: false, results: [] } };
    var acc = c.account, day = 200 + t * 7;
    for (var i = 0; i < kk.names.length && !c.season.europe.ko.out; i++) { s.day = day + i * 7; F.koMatch(s); }
    var ko = c.season.europe.ko;
    assert.ok(ko.out || ko.won, 'ferdig');
    assert.equal(ko.results.length, ko.won ? kk.names.length : ko.round + 1);
    if (ko.won) {
      outcomes.won++;
      assert.ok(c.trophies.some(function (x) { return x.name === 'Vant Europa'; }));
      assert.ok(c.account >= acc + kk.winner, 'premien');
      assert.equal(s.footballStats.europeWins, 1);
      assert.ok(s.timeline.list.some(function (e) { return e.big && /Europa-finalen/.test(e.text); }));
    } else outcomes.out++;
    T.noNaN(c);
  }
  assert.ok(outcomes.won > 0 && outcomes.out > 0, JSON.stringify(outcomes));
});

test('Fotball 132: gull på rad i Eliteserien gjør motstanderne sterkere', function () {
  var w = T.world(), F = w.Football, D = w.Config.football.dominance;
  var s = owner(w, 1), c = s.football;
  c.div = 4;
  assert.equal(F.dominance(c), 0);
  c.season.table.forEach(function (t) { t.pts = t.me ? 80 : 10; });
  F.finalize(s);
  assert.equal(c.titleRun, 1);
  assert.equal(F.dominance(c), 0, 'første gull er gratis');
  c.titleRun = 3;
  assert.equal(F.dominance(c), 2 * D.perTitle);
  c.titleRun = 50;
  assert.equal(F.dominance(c), D.max, 'tak');
  // Samme dag, samme tilfeldighet: bare påslaget skiller tabellene
  c.titleRun = 0; s.day = 361; F.newSeason(s);
  var base = c.season.table.filter(function (t) { return !t.me; }).map(function (t) { return t.s; });
  c.titleRun = 3; F.newSeason(s);
  var up = c.season.table.filter(function (t) { return !t.me; }).map(function (t) { return t.s; });
  assert.ok(up.every(function (x, i) { return x === base[i] + 2 * D.perTitle; }), base + ' / ' + up);
  assert.equal(c.season.boost, 2 * D.perTitle);
  // Et år uten gull tar det ned med ett
  c.season.table.forEach(function (t) { t.pts = t.me ? 0 : 50; t.l = t.me ? 5 : 0; });
  F.finalize(s);
  assert.equal(c.titleRun, 2);
});

test('Fotball 132: klubbrekorder – seiersrekke, største seier, ubeseiret, mål og poeng', function () {
  var w = T.world(), F = w.Football;
  var s = owner(w, 1), c = s.football;
  F.recordsAfterMatch(s, 'V', 2, 1, 'A', 'Serien');
  F.recordsAfterMatch(s, 'V', 3, 0, 'B', 'Serien');
  F.recordsAfterMatch(s, 'V', 1, 0, 'C', 'Serien');
  assert.equal(c.records.winRun.n, 3);
  assert.equal(c.records.bigWin.gf, 3);
  F.recordsAfterMatch(s, 'V', 7, 1, 'D', 'Cupen');
  assert.equal(c.records.winRun.n, 4, 'rekken vokser');
  assert.equal(c.records.bigWin.opp, 'D');
  assert.ok(c.season.newRecords && c.season.newRecords.length >= 2, 'nye rekorder i sesongen');
  F.recordsAfterMatch(s, 'T', 0, 1, 'E', 'Serien');
  assert.equal(c.winRun, 0);
  assert.equal(c.records.winRun.n, 4, 'rekorden står');
  // Ubeseiret sesong
  c.season.table.forEach(function (t) { if (t.me) { t.pts = 70; t.p = 26; t.w = 22; t.d = 4; t.l = 0; t.gf = 80; t.ga = 10; } else t.pts = 20; });
  F.finalize(s);
  assert.equal(c.records.unbeaten.length, 1);
  assert.equal(c.records.goals.n, 80);
  assert.equal(c.records.points.n, 70);
  assert.ok(s.timeline.list.some(function (e) { return e.big && /ubeseiret/.test(e.text); }));
  var rep = c.reports[0];
  assert.ok(rep.records.indexOf('ubeseiret sesong') >= 0, JSON.stringify(rep.records));
  var list = F.recordList(s);
  assert.ok(list.length === 5 && list.every(function (r) { return r.label && r.text; }), JSON.stringify(list));
});

test('Fotball 132: en hel sesong i Eliteserien med Europa går uten feil', function () {
  var w = T.world(), F = w.Football;
  var s = owner(w, 1), c = s.football;
  c.div = 4; c.europeNext = true; c.titleRun = 2; c.account = 1e9;
  s.day = 361; F.tick(s);
  assert.ok(c.season.europe && c.season.boost === F.dominance(c));
  T.run(w, s, 340, function (d) { return d.type === 'football-coach' ? 'keep' : d.choices[d.choices.length - 1].id; });
  assert.ok(c.season.done);
  assert.equal(c.season.europe.played, w.Config.football.europe.matches, 'hele gruppespillet');
  T.noNaN(c);
  delete c.records; delete c.titleRun; delete c.winRun;
  w.Football.ensure(s);
  assert.ok(c.records && c.titleRun === 0 && c.winRun === 0, 'gamle lagringer');
});
