// Fase 133: overganger med full tropp, draktreklame sortert etter gevinst og trofeene samlet.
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
function fill(w, s) {
  var c = s.football, n = w.Config.football.transfers.maxStars;
  for (var i = 0; i < n; i++) c.stars.push({ id: 9000 + i, name: 'Spiller ' + i, boost: 3 + i, wage: 10000, age: 25 + i, retire: 34, value: 500000 });
  c.market = [{ id: 8001, name: 'Ny Stjerne', boost: 8, price: 900000, wage: 40000, age: 24, retire: 34 }];
}

test('Fotball 133: full tropp – byttet selger den svakeste og kjøper den nye', function () {
  var w = T.world(), F = w.Football;
  var s = owner(w, 1), c = s.football;   // januar: vinduet er åpent
  fill(w, s);
  c.account = 1e7;
  assert.ok(/Full tropp/.test(F.buyStarProblem(s, 8001)));
  var p = F.swapPlan(s, 8001);
  assert.equal(p.out.name, 'Spiller 0', 'den svakeste');
  assert.equal(p.gain, 5);
  assert.equal(p.net, 900000 - p.sale);
  assert.equal(p.problem, null);
  var acc = c.account;
  assert.ok(F.swapStar(s, 8001));
  assert.equal(c.stars.length, w.Config.football.transfers.maxStars);
  assert.ok(c.stars.some(function (x) { return x.name === 'Ny Stjerne'; }) && !c.stars.some(function (x) { return x.name === 'Spiller 0'; }));
  assert.equal(c.account, acc - p.net);
  // Ikke full tropp: ingen bytteplan
  c.stars.pop();
  c.market = [{ id: 8002, name: 'Neste', boost: 4, price: 100, wage: 1, age: 22, retire: 34 }];
  assert.equal(F.swapPlan(s, 8002), null);
});

test('Fotball 133: bytte stoppes når vinduet er stengt eller kontoen er for liten', function () {
  var w = T.world(), F = w.Football;
  var s = owner(w, 1), c = s.football;
  fill(w, s);
  c.account = 0;
  assert.ok(/Mangler/.test(F.swapPlan(s, 8001).problem));
  assert.ok(!F.swapStar(s, 8001));
  c.account = 1e7;
  s.day = 100;   // april
  assert.ok(/stengt/.test(F.swapPlan(s, 8001).problem));
  assert.equal(c.stars.length, w.Config.football.transfers.maxStars, 'ingen ble solgt');
});

test('Fotball 133: draktreklamen er sortert etter hva selskapet får', function () {
  var w = T.world(), F = w.Football;
  var s = owner(w, 1);
  s.money = 1e9;
  ['kaffebar', 'eiendom', 'klesmerke'].forEach(function (sec) {
    var sub = w.Group.addSubsidiary(s, { sector: sec, market: 'norge', level: sec === 'eiendom' ? 8 : 2, name: 'Test ' + sec });
  });
  T.run(w, s, 31);
  var opts = F.sponsorOptions(s, 1);
  assert.equal(opts.length, s.subsidiaries.length + 1);
  for (var i = 1; i < opts.length; i++) assert.ok(opts[i - 1].gain >= opts[i].gain, 'sortert');
  assert.ok(opts.every(function (o) { return o.gain >= 0 && isFinite(o.gain); }));
  assert.ok(opts[0].gain > 0, 'den beste gir noe');
  var naming = F.sponsorOptions(s, w.Config.football.naming.exposure);
  assert.ok(naming[0].gain <= opts[0].gain + 1, 'navneretten gir mindre enn drakta');
});

test('Fotball 133: trofeene samlet med antall, og alle fire divisjonene', function () {
  var w = T.world(), F = w.Football;
  var s = owner(w, 1), c = s.football;
  c.trophies = [];
  ['4. divisjon', '3. divisjon', '2. divisjon', '1. divisjon'].forEach(function (d, i) { c.trophies.push({ name: 'Vant ' + d, year: i + 1, div: i }); });
  for (var y = 5; y < 10; y++) { c.trophies.push({ name: 'Seriemester', year: y, div: 4 }); c.trophies.push({ name: 'Vant Europa-gruppa', year: y + 1, div: 4 }); }
  c.trophies.push({ name: 'Cupmester', year: 7, div: 4 });
  var t = F.trophySummary(c);
  assert.equal(t.total, 15);
  assert.equal(t.text, 'Seriemester ×5, Cupmester, Europa-gruppa ×5, alle fire divisjonene');
  c.trophies = [{ name: 'Vant 4. divisjon', year: 1, div: 0 }, { name: 'Vant 4. divisjon', year: 3, div: 0 }];
  assert.equal(F.trophySummary(c).text, '4. divisjon ×2');
});
