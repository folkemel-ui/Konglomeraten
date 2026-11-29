// Fase 12: rivaler med personlighet.
var T = require('./run');
var test = T.test, assert = T.assert;

function withRival(personality) {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 2);   // premium-konkurrenten kommer dag 1
  var c = s.competitors[0];
  assert.ok(c && c.leader, 'konkurrenten har en leder');
  c.leader.personality = personality;
  return { w: w, s: s, c: c };
}

test('Nye konkurrenter får en leder med personlighet', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 60);
  s.competitors.forEach(function (c) {
    assert.ok(c.leader.name && c.leader.face);
    assert.ok(w.Config.competitors.personalities[c.leader.personality]);
    assert.ok(w.Config.competitors.strategyPersonalities[c.strategy].indexOf(c.leader.personality) >= 0);
  });
});

test('Aggressiv rival svarer på priskutt med priskrig', function () {
  var r = withRival('aggressiv');
  r.s.business.price = Math.round(r.s.business.price * 0.8);
  T.run(r.w, r.s, 3);
  assert.above(r.c.aggressiveDays, 0, 'priskrig');
  assert.above(r.c.rivalry, 20, 'mer rivalisering');
  assert.ok(r.c.quote, 'lederen sier noe');
});

test('Forsiktig rival starter ikke priskrig', function () {
  var r = withRival('forsiktig');
  r.s.business.price = Math.round(r.s.business.price * 0.8);
  T.run(r.w, r.s, 3);
  assert.equal(r.c.aggressiveDays, 0);
});

test('Stolt rival svarer på kampanjer med egen kampanje', function () {
  var r = withRival('stolt');
  r.s.money = 1e6;
  r.c.cash = 1e6;
  var ch = r.w.Config.marketing.channels[0].id;
  assert.ok(r.w.Marketing.start(r.s, ch));
  T.run(r.w, r.s, 1);
  assert.above(r.c.campaignDays, 0, 'motkampanje');
});

test('Lur rival kopierer nye produkter', function () {
  var r = withRival('lur');
  var rep = r.c.reputation;
  r.s.research.done.bakst = r.s.day;
  T.run(r.w, r.s, 1);
  assert.above(r.c.reputation, rep);
  assert.ok(/lignende/.test(r.c.quote.text));
});

test('Gamle konkurrenter uten leder får en', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 2);
  delete s.competitors[0].leader;
  T.run(w, s, 1);
  assert.ok(s.competitors[0].leader);
  T.noNaN(s.competitors[0], 'konkurrent');
});
