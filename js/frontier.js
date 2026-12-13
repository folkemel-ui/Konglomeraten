// Fase 38: romselskapet utvides – satellitter med oppgaver, asteroidegruver, solkraft fra rommet,
// månebyen og romteknologi tilbake til konsernet. Ren logikk. Mars ligger i space.js (versjon 6–8).
// state.space.frontier = {
//   asteroids: { probes: [{ daysLeft }], targets: [{ id, name, size }], ships: [{ daysLeft, target }], price, mined, earned, lost, nextId },
//   solar: { plants, daysLeft },
//   city: { built: { lab, helium, turist }, building: { id, daysLeft } | null, name }
// }
// Satellittenes oppgaver ligger i state.space.ventures.roles (SpaceBiz). Tilfeldighet: Investments.dayNoise(dag, 1950).
var Frontier = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.space.frontier; }
  function fr(state) {
    var s = state.space;
    if (!s.frontier) s.frontier = {};
    var f = s.frontier;
    if (!f.asteroids) f.asteroids = { probes: [], targets: [], ships: [], price: 1, mined: 0, earned: 0, lost: 0, nextId: 1 };
    if (!f.solar) f.solar = { plants: 0, daysLeft: 0 };
    if (!f.city) f.city = { built: {}, building: null, name: null };
    return f;
  }
  function on(state) { return !!(state.space && Space.founded(state)); }
  function unlocked(state, kind) {
    if (!on(state)) return false;
    if (kind === 'city') return SpaceBiz.baseDone(state);
    return Space.reached(state, cfg()[kind].needs);
  }
  function needsText(kind) {
    if (kind === 'city') return 'Krever en ferdig månebase.';
    var v = Space.versionById(cfg()[kind].needs);
    return 'Krever at ' + Space.the(v) + ' er skutt opp.';
  }

  // ---------- Satellittene: oppgaver ----------
  function roles(state) { return SpaceBiz.state(state).roles; }
  function roleBonus(state, role) {
    var r = cfg().roles[role];
    return Math.min(r.max, (roles(state)[role] || 0) * r.per);
  }
  // Ganges med omsetningen til et datterselskap.
  function subFactor(state, sub) {
    if (!on(state)) return 1;
    var f = 1, rs = cfg().roles;
    Object.keys(rs).forEach(function (id) { if (rs[id].sectors.indexOf(sub.sector) >= 0) f *= 1 + roleBonus(state, id); });
    return f * techFactor(state, sub.sector);
  }

  // ---------- Asteroider ----------
  function ast(state) { return fr(state).asteroids; }
  function price(state) { return ast(state).price; }
  // Hva en last er verdt hvis den selges nå (før prisen faller av salget).
  function saleValue(state, tons) {
    var c = cfg().asteroids, p = ast(state).price, sum = 0;
    // Prisen faller mens du selger: snittet av prisen før og etter.
    var after = Math.max(c.minPrice, p - tons * c.impact);
    sum = tons * c.unitPrice * (p + after) / 2;
    return Math.round(sum);
  }

  // ---------- Solkraft ----------
  function solar(state) { return fr(state).solar; }
  function solarIncome(state) { return on(state) ? solar(state).plants * cfg().solar.income : 0; }
  // Varekostnaden for energiselskapene (ganges med).
  function costFactor(state, sub) {
    if (!on(state) || cfg().solar.sectors.indexOf(sub.sector) < 0) return 1;
    return Math.max(0.5, 1 - solar(state).plants * cfg().solar.costCut);
  }

  // ---------- Månebyen ----------
  function city(state) { return fr(state).city; }
  function extra(id) { return cfg().city.extras.find(function (e) { return e.id === id; }); }
  function has(state, id) { return on(state) && !!city(state).built[id]; }
  function cityDone(state) { return on(state) && cfg().city.extras.every(function (e) { return city(state).built[e.id]; }); }
  function cityIncome(state) {
    if (!on(state)) return 0;
    return cfg().city.extras.reduce(function (s, e) { return s + (city(state).built[e.id] ? (e.income || 0) : 0); }, 0);
  }
  function qualityBonus(state) { return has(state, 'lab') ? extra('lab').quality : 0; }
  function valueBonus(state) { return cityDone(state) ? cfg().city.value : 0; }
  function cityName(state) {
    var n = (state.person && state.person.name) || state.business.name;
    var parts = String(n).trim().split(/\s+/);
    return 'Nye ' + parts[parts.length - 1];
  }

  // ---------- Romteknologi tilbake til konsernet ----------
  function techPoints(state) {
    if (!on(state)) return 0;
    var p = Space.doneVersions(state).reduce(function (s, v) { return s + (v.tech || 1); }, 0);
    return p + (has(state, 'lab') ? extra('lab').tech : 0);
  }
  function techLevel(state) { return Math.min(cfg().tech.maxLevel, Math.floor(techPoints(state) / cfg().tech.per)); }
  function techFactor(state, sector) {
    var t = cfg().tech, lv = techLevel(state);
    if (!lv) return 1;
    return t.areas.some(function (a) { return a.sectors.indexOf(sector) >= 0; }) ? 1 + lv * t.step : 1;
  }
  // Patenter du kan søke på (brukes av Patents.candidates).
  function patentCandidates(state) {
    var t = cfg().tech, lv = techLevel(state), out = [];
    t.areas.forEach(function (a) {
      for (var l = 1; l <= lv; l++) {
        var key = 'space:' + a.id + ':' + l;
        if (state.patents && state.patents.some(function (p) { return p.key === key; })) continue;
        out.push({ key: key, kind: 'space', sectors: a.sectors.slice(), icon: a.icon, label: 'Romteknologi: ' + a.label.toLowerCase() + ' nivå ' + l,
          fee: t.patentFee * l, income: Math.round(t.patentIncome * l * (a.licenseBoost || 1)) });
      }
    });
    return out;
  }

  // Sum per måned (til visning og inntekt).
  function monthlyIncome(state) { return solarIncome(state) + cityIncome(state); }

  // ---------- Hva som hindrer en handling ----------
  function problem(state, action, arg) {
    var c = cfg(), f;
    if (!on(state)) return 'Start romselskapet først.';
    f = fr(state);
    if (action === 'probe') {
      if (!unlocked(state, 'asteroids')) return needsText('asteroids');
      if (f.asteroids.probes.length >= c.asteroids.probe.max) return 'Høyst ' + c.asteroids.probe.max + ' sonder ute samtidig.';
      if (state.money < c.asteroids.probe.cost) return 'Krever ' + fmt(c.asteroids.probe.cost) + ' i kassa.';
      return null;
    }
    if (action === 'mine') {
      if (!unlocked(state, 'asteroids')) return needsText('asteroids');
      var t = f.asteroids.targets.find(function (x) { return x.id === +arg; });
      if (!t) return 'Finn en asteroide med en sonde først.';
      if (f.asteroids.ships.some(function (s) { return s.target.id === t.id; })) return 'Et gruveskip er allerede på vei dit.';
      if (f.asteroids.ships.length >= c.asteroids.ship.max) return 'Høyst ' + c.asteroids.ship.max + ' gruveskip ute samtidig.';
      if (state.money < c.asteroids.ship.cost) return 'Krever ' + fmt(c.asteroids.ship.cost) + ' i kassa.';
      return null;
    }
    if (action === 'solar') {
      if (!unlocked(state, 'solar')) return needsText('solar');
      if (f.solar.plants >= c.solar.max) return 'Du har alle ' + c.solar.max + ' kraftverkene.';
      if (f.solar.daysLeft > 0) return 'Et kraftverk bygges allerede.';
      if (state.money < c.solar.cost) return 'Krever ' + fmt(c.solar.cost) + ' i kassa.';
      return null;
    }
    if (action === 'city') {
      if (!unlocked(state, 'city')) return needsText('city');
      var e = extra(arg);
      if (!e) return 'Ukjent bygg.';
      if (f.city.built[e.id]) return e.label + ' er ferdig.';
      if (f.city.building) return 'Noe bygges allerede på månen.';
      if (state.money < e.cost) return 'Krever ' + fmt(e.cost) + ' i kassa.';
      return null;
    }
    return 'Ukjent handling.';
  }

  function pay(state, amount) {
    state.money -= amount;
    Engine.addInvest(state, amount);   // fase 70
  }

  function act(state, action, arg) {
    if (problem(state, action, arg)) return false;
    var c = cfg(), f = fr(state);
    if (action === 'probe') {
      pay(state, c.asteroids.probe.cost);
      f.asteroids.probes.push({ daysLeft: c.asteroids.probe.days });
      Engine.log(state, 'info', '🔭 En sonde er sendt ut for å lete etter asteroider med metall (' + c.asteroids.probe.days + ' dager).');
    } else if (action === 'mine') {
      var t = f.asteroids.targets.find(function (x) { return x.id === +arg; });
      pay(state, c.asteroids.ship.cost);
      f.asteroids.ships.push({ daysLeft: c.asteroids.ship.days, target: t });
      f.asteroids.targets = f.asteroids.targets.filter(function (x) { return x !== t; });
      Engine.log(state, 'info', '⛏️ Et gruveskip er på vei til ' + t.name + ' (' + c.asteroids.ship.days + ' dager tur–retur).');
    } else if (action === 'solar') {
      pay(state, c.solar.cost);
      f.solar.daysLeft = c.solar.days;
      Engine.log(state, 'info', '☀️ Et solkraftverk i bane bygges (' + c.solar.days + ' dager).');
    } else if (action === 'city') {
      var e = extra(arg);
      pay(state, e.cost);
      f.city.building = { id: e.id, daysLeft: e.days };
      Engine.log(state, 'info', '🌕 Byggingen av ' + e.label.toLowerCase() + ' på månen har startet (' + e.days + ' dager).');
    }
    return true;
  }

  function addIncome(state, amount) { Engine.addIncome(state, amount, 'romfart'); }   // fase 111

  // Hver dag fra SpaceBiz.tick.
  function tick(state) {
    if (!on(state)) return;
    var c = cfg(), f = fr(state), a = f.asteroids;
    var noise = null;
    function n() { if (!noise) noise = Investments.dayNoise(state.day, 1950); return noise(); }
    // Sonder kommer hjem
    a.probes.forEach(function (p) { p.daysLeft -= 1; });
    a.probes.filter(function (p) { return p.daysLeft <= 0; }).forEach(function () {
      if (n() < c.asteroids.probe.find) {
        var size = Math.round(c.asteroids.size[0] + n() * (c.asteroids.size[1] - c.asteroids.size[0]));
        var name = c.asteroids.names[(a.nextId - 1) % c.asteroids.names.length] + (a.nextId > c.asteroids.names.length ? ' ' + Math.ceil(a.nextId / c.asteroids.names.length) : '');
        a.targets.push({ id: a.nextId++, name: name, size: size });
        Engine.log(state, 'good', '🔭 Sonden fant asteroiden ' + name + ' med omtrent ' + size + ' tonn metall. Send et gruveskip!');
      } else {
        Engine.log(state, 'info', '🔭 Sonden kom tilbake uten å finne noe verdt å hente.');
      }
    });
    a.probes = a.probes.filter(function (p) { return p.daysLeft > 0; });
    // Gruveskip kommer hjem
    a.ships.forEach(function (s) { s.daysLeft -= 1; });
    a.ships.filter(function (s) { return s.daysLeft <= 0; }).forEach(function (s) {
      if (n() < c.asteroids.ship.loss) {
        a.lost += 1;
        Engine.log(state, 'bad', '💥 Gruveskipet fra ' + s.target.name + ' ble borte på hjemveien. Lasten er tapt.');
        return;
      }
      var tons = Math.round(s.target.size * (c.asteroids.yield[0] + n() * (c.asteroids.yield[1] - c.asteroids.yield[0])));
      var value = saleValue(state, tons);
      a.price = Math.max(c.asteroids.minPrice, a.price - tons * c.asteroids.impact);
      a.mined += tons;
      a.earned += value;
      addIncome(state, value);
      Records.note(state, 'asteroid', value, s.target.name + ', ' + tons + ' tonn');
      Engine.log(state, 'good', '⛏️ Gruveskipet kom hjem fra ' + s.target.name + ' med ' + tons + ' tonn metall, solgt for ' + fmt(value) +
        '. Metallprisen er nå ' + Math.round(a.price * 100) + ' % av normalt.');
    });
    a.ships = a.ships.filter(function (s) { return s.daysLeft > 0; });
    // Solkraft bygges
    if (f.solar.daysLeft > 0) {
      f.solar.daysLeft -= 1;
      if (f.solar.daysLeft <= 0) {
        f.solar.plants += 1;
        Engine.log(state, 'good', '☀️ Solkraftverk nummer ' + f.solar.plants + ' sender strøm ned til jorda. Energiselskapene i konsernet får billigere drift.');
      }
    }
    // Månebyen bygges
    var b = f.city.building;
    if (b) {
      b.daysLeft -= 1;
      if (b.daysLeft <= 0) {
        var e = extra(b.id);
        f.city.built[b.id] = state.day;
        f.city.building = null;
        Engine.log(state, 'good', e.icon + ' ' + e.label + ' på månen er ferdig. ' + e.text);
        if (cityDone(state) && !f.city.name) {
          f.city.name = cityName(state);
          Marketing.changeReputation(state, c.city.rep);
          Personal.changeRep(state, Math.round(c.city.rep / 2));
          Timeline.add(state, '🏙️', 'Månebyen ' + f.city.name + ' ble grunnlagt.', { key: 'mooncity', big: true });
          Engine.log(state, 'good', '🏙️ Månebasen er blitt en by: ' + f.city.name + '! Selskapsverdien øker med ' + Math.round(c.city.value * 100) + ' %.');
        }
      }
    }
    var income = monthlyIncome(state) / Config.monthLength;
    if (income > 0) addIncome(state, income);
    // Metallprisen henter seg inn igjen
    if (state.day % Config.monthLength === 0 && a.price < 1) a.price = Math.min(1, a.price + (1 - a.price) * c.asteroids.recover);
  }

  // Verdien av det som er på vei (til visningen).
  function summary(state) {
    if (!on(state)) return null;
    var f = fr(state);
    return { probes: f.asteroids.probes.length, ships: f.asteroids.ships.length, targets: f.asteroids.targets.length,
      plants: f.solar.plants, city: f.city.name, extras: Object.keys(f.city.built).length, tech: techLevel(state) };
  }

  return {
    state: fr, unlocked: unlocked, needsText: needsText, roleBonus: roleBonus, subFactor: subFactor,
    price: price, saleValue: saleValue, solarIncome: solarIncome, costFactor: costFactor,
    extra: extra, has: has, cityDone: cityDone, cityIncome: cityIncome, cityName: cityName, qualityBonus: qualityBonus, valueBonus: valueBonus,
    techPoints: techPoints, techLevel: techLevel, techFactor: techFactor, patentCandidates: patentCandidates,
    monthlyIncome: monthlyIncome, problem: problem, act: act, tick: tick, summary: summary
  };
})();
// Fase 144: faktorene modulen melder inn (Engine.addFactor)
Engine.addFactor('subRevenue', 'frontier', Frontier.subFactor, { order: 130, label: 'Satellitter og romteknologi' });   // fase 38
Engine.addFactor('subVarCost', 'solar', Frontier.costFactor, { order: 30, label: 'Solkraft fra rommet' });
