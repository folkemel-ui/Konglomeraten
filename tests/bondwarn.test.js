// Retting: varsel før obligasjonen forfaller, og purregebyr av det som mangler.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) {
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  s.day = 400;
  s.ui.unlocked.finans = true;
  return s;
}
function bond(s, amount, monthsLeft) {
  s.loans.push({ id: 9001, type: 'bond', label: 'Obligasjonslån', rate: 0.04, bullet: true, principal: amount, remaining: amount,
    payment: Math.round(amount * 0.04 / 12), paymentsLeft: monthsLeft, nextDueDay: s.day + 10 });
}
function alert(w, s) { return w.Advisor.alerts(s).find(function (a) { return a.id === 'bond-due'; }); }

test('Obligasjonsvarsel: bondDue regner forfall og kassa med dagens takt', function () {
  var w = T.world(), s = game(w);
  bond(s, 10000000, 6);
  s.money = 1000000;
  s.history = []; for (var i = 0; i <= 90; i++) s.history.push(1000000 - 90000 + i * 1000);   // +30 000 kr i måneden
  var d = w.Engine.bondDue(s);
  assert.equal(d.days, 10 + 5 * 30);
  assert.ok(Math.abs(d.perMonth - 30000) < 1, 'takt ' + d.perMonth);
  assert.ok(d.short > 8000000 && d.short < 9100000, 'mangler ' + d.short);
});

test('Obligasjonsvarsel: varsel når kassa ikke rekker, ikke når den gjør det eller forfallet er langt unna', function () {
  var w = T.world(), s = game(w);
  bond(s, 10000000, 6);
  s.money = 1000000;
  var a = alert(w, s);
  assert.ok(a, 'varsel');
  assert.equal(a.tab, 'finans');
  assert.equal(a.cls, 'warn');
  assert.ok(/Obligasjonslånet/.test(a.text) && /for lite/.test(a.text), a.text);
  s.money = 20000000;
  assert.ok(!alert(w, s), 'nok penger');
  s.money = 1000000;
  s.loans[0].paymentsLeft = 30;
  assert.ok(!alert(w, s), 'over et år til forfall');
  s.loans[0].paymentsLeft = 2;
  assert.equal(alert(w, s).cls, 'bad', 'haster');
});

test('Obligasjonsvarsel: purregebyret regnes av det som ikke blir betalt', function () {
  var w = T.world(), s = game(w);
  s.adminBacklog = 0;
  s.money = 800000;
  s.bills = [{ id: 1, kind: 'loan', text: 'Obligasjonslån: innfrielse og renter', amount: 1000000, dueDay: s.day }];
  w.Engine.tick(s);
  var b = s.bills.find(function (x) { return x.id === 1; });
  assert.ok(b && b.overdue, 'forfalt');
  // 200 000 mangler: gebyret er 5 % av det (10 000), ikke av hele regningen (50 000).
  var line = s.log.find(function (l) { return /Purregebyr/.test(l.text); });
  var fee = Number(line.text.match(/Purregebyr ([\d\s ]+) kr/)[1].replace(/\D/g, ''));
  assert.ok(fee >= 5000 && fee <= 12000, 'gebyr ' + fee + ' (' + line.text + ')');
});
