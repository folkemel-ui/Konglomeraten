// Fase 98: bud på hele rivalkonsernet – svar, motbud, hvit ridder og overtakelse.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w, money) {
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  w.DevTools.apply(s, 'unlock');
  s.day = 41;   // svaret kommer ikke på en månedsslutt
  s.money = money || 1e9;
  s.personalWealth = 1e9;
  w.Rivals.ensure(s);
  return s;
}
// Lar styret svare (uten månedsslutt), og gir valget hvis det kom et.
function answer(w, s) {
  var b = s.ranking.bid;
  s.day = b.due;
  w.Rivals.tick(s);
  return s.decisions.filter(function (d) { return d.type.indexOf('rival-') === 0; })[0] || null;
}
function forced(w, kind) {
  var t = w.Config.rivals.takeover;
  t.accept.min = t.accept.max = kind === 'yes' ? 1 : 0;
  t.counter = kind === 'counter' ? 1 : 0;
  t.knight = kind === 'knight' ? 1 : 0;
}

test('Rival 98: planen gir pris, sjanse og grunnen når det ikke går', function () {
  var w = T.world();
  var s = game(w, 1e7);
  var p = w.Rivals.takeoverPlan(s, 'tinde', 0.35);
  assert.equal(p.price, Math.round(s.ranking.values.tinde * 1.35 / 1e6) * 1e6);
  assert.ok(p.chance > 0 && p.chance < 1 && p.chanceText);
  assert.equal(p.problem, null, p.problem);
  var big = w.Rivals.takeoverPlan(s, 'nordlys', 0.2);
  assert.ok(/minst .+fjerdedel av Nordlys/.test(big.problem), big.problem);
  s.money = 3e6;
  assert.ok(/^Mangler .+ i kassa/.test(w.Rivals.takeoverPlan(s, 'tinde', 0.2).problem));
  // Høyere påslag gir bedre sjanse, og aksjer du eier gjør det billigere og lettere
  s.money = 1e9;
  assert.ok(w.Rivals.acceptChance(s, 'tinde', 0.5) > w.Rivals.acceptChance(s, 'tinde', 0.2));
  var before = w.Rivals.takeoverPlan(s, 'tinde', 0.35);
  assert.ok(w.Rivals.buyStake(s, 'tinde', 1e6));
  var after = w.Rivals.takeoverPlan(s, 'tinde', 0.35);
  assert.ok(after.price < before.price && after.chance > before.chance && after.share > 0.1);
});

test('Rival 98: ja fra styret – du får selskapene, verdien og en plass høyere', function () {
  var w = T.world();
  var s = game(w, 3.5e9);
  s.loans.push({ id: 999, type: 'bank', label: 'Banklån', rate: 0.05, principal: 1.5e9, remaining: 1.5e9, payment: 1, paymentsLeft: 12, nextDueDay: 99999 });   // gjelden trekkes fra verdien (retting)
  forced(w, 'yes');
  var rank0 = w.Rivals.place(s), r = w.Rivals.rival('aurora');
  assert.ok(s.ranking.values.aurora > w.Rivals.yourValue(s), 'Aurora er større enn deg før kjøpet');
  var p = w.Rivals.takeoverPlan(s, 'aurora', 0.2);
  assert.equal(p.problem, null, p.problem);
  assert.ok(w.Rivals.bid(s, 'aurora', 0.2));
  assert.equal(s.money, 3.5e9, 'pengene trekkes ikke før styret svarer');
  assert.ok(/Budet ditt ligger hos styret/.test(w.Rivals.takeoverPlan(s, 'aurora', 0.2).problem));
  assert.ok(/Du har et bud ute på Aurora/.test(w.Rivals.takeoverPlan(s, 'tinde', 0.2).problem));
  var subs0 = s.subsidiaries.length, op0 = w.Engine.operatingValue(s);
  assert.equal(answer(w, s), null);
  assert.ok(w.Rivals.owns(s, 'aurora'));
  assert.equal(s.money, 3.5e9 - p.price);
  assert.ok(s.subsidiaries.length - subs0 === p.flagships && p.flagships > 0, 'datterselskaper: ' + (s.subsidiaries.length - subs0));
  assert.ok(s.subsidiaries.slice(subs0).every(function (x) { return x.director && x.acquired && r.sectors.indexOf(x.sector) >= 0; }));
  assert.ok(w.Engine.operatingValue(s) - op0 >= s.ranking.values.aurora * 0.99, 'verdien er med i selskapsverdien');
  assert.ok(!w.Rivals.table(s).some(function (x) { return x.id === 'aurora'; }), 'står ikke på listen lenger');
  assert.equal(w.Rivals.total(s), w.Config.rivals.list.length);
  assert.ok(w.Rivals.place(s) < rank0, 'plass ' + rank0 + ' → ' + w.Rivals.place(s));
  assert.ok(s.timeline.seen['rival-aurora'] && s.timeline.list.some(function (e) { return e.big && /Kjøpte hele Aurora.+nummer \d/.test(e.text); }));
  assert.ok(s.news.list.some(function (n) { return /Kjøpte hele Aurora/.test(n.head); }), 'i avisen');
  assert.ok(/Konsernet ditt eier hele/.test(w.Rivals.buyPlan(s, 'aurora', 1e6).problem));
  assert.ok(/Du eier allerede/.test(w.Rivals.takeoverPlan(s, 'aurora', 0.2).problem));
  // Utbytte hver måned
  var m0 = s.money;
  s.day = 90; w.Rivals.monthly(s);
  var o = s.ranking.owned.aurora;
  assert.ok(o.dividends > 0 && s.money - m0 === o.dividends, 'utbytte ' + o.dividends);
  T.noNaN(s.ranking);
});

test('Rival 98: aksjene du eier privat blir en del av oppkjøpet', function () {
  var w = T.world();
  var s = game(w);
  forced(w, 'yes');
  assert.ok(w.Rivals.buyStake(s, 'kyst', 2e6));
  assert.ok(w.Rivals.bid(s, 'kyst', 0.35));
  answer(w, s);
  assert.ok(w.Rivals.owns(s, 'kyst') && !w.Rivals.stake(s, 'kyst'));
});

test('Rival 98: motbud – godta, eller trekk og vent', function () {
  var w = T.world();
  var s = game(w);
  forced(w, 'counter');
  w.Rivals.bid(s, 'tinde', 0.2);
  var d = answer(w, s);
  assert.ok(d && d.type === 'rival-counter' && d.data.price > s.ranking.bid.price, d && d.title);
  assert.ok(s.ranking.bid.waiting && /venter på svaret ditt/.test(w.Rivals.takeoverPlan(s, 'tinde', 0.2).problem));
  // Lagres og lastes uten å miste at styret venter
  var back = JSON.parse(JSON.stringify(s));
  w.Rivals.tick(back);
  assert.equal(back.decisions.length, s.decisions.length, 'ingen nytt svar etter lagring');
  w.Engine.resolveDecision(s, d.id, 'accept');
  assert.ok(w.Rivals.owns(s, 'tinde') && s.ranking.owned.tinde.price === d.data.price);
  // Trekk: må vente før neste bud
  var s2 = game(w);
  w.Rivals.bid(s2, 'kyst', 0.2);
  var d2 = answer(w, s2);
  w.Engine.resolveDecision(s2, d2.id, 'walk');
  assert.ok(!s2.ranking.bid && !w.Rivals.owns(s2, 'kyst'));
  assert.ok(/vil ikke høre på nye bud før/.test(w.Rivals.takeoverPlan(s2, 'kyst', 0.2).problem));
});

test('Rival 98: hvit ridder – by over eller la dem få det', function () {
  var w = T.world();
  var s = game(w);
  forced(w, 'knight');
  w.Rivals.bid(s, 'tinde', 0.2);
  var d = answer(w, s), v0 = s.ranking.values.tinde;
  assert.ok(d && d.type === 'rival-knight' && d.data.knight && d.data.price > s.ranking.bid.price);
  w.Engine.resolveDecision(s, d.id, 'walk');
  assert.ok(!w.Rivals.owns(s, 'tinde') && s.ranking.values.tinde > v0, 'ny eier i ryggen gjør dem større');
  assert.ok(s.news.list.some(function (n) { return /til unnsetning/.test(n.head); }));
  var s2 = game(w);
  w.Rivals.bid(s2, 'tinde', 0.2);
  var d2 = answer(w, s2);
  w.Engine.resolveDecision(s2, d2.id, 'over');
  assert.ok(w.Rivals.owns(s2, 'tinde') && s2.ranking.owned.tinde.price === d2.data.price);
});

test('Rival 98: nei fra styret, og bud som trekkes', function () {
  var w = T.world();
  var s = game(w);
  forced(w, 'no');
  w.Rivals.bid(s, 'tinde', 0.2);
  assert.equal(answer(w, s), null);
  assert.ok(!s.ranking.bid && s.ranking.cooldown.tinde > s.day);
  assert.ok(s.log.some(function (l) { return /sa nei til budet/.test(l.text); }));
  var s2 = game(w);
  w.Rivals.bid(s2, 'kyst', 0.2);
  assert.ok(w.Rivals.withdraw(s2) && !s2.ranking.bid);
});

test('Rival 98: gamle lagringer får feltene', function () {
  var w = T.world();
  var s = game(w);
  delete s.ranking.owned; delete s.ranking.bid; delete s.ranking.cooldown;
  w.Engine.ensureFields(s);
  w.Rivals.ensure(s);
  assert.ok(s.ranking.owned && s.ranking.bid === null && s.ranking.cooldown);
  assert.equal(w.Rivals.ownedValue(s), 0);
});
