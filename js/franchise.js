// Fase 32: franchise. Andre driver konseptet ditt i nye byer. Du får en engangssum når avtalen
// signeres og en andel av omsetningen hver måned. Dårlige franchisetakere skader omdømmet.
// state.franchise = { list: [{ id, town, quality, day, month, total }], sold, royalties }
var Franchise = (function () {
  function cfg() { return Config.franchise; }

  function ensure(state) {
    if (!state.franchise) state.franchise = { list: [], sold: 0, royalties: 0, lastRoyalty: 0 };
    if (!state.franchise.abroad) state.franchise.abroad = [];   // fase 68
    if (state.franchise.applicants === undefined) state.franchise.applicants = null;   // fase 77
    state.franchise.list.forEach(function (f) { if (f.known === undefined) f.known = true; });   // gamle lagringer viste kvaliteten
    return state.franchise;
  }
  function list(state) { return state.franchise ? state.franchise.list : []; }
  function count(state) { return list(state).length; }

  function limit(state) {
    return Math.min(cfg().max, cfg().perOutlet * state.business.outlets);
  }

  function fee(state) {
    return Math.round(Engine.industry(state).outletCost * cfg().feeShare / 1000) * 1000;
  }

  // Det som mangler før du kan selge en franchise (tom liste = klar).
  function requirements(state) {
    var c = cfg();
    return [
      { text: 'Minst ' + c.minOutlets + ' egne utsalgssteder', ok: state.business.outlets >= c.minOutlets, now: String(state.business.outlets) },
      { text: 'Omdømme minst ' + c.minReputation, ok: state.reputation >= c.minReputation, now: String(Math.round(state.reputation)) },
      { text: 'Merkevare minst ' + c.minBrand, ok: state.brand >= c.minBrand, now: String(Math.round(state.brand)) }
    ];
  }
  function problem(state) {
    var miss = requirements(state).filter(function (r) { return !r.ok; });
    if (miss.length) return miss[0].text;
    if (count(state) >= limit(state)) return state.business.outlets * cfg().perOutlet < cfg().max
      ? 'Åpne flere egne utsalgssteder først' : 'Du har nådd taket på ' + cfg().max + ' franchiser';
    return null;
  }
  function unlocked(state) { return count(state) > 0 || state.business.outlets >= cfg().minOutlets; }

  function nextTown(state) {
    var used = {};
    list(state).forEach(function (f) { used[f.town] = true; });
    var free = cfg().towns.filter(function (t) { return !used[t]; });
    return free.length ? free[0] : cfg().towns[(state.franchise.sold || 0) % cfg().towns.length] + ' ' + (Math.floor(state.franchise.sold / cfg().towns.length) + 1);
  }

  // ---------- Fase 77: søkere ----------
  // Søkerne til neste franchise. Lages når de trengs og står til en av dem får avtalen (ingen ny trekning ved å vente).
  function hintFor(q) { return cfg().hints.find(function (x) { return q >= x.min; }); }
  function applicants(state) {
    var fr = ensure(state), c = cfg();
    if (fr.applicants && fr.applicants.length) return fr.applicants;
    var rnd = Noise.day(state.day, 'franchiseApplicants', fr.sold);   // egen tilfeldighet: hovedstrømmen endres ikke
    var town = nextTown(state), base = fee(state), out = [];
    for (var i = 0; i < c.applicants; i++) {
      var q = Math.round((0.55 + rnd() * 0.7) * 100) / 100;
      var seen = q + (rnd() * 2 - 1) * c.hintNoise;   // hintet er ikke helt til å stole på
      var hn = hintFor(seen);
      out.push({ n: i + 1, town: town, quality: q, hint: hn.text, detail: hn.detail,
        bid: Math.round(base * (1 + c.bidSlope * Math.max(0, 1 - q)) / 1000) * 1000 });
    }
    // Sorter etter bud, høyest først: det mest fristende tilbudet står øverst.
    out.sort(function (a, b) { return b.bid - a.bid; });
    out.forEach(function (a, i) { a.n = i + 1; });
    fr.applicants = out;
    return out;
  }
  // Det spilleren ser: alt unntatt den egentlige kvaliteten.
  function applicantView(state) {
    return applicants(state).map(function (a) { return { n: a.n, town: a.town, hint: a.hint, detail: a.detail, bid: a.bid }; });
  }

  // Signer en ny avtale med søker n (1 = den med høyest bud). Kvaliteten blir kjent først når første måned er over.
  function sell(state, n) {
    if (problem(state)) return null;
    var fr = ensure(state), list0 = applicants(state);
    var ap = list0.find(function (a) { return a.n === n; }) || list0[0];
    var f = { id: state.nextId++, town: ap.town, quality: ap.quality, hint: ap.hint, day: state.day, month: 0, total: 0, known: false };
    var amount = ap.bid;
    fr.applicants = null;
    fr.list.push(f);
    fr.sold += 1;
    Engine.addIncome(state, amount, 'franchise');
    Engine.log(state, 'good', '🤝 Du solgte en franchise i ' + f.town + ' for ' + Engine.formatMoney(amount) + '. Du får ' +
      Math.round(cfg().royalty * 100) + ' % av omsetningen deres hver måned.');
    if (fr.sold === 1) Timeline.add(state, '🤝', state.business.name + ' solgte sin første franchise, i ' + f.town + '.', { key: 'franchise-1' });
    if (count(state) === 10) Timeline.add(state, '🤝', state.business.name + ' har ti franchiser rundt i landet.', { key: 'franchise-10', big: true });
    return f;
  }

  // ---------- Fase 77: hjelp til svake franchisetakere ----------
  function find(state, id) { return list(state).find(function (x) { return x.id === id; }) || null; }
  function courseCost(state) { return Math.round(fee(state) * cfg().courseShare / 1000) * 1000; }
  function inspectCost(state) { return Math.round(fee(state) * cfg().inspectShare / 1000) * 1000; }
  function courseProblem(state, id) {
    var f = find(state, id);
    if (!f) return 'Finner ikke franchisen';
    if (!f.known) return 'Vent til du ser hvordan de driver (etter første måned)';
    if (f.course > 0) return 'Kurset er i gang';
    if (f.quality >= cfg().courseMax) return 'De er allerede flinke';
    if (state.money < courseCost(state)) return 'For lite penger i kassa';
    return null;
  }
  function course(state, id) {
    if (courseProblem(state, id)) return false;
    var f = find(state, id), cost = courseCost(state);
    state.money -= cost;
    Engine.addCost(state, cost, 'annet');
    f.course = cfg().courseMonths;
    Engine.log(state, 'info', '🎓 Franchisetakeren i ' + f.town + ' får kurs og oppfølging i ' + cfg().courseMonths + ' måneder (' + Engine.formatMoney(cost) + ').');
    return true;
  }
  function inspectProblem(state, id) {
    var f = find(state, id);
    if (!f) return 'Finner ikke franchisen';
    if (!f.known) return 'Vent til du ser hvordan de driver (etter første måned)';
    if (f.inspect > 0) return 'Inspeksjonene er i gang';
    if (state.money < inspectCost(state)) return 'For lite penger i kassa';
    return null;
  }
  function inspect(state, id) {
    if (inspectProblem(state, id)) return false;
    var f = find(state, id), cost = inspectCost(state);
    state.money -= cost;
    Engine.addCost(state, cost, 'annet');
    f.inspect = cfg().inspectMonths;
    Engine.log(state, 'info', '🔍 Du sender inspektører til franchisen i ' + f.town + ' de neste ' + cfg().inspectMonths + ' månedene (' + Engine.formatMoney(cost) + ').');
    return true;
  }
  // Sjansen for dårlig omtale per måned (inspeksjon trekker fra).
  function badRisk(f) {
    var c = cfg(), risk = Math.max(0, (c.badBelow - f.quality) * c.badChance);
    return f.inspect > 0 ? risk * (1 - c.inspectCut) : risk;
  }

  // Kjøp deg ut av en avtale (for eksempel en franchisetaker som skader omdømmet).
  function buyoutCost(state) { return Math.round(fee(state) * cfg().buyoutShare / 1000) * 1000; }
  function terminate(state, id) {
    var fr = ensure(state), f = fr.list.find(function (x) { return x.id === id; });
    var cost = buyoutCost(state);
    if (!f || state.money < cost) return false;
    state.money -= cost;
    Engine.addCost(state, cost, 'annet');
    fr.list = fr.list.filter(function (x) { return x.id !== id; });
    Engine.log(state, 'info', 'Du sa opp franchiseavtalen i ' + f.town + ' og betalte ' + Engine.formatMoney(cost) + ' for å komme ut av den.');
    return true;
  }

  // Omsetningen til én franchise en vanlig dag (følger omdømmet, merkevaren og sesongen din).
  function dailyRevenue(state, f) {
    var b = Engine.industry(state);
    return b.baseDemand * b.referencePrice * cfg().demand * f.quality *
      Marketing.reputationMultiplier(state) * (1 + state.brand * Config.marketing.brandDemand) * Engine.seasonFactor(state);
  }

  // Hver dag: franchisene selger. Billig – én løkke over en kort liste.
  function tick(state) {
    var l = list(state), a = abroad(state);
    if (!l.length && !a.length) return;
    var weekend = Engine.isWeekend(state.day) ? Engine.industry(state).weekendBoost : 1;
    for (var i = 0; i < l.length; i++) l[i].month += dailyRevenue(state, l[i]) * weekend;
    for (var j = 0; j < a.length; j++) a[j].month += abroadDaily(state, a[j]) * weekend;   // fase 68
  }

  // Ved månedsslutt: royalty inn, merkevaren sprer seg, og dårlige franchisetakere kan lage trøbbel.
  // Returnerer royaltyen (legges til omsetningen av Engine.tick).
  function monthly(state) {
    var l = list(state), a = abroad(state);
    if (!l.length && !a.length) return 0;
    var c = cfg(), fr = state.franchise, royalty = 0;
    // Fase 68: landene i utlandet
    var rndA = Noise.day(state.day, 'franchiseAbroad');
    a.forEach(function (f) {
      royalty += f.month * ac().royalty;
      f.total += f.month;
      f.lastMonth = Math.round(f.month * ac().royalty);
      f.month = 0;
      var risk = (ac().badBelow - f.quality) * ac().badChance;
      if (risk > 0 && rndA() < risk) {
        Marketing.changeReputation(state, -ac().badReputation);
        f.trouble = (f.trouble || 0) + 1;
        Engine.log(state, 'bad', 'Franchisetakeren i ' + World.market(f.market).name + ' fikk dårlig omtale i avisene der. Det smitter over på deg: omdømme −' + ac().badReputation + '.');
      }
    });
    var rnd = Noise.day(state.day, 'franchiseHome');
    l.forEach(function (f) {
      royalty += f.month * c.royalty;
      f.total += f.month;
      f.lastMonth = Math.round(f.month);
      f.month = 0;
      state.brand = Math.min(100, state.brand + c.brand * f.quality);
      var risk = badRisk(f), roll = rnd();   // fase 77: inspeksjon gir lavere risiko (samme tall trekkes uansett)
      // Fase 77: kurset hever kvaliteten litt hver måned; inspeksjonen varer noen måneder.
      if (f.course > 0) {
        var before = f.quality;
        f.quality = Math.round(Math.min(c.courseMax, f.quality + c.courseStep) * 100) / 100;
        f.course -= 1;
        if (!f.course) Engine.log(state, 'good', '🎓 Kurset i ' + f.town + ' er ferdig. ' + (f.quality > before ? 'De driver bedre enn før.' : ''));
      }
      if (f.inspect > 0) f.inspect -= 1;
      if (!f.known) {
        f.known = true;
        var qt = f.quality >= 1.1 ? 'svært flinke' : f.quality >= 0.9 ? 'flinke' : f.quality >= c.badBelow ? 'middels' : 'svake';
        Engine.log(state, f.quality >= c.badBelow ? 'info' : 'warn', '🤝 Første måned i ' + f.town + ': franchisetakeren er ' + qt + '.' +
          (f.quality < c.badBelow ? ' Kurs eller inspeksjon kan hjelpe.' : ''));
      }
      if (risk > 0 && roll < risk) {
        Marketing.changeReputation(state, -c.badReputation);
        f.trouble = (f.trouble || 0) + 1;
        Engine.log(state, 'bad', 'Franchisen i ' + f.town + ' fikk dårlig omtale (skitne lokaler og sur betjening). Det smitter over på deg: omdømme −' + c.badReputation + '.');
      }
    });
    royalty = Math.round(royalty);
    fr.royalties += royalty;
    fr.lastRoyalty = royalty;
    return royalty;
  }

  // ---------- Fase 68: franchise i utlandet – retten til et helt land ----------
  function ac() { return cfg().abroad; }
  function abroad(state) { return state.franchise && state.franchise.abroad ? state.franchise.abroad : []; }
  function abroadFee(state, marketId) {
    var m = World.market(marketId);
    return Math.round(fee(state) * ac().fee * m.size * m.setupMult / 10000) * 10000;
  }
  function abroadRequirements(state) {
    var k = ac();
    return [
      { text: 'Minst ' + k.minFranchises + ' franchiser i Norge', ok: count(state) >= k.minFranchises, now: String(count(state)) },
      { text: 'Omdømme minst ' + k.minReputation, ok: state.reputation >= k.minReputation, now: String(Math.round(state.reputation)) },
      { text: 'Merkevare minst ' + k.minBrand, ok: state.brand >= k.minBrand, now: String(Math.round(state.brand)) }
    ];
  }
  function abroadMarkets(state) {
    var sold = {};
    abroad(state).forEach(function (f) { sold[f.market] = true; });
    return Config.markets.filter(function (m) { return m.id !== 'norge' && !sold[m.id]; }).map(function (m) { return m.id; });
  }
  function abroadProblem(state, marketId) {
    var miss = abroadRequirements(state).filter(function (r) { return !r.ok; });
    if (miss.length) return miss[0].text;
    if (marketId === 'norge') return 'Norge er hjemmemarkedet';
    if (abroad(state).some(function (f) { return f.market === marketId; })) return 'Landet er allerede solgt';
    return null;
  }
  // Omsetningen i landet en vanlig dag: som scale franchiser, ganger landets størrelse, hvor godt bransjen passer og valutaen.
  function abroadDaily(state, f) {
    var m = World.market(f.market);
    return dailyRevenue(state, f) * ac().scale * m.size * World.culture(m, state.industry) * World.fx(state, f.market);
  }
  function abroadPlan(state, marketId) {
    var f = { market: marketId, quality: ac().qualityMin + ac().qualitySpan / 2 };
    return { fee: abroadFee(state, marketId), monthly: Math.round(abroadDaily(state, f) * Config.monthLength * ac().royalty), problem: abroadProblem(state, marketId) };
  }
  function sellAbroad(state, marketId) {
    if (abroadProblem(state, marketId) || !World.market(marketId)) return null;
    var fr = ensure(state), m = World.market(marketId);
    var rnd = Noise.day(state.day, 'franchiseAbroadSale', fr.abroad.length);
    var f = { id: state.nextId++, market: marketId, quality: Math.round((ac().qualityMin + rnd() * ac().qualitySpan) * 100) / 100, day: state.day, month: 0, total: 0 };
    var amount = abroadFee(state, marketId);
    fr.abroad.push(f);
    Engine.addIncome(state, amount, 'franchise');
    Engine.log(state, 'good', '🌍 Du solgte retten til å drive ' + state.business.name + ' i ' + m.name + ' for ' + Engine.formatMoney(amount) + '. Du får ' +
      Math.round(ac().royalty * 100) + ' % av omsetningen der hver måned.');
    Timeline.add(state, '🌍', state.business.name + ' åpnet i ' + m.name + ' gjennom en franchisetaker.', { key: 'franchise-abroad-' + marketId });
    return f;
  }
  function abroadBuyout(state, f) { return Math.round(abroadFee(state, f.market) * ac().buyoutShare / 1000) * 1000; }
  function terminateAbroad(state, id) {
    var fr = ensure(state), f = fr.abroad.find(function (x) { return x.id === id; });
    if (!f) return false;
    var cost = abroadBuyout(state, f);
    if (state.money < cost) return false;
    state.money -= cost;
    Engine.addCost(state, cost, 'annet');
    fr.abroad = fr.abroad.filter(function (x) { return x.id !== id; });
    Engine.log(state, 'info', 'Du kjøpte tilbake retten i ' + World.market(f.market).name + ' for ' + Engine.formatMoney(cost) + '.');
    return true;
  }

  // Kundene du mister til franchisene (1 = ingen).
  function homeFactor(state) {
    var n = count(state);
    return n ? Math.max(0.75, 1 - cfg().homeLoss * n) : 1;
  }
  function adminHours(state) { return count(state) * cfg().admin; }

  // Forventet royalty i måneden ut fra en vanlig dag i dag.
  function expectedMonthly(state) {
    return Math.round(list(state).reduce(function (s, f) { return s + dailyRevenue(state, f); }, 0) * Config.monthLength * cfg().royalty);
  }

  return {
    ensure: ensure, list: list, count: count, limit: limit, fee: fee, requirements: requirements, problem: problem, unlocked: unlocked,
    sell: sell, buyoutCost: buyoutCost,
    applicants: applicants, applicantView: applicantView, courseCost: courseCost, inspectCost: inspectCost, courseProblem: courseProblem,
    course: course, inspectProblem: inspectProblem, inspect: inspect, badRisk: badRisk, find: find, terminate: terminate, dailyRevenue: dailyRevenue, tick: tick, monthly: monthly,
    homeFactor: homeFactor, adminHours: adminHours, expectedMonthly: expectedMonthly,
    abroad: abroad, abroadFee: abroadFee, abroadRequirements: abroadRequirements, abroadMarkets: abroadMarkets, abroadProblem: abroadProblem,
    abroadPlan: abroadPlan, sellAbroad: sellAbroad, abroadBuyout: abroadBuyout, terminateAbroad: terminateAbroad, abroadDaily: abroadDaily
  };
})();
// Fase 144: faktorene modulen melder inn (Engine.addFactor)
Engine.addFactor('demand', 'franchise', Franchise.homeFactor, { order: 110, label: 'Franchisene' });   // fase 32
