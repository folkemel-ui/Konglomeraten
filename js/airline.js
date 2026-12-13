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
    if (state.airline) upgrade(state.airline);
    return state.airline;
  }
  // Fase 75: hvert fly for seg (alder, leie, på bakken). Lagringer fra fase 74 har bare antall per type.
  function upgrade(a) {
    if (!a.planes) {
      a.planes = []; a.nextPlane = 1;
      cfg().types.forEach(function (t) { for (var i = 0; i < (a.fleet[t.id] || 0); i++) a.planes.push({ id: a.nextPlane++, type: t.id, day: a.founded, lease: null, down: 0 }); });
    }
    if (a.nextPlane === undefined) a.nextPlane = a.planes.length + 1;
    if (a.hedge === undefined) a.hedge = null;
    if (a.autoPrice === undefined) a.autoPrice = false;   // fase 103
    a.routes.forEach(function (r) { if (r.lcc === undefined) r.lcc = null; });
    a.planes.forEach(function (p) { if (p.name === undefined) p.name = null; if (!p.reg) p.reg = registration(p.id); });   // fase 76
    recount(a);
  }
  function recount(a) {
    a.fleet = {};
    cfg().types.forEach(function (t) { a.fleet[t.id] = 0; });
    a.planes.forEach(function (p) { a.fleet[p.type] = (a.fleet[p.type] || 0) + 1; });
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
    state.airline = { name: name(state), founded: state.day, fuel: k.fuel.start, fleet: {}, planes: [], nextPlane: 1, hedge: null, autoPrice: false, routes: [], nextRoute: 1,
      month: emptyMonth(), last: null, history: [], totalPax: 0, bought: 0 };
    recount(state.airline);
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
    a.planes.push(newPlane(a, id, state.day, null));
    recount(a);
    a.bought += 1;
    log(state, 'good', '✈️ ' + a.name + ' kjøpte et ' + t.label.toLowerCase() + ' for ' + fmt(t.price) + '. Flåten: ' + fleetText(state) + '.');
    return true;
  }
  // ---------- Fase 75: leie, alder og verdi per fly ----------
  function age(state, p) { return Math.max(0, (state.day - p.day) / 360); }
  // ---------- Fase 76: navn, registrering og flåtelisten ----------
  function newPlane(a, typeId, day, lease) {
    var id = a.nextPlane++;
    return { id: id, type: typeId, day: day, lease: lease, down: 0, name: null, reg: registration(id) };
  }
  // Norske registreringer: LN- og tre bokstaver, fast per fly.
  function registration(id) {
    var L = 'ABCDEFGHJKLMNOPRSTUVWXY', n = (id * 7919 + 211) % (L.length * L.length * L.length);
    return 'LN-' + L[Math.floor(n / (L.length * L.length))] + L[Math.floor(n / L.length) % L.length] + L[n % L.length];
  }
  function plane(state, id) { var a = air(state); return a ? a.planes.find(function (p) { return p.id === id; }) || null : null; }
  function planeLabel(p) { return p.name ? '«' + p.name + '»' : p.reg; }
  // Forslag: familien først (deg, partneren, barna, forfedrene), så norske steder. Navn som er i bruk, er med, men merket.
  function nameSuggestions(state) {
    var a = air(state), pr = state.person || {}, out = [], used = {};
    if (a) a.planes.forEach(function (p) { if (p.name) used[p.name] = true; });
    function add(n, who) {
      n = (n || '').trim();
      if (!n || out.some(function (x) { return x.name === n; })) return;
      out.push({ name: n, who: who, used: !!used[n] });
    }
    (state.dynasty || []).forEach(function (g) { add(g.name, 'forfar'); });
    add(pr.name, 'deg');
    if (pr.partner) add(pr.partner.name, 'partner');
    (pr.children || []).forEach(function (c) { add(c.name, 'barn'); });
    cfg().planeNames.forEach(function (n) { add(n, 'sted'); });
    return out;
  }
  function nameProblem(state, id, name) {
    var p = plane(state, id), n = (name || '').trim();
    if (!p) return 'Finner ikke flyet';
    if (!n) return 'Skriv et navn';
    if (n.length > cfg().nameMax) return 'Høyst ' + cfg().nameMax + ' tegn';
    if (air(state).planes.some(function (x) { return x !== p && x.name === n; })) return 'Et annet fly heter allerede «' + n + '»';
    if (p.name === n) return 'Flyet heter allerede det';
    return null;
  }
  function namePlane(state, id, name) {
    if (nameProblem(state, id, name)) return false;
    var a = air(state), p = plane(state, id), n = name.trim(), old = p.name, t = type(p.type);
    p.name = n;
    var family = nameSuggestions(state).find(function (x) { return x.name === n && x.who !== 'sted'; });
    var text = old ? a.name + ' døpte om flyet «' + old + '» til «' + n + '».'
      : a.name + ' døpte ' + t.label.toLowerCase() + 'et ' + p.reg + ' «' + n + '»' + (family ? ', etter ' + (family.who === 'deg' ? 'eieren selv' : family.who === 'partner' ? 'eierens partner' : family.who === 'barn' ? 'et av eierens barn' : 'en av forfedrene') : '') + '.';
    Timeline.add(state, '🛩️', text);   // tidslinjen sender den videre til avisen
    return true;
  }
  // Hvilket fly flyr hvilken rute: rutene fylles på flyene av samme type i rekkefølge (flyene på bakken sist).
  function assignments(state) {
    var a = air(state), out = {};
    if (!a) return out;
    a.planes.forEach(function (p) { out[p.id] = []; });
    cfg().types.forEach(function (t) {
      var list = a.planes.filter(function (p) { return p.type === t.id; })
        .sort(function (x, y) { return (x.down > state.day) - (y.down > state.day) || x.id - y.id; });
      if (!list.length) return;
      var i = 0, left = cfg().weekHours;
      a.routes.filter(function (r) { return r.type === t.id; }).forEach(function (r) {
        var need = routeHours(r);
        while (need > 1e-9 && i < list.length) {
          var take = Math.min(need, left);
          if (take > 1e-9) out[list[i].id].push({ to: r.to, hours: take });
          need -= take; left -= take;
          if (left <= 1e-9) { i++; left = cfg().weekHours; }
        }
      });
    });
    return out;
  }
  function fleetList(state) {
    var a = air(state), as = assignments(state);
    if (!a) return [];
    return a.planes.map(function (p) {
      var routes = as[p.id] || [], hours = routes.reduce(function (s, r) { return s + r.hours; }, 0);
      return { plane: p, label: planeLabel(p), type: type(p.type), age: age(state, p), leased: !!p.lease, down: p.down > state.day ? p.down - state.day : 0,
        routes: routes.map(function (r) { return r.to; }), hours: hours, use: hours / cfg().weekHours, value: planeValue(state, p) };
    }).sort(function (x, y) { return x.type.seats - y.type.seats || x.plane.id - y.plane.id; });
  }
  // ---------- Fase 76: milepæler (store øyeblikk i tidslinjen: feiring og avis) ----------
  function continentOf(id) { var c = cfg().continents.find(function (x) { return x.markets.indexOf(id) >= 0; }); return c ? c.id : null; }
  function reachableContinents() {
    var range = Math.max.apply(null, cfg().types.map(function (t) { return t.range; }));
    return cfg().continents.filter(function (c) { return c.markets.some(function (m) { return km(m) <= range; }); });
  }
  function continents(state) {
    var a = air(state), have = {};
    if (a) a.routes.forEach(function (r) { var c = continentOf(r.to); if (c) have[c] = true; });
    var reach = reachableContinents();
    return { have: reach.filter(function (c) { return have[c.id]; }), all: reach, missing: reach.filter(function (c) { return !have[c.id]; }) };
  }
  function milestones(state) {
    var a = air(state);
    if (!a) return;
    var hub = World.market(cfg().hub).city;
    if (a.routes.length) {
      var r0 = a.routes[0];
      Timeline.add(state, '🛫', a.name + ' fløy sin første rute: ' + hub + ' – ' + World.market(r0.to).city + '.', { key: 'air-first-route', big: true });
    }
    var long = a.routes.find(function (r) { return r.type === 'long'; });
    if (long) Timeline.add(state, '🌏', a.name + ' åpnet sin første langdistanserute: ' + hub + ' – ' + World.market(long.to).city + '.', { key: 'air-first-long', big: true });
    if (a.totalPax >= cfg().paxMilestone) Timeline.add(state, '🎉', a.name + ' har fløyet ' + Engine.num(cfg().paxMilestone) + ' passasjerer.', { key: 'air-million', big: true });
    var c = continents(state);
    if (c.all.length && !c.missing.length) Timeline.add(state, '🗺️', a.name + ' flyr til alle kontinenter innen rekkevidde fra ' + hub + '.', { key: 'air-continents', big: true });
  }
  function linkStrength(state, sector) { return Group.chainStrength(state, { from: sector }); }
  // Månedsleie for et leid fly: billig i starten, dyrere for hver måned. Egen bank i konsernet gir billigere flyfinansiering.
  function leaseRent(state, p, months) {
    var t = type(p.type), l = cfg().lease;
    var m = months !== undefined ? months : Math.max(0, Math.floor((state.day - p.lease.start) / Config.monthLength));
    return Math.round(t.price * l.rate * (1 + l.growth * m) * (1 - cfg().links.bank * linkStrength(state, 'bank')));
  }
  function leaseProblem(state, id) {
    var a = air(state), t = type(id);
    if (!a) return 'Start flyselskapet først';
    if (!t) return 'Ukjent flytype';
    var first = leaseRent(state, { type: id, lease: { start: state.day } }, 0);
    if (state.money < first) return 'Kassa mangler ' + fmt(first - state.money) + ' til første måned';
    return null;
  }
  function leasePlane(state, id) {
    if (leaseProblem(state, id)) return false;
    var a = air(state), t = type(id), p = newPlane(a, id, state.day, { start: state.day });
    a.planes.push(p);
    recount(a);
    log(state, 'good', '✈️ ' + a.name + ' leier et ' + t.label.toLowerCase() + ' for ' + fmt(leaseRent(state, p, 0)) + ' i måneden (stiger ' +
      Math.round(cfg().lease.growth * 100) + ' % av startleien hver måned). Flåten: ' + fleetText(state) + '.');
    return true;
  }
  function planeValue(state, p) {
    var t = type(p.type), k = cfg().age;
    return p.lease ? 0 : Math.round(t.price * Math.max(k.minValue, cfg().valueShare - k.depreciation * age(state, p)));
  }
  function maintenance(state, p) {
    var t = type(p.type);
    return Math.round(t.maintenance * (1 + cfg().age.maintPerYear * age(state, p)) * (1 - cfg().links.workshop * linkStrength(state, 'verksted')));
  }
  // Flyet som går ut: eid → det eldste (lavest verdi), leid → det med høyest leie.
  function pick(state, id, leased) {
    var a = air(state);
    var list = a ? a.planes.filter(function (p) { return p.type === id && !!p.lease === !!leased; }) : [];
    if (!list.length) return null;
    return list.sort(function (x, y) { return leased ? leaseRent(state, y) - leaseRent(state, x) : x.day - y.day; })[0];
  }
  function removeProblem(state, id, leased) {
    var a = air(state), t = type(id);
    if (!a || !t || !pick(state, id, leased)) return 'Du har ingen ' + (leased ? 'leide ' : 'egne ') + (t ? t.label.toLowerCase() : 'fly');
    if (hoursUsed(state, id) > (a.fleet[id] - 1) * cfg().weekHours + 1e-9) return 'Flyet trengs på rutene. Legg ned en rute eller fly sjeldnere først';
    return null;
  }
  function sellProblem(state, id) { return removeProblem(state, id, false); }
  function sellPlane(state, id) {
    if (sellProblem(state, id)) return 0;
    var a = air(state), t = type(id), p = pick(state, id, false), got = planeValue(state, p);
    a.planes = a.planes.filter(function (x) { return x !== p; });
    recount(a);
    state.money += got;
    log(state, 'info', '✈️ ' + a.name + ' solgte et ' + t.label.toLowerCase() + ' (' + Math.floor(age(state, p)) + ' år) for ' + fmt(got) + '.');
    return got;
  }
  function returnCost(state, id) { var p = pick(state, id, true); return p ? leaseRent(state, p) * cfg().lease.returnMonths : 0; }
  function returnProblem(state, id) {
    var pr = removeProblem(state, id, true);
    if (pr) return pr;
    if (state.money < returnCost(state, id)) return 'Kassa mangler ' + fmt(returnCost(state, id) - state.money);
    return null;
  }
  function returnLease(state, id) {
    if (returnProblem(state, id)) return false;
    var a = air(state), t = type(id), p = pick(state, id, true), cost = returnCost(state, id);
    a.planes = a.planes.filter(function (x) { return x !== p; });
    recount(a);
    a.month.cost += cost;
    book(state, 0, cost);
    log(state, 'info', '✈️ ' + a.name + ' leverte tilbake et leid ' + t.label.toLowerCase() + ' (oppsigelse ' + fmt(cost) + ').');
    return true;
  }
  function fleetText(state) {
    var a = air(state);
    var parts = cfg().types.filter(function (t) { return a.fleet[t.id]; }).map(function (t) { return a.fleet[t.id] + ' ' + t.label.toLowerCase(); });
    return parts.length ? parts.join(', ') : 'ingen fly';
  }
  function planes(state) { var a = air(state); return a ? cfg().types.reduce(function (s, t) { return s + (a.fleet[t.id] || 0); }, 0) : 0; }

  // ---------- Avstand og etterspørsel ----------

  // Retting (fart): avstanden mellom to land endrer seg ikke, så den huskes (nøkkelen tar med koordinatene).
  var distMemo = {};
  function distance(fromId, toId) {
    var a = World.market(fromId), b = World.market(toId);
    var key = fromId + '|' + toId + '|' + a.lat + ',' + a.lon + '|' + b.lat + ',' + b.lon;
    if (distMemo[key] !== undefined) return distMemo[key];
    var R = 6371, rad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return (distMemo[key] = Math.round(2 * R * Math.asin(Math.sqrt(x))));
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
  // Fase 75: sesong, lokale flyselskap, lavprisselskapet og omtale fra mediehuset.
  function season(state) { return cfg().season[Engine.calendar(state.day).month] || 1; }
  function mediaFactor(state) { return 1 + cfg().links.media * linkStrength(state, 'media'); }
  function lccShare(lcc, price) {
    var k = cfg().lcc;
    return Math.max(k.min, Math.min(k.max, k.base + k.slope * (price / lcc.price - 1)));
  }
  // Retting (fart): delen av etterspørselen som ikke avhenger av prisen, regnes én gang når mange priser prøves (bestPrice).
  function demandBase(state, to) {
    return baseDemand(state, to) * season(state) * (1 - World.market(to).competition) * mediaFactor(state);
  }
  function demandWith(state, to, price, base) {
    var f = cfg().fare, ratio = Math.max(f.min, Math.min(f.max, price / fairPrice(to)));
    var a = air(state), rt = a && a.routes.find(function (r) { return r.to === to; });
    var d = base * Math.pow(1 / ratio, f.elasticity);
    if (rt && rt.lcc) d *= 1 - lccShare(rt.lcc, price);
    return d;
  }
  function demand(state, to, price) { return demandWith(state, to, price, demandBase(state, to)); }
  function fuelPrice(state) {
    var a = air(state);
    if (!a) return 1;
    return a.hedge && state.day < a.hedge.until ? a.hedge.rate : a.fuel;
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
    var d = km(to), m = World.market(to), fuel = fuelPrice(state);
    return { fuel: t.fuelPerKm * d * fuel, crew: t.crewPerHour * legHours(t, d), landing: t.landing * t.seats * (m.costLevel + World.market(cfg().hub).costLevel) / 2 };
  }

  // Tall per uke for en rute (eller en plan for en ny rute): passasjerer, seter, belegg, inntekt, kostnad, resultat.
  // base (valgfri) = demandBase for ruta, når den er regnet ut før.
  function week(state, r, base) {
    var t = type(r.type), seats = r.weekly * 2 * t.seats;
    var want = base !== undefined ? demandWith(state, r.to, r.price, base) : demand(state, r.to, r.price);
    var pax = Math.min(seats, want);
    var lc = legCost(state, t, r.to), legs = r.weekly * 2;
    var cost = legs * (lc.fuel + lc.crew + lc.landing);
    var rev = pax * r.price;
    return { pax: pax, seats: seats, load: seats ? pax / seats : 0, rev: rev, cost: cost, profit: rev - cost, fuel: legs * lc.fuel, want: want };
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
    if (!problem && max < 1) problem = 'Flyene av denne typen er fullt booket. Kjøp et til';
    else if (!problem && weekly > max) problem = 'Høyst ' + max + ' avganger i uka med flyene du har';
    var wk = week(state, { to: to, type: t.id, weekly: weekly, price: price });
    return { to: to, type: t.id, weekly: weekly, price: price, max: max, km: km(to), fair: fairPrice(to), week: wk, monthly: Math.round(wk.profit * 30 / 7), problem: problem };
  }
  // Prisen som gir best resultat per uke for en rute (søk i steg på 5 % fra halv til dobbel vanlig pris).
  function bestPrice(state, to, typeId, weekly) {
    var fair = fairPrice(to), best = fair, top = -Infinity, base = demandBase(state, to);
    for (var m = cfg().fare.min; m <= cfg().fare.max + 1e-9; m += 0.05) {
      var p = Math.round(fair * m / 10) * 10, wk = week(state, { to: to, type: typeId, weekly: weekly, price: p }, base);
      if (wk.profit > top + 1e-6) { top = wk.profit; best = p; }
    }
    return best;
  }
  // Fase 126: rutene du ikke har ennå, med forslaget for hver. Først de du kan åpne nå (best resultat først),
  // så de som trenger et annet fly, og til slutt de som er for langt for alle flytypene.
  // kind: 'open' | 'plane' (når fram, men mangler fly eller ledige flytimer) | 'far'.
  function rankDestinations(state) {
    var list = destinations(state).filter(function (d) { return !d.open; });
    list.forEach(function (d) {
      if (!d.types.length) { d.kind = 'far'; d.monthly = null; return; }
      var sg = suggest(state, d.id), p = routePlan(state, d.id, sg.type, sg.weekly, sg.price);
      d.plan = p; d.monthly = p.monthly; d.kind = p.problem ? 'plane' : 'open';
    });
    var order = { open: 0, plane: 1, far: 2 };
    return list.sort(function (a, b) {
      return (order[a.kind] - order[b.kind]) || (a.kind === 'far' ? a.km - b.km : (b.monthly - a.monthly) || (a.km - b.km));
    });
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
    if (a.routes.length > 1 && p.km > 5000) News.add(state, a.name + ' åpner rute til ' + m.city, { icon: '✈️', tag: 'Næringsliv', tone: 'info', market: to });
    milestones(state);   // fase 76: første rute og første langdistanse er store øyeblikk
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
    milestones(state);   // fase 76: en rute som bytter til langdistansefly
    return true;
  }
  // ---------- Fase 103: prisene følger sesongen ----------
  // Hva «Juster alle priser» gjør nå: hver rute til bestPrice. gain = mer per måned før faste kostnader og skatt.
  function pricePlan(state) {
    var a = air(state), changes = [];
    if (a) a.routes.forEach(function (r) {
      var bp = bestPrice(state, r.to, r.type, r.weekly);
      if (bp === r.price) return;
      var now = week(state, r), then = week(state, { to: r.to, type: r.type, weekly: r.weekly, price: bp });
      changes.push({ id: r.id, to: r.to, from: r.price, price: bp, gain: Math.round((then.profit - now.profit) * 30 / 7) });
    });
    return { changes: changes, gain: changes.reduce(function (s, x) { return s + x.gain; }, 0) };
  }
  // Setter alle rutene til den beste prisen. auto = fra den automatiske prisingen ved månedsskiftet (kortere logglinje).
  function priceAll(state, auto) {
    var plan = pricePlan(state);
    if (!plan.changes.length) return plan;
    plan.changes.forEach(function (x) { route(state, x.id).price = x.price; });
    var up = plan.changes.filter(function (x) { return x.price > x.from; }).length, down = plan.changes.length - up;
    var how = (up ? up + ' opp' : '') + (up && down ? ', ' : '') + (down ? down + ' ned' : '');
    if (auto) log(state, 'info', '✈️ Prisene er justert for ' + Config.monthNames[Engine.calendar(state.day).month] + ': ' + how + '.');
    else log(state, 'good', '✈️ Prisene på ' + plan.changes.length + (plan.changes.length === 1 ? ' rute' : ' ruter') + ' er justert (' + how + '), rundt ' + fmt(plan.gain) + ' mer i måneden.');
    return plan;
  }
  // Bryteren: prisene justeres på første dag i hver måned (og med en gang når den slås på).
  function setAutoPrice(state, on) {
    var a = air(state);
    if (!a) return false;
    a.autoPrice = !!on;
    if (on) priceAll(state, true);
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
    Engine.addIncome(state, rev, 'datterselskaper', { cash: false });   // fase 111: kassa får resultatet netto over
    Engine.addCost(state, cost, 'konsern');
    state.month.subRevenue = (state.month.subRevenue || 0) + rev;
    state.month.subCost = (state.month.subCost || 0) + cost;
    state.month.subNet = (state.month.subNet || 0) + net;   // utenfor skatten til hjemmebedriften
  }
  function fixedMonthly(state) {
    var a = air(state);
    if (!a) return 0;
    return cfg().overhead + a.planes.reduce(function (s, p) { return s + maintenance(state, p) + (p.lease ? leaseRent(state, p) : 0); }, 0);
  }
  // Fase 75: andelen av flytimene som faktisk kan flys (fly på bakken trekkes fra).
  function availability(state, id) {
    var a = air(state), used = hoursUsed(state, id);
    if (!a || !used) return 1;
    var up = a.planes.filter(function (p) { return p.type === id && !(p.down > state.day); }).length;
    return Math.min(1, up * cfg().weekHours / used);
  }
  function groundTick(state) {
    var a = air(state), k = cfg().age, r = Investments.dayNoise(state.day, 7450);
    a.planes.forEach(function (p) {
      if (p.down > state.day) return;
      if (r() < k.down * (1 + k.perYear * age(state, p))) {
        p.down = state.day + k.days[0] + Math.floor(r() * (k.days[1] - k.days[0] + 1));
        log(state, 'warn', '✈️ Et ' + type(p.type).label.toLowerCase() + ' (' + Math.floor(age(state, p)) + ' år) står på bakken for reparasjon i ' + (p.down - state.day) + ' dager.');
      }
    });
  }
  // ---------- Fase 75: sikring av drivstoffprisen ----------
  function fuelYear(state) {
    var a = air(state);
    if (!a) return 0;
    return a.routes.reduce(function (s, r) { return s + week(state, r).fuel / fuelPrice(state) * a.fuel; }, 0) * 52;
  }
  function hedgeFee(state) { var k = cfg().fuelHedge; return Math.round(fuelYear(state) * k.days / 360 * k.premium / 1000) * 1000; }
  function hedgeProblem(state) {
    var a = air(state);
    if (!a) return 'Start flyselskapet først';
    if (!a.routes.length) return 'Ingen ruter å sikre';
    if (a.hedge && state.day < a.hedge.until) return 'Allerede sikret';
    if (state.money < hedgeFee(state)) return 'For lite penger i kassa';
    return null;
  }
  function hedgeFuel(state, auto) {
    if (hedgeProblem(state)) return false;
    var a = air(state), fee = hedgeFee(state);
    a.month.cost += fee;
    book(state, 0, fee);
    a.hedge = { rate: a.fuel, from: state.day, until: state.day + cfg().fuelHedge.days, fee: fee, auto: auto !== false };
    log(state, 'info', '🛡️ Drivstoffprisen er sikret i ett år på ' + Math.round(a.fuel * 100) + ' % av normalt (' + fmt(fee) + ').');
    return true;
  }
  function unhedgeFuel(state) {
    var a = air(state);
    if (!a || !a.hedge) return false;
    a.hedge.auto = false;
    return true;
  }
  function hedgeTick(state) {
    var a = air(state), hd = a.hedge;
    if (!hd || state.day < hd.until) return;
    var gain = a.fuel - hd.rate;
    a.hedge = null;
    if (gain > 0.05) log(state, 'good', '🛡️ Sikringen av drivstoffet sparte flyselskapet for en prisøkning på ' + Math.round(gain / hd.rate * 100) + ' %.');
    if (hd.auto && !hedgeFuel(state, true)) log(state, 'warn', '🛡️ Sikringen av drivstoffet gikk ut og ble ikke fornyet.');
  }
  // ---------- Fase 75: lavprisselskapet ----------
  function lccMonthly(state) {
    var a = air(state), k = cfg().lcc, r = Investments.dayNoise(state.day, 7500);
    a.routes.forEach(function (rt) {
      if (!rt.lcc) return;
      var months = (state.day - rt.lcc.since) / Config.monthLength;
      if (months >= k.minMonths && rt.price <= rt.lcc.price * k.match && r() < k.leave) {
        rt.lcc = null;
        log(state, 'good', '✈️ ' + k.name + ' la ned ruten til ' + World.market(rt.to).city + '. De klarte ikke å konkurrere med prisene dine.');
        News.add(state, k.name + ' gir opp ' + World.market(rt.to).city + '-ruten', { icon: '✈️', tag: 'Næringsliv', tone: 'good', market: rt.to });
      }
    });
    if (a.routes.filter(function (x) { return x.lcc; }).length >= k.maxRoutes) return;
    var best = null;
    a.routes.forEach(function (rt) {
      var l = rt.last;
      if (rt.lcc || !l || !l.rev || l.load < k.minLoad || l.profit / l.rev < k.minMargin) return;
      if (!best || l.profit > best.last.profit) best = rt;
    });
    if (best && r() < k.chance) {
      best.lcc = { since: state.day, price: Math.round(fairPrice(best.to) * k.price / 10) * 10 };
      log(state, 'bad', '✈️ Lavprisselskapet ' + k.name + ' starter å fly til ' + World.market(best.to).city + ' for ' + fmt(best.lcc.price) + '. Du mister passasjerer, særlig med høy pris.');
      News.add(state, k.name + ' utfordrer ' + a.name + ' med billigbilletter til ' + World.market(best.to).city, { icon: '✈️', tag: 'Næringsliv', tone: 'bad', market: best.to });
    }
  }
  // ---------- Fase 75: koblinger til konsernet ----------
  // Retting (fart): sammenligner rutene med forrige gang uten å lage en ny tekst for hver kall (to ganger per selskap per dag).
  var routeCache = { state: null, tos: [], map: {} };
  function routeMap(state) {
    var a = air(state), routes = a ? a.routes : [], tos = routeCache.tos, same = routeCache.state === state && tos.length === routes.length;
    for (var i = 0; same && i < routes.length; i++) if (tos[i] !== routes[i].to) same = false;
    if (!same) {
      var map = {};
      routes.forEach(function (r) { map[r.to] = true; });
      routeCache = { state: state, tos: routes.map(function (r) { return r.to; }), map: map };
    }
    return routeCache.map;
  }
  // Datterselskaper i land du flyr til: litt mer omsetning (hoteller mer) og litt lavere kostnader.
  function subFactor(state, sub) {
    if (!state.airline || !routeMap(state)[sub.market]) return 1;
    var l = cfg().links;
    return (1 + l.routeRevenue) * (sub.sector === 'hotell' ? 1 + l.hotel : 1);
  }
  function costFactor(state, sub) {
    if (!state.airline || !routeMap(state)[sub.market]) return 1;
    return 1 - cfg().links.routeCost;
  }
  // Til visningen: hva konsernet og flyselskapet gir hverandre.
  function links(state) {
    var l = cfg().links, rm = routeMap(state);
    var served = state.subsidiaries.filter(function (s) { return rm[s.market]; });
    var hotels = served.filter(function (s) { return s.sector === 'hotell'; }).length;
    return [
      { id: 'routes', icon: '🌍', label: 'Datterselskaper med rute til landet', active: served.length > 0,
        text: served.length + (served.length === 1 ? ' selskap' : ' selskaper') + ' får +' + Math.round(l.routeRevenue * 100) + ' % omsetning og −' + Math.round(l.routeCost * 100) + ' % varekostnad' },
      { id: 'hotel', icon: '🏨', label: 'Hotell', active: hotels > 0, text: hotels ? hotels + (hotels === 1 ? ' hotell' : ' hoteller') + ' i landene du flyr til får +' + Math.round(l.hotel * 100) + ' % gjester' : 'Hoteller i landene du flyr til får flere gjester' },
      { id: 'workshop', icon: '🔧', label: 'Verksted', active: linkStrength(state, 'verksted') > 0, text: 'Vedlikeholdet blir opptil ' + Math.round(l.workshop * 100) + ' % billigere (nå −' + Math.round(l.workshop * linkStrength(state, 'verksted') * 100) + ' %)' },
      { id: 'bank', icon: '🏦', label: 'Bank', active: linkStrength(state, 'bank') > 0, text: 'Leie av fly blir opptil ' + Math.round(l.bank * 100) + ' % billigere (nå −' + Math.round(l.bank * linkStrength(state, 'bank') * 100) + ' %)' },
      { id: 'media', icon: '📰', label: 'Media', active: linkStrength(state, 'media') > 0, text: 'Bedre omtale gir opptil ' + Math.round(l.media * 100) + ' % flere passasjerer (nå +' + Math.round(l.media * linkStrength(state, 'media') * 100) + ' %)' }
    ];
  }
  function tick(state) {
    var a = air(state);
    if (!a) return;
    var f = cfg().fuel, r = Investments.dayNoise(state.day, 7400);
    a.fuel = Math.max(f.min, Math.min(f.max, a.fuel + (1 - a.fuel) * f.pull + (r() - 0.5) * f.swing));
    groundTick(state);   // fase 75
    if (a.autoPrice && Engine.calendar(state.day).dayOfMonth === 1) priceAll(state, true);   // fase 103: ny måned, ny sesong
    hedgeTick(state);
    var avail = {};
    cfg().types.forEach(function (t) { avail[t.id] = availability(state, t.id); });
    var rev = 0, cost = 0;
    a.routes.forEach(function (rt) {
      var wk = week(state, rt), d = avail[rt.type] / 7;   // fly på bakken: færre avganger den dagen
      rt.month.rev += wk.rev * d; rt.month.cost += wk.cost * d; rt.month.pax += wk.pax * d; rt.month.seats += wk.seats * d;
      rev += wk.rev * d; cost += wk.cost * d;
      a.month.pax += wk.pax * d; a.month.seats += wk.seats * d;
    });
    // Fase 102: dagens tall hører til måneden som slutter i dag, og de faste kostnadene føres bare én gang
    // (før ble de også lagt i neste måneds kostnader, så «forrige måned» viste dem to ganger).
    a.month.rev += rev; a.month.cost += cost;
    var fixed = state.day % Config.monthLength === 0 ? monthEnd(state) : 0;
    if (rev || cost || fixed) book(state, rev, cost + fixed);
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
    milestones(state);   // fase 76
    a.history.push({ day: state.day, pax: a.last.pax, load: Math.round(a.last.load * 1000) / 1000, profit: a.last.profit });
    if (a.history.length > cfg().history) a.history.shift();
    a.month = emptyMonth();
    lccMonthly(state);   // fase 75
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
  // Fase 102: hver rute nå (sesong, drivstoff og pris i dag), regnet som forrige måned i monthEnd:
  // per måned, med en andel av de faste kostnadene etter setene. own = før faste kostnader.
  // best/bestOwn = med den beste prisen (bestPrice). losing = taper penger på egne kostnader (drivstoff, mannskap,
  // landing) også ved den beste prisen. Da hjelper ikke prisen: færre avganger, et annet fly eller legg ned.
  function routesNow(state) {
    var a = air(state);
    if (!a) return {};
    var wks = a.routes.map(function (r) { return week(state, r); }), fixed = fixedMonthly(state);
    var seats = wks.reduce(function (s, x) { return s + x.seats; }, 0), k = 30 / 7, out = {};
    a.routes.forEach(function (r, i) {
      var wk = wks[i], fx = seats ? fixed * wk.seats / seats : 0, bp = bestPrice(state, r.to, r.type, r.weekly);
      var bw = bp === r.price ? wk : week(state, { to: r.to, type: r.type, weekly: r.weekly, price: bp });
      out[r.id] = { load: wk.load, pax: Math.round(wk.pax * k), own: Math.round(wk.profit * k), fixed: Math.round(fx), profit: Math.round(wk.profit * k - fx),
        best: bp, bestOwn: Math.round(bw.profit * k), losing: bw.profit < 0 };
    });
    return out;
  }
  // Fase 118: det spillet bør si fra om (varsel og råd). routesNow og pricePlan er tunge (mange prøvepriser per rute),
  // så svaret mellomlagres per spill til måneden (sesongen) eller planen endres. Drivstoffprisen endrer seg litt hver dag
  // og er ikke med i nøkkelen. Ikke i state.
  var troubleCache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function troubleKey(state, a) {
    var cal = Engine.calendar(state.day);
    return [cal.year, cal.month, state.subsidiaries.length, a.hedge ? a.hedge.rate : '', a.autoPrice ? 1 : 0, a.last ? a.last.day : '',
      a.routes.map(function (r) { return r.id + ':' + r.type + ':' + r.weekly + ':' + r.price + ':' + (r.lcc ? r.lcc.price : ''); }).join(',')].join('|');
  }
  // Snittet per måned over et helt år (sesongen), med den beste prisen hver måned: egne kostnader, uten de faste.
  function yearOwn(state, r, weekly) {
    var day = state.day, sum = 0, ml = Config.monthLength;
    try {
      for (var m = 0; m < 12; m++) {
        state.day = (Engine.calendar(day).year - 1) * 12 * ml + m * ml + 15;
        var bp = bestPrice(state, r.to, r.type, weekly);
        sum += week(state, { to: r.to, type: r.type, weekly: weekly, price: bp }).profit * 30 / 7;
      }
    } finally { state.day = day; }
    return sum / 12;
  }
  // losing = ruter som taper på egne kostnader ved alle priser, også over et helt år (en rute som bare taper i
  // lavsesongen, er ikke med), med fix = færre avganger som gir overskudd over året ({ weekly, profit } per måned
  // før faste kostnader). loss = underskuddet forrige måned (0 uten), priceGain/priceChanges = «Juster alle priser» nå.
  function trouble(state) {
    var a = air(state);
    if (!a) return null;
    var key = troubleKey(state, a), hit = troubleCache && troubleCache.get(state);
    if (hit && hit.key === key) return hit.val;
    var now = routesNow(state), losing = [];
    a.routes.forEach(function (r) {
      var x = now[r.id];
      if (!x || !x.losing) return;
      var year = yearOwn(state, r, r.weekly);
      if (year >= 0) return;
      var fix = null;
      for (var wk = r.weekly - 1; wk >= 1; wk--) {
        var p = yearOwn(state, r, wk);
        if (p > 0 && (!fix || p > fix.profit)) fix = { weekly: wk, profit: Math.round(p) };
      }
      losing.push({ id: r.id, to: r.to, weekly: r.weekly, own: x.own, year: Math.round(year), fix: fix });
    });
    var plan = pricePlan(state);
    var val = { losing: losing, loss: a.last && a.last.profit < 0 ? a.last.profit : 0, priceGain: plan.gain, priceChanges: plan.changes.length, autoPrice: !!a.autoPrice };
    if (troubleCache) troubleCache.set(state, { key: key, val: val });
    return val;
  }
  function assetValue(state) {
    var a = air(state);
    if (!a) return 0;
    return a.planes.reduce(function (s, p) { return s + planeValue(state, p); }, 0);   // fase 75: leide fly er ikke dine, og verdien faller med alderen
  }
  function prestige(state) {
    var a = air(state), p = cfg().prestige;
    return a ? Math.min(p.max, a.routes.length * p.perRoute) : 0;
  }

  return {
    ensure: ensure, air: air, type: type, countries: countries, name: name, startProblem: startProblem, start: start,
    fleetCount: fleetCount, buyProblem: buyProblem, buyPlane: buyPlane, sellProblem: sellProblem, sellPlane: sellPlane, fleetText: fleetText, planes: planes,
    distance: distance, km: km, fairPrice: fairPrice, baseDemand: baseDemand, demand: demand, routeHours: routeHours, hoursUsed: hoursUsed, hoursFree: hoursFree,
    maxWeekly: maxWeekly, legCost: legCost, week: week, destinations: destinations, rankDestinations: rankDestinations, bestType: bestType, routePlan: routePlan, bestPrice: bestPrice, suggest: suggest, openRoute: openRoute, route: route,
    pricePlan: pricePlan, priceAll: priceAll, setAutoPrice: setAutoPrice, routesNow: routesNow, trouble: trouble, changePlan: changePlan, setRoute: setRoute, closeRoute: closeRoute, tick: tick, fixedMonthly: fixedMonthly, figures: figures, assetValue: assetValue, prestige: prestige,
    // Fase 75
    upgrade: upgrade, age: age, leaseRent: leaseRent, leaseProblem: leaseProblem, leasePlane: leasePlane, planeValue: planeValue, maintenance: maintenance,
    returnCost: returnCost, returnProblem: returnProblem, returnLease: returnLease, season: season, lccShare: lccShare, fuelPrice: fuelPrice,
    availability: availability, hedgeFee: hedgeFee, hedgeProblem: hedgeProblem, hedgeFuel: hedgeFuel, unhedgeFuel: unhedgeFuel,
    subFactor: subFactor, costFactor: costFactor, links: links, linkStrength: linkStrength, lccMonthly: lccMonthly,
    // Fase 76
    registration: registration, plane: plane, planeLabel: planeLabel, nameSuggestions: nameSuggestions, nameProblem: nameProblem, namePlane: namePlane,
    assignments: assignments, fleetList: fleetList, continents: continents, milestones: milestones
  };
})();
// Fase 144: faktorene modulen melder inn (Engine.addFactor)
Engine.addFactor('subRevenue', 'airline', Airline.subFactor, { order: 150, label: 'Flyrute til landet' });   // fase 75
Engine.addFactor('subVarCost', 'airline', Airline.costFactor, { order: 40, label: 'Flyrute til landet' });
