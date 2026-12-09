// Fase 52: månedsrapporten slår sammen like hendelser, har råd med handling og viser nye faner.
var T = require('./run');
var test = T.test, assert = T.assert;

function monthDone(w) {
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 30);
  return s;
}

test('Rapport 52: like hendelser i samme område slås sammen med antall', function () {
  var w = T.world();
  var s = monthDone(w);
  var text = 'En sur kunde skrev en slakt på nettet.';
  s.log.unshift({ day: 20, type: 'bad', text: text, area: 'drift' });
  s.log.unshift({ day: 22, type: 'bad', text: text, area: 'drift' });
  var r = w.Advisor.monthReport(s);
  var drift = r.groups.filter(function (g) { return g.id === 'drift'; })[0];
  var same = drift.events.filter(function (e) { return e.text === text; });
  assert.equal(same.length, 1);
  assert.equal(same[0].count, 2);
});

test('Rapport 52: en regning som forfaller snart går foran «Stø kurs»', function () {
  var w = T.world();
  var s = monthDone(w);
  s.bills = [];
  s.money = 1e6;
  w.Engine.addBill(s, 'other', 'Rørlegger for vannrør', 4000, s.day + 7);
  var a = w.Advisor.reportAdvice(s);
  var top = w.Advisor.todo(s, 1)[0];
  if (!top) {
    assert.ok(/forfaller om 7 dager/.test(a.text), a.text);
    assert.equal(a.action.focus, 'cashflow');
  } else {
    assert.equal(a.text, top.text, 'det øverste i «Gjør nå» står fortsatt først');
  }
  assert.ok(a.text && typeof a.tone === 'string');
});

test('Rapport 52: forfalt regning er rådet, med knapp til regningene', function () {
  var w = T.world();
  var s = monthDone(w);
  w.Engine.addBill(s, 'other', 'Vannrør', 4000, s.day - 1);
  s.bills[s.bills.length - 1].overdue = true;
  var r = w.Advisor.monthReport(s);
  assert.equal(r.adviceItem.tone, 'bad');
  assert.ok(r.adviceItem.action && r.adviceItem.action.tab === 'drift', JSON.stringify(r.adviceItem));
  assert.equal(r.advice, r.adviceItem.text);
});

test('Rapport 52: nye faner i måneden står i rapporten, ikke blant hendelsene', function () {
  var w = T.world();
  var s = monthDone(w);
  var r = w.Advisor.monthReport(s);
  var opened = Object.keys(s.ui.unlocked).filter(function (t) { return s.ui.unlocked[t] > 0 && s.ui.unlocked[t] <= 30; });
  assert.equal(r.newTabs.map(function (t) { return t.tab; }).join(), opened.filter(function (t) {
    return w.Advisor.TAB_MILESTONES.some(function (m) { return m.tab === t; }); }).join());
  r.groups.forEach(function (g) { g.events.forEach(function (e) { assert.ok(!/^Ny fane/.test(e.text), e.text); }); });
  // En fane åpnet i forrige måned regnes ikke med.
  s.ui.unlocked.ansatte = 5;
  T.run(w, s, 30);
  var r2 = w.Advisor.monthReport(s);
  assert.ok(!r2.newTabs.some(function (t) { return t.tab === 'ansatte'; }));
});
