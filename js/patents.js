// Fase 36: patenter og lisenser (state.patents). Ferdige produkter og nivåer i felles forskning kan patenteres.
// Et patent varer i Config.patents.years år. Lisens: andre betaler deg hver måned. Eksklusivt: du holder det selv og får flere kunder.
var Patents = (function () {
  function cfg() { return Config.patents; }
  function fmt(n) { return Engine.formatMoney(n); }
  function list(state) { return state.patents || (state.patents = []); }
  function has(state, key) { return list(state).some(function (p) { return p.key === key; }); }

  // Det du kan søke patent på nå.
  function candidates(state) {
    var k = cfg(), out = [];
    (Config.products[state.industry] || []).forEach(function (p) {
      if (!state.research || !state.research.done[p.id] || has(state, 'p:' + p.id)) return;
      out.push({ key: 'p:' + p.id, kind: 'product', icon: p.icon, label: p.label, fee: round(Math.max(k.minFee, p.cost * k.productFee)),
        income: round(p.cost * k.productIncome) });
    });
    var levels = (state.groupRD && state.groupRD.levels) || {};
    Object.keys(levels).forEach(function (sector) {
      var s = Config.sectors[sector];
      for (var lv = 1; lv <= levels[sector]; lv++) {
        if (has(state, 'rd:' + sector + ':' + lv)) continue;
        out.push({ key: 'rd:' + sector + ':' + lv, kind: 'rd', sector: sector, icon: s.icon, label: s.label + ' – forskning nivå ' + lv,
          fee: round(Math.max(k.minFee, s.setup * k.rdFee * lv)), income: round(s.setup * k.rdIncome * lv) });
      }
    });
    if (typeof Frontier !== 'undefined' && state.space && Space.founded(state)) out = Frontier.patentCandidates(state).concat(out);   // fase 38
    return out;
  }
  function round(n) { return Math.round(n / 1000) * 1000; }

  function file(state, key) {
    var c = candidates(state).find(function (x) { return x.key === key; });
    if (!c || state.money < c.fee) return false;
    state.money -= c.fee;
    Engine.addCost(state, c.fee, 'utvikling');
    list(state).push({ key: c.key, kind: c.kind, sector: c.sector || null, sectors: c.sectors || null, icon: c.icon, label: c.label, income: c.income,
      filed: state.day, until: state.day + cfg().years * 360, mode: 'lisens', earned: 0 });
    Engine.log(state, 'good', '📜 Patent på ' + c.label.toLowerCase() + ' er godkjent (' + fmt(c.fee) + '). Lisensen gir ca. ' + fmt(c.income) + '/mnd.');
    return true;
  }
  function setMode(state, key, mode) {
    var p = list(state).find(function (x) { return x.key === key; });
    if (!p || (mode !== 'lisens' && mode !== 'eksklusiv') || p.mode === mode) return false;
    if (mode === 'eksklusiv' && p.kind === 'space' && !(p.sectors && p.sectors.length)) return false;   // fase 38: medisin kan bare lisensieres
    p.mode = mode;
    return true;
  }

  // Lisensinntekt per måned (bare patentene du lisensierer bort).
  function monthlyIncome(state) {
    return list(state).reduce(function (s, p) { return s + (p.mode === 'lisens' ? p.income : 0); }, 0);
  }
  // Eksklusive patenter: flere kunder hjemme (produkter) eller i bransjen (forskning).
  function homeFactor(state) {
    var n = list(state).filter(function (p) { return p.mode === 'eksklusiv' && p.kind === 'product'; }).length;
    return 1 + n * cfg().exclusive;
  }
  function subFactor(state, sub) {
    if (!state.patents || !state.patents.length) return 1;
    var n = state.patents.filter(function (p) {
      return p.mode === 'eksklusiv' && ((p.kind === 'rd' && p.sector === sub.sector) || (p.kind === 'space' && p.sectors && p.sectors.indexOf(sub.sector) >= 0));
    }).length;
    return 1 + n * cfg().exclusive;
  }

  // Hver måned: lisensene betales, og gamle patenter går ut.
  function tick(state) {
    if (!state.patents || !state.patents.length || state.day % Config.monthLength !== 0) return;
    var total = 0;
    state.patents.forEach(function (p) {
      if (p.mode !== 'lisens') return;
      total += p.income;
      p.earned += p.income;
    });
    if (total > 0) {
      state.money += total;
      state.month.revenue += total;
      state.totals.revenue += total;
      state.month.licenses = (state.month.licenses || 0) + total;
    }
    var gone = state.patents.filter(function (p) { return state.day >= p.until; });
    gone.forEach(function (p) { Engine.log(state, 'info', '📜 Patentet på ' + p.label.toLowerCase() + ' har gått ut. Nå kan alle bruke det.'); });
    state.patents = state.patents.filter(function (p) { return state.day < p.until; });
  }

  return { candidates: candidates, file: file, setMode: setMode, monthlyIncome: monthlyIncome, homeFactor: homeFactor, subFactor: subFactor, tick: tick, list: list };
})();
