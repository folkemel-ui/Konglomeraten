// Fase 30: veldedighet og stiftelser. Gaver fra den private formuen gir omdømme (for deg eller
// selskapet, etter formålet). En stiftelse får en kapital som deler ut en fast andel hvert år, også
// etter at du er borte. Alt som er gitt bort, teller i poengsummen (Score.calc) som dynastiets arv.
var Charity = (function () {
  function cfg() { return Config.charity; }
  function fmt(v) { return Engine.formatMoney(v); }

  function ensure(state) {
    if (!state.charity) state.charity = { given: 0, byCause: {}, lastDay: -999, foundation: null, gifts: [] };
    var c = state.charity;
    if (!c.byCause) c.byCause = {};
    if (!c.gifts) c.gifts = [];
    // Gamle lagringer: det som ble gitt med «Gi til veldedighet» før fase 30.
    if (!c.given && state.stats && state.stats.donated) c.given = state.stats.donated;
    return c;
  }

  function cause(id) { return cfg().causes.find(function (c) { return c.id === id; }) || cfg().causes[0]; }

  // Hvor mye omdømme en gave gir: mer for store gaver, men mindre når du nettopp har gitt.
  function gain(state, amount) {
    if (amount <= 0) return 0;
    var g = Math.max(1, Math.min(cfg().maxGain, Math.log10(amount) * 2 - 6));
    if (state.day - ensure(state).lastDay < cfg().cooldownDays) g *= 0.5;
    return g;
  }

  // Fase 59: pene beløp (1, 2 eller 5 ganger en tierpotens), det nærmeste under.
  function nice(x) {
    if (!(x > 0)) return 0;
    var p = Math.pow(10, Math.floor(Math.log10(x))), best = p;
    [1, 2, 5, 10].forEach(function (m) { if (m * p <= x * 1.0000001) best = m * p; });
    return best;
  }
  // Valgene for en gave: omtrent andeler av den private formuen, rundet til pene tall (ingen like).
  function options(state) {
    var w = state.personalWealth, seen = {};
    return cfg().shares.map(function (s) {
      var amount = Math.max(cfg().minGift, nice(w * s));
      return { share: s, amount: amount, pct: w > 0 ? amount / w : 0, ok: amount >= cfg().minGift && amount <= w };
    }).filter(function (o) { if (seen[o.amount]) return false; seen[o.amount] = true; return true; });
  }
  // Fase 59: hva en gave gir (omdømme til deg og selskapet), før du gir den.
  function giftEffect(state, id, amount) {
    var c = cause(id), g = gain(state, amount);
    return { leader: g * c.leader, company: g * c.company, stress: g * (c.stress || 0), half: cooldownLeft(state) > 0 };
  }
  // Dager til neste gave gir full effekt (0 = full effekt nå).
  function cooldownLeft(state) { return Math.max(0, cfg().cooldownDays - (state.day - ensure(state).lastDay)); }

  function effect(state, c, g) {
    Personal.changeRep(state, g * c.leader);
    Marketing.changeReputation(state, g * c.company);
    if (c.stress) state.person.stress = Math.max(0, state.person.stress - g * c.stress);
  }

  function record(state, id, amount, fromFoundation) {
    var ch = ensure(state);
    ch.given += amount;
    ch.byCause[id] = (ch.byCause[id] || 0) + amount;
    state.stats.donated = (state.stats.donated || 0) + amount;
    if (!fromFoundation) {
      ch.gifts.unshift({ day: state.day, cause: id, amount: amount });
      if (ch.gifts.length > 12) ch.gifts.length = 12;
    }
  }

  function give(state, id, amount) {
    var c = cause(id);
    amount = Math.round(amount);
    if (amount < cfg().minGift || amount > state.personalWealth) return false;
    var g = gain(state, amount);
    state.personalWealth -= amount;
    effect(state, c, g);
    record(state, c.id, amount, false);
    ensure(state).lastDay = state.day;
    Engine.inArea('privat', function () {
      Engine.log(state, 'good', c.icon + ' Du ga ' + fmt(amount) + ' til ' + c.label.toLowerCase() + '. ' + c.thanks);
    });
    if (amount >= cfg().newsFrom && typeof News !== 'undefined') {
      News.add(state, state.person.name + ' gir ' + fmt(amount) + ' til ' + c.label.toLowerCase(), { icon: c.icon, tag: 'Samfunn', tone: 'good' });
    }
    return true;
  }

  // ---------- Stiftelsen ----------

  function foundation(state) { return ensure(state).foundation; }

  function fund(state, amount, causeId) {
    var ch = ensure(state);
    amount = Math.round(amount);
    var f = ch.foundation;
    var min = f ? cfg().minGift : cfg().foundation.minStart;
    if (amount < min || amount > state.personalWealth) return false;
    state.personalWealth -= amount;
    if (!f) {
      var c0 = cause(causeId);
      f = ch.foundation = { name: foundationName(state), founded: state.day, founder: state.person.name,
        capital: 0, paidIn: 0, paidOut: 0, cause: c0.id };
      Engine.inArea('privat', function () {
        Engine.log(state, 'good', '🕊️ ' + f.name + ' er opprettet. Den deler ut ' + Math.round(cfg().foundation.payout * 100) +
          ' % av kapitalen hvert år til ' + c0.label.toLowerCase() + ', også etter deg.');
      });
      Timeline.add(state, '🕊️', state.person.name + ' opprettet ' + f.name + '.', { key: 'foundation', big: true });
      Marketing.changeReputation(state, 3);
      Personal.changeRep(state, 5);
    }
    f.capital += amount;
    f.paidIn += amount;
    return true;
  }

  function foundationName(state) {
    var parts = state.person.name.trim().split(/\s+/);
    return parts[parts.length - 1] + '-stiftelsen';
  }

  function setCause(state, id) {
    var f = foundation(state);
    if (!f || !cfg().causes.some(function (c) { return c.id === id; })) return false;
    f.cause = id;
    return true;
  }

  // Hvert år: kapitalen vokser, og en fast andel deles ut (en tolvdel per måned).
  function monthly(state) {
    var f = foundation(state);
    if (!f || f.capital <= 0) return 0;
    var k = cfg().foundation;
    f.capital = Math.round(f.capital * (1 + k.growth / 12));
    var out = Math.round(f.capital * k.payout / 12);
    if (out <= 0) return 0;
    f.capital -= out;
    f.paidOut += out;
    var c = cause(f.cause);
    record(state, c.id, out, true);
    // Små, jevne gaver: en firedel av effekten av en vanlig gave.
    effect(state, c, Math.max(0.2, Math.min(cfg().maxGain, Math.log10(out) * 2 - 6)) * k.effect);
    return out;
  }

  // Poengene i Score.calc: gitt bort teller mer enn kroner i formuen, kapitalen teller som formue.
  function legacy(state) {
    var ch = state.charity;
    if (!ch) return 0;
    var f = ch.foundation;
    return (ch.given || 0) * cfg().legacyWeight + (f ? f.capital : 0);
  }

  return { ensure: ensure, cause: cause, gain: gain, options: options, nice: nice, giftEffect: giftEffect, cooldownLeft: cooldownLeft, give: give, fund: fund, foundation: foundation,
    foundationName: foundationName, setCause: setCause, monthly: monthly, legacy: legacy };
})();
