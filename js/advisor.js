// Månedsrapport og rådgiver. Ren logikk (ingen DOM), så den kan testes.
var Advisor = (function () {
  // Rådene sjekkes i rekkefølge – det første som passer, blir rådet.
  // Hvert råd har en tone (bad = haster, warn = bør fikses, good = mulighet) og eventuelt en handling:
  // { label, tab, focus } – fanen som åpnes og elementet (id) som vises.
  var RULES = [
    function (s) {
      var n = s.bills.filter(function (b) { return b.overdue; }).length;
      if (n) return { tone: 'bad', text: 'Du har ' + (n === 1 ? 'en forfalt regning' : n + ' forfalte regninger') + '. Betal før fristen går ut – ellers blir du slått konkurs.',
        action: { label: 'Til regningene', tab: 'drift', focus: 'cashflow' } };
    },
    function (s) {
      var out = Engine.upcoming(s, 30).reduce(function (sum, it) { return sum + (it.amount < 0 ? -it.amount : 0); }, 0);
      if (out > 0 && s.money < out) return { tone: 'bad', text: 'Kassa rekker ikke til regningene som kommer den neste måneden (' + Engine.formatMoney(out) + '). Vurder et banklån, eller bruk mindre på råvarer.',
        action: { label: 'Til Finansiering', tab: 'finans' } };
    },
    function (s) {
      if (!Engine.adminOk(s)) return { tone: 'warn', text: 'Papirarbeidet hoper seg opp. Flytt en time over til administrasjon, ellers kommer regningene for sent.',
        action: { label: 'Til timene', tab: 'drift', focus: 'hours' } };
    },
    function (s) {
      if (s.person && s.person.stress >= 75) return { tone: 'warn', text: 'Du er svært stresset. Ta ferie eller frigjør noen timer før du går på en smell.',
        action: { label: 'Til Privatliv', tab: 'privat' } };
    },
    function (s) {
      var t = s.today;
      if (t && t.demand > 0 && t.lostCustomers > t.demand * 0.15) return { tone: 'warn', text: 'Du går tom for varer, og kundene går tomhendt. Lag mer per dag – kanskje trenger du flere timer i produksjon.',
        action: { label: 'Til produksjonen', tab: 'drift', focus: 'production' } };
    },
    function (s) {
      var t = s.today;
      if (t && t.produced > 0 && t.wasted > t.produced * 0.25) return { tone: 'warn', text: 'Du kaster mye av det du lager. Lag litt mindre, eller senk prisen så flere kjøper.',
        action: { label: 'Til produksjonen', tab: 'drift', focus: 'production' } };
    },
    function (s) {
      if (s.lastMonthProfit < 0) return { tone: 'warn', text: 'Forrige måned gikk med underskudd. Se over prisen, timene dine og de faste kostnadene.',
        action: { label: 'Til prisen', tab: 'drift', focus: 'price' } };
    },
    function (s) {
      var n = s.subsidiaries.filter(function (x) { return x.management === 'none'; }).length;
      if (n) return { tone: 'warn', text: n + (n === 1 ? ' datterselskap mangler' : ' datterselskaper mangler') + ' leder og går dårlig. Led det selv eller ansett en direktør.',
        action: { label: 'Til Konsern', tab: 'konsern' } };
    },
    function (s) {
      if (s.competitors.length && Competitors.demandMult(s) < 0.75) return { tone: 'warn', text: 'Konkurrentene tar mange av kundene dine. Markedsføring bygger merkevare, og det beskytter deg.',
        action: { label: 'Til Marked', tab: 'marked' } };
    },
    function (s) {
      if (!s.employees.length && s.lastMonthProfit > 15000) return { tone: 'good', text: 'Det går bra! Kanskje på tide å ansette noen, så du får mer gjort – og litt fritid.',
        action: { label: 'Til Ansatte', tab: 'ansatte' } };
    },
    function (s) {
      if (s.money > 300000 && !s.subsidiaries.length) return { tone: 'good', text: 'Du har mye penger i kassa. Vurder å starte eller kjøpe et datterselskap.',
        action: { label: 'Til Konsern', tab: 'konsern' } };
    }
  ];

  var STEADY = { tone: 'neutral', text: 'Stø kurs – fortsett slik!', action: null };

  // Det viktigste rådet akkurat nå, med tone og handling.
  function status(state) {
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i](state);
      if (r) return r;
    }
    return STEADY;
  }

  // Bare teksten (brukes i månedsrapporten).
  function advice(state) { return status(state).text; }

  // Oppsummering av måneden som nettopp er ferdig (den siste i monthHistory).
  function monthReport(state) {
    var hist = state.monthHistory;
    var m = hist[hist.length - 1];
    if (!m) return null;
    var prev = hist.length > 1 ? hist[hist.length - 2] : null;
    var cal = Engine.calendar(m.endDay || m.month * Config.monthLength);
    var from = (m.endDay || m.month * Config.monthLength) - Config.monthLength;
    var events = state.log.filter(function (l) {
      return l.day > from && l.day <= (m.endDay || l.day) && (l.type === 'good' || l.type === 'bad') &&
        !/år \d+: (overskudd|underskudd)/.test(l.text);
    }).slice(0, 5);
    return {
      title: Engine.capitalize(Config.monthNames[cal.month]) + ' år ' + cal.year,
      revenue: m.revenue, cost: m.cost, profit: m.profit,
      prevProfit: prev ? prev.profit : null,
      cash: state.money, cashChange: m.cashChange,
      events: events,
      advice: advice(state)
    };
  }

  // Er dagen som nettopp ble spilt, siste dag i en måned?
  function monthJustEnded(state) {
    return !!state.today && state.today.day % Config.monthLength === 0;
  }

  // Faner som låses opp ved milepæler (Drift, Finansiering og Logg er åpne fra start).
  var TAB_MILESTONES = [
    { tab: 'marked', label: 'Marked og forsyning',
      reason: 'Du har drevet en hel måned. Nå kan du velge leverandører, følge med på konkurrentene og markedsføre deg.',
      check: function (s) { return s.monthHistory.length >= 1; } },
    { tab: 'ansatte', label: 'Ansatte',
      reason: 'Du har gått med overskudd en hel måned. Nå kan du ansette folk.',
      check: function (s) { return s.employees.length > 0 || s.monthHistory.some(function (m) { return m.profit > 0; }); } },
    { tab: 'konsern', label: 'Konsern og børs',
      reason: 'Du har 250 000 kr i kassa. Nå kan du utvide med datterselskaper og oppkjøp.',
      check: function (s) { return s.money >= 250000 || s.subsidiaries.length > 0; } },
    { tab: 'privat', label: 'Privatliv',
      reason: 'Et halvt år har gått. Nå kan du ta ut lønn, kjøpe ting og tenke på familien.',
      check: function (s) { return s.day > 180 || s.personalWealth > 0 || !!s.person.partner; } }
  ];

  // Låser opp faner som har nådd milepælen. Returnerer de nye.
  function unlockTabs(state) {
    var fresh = [];
    TAB_MILESTONES.forEach(function (m) {
      if (!state.ui.unlocked[m.tab] && m.check(state)) {
        state.ui.unlocked[m.tab] = state.day;
        state.ui.newTabs[m.tab] = true;
        Engine.log(state, 'good', 'Ny fane: «' + m.label + '». ' + m.reason);
        fresh.push(m.tab);
      }
    });
    return fresh;
  }

  return { advice: advice, status: status, monthReport: monthReport, monthJustEnded: monthJustEnded, TAB_MILESTONES: TAB_MILESTONES, unlockTabs: unlockTabs };
})();
