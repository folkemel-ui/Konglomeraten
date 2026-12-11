// Fase 94: forvalteren tar seg av fond og fast sparing etter en profil.
var T = require('./run');
var test = T.test, assert = T.assert;

function setup(w) {
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  w.DevTools.apply(s, 'unlock');
  s.personalWealth = 2e6;
  s.person.salary = 50000;
  s.money = 1e8;   // så lønna ikke gjør bedriften konkurs
  return s;
}
function toMonthEnd(w, s) { var n = 0; while (n++ < 40) { T.run(w, s, 1); if (s.day % 30 === 1) break; } }

test('Forvalter 94: av i et nytt spill, og gamle lagringer får feltet', function () {
  var w = T.world();
  var s = setup(w);
  assert.ok(s.steward && s.steward.invest && !s.steward.invest.on);
  assert.ok(!w.Steward.active(s));
  var old = JSON.parse(JSON.stringify(s)); delete old.steward;
  w.Engine.ensureFields(old);
  assert.ok(old.steward.invest.profile === 'balansert' && !old.steward.invest.on);
});

test('Forvalter 94: sparer, fordeler etter profilen og tar honorar ved månedsslutt', function () {
  var w = T.world();
  var s = setup(w);
  w.Investments.deposit(s, 1000000, 'indeks');
  assert.ok(w.Steward.start(s, 'forsiktig'));
  assert.ok(w.Steward.active(s));
  var paidBefore = s.investments.paidIn;
  toMonthEnd(w, s);
  var r = w.Steward.lastReport(s);
  assert.ok(r, 'rapport');
  assert.ok(r.saved === w.Steward.saveAmount(s, 'forsiktig') && r.saved > 0, 'sparte ' + r.saved);
  assert.ok(r.fee > 0 && r.fee < 1000, 'honorar ' + r.fee);
  assert.ok(r.moved > 500000, 'flyttet fra indeksfond til rentefond: ' + r.moved);
  var total = w.Investments.fundTotal(s), f = s.investments.funds;
  assert.ok(Math.abs(f.rente.value / total - 0.45) < 0.03, 'rentefond ' + (f.rente.value / total));
  assert.ok(Math.abs(f.indeks.value / total - 0.2) < 0.03, 'indeksfond ' + (f.indeks.value / total));
  assert.ok(Math.abs(s.investments.paidIn - paidBefore - r.saved) < 2, 'bare sparingen teller som innskudd');
  assert.ok(/^Forvalteren: satte inn .+, flyttet .+ tilbake til profilen, honorar .+\. Fondene er verdt/.test(w.Steward.reportText(r)), w.Steward.reportText(r));
  assert.ok(s.log.some(function (l) { return /^📊 Forvalteren: /.test(l.text) && l.area === 'privat'; }), 'én linje i loggen');
  T.noNaN(s);
});

test('Forvalter 94: den vanlige faste sparingen står mens forvalteren styrer, og du kan ta over igjen', function () {
  var w = T.world();
  var s = setup(w);
  w.Investments.setAutoSave(s, 0.5, 'gull');
  w.Steward.start(s, 'offensiv');
  toMonthEnd(w, s);
  assert.equal(Math.round(s.investments.funds.gull.value), 0, 'ingen sparing i gull mens forvalteren styrer');
  assert.ok(s.investments.funds.fremvoksende.value > 0);
  var v = JSON.stringify(s.investments.funds);
  assert.ok(w.Steward.stop(s));
  assert.ok(!w.Steward.active(s) && !w.Steward.stop(s));
  assert.equal(JSON.stringify(s.investments.funds), v, 'fondene står som de er');
  toMonthEnd(w, s);
  assert.ok(s.investments.funds.gull.value > 0, 'den faste sparingen er tilbake');
  assert.equal(w.Steward.startProblem(s, 'nope'), 'Ukjent profil');
});

test('Forvalter 94: ingen flytting innenfor båndet, og ingenting når investeringene er skrudd av', function () {
  var w = T.world();
  var s = setup(w);
  w.Steward.start(s, 'balansert');
  toMonthEnd(w, s);
  toMonthEnd(w, s);
  var r = w.Steward.lastReport(s);
  assert.equal(r.moved, 0, 'alt var innenfor båndet');
  assert.ok(r.change !== null);
  var n = s.steward.invest.reports.length;
  w.Focus.set(s, 'investments', false);
  assert.ok(!w.Steward.active(s));
  toMonthEnd(w, s);
  assert.equal(s.steward.invest.reports.length, n);
});

test('Forvalter 94: månedsrapporten har én linje fra forvalteren', function () {
  var w = T.world();
  var s = setup(w);
  w.Steward.start(s, 'balansert');
  toMonthEnd(w, s);
  var p = w.Advisor.monthReport(s).personal;
  assert.ok(p.steward && /^Forvalteren: /.test(p.steward.text), JSON.stringify(p.steward));
  w.Steward.stop(s);
  assert.equal(w.Advisor.monthReport(s).personal.steward, null);
});

// Fase 95: forvalteren holder forsikringene og gir en fast gave.
test('Forvalter 95: forsikringene følger profilen', function () {
  var w = T.world();
  var s = setup(w);
  T.run(w, s, 120);
  var types = w.Config.insurance.types.map(function (t) { return t.id; });
  s.steward.invest.profile = 'forsiktig';
  var careful = types.filter(function (id) { return w.Steward.insureWanted(s, id); }).length;
  s.steward.invest.profile = 'offensiv';
  var bold = types.filter(function (id) { return w.Steward.insureWanted(s, id); }).length;
  assert.ok(careful >= bold, 'forsiktig forsikrer minst like mye: ' + careful + ' mot ' + bold);
  s.steward.invest.profile = 'forsiktig';
  assert.ok(w.Steward.setInsure(s, true));
  types.forEach(function (id) { assert.equal(w.Insurance.has(s, id), w.Steward.insureWanted(s, id), id); });
  assert.ok(!w.Steward.setInsure(s, true), 'allerede på');
  // Du sier opp en selv: ved månedsslutt tegner forvalteren den igjen hvis den er verdt det.
  var want = types.filter(function (id) { return w.Steward.insureWanted(s, id); })[0];
  if (want) {
    delete s.insurance.active[want];
    var r = w.Steward.insureMonthly(s);
    assert.ok(w.Insurance.has(s, want) && r.added.length === 1);
    assert.ok(s.log.some(function (l) { return /^📊 Forvalteren tegnet «/.test(l.text); }));
  }
  assert.ok(w.Steward.setInsure(s, false));
  assert.equal(w.Steward.insureMonthly(s), null);
});

test('Forvalter 95: fast gave hver måned, med linje i månedsrapporten', function () {
  var w = T.world();
  var s = setup(w);
  assert.equal(w.Steward.giveProblem(s, 123, 'helse'), 'Ukjent beløp');
  assert.ok(!w.Steward.setGive(s, true, 50000, 'nope'));
  assert.ok(w.Steward.setGive(s, true, 50000, 'helse'));
  var given = s.charity.given;
  toMonthEnd(w, s);
  assert.equal(s.charity.given - given, 50000);
  assert.equal(s.steward.give.total, 50000);
  var p = w.Advisor.monthReport(s).personal;
  assert.ok(p.gift && p.gift.amount === 50000 && p.gift.cause === 'Helse og forskning', JSON.stringify(p.gift));
  s.personalWealth = 1000;
  toMonthEnd(w, s);
  assert.ok(s.steward.give.last.skipped && s.steward.give.total === 50000, 'hoppet over uten penger');
  assert.ok(w.Advisor.monthReport(s).personal.gift.skipped);
  assert.ok(w.Steward.setGive(s, false));
  assert.equal(w.Advisor.monthReport(s).personal.gift, null);
  T.noNaN(s);
});
