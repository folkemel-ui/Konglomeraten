// Fase 22: romselskapet videre – satellitter, romturisme og månebase etter rakettene. Ren logikk.
// state.space.ventures = { sats, satsLost, tourism (nivå 0–3), paused (måneder), base: { stage, daysLeft } }
//   fase 124: auto (erstatt tapte satellitter), peak (nettet som holdes oppe), missing (oppgavene til de tapte)
//   base.stage = antall ferdige trinn, daysLeft > 0 = neste trinn bygges
// Inntektene kommer daglig (som romselskapets andre inntekter), risikoen sjekkes hver måned med egen tilfeldighet.
var SpaceBiz = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.space.ventures; }
  function v(state) {
    var s = state.space;
    if (!s.ventures) s.ventures = { sats: 0, satsLost: 0, tourism: 0, paused: 0, base: { stage: 0, daysLeft: 0 } };
    // Fase 38: hver satellitt har en oppgave. Gamle satellitter regnes som kommunikasjon.
    if (!s.ventures.roles) s.ventures.roles = { kom: s.ventures.sats, obs: 0, nav: 0 };
    // Fase 124: gamle lagringer har hatt minst én satellitt mer per tap (høyst fullt nett).
    if (typeof s.ventures.peak !== 'number') s.ventures.peak = Math.min(cfg().satellites.max, s.ventures.sats + (s.ventures.satsLost || 0));
    if (!s.ventures.missing) s.ventures.missing = [];
    if (typeof s.ventures.auto !== 'boolean') s.ventures.auto = false;
    return s.ventures;
  }

  // Er versjonen skutt opp?
  function unlocked(state, kind) {
    if (!Space.founded(state)) return false;
    var idx = Space.versions().findIndex(function (x) { return x.id === cfg()[kind].needs; });
    return state.space.version > idx;
  }
  function needsLabel(kind) {
    var ver = Space.versions().find(function (x) { return x.id === cfg()[kind].needs; });
    return ver ? ver.label : '';
  }

  // ---------- Satellitter: hver gir fast inntekt, og nettverket blir mer verdt jo større det er ----------
  function satIncome(state) {
    var n = v(state).sats, c = cfg().satellites;
    return n * c.income * (1 + c.network * Math.max(0, n - 1));
  }

  // ---------- Fase 124: tapte satellitter erstattes automatisk ----------
  // Hva tapene har kostet (prisen for en ny satellitt per tap).
  function lossCost(state) { return (v(state).satsLost || 0) * cfg().satellites.cost; }
  // Hvor mange som mangler i nettet du har bygget.
  function satsMissing(state) { var x = v(state); return Math.max(0, x.peak - x.sats); }
  // Kjøp nye for de tapte så langt kassa rekker. Gir antallet.
  function replace(state) {
    var x = v(state), c = cfg().satellites, n = 0;
    while (x.auto && x.sats < x.peak && x.sats < c.max && state.money >= c.cost) {
      var role = x.missing.pop() || 'kom';
      pay(state, c.cost);
      x.sats += 1;
      x.roles[role] = (x.roles[role] || 0) + 1;
      n += 1;
    }
    if (n) Engine.log(state, 'info', '🛰️ ' + (n === 1 ? 'En ny satellitt erstatter den tapte' : n + ' nye satellitter erstatter de tapte') +
      ' (' + fmt(n * c.cost) + '). Nettet har ' + x.sats + '.');
    return n;
  }
  function setAuto(state, on) {
    var x = v(state);
    on = !!on;
    if (x.auto === on) return false;
    x.auto = on;
    Engine.log(state, 'info', on ? '🛰️ Tapte satellitter erstattes automatisk, opp til ' + x.peak + '.' : '🛰️ Tapte satellitter erstattes ikke lenger automatisk.');
    if (on) replace(state);
    return true;
  }

  // ---------- Romturisme ----------
  function tourismLevel(state) { return cfg().tourism.levels[v(state).tourism - 1] || null; }
  function nextTourism(state) { return cfg().tourism.levels[v(state).tourism] || null; }
  function tourismIncome(state) {
    var l = tourismLevel(state);
    return l && v(state).paused <= 0 ? l.income : 0;
  }

  // ---------- Månebasen ----------
  function baseDone(state) { return v(state).base.stage >= cfg().moonbase.stages.length; }
  function nextStage(state) { return cfg().moonbase.stages[v(state).base.stage] || null; }
  function baseBuilding(state) { return v(state).base.daysLeft > 0; }
  function baseIncome(state) { return baseDone(state) ? cfg().moonbase.income : 0; }

  function monthlyIncome(state) {
    if (!Space.founded(state)) return 0;
    return satIncome(state) + tourismIncome(state) + baseIncome(state);
  }
  function valueBonus(state) { return Space.founded(state) && baseDone(state) ? cfg().moonbase.value : 0; }

  function problem(state, action) {
    var c = cfg(), x = v(state);
    if (action === 'satellite') {
      if (!unlocked(state, 'satellites')) return 'Krever at ' + needsLabel('satellites').toLowerCase() + 'en er skutt opp.';
      if (x.sats >= c.satellites.max) return 'Nettverket er fullt (' + c.satellites.max + ' satellitter).';
      if (state.money < c.satellites.cost) return 'Krever ' + fmt(c.satellites.cost) + ' i kassa.';
      return null;
    }
    if (action === 'tourism') {
      if (!unlocked(state, 'tourism')) return 'Krever at ' + needsLabel('tourism').toLowerCase() + 'en er skutt opp.';
      var nt = nextTourism(state);
      if (!nt) return 'Høyeste nivå er nådd.';
      if (state.money < nt.cost) return 'Krever ' + fmt(nt.cost) + ' i kassa.';
      return null;
    }
    if (action === 'base') {
      if (!unlocked(state, 'moonbase')) return 'Krever at måneferden er fullført.';
      if (baseDone(state)) return 'Månebasen er ferdig.';
      if (baseBuilding(state)) return 'Et trinn bygges allerede.';
      var st = nextStage(state);
      if (state.money < st.cost) return 'Krever ' + fmt(st.cost) + ' i kassa.';
      return null;
    }
    return 'Ukjent handling.';
  }

  function pay(state, amount) {
    state.money -= amount;
    Engine.addInvest(state, amount);   // fase 70
  }

  function act(state, action, role) {
    if (problem(state, action)) return false;
    var c = cfg(), x = v(state);
    if (action === 'satellite') {
      var roleDef = Config.space.frontier.roles[role] ? role : 'kom';
      pay(state, c.satellites.cost);
      x.sats += 1;
      x.peak = Math.max(x.peak, x.sats);   // fase 124
      x.roles[roleDef] = (x.roles[roleDef] || 0) + 1;
      Engine.log(state, 'good', '🛰️ Satellitt nummer ' + x.sats + ' er i bane (' + Config.space.frontier.roles[roleDef].label.toLowerCase() +
        '). Nettverket gir nå ' + fmt(satIncome(state)) + ' i måneden.');
    } else if (action === 'tourism') {
      var nt = nextTourism(state);
      pay(state, nt.cost);
      x.tourism += 1;
      Engine.log(state, 'good', nt.icon + ' ' + nt.label + ' er åpnet! ' + nt.text + ' (' + fmt(nt.income) + ' i måneden)');
    } else {
      var st = nextStage(state);
      pay(state, st.cost);
      x.base.daysLeft = st.days;
      Engine.log(state, 'info', '🌕 Byggingen av ' + st.label.toLowerCase() + ' på månen har startet (' + st.days + ' dager).');
    }
    return true;
  }

  // Hver dag fra Space.tick: inntekt og bygging. Ved månedsslutt: risiko.
  function tick(state) {
    if (!Space.founded(state)) return;
    var x = v(state), c = cfg();
    if (x.base.daysLeft > 0) {
      x.base.daysLeft -= 1;
      if (x.base.daysLeft <= 0) {
        var st = nextStage(state);
        x.base.stage += 1;
        Engine.log(state, 'good', '🌕 ' + st.label + ' på månen er ferdig.' + (baseDone(state)
          ? ' Månebasen er i drift og gir ' + fmt(c.moonbase.income) + ' i måneden!' : ' Neste trinn: ' + nextStage(state).label.toLowerCase() + '.'));
      }
    }
    var income = monthlyIncome(state) / Config.monthLength;
    Engine.addIncome(state, income, 'romfart');
    if (state.day % Config.monthLength === 0) monthly(state);
    Frontier.tick(state);   // fase 38: asteroider, solkraft og månebyen
  }

  function monthly(state) {
    var x = v(state), c = cfg(), n = Investments.dayNoise(state.day, 1900);
    if (x.paused > 0) {
      x.paused -= 1;
      if (x.paused === 0) Engine.log(state, 'good', '🧑‍🚀 Romturismen er i gang igjen etter ulykken.');
    }
    // Satellitter kan bli truffet av romskrot
    if (x.sats > 0 && n() < c.satellites.lossChance * x.sats) {
      x.sats -= 1;
      x.satsLost += 1;
      var most = Object.keys(x.roles).sort(function (a, b) { return x.roles[b] - x.roles[a]; })[0];   // fase 38
      if (x.roles[most] > 0) { x.roles[most] -= 1; x.missing.push(most); }
      Engine.log(state, 'bad', '💥 En satellitt ble truffet av romskrot og er tapt. Du har ' + x.sats + ' igjen.');
    }
    replace(state);   // fase 124: også de som ikke ble erstattet forrige måned (kassa)
    // Ulykker i romturismen
    if (x.tourism > 0 && x.paused <= 0 && n() < c.tourism.accidentChance) {
      x.paused = c.tourism.pauseMonths;
      Marketing.changeReputation(state, c.tourism.accidentRep);
      Personal.changeRep(state, Math.round(c.tourism.accidentRep / 2));
      Engine.log(state, 'bad', '🚨 En romturist ble skadet under en tur. Turismen stanses i ' + c.tourism.pauseMonths + ' måneder mens ulykken granskes.');
    }
  }

  return {
    unlocked: unlocked, needsLabel: needsLabel, satIncome: satIncome, tourismLevel: tourismLevel, nextTourism: nextTourism,
    tourismIncome: tourismIncome, baseDone: baseDone, nextStage: nextStage, baseBuilding: baseBuilding, baseIncome: baseIncome,
    monthlyIncome: monthlyIncome, valueBonus: valueBonus, problem: problem, act: act, tick: tick, monthly: monthly, state: v,
    lossCost: lossCost, satsMissing: satsMissing, replace: replace, setAuto: setAuto
  };
})();
