// Daglig leder for hjemmebedriften (fase 14). Ren logikk.
// state.business.manager = null | { name, hiredDay, hours: { production, sales, admin } }
// Lederen jobber selv (Config.manager.hours), fordeler timene sine hver dag dit de gir mest,
// justerer prisen hver uke, og holder produksjon og innkjøp på automatikk. Dine egne timer i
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
    tunePrice(state);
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
      state.month.cost += owed;
      state.totals.cost += owed;
    }
    state.business.manager = null;
    Engine.log(state, 'warn', name + ' har sluttet som daglig leder. Nå styrer du ' + state.business.name + ' selv igjen – husk å fordele timene dine.');
    return true;
  }

  // ---------- Hva lederen regner på ----------

  // Forventet bruttofortjeneste per dag: solgt (begrenset av kunder, kapasitet og lager) x margin.
  function dayValue(state) {
    var sup = Supply.supplier(state, state.supply.supplierId);
    var supplyLimit = Supply.capacity(state) / (sup.leadDays + Config.supply.safetyDays + 1);
    var sold = Math.min(Engine.expectedDemand(state), Engine.capacity(state), supplyLimit);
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
    if ((state.day - m.hiredDay) % cfg().priceEvery === 0) tunePrice(state);
    if (state.day % Config.monthLength === 0) {
      // Bare dagene lederen har jobbet denne måneden.
      var worked = state.day - Math.max(state.day - Config.monthLength + 1, m.hiredDay) + 1;
      var pay = Math.round(salary(state) * worked / Config.monthLength);
      Engine.addBill(state, 'salary', 'Lønn til daglig leder', pay, state.day);
      state.month.cost += pay;
      state.totals.cost += pay;
    }
  }

  return { get: get, has: has, salary: salary, hours: hours, problem: problem, hire: hire, fire: fire,
    plan: plan, tunePrice: tunePrice, dayValue: dayValue, tick: tick };
})();
