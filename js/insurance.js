// Fase 30: forsikring for hjemmebedriften. Du betaler en premie hver måned, og forsikringen dekker
// det meste av skader (brann, storm, reparasjoner), innbrudd og rettssaker – minus en egenandel.
// Brann og innbrudd skjer med egen tilfeldighet (Investments.dayNoise), så hovedstrømmen rand() ikke endres.
var Insurance = (function () {
  function cfg() { return Config.insurance; }
  function fmt(v) { return Engine.formatMoney(v); }

  function ensure(state) {
    if (!state.insurance) state.insurance = { active: {}, paid: 0, covered: 0, claims: [] };
    var s = state.insurance;
    if (!s.active) s.active = {};
    if (!s.claims) s.claims = [];
    if (!s.incidents) s.incidents = [];
    return s;
  }

  function type(id) { return cfg().types.find(function (t) { return t.id === id; }) || null; }
  function has(state, id) { return !!(state.insurance && state.insurance.active[id]); }
  function activeCount(state) {
    return state.insurance ? cfg().types.filter(function (t) { return state.insurance.active[t.id]; }).length : 0;
  }

  // Omsetningen i hjemmebedriften per måned (premien og skadene følger den).
  // Salget i hjemmebedriften i måneden (forrige eller denne, det største). Fase 120: inntektskategorien salg (fase 111),
  // ikke all omsetning utenom datterselskapene: flyselskap, patenter, franchise og romfart er ikke lokalet som brenner.
  // Måneder fra før fase 111 (uten incomes) bruker den gamle regelen.
  function monthHome(m) {
    if (!m) return 0;
    if (m.incomes && typeof m.incomes.salg === 'number') return m.incomes.salg;
    return m.revenue - (m.subRevenue || 0);
  }
  function homeRevenue(state) {
    var last = state.monthHistory[state.monthHistory.length - 1];
    return Math.max(0, monthHome(last), monthHome(state.month));
  }

  function premium(state, id) {
    var t = type(id);
    if (!t) return 0;
    return Math.round((t.base + t.rate * homeRevenue(state)) / 100) * 100;
  }
  function totalPremium(state) {
    return cfg().types.reduce(function (s, t) { return s + (has(state, t.id) ? premium(state, t.id) : 0); }, 0);
  }

  function setActive(state, id, on) {
    var s = ensure(state), t = type(id);
    if (!t) return false;
    if (on) s.active[id] = state.day; else delete s.active[id];
    Engine.log(state, 'info', on ? '🛡️ Du tegnet forsikringen «' + t.label + '» (' + fmt(premium(state, id)) + ' i måneden).'
      : 'Du sa opp forsikringen «' + t.label + '».');
    return true;
  }

  // Det du selv må betale av en skade. Uten forsikring: alt.
  function cover(state, id, amount, what) {
    amount = Math.round(amount);
    if (!has(state, id) || amount <= 0) return amount;
    var t = type(id);
    var pay = Math.min(amount, cfg().deductible + Math.round(amount * (1 - t.cover)));
    var covered = amount - pay;
    if (covered <= 0) return amount;
    var s = ensure(state);
    s.covered += covered;
    s.claims.unshift({ day: state.day, type: id, text: what || t.label, amount: amount, covered: covered });
    if (s.claims.length > 20) s.claims.length = 20;
    Engine.log(state, 'good', '🛡️ Forsikringen dekket ' + fmt(covered) + ' av ' + fmt(amount) + (what ? ' (' + what.toLowerCase() + ')' : '') + '.');
    return pay;
  }

  // Skaden som en regning, etter forsikringen.
  function damage(state, id, text, amount, dueDays) {
    var pay = cover(state, id, amount, text);
    if (pay > 0) Engine.addBill(state, 'other', text, pay, state.day + (dueDays || 14));
    return pay;
  }

  function scaled(state, min, share) {
    return Math.max(min, Math.round(homeRevenue(state) * share / 1000) * 1000);
  }
  // Fase 120: reparasjon og storm koster mer i en større bedrift (fra hendelsene og i risikoen).
  function repairCost(state) { return scaled(state, cfg().repairCost, cfg().repairShare); }
  function stormCost(state) { return scaled(state, cfg().stormCost, cfg().stormShare); }

  function incident(state, id, text, amount) {
    var s = ensure(state);
    s.incidents.unshift({ day: state.day, type: id, text: text, amount: amount, insured: has(state, id) });
    if (s.incidents.length > 12) s.incidents.length = 12;
  }

  // Daglig: brann og innbrudd med egen tilfeldighet.
  function tick(state) {
    ensure(state);
    var k = cfg(), n = Investments.dayNoise(state.day, 301);
    var fireRoll = n(), theftRoll = n();
    if (state.day >= k.fire.minDay && fireRoll < k.fire.chance) {
      var amount = scaled(state, k.fire.min, k.fire.share);
      Events.addModifier(state, 'Etter brannen', { days: k.fire.days, demandMult: k.fire.demandMult });
      Engine.log(state, 'bad', '🔥 Det brant i lokalet til ' + state.business.name + '! Skadene er på ' + fmt(amount) +
        ', og du har færre kunder i ' + k.fire.days + ' dager.' + (has(state, 'property') ? '' : ' Du hadde ikke brannforsikring.'));
      damage(state, 'property', 'Brannskader', amount, 14);
      incident(state, 'property', 'Brann', amount);
      if (typeof News !== 'undefined') News.report(state, 'fire', null, { icon: '🔥', tag: 'Lokalt', tone: 'bad' });
    } else if (state.day >= k.theft.minDay && theftRoll < k.theft.chance) {
      var loss = scaled(state, k.theft.min, k.theft.share);
      Engine.log(state, 'bad', '🔓 Innbrudd i lokalet! Tyvene tok varer og knuste vinduer for ' + fmt(loss) + '.' +
        (has(state, 'theft') ? '' : ' Du hadde ikke innbruddsforsikring.'));
      damage(state, 'theft', 'Innbrudd', loss, 14);
      incident(state, 'theft', 'Innbrudd', loss);
    }
  }

  // ---------- Fase 62: risikoen, så du kan velge ----------
  // Hvor ofte noe skjer (ganger i året) og hva det koster nå. Brann og innbrudd fra Config.insurance,
  // reparasjoner, storm og rettssaker fra hendelsene (Events.perYear).
  function riskItems(state, id) {
    var k = cfg(), out = [];
    if (id === 'property') {
      out.push({ one: 'brann', many: 'branner', perYear: 360 * k.fire.chance, amount: scaled(state, k.fire.min, k.fire.share),
        extra: k.fire.days + ' dager ' + (k.fire.demandMult === 0.5 ? 'halv drift' : 'med færre kunder') });
      out.push({ one: 'reparasjon', many: 'reparasjoner', perYear: Events.perYear(state, 'repair'), amount: repairCost(state) });
      out.push({ one: 'storm', many: 'stormer', perYear: Events.perYear(state, 'storm'), amount: stormCost(state) });
    } else if (id === 'theft') {
      out.push({ one: 'innbrudd', many: 'innbrudd', perYear: 360 * k.theft.chance * (1 - k.fire.chance), amount: scaled(state, k.theft.min, k.theft.share) });
    } else if (id === 'liability') {
      // Forlik er 60 % av kravet; tapt rettssak er to ganger kravet pluss advokat (Events: lawsuit, court-verdict).
      var claim = Events.scaled(state, 15000, 0.15), settle = Math.round(claim * 0.6 / 1000) * 1000, lose = claim * 2 + Math.round(claim * 0.3 / 1000) * 1000;
      out.push({ one: 'rettssak', many: 'rettssaker', perYear: Events.perYear(state, 'lawsuit'), amount: Math.round((settle + lose) / 2), low: settle, high: lose });
    }
    return out;
  }
  // Det forsikringen betaler av en skade på amount (etter egenandel), uten å endre noe.
  function coveredPart(id, amount) {
    var t = type(id);
    return t ? Math.max(0, amount - Math.min(amount, cfg().deductible + Math.round(amount * (1 - t.cover)))) : 0;
  }
  function freqText(p, one, many) {
    if (p <= 0.05) return 'sjelden ' + one;
    // Fase 88: uten «≈» – det er et snitt, og det står i forklaringen.
    if (p < 0.75) { var n = Math.round(1 / p); return one + (n <= 1 ? ' hvert år' : ' hvert ' + n + '. år'); }
    if (p < 1.5) return one + ' hvert år';
    return Math.round(p) + ' ' + many + ' i året';
  }
  // { items, text, expected (kr i året uten forsikring), covered (kr i året forsikringen ville tatt), premiumYear }
  function risk(state, id) {
    var items = riskItems(state, id);
    var expected = 0, covered = 0;
    var parts = items.map(function (x) {
      expected += x.perYear * x.amount;
      covered += x.perYear * (x.low !== undefined ? (coveredPart(id, x.low) + coveredPart(id, x.high)) / 2 : coveredPart(id, x.amount));
      var cost = x.low !== undefined ? Engine.num(x.low) + '–' + Engine.num(x.high) + ' kr' : Engine.num(x.amount) + ' kr';
      return freqText(x.perYear, x.one, x.many) + ' (' + cost + (x.extra ? ' + ' + x.extra : '') + ')';
    });
    return { items: items, text: parts.join(', '), expected: Math.round(expected / 100) * 100, covered: Math.round(covered / 100) * 100,
      premiumYear: premium(state, id) * 12 };
  }

  // Ved månedsslutt: premien.
  function monthly(state) {
    var s = ensure(state);
    var total = totalPremium(state);
    if (total <= 0) return 0;
    Engine.addBill(state, 'other', 'Forsikring', total, state.day + 7);
    Engine.addCost(state, total, 'forsikring');
    s.paid += total;
    return total;
  }

  return { repairCost: repairCost, stormCost: stormCost, homeRevenue: homeRevenue,
    ensure: ensure, type: type, has: has, activeCount: activeCount, premium: premium, totalPremium: totalPremium,
    setActive: setActive, cover: cover, damage: damage, tick: tick, monthly: monthly, risk: risk, coveredPart: coveredPart };
})();
