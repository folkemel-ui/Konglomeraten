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
        out.push({ key: 'rd:' + sector + ':' + lv, kind: 'rd', sector: sector, icon: s.icon, label: s.label + ', forskning nivå ' + lv,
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

  // ---------- Fase 79: lisens og eksklusiv i kroner ----------
  // Selskapene et eksklusivt forskningspatent (eller rompatent) gir flere kunder.
  function appliesTo(p, sub) {
    return (p.kind === 'rd' && p.sector === sub.sector) || (p.kind === 'space' && !!p.sectors && p.sectors.indexOf(sub.sector) >= 0);
  }
  // Ekstra fortjeneste per måned (før skatt) av å holde patentet selv, regnet med dagens salg.
  // Produkter: flere kunder hjemme – bare de du har varer til (Marketing.estimate). Forskning: mer omsetning i datterselskapene
  // i bransjen, ganget med bidraget (1 − varekostnad) og din eierandel.
  function exclusiveGain(state, p) {
    var ex = cfg().exclusive, m = Config.monthLength;
    if (p.kind === 'product') {
      if (p.mode === 'eksklusiv') {
        // Det du ville mistet: kundene patentet gir nå, høyst det du selger.
        var walk = Engine.walkInDemand(state), lost = Math.min(walk * ex / homeFactor(state), Engine.capacity(state));
        return { profit: Math.round(Math.max(0, lost * (state.business.price - Engine.unitCost(state))) * m), customers: lost * m, room: 'full' };
      }
      var e = Marketing.estimate(state, ex, m);
      // room: full = varer til alle de nye kundene, part = bare noen av dem, none = ingen
      return { profit: Math.max(0, e.profit), customers: e.sellable * m,
        room: e.sellable >= e.customers - 1e-9 ? 'full' : e.profit > 0 ? 'part' : 'none' };
    }
    var profit = 0, subs = 0;
    state.subsidiaries.forEach(function (sub) {
      if (!appliesTo(p, sub)) return;
      var f = subFactor(state, sub), without = p.mode === 'eksklusiv' ? f - ex : f;
      var rev = Group.expected(state, sub).revenue / f * without;   // omsetningen uten dette patentet
      profit += rev * ex * (1 - Group.varCostRate(state, sub)) * m * (1 - Group.listedShare(sub));
      subs += 1;
    });
    return { profit: Math.round(Math.max(0, profit)), subs: subs, room: 'full' };
  }
  // Begge tallene side om side, og hva som lønner seg nå.
  function compare(state, p) {
    var ex = exclusiveGain(state, p), can = !(p.kind === 'space' && !(p.sectors && p.sectors.length));
    var best = !can || p.income >= ex.profit ? 'lisens' : 'eksklusiv';
    return { license: p.income, exclusive: can ? ex.profit : null, best: best, diff: can ? Math.abs(p.income - ex.profit) : null, detail: ex, can: can };
  }

  // ---------- Fase 99: velg det beste for alle ----------
  // Planen setter hvert patent til det som gir mest nå. Forsknings- og rompatentene påvirker ikke hverandre
  // (hvert gir like mye omsetning uansett de andre), så de avgjøres hver for seg. Produktpatentene deler kapasiteten
  // hjemme, så de byttes ett om gangen, det som gir mest først. Modusene settes tilbake etterpå: planen endrer ingenting.
  // changes = [{ key, label, from, to, gain }], gain = mer i måneden (før skatt) med alle byttene.
  var MIN_GAIN = 1000;
  function bestPlan(state) {
    var ps = list(state), saved = ps.map(function (p) { return p.mode; }), gains = {};
    try {
      ps.forEach(function (p) {
        if (p.kind === 'product') return;
        var c = compare(state, p);
        if (c.can && c.best !== p.mode && c.diff >= MIN_GAIN) gains[p.key] = c.diff;
      });
      var products = ps.filter(function (p) { return p.kind === 'product'; });
      for (var i = 0; i < products.length * 2; i++) {
        var pick = null;
        products.forEach(function (p) {
          var c = compare(state, p);
          if (c.can && c.best !== p.mode && c.diff >= MIN_GAIN && (!pick || c.diff > pick.gain)) pick = { p: p, to: c.best, gain: c.diff };
        });
        if (!pick) break;
        pick.p.mode = pick.to;
        gains[pick.p.key] = (gains[pick.p.key] || 0) + pick.gain;
      }
      var plan = ps.map(function (p, j) {
        var to = p.kind === 'product' ? p.mode : gains[p.key] ? (saved[j] === 'lisens' ? 'eksklusiv' : 'lisens') : saved[j];
        return { key: p.key, label: p.label, from: saved[j], to: to, gain: gains[p.key] || 0 };
      });
    } finally {
      ps.forEach(function (p, j) { p.mode = saved[j]; });
    }
    var changes = plan.filter(function (x) { return x.to !== x.from; });
    // Et produkt som ble byttet fram og tilbake, står likt og teller ikke.
    var gain = changes.reduce(function (s, x) { return s + x.gain; }, 0);
    return { changes: changes, gain: Math.round(gain), total: ps.length };
  }
  // Bytter alle patentene etter planen. Gir planen (tom når alt står riktig).
  function applyBest(state) {
    var plan = bestPlan(state);
    plan.changes.forEach(function (x) { setMode(state, x.key, x.to); });
    if (plan.changes.length) {
      Engine.inArea('konsern', function () {
        Engine.log(state, 'good', '📜 ' + plan.changes.length + (plan.changes.length === 1 ? ' patent' : ' patenter') + ' byttet til det beste valget: rundt ' + fmt(plan.gain) + ' mer i måneden.');
      });
    }
    return plan;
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
      Engine.addIncome(state, total, 'patenter');
      state.month.licenses = (state.month.licenses || 0) + total;
    }
    var gone = state.patents.filter(function (p) { return state.day >= p.until; });
    gone.forEach(function (p) { Engine.log(state, 'info', '📜 Patentet på ' + p.label.toLowerCase() + ' har gått ut. Nå kan alle bruke det.'); });
    state.patents = state.patents.filter(function (p) { return state.day < p.until; });
  }

  return { bestPlan: bestPlan, applyBest: applyBest, exclusiveGain: exclusiveGain, compare: compare, appliesTo: appliesTo, candidates: candidates, file: file, setMode: setMode, monthlyIncome: monthlyIncome, homeFactor: homeFactor, subFactor: subFactor, tick: tick, list: list };
})();
// Fase 144: faktorene modulen melder inn (Engine.addFactor)
Engine.addFactor('demand', 'patents', Patents.homeFactor, { order: 140, label: 'Patenter' });   // fase 36
Engine.addFactor('subRevenue', 'patents', Patents.subFactor, { order: 120, label: 'Patenter' });
