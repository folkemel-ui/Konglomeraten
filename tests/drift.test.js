// Fase 9: statusfelt (råd med tone og handling) og «Lag det kundene trenger».
var T = require('./run');
var test = T.test, assert = T.assert;

test('Status: forfalt regning er rød og peker til regningene', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.bills.push({ id: 1, kind: 'rent', text: 'Husleie', amount: 7000, dueDay: 1, overdue: true });
  var st = w.Advisor.status(s);
  assert.equal(st.tone, 'bad');
  assert.equal(st.action.tab, 'drift');
  assert.equal(st.action.focus, 'cashflow');
});

test('Status: papirarbeid er gult og peker til timene', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.adminBacklog = 20;
  var st = w.Advisor.status(s);
  assert.equal(st.tone, 'warn');
  assert.equal(st.action.focus, 'hours-row-admin');   // fase 39: rett til glideren
});

test('Status: stø kurs er nøytral uten handling', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var st = w.Advisor.status(s);
  assert.equal(st.tone, 'neutral');
  assert.equal(st.action, null);
});

test('Alle råd har tone, tekst og gyldig fane', function () {
  var w = T.world();
  var tabs = ['drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'];
  var s = w.Engine.newGame('kaffebar');
  // Lag en situasjon som treffer mange regler, og fjern årsakene én etter én.
  s.bills.push({ id: 1, kind: 'rent', text: 'Husleie', amount: 7000, dueDay: 1, overdue: true });
  s.adminBacklog = 20; s.person.stress = 90; s.lastMonthProfit = -5000;
  var seen = 0;
  for (var round = 0; round < 6; round++) {
    var st = w.Advisor.status(s);
    assert.ok(['bad', 'warn', 'good', 'neutral'].indexOf(st.tone) >= 0, 'tone ' + st.tone);
    assert.ok(st.text.length > 10);
    if (st.action) assert.ok(tabs.indexOf(st.action.tab) >= 0, 'fane ' + st.action.tab);
    seen++;
    s.bills = []; if (round === 1) s.adminBacklog = 0; if (round === 2) s.person.stress = 0; if (round === 3) s.lastMonthProfit = 0;
    s.money = 1e6;
  }
  assert.equal(seen, 6);
});

test('«Lag det kundene trenger» følger etterspørselen', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.hours = { production: 6, sales: 3, admin: 1 };
  w.Engine.setAutoProduction(s, true);
  assert.ok(s.business.autoProduction);
  for (var i = 0; i < 20; i++) {
    var expected = w.Engine.autoProductionTarget(s);
    T.run(w, s, 1);
    assert.equal(s.business.production, expected, 'dag ' + i);
  }
  // Helgen gir flere kunder, så produksjonen skal variere.
  var lost = 0;
  for (var j = 0; j < 30; j++) { T.run(w, s, 1); lost += s.today.lostCustomers; }
  assert.below(lost, 60, 'få tapte kunder med automatisk produksjon (' + lost + ')');
});

test('«Lag det kundene trenger» trekker fra det som ligger på lager', function () {
  var w = T.world();
  var s = w.Engine.newGame('klesmerke');
  var empty = w.Engine.autoProductionTarget(s);
  s.business.stock = 100;
  assert.equal(w.Engine.autoProductionTarget(s), 0, 'fullt lager: ikke lag mer');
  s.business.stock = 0;
  assert.equal(w.Engine.autoProductionTarget(s), empty);
});

test('Gamle lagringer får automatisk produksjon slått av', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  delete s.business.autoProduction;
  w.Engine.ensureFields(s);
  assert.equal(s.business.autoProduction, false);
});
