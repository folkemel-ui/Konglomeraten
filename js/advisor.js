// Månedsrapport og rådgiver. Ren logikk (ingen DOM), så den kan testes.
var Advisor = (function () {
  // Rådene sjekkes i rekkefølge – det første som passer, blir månedens råd.
  var RULES = [
    function (s) {
      var n = s.bills.filter(function (b) { return b.overdue; }).length;
      if (n) return 'Du har ' + (n === 1 ? 'en forfalt regning' : n + ' forfalte regninger') + '. Betal før fristen går ut – ellers blir du slått konkurs.';
    },
    function (s) {
      var out = Engine.upcoming(s, 30).reduce(function (sum, it) { return sum + (it.amount < 0 ? -it.amount : 0); }, 0);
      if (out > 0 && s.money < out) return 'Kassa rekker ikke til regningene som kommer den neste måneden (' + Engine.formatMoney(out) + '). Vurder et banklån, eller bruk mindre på råvarer.';
    },
    function (s) {
      if (!Engine.adminOk(s)) return 'Papirarbeidet hoper seg opp. Flytt en time over til administrasjon, ellers kommer regningene for sent.';
    },
    function (s) {
      if (s.person && s.person.stress >= 75) return 'Du er svært stresset. Ta ferie eller frigjør noen timer før du går på en smell.';
    },
    function (s) {
      var t = s.today;
      if (t && t.demand > 0 && t.lostCustomers > t.demand * 0.15) return 'Du går tom for varer, og kundene går tomhendt. Lag mer per dag – kanskje trenger du flere timer i produksjon.';
    },
    function (s) {
      var t = s.today;
      if (t && t.produced > 0 && t.wasted > t.produced * 0.25) return 'Du kaster mye av det du lager. Lag litt mindre, eller senk prisen så flere kjøper.';
    },
    function (s) {
      if (s.lastMonthProfit < 0) return 'Måneden gikk med underskudd. Se over prisen, timene dine og de faste kostnadene.';
    },
    function (s) {
      var n = s.subsidiaries.filter(function (x) { return x.management === 'none'; }).length;
      if (n) return n + (n === 1 ? ' datterselskap mangler' : ' datterselskaper mangler') + ' leder og går dårlig. Led det selv eller ansett en direktør.';
    },
    function (s) {
      if (s.competitors.length && Competitors.demandMult(s) < 0.75) return 'Konkurrentene tar mange av kundene dine. Markedsføring bygger merkevare, og det beskytter deg.';
    },
    function (s) {
      if (!s.employees.length && s.lastMonthProfit > 15000) return 'Det går bra! Kanskje på tide å ansette noen, så du får mer gjort – og litt fritid.';
    },
    function (s) {
      if (s.money > 300000 && !s.subsidiaries.length) return 'Du har mye penger i kassa. Vurder å starte eller kjøpe et datterselskap.';
    }
  ];

  function advice(state) {
    for (var i = 0; i < RULES.length; i++) {
      var tip = RULES[i](state);
      if (tip) return tip;
    }
    return 'Stø kurs – fortsett slik!';
  }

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

  return { advice: advice, monthReport: monthReport, monthJustEnded: monthJustEnded, TAB_MILESTONES: TAB_MILESTONES, unlockTabs: unlockTabs };
})();
