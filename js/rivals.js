// Fase 21: rangering mot de største konsernene. Ren logikk.
// state.ranking = { values: { id: verdi }, rank: plassen din, best: beste plass, history: [plass per måned] }
// Rivalene er oppdiktede og vokser hver måned. Du sammenlignes med selskapsverdien (Engine.valuation).
var Rivals = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.rivals; }

  function newState() {
    var values = {};
    cfg().list.forEach(function (r) { values[r.id] = r.value; });
    var s = { values: values, rank: 0, best: 0, history: [], valueHistory: {} };
    return s;
  }

  function ensure(state) {
    if (!state.ranking) state.ranking = newState();
    var v = state.ranking.values;
    cfg().list.forEach(function (r) { if (v[r.id] === undefined) v[r.id] = r.value; });
    if (!state.ranking.rank) state.ranking.rank = place(state);
    if (!state.ranking.best) state.ranking.best = state.ranking.rank;
    if (!state.ranking.valueHistory) state.ranking.valueHistory = {};   // fase 29: verdien per måned (høyst 24)
  }

  function yourValue(state) { return Math.max(0, Engine.valuation(state)); }

  // Hele tabellen, størst først. Raden din har you: true.
  function table(state) {
    var rows = cfg().list.map(function (r) {
      return { id: r.id, name: r.name, owner: r.owner, icon: r.icon, value: state.ranking.values[r.id] };
    });
    rows.push({ id: 'you', name: state.business.name, owner: state.person && state.person.name || 'Deg', icon: '🏢', value: yourValue(state), you: true });
    rows.sort(function (a, b) { return (b.value - a.value) || (a.you ? -1 : b.you ? 1 : 0); });
    rows.forEach(function (r, i) { r.rank = i + 1; });
    return rows;
  }

  function place(state) {
    var you = yourValue(state);
    return 1 + cfg().list.filter(function (r) { return state.ranking.values[r.id] > you; }).length;
  }

  // Den neste du kan gå forbi, eller null når du er på topp.
  function next(state) {
    var you = yourValue(state), above = cfg().list.filter(function (r) { return state.ranking.values[r.id] > you; });
    if (!above.length) return null;
    var r = above.reduce(function (a, b) { return state.ranking.values[a.id] < state.ranking.values[b.id] ? a : b; });
    return { id: r.id, name: r.name, icon: r.icon, value: state.ranking.values[r.id], gap: state.ranking.values[r.id] - you };
  }

  function total() { return cfg().list.length + 1; }

  // Fase 29: veksten din per år, målt på selskapsverdien de siste 12 månedene (eller så langt det finnes).
  // Måneder da verdien var under en tidel av den nå, telles ikke (starten gir ellers urimelig høy vekst),
  // og svaret holdes mellom −90 % og +300 % i året.
  var GROWTH_CAP = 3;
  function yourGrowth(state) {
    var all = state.monthHistory.map(function (m) { return m.valuation; }).slice(-13);
    var last = all[all.length - 1];
    if (!(last > 0)) return null;
    var h = all.slice(all.findIndex(function (v) { return v >= last * 0.1; }));
    if (h.length < 4) return null;
    var g = Math.pow(h[h.length - 1] / h[0], 12 / (h.length - 1)) - 1;
    return Math.max(-0.9, Math.min(GROWTH_CAP, g));
  }

  // Profilen til en rival: land, bransjer, vekst, historikk og hva som skal til for å gå forbi.
  function profile(state, id) {
    ensure(state);
    var r = cfg().list.find(function (x) { return x.id === id; });
    if (!r) return null;
    var value = state.ranking.values[id], you = yourValue(state), g = yourGrowth(state);
    var out = {
      id: r.id, name: r.name, owner: r.owner, icon: r.icon, value: value, growth: r.growth,
      home: r.home || 'norge', sectors: r.sectors || [], markets: r.markets || [],
      history: (state.ranking.valueHistory[id] || []).slice(), youHistory: (state.ranking.valueHistory.you || []).slice(),
      you: you, gap: value - you, yourGrowth: g, ahead: you >= value, monthsToPass: null, needed3y: null
    };
    if (out.ahead) return out;
    // Med farten du har nå: når går du forbi? (null = aldri, hvis rivalen vokser like fort)
    if (g !== null && you > 0) {
      var gm = Math.pow(1 + g, 1 / 12), rm = Math.pow(1 + r.growth, 1 / 12);
      if (gm > rm) out.monthsToPass = Math.ceil(Math.log(value / you) / Math.log(gm / rm));
    }
    // Veksten du trenger per år for å gå forbi innen 3 år.
    if (you > 0) out.needed3y = Math.pow(value * Math.pow(1 + r.growth, 3) / you, 1 / 3) - 1;
    return out;
  }

  // ---------- Fase 72: aksjer i rivalene (privat formue) ----------
  function sk() { return cfg().stakes; }
  function stakes(state) { return state.rivalStakes || (state.rivalStakes = {}); }
  function rival(id) { return cfg().list.find(function (r) { return r.id === id; }) || null; }
  function value(state, id) { ensure(state); return state.ranking.values[id] || 0; }
  function stake(state, id) { return stakes(state)[id] || null; }
  function stakeValue(state, id) { var s = stake(state, id); return s ? Math.round(s.share * value(state, id)) : 0; }
  function stakesValue(state) {
    if (!state.rivalStakes) return 0;
    return Object.keys(state.rivalStakes).reduce(function (t, id) { return t + stakeValue(state, id); }, 0);
  }
  // Hva du får for pengene (andel etter kurtasjen), og hvorfor det ikke går.
  function buyPlan(state, id, amount) {
    var k = sk(), v = value(state, id), now = stake(state, id), have = now ? now.share : 0;
    var share = v > 0 ? amount * (1 - k.spread) / v : 0, room = Math.max(0, k.maxShare - have);
    var problem = !rival(id) ? 'Ukjent konsern' : amount < k.min ? 'Minst ' + fmt(k.min)
      : amount > state.personalWealth ? 'Mangler ' + fmt(amount - state.personalWealth) + ' i privat formue'
      : share > room + 1e-9 ? (room <= 1e-6 ? 'Du eier så mye du kan (' + Math.round(k.maxShare * 100) + ' %)' : 'Høyst ' + fmt(Math.floor(room * v / (1 - k.spread))) + ' til')
      : null;
    return { amount: amount, share: share, after: have + share, value: v, problem: problem };
  }
  function buyStake(state, id, amount) {
    var p = buyPlan(state, id, amount), r = rival(id);
    if (p.problem) return false;
    var s = stakes(state)[id] || (stakes(state)[id] = { share: 0, paid: 0, day: state.day, dividends: 0 });
    var before = s.share;
    s.share += p.share;
    s.paid += amount;
    state.personalWealth -= amount;
    Engine.inArea('privat', function () {
      Engine.log(state, 'info', r.icon + ' Du kjøpte aksjer i ' + r.name + ' for ' + fmt(amount) + ' og eier nå ' + pctText(s.share) + '.');
    });
    if (before < sk().seat && s.share >= sk().seat) {
      News.add(state, (state.person ? state.person.name : 'Eieren av ' + state.business.name) + ' kjøper seg inn i ' + r.name + ' og får plass i styret', { icon: r.icon, tag: 'Børs', tone: 'info' });
      Timeline.add(state, r.icon, 'Fikk plass i styret i ' + r.name + ' med ' + pctText(s.share) + ' av aksjene.', { key: 'stake-' + id });
    }
    return true;
  }
  // Selg hele posten (eller en andel av den). Gir beløpet du fikk.
  function sellStake(state, id, part) {
    var s = stake(state, id), r = rival(id);
    if (!s || s.share <= 0) return 0;
    part = part === undefined ? 1 : Math.max(0, Math.min(1, part));
    var share = s.share * part, got = Math.round(share * value(state, id) * (1 - sk().spread));
    var cost = s.paid * part, gain = got - cost;
    s.share -= share; s.paid -= cost;
    state.personalWealth += got;
    if (s.share < 1e-9) delete stakes(state)[id];
    Engine.inArea('privat', function () {
      Engine.log(state, gain >= 0 ? 'good' : 'warn', r.icon + ' Du solgte aksjer i ' + r.name + ' for ' + fmt(got) + ' (' + (gain >= 0 ? 'gevinst ' : 'tap ') + fmt(Math.abs(gain)) + ').');
    });
    return got;
  }
  function stakeGain(state, id) { var s = stake(state, id); return s ? Math.round(stakeValue(state, id) * (1 - sk().spread) - s.paid + (s.dividends || 0)) : 0; }
  function pctText(x) { return String(Math.round(x * 1000) / 10).replace('.', ',') + ' %'; }
  // Utbyttet hver måned, til den private formuen.
  function stakeDividends(state) {
    if (!state.rivalStakes) return 0;
    var total = 0;
    Object.keys(state.rivalStakes).forEach(function (id) {
      var s = state.rivalStakes[id], d = Math.round(stakeValue(state, id) * sk().yield / 12);
      s.dividends = (s.dividends || 0) + d;
      total += d;
    });
    state.personalWealth += total;
    return total;
  }

  // Hver måned: rivalene vokser, og plassen din oppdateres.
  function monthly(state) {
    ensure(state);
    var c = cfg(), month = Math.floor(state.day / Config.monthLength);
    c.list.forEach(function (r, i) {
      var n = Investments.dayNoise(month, 1300 + i);
      var change = r.growth / 12 + Investments.normal(n) * c.volatility / Math.sqrt(12);
      state.ranking.values[r.id] = Math.max(r.value * 0.3, state.ranking.values[r.id] * (1 + change));
    });
    stakeDividends(state);   // fase 72
    var vh = state.ranking.valueHistory || (state.ranking.valueHistory = {});
    c.list.forEach(function (r) { vh[r.id] = (vh[r.id] || []).concat([Math.round(state.ranking.values[r.id])]).slice(-24); });
    vh.you = (vh.you || []).concat([Math.round(yourValue(state))]).slice(-24);
    var before = state.ranking.rank, now = place(state);
    state.ranking.rank = now;
    state.ranking.history = state.ranking.history.concat([now]).slice(-36);
    if (now < before) {
      var passed = table(state).filter(function (r) { return !r.you && r.rank > now && r.rank <= before; });
      var names = passed.map(function (r) { return r.name; });
      var text = names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' og ' + names[names.length - 1];
      Engine.log(state, 'good', '📈 Du har gått forbi ' + text + ' og er nå nummer ' + now + ' av ' + total() + ' konsern.' +
        (now === 1 ? ' Du er størst av alle!' : ''));
      if (now < state.ranking.best) state.ranking.best = now;
      News.add(state, state.business.name + ' går forbi ' + text + (now === 1 ? ' og er størst av alle' : ' på listen over de største'), { icon: '📈', tag: 'Rangering', tone: 'good' });
    } else if (now > before) {
      Engine.log(state, 'warn', '📉 Du har falt til nummer ' + now + ' på listen over de største konsernene.');
    }
  }

  function tick(state) {
    if (state.day % Config.monthLength === 0) monthly(state);
  }

  return { newState: newState, ensure: ensure, yourValue: yourValue, table: table, place: place, next: next, total: total, monthly: monthly, tick: tick,
    yourGrowth: yourGrowth, profile: profile, GROWTH_CAP: GROWTH_CAP,
    stake: stake, stakeValue: stakeValue, stakesValue: stakesValue, buyPlan: buyPlan, buyStake: buyStake, sellStake: sellStake, stakeGain: stakeGain, rival: rival };
})();
