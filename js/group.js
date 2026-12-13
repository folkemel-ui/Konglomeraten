// Konsernet: datterselskaper i ulike land og bransjer, direktører og oppkjøp.
var Group = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.group; }

  var FIRST = ['Anna', 'Bjørn', 'Carla', 'David', 'Elif', 'Finn', 'Grace', 'Hiro', 'Ines', 'Jamal', 'Kenji', 'Lena', 'Marco',
    'Nadia', 'Oskar', 'Priya', 'Rafael', 'Sofia', 'Tomás', 'Vera', 'William', 'Yuki', 'Zara', 'Henrik', 'Maren'];
  var LAST = ['Andersson', 'Becker', 'Costa', 'Dahl', 'Evans', 'Fischer', 'García', 'Hansen', 'Ito', 'Jensen', 'Kim',
    'Lindqvist', 'Müller', 'Nakamura', 'Oliveira', 'Park', 'Rossi', 'Schmidt', 'Tanaka', 'Walker'];
  var COMPANY = {
    kaffebar: ['Kaffehjørnet', 'Bryggeriet', 'Morgenkoppen', 'Bønnen'],
    klesmerke: ['Søm & Snitt', 'Tråd', 'Nordvind Klær', 'Lappen'],
    app: ['Pixelfabrikken', 'Kodeverket', 'Appetitt', 'Skyløs'],
    matbil: ['Gatekjøkkenet', 'Hjulmat', 'Rullende Gryte', 'Smak på Hjul'],
    verksted: ['Skrutrekkeren', 'Motorhuset', 'Fiksern', 'Mekka'],
    bakeri: ['Brødboden', 'Surdeigen', 'Kringla', 'Steinovnen'],
    hotell: ['Fjordhotellet', 'Nattlys', 'Grand Nord', 'Havnehotellet'],
    rederi: ['Havørn Shipping', 'Bølgeline', 'Nordkapp Rederi', 'Ankerfeste'],
    energi: ['Fossekraft', 'Vindkast Energi', 'Solgløtt', 'Nordlys Kraft'],
    media: ['Morgenposten', 'Kanal Nord', 'Pressehuset', 'Ukebladet'],
    bank: ['Sparebanken Fjell', 'Kronebanken', 'Myntverket Bank', 'Grunnfjell Finans'],
    eiendom: ['Byggmester', 'Tomtefeltet', 'Kvartal Eiendom', 'Grunnmur'],
    dagligvare: ['Handlekurven', 'Matbua', 'Nærkjøp', 'Hverdagen']
  };

  function pick(arr, rand) { return arr[Math.floor(rand() * arr.length)]; }
  function sector(id) { return Config.sectors[id]; }
  function find(state, id) { return state.subsidiaries.find(function (s) { return s.id === id; }); }

  // ---------- Økonomi ----------

  function managementFactor(sub, state) {
    if (sub.management === 'manual') {
      return state && Personal.onVacation(state) ? cfg().unmanagedFactor : cfg().manualFactor;
    }
    if (sub.management === 'director' && sub.director) {
      return 0.75 + 0.07 * sub.director.skill + Config.personalities[sub.director.personality].factor + Projects.directorBonus(state);
    }
    return cfg().unmanagedFactor;
  }

  // Fase 31: tall som er like for alle selskapene, regnes ut én gang mens Group.tick går gjennom dem.
  // Ingenting i løkken endrer nivåer, prosjekter eller hendelser, så svaret blir det samme.
  var memo = null;
  function shared(state, key, fn) {
    if (!memo || memo.state !== state) return fn();
    if (!(key in memo.values)) memo.values[key] = fn();
    return memo.values[key];
  }

  // Fase 144: grunnlaget (ledelse, markedets størrelse, konkurranse og kultur) ganget med faktorene i registeret
  // (typen 'subRevenue'). Faktorene som er like for alle selskapene (same), mellomlagres med shared.
  function revenueFactor(state, sub) {
    var m = World.market(sub.market);
    var f = managementFactor(sub, state) * m.size * (1 - m.competition) * World.culture(m, sub.sector);
    return Engine.applyFactors(state, 'subRevenue', f, sub, memoFor(state));
  }
  function memoFor(state) { return memo && memo.state === state ? memo.values : null; }

  // Konsernets egne faktorer for omsetningen i datterselskapene.
  Engine.addFactor('subRevenue', 'fx', function (s, sub) { return World.fx(s, sub.market); }, { order: 10, label: 'Valutakurs' });
  Engine.addFactor('subRevenue', 'reputation', function (s, sub) { return 0.6 + 0.8 * sub.reputation / 100; }, { order: 20, label: 'Omdømme' });
  Engine.addFactor('subRevenue', 'crisis', function (s, sub) {
    var demand = shared(s, 'demand', function () { return Events.demandMult(s); });
    return sector(sub.sector).trait === 'staple' ? soften(demand) : demand;
  }, { order: 30, label: 'Kriser' });
  Engine.addFactor('subRevenue', 'boost', function (s, sub) { return sub.boostDays > 0 ? 1.25 : 1; }, { order: 40, label: 'Kampanje' });
  Engine.addFactor('subRevenue', 'market-unrest', function (s, sub) {
    var mm = s.marketModifiers[sub.market];
    return !mm ? 1 : sector(sub.sector).trait === 'staple' ? soften(mm.mult) : mm.mult;
  }, { order: 50, label: 'Uro i landet' });
  Engine.addFactor('subRevenue', 'cyclic', function (s, sub) {   // fase 24: rederiet følger konjunkturene
    if (sector(sub.sector).trait !== 'cyclic') return 1;
    return cfg().cyclic[shared(s, 'phase', function () { return Investments.marketPhase(s).id; })] || 1;
  }, { order: 60, label: 'Konjunktur' });
  Engine.addFactor('subRevenue', 'chain', function (s, sub) { return chainFactor(s, sub.sector, 'revenue'); }, { order: 70, label: 'Verdikjeden' });
  Engine.addFactor('subRevenue', 'region', function (s, sub) { return regionFactor(s, sub); }, { order: 140, label: 'Regionkontor' });
  Engine.addFactor('subRevenue', 'flagship', function (s, sub) { return flagshipFactor(sub); }, { order: 180, label: 'Flaggskip' });

  // Fase 24: dagligvare merker bare en del av kriser og uro.
  function soften(mult) { return mult < 1 ? 1 - (1 - mult) * cfg().stapleCrisis : mult; }

  // Andel av omsetningen som går til varer (fase 24: verdikjeden gir lavere varekostnad).
  // Fase 144: faktorene ligger i registeret (typen 'subVarCost'); frakten til Mars legges til (fase 107).
  function varCostRate(state, sub) {
    return Engine.applyFactors(state, 'subVarCost', sector(sub.sector).varCost, sub, memoFor(state)) + Mars.freightRate(state, sub);
  }
  Engine.addFactor('subVarCost', 'chain', function (s, sub) { return chainFactor(s, sub.sector, 'cost'); }, { order: 20, label: 'Verdikjeden' });
  Engine.addFactor('homeCost', 'chain', function (s) { return homeCostFactor(s); }, { order: 30, label: 'Verdikjeden' });

  function fixedPerDay(state, sub) {
    var m = World.market(sub.market);
    var f = sector(sub.sector).fixed * Math.pow(sub.level, 0.9) * m.costLevel * World.fx(state, sub.market) / Config.monthLength *
      chainFactor(state, sub.sector, 'fixed') * Mars.fixedFactor(state, sub);   // fase 107: romteknologien gjør Mars billigere
    if (sub.management === 'director' && sub.director) f += sub.director.salary / Config.monthLength;
    return f;
  }

  function expected(state, sub) {
    var s = sector(sub.sector);
    var revenue = s.revenue * sub.level * revenueFactor(state, sub);
    var cost = revenue * varCostRate(state, sub) + fixedPerDay(state, sub);
    return { revenue: revenue, cost: cost, profit: revenue - cost };
  }

  function expectedMonthlyProfit(state, sub) {
    return expected(state, sub).profit * Config.monthLength;
  }

  function assetValue(sub) {
    var m = World.market(sub.market);
    return sector(sub.sector).setup * m.setupMult * sub.level * 0.6 * (1 + (sub.appreciation || 0))   // fase 24: eiendom stiger i verdi
      + (sub.flagshipSpent || 0) * cfg().flagship.value;   // fase 108: en del av det flaggskipet kostet
  }

  // ---------- Fase 24: verdikjeden ----------
  // Summen av nivåene per sektor, regnet ut én gang per dag og konsern.
  var sumCache = { state: null, key: '' , sums: {} };
  function levelSums(state) {
    var key = state.day + ':' + state.subsidiaries.length + ':' + state.subsidiaries.reduce(function (s, x) { return s + x.level; }, 0);
    if (sumCache.state === state && sumCache.key === key) return sumCache.sums;
    var sums = {};
    state.subsidiaries.forEach(function (x) { sums[x.sector] = (sums[x.sector] || 0) + x.level; });
    sumCache = { state: state, key: key, sums: sums };
    return sums;
  }

  function chainTargets(c) { return c.to === '*' ? Object.keys(Config.sectors) : c.to; }

  // 0–1: hvor sterk en lenke er (full ved chainFull nivåer i leverandørsektoren).
  function chainStrength(state, c) {
    return Math.min(1, (levelSums(state)[c.from] || 0) / cfg().chainFull);
  }

  // Faktor for en sektor (eller hjemmebransjen) og en type effekt. Ingen sektor leverer til seg selv.
  function chainFactor(state, sectorId, kind) {
    return shared(state, 'chain:' + sectorId + ':' + kind, function () { return chainFactorNow(state, sectorId, kind); });
  }
  function chainFactorNow(state, sectorId, kind) {
    var f = 1;
    cfg().chains.forEach(function (c) {
      if (c.kind !== kind || c.from === sectorId) return;
      if (c.to !== '*' && c.to.indexOf(sectorId) < 0) return;
      var st = chainStrength(state, c);
      if (!st) return;
      if (kind === 'revenue') f *= 1 + c.bonus * st;
      else f *= 1 - c.cut * st;
    });
    return f;
  }

  // Hjemmebedriften: billigere råvarer fra egne datterselskaper.
  function homeCostFactor(state) { return chainFactor(state, state.industry, 'cost'); }
  // Egen bank: lavere rente på nye lån.
  function loanRateFactor(state) { return chainFactor(state, '', 'loan'); }

  // Alle lenkene til visningen, med styrke og hvem som har nytte av dem.
  function chains(state) {
    var sums = levelSums(state);
    return cfg().chains.map(function (c) {
      var targets = chainTargets(c);
      var users = state.subsidiaries.filter(function (x) { return x.sector !== c.from && targets.indexOf(x.sector) >= 0; }).length;
      var home = c.kind === 'cost' && targets.indexOf(state.industry) >= 0;
      return { chain: c, strength: chainStrength(state, c), levels: sums[c.from] || 0, users: users, home: home,
        all: c.to === '*', targets: targets };
    });
  }

  // Mediehuset: omdømme hver måned for hjemmebedriften og datterselskapene.
  function mediaBoost(state) {
    var c = cfg().chains.find(function (x) { return x.kind === 'reputation'; });
    var st = c ? chainStrength(state, c) : 0;
    if (!st) return 0;
    var amount = Math.max(1, Math.round(c.amount * st));
    if (state.reputation < 90) Marketing.changeReputation(state, amount);
    state.subsidiaries.forEach(function (x) { if (x.sector !== 'media') x.reputation = Math.min(100, x.reputation + amount); });
    return amount;
  }

  // ---------- Fase 24: byer ----------
  // Datterselskapene fordeles på landets byer (hovedstaden først), så kartet får liv.
  function nextCity(state, marketId) {
    var list = World.cities(marketId);
    var n = state.subsidiaries.filter(function (x) { return x.market === marketId; }).length;
    return list[n % list.length].name;
  }

  function ensureCities(state) {
    var count = {};
    state.subsidiaries.forEach(function (x) {
      if (x.city) return;
      var list = World.cities(x.market);
      var cityName = list.map(function (c) { return c.name; }).find(function (n) { return x.name.indexOf(n) >= 0; });
      count[x.market] = (count[x.market] || 0);
      x.city = cityName || list[count[x.market] % list.length].name;
      count[x.market]++;
    });
  }

  function saleValue(state, sub) {
    return Math.round((assetValue(sub) + Math.max(0, expectedMonthlyProfit(state, sub)) * 10) * cfg().saleFactor / 1000) * 1000;
  }

  function totalAssetValue(state) {
    return state.subsidiaries.reduce(function (s, sub) { return s + assetValue(sub) * (1 - listedShare(sub)); }, 0);
  }

  // ---------- Fase 36: spin-off og fusjon ----------

  // Andelen av et datterselskap som er solgt på børsen (0 når det ikke er notert).
  function listedShare(sub) { return sub.listed ? sub.listed.share : 0; }
  // Markedsverdien av hele selskapet på børsen (litt over salgsverdien).
  function marketValue(state, sub) { return Math.round(saleValue(state, sub) / cfg().saleFactor * cfg().spinOff.premium / 1000) * 1000; }
  function spinOffPlan(state, sub) {
    var k = cfg().spinOff, mv = marketValue(state, sub), gross = Math.round(mv * k.share / 1000) * 1000;
    return { value: mv, share: k.share, gross: gross, fee: Math.round(gross * k.fee / 1000) * 1000, net: Math.round(gross * (1 - k.fee) / 1000) * 1000 };
  }
  function spinOffProblem(state, sub) {
    if (!sub) return 'Ukjent selskap';
    if (sub.listed) return 'Allerede notert på børsen';
    if (sub.level < cfg().spinOff.minLevel) return 'Krever nivå ' + cfg().spinOff.minLevel;
    if (!(sub.lastMonthProfit > 0)) return 'Må gå med overskudd';
    return null;
  }
  function spinOff(state, id) {
    var sub = find(state, id);
    if (spinOffProblem(state, sub)) return false;
    var p = spinOffPlan(state, sub);
    state.money += p.net;
    Records.sale(state, p.net, sub.name + ' (børsnotering)');   // fase 36
    sub.listed = { share: p.share, day: state.day, value: p.value, history: [p.value] };
    Engine.log(state, 'good', '📈 ' + sub.name + ' er notert på børsen. Du solgte ' + Math.round(p.share * 100) + ' % for ' + fmt(p.net) + ' (etter ' + fmt(p.fee) + ' i gebyrer).');
    Timeline.add(state, '📈', sub.name + ' ble børsnotert (spin-off).', { key: 'spinoff-' + sub.id });
    return true;
  }
  function buyBackPrice(state, sub) { return sub && sub.listed ? Math.round(marketValue(state, sub) * sub.listed.share * cfg().spinOff.buyBack / 1000) * 1000 : null; }
  function buyBack(state, id) {
    var sub = find(state, id), price = buyBackPrice(state, sub);
    if (!price || state.money < price) return false;
    state.money -= price;
    sub.listed = null;
    Engine.log(state, 'info', 'Du kjøpte tilbake aksjene i ' + sub.name + ' for ' + fmt(price) + '. Selskapet er helt ditt igjen.');
    return true;
  }
  // To selskaper i samme land og sektor kan slås sammen: nivåene legges sammen, og de faste kostnadene blir lavere.
  function mergePartners(state, sub) {
    if (!sub || sub.listed) return [];
    return state.subsidiaries.filter(function (x) {
      return x !== sub && !x.listed && x.market === sub.market && x.sector === sub.sector && x.level + sub.level <= cfg().maxLevel;
    });
  }
  function mergePlan(state, a, b) {
    var fee = Math.round((saleValue(state, a) + saleValue(state, b)) / cfg().saleFactor * cfg().merger.fee / 1000) * 1000;
    var level = a.level + b.level;
    var before = (expectedMonthlyProfit(state, a) + expectedMonthlyProfit(state, b));
    var savings = Math.round((fixedPerDay(state, a) + fixedPerDay(state, b) - fixedPerDay(state, { sector: a.sector, market: a.market, level: level,
      management: 'none' }) - (a.director && b.director ? Math.min(a.director.salary, b.director.salary) / Config.monthLength : 0)) * Config.monthLength);
    return { level: level, fee: fee, savings: savings, before: Math.round(before) };
  }
  function merge(state, idA, idB) {
    var a = find(state, idA), b = find(state, idB);
    if (!a || !b || mergePartners(state, a).indexOf(b) < 0) return false;
    var p = mergePlan(state, a, b);
    if (state.money < p.fee) return false;
    state.money -= p.fee;
    Engine.addCost(state, p.fee, 'konsern');
    // Den beste direktøren blir sjef; den andre går.
    var keep = a, gone = b;
    var skill = function (s) { return s.director ? s.director.skill : s.management === 'manual' ? 2.5 : 0; };
    if (skill(b) > skill(a)) { keep = b; gone = a; }
    keep.level = p.level;
    keep.reputation = (a.reputation * a.level + b.reputation * b.level) / p.level;
    keep.monthProfit += gone.monthProfit;
    keep.profitHistory = (keep.profitHistory || []).map(function (v, i) { return v + ((gone.profitHistory || [])[i] || 0); });
    keep.merged = (keep.merged || 0) + 1;
    state.subsidiaries = state.subsidiaries.filter(function (s) { return s !== gone; });
    Engine.log(state, 'good', '🤝 ' + gone.name + ' er slått sammen med ' + keep.name + ' (nivå ' + keep.level + '). Lavere faste kostnader: ca. ' + fmt(p.savings) + '/mnd.');
    return true;
  }

  function employees(sub) {
    return Math.round(sector(sub.sector).employees * Math.pow(sub.level, cfg().levelEmployeeExp));
  }

  function employeeCount(state) {
    return 1 + state.employees.length + state.subsidiaries.reduce(function (s, sub) { return s + employees(sub); }, 0);
  }

  // Timer per dag for å lede et datterselskap selv (fase 22: privatfly gir mindre reisetid).
  function manualHours(state) { return cfg().manualHours * (1 - (state ? Personal.perk(state, 'travel') : 0)); }

  function hoursText(state) { return String(Math.round(manualHours(state) * 10) / 10).replace('.', ','); }

  // Fase 22: yachten gir nettverk, og oppkjøp blir billigere.
  function acquisitionFactor(state) { return 1 - Personal.perk(state, 'acquisitions'); }
  function forSalePrice(state, c) { return Math.round(c.price * acquisitionFactor(state) / 1000) * 1000; }

  function manualCount(state) {
    return state.subsidiaries.filter(function (s) { return s.management === 'manual'; }).length;
  }

  function setupCost(sectorId, marketId) {
    return Math.round(sector(sectorId).setup * World.market(marketId).setupMult / 1000) * 1000;
  }

  // ---------- Fase 108: flaggskip ----------
  function flagship(sub) { return sub.flagship || 0; }
  function canFlagship(sub) { return sub.level >= cfg().maxLevel && flagship(sub) < cfg().flagship.steps; }
  function topped(sub) { return sub.level >= cfg().maxLevel && flagship(sub) >= cfg().flagship.steps; }
  function flagshipCost(sub) {
    var base = sector(sub.sector).setup * World.market(sub.market).setupMult * Math.pow(cfg().maxLevel, cfg().upgradeCostExp) * cfg().upgradeCostFactor;
    return Math.round(base * cfg().flagship.cost[Math.min(flagship(sub), cfg().flagship.steps - 1)] / 1e6) * 1e6;
  }
  function flagshipFactor(sub) { return 1 + cfg().flagship.bonus * flagship(sub); }
  function flagshipUp(state, sub) {
    var cost = flagshipCost(sub);
    if (!canFlagship(sub) || state.money < cost) return false;
    var first = !state.subsidiaries.some(function (x) { return flagship(x) > 0; });
    state.money -= cost;
    Engine.addInvest(state, cost);   // fase 70: stor engangsutgift
    sub.flagship = flagship(sub) + 1;
    sub.flagshipSpent = (sub.flagshipSpent || 0) + cost;
    sub.upgradedDay = state.day;
    var steps = cfg().flagship.steps;
    Engine.log(state, 'good', '⭐ ' + sub.name + ' er flaggskip, trinn ' + sub.flagship + ' av ' + steps + ' (' + fmt(cost) + ').');
    if (first) Timeline.add(state, '⭐', sub.name + ' ble konsernets første flaggskip.', { key: 'flagship-first' });
    if (sub.flagship === steps && !state.subsidiaries.some(function (x) { return x !== sub && flagship(x) >= steps; }))
      Timeline.add(state, '⭐', sub.name + ' er det første flaggskipet på øverste trinn.', { key: 'flagship-top' });
    return true;
  }

  function upgradeCost(sub) {
    if (sub.level >= cfg().maxLevel) return flagshipCost(sub);   // fase 108: neste flaggskiptrinn
    return Math.round(sector(sub.sector).setup * World.market(sub.market).setupMult *
      Math.pow(sub.level, cfg().upgradeCostExp) * cfg().upgradeCostFactor / 1000) * 1000;
  }

  // ---------- Handlinger ----------

  function addSubsidiary(state, opts) {
    var sub = {
      id: state.nextId++, name: opts.name, sector: opts.sector, market: opts.market, level: opts.level || 1,
      city: opts.city || nextCity(state, opts.market),
      management: 'none', director: opts.director || null, reputation: opts.reputation || 50,
      monthProfit: 0, lastMonthProfit: 0, boostDays: 0, skimmed: 0, foundedDay: state.day, acquired: !!opts.acquired
    };
    if (sub.director) sub.management = 'director';
    else if (Engine.freeHours(state) >= manualHours(state)) sub.management = 'manual';
    state.subsidiaries.push(sub);
    // Fase 114: du blir ikke leder i det stille – det står i loggen (og i et varsel fra visningen).
    if (sub.management === 'manual' && !opts.quiet) Engine.log(state, 'info', selfLedText(state, sub));
    return sub;
  }
  function selfLedText(state, sub) {
    return 'Du leder ' + sub.name + ' selv: ' + hoursText(state) + ' t om dagen. En direktør gir deg timene tilbake.';
  }

  function establish(state, sectorId, marketId) {
    var cost = setupCost(sectorId, marketId);
    if (state.money < cost) return false;
    state.money -= cost;
    var city = nextCity(state, marketId);
    var sub = addSubsidiary(state, { name: subName(state, sectorId, city), sector: sectorId, market: marketId, city: city, quiet: true });
    state.stats.established += 1;
    Engine.log(state, 'good', 'Startet ' + sub.name + ' (' + fmt(cost) + ').' +
      (sub.management === 'manual' ? ' Du leder det selv: ' + hoursText(state) + ' t om dagen.' : ' Trenger en leder.'));
    return true;
  }

  // Fase 45: hva en utvidelse gir igjen – mer resultat i måneden (din andel) og hvor mange måneder den tar å betale tilbake.
  function upgradeGain(state, sub) {
    var cost = upgradeCost(sub);
    if (topped(sub)) return { cost: cost, gain: 0, months: null, max: true };
    var next = sub.level >= cfg().maxLevel ? Object.assign({}, sub, { flagship: flagship(sub) + 1 }) : Object.assign({}, sub, { level: sub.level + 1 });   // fase 108
    var gain = (expectedMonthlyProfit(state, next) - expectedMonthlyProfit(state, sub)) * (1 - listedShare(sub));
    return { cost: cost, gain: gain, months: gain > 0 ? cost / gain : null, max: false };
  }

  // Fase 45: et selskap til salgs – resultatet uten leder og med direktør.
  // Fase 63: direktøren som følger med; ellers den kandidaten (eller en vanlig direktør med tre stjerner) som gir best
  // resultat for akkurat dette selskapet. worth = false når selskapet tjener mer uten direktør (lønna er for høy).
  // withoutOwn: resultatet hvis du kjøper uten direktøren som følger med (= none).
  function typicalDirector() {
    return { skill: 3, personality: Object.keys(Config.personalities)[0], salary: cfg().directorBaseSalary + cfg().directorSalaryPerSkill * 3, typical: true };
  }
  function bestDirectorFor(state, sub) {
    var base = Object.assign({}, sub, { management: 'director', boostDays: sub.boostDays || 0 });
    var best = null, bestV = -Infinity;
    state.directorCandidates.concat([typicalDirector()]).forEach(function (d) {
      var v = expectedMonthlyProfit(state, Object.assign({}, base, { director: d }));
      if (v > bestV + 0.5) { best = d; bestV = v; }
    });
    return { director: best, profit: bestV };
  }
  function forSaleProfit(state, c) {
    var base = { sector: c.sector, market: c.market, level: c.level, reputation: c.reputation, boostDays: 0 };
    var none = expectedMonthlyProfit(state, Object.assign({}, base, { management: 'none', director: null }));
    var dir, withDir;
    if (c.director) { dir = c.director; withDir = expectedMonthlyProfit(state, Object.assign({}, base, { management: 'director', director: dir })); }
    else { var b = bestDirectorFor(state, base); dir = b.director; withDir = b.profit; }
    return { none: none, director: withDir, own: !!c.director, typical: !!dir.typical, name: dir.name || null, skill: dir.skill,
      salary: dir.salary, worth: withDir > none, withoutOwn: c.director ? none : null };
  }

  // Fase 63: hvorfor et kjøp ikke går (null = det går), og om det er stort nok til å spørre først.
  function buyProblem(state, price) {
    if (price === null || price === undefined) return 'Kan ikke kjøpes';
    return state.money < price ? 'Mangler ' + fmt(price - state.money) : null;
  }
  function bigBuy(state, price) { return price > cfg().bigBuyShare * Math.max(0, state.money); }

  // ---------- Fase 45: konsernnavnet ----------
  // Nye selskaper heter «<konsernnavn> <bransje> <by>», eller bare «<bransje> <by>» uten navn.
  function subName(state, sectorId, city, prefix) {
    var p = prefix === undefined ? state.groupName : prefix;
    return (p ? p + ' ' : '') + sector(sectorId).label + ' ' + city;
  }
  function cleanGroupName(name) { return String(name || '').replace(/\s+/g, ' ').trim().slice(0, 30); }
  // Bytter navn på konsernet og på selskapene du har startet selv (de som fortsatt har det gamle navnet).
  function setGroupName(state, name) {
    var old = state.groupName || '', next = cleanGroupName(name);
    if (next === old) return 0;
    var n = 0;
    state.subsidiaries.forEach(function (x) {
      if (x.acquired || !x.city) return;
      if (x.name === subName(state, x.sector, x.city, old)) { x.name = subName(state, x.sector, x.city, next); n++; }
    });
    state.groupName = next || null;
    Engine.log(state, 'info', next ? 'Konsernet heter nå ' + next + '.' : 'Konsernet har ikke lenger et eget navn.');
    return n;
  }
  // Gamle lagringer: selskapene het «<hjemmebedriften> <bransje> <by>» (som «Kaffebaren Bank London»). Uten konsernnavn blir det «Bank London».
  function ensureNames(state) {
    if (state.groupName !== undefined) return;
    state.groupName = null;
    var prefix = state.business && state.business.name;
    if (!prefix) return;
    state.subsidiaries.forEach(function (x) {
      if (!x.acquired && x.city && x.name === subName(state, x.sector, x.city, prefix)) x.name = subName(state, x.sector, x.city, null);
    });
  }

  function upgrade(state, id) {
    var sub = find(state, id);
    if (!sub) return false;
    if (sub.level >= cfg().maxLevel) return flagshipUp(state, sub);   // fase 108: over nivå 20 er det flaggskiptrinn
    var cost = upgradeCost(sub);
    if (state.money < cost) return false;
    if (sub.market === 'mars') return Mars.orderUpgrade(state, sub, cost);   // fase 107: nivået kommer med raketten
    state.money -= cost;
    sub.level += 1;
    sub.upgradedDay = state.day;   // fase 66: forklarer sprik mellom forrige måned og forventet
    Engine.log(state, 'good', sub.name + ': nivå ' + sub.level + ' (' + fmt(cost) + ').');
    return true;
  }

  function sell(state, id) {
    var sub = find(state, id);
    if (!sub) return false;
    var value = Math.round(saleValue(state, sub) * (1 - listedShare(sub)) / 1000) * 1000;   // fase 36: bare din andel
    state.money += value;
    state.subsidiaries = state.subsidiaries.filter(function (s) { return s.id !== id; });
    Records.sale(state, value, sub.name);   // fase 36
    Engine.log(state, 'info', 'Du solgte ' + sub.name + ' for ' + fmt(value) + '.');
    return true;
  }

  function setManagement(state, id, mode) {
    var sub = find(state, id);
    if (!sub) return false;
    if (mode === 'manual' && sub.management !== 'manual' && Engine.freeHours(state) < manualHours(state)) {
      Engine.log(state, 'warn', 'Du trenger ' + hoursText(state) + ' ledige timer for å lede ' + sub.name + ' selv. Frigjør tid først.');
      return false;
    }
    if (mode === 'director' && !sub.director) return false;
    if (mode !== 'director' && sub.director) {
      Engine.log(state, 'info', sub.director.name + ' er ikke lenger direktør i ' + sub.name + '.');
      sub.director = null;
    }
    if (sub.management !== mode) sub.managedDay = state.day;   // fase 66
    sub.management = mode;
    return true;
  }

  function makeDirector(state, rand) {
    var keys = Object.keys(Config.personalities);
    var skill = Math.max(1, Math.min(5, Math.round(1 + rand() * 2 + rand() * 2)));
    return {
      id: state.nextId++, name: pick(FIRST, rand) + ' ' + pick(LAST, rand), skill: skill,
      personality: pick(keys, rand),
      salary: Math.round((cfg().directorBaseSalary + cfg().directorSalaryPerSkill * skill) * (0.9 + rand() * 0.25) / 1000) * 1000
    };
  }

  function hireDirector(state, candidateId, subId) {
    var c = state.directorCandidates.find(function (d) { return d.id === candidateId; });
    var sub = find(state, subId);
    if (!c || !sub) return false;
    state.directorCandidates = state.directorCandidates.filter(function (d) { return d.id !== candidateId; });
    sub.director = c;
    sub.management = 'director';
    sub.managedDay = state.day;   // fase 66
    Engine.log(state, 'good', c.name + ' (' + Config.personalities[c.personality].label.toLowerCase() + ') er ny direktør i ' + sub.name + '.');
    return true;
  }

  // ---------- Fase 66: forklarte tall og en side per selskap ----------

  // Første og siste dag i forrige måned.
  function lastMonthSpan(state) {
    var end = Math.floor((state.day - 1) / Config.monthLength) * Config.monthLength;
    return { start: end - Config.monthLength + 1, end: end };
  }
  // Måneder på rad med underskudd (fra profitHistory, nyeste sist).
  function losingStreak(sub) {
    var h = sub.profitHistory || [], n = 0;
    for (var i = h.length - 1; i >= 0 && h[i] < 0; i--) n++;
    return n;
  }

  // Korte merkelapper for problemer på raden. level: bad | warn.
  function subTags(state, sub) {
    var tags = [], m = World.market(sub.market), streak = losingStreak(sub);
    if (sub.management === 'none') tags.push({ id: 'leader', text: 'ingen leder', level: 'bad' });
    if (streak >= 2) tags.push({ id: 'losing', text: 'taper ' + streak + ' mnd på rad', level: 'bad' });
    else if (sub.lastMonthProfit < 0) tags.push({ id: 'losing', text: 'underskudd forrige mnd', level: 'warn' });
    if (sub.market !== 'norge' && World.fx(state, sub.market) < 0.9) tags.push({ id: 'fx', text: 'svak valuta', level: 'warn' });
    var mm = state.marketModifiers[sub.market];
    if (mm && mm.mult < 1) tags.push({ id: 'market', text: mm.storm ? 'støvstorm' : 'uro i ' + m.name, level: 'warn' });   // fase 107: støvstorm på Mars
    if (sub.marsDown > 0) tags.push({ id: 'mars-down', text: 'stengt ' + sub.marsDown + ' d', level: 'bad' });
    if (sub.market === 'mars' && Mars.upgradeProblem(state, sub)) tags.push({ id: 'mars-upgrade', text: 'utvidelse på vei', level: 'good' });
    if (sub.reputation < 42) tags.push({ id: 'rep', text: 'svakt omdømme', level: 'warn' });
    if (sub.management === 'director' && sub.director && sub.director.personality === 'gradig') tags.push({ id: 'greedy', text: 'grådig direktør', level: 'warn' });
    return tags;
  }

  // Forventet resultat i måneden for din del (det forrige måned også er målt i).
  function expectedOwn(state, sub) {
    var e = expectedMonthlyProfit(state, sub), own = e * (1 - listedShare(sub));
    if (sub.management === 'director' && sub.director && sub.director.personality === 'gradig' && own > 0) own *= 0.92;
    return own;
  }

  // Når forrige måned og forventet resultat spriker: grunnen. null når de er omtrent like.
  function profitGap(state, sub) {
    var exp = expectedOwn(state, sub), last = sub.lastMonthProfit, span = lastMonthSpan(state);
    if (span.end < 1 || Math.abs(last - exp) <= Math.max(Math.abs(exp) * 0.2, 10000)) return null;
    var up = exp > last, mm = state.marketModifiers[sub.market], text;
    if (sub.foundedDay !== undefined && sub.foundedDay > span.start) {
      text = sub.foundedDay > span.end ? 'nytt selskap, ikke med forrige måned'
        : 'nytt selskap, var bare med ' + (span.end - sub.foundedDay + 1) + ' dager forrige måned';
    } else if (sub.upgradedDay && sub.upgradedDay >= span.start) text = 'utvidet til nivå ' + sub.level + (sub.upgradedDay > span.end ? ' etter' : ' i løpet av') + ' forrige måned';
    else if (sub.managedDay && sub.managedDay >= span.start) text = sub.management === 'none' ? 'har mistet lederen siden forrige måned' : 'ny ledelse siden forrige måned';
    else if (sub.boostDays > 0 && up) text = 'kampanje nå (+25 % omsetning)';
    else if (mm) text = (mm.mult < 1 ? 'uro i markedet nå' : 'oppsving i markedet nå') + (mm.label ? ': ' + mm.label.toLowerCase() : '');
    else text = up ? 'forholdene er bedre nå enn forrige måned' : 'forholdene er dårligere nå enn forrige måned';
    return { text: text, up: up, expected: exp, last: last };
  }

  // Hvorfor resultatet går opp og ned: faktorene som drar omsetningen fra et vanlig nivå (1 = som normalt).
  function subFactors(state, sub) {
    var m = World.market(sub.market), trait = sector(sub.sector).trait, out = [];
    var add = function (label, f) { if (Math.abs(f - 1) >= 0.01) out.push({ label: label, f: f }); };
    add('Ledelse', managementFactor(sub, state) / cfg().manualFactor);
    add('Bransjen passer landet', World.culture(m, sub.sector));
    if (sub.market !== 'norge') add('Valuta', World.fx(state, sub.market));
    add('Omdømme', 0.6 + 0.8 * sub.reputation / 100);
    var demand = Events.demandMult(state);
    add('Etterspørsel nå', trait === 'staple' ? soften(demand) : demand);
    if (sub.boostDays > 0) add('Kampanje', 1.25);
    var mm = state.marketModifiers[sub.market];
    if (mm) add(mm.label || 'Markedet', trait === 'staple' ? soften(mm.mult) : mm.mult);
    if (trait === 'cyclic') add('Konjunkturene', cfg().cyclic[Investments.marketPhase(state).id] || 1);
    add('Verdikjeden', chainFactor(state, sub.sector, 'revenue'));
    add('Megaprosjekter', Projects.subRevenueFactor(state) * Projects.foreignFactor(state, sub));
    add('Felles forskning', GroupRD.subFactor(state, sub));
    add('Fotballklubben', Football.subFactor(state, sub));
    add('Patenter', Patents.subFactor(state, sub));
    add('Romfarten', Frontier.subFactor(state, sub));
    if (state.newCity) add(state.newCity.name, NewCity.subFactor(state, sub));   // fase 105
    if (flagship(sub)) add('Flaggskip (trinn ' + flagship(sub) + ')', flagshipFactor(sub));   // fase 108
    if (sub.market === 'mars') add(sub.marsDown > 0 ? 'Stengt etter trykkfall' : 'Kolonistene betaler mye', Mars.subFactor(state, sub));   // fase 107
    return out.sort(function (a, b) { return Math.abs(b.f - 1) - Math.abs(a.f - 1); });
  }

  // Alt til siden for ett selskap.
  function subPage(state, sub) {
    var name = sub.name, events = state.log.filter(function (e) { return e.text.indexOf(name) >= 0; }).slice(0, 8);
    return {
      sub: sub, expected: expectedOwn(state, sub), last: sub.lastMonthProfit, history: (sub.profitHistory || []).slice(),
      value: saleValue(state, sub), assets: Math.round(assetValue(sub)), streak: losingStreak(sub),
      director: sub.management === 'director' && sub.director ? sub.director : null,
      tags: subTags(state, sub), gap: profitGap(state, sub), factors: subFactors(state, sub), events: events,
      age: Math.max(0, state.day - (sub.foundedDay || 1)), skimmed: Math.round(sub.skimmed || 0)
    };
  }

  // «Deg selv»: timer per selskap, ledige timer og hvor mange du leder.
  function manualInfo(state) {
    var hours = manualHours(state), free = Engine.freeHours(state);
    return { hours: hours, free: free, count: manualCount(state), can: free >= hours };
  }

  // Hvor mye et selskap trenger deg: 0 = uten leder, 1 = underskudd, 2 = i orden.
  function problemRank(sub) {
    if (sub.management === 'none') return 0;
    if (sub.lastMonthProfit < 0) return 1;
    return 2;
  }

  // Selskapene med problemer først (de verste underskuddene øverst), deretter de beste.
  function problemOrder(subs) {
    return subs.slice().sort(function (a, b) {
      var ra = problemRank(a), rb = problemRank(b);
      if (ra !== rb) return ra - rb;
      return ra === 2 ? b.lastMonthProfit - a.lastMonthProfit : a.lastMonthProfit - b.lastMonthProfit;
    });
  }

  // Beste direktørkandidat akkurat nå: høyest ferdighet, så lavest lønn.
  // Fase 29: handlinger for mange selskaper på én gang. kind = 'directors' | 'expand'.
  // Gir { kind, items: [{ sub, candidate?, cost }], cost, salary, left } – planen vises før du bekrefter.
  function bulkPlan(state, kind) {
    var items = [], cost = 0, salary = 0, left = 0;
    if (kind === 'directors') {
      var pool = state.directorCandidates.slice().sort(function (a, b) { return (b.skill - a.skill) || (a.salary - b.salary); });
      problemOrder(state.subsidiaries.filter(function (s) { return s.management === 'none'; })).forEach(function (sub) {
        var c = pool.shift();
        if (!c) { left++; return; }
        items.push({ sub: sub, candidate: c, cost: 0 });
        salary += c.salary || 0;
      });
    } else if (kind === 'expand') {
      var money = state.money;
      state.subsidiaries.filter(function (s) { return s.lastMonthProfit > 0 && s.level < cfg().maxLevel; })
        .sort(function (a, b) { return b.lastMonthProfit - a.lastMonthProfit; })
        .forEach(function (sub) {
          var c = upgradeCost(sub);
          if (c > money) { left++; return; }
          money -= c;
          cost += c;
          items.push({ sub: sub, cost: c });
        });
    }
    return { kind: kind, items: items, cost: cost, salary: salary, left: left };
  }

  function bulk(state, kind) {
    var plan = bulkPlan(state, kind), n = 0;
    plan.items.forEach(function (it) {
      if (kind === 'directors' ? hireDirector(state, it.candidate.id, it.sub.id) : upgrade(state, it.sub.id)) n++;
    });
    return n;
  }

  function bestDirector(state) {
    return state.directorCandidates.slice().sort(function (a, b) { return (b.skill - a.skill) || (a.salary - b.salary); })[0] || null;
  }

  function makeForSale(state, rand) {
    var sectors = Object.keys(Config.sectors);
    var markets = Config.markets.map(function (m) { return m.id; });
    var sectorId = pick(sectors, rand);
    var marketId = pick(markets, rand);
    var maxLevel = Math.min(6, 1 + Math.floor(state.day / 180));
    var level = 1 + Math.floor(rand() * maxLevel);
    var director = rand() < 0.5 ? makeDirector(state, rand) : null;
    var tmp = { sector: sectorId, market: marketId, level: level, management: director ? 'director' : 'none', director: director, reputation: 40 + Math.round(rand() * 30), boostDays: 0 };
    var price = Math.round((assetValue(tmp) + Math.max(0, expectedMonthlyProfit(state, tmp)) * 10) * (0.9 + rand() * 0.4) / 1000) * 1000;
    var city = nextCity(state, marketId);
    return {
      id: state.nextId++, name: pick(COMPANY[sectorId], rand) + ' ' + city, city: city,
      sector: sectorId, market: marketId, level: level, director: director, reputation: tmp.reputation, price: price
    };
  }

  // Fase 63: withoutDirector = kjøp uten direktøren som følger med (hun eller han slutter).
  function buy(state, id, withoutDirector) {
    var c = state.forSale.find(function (x) { return x.id === id; });
    if (!c || state.money < forSalePrice(state, c)) return false;
    c.price = forSalePrice(state, c);
    state.money -= c.price;
    state.forSale = state.forSale.filter(function (x) { return x.id !== id; });
    var dir = withoutDirector ? null : c.director;
    addSubsidiary(state, { name: c.name, sector: c.sector, market: c.market, city: c.city, level: c.level, director: dir, reputation: c.reputation, acquired: true });
    if (withoutDirector && c.director) Engine.log(state, 'info', c.director.name + ' fulgte ikke med på kjøpet av ' + c.name + '.');
    state.stats.acquisitions += 1;
    Records.deal(state, c.price, c.name);   // fase 36
    Engine.log(state, 'good', 'Oppkjøp! ' + c.name + ' er nå en del av konsernet (' + fmt(c.price) + ').');
    return true;
  }

  // Konkurrenter i hjemmemarkedet kan kjøpes. Oppkjøperen (holding) er for stor – fase 63: til konsernet er verdt
  // nok (Config.group.holdingTakeover), og da koster den mer.
  function holdingNeed(state, comp) {
    if (comp.strategy !== 'holding') return null;
    var t = cfg().holdingTakeover, value = Engine.valuation(state);
    return value >= t.minValue ? null : { need: t.minValue, now: value };
  }
  function competitorPrice(state, comp) {
    if (holdingNeed(state, comp)) return null;
    var mult = comp.strategy === 'premium' ? 1.3 : comp.strategy === 'holding' ? cfg().holdingTakeover.premium : 1;
    return Math.round((comp.size * 120000 * mult + Math.max(0, comp.cash) * 0.5) * acquisitionFactor(state) / 1000) * 1000;
  }
  // Fase 63: hva de to måtene å kjøpe en konkurrent gir. keep = datterselskapet du får (resultat uten leder og med beste direktør).
  function competitorPlan(state, comp) {
    var price = competitorPrice(state, comp), need = holdingNeed(state, comp);
    var sub = { sector: state.industry, market: 'norge', level: Math.max(1, Math.round(comp.size * 1.5)), reputation: comp.reputation, boostDays: 0 };
    var none = expectedMonthlyProfit(state, Object.assign({}, sub, { management: 'none', director: null }));
    var best = bestDirectorFor(state, sub);
    return { price: price, need: need, problem: need ? null : buyProblem(state, price), customers: Math.round(12 * comp.size),
      keep: { level: sub.level, none: none, director: best.profit, name: best.director.name || null, typical: !!best.director.typical } };
  }

  function buyCompetitor(state, compId, merge) {
    var comp = state.competitors.find(function (c) { return c.id === compId; });
    if (!comp) return false;
    var price = competitorPrice(state, comp);
    if (price === null || state.money < price) return false;
    state.money -= price;
    state.competitors = state.competitors.filter(function (c) { return c.id !== compId; });
    state.competitorNext[comp.strategy] = state.day + Config.competitors.reentryDays * 2;
    state.stats.acquisitions += 1;
    Records.deal(state, price, comp.name);   // fase 36
    if (comp.strategy === 'holding') Timeline.add(state, '🦈', 'Konsernet kjøpte ' + comp.name + ', oppkjøperen som ville kjøpe deg.', { key: 'holding-bought', big: true });
    if (merge) {
      state.upgrades.marketBoost = (state.upgrades.marketBoost || 0) + 0.12 * comp.size;
      Marketing.changeReputation(state, (comp.reputation - state.reputation) * 0.3);
      Engine.log(state, 'good', 'Fusjon! ' + comp.name + ' er slått sammen med ' + state.business.name + ' (' + fmt(price) + '). Kundene deres er nå dine.');
    } else {
      addSubsidiary(state, { name: comp.name, sector: state.industry, market: 'norge', level: Math.max(1, Math.round(comp.size * 1.5)), reputation: comp.reputation, acquired: true });
      Engine.log(state, 'good', 'Oppkjøp! ' + comp.name + ' er nå et datterselskap (' + fmt(price) + ').');
    }
    return true;
  }

  // ---------- Dag for dag ----------

  function tick(state, rand) {
    if (state.day >= state.directorsNextDay) {
      state.directorCandidates = [];
      for (var i = 0; i < cfg().directorCount; i++) state.directorCandidates.push(makeDirector(state, rand));
      state.directorsNextDay = state.day + cfg().directorRefreshDays;
    }
    if (state.day >= state.forSaleNextDay) {
      state.forSale = [];
      for (var j = 0; j < cfg().forSaleCount; j++) state.forSale.push(makeForSale(state, rand));
      state.forSaleNextDay = state.day + cfg().forSaleRefreshDays;
    }

    Object.keys(state.marketModifiers).forEach(function (k) {
      var mm = state.marketModifiers[k];
      mm.days -= 1;
      if (mm.days <= 0) delete state.marketModifiers[k];
    });

    memo = { state: state, values: {} };
    try {
      state.subsidiaries.forEach(dayFor);
    } finally { memo = null; }

    if (state.day % Config.monthLength === 0) monthEnd(state, rand);

    function dayFor(sub) {
      var s = sector(sub.sector);
      var vol = s.volatility * (sub.director ? Config.personalities[sub.director.personality].volatility : 1);
      var e = expected(state, sub);
      var revenue = Math.max(0, e.revenue * (1 + (rand() * 2 - 1) * vol));
      var cost = revenue * varCostRate(state, sub) + fixedPerDay(state, sub);
      var profit = revenue - cost;
      if (sub.director && sub.director.personality === 'gradig' && profit > 0) {
        var skim = profit * 0.08;
        sub.skimmed += skim;
        profit -= skim;
        cost += skim;
      }
      // Fase 36: de andre aksjonærene i et børsnotert datterselskap får sin del av resultatet.
      if (sub.listed) {
        var minority = profit * sub.listed.share;
        profit -= minority;
        cost += minority;
      }
      state.money += profit;
      Engine.addIncome(state, revenue, 'datterselskaper', { cash: false });   // fase 111: kassa får resultatet netto over
      Engine.addCost(state, cost, 'konsern');
      state.month.subRevenue = (state.month.subRevenue || 0) + revenue;
      state.month.subCost = (state.month.subCost || 0) + cost;
      sub.monthProfit += profit;
      state.month.subNet = (state.month.subNet || 0) + profit;   // skilles fra hjemmebedriftens skatt
      if (sub.boostDays > 0) sub.boostDays -= 1;
      var repTarget = sub.management === 'none' ? 40 : 55 + (sub.director && sub.director.personality === 'lojal' ? 5 : 0);
      sub.reputation += (repTarget - sub.reputation) * 0.01;
    }
  }

  // ---------- Fase 68: regionkontor ----------
  var REGION_OF = null;
  function regionOf(marketId) {
    if (!REGION_OF) {
      REGION_OF = {};
      cfg().regions.forEach(function (r) { r.markets.forEach(function (m) { REGION_OF[m] = r.id; }); });
    }
    return REGION_OF[marketId] || null;
  }
  function regionDef(id) { return cfg().regions.find(function (r) { return r.id === id; }) || null; }
  function regionSubs(state, id) { return state.subsidiaries.filter(function (s) { return regionOf(s.market) === id; }); }
  function regionOffice(state, id) { return (state.regions || {})[id] || null; }
  function regionFactor(state, sub) {
    var regs = state.regions;
    if (!regs) return 1;
    var o = regs[regionOf(sub.market)];
    return o && o.director ? 1 + cfg().regionOffice.bonus * o.director.skill : 1;
  }
  function regionSalary(o) { return o && o.director ? Math.round(o.director.salary * cfg().regionOffice.salary) : 0; }
  // Regionene med antall selskaper, kontoret og om det kan opprettes.
  function regionList(state) {
    return cfg().regions.map(function (r) {
      var subs = regionSubs(state, r.id), o = regionOffice(state, r.id);
      var mine = subs.filter(function (s) { return s.management === 'manual'; }).length;   // fase 114: selskaper du leder selv
      return { id: r.id, label: r.label, icon: r.icon, subs: subs.length, office: o, salary: regionSalary(o),
        none: subs.filter(function (s) { return s.management === 'none'; }).length, mine: mine, mineHours: mine * manualHours(state), problem: regionProblem(state, r.id) };
    });
  }
  function regionProblem(state, id) {
    var k = cfg().regionOffice, n = regionSubs(state, id).length;
    if (regionOffice(state, id)) return null;
    return n < k.minSubs ? 'Trenger minst ' + k.minSubs + ' selskaper i regionen (har ' + n + ')' : null;
  }
  // Hvem som kan bli regiondirektør: kandidatene som søker jobb, og direktørene i selskapene (de flyttes opp).
  function regionCandidates(state) {
    var out = state.directorCandidates.map(function (d) { return { kind: 'candidate', id: d.id, director: d }; });
    state.subsidiaries.forEach(function (s) { if (s.management === 'director' && s.director) out.push({ kind: 'sub', id: s.id, director: s.director, sub: s }); });
    return out.sort(function (a, b) { return b.director.skill - a.director.skill || a.director.salary - b.director.salary; });
  }
  function appointRegion(state, id, kind, whoId) {
    var r = regionDef(id);
    if (!r || regionProblem(state, id)) return false;
    var d = null, from = '';
    if (kind === 'candidate') {
      d = state.directorCandidates.find(function (c) { return c.id === whoId; });
      if (d) state.directorCandidates = state.directorCandidates.filter(function (c) { return c.id !== whoId; });
    } else if (kind === 'sub') {
      var sub = find(state, whoId);
      if (sub && sub.director) { d = sub.director; sub.director = null; sub.management = 'none'; sub.managedDay = state.day; from = ' (fra ' + sub.name + ', som nå trenger en ny leder)'; }
    }
    if (!d) return false;
    if (!state.regions) state.regions = {};
    var old = state.regions[id];
    state.regions[id] = { director: d, since: state.day, auto: old ? old.auto : { leaders: true, expand: true, mine: false }, hired: 0, expanded: 0 };
    Engine.log(state, 'good', '🗺️ ' + d.name + ' er ny regiondirektør for ' + r.label + from + '. Lønn ' + fmt(regionSalary(state.regions[id])) + '/mnd.');
    return true;
  }
  function closeRegion(state, id) {
    var o = regionOffice(state, id), r = regionDef(id);
    if (!o) return false;
    delete state.regions[id];
    Engine.log(state, 'info', 'Regionkontoret for ' + r.label + ' er lagt ned. ' + (o.director ? o.director.name + ' har sluttet.' : ''));
    return true;
  }
  function setRegionAuto(state, id, key, on) {
    var o = regionOffice(state, id);
    if (!o || (key !== 'leaders' && key !== 'expand' && key !== 'mine')) return false;   // fase 114: mine = ta over selskaper du leder
    o.auto[key] = !!on;
    return true;
  }
  // Ved månedsslutt: lønn, og de små avgjørelsene i regionen.
  function regionMonthly(state) {
    var regs = state.regions;
    if (!regs) return;
    var k = cfg().regionOffice;
    Object.keys(regs).forEach(function (id) {
      var o = regs[id], r = regionDef(id);
      if (!o || !o.director || !r) return;
      var pay = regionSalary(o);
      state.money -= pay;
      Engine.addCost(state, pay, 'konsern');
      var hired = 0, expanded = 0, subs = regionSubs(state, id);
      if (o.auto.leaders) {
        // Fase 114: med «mine» tar regiondirektøren også over selskaper du leder selv (etter dem uten leder), så du får timene tilbake.
        var lead = problemOrder(subs.filter(function (s) { return s.management === 'none'; }))
          .concat(o.auto.mine ? problemOrder(subs.filter(function (s) { return s.management === 'manual'; })) : []);
        lead.forEach(function (s) {
          // Den av kandidatene som gir best resultat for akkurat dette selskapet – bare om det blir bedre enn uten leder.
          var best = null, bestV = expectedMonthlyProfit(state, Object.assign({}, s, { management: 'none', director: null }));
          state.directorCandidates.forEach(function (d) {
            var v = expectedMonthlyProfit(state, Object.assign({}, s, { management: 'director', director: d }));
            if (v > bestV + 0.5) { best = d; bestV = v; }
          });
          if (best && hireDirector(state, best.id, s.id)) hired++;
        });
      }
      if (o.auto.expand) {
        var budget = Math.max(0, state.money) * k.expandShare;
        subs.map(function (s) { return { s: s, g: upgradeGain(state, s) }; })
          .filter(function (x) { return !x.g.max && x.g.gain > 0 && x.g.months <= k.paybackMonths && x.s.lastMonthProfit > 0; })
          .sort(function (a, b) { return a.g.months - b.g.months; })
          .forEach(function (x) {
            if (expanded >= k.maxExpand || x.g.cost > budget) return;
            if (upgrade(state, x.s.id)) { budget -= x.g.cost; expanded++; }
          });
      }
      o.hired += hired; o.expanded += expanded;
      o.last = { day: state.day, hired: hired, expanded: expanded };
      if (hired || expanded) Engine.log(state, 'info', '🗺️ Regiondirektør ' + o.director.name + ' (' + r.label + '): ' +
        [hired ? 'ansatte ' + hired + (hired === 1 ? ' direktør' : ' direktører') : '', expanded ? 'utvidet ' + expanded + (expanded === 1 ? ' selskap' : ' selskaper') : '']
          .filter(Boolean).join(' og ') + '.');
    });
  }

  function monthEnd(state, rand) {
    state.subsidiaries.forEach(function (sub) {
      var m = World.market(sub.market);
      if (sub.monthProfit > 0) {
        var tax = Math.round(sub.monthProfit * m.tax);
        Engine.addBill(state, 'tax', 'Skatt i ' + m.name + ' (' + sub.name + ')', tax, state.day + 30);
        Engine.addCost(state, tax, 'skatt');
        state.month.subTax = (state.month.subTax || 0) + tax;
      }
      sub.lastMonthProfit = sub.monthProfit;
      // Fase 20: resultatet de siste 12 månedene, til minigrafen i konserntabellen
      sub.profitHistory = (sub.profitHistory || []).concat([Math.round(sub.monthProfit)]).slice(-12);
      sub.monthProfit = 0;
      if (sub.listed) {
        sub.listed.value = marketValue(state, sub);
        sub.listed.history = (sub.listed.history || []).concat([sub.listed.value]).slice(-24);
      }
      if (sector(sub.sector).trait === 'property') sub.appreciation = Math.min(cfg().propertyMax, (sub.appreciation || 0) + cfg().propertyGrowth);

      if (!sub.director) return;
      var p = sub.director.personality;
      var r = rand();
      if (p === 'aggressiv' && r < 0.04) {
        sub.reputation = Math.max(0, sub.reputation - 15);
        Engine.log(state, 'bad', sub.director.name + ' presset de ansatte i ' + sub.name + ' for hardt, og det ble skriverier. (omdømmet faller)');
      } else if (p === 'visjonaer' && r < 0.06) {
        sub.boostDays = 30;
        Engine.log(state, 'good', sub.director.name + ' fikk til et gjennombrudd i ' + sub.name + '! (+25 % i 30 dager)');
      } else if (p === 'gradig' && r < 0.05 && sub.skimmed > 0) {
        Engine.addDecision(state, 'greedy-director', {
          title: 'Penger på avveie',
          text: 'Revisoren har oppdaget at ' + sub.director.name + ', direktør i ' + sub.name + ', har tatt ' + fmt(sub.skimmed) + ' fra selskapet.',
          choices: [
            { id: 'fire', label: 'Spark ' + sub.director.name.split(' ')[0], hint: 'Du får tilbake halvparten av pengene' },
            { id: 'keep', label: 'La det passere', hint: sub.director.name.split(' ')[0] + ' er tross alt dyktig' }
          ],
          data: { subId: sub.id }
        });
      }
    });
    regionMonthly(state);   // fase 68: regionkontorene
    var boost = mediaBoost(state);   // fase 24: mediehuset
    if (boost && state.day % (Config.monthLength * 3) === 0) {
      Engine.log(state, 'good', '📰 God omtale i egne medier: omdømme +' + boost + '.');
    }
  }

  function resolveGreedy(state, choice, data) {
    var sub = find(state, data.subId);
    if (!sub || !sub.director) return;
    if (choice === 'fire') {
      var back = Math.round(sub.skimmed * 0.5);
      state.money += back;
      Engine.log(state, 'info', sub.director.name + ' ble sparket. Du fikk tilbake ' + fmt(back) + '.');
      sub.director = null;
      sub.management = 'none';
      sub.skimmed = 0;
    } else {
      Engine.log(state, 'warn', 'Du lot det passere. ' + sub.director.name + ' fortsetter som før.');
      sub.skimmed = 0;
    }
  }

  return {
    find: find, sector: sector, managementFactor: managementFactor, revenueFactor: revenueFactor, expected: expected, makeDirector: makeDirector, addSubsidiary: addSubsidiary,
    expectedMonthlyProfit: expectedMonthlyProfit, assetValue: assetValue, totalAssetValue: totalAssetValue,
    saleValue: saleValue, employees: employees, employeeCount: employeeCount, manualCount: manualCount,
    setupCost: setupCost, manualHours: manualHours, forSalePrice: forSalePrice, acquisitionFactor: acquisitionFactor, upgradeCost: upgradeCost, establish: establish, upgrade: upgrade, sell: sell,
    regionOf: regionOf, regionList: regionList, regionProblem: regionProblem, regionCandidates: regionCandidates, appointRegion: appointRegion,
    closeRegion: closeRegion, setRegionAuto: setRegionAuto, regionMonthly: regionMonthly, regionFactor: regionFactor, regionSalary: regionSalary, regionSubs: regionSubs,
    subTags: subTags, profitGap: profitGap, subFactors: subFactors, subPage: subPage, manualInfo: manualInfo, losingStreak: losingStreak, expectedOwn: expectedOwn,
    setManagement: setManagement, hireDirector: hireDirector, problemRank: problemRank, problemOrder: problemOrder, bestDirector: bestDirector, bulkPlan: bulkPlan, bulk: bulk, buy: buy, competitorPrice: competitorPrice,
    bestDirectorFor: bestDirectorFor, buyProblem: buyProblem, bigBuy: bigBuy, holdingNeed: holdingNeed, competitorPlan: competitorPlan,
    buyCompetitor: buyCompetitor, tick: tick, resolveGreedy: resolveGreedy,
    listedShare: listedShare, marketValue: marketValue, spinOffPlan: spinOffPlan, spinOffProblem: spinOffProblem, spinOff: spinOff,
    buyBackPrice: buyBackPrice, buyBack: buyBack, mergePartners: mergePartners, mergePlan: mergePlan, merge: merge,   // fase 36
    varCostRate: varCostRate, chainFactor: chainFactor, chainStrength: chainStrength, chains: chains, homeCostFactor: homeCostFactor,
    loanRateFactor: loanRateFactor, mediaBoost: mediaBoost, ensureCities: ensureCities, nextCity: nextCity, COMPANY: COMPANY,
    upgradeGain: upgradeGain, selfLedText: selfLedText, flagship: flagship, canFlagship: canFlagship, topped: topped, flagshipCost: flagshipCost, flagshipFactor: flagshipFactor, forSaleProfit: forSaleProfit, subName: subName, setGroupName: setGroupName, ensureNames: ensureNames
  };
})();
