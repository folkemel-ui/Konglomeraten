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
    Wallet.spend(state, amount, 'gaver');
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
    Wallet.spend(state, amount, 'gaver');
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
    if (Engine.calendar(state.day).month === 11) awardPrize(state);   // fase 72: prisen i desember
    return out;
  }

  // ---------- Fase 72: stiftelsen som aktør – en pris i navnet ditt og bygg som synes ----------
  function surname(state) {
    var f = foundation(state), base = f ? f.name.replace(/-stiftelsen$/, '') : (state.person ? state.person.name.trim().split(/\s+/).pop() : '');
    return base;
  }
  function prizeName(state) { return surname(state) + '-prisen'; }
  function prizeAmount(state) {
    var f = foundation(state), k = cfg().prize;
    return f ? Math.max(k.min, nice(f.capital * k.share)) : 0;
  }
  function prizeProblem(state) {
    var f = foundation(state), k = cfg().prize;
    if (!f) return 'Opprett en stiftelse først';
    if (f.capital < k.minCapital) return 'Stiftelsen trenger minst ' + fmt(k.minCapital) + ' i kapital';
    return null;
  }
  function setPrize(state, on) {
    var f = foundation(state);
    if (!f || (on && prizeProblem(state))) return false;
    f.prize = !!on;
    return true;
  }
  // Prisen deles ut i desember, til en vinner innen stiftelsens formål.
  var WINNERS = ['Ingrid Solberg', 'Amir Haddad', 'Sofie Lunde', 'Jonas Myhre', 'Maja Aune', 'Elias Brekke', 'Nora Vik', 'Kasper Lie'];
  function awardPrize(state) {
    var f = foundation(state), k = cfg().prize;
    if (!f || !f.prize || prizeProblem(state)) return null;
    var amount = Math.min(prizeAmount(state), f.capital), c = cause(f.cause), year = Engine.calendar(state.day).year;
    var rnd = Investments.dayNoise(state.day, 7200), who = WINNERS[Math.floor(rnd() * WINNERS.length)];
    f.capital -= amount;
    f.paidOut += amount;
    f.prizes = (f.prizes || 0) + 1;
    f.lastPrize = { year: year, who: who, amount: amount };
    record(state, c.id, amount, true);
    Personal.changeRep(state, k.leader);
    Marketing.changeReputation(state, k.company);
    var name = prizeName(state);
    Engine.inArea('privat', function () {
      Engine.log(state, 'good', '🏅 ' + name + ' for ' + c.label.toLowerCase() + ' gikk til ' + who + ' (' + fmt(amount) + ').');
    });
    News.add(state, who + ' får ' + name + ': ' + fmt(amount) + ' til ' + c.label.toLowerCase(), { icon: '🏅', tag: 'Samfunn', tone: 'good' });
    Timeline.add(state, '🏅', (f.prizes === 1 ? 'Den første ' : '') + name + ' ble delt ut til ' + who + '.', { key: 'prize-' + year });
    return f.lastPrize;
  }

  function building(id) { return cfg().buildings.find(function (b) { return b.id === id; }) || null; }
  function buildingName(state, b) { return surname(state) + '-' + b.named; }
  function buildProblem(state, id) {
    var f = foundation(state), b = building(id);
    if (!b) return 'Ukjent bygg';
    if (!f) return 'Opprett en stiftelse først';
    if ((f.built || []).indexOf(id) >= 0) return 'Allerede bygget';
    if (f.building) return 'Stiftelsen bygger ' + building(f.building.id).label.toLowerCase() + ' nå';
    if (f.capital < b.cost) return 'Stiftelsen mangler ' + fmt(b.cost - f.capital);
    return null;
  }
  function build(state, id) {
    if (buildProblem(state, id)) return false;
    var f = foundation(state), b = building(id);
    f.capital -= b.cost;
    f.paidOut += b.cost;
    f.building = { id: id, start: state.day, end: state.day + b.days };
    record(state, b.cause, b.cost, true);
    var name = buildingName(state, b);
    Engine.inArea('privat', function () {
      Engine.log(state, 'good', b.icon + ' ' + f.name + ' bygger ' + name + ' for ' + fmt(b.cost) + '. Det står ferdig om ' + Math.round(b.days / 30) + ' måneder.');
    });
    News.add(state, f.name + ' bygger ' + name + ' for ' + fmt(b.cost), { icon: b.icon, tag: 'Samfunn', tone: 'good' });
    return true;
  }
  function buildingProgress(state) {
    var f = foundation(state);
    if (!f || !f.building) return null;
    var b = building(f.building.id), total = f.building.end - f.building.start;
    return { id: b.id, label: b.label, icon: b.icon, name: buildingName(state, b), daysLeft: Math.max(0, f.building.end - state.day),
      pct: Math.min(99, Math.floor((state.day - f.building.start) / total * 100)) };
  }
  // Ser etter ferdige bygg (kalles hver dag fra Personal via tick).
  function tick(state) {
    var f = state.charity && state.charity.foundation;
    if (!f || !f.building || state.day < f.building.end) return;
    var b = building(f.building.id), name = buildingName(state, b);
    f.building = null;
    f.built = (f.built || []).concat([b.id]);
    Personal.changeRep(state, b.leader);
    Marketing.changeReputation(state, b.company);
    Engine.inArea('privat', function () { Engine.log(state, 'good', b.icon + ' ' + name + ' er åpnet. ' + b.text); });
    News.add(state, name + ' er åpnet', { icon: b.icon, tag: 'Samfunn', tone: 'good' });
    Timeline.add(state, b.icon, name + ' ble åpnet.', { key: 'building-' + b.id, big: true });
  }

  // Poengene i Score.calc: gitt bort teller mer enn kroner i formuen, kapitalen teller som formue.
  function legacy(state) {
    var ch = state.charity;
    if (!ch) return 0;
    var f = ch.foundation;
    return (ch.given || 0) * cfg().legacyWeight + (f ? f.capital : 0);
  }

  // Fase 145: raden i poengsummen (Score.calc via Engine.SYSTEMS): gitt bort og stiftelsen.
  function scorePart(state, c) {
    var l = legacy(state);
    if (!(l > 0)) return null;
    var f = state.charity.foundation;
    return { id: 'charity', label: 'Veldedighet', detail: Engine.formatMoney(state.charity.given) + ' gitt bort' + (f ? ' · ' + f.name : ''),
      points: Math.round(l / c.krPerPoint) };
  }

  return { scorePart: scorePart, ensure: ensure, cause: cause, gain: gain, options: options, nice: nice, giftEffect: giftEffect, cooldownLeft: cooldownLeft, give: give, fund: fund, foundation: foundation,
    foundationName: foundationName, setCause: setCause, monthly: monthly, legacy: legacy,
    prizeName: prizeName, prizeAmount: prizeAmount, prizeProblem: prizeProblem, setPrize: setPrize, awardPrize: awardPrize,
    building: building, buildingName: buildingName, buildProblem: buildProblem, build: build, buildingProgress: buildingProgress, tick: tick,
    record: record };   // fase 73: fotballskolen teller som gave til lokalsamfunnet
})();
