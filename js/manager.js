// Daglig leder for hjemmebedriften (fase 14). Ren logikk.
// state.business.manager = null | { name, hiredDay, hours: { production, sales, admin } }
// Lederen jobber selv (Config.manager.hours), fordeler timene sine hver dag dit de gir mest,
// prøver seg fram med prisen uke for uke (fase 80), og holder produksjon og innkjøp på automatikk. Dine egne timer i
// hjemmebedriften kan da settes til null, så du får tid til konsernet og familien.
var Manager = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.manager; }
  function get(state) { return state.business.manager || null; }
  function has(state) { return !!get(state); }

  function salary(state) {
    return cfg().salaryBase + cfg().salaryPerOutlet * Math.max(0, state.business.outlets - 1);
  }

  // Timer lederen bidrar med i en rolle (brukes av Engine.totalHours).
  function hours(state, role) {
    var m = get(state);
    return m && m.hours ? (m.hours[role] || 0) * cfg().efficiency : 0;
  }

  function problem(state, action) {
    if (action === 'hire') {
      if (has(state)) return 'Du har allerede en daglig leder.';
      if (state.money < salary(state)) return 'Krever minst én månedslønn (' + fmt(salary(state)) + ') i kassa.';
      return null;
    }
    if (action === 'fire') return has(state) ? null : 'Du har ingen daglig leder.';
    return 'Ukjent handling.';
  }

  function hire(state, rand) {
    if (problem(state, 'hire')) return false;
    rand = rand || Math.random;
    var names = cfg().names;
    state.business.manager = { name: names[Math.floor(rand() * names.length)], hiredDay: state.day,
      hours: { production: 0, sales: 0, admin: 0 } };
    // Dine egne timer i hjemmebedriften blir frigjort – lederen tar over.
    state.hours = { production: 0, sales: 0, admin: 0 };
    state.business.autoProduction = true;
    Supply.setAuto(state, true);
    plan(state);
    tunePrice(state);   // et første grovt anslag; deretter prøver lederen seg fram (fase 80)
    Engine.log(state, 'good', '👔 ' + state.business.manager.name + ' er ansatt som daglig leder (' + fmt(salary(state)) +
      '/mnd) og styrer pris, produksjon, innkjøp og timene i ' + state.business.name + '.');
    return true;
  }

  function fire(state) {
    if (problem(state, 'fire')) return false;
    var m = get(state), name = m.name;
    // Lønn for dagene siden siste lønningsdag, som for andre ansatte.
    var start = Math.max(m.hiredDay, state.day - ((state.day - 1) % Config.monthLength));
    var owed = Math.round(salary(state) * (state.day - start + 1) / Config.monthLength);
    if (owed > 0) {
      Engine.addBill(state, 'salary', 'Sluttlønn til daglig leder', owed, state.day + 7);
      Engine.addCost(state, owed, 'lonn');
    }
    state.business.manager = null;
    Engine.log(state, 'warn', name + ' har sluttet som daglig leder. Nå styrer du ' + state.business.name + ' selv igjen. Husk å fordele timene dine.');
    return true;
  }

  // ---------- Hva lederen regner på ----------

  // Forventet bruttofortjeneste per dag: solgt (begrenset av kunder, kapasitet og lager) x margin.
  // scale (valgfri) ganger kundene, så regnestykket kan bruke ukas snitt i stedet for akkurat i dag.
  function dayValue(state, scale) {
    var sup = Supply.supplier(state, state.supply.supplierId);
    var supplyLimit = Supply.capacity(state) / (sup.leadDays + Config.supply.safetyDays + 1);
    var sold = Math.min(Engine.expectedDemand(state) * (scale || 1), Engine.capacity(state), supplyLimit);
    return sold * (state.business.price - Engine.unitCost(state));
  }

  // Fordel lederens timer: nok til papirarbeidet, resten mellom produksjon og salg der det gir mest.
  function plan(state) {
    var m = get(state);
    if (!m) return;
    var total = cfg().hours, eff = cfg().efficiency;
    m.hours = { production: 0, sales: 0, admin: 0 };
    var gap = Engine.adminNeeded(state) - Engine.totalHours(state, 'admin');
    if (state.adminBacklog > 0) gap += 1;
    m.hours.admin = Math.min(total, Math.max(0, Math.ceil(gap / eff)));
    var rest = total - m.hours.admin;
    var best = 0, bestV = -Infinity;
    for (var p = 0; p <= rest; p++) {
      m.hours.production = p; m.hours.sales = rest - p;
      var v = dayValue(state);
      if (v > bestV + 0.01) { bestV = v; best = p; }
    }
    m.hours.production = best;
    m.hours.sales = rest - best;
  }

  // Pris: prøv litt lavere og litt høyere, og velg det som gir mest.
  function tunePrice(state) {
    var biz = state.business, price = biz.price, best = price, bestV = dayValue(state);
    cfg().priceSteps.forEach(function (f) {
      var p = Math.max(1, Math.round(price * f));
      biz.price = p;
      var v = dayValue(state);
      biz.price = price;
      if (v > bestV * 1.01) { bestV = v; best = p; }
    });
    if (best !== price) Engine.setPrice(state, best);
  }

  // Kjøres først hver dag fra Engine.tick.
  function tick(state) {
    var m = get(state);
    if (!m) return;
    state.business.autoProduction = true;
    Supply.setAuto(state, true);
    plan(state);
    if (state.day % Config.monthLength === 0) {
      // Bare dagene lederen har jobbet denne måneden.
      var worked = state.day - Math.max(state.day - Config.monthLength + 1, m.hiredDay) + 1;
      var pay = Math.round(salary(state) * worked / Config.monthLength);
      Engine.addBill(state, 'salary', 'Lønn til daglig leder', pay, state.day);
      Engine.addCost(state, pay, 'lonn');
    }
  }

  // ---------- Fase 80: lederen prøver seg fram med prisen ----------
  function tc() { return cfg().trial; }
  function pricing(m, state) {
    if (!m.pricing) m.pricing = { phase: 'base', price: state.business.price, dir: 1, acc: null, base: null, misses: 0, rest: 0, memory: [], lesson: null };
    return m.pricing;
  }
  // Langt unna: regnestykket ser en pris i farSteps × dagens som gir minst farGain mer per dag. Gir den prisen, ellers null.
  // (Ikke målt mot «vanlig pris» – sent i spillet kan kundene ville betale mange ganger det, se lagringen fra år 45.)
  // Retting: regnestykket bruker ukas snitt (week.cond = kundene regnestykket ventet ved prisen, snitt over uka),
  // ikke bare i dag. Ellers ser en helgedag (0,6 av kundene) ut som at prisen bør ned, og en travel ukedag som at den bør opp.
  function farOff(state, week) {
    var biz = state.business, price = biz.price, today = Engine.expectedDemand(state);
    var scale = week && week.cond > 0 && today > 0 ? week.cond / today : 1;
    var now = dayValue(state, scale), best = null, bestV = Math.max(0, now) * (1 + tc().farGain) + 1;
    tc().farSteps.forEach(function (f) {
      var p = Math.max(1, Math.min(tc().maxPrice, Math.round(price * f)));
      biz.price = p;
      var v = dayValue(state, scale);
      if (v > bestV) { bestV = v; best = p; }
    });
    biz.price = price;
    return best;
  }
  // Neste pris å prøve: ett steg i retningen, innenfor 1–maxPrice. På taket (eller gulvet) prøves den andre veien.
  function nextTrial(pr) {
    var k = tc();
    for (var tries = 0; tries < 2; tries++) {
      var next = Math.round(pr.price * (1 + pr.dir * k.step));
      if (next === pr.price) next = pr.price + pr.dir;
      next = Math.max(1, Math.min(k.maxPrice, next));
      if (next !== pr.price) return next;
      pr.dir = -pr.dir;
    }
    return null;
  }
  function newAcc() { return { days: 0, customers: 0, sold: 0, profit: 0, cond: 0, condDays: 0 }; }
  // cond er snittet over dagene som har det (en måling fra en eldre lagring mangler det de første dagene; 0 = ukjent).
  function avg(a) {
    return { customers: a.customers / a.days, sold: a.sold / a.days, profit: a.profit / a.days, days: a.days, cond: a.condDays ? a.cond / a.condDays : 0 };
  }
  // Retting: kundene regnestykket venter ved en fast pris i dag. Forholdet mellom to uker er det som endret seg
  // uten prisen (hendelser, sesong, konkurrenter), så testuka kan sammenlignes med målingen på like vilkår.
  function demandAt(state, price) {
    var biz = state.business, old = biz.price;
    biz.price = price;
    var d = Engine.expectedDemand(state);
    biz.price = old;
    return d;
  }
  // Testuka regnet om til vilkårene i målingen (bare kundene og fortjenesten; det som ble solgt, er begrenset av kapasiteten).
  function sameTerms(r, base) {
    var f = base.cond > 0 && r.cond > 0 ? base.cond / r.cond : 1;
    if (Math.abs(f - 1) < 0.02) return r;
    return { customers: r.customers * f, sold: r.sold, profit: r.profit * f, days: r.days, cond: base.cond, adjusted: f };
  }
  function remember(pr, price, r) {
    var e = pr.memory.find(function (x) { return x.price === price; });
    if (!e) { e = { price: price, customers: 0, profit: 0, days: 0 }; pr.memory.push(e); }
    var n = e.days + r.days;
    e.customers = (e.customers * e.days + r.customers * r.days) / n;
    e.profit = (e.profit * e.days + r.profit * r.days) / n;
    e.days = n;
    pr.memory.sort(function (a, b) { return a.price - b.price; });
    while (pr.memory.length > tc().memory) {   // glem prisen lengst unna dagens
      var far = pr.memory.reduce(function (w, x) { return Math.abs(x.price - pr.price) > Math.abs(w.price - pr.price) ? x : w; });
      pr.memory.splice(pr.memory.indexOf(far), 1);
    }
  }
  function kr(n) { return Engine.num(Math.round(n)) + ' kr'; }
  function signedKr(n) { return (n >= 0 ? '+' : '−') + kr(Math.abs(n)); }
  function customersText(d) {
    var n = Math.round(Math.abs(d));
    return n === 0 ? 'like mange kunder' : n + (d > 0 ? ' flere' : ' færre') + (n === 1 ? ' kunde' : ' kunder');
  }
  // Etter salget hver dag (fra Engine.tick): legg dagen til målingen, og bestem når uka er over.
  function record(state, t) {
    var m = get(state);
    if (!m) return;
    var pr = pricing(m, state), k = tc(), biz = state.business;
    if (pr.rest > state.day) return;
    if (biz.price !== (pr.phase === 'test' ? pr.test : pr.price)) {   // du (eller noe annet) endret prisen: begynn på nytt fra den
      pr.phase = 'base'; pr.price = biz.price; pr.acc = null; pr.base = null;
    }
    if (!pr.acc) pr.acc = newAcc();
    pr.acc.days += 1;
    pr.acc.customers += t.demand || 0;
    pr.acc.sold += t.sold || 0;
    pr.acc.profit += (t.sold || 0) * (biz.price - Engine.unitCost(state));
    pr.acc.cond = (pr.acc.cond || 0) + demandAt(state, pr.price);
    pr.acc.condDays = (pr.acc.condDays || 0) + 1;
    if (pr.acc.days < cfg().priceEvery) return;
    var r = avg(pr.acc);
    pr.acc = null;
    if (pr.phase === 'base') {
      pr.base = r;
      remember(pr, pr.price, r);
      // Langt unna: rett den med regnestykket først.
      var far = farOff(state, r);
      if (far !== null) {
        var old = pr.price;
        Engine.setPrice(state, far);
        pr.price = biz.price; pr.base = null;
        pr.lesson = { day: state.day, text: 'Prisen var langt unna det som lønner seg. Satte den fra ' + kr(old) + ' til ' + kr(biz.price) + ' og måler videre.' };
        Engine.log(state, 'info', '👔 ' + m.name + ': ' + pr.lesson.text);
        return;
      }
      var next = nextTrial(pr);
      if (next === null) { pr.rest = state.day + k.restDays; return; }
      pr.test = next;
      pr.phase = 'test';
      Engine.setPrice(state, pr.test);
      return;
    }
    // Testuka er over: sammenlign med målingen.
    remember(pr, pr.test, r);
    var base = pr.base;
    r = sameTerms(r, base);
    var gain = r.profit - base.profit, keep = r.profit > base.profit * (1 + k.keepGain) && gain > 0;
    // Fase 119: tjente testprisen litt mer, men under keepGain, sier lederen hvorfor den likevel går tilbake.
    var small = !keep && gain > 0;
    var text = 'Prøvde ' + kr(pr.test) + ': ' + customersText(r.customers - base.customers) + ' om dagen, ' +
      (keep || small ? (r.customers < base.customers ? 'men ' : 'og ') : '') + signedKr(gain) + '/dag' +
      (r.adjusted && Math.abs(r.adjusted - 1) >= 0.1 ? ', regnet om fordi uka hadde ' + (r.adjusted > 1 ? 'færre' : 'flere') + ' kunder av andre grunner' : '') + '. ' +
      (keep ? 'Beholder ' + kr(pr.test) + '.' : (small ? 'For lite til å være sikker. ' : '') + 'Går tilbake til ' + kr(pr.price) + '.');
    if (keep) { pr.price = pr.test; pr.misses = 0; }
    else {
      Engine.setPrice(state, pr.price);
      pr.dir = -pr.dir;   // neste gang prøver lederen motsatt vei
      pr.misses += 1;
      if (pr.misses >= 2) {
        pr.rest = state.day + k.restDays;
        pr.misses = 0;
        text += ' Prisen ser ut til å sitte. Prøver igjen om en måned.';
      }
    }
    pr.lesson = { day: state.day, text: text, kept: keep, from: base, to: r, tried: pr.test };
    pr.phase = 'base'; pr.base = null; pr.test = null;
    Engine.log(state, keep ? 'good' : 'info', '👔 ' + m.name + ': ' + text);
  }
  // Til visningen: hva lederen holder på med nå.
  function trialStatus(state) {
    var m = get(state);
    if (!m) return null;
    var pr = pricing(m, state), left = pr.acc ? cfg().priceEvery - pr.acc.days : cfg().priceEvery;
    var now = pr.rest > state.day ? 'Prisen sitter. Prøver igjen om ' + (pr.rest - state.day) + ' dager.'
      : pr.phase === 'test' ? 'Prøver ' + kr(pr.test) + ' (fra ' + kr(pr.price) + ') i ' + left + (left === 1 ? ' dag' : ' dager') + ' til.'
      : 'Måler hvordan kundene svarer på ' + kr(pr.price) + ' i ' + left + (left === 1 ? ' dag' : ' dager') + ' til.';
    return { now: now, lesson: pr.lesson, memory: pr.memory.slice() };
  }

  return { get: get, has: has, salary: salary, hours: hours, problem: problem, hire: hire, fire: fire,
    plan: plan, tunePrice: tunePrice, dayValue: dayValue, tick: tick, record: record, trialStatus: trialStatus };
})();
