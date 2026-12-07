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

  // Hver måned: rivalene vokser, og plassen din oppdateres.
  function monthly(state) {
    ensure(state);
    var c = cfg(), month = Math.floor(state.day / Config.monthLength);
    c.list.forEach(function (r, i) {
      var n = Investments.dayNoise(month, 1300 + i);
      var change = r.growth / 12 + Investments.normal(n) * c.volatility / Math.sqrt(12);
      state.ranking.values[r.id] = Math.max(r.value * 0.3, state.ranking.values[r.id] * (1 + change));
    });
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
    yourGrowth: yourGrowth, profile: profile, GROWTH_CAP: GROWTH_CAP };
})();
