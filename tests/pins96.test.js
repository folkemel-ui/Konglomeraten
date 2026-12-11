// Fase 96: egne nøkkeltall festet til Oversikt (state.ui.pins).
var T = require('./run');
var test = T.test, assert = T.assert;

function setup(w) {
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  w.DevTools.apply(s, 'unlock');
  s.money = 1e8;
  s.personalWealth = 1e9;
  return s;
}

test('Fest 96: tomt i et nytt spill, og gamle lagringer får feltet', function () {
  var w = T.world();
  var s = setup(w);
  assert.equal(w.Pins.list(s).length, 0);
  var old = JSON.parse(JSON.stringify(s)); delete old.ui.pins;
  w.Engine.ensureFields(old);
  assert.ok(Array.isArray(old.ui.pins) && old.ui.pins.length === 0);
});

test('Fest 96: feste, fjerne og flytte, og valget lagres med spillet', function () {
  var w = T.world();
  var s = setup(w);
  T.run(w, s, 65);
  assert.ok(w.Pins.pin(s, 'cash'));
  assert.ok(w.Pins.pin(s, 'profit'));
  assert.ok(w.Pins.pin(s, 'employees'));
  assert.ok(!w.Pins.pin(s, 'cash'), 'samme tall to ganger');
  assert.equal(w.Pins.list(s).join(), 'cash,profit,employees');
  assert.ok(w.Pins.move(s, 'employees', -1));
  assert.equal(w.Pins.list(s).join(), 'cash,employees,profit');
  assert.ok(!w.Pins.move(s, 'cash', -1), 'den første kan ikke gå lenger til venstre');
  assert.ok(w.Pins.unpin(s, 'cash'));
  assert.equal(w.Pins.list(s).join(), 'employees,profit');
  var back = JSON.parse(JSON.stringify(s));
  assert.equal(w.Pins.list(back).join(), 'employees,profit');
  var f = w.Pins.figure(s, 'profit');
  assert.ok(f && f.kind === 'signed' && f.tab === 'drift' && typeof f.raw === 'number');
  assert.ok(f.spark.length >= 2, 'minigraf fra månedene');
  T.noNaN(w.Pins.figures(s));
});

test('Fest 96: høyst åtte tall, og ukjente tall kan ikke festes', function () {
  var w = T.world();
  var s = setup(w);
  T.run(w, s, 35);
  assert.ok(!w.Pins.pin(s, 'finnes-ikke'));
  assert.ok(w.Pins.problem(s, 'finnes-ikke'));
  var all = w.Pins.catalog(s).map(function (x) { return x.id; });
  assert.ok(all.length >= w.Pins.MAX, 'nok tall å velge mellom: ' + all.join());
  all.slice(0, w.Pins.MAX).forEach(function (id) { assert.ok(w.Pins.pin(s, id), id); });
  assert.ok(w.Pins.full(s));
  var extra = all[w.Pins.MAX] || 'debt';
  assert.ok(/høyst 8/.test(w.Pins.problem(s, extra) || ''), w.Pins.problem(s, extra));
  assert.ok(!w.Pins.pin(s, extra));
});

test('Fest 96: kortene har egne tall, og hvert tall gir et tall', function () {
  var w = T.world();
  var s = setup(w);
  T.run(w, s, 65);
  var cards = {};
  w.Pins.catalog(s).forEach(function (it) {
    cards[it.card] = 1;
    var f = w.Pins.figure(s, it.id);
    assert.ok(f && isFinite(f.raw), it.id);
    assert.ok(f.label && f.kind, it.id);
  });
  ['chart', 'staff', 'group', 'finance', 'credit', 'person'].forEach(function (c) { assert.ok(cards[c], 'kortet ' + c); });
  assert.ok(w.Pins.catalog(s, 'chart').every(function (x) { return x.card === 'chart'; }));
});

test('Fest 96: datterselskap, fotballtabell og kurs – og de forsvinner når de ikke finnes', function () {
  var w = T.world();
  var s = setup(w);
  assert.ok(w.Group.establish(s, 'kaffebar', 'sverige'));
  assert.ok(w.Football.buy(s, 'sentrum'));
  T.run(w, s, 70);
  var sub = s.subsidiaries[0], id = 'sub:' + sub.id;
  assert.ok(w.Pins.catalog(s, 'sub').some(function (x) { return x.id === id; }));
  assert.ok(!w.Pins.catalog(s).some(function (x) { return x.card === 'sub'; }), 'selskapene står ikke i den samlede lista');
  assert.ok(w.Pins.pin(s, id));
  var f = w.Pins.figure(s, id);
  assert.ok(f && f.sub === sub.id && f.label === sub.name, JSON.stringify(f));
  assert.ok(w.Pins.pin(s, 'fb-account'));
  assert.ok(w.Pins.figure(s, 'fb-account'));
  // Fotballklubben skrudd av: tallet vises ikke, men står i lista til den skrus på igjen
  s.ui.systems = { football: false };
  assert.equal(w.Pins.figure(s, 'fb-account'), null);
  assert.ok(w.Pins.isPinned(s, 'fb-account'));
  assert.equal(w.Pins.figures(s).length, 1);
  delete s.ui.systems;
  // Selskapet solgt: tallet er borte og ryddes bort ved neste feste
  w.Group.sell(s, sub.id);
  assert.equal(w.Pins.figure(s, id), null);
  assert.ok(w.Pins.pin(s, 'cash'));
  assert.ok(!w.Pins.isPinned(s, id));
  // Aksjekursen finnes bare etter børsnotering
  assert.ok(!w.Pins.catalog(s).some(function (x) { return x.id === 'stock'; }));
  s.stock.listed = true; s.stock.price = 12.5; s.stock.chart = [{ d: 1, p: 10 }, { d: 4, p: 12.5 }];
  var st = w.Pins.figure(s, 'stock');
  assert.ok(st && st.raw === 12.5 && /25,0 %/.test(st.note), st && st.note);
});

test('Fest 96: plass i serien og på rangeringen – lavere er bedre i minigrafen', function () {
  var w = T.world();
  var s = setup(w);
  assert.ok(w.Football.buy(s, 'sentrum'));
  for (var i = 0; i < 200 && !w.Football.position(s); i++) T.run(w, s, 1);
  var f = w.Pins.figure(s, 'fb-pos');
  assert.ok(f && f.kind === 'place' && f.invert && f.raw >= 1, JSON.stringify(f));
  assert.ok(/poeng etter/.test(f.note));
  T.run(w, s, 35);
  var r = w.Pins.figure(s, 'rank');
  assert.ok(r && r.invert && r.raw >= 1 && /^av \d+$/.test(r.note), JSON.stringify(r));
});
