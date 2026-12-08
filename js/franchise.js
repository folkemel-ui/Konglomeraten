// Fase 32: franchise. Andre driver konseptet ditt i nye byer. Du får en engangssum når avtalen
// signeres og en andel av omsetningen hver måned. Dårlige franchisetakere skader omdømmet.
// state.franchise = { list: [{ id, town, quality, day, month, total }], sold, royalties }
var Franchise = (function () {
  function cfg() { return Config.franchise; }

  function ensure(state) {
    if (!state.franchise) state.franchise = { list: [], sold: 0, royalties: 0, lastRoyalty: 0 };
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

  // Signer en ny avtale. Kvaliteten (0,55–1,25) blir kjent først når franchisen er i gang.
  function sell(state) {
    if (problem(state)) return null;
    var fr = ensure(state);
    var rnd = Investments.dayNoise(state.day, 3200 + fr.sold);   // egen tilfeldighet: hovedstrømmen endres ikke
    var f = { id: state.nextId++, town: nextTown(state), quality: Math.round((0.55 + rnd() * 0.7) * 100) / 100, day: state.day, month: 0, total: 0 };
    var amount = fee(state);
    fr.list.push(f);
    fr.sold += 1;
    state.money += amount;
    state.month.revenue += amount;
    state.totals.revenue += amount;
    Engine.log(state, 'good', '🤝 Du solgte en franchise i ' + f.town + ' for ' + Engine.formatMoney(amount) + '. Du får ' +
      Math.round(cfg().royalty * 100) + ' % av omsetningen deres hver måned.');
    if (fr.sold === 1) Timeline.add(state, '🤝', state.business.name + ' solgte sin første franchise – i ' + f.town + '.', { key: 'franchise-1' });
    if (count(state) === 10) Timeline.add(state, '🤝', state.business.name + ' har ti franchiser rundt i landet.', { key: 'franchise-10', big: true });
    return f;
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
    var l = list(state);
    if (!l.length) return;
    var weekend = Engine.isWeekend(state.day) ? Engine.industry(state).weekendBoost : 1;
    for (var i = 0; i < l.length; i++) l[i].month += dailyRevenue(state, l[i]) * weekend;
  }

  // Ved månedsslutt: royalty inn, merkevaren sprer seg, og dårlige franchisetakere kan lage trøbbel.
  // Returnerer royaltyen (legges til omsetningen av Engine.tick).
  function monthly(state) {
    var l = list(state);
    if (!l.length) return 0;
    var c = cfg(), fr = state.franchise, royalty = 0;
    var rnd = Investments.dayNoise(state.day, 3300);
    l.forEach(function (f) {
      royalty += f.month * c.royalty;
      f.total += f.month;
      f.lastMonth = Math.round(f.month);
      f.month = 0;
      state.brand = Math.min(100, state.brand + c.brand * f.quality);
      var risk = (c.badBelow - f.quality) * c.badChance;
      if (risk > 0 && rnd() < risk) {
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
    sell: sell, buyoutCost: buyoutCost, terminate: terminate, dailyRevenue: dailyRevenue, tick: tick, monthly: monthly,
    homeFactor: homeFactor, adminHours: adminHours, expectedMonthly: expectedMonthly
  };
})();
