// Fase 74: flyselskapet – «<konsernnavn> Air». Ren logikk, ingen DOM.
// Konsernet eier flyene (kjøpt med penger fra kassa). Rutene går fra knutepunktet (hjemlandet) til land på kartet.
// Pengene føres som et datterselskap: inntekt og kostnad i måneden (subRevenue/subCost/subNet), egen skatt ved månedsslutt.
var Airline = (function () {
  function cfg() { return Config.airline; }
  function fmt(n) { return Engine.formatMoney(n); }
  function log(state, type, text) { Engine.inArea('konsern', function () { Engine.log(state, type, text); }); }
  function air(state) { return state.airline || null; }
  function type(id) { return cfg().types.find(function (t) { return t.id === id; }) || null; }
  function emptyMonth() { return { rev: 0, cost: 0, pax: 0, seats: 0 }; }

  function ensure(state) {
    if (state.airline === undefined) state.airline = null;
    return state.airline;
  }

  // ---------- Oppstart ----------

  function countries(state) {
    var set = {};
    set[cfg().hub] = true;
    state.subsidiaries.forEach(function (s) { set[s.market] = true; });
    return Object.keys(set).length;
  }
  function name(state) { return (state.groupName || state.business.name) + ' Air'; }
  function startProblem(state) {
    if (air(state)) return 'Flyselskapet finnes allerede';
    var n = countries(state), k = cfg();
    if (n < k.minCountries) return 'Konsernet må være i minst ' + k.minCountries + ' land (nå ' + n + ')';
    if (state.money < k.startCost) return 'Kassa mangler ' + fmt(k.startCost - state.money);
    return null;
  }
  function start(state) {
    if (startProblem(state)) return false;
    var k = cfg();
    state.money -= k.startCost;
    Engine.addInvest(state, k.startCost);
    state.airline = { name: name(state), founded: state.day, fuel: k.fuel.start, fleet: {}, routes: [], nextRoute: 1,
      month: emptyMonth(), last: null, history: [], totalPax: 0, bought: 0 };
    cfg().types.forEach(function (t) { state.airline.fleet[t.id] = 0; });
    log(state, 'good', '✈️ ' + state.airline.name + ' er startet, med knutepunkt i ' + World.market(k.hub).city + '. Kjøp fly og åpne de første rutene.');
    Timeline.add(state, '✈️', 'Konsernet startet flyselskapet ' + state.airline.name + '.', { key: 'airline-start', big: true });
    News.add(state, state.airline.name + ' letter: nytt flyselskap fra ' + World.market(k.hub).city, { icon: '✈️', tag: 'Næringsliv', tone: 'good' });
    return true;
  }

  // ---------- Flåten ----------

  function fleetCount(state, id) { var a = air(state); return a ? a.fleet[id] || 0 : 0; }
  function buyProblem(state, id) {
    var a = air(state), t = type(id);
    if (!a) return 'Start flyselskapet først';
    if (!t) return 'Ukjent flytype';
    if (state.money < t.price) return 'Kassa mangler ' + fmt(t.price - state.money);
    return null;
  }
  function buyPlane(state, id) {
    if (buyProblem(state, id)) return false;
    var a = air(state), t = type(id);
    state.money -= t.price;
    Engine.addInvest(state, t.price);
    a.fleet[id] = (a.fleet[id] || 0) + 1;
    a.bought += 1;
    log(state, 'good', '✈️ ' + a.name + ' kjøpte et ' + t.label.toLowerCase() + ' for ' + fmt(t.price) + '. Flåten: ' + fleetText(state) + '.');
    return true;
  }
  // Selges for valueShare av prisen, bare når flyet ikke trengs på rutene.
  function sellProblem(state, id) {
    var a = air(state), t = type(id);
    if (!a || !t || !a.fleet[id]) return 'Du har ingen ' + (t ? t.label.toLowerCase() : 'fly');
    if (hoursUsed(state, id) > (a.fleet[id] - 1) * cfg().weekHours + 1e-9) return 'Flyet trengs på rutene – legg ned en rute eller fly sjeldnere først';
    return null;
  }
  function sellPlane(state, id) {
    if (sellProblem(state, id)) return 0;
    var a = air(state), t = type(id), got = Math.round(t.price * cfg().valueShare);
    a.fleet[id] -= 1;
    state.money += got;
    log(state, 'info', '✈️ ' + a.name + ' solgte et ' + t.label.toLowerCase() + ' for ' + fmt(got) + '.');
    return got;
  }
  function fleetText(state) {
    var a = air(state);
    var parts = cfg().types.filter(function (t) { return a.fleet[t.id]; }).map(function (t) { return a.fleet[t.id] + ' ' + t.label.toLowerCase(); });
    return parts.length ? parts.join(', ') : 'ingen fly';
  }
  function planes(state) { var a = air(state); return a ? cfg().types.reduce(function (s, t) { return s + (a.fleet[t.id] || 0); }, 0) : 0; }

  // ---------- Avstand og etterspørsel ----------

  function distance(fromId, toId) {
    var a = World.market(fromId), b = World.market(toId), R = 6371, rad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return Math.round(2 * R * Math.asin(Math.sqrt(x)));
  }
  function km(to) { return distance(cfg().hub, to); }
  function fairPrice(to) { var f = cfg().fare; return Math.round((f.base + f.perKm * km(to)) / 10) * 10; }
  function subsIn(state, to) { return state.subsidiaries.filter(function (s) { return s.market === to; }).length; }
  function businessFactor(state, to) { var d = cfg().demand; return Math.min(d.maxBusiness, 1 + d.perSub * subsIn(state, to)); }
  // Passasjerer per uke (begge veier) som vil fly til den vanlige prisen.
  function baseDemand(state, to) {
    var d = cfg().demand, hub = World.market(cfg().hub), m = World.market(to);
    return d.base * Math.sqrt(hub.size * m.size) * (cfg().tourism[to] || 1) * businessFactor(state, to) / (1 + km(to) / d.decayKm);
  }
  function demand(state, to, price) {
    var f = cfg().fare, ratio = Math.max(f.min, Math.min(f.max, price / fairPrice(to)));
    return baseDemand(state, to) * Math.pow(1 / ratio, f.elasticity);
  }
  function legHours(t, dist) { return dist / t.speed; }
  // Timer i uka en rute bruker av flytypen (tur-retur pluss snutid i begge ender).
  function routeHours(r) { var t = type(r.type), d = km(r.to); return r.weekly * 2 * (legHours(t, d) + cfg().turnaround); }
  function hoursUsed(state, id, skip) {
    var a = air(state);
    if (!a) return 0;
    return a.routes.reduce(function (s, r) { return s + (r.type === id && r !== skip ? routeHours(r) : 0); }, 0);
  }
  function hoursFree(state, id, skip) { return fleetCount(state, id) * cfg().weekHours - hoursUsed(state, id, skip); }
  function maxWeekly(state, to, id, skip) {
    var t = type(id), per = 2 * (legHours(t, km(to)) + cfg().turnaround);
    return Math.max(0, Math.min(cfg().maxWeekly, Math.floor((hoursFree(state, id, skip) + 1e-9) / per)));
  }
  // Kostnad per flyging (én vei).
  function legCost(state, t, to) {
    var d = km(to), m = World.market(to), fuel = air(state) ? air(state).fuel : 1;
    return { fuel: t.fuelPerKm * d * fuel, crew: t.crewPerHour * legHours(t, d), landing: t.landing * t.seats * (m.costLevel + World.market(cfg().hub).costLevel) / 2 };
  }

  // Tall per uke for en rute (eller en plan for en ny rute): passasjerer, seter, belegg, inntekt, kostnad, resultat.
  function week(state, r) {
    var t = type(r.type), seats = r.weekly * 2 * t.seats;
    var pax = Math.min(seats, demand(state, r.to, r.price));
    var lc = legCost(state, t, r.to), legs = r.weekly * 2;
    var cost = legs * (lc.fuel + lc.crew + lc.landing);
    var rev = pax * r.price;
    return { pax: pax, seats: seats, load: seats ? pax / seats : 0, rev: rev, cost: cost, profit: rev - cost, fuel: legs * lc.fuel, want: demand(state, r.to, r.price) };
  }

  // ---------- Ruter ----------

  function destinations(state) {
    return Config.markets.filter(function (m) { return m.id !== cfg().hub; }).map(function (m) {
      var d = km(m.id);
      return { id: m.id, name: m.name, city: m.city, km: d, fair: fairPrice(m.id), demand: Math.round(baseDemand(state, m.id)), subs: subsIn(state, m.id),
        types: cfg().types.filter(function (t) { return t.range >= d; }).map(function (t) { return t.id; }),
        open: !!(air(state) && air(state).routes.some(function (r) { return r.to === m.id; })) };
    }).sort(function (a, b) { return a.km - b.km; });
  }
  function bestType(state, to) {
    var d = km(to), ok = cfg().types.filter(function (t) { return t.range >= d; });
    var owned = ok.filter(function (t) { return fleetCount(state, t.id) > 0 && maxWeekly(state, to, t.id) >= 1; });
    return (owned[0] || ok[0] || cfg().types[cfg().types.length - 1]).id;
  }
  // Plan for en ny rute: hva den gir med valgt flytype, avganger og pris.
  function routePlan(state, to, typeId, weekly, price) {
    var a = air(state), t = type(typeId || bestType(state, to)), m = World.market(to);
    var problem = null;
    if (!a) problem = 'Start flyselskapet først';
    else if (!m || to === cfg().hub) problem = 'Ukjent land';
    else if (a.routes.some(function (r) { return r.to === to; })) problem = 'Ruten finnes allerede';
    else if (t.range < km(to)) problem = t.label + ' når ikke så langt (' + Engine.num(t.range) + ' km, ruten er ' + Engine.num(km(to)) + ' km)';
    else if (!fleetCount(state, t.id)) problem = 'Kjøp et ' + t.label.toLowerCase() + ' først';
    var max = a && t ? maxWeekly(state, to, t.id) : 0;
    weekly = Math.round(weekly || Math.min(7, max) || 1);
    price = Math.round(price || fairPrice(to));
    if (!problem && max < 1) problem = 'Flyene av denne typen er fullt booket – kjøp et til';
    else if (!problem && weekly > max) problem = 'Høyst ' + max + ' avganger i uka med flyene du har';
    var wk = week(state, { to: to, type: t.id, weekly: weekly, price: price });
    return { to: to, type: t.id, weekly: weekly, price: price, max: max, km: km(to), fair: fairPrice(to), week: wk, monthly: Math.round(wk.profit * 30 / 7), problem: problem };
  }
  // Prisen som gir best resultat per uke for en rute (søk i steg på 5 % fra halv til dobbel vanlig pris).
  function bestPrice(state, to, typeId, weekly) {
    var fair = fairPrice(to), best = fair, top = -Infinity;
    for (var m = cfg().fare.min; m <= cfg().fare.max + 1e-9; m += 0.05) {
      var p = Math.round(fair * m / 10) * 10, wk = week(state, { to: to, type: typeId, weekly: weekly, price: p });
      if (wk.profit > top + 1e-6) { top = wk.profit; best = p; }
    }
    return best;
  }
  // Forslag til en ny rute: avganger som passer etterspørselen (innenfor det flyene rekker) og prisen som gir mest.
  function suggest(state, to, typeId) {
    var t = type(typeId || bestType(state, to)), max = air(state) ? maxWeekly(state, to, t.id) : 0;
    var weekly = Math.max(1, Math.min(max || 1, Math.round(baseDemand(state, to) / (2 * t.seats))));
    return { type: t.id, weekly: weekly, price: bestPrice(state, to, t.id, weekly) };
  }
  function openRoute(state, to, typeId, weekly, price) {
    var p = routePlan(state, to, typeId, weekly, price);
    if (p.problem) return false;
    var a = air(state);
    var r = { id: a.nextRoute++, to: to, type: p.type, weekly: p.weekly, price: p.price, opened: state.day, month: emptyMonth(), last: null, total: 0 };
    a.routes.push(r);
    var m = World.market(to);
    log(state, 'good', '✈️ Ny rute: ' + World.market(cfg().hub).city + ' – ' + m.city + ' (' + Engine.num(p.km) + ' km), ' + p.weekly + ' avganger i uka à ' + fmt(p.price) + '.');
    if (a.routes.length === 1 || p.km > 5000) News.add(state, a.name + ' åpner rute til ' + m.city, { icon: '✈️', tag: 'Næringsliv', tone: 'info', market: to });
    return true;
  }
  function route(state, id) { var a = air(state); return a ? a.routes.find(function (r) { return r.id === id; }) || null : null; }
  // Endre avganger, pris eller flytype på en rute som finnes.
  function changePlan(state, id, changes) {
    var r = route(state, id);
    if (!r) return { problem: 'Ukjent rute' };
    var next = { to: r.to, type: changes.type || r.type, weekly: Math.round(changes.weekly !== undefined ? changes.weekly : r.weekly),
      price: Math.round(changes.price !== undefined ? changes.price : r.price) };
    var t = type(next.type), problem = null, max = maxWeekly(state, r.to, next.type, r);
    if (!t) problem = 'Ukjent flytype';
    else if (t.range < km(r.to)) problem = t.label + ' når ikke så langt';
    else if (next.weekly < cfg().minWeekly) problem = 'Minst ' + cfg().minWeekly + ' avgang i uka';
    else if (next.weekly > max) problem = 'Høyst ' + max + ' avganger i uka med flyene du har';
    else if (next.price < 1) problem = 'Prisen må være over null';
    var wk = week(state, next);
    return { type: next.type, weekly: next.weekly, price: next.price, max: max, week: wk, monthly: Math.round(wk.profit * 30 / 7), problem: problem };
  }
  function setRoute(state, id, changes) {
    var p = changePlan(state, id, changes);
    if (p.problem) return false;
    var r = route(state, id);
    r.type = p.type; r.weekly = p.weekly; r.price = p.price;
    return true;
  }
  function closeRoute(state, id) {
    var a = air(state), r = route(state, id);
    if (!r) return false;
    a.routes = a.routes.filter(function (x) { return x !== r; });
    log(state, 'warn', '✈️ Ruten til ' + World.market(r.to).city + ' er lagt ned.');
    return true;
  }

  // ---------- Daglig drift og månedsslutt ----------

  function book(state, rev, cost) {
    var net = rev - cost;
    state.money += net;
    state.month.revenue += rev;
    state.totals.revenue += rev;
    Engine.addCost(state, cost, 'konsern');
    state.month.subRevenue = (state.month.subRevenue || 0) + rev;
    state.month.subCost = (state.month.subCost || 0) + cost;
    state.month.subNet = (state.month.subNet || 0) + net;   // utenfor skatten til hjemmebedriften
  }
  function fixedMonthly(state) {
    var a = air(state);
    if (!a) return 0;
    return cfg().overhead + cfg().types.reduce(function (s, t) { return s + (a.fleet[t.id] || 0) * t.maintenance; }, 0);
  }
  function tick(state) {
    var a = air(state);
    if (!a) return;
    var f = cfg().fuel, r = Investments.dayNoise(state.day, 7400);
    a.fuel = Math.max(f.min, Math.min(f.max, a.fuel + (1 - a.fuel) * f.pull + (r() - 0.5) * f.swing));
    var rev = 0, cost = 0;
    a.routes.forEach(function (rt) {
      var wk = week(state, rt), d = 1 / 7;
      rt.month.rev += wk.rev * d; rt.month.cost += wk.cost * d; rt.month.pax += wk.pax * d; rt.month.seats += wk.seats * d;
      rev += wk.rev * d; cost += wk.cost * d;
      a.month.pax += wk.pax * d; a.month.seats += wk.seats * d;
    });
    if (state.day % Config.monthLength === 0) cost += monthEnd(state);
    a.month.rev += rev; a.month.cost += cost;
    if (rev || cost) book(state, rev, cost);
  }
  // Faste kostnader, skatt og tall for måneden. Returnerer de faste kostnadene (skatten føres for seg).
  function monthEnd(state) {
    var a = air(state), fixed = fixedMonthly(state);
    var profit = a.month.rev - a.month.cost - fixed;
    var tax = Math.max(0, Math.round(profit * cfg().tax));
    if (tax > 0) {
      state.money -= tax;
      Engine.addCost(state, tax, 'skatt');
      state.month.subTax = (state.month.subTax || 0) + tax;
      state.month.subNet = (state.month.subNet || 0) - tax;
    }
    a.routes.forEach(function (rt) {
      var share = a.month.seats ? rt.month.seats / a.month.seats : 0, fx = Math.round(fixed * share);
      rt.last = { rev: Math.round(rt.month.rev), cost: Math.round(rt.month.cost + fx), pax: Math.round(rt.month.pax), seats: Math.round(rt.month.seats),
        load: rt.month.seats ? rt.month.pax / rt.month.seats : 0, profit: Math.round(rt.month.rev - rt.month.cost - fx) };
      rt.total += rt.last.pax;
      rt.month = emptyMonth();
    });
    a.last = { rev: Math.round(a.month.rev), cost: Math.round(a.month.cost + fixed), fixed: fixed, tax: tax, pax: Math.round(a.month.pax), seats: Math.round(a.month.seats),
      load: a.month.seats ? a.month.pax / a.month.seats : 0, profit: Math.round(profit - tax), day: state.day, fuel: a.fuel, planes: planes(state), routes: a.routes.length };
    a.totalPax += a.last.pax;
    a.history.push({ day: state.day, pax: a.last.pax, load: Math.round(a.last.load * 1000) / 1000, profit: a.last.profit });
    if (a.history.length > cfg().history) a.history.shift();
    a.month = emptyMonth();
    return fixed;
  }

  // ---------- Nøkkeltall, verdi og prestisje ----------

  // Hittil i måneden (eller forrige måned): passasjerer, belegg og resultat.
  function figures(state) {
    var a = air(state);
    if (!a) return null;
    var wk = a.routes.map(function (r) { return week(state, r); });
    var pax = wk.reduce(function (s, x) { return s + x.pax; }, 0), seats = wk.reduce(function (s, x) { return s + x.seats; }, 0);
    var profit = wk.reduce(function (s, x) { return s + x.profit; }, 0) * 30 / 7 - fixedMonthly(state);
    return { paxMonth: Math.round(pax * 30 / 7), load: seats ? pax / seats : 0, profitMonth: Math.round(profit), planes: planes(state), routes: a.routes.length,
      fixed: fixedMonthly(state), fuel: a.fuel, last: a.last };
  }
  function assetValue(state) {
    var a = air(state);
    if (!a) return 0;
    return cfg().types.reduce(function (s, t) { return s + (a.fleet[t.id] || 0) * t.price * cfg().valueShare; }, 0);
  }
  function prestige(state) {
    var a = air(state), p = cfg().prestige;
    return a ? Math.min(p.max, a.routes.length * p.perRoute) : 0;
  }

  return {
    ensure: ensure, air: air, type: type, countries: countries, name: name, startProblem: startProblem, start: start,
    fleetCount: fleetCount, buyProblem: buyProblem, buyPlane: buyPlane, sellProblem: sellProblem, sellPlane: sellPlane, fleetText: fleetText, planes: planes,
    distance: distance, km: km, fairPrice: fairPrice, baseDemand: baseDemand, demand: demand, routeHours: routeHours, hoursUsed: hoursUsed, hoursFree: hoursFree,
    maxWeekly: maxWeekly, legCost: legCost, week: week, destinations: destinations, bestType: bestType, routePlan: routePlan, bestPrice: bestPrice, suggest: suggest, openRoute: openRoute, route: route,
    changePlan: changePlan, setRoute: setRoute, closeRoute: closeRoute, tick: tick, fixedMonthly: fixedMonthly, figures: figures, assetValue: assetValue, prestige: prestige
  };
})();
