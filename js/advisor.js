// Månedsrapport og rådgiver. Ren logikk (ingen DOM), så den kan testes.
var Advisor = (function () {
  // Rådene sjekkes i rekkefølge – det første som passer, blir rådet.
  // Hvert råd har en tone (bad = haster, warn = bør fikses, good = mulighet) og eventuelt en handling:
  // { label, tab, focus } – fanen som åpnes og elementet (id) som vises.
  var RULES = [
    function (s) {
      var n = s.bills.filter(function (b) { return b.overdue; }).length;
      var left = overdueLeft(s);   // fase 55: hvor lang tid du har
      if (n) return { topic: 'bills', tone: 'bad', text: 'Du har ' + (n === 1 ? 'en forfalt regning' : n + ' forfalte regninger') + '. Betal før fristen går ut, ellers blir du slått konkurs' +
        (n === 1 ? ' (om ' : ' (første frist om ') + dayWord(left) + ').',
        action: { label: 'Til regningene', tab: 'drift', focus: 'cashflow' } };
    },
    function (s) {
      var out = Engine.upcoming(s, 30).reduce(function (sum, it) { return sum + (it.amount < 0 ? -it.amount : 0); }, 0);
      if (out > 0 && s.money < out) return { tone: 'bad', text: 'Kassa rekker ikke til regningene som kommer den neste måneden (' + Engine.formatMoney(out) + '). Vurder et banklån, eller bruk mindre på råvarer.',
        action: { label: 'Til Finansiering', tab: 'finans' } };
    },
    function (s) {
      if (!Engine.adminOk(s)) return { topic: 'admin', tone: 'warn', text: 'Papirarbeidet hoper seg opp. Flytt en time over til administrasjon, ellers kommer regningene for sent.',
        action: { label: 'Til timene', tab: 'drift', focus: 'hours-row-admin' } };
    },
    function (s) {
      if (s.person && s.person.stress >= 75) return { topic: 'stress', tone: 'warn', text: 'Du er svært stresset. Ta ferie eller frigjør noen timer før du går på en smell.',
        action: { label: 'Til Privatliv', tab: 'privat' } };
    },
    // Fase 39: produksjonen mot kundene – samme regnestykke som Produksjon-kortet (homeBalance).
    function (s) {
      if (Manager.has(s) || s.day < 2) return;   // daglig leder styrer produksjonen
      var hb = homeBalance(s);
      if (hb.kind === 'capacity') return { topic: 'production', tone: 'warn', text: 'Kapasiteten er for liten. Rundt ' + hb.lost + ' kunder går tomhendt hver dag. Sett av flere timer til produksjon.',
        action: { label: 'Til produksjonstimene', tab: 'drift', focus: 'hours-row-production' } };
      if (hb.kind === 'short') return { topic: 'production', tone: 'warn', text: 'Du lager for lite. Rundt ' + hb.lost + ' kunder går tomhendt hver dag. Lag mer per dag.',
        action: { label: 'Til «Lag per dag»', tab: 'drift', focus: 'production-range' } };
    },
    function (s) {
      var t = s.today;
      if (Manager.has(s)) return;
      if (t && t.produced > 0 && t.wasted > t.produced * 0.25) return { topic: 'production', tone: 'warn', text: 'Du kaster mye av det du lager. Lag litt mindre, eller senk prisen så flere kjøper.',
        action: { label: 'Til «Lag per dag»', tab: 'drift', focus: 'production-range' } };
    },
    function (s) {
      if (s.lastMonthProfit < 0 && Manager.has(s)) return { tone: 'warn', text: 'Forrige måned gikk med underskudd, selv med daglig leder. Se over de faste kostnadene, eller si opp lederen og styr selv.',
        action: { label: 'Til Vekst', tab: 'drift', focus: 'growth' } };
      if (s.lastMonthProfit < 0) return { tone: 'warn', text: 'Forrige måned gikk med underskudd. Se over prisen, timene dine og de faste kostnadene.',
        action: { label: 'Til prisen', tab: 'drift', focus: 'price' } };
    },
    function (s) {
      var n = s.subsidiaries.filter(function (x) { return x.management === 'none'; }).length;
      if (n) return { topic: 'leaderless', tone: 'warn', text: n + (n === 1 ? ' datterselskap mangler' : ' datterselskaper mangler') + ' leder og går dårlig. Led det selv eller ansett en direktør.',
        action: { label: 'Til Konsern', tab: 'konsern' } };
    },
    function (s) {
      if (s.competitors.length && Competitors.demandMult(s) < 0.75) return { tone: 'warn', text: 'Konkurrentene tar mange av kundene dine. Markedsføring bygger merkevare, og det beskytter deg.',
        action: { label: 'Til Marked', tab: 'marked' } };
    },
    function (s) {
      if (!s.employees.length && s.lastMonthProfit > 15000) return { tone: 'good', text: 'Det går bra! Kanskje på tide å ansette noen, så du får mer gjort og litt fritid.',
        action: { label: 'Til Ansatte', tab: 'ansatte' } };
    },
    function (s) {
      if (s.money > 300000 && !s.subsidiaries.length) return { tone: 'good', text: 'Du har mye penger i kassa. Vurder å starte eller kjøpe et datterselskap.',
        action: { label: 'Til Konsern', tab: 'konsern' } };
    }
  ];

  var STEADY = { tone: 'neutral', text: 'Stø kurs, fortsett slik!', action: null };
  // Fase 42: første dag har du ikke gjort noe ennå – da er det ingen kurs å holde.
  var FIRST_DAY = { tone: 'neutral', text: 'Første dag: sett prisen og hvor mye du vil lage, og trykk ▶ for å åpne.', action: null };
  function steady(state) { return state.day <= 1 ? FIRST_DAY : STEADY; }

  // Fase 39: balansen mellom kunder, produksjon og kapasitet (brukes av Produksjon-kortet og statuslinjen i Drift).
  // kind: capacity (kapasiteten er for liten), short (lager for lite), over (lager for mye), ok.
  function homeBalance(state) {
    var biz = state.business, demand = Engine.expectedDemand(state), cap = Engine.capacity(state);
    var want = biz.autoProduction ? Engine.autoProductionTarget(state) : biz.production;
    var effective = Math.min(want, cap) + biz.stock;
    if (cap + biz.stock < demand * 0.95 && want >= cap) return { kind: 'capacity', lost: Math.max(1, Math.round(demand - cap - biz.stock)), demand: demand, want: want, cap: cap };
    if (effective < demand * 0.95) return { kind: 'short', lost: Math.max(1, Math.round(demand - effective)), demand: demand, want: want, cap: cap };
    if (effective > demand * 1.2) return { kind: 'over', lost: 0, demand: demand, want: want, cap: cap };
    return { kind: 'ok', lost: 0, demand: demand, want: want, cap: cap };
  }

  // Det viktigste rådet akkurat nå, med tone og handling.
  function status(state) {
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i](state);
      if (r) return r;
    }
    return steady(state);
  }

  // Bare teksten (brukes i «Mens du spolte»).
  function advice(state) { return status(state).text; }

  // Fase 52: rådet i månedsrapporten – det samme som står øverst i «Gjør nå», med knapp.
  // Finnes ikke noe å gjøre, nevnes en regning som forfaller snart (før «Stø kurs»).
  var BILL_SOON = 10;
  function reportAdvice(state) {
    var top = todo(state, 1)[0];
    if (top) return { tone: top.tone, text: top.text, action: top.action || null, topic: top.topic || null };
    var soon = state.bills.filter(function (b) { return !b.overdue && b.dueDay - state.day <= BILL_SOON; })
      .sort(function (a, b) { return a.dueDay - b.dueDay; })[0];
    if (soon) {
      var d = Math.max(0, soon.dueDay - state.day);
      return { tone: 'info', topic: 'bills', text: Engine.capitalize(soon.text) + ' (' + Engine.formatMoney(soon.amount) + ') forfaller ' +
        (d === 0 ? 'i dag' : d === 1 ? 'i morgen' : 'om ' + d + ' dager') + '.', action: { label: 'Til regningene', tab: 'drift', focus: 'cashflow' } };
    }
    var s = status(state);
    return { tone: s.tone, text: s.text, action: s.action || null, topic: s.topic || null };
  }

  // Fase 52: faner som ble låst opp i måneden (from, to].
  function newTabs(state, from, to) {
    var u = (state.ui && state.ui.unlocked) || {};
    return TAB_MILESTONES.filter(function (m) { return u[m.tab] > from && u[m.tab] <= to; })
      .map(function (m) { return { tab: m.tab, label: m.label }; });
  }

  // Oppsummering av måneden som nettopp er ferdig (den siste i monthHistory).
  function monthReport(state) {
    var hist = state.monthHistory;
    var m = hist[hist.length - 1];
    if (!m) return null;
    var prev = hist.length > 1 ? hist[hist.length - 2] : null;
    var cal = Engine.calendar(m.endDay || m.month * Config.monthLength);
    var from = (m.endDay || m.month * Config.monthLength) - Config.monthLength;
    var to = m.endDay || m.month * Config.monthLength;
    var events = state.log.filter(function (l) {
      return l.day > from && l.day <= (m.endDay || l.day) && (l.type === 'good' || l.type === 'bad') &&
        !/år \d+: (overskudd|underskudd)/.test(l.text) && !/^Ny fane: /.test(l.text);   // fase 52: nye faner står øverst
    });
    var adv = reportAdvice(state);
    return {
      title: Engine.capitalize(Config.monthNames[cal.month]) + ' år ' + cal.year,
      revenue: m.revenue, cost: m.cost, profit: m.profit,
      invest: m.invest || 0, operating: typeof m.operating === 'number' ? m.operating : m.profit,   // fase 70
      prevProfit: prev ? prev.profit : null,
      cash: state.money, cashChange: m.cashChange,
      events: events.slice(0, 5),
      // Fase 19
      mood: mood(m, prev),
      records: (m.records || []).map(function (id) { return RECORDS[id]; }).filter(Boolean),
      costs: costBreakdown(m, prev),
      incomes: incomeBreakdown(m, prev),   // fase 111
      split: m.subRevenue || m.subCost ? {
        home: { revenue: m.revenue - m.subRevenue, cost: m.cost - m.subCost, profit: (m.revenue - m.subRevenue) - (m.cost - m.subCost) },
        group: { revenue: m.subRevenue, cost: m.subCost, profit: m.subRevenue - m.subCost },
        count: state.subsidiaries.length
      } : null,
      personal: personalLine(state),
      groups: groupEvents(events),
      advice: adv.text,
      adviceItem: adv,   // fase 52: med tone og handling
      newTabs: newTabs(state, from, to)
    };
  }

  // ---------- Fase 19: mer i månedsrapporten ----------

  var RECORDS = {
    firstProfit: { id: 'firstProfit', icon: '🎉', text: 'Første måned med overskudd' },
    bestProfit: { id: 'bestProfit', icon: '🏆', text: 'Beste resultat noen gang' },
    bestRevenue: { id: 'bestRevenue', icon: '📈', text: 'Høyeste omsetning hittil' }
  };

  // Overskrift og farge etter hvordan måneden gikk.
  function mood(m, prev) {
    var rec = m.records || [];
    if (rec.indexOf('firstProfit') >= 0) return { id: 'first', tone: 'good', text: 'Første overskudd! 🎉' };
    if (rec.indexOf('bestProfit') >= 0) return { id: 'record', tone: 'good', text: 'Rekordmåned! 🎉' };
    var p = prev ? prev.profit : null;
    if (m.profit < 0) {
      return p !== null && p < 0 ? { id: 'heavy', tone: 'bad', text: 'Tung måned' } : { id: 'loss', tone: 'bad', text: 'Underskudd denne gangen' };
    }
    if (p !== null && p > 0 && m.profit >= p * 1.15) return { id: 'good', tone: 'good', text: 'God måned' };
    if (p !== null && p > 0 && m.profit < p * 0.85) return { id: 'weaker', tone: 'warn', text: 'Svakere enn sist' };
    if (p !== null && p < 0) return { id: 'turn', tone: 'good', text: 'Tilbake i pluss' };
    return { id: 'steady', tone: 'neutral', text: 'Stabilt' };
  }

  // Kostnadene per kategori, største først, og den som økte mest mot måneden før (minst 10 % og 1 000 kr).
  function costBreakdown(m, prev) {
    if (!m.costs) return null;
    var pc = prev && prev.costs ? prev.costs : null;
    var list = Config.costCategories.map(function (c) {
      var v = m.costs[c.id] || 0, before = pc ? pc[c.id] || 0 : null;
      return { id: c.id, label: c.label, color: c.color, value: v, change: before === null ? null : v - before, before: before };
    }).filter(function (c) { return c.value > 0; });
    var total = list.reduce(function (s, c) { return s + c.value; }, 0);
    if (total <= 0) return null;
    var grew = null;
    list.forEach(function (c) {
      if (c.id === 'investering' || c.change === null || c.change < 1000 || c.change < c.before * 0.1) return;   // fase 70: investeringer er valg, ikke en kostnad som løper
      if (!grew || c.change > grew.change) grew = c;
    });
    list.forEach(function (c) { c.share = c.value / total; c.grew = c === grew; });
    return { list: list, total: total, grew: grew ? grew.id : null };
  }

  // Fase 111: hvor inntektene kom fra, per kategori. Vises bare når det er mer enn én kilde. «grew» er den som økte mest.
  function incomeBreakdown(m, prev) {
    if (!m.incomes) return null;
    var pi = prev && prev.incomes ? prev.incomes : null;
    var list = Config.incomeCategories.map(function (c) {
      var v = m.incomes[c.id] || 0, before = pi ? pi[c.id] || 0 : null;
      return { id: c.id, label: c.label, color: c.color, value: v, change: before === null ? null : v - before, before: before };
    }).filter(function (c) { return c.value > 0; });
    var total = list.reduce(function (s, c) { return s + c.value; }, 0);
    if (total <= 0 || list.length < 2) return null;
    var grew = null;
    list.forEach(function (c) {
      if (c.change === null || c.change < 1000 || c.change < c.before * 0.1) return;
      if (!grew || c.change > grew.change) grew = c;
    });
    list.forEach(function (c) { c.share = c.value / total; c.grew = c === grew; });
    return { list: list, total: total, grew: grew ? grew.id : null };
  }

  // Privatøkonomien i én linje (når Privatliv er låst opp).
  function personalLine(state) {
    if (!state.ui || !state.ui.unlocked.privat || !state.person) return null;
    var hist = state.investments ? state.investments.history : [];
    var a = hist[hist.length - 1], b = hist[hist.length - 2];
    var invest = a && b && a.gain !== undefined && b.gain !== undefined && Focus.on(state, 'investments') ? a.gain - b.gain : null;
    var fc = Focus.on(state, 'football') && state.football, club = fc && fc.lastMonth ? { name: fc.name, net: fc.lastMonth.net, account: fc.account } : null;   // fase 33
    var sr = typeof Steward !== 'undefined' && Steward.active(state) ? Steward.lastReport(state) : null;   // fase 94: forvalterens rapport
    var steward = sr && state.day - sr.day <= 3 ? { text: Steward.reportText(sr), change: sr.change, fee: sr.fee } : null;
    var gl = typeof Steward !== 'undefined' ? Steward.lastGift(state) : null;   // fase 95: den faste gaven
    var gift = gl && state.day - gl.day <= 3 ? { amount: gl.amount, skipped: gl.skipped, cause: Charity.cause(gl.cause).label } : null;
    return { salary: state.person.salary || 0, wealth: state.personalWealth, invest: invest, club: club, steward: steward, gift: gift,
      stress: Math.round(state.person.stress), stressTone: state.person.stress >= 70 ? 'bad' : state.person.stress >= 45 ? 'warn' : 'good' };
  }

  // Hendelsene gruppert etter område (Config.logAreas), med de fem første synlige.
  // Fase 52: like hendelser i samme område slås sammen (count), i rekkefølgen den første kom.
  function groupEvents(events) {
    return Config.logAreas.map(function (a) {
      var list = [], seen = {};
      events.forEach(function (l) {
        if ((l.area || 'drift') !== a.id) return;
        var key = l.type + '|' + l.text;
        if (seen[key]) { seen[key].count++; return; }
        seen[key] = { day: l.day, type: l.type, text: l.text, area: l.area, count: 1 };
        list.push(seen[key]);
      });
      return { id: a.id, label: a.label, icon: a.icon, events: list };
    }).filter(function (g) { return g.events.length; });
  }

  // ---------- Årsrapport ----------

  // Er dagen som nettopp ble spilt, siste dag i et år?
  function yearJustEnded(state) {
    return !!state.today && state.today.day % (Config.monthLength * 12) === 0 && state.yearHistory.length > 0;
  }

  // Oppsummering av et år (standard: det som nettopp er ferdig): tall mot året før, månedene,
  // høydepunkter fra tidslinjen, prestasjoner og de største hendelsene. Fase 30: egen skjerm.
  function yearReport(state, year) {
    var hist = state.yearHistory;
    var idx = year === undefined ? hist.length - 1 : hist.findIndex(function (h) { return h.year === year; });
    var y = hist[idx];
    if (!y) return null;
    var prev = idx > 0 ? hist[idx - 1] : null;
    var perYear = Config.monthLength * 12;
    var from = (y.year - 1) * perYear, to = y.year * perYear;
    var achievements = Achievements.LIST.filter(function (a) {
      var d = state.achievements[a.id];
      return d && d > from && d <= to;
    }).map(function (a) { return a.title; });
    // Fase 53: prestasjonene står samlet (achievements), og kalenderpåminnelsene (📅) er ikke høydepunkter.
    var events = state.log.filter(function (l) {
      return l.day > from && l.day <= to && (l.type === 'good' || l.type === 'bad') && !/år \d+: (overskudd|underskudd)/.test(l.text) &&
        !/Prestasjon låst opp|^📅/.test(l.text) &&
        /[🚀🦄⚖️🤝🏗️👶❤️💔👑🏆]|Ny fane|lansert|startet|kjøpte|børs|konkurs/i.test(l.text);
    }).slice(0, 6);
    var months = state.monthHistory.filter(function (m) { return m.endDay > from && m.endDay <= to; }).map(function (m) {
      return { day: m.endDay, label: Config.monthNames[Engine.calendar(m.endDay).month], profit: m.profit, revenue: m.revenue };
    });
    var best = null, worst = null;
    months.forEach(function (m) {
      if (!best || m.profit > best.profit) best = m;
      if (!worst || m.profit < worst.profit) worst = m;
    });
    var highlights = ((state.timeline && state.timeline.list) || []).filter(function (e) { return e.day > from && e.day <= to; })
      .map(function (e) { return { day: e.day, icon: e.icon, text: e.text, big: !!e.big }; });
    var given = y.donated !== undefined ? y.donated - (prev && prev.donated !== undefined ? prev.donated : 0) : null;
    var growth = prev && prev.valuation > 0 ? y.valuation / prev.valuation - 1 : null;
    var fmt = Engine.formatMoney;
    var summary = (y.profit >= 0 ? 'Året ga et overskudd på ' : 'Året ga et underskudd på ') + fmt(Math.abs(y.profit)) + '.' +
      (growth !== null ? ' Selskapet er verdt ' + Math.round(Math.abs(growth) * 100) + ' % ' + (growth >= 0 ? 'mer' : 'mindre') + ' enn for et år siden.' : '') +
      (best && months.length > 1 ? (best.profit >= 0 ? ' Beste måned var ' : ' Minst tap var i ') + best.label + '.' : '');
    return { year: y.year, now: y, prev: prev, achievements: achievements, events: events, months: months, best: best, worst: worst,
      highlights: highlights, given: given, growth: growth, summary: summary,
      years: hist.map(function (h) { return h.year; }) };
  }

  // ---------- «Mens du spolte» (fase 14) ----------
  // catchUpStart tas når spilleren setter opp farten (5x eller mer); catchUp lager oppsummeringen
  // når farten settes ned igjen. Null hvis det har gått for få dager til at det er verdt å vise.
  var CATCHUP_MIN_DAYS = 7;
  var ROUTINE = /^(Kundene betalte|Leveranse fra|Levert:|Automatisk bestilling|Autobestilt:|Papirarbeidet er under kontroll)/;   // skjer hele tiden
  var MONTH_LINE = /^[A-ZÆØÅ][a-zæøå]+ år \d+: /;   // «Mars år 4: overskudd …» står allerede i rapportene
  function catchUpStart(state) {
    return { day: state.day, money: state.money, valuation: Engine.valuation(state),
      achievements: Object.keys(state.achievements).length, employees: Group.employeeCount(state),
      // Linjer som alt finnes for i dag – resten av dagens linjer kom etter at spolingen startet.
      sameDayLog: state.log.filter(function (l) { return l.day === state.day; }).length };
  }

  function catchUp(state, start, minDays) {
    if (!start) return null;
    var days = state.day - start.day;
    if (days < (minDays === undefined ? CATCHUP_MIN_DAYS : minDays)) return null;
    var fmt = Engine.formatMoney;
    // Loggen har nyeste først: de første linjene fra startdagen er de som kom etter at spolingen startet.
    var newSameDay = state.log.filter(function (l) { return l.day === start.day; }).length - (start.sameDayLog || 0);
    var entries = state.log.filter(function (l) {
      if (l.day < start.day) return false;
      if (l.day === start.day) { if (newSameDay <= 0) return false; newSameDay--; }
      return l.type !== 'info' && !MONTH_LINE.test(l.text) && !ROUTINE.test(l.text);
    });
    var rank = { bad: 0, warn: 1, good: 2 };
    var picked = entries.slice().sort(function (a, b) { return (rank[a.type] - rank[b.type]) || (b.day - a.day); }).slice(0, 6);
    picked.sort(function (a, b) { return a.day - b.day; });
    var value = Engine.valuation(state);
    var employees = Group.employeeCount(state);
    var newAch = Object.keys(state.achievements).length - start.achievements;
    var cards = [
      { label: 'Kassa', value: fmt(state.money), raw: state.money, delta: state.money - start.money, money: true },
      { label: 'Selskapets verdi', value: fmt(value), raw: value, delta: value - start.valuation, money: true },
      { label: 'Ansatte i alt', value: String(employees), delta: employees - start.employees }
    ];
    if (newAch > 0) cards.push({ label: 'Nye prestasjoner', value: String(newAch), delta: 0 });
    return {
      days: days,
      title: days + ' dager har gått',
      cards: cards,
      events: picked.map(function (l) { return { day: l.day, type: l.type, text: l.text }; }),
      counts: {
        good: entries.filter(function (l) { return l.type === 'good'; }).length,
        bad: entries.filter(function (l) { return l.type === 'bad'; }).length,
        warn: entries.filter(function (l) { return l.type === 'warn'; }).length
      },
      advice: advice(state)
    };
  }

  // Er dagen som nettopp ble spilt, siste dag i en måned?
  function monthJustEnded(state) {
    return !!state.today && state.today.day % Config.monthLength === 0;
  }

  // Faner som låses opp ved milepæler (Drift, Finansiering og Logg er åpne fra start).
  // Fase 51: rekkefølgen her er rekkefølgen fanene kommer i (Marked først, Oversikt etter to måneder).
  var TAB_MILESTONES = [
    { tab: 'marked', label: 'Marked og forsyning',
      reason: 'Du har drevet en hel måned. Nå kan du velge leverandører, følge med på konkurrentene og markedsføre deg.', short: 'leverandører, konkurrenter og markedsføring.',
      check: function (s) { return s.monthHistory.length >= 1; } },
    { tab: 'ansatte', label: 'Ansatte',
      reason: 'Du har gått med overskudd en hel måned. Nå kan du ansette folk.', short: 'nå kan du ansette folk.',
      check: function (s) { return s.employees.length > 0 || s.monthHistory.some(function (m) { return m.profit > 0; }); } },
    { tab: 'oversikt', label: 'Oversikt',
      reason: 'Nå er det mer å holde styr på. Oversikten samler kassa, resultat, det viktigste å gjøre og ett tall fra hver fane.', short: 'det viktigste fra alle fanene samlet.',
      check: function (s) { return s.monthHistory.length >= 2; } },
    { tab: 'konsern', label: 'Konsern og børs',
      reason: 'Du har 250 000 kr i kassa. Nå kan du utvide med datterselskaper og oppkjøp.', short: 'datterselskaper og oppkjøp.',
      check: function (s) { return s.money >= 250000 || s.subsidiaries.length > 0; } },
    { tab: 'privat', label: 'Privatliv',
      reason: 'Et halvt år har gått. Nå kan du ta ut lønn, kjøpe ting og tenke på familien.', short: 'lønn, eiendeler og familie.',
      check: function (s) { return s.day > 180 || s.personalWealth > 0 || !!s.person.partner; } }
  ];

  // Låser opp en fane som har nådd milepælen. Returnerer de nye (høyst én).
  // Fase 51: én fane om gangen, med minst UNLOCK_GAP dager mellom, så den første måneden ikke ender i fire varsler.
  var UNLOCK_GAP = 5;
  function lastUnlock(state) {
    return TAB_MILESTONES.reduce(function (d, m) { return Math.max(d, state.ui.unlocked[m.tab] || 0); }, 0);
  }
  function unlockTabs(state) {
    var last = lastUnlock(state);
    if (last && state.day - last < UNLOCK_GAP) return [];
    for (var i = 0; i < TAB_MILESTONES.length; i++) {
      var m = TAB_MILESTONES[i];
      if (!state.ui.unlocked[m.tab] && m.check(state)) {
        state.ui.unlocked[m.tab] = state.day;
        state.ui.newTabs[m.tab] = true;
        Engine.log(state, 'good', 'Ny fane: «' + m.label + '»: ' + (m.short || m.reason));   // fase 85: kort i loggen
        return [m.tab];
      }
    }
    return [];
  }

  // ---------- Råd for hver fane ----------
  // Samme form som RULES, men bare om det fanen handler om. Handlingen peker til et element i fanen.
  var fmt = function (n) { return Engine.formatMoney(n); };

  function nextSpecialDay(s, within) {
    for (var d = 1; d <= within; d++) {
      var c = Engine.calendarDay(s, s.day + d);
      if (c && c.mult > 1 && !Engine.calendarDay(s)) return { day: d, label: c.label, mult: c.mult };
    }
    return null;
  }

  var TAB_RULES = {
    marked: [
      function (s) {
        var days = Supply.daysLeft(s);
        if (days <= 2 && !s.supply.orders.length) return { topic: 'raw', tone: 'bad', text: 'Råvarene rekker bare ' + days + ' dager, og ingenting er på vei. Bestill nå!',
          action: { label: 'Til leverandørene', tab: 'marked', focus: 'suppliers' } };
      },
      function (s) {
        var next = nextSpecialDay(s, 10);
        if (next) return { tone: 'good', text: next.label + ' om ' + next.day + (next.day === 1 ? ' dag' : ' dager') + ': +' +
          Math.round((next.mult - 1) * 100) + ' % kunder. Fyll lageret og vurder en kampanje.',
          action: { label: 'Til lageret', tab: 'marked', focus: 'supply-facts' } };
      },
      function (s) {
        if (s.competitors.length && Competitors.demandMult(s) < 0.8) return { tone: 'warn', text: 'Konkurrentene tar ' +
          Math.round((1 - Competitors.demandMult(s)) * 100) + ' % av kundene dine. Merkevare beskytter deg, så kjør en kampanje.',
          action: { label: 'Til markedsføring', tab: 'marked', focus: 'channels' } };
      },
      function (s) {
        if (Supply.quality(s) < 0.95) return { tone: 'warn', text: 'Råvarene på lageret holder lav kvalitet, og det koster deg kunder. En bedre leverandør gir flere kunder.',
          action: { label: 'Til leverandørene', tab: 'marked', focus: 'suppliers' } };
      },
      function (s) {
        if (Products.busy(s) || s.day < 60) return;
        var next = Products.list(s).filter(function (p) { return !Products.has(s, p.id); })[0];
        if (next && s.money > next.cost * 3) return { tone: 'good', text: 'Du har råd til å utvikle ' + next.label.toLowerCase() + ' (' +
          fmt(next.cost) + '): ' + Products.effectText(next) + '.', action: { label: 'Til produktutvikling', tab: 'marked', focus: 'products' } };
      },
      function (s) {
        if (!s.supply.contract && s.day > 90 && s.employees.length >= 2) return { tone: 'good', text: 'Salget er jevnt. En fast avtale med en leverandør gir 10 % lavere pris.',
          action: { label: 'Til fast avtale', tab: 'marked', focus: 'contract' } };
      }
    ],
    ansatte: [
      // Fase 44: en rolle med mye mer folk enn den trenger koster lønn uten å gi noe
      function (s) {
        var r = Staff.idleRole(s);
        if (r) return { topic: 'idle-staff', tone: 'warn', text: r.label + ' har ' + String(Math.round(r.surplus * 10) / 10).replace('.', ',') +
          ' t/dag mer enn bedriften trenger, omtrent ' + r.people + (r.people === 1 ? ' ansatt' : ' ansatte') + ' (' + Engine.formatMoney(r.cost) +
          '/mnd) gjør lite. Flytt noen til en annen rolle, eller si opp.', action: { label: 'Til rollene', tab: 'ansatte', focus: 'staff-roles' } };
      },
      function (s) {
        var prod = Engine.totalHours(s, 'production'), room = Engine.productionRoom(s);
        if (prod > room * 1.1) return { tone: 'warn', text: 'Lokalet har bare plass til ' + room + ' produksjonstimer om dagen, men du har ' +
          Math.round(prod) + '. Timene ut over det gir lite. Flytt til et større lokale.', action: { label: 'Til Vekst', tab: 'drift', focus: 'growth' } };
      },
      function (s) {
        var sales = Engine.totalHours(s, 'sales'), room = Engine.salesRoom(s);
        if (sales > room * 1.1) return { tone: 'warn', text: 'Utsalgsstedene har plass til ' + room + ' salgstimer om dagen, men du har ' +
          Math.round(sales) + '. Åpne et nytt utsalgssted, ellers gir de nye selgerne lite.', action: { label: 'Til Vekst', tab: 'drift', focus: 'growth' } };
      },
      function (s) {
        var low = s.employees.filter(function (e) { return e.motivation < 40; });
        if (low.length) return { tone: 'warn', text: (low.length === 1 ? low[0].name + ' er' : low.length + ' ansatte er') +
          ' lite motivert og jobber dårligere. Lønnsøkning eller en personalleder hjelper.',
          action: { label: 'Til de ansatte', tab: 'ansatte', focus: 'employees' } };
      },
      function (s) {
        var under = s.employees.filter(function (e) { return Staff.underpaid(e, 0.9); });   // fase 44: ikke de som har lønnen de ba om
        if (under.length) return { tone: 'warn', text: under.length + (under.length === 1 ? ' ansatt tjener' : ' ansatte tjener') +
          ' godt under markedslønn. De blir mindre motivert og lettere å lokke bort.',
          action: { label: 'Til de ansatte', tab: 'ansatte', focus: 'employees' } };
      },
      function (s) {
        if (!Staff.leaders(s).length && s.employees.length >= 6) return { tone: 'good', text: 'Du har mange ansatte. Gjør en av dem til personalleder: mindre papirarbeid og mer motiverte folk.',
          action: { label: 'Til de ansatte', tab: 'ansatte', focus: 'employees' } };
      },
      function (s) {
        var cand = s.employees.filter(function (e) { return e.skill <= 2 && Staff.canTrain(s, e.id); });
        if (cand.length && s.money > 50000) return { tone: 'good', text: 'Et kurs gjør ' + cand[0].name + ' flinkere (' + fmt(Staff.trainingCost(cand[0])) + ').',
          action: { label: 'Til de ansatte', tab: 'ansatte', focus: 'employees' } };
      }
    ],
    konsern: [
      function (s) {
        var n = s.subsidiaries.filter(function (x) { return x.management === 'none'; }).length;
        if (n) return { topic: 'leaderless', tone: 'warn', text: n + (n === 1 ? ' datterselskap mangler' : ' datterselskaper mangler') + ' leder og går dårlig. Led det selv eller ansett en direktør.',
          action: { label: 'Til direktørene', tab: 'konsern', focus: 'directors' } };
      },
      function (s) {
        var loss = s.subsidiaries.filter(function (x) { return x.lastMonthProfit < 0; });
        if (loss.length) return { tone: 'warn', text: loss.map(function (x) { return x.name; }).slice(0, 2).join(' og ') +
          (loss.length > 2 ? ' m.fl.' : '') + ' gikk med underskudd forrige måned. Bytt leder, eller vurder å selge.',
          action: { label: 'Til selskapene', tab: 'konsern', focus: 'subsidiaries' } };
      },
      function (s) {
        if (s.stock.listed && s.stock.pressure >= 2) return { tone: 'warn', text: 'Aksjonærene er misfornøyde. Bedre resultater eller utbytte roer dem.',
          action: { label: 'Til børsen', tab: 'konsern', focus: 'stock-panel' } };
      },
      function (s) {   // fase 118: prisene på flyrutene kan gi mer
        var t = typeof Airline !== 'undefined' ? Airline.trouble(s) : null;
        if (t && !t.autoPrice && t.priceGain >= Config.airline.priceAdviceMin) return { topic: 'air-price', tone: 'good',
          text: 'Nye priser på ' + (t.priceChanges === 1 ? '1 flyrute' : t.priceChanges + ' flyruter') + ' gir rundt ' + fmt(t.priceGain) + ' mer i måneden. Du kan også la prisene justeres automatisk.',
          action: { label: 'Juster prisene', tab: 'konsern', focus: 'air-price-all' } };
      },
      function (s) {
        if (Space.founded(s) && s.space.rocket && s.space.rocket.ready) return { tone: 'good', text: 'Raketten er klar for oppskyting (' +
          Math.round(Space.chance(s) * 100) + ' % sjanse for å lykkes).', action: { label: 'Til romselskapet', tab: 'konsern', focus: 'space' } };
      },
      function (s) { return Endgame.advice(s); },   // fase 109: kassa ligger stille – neste store mål
      function (s) {
        var p = Projects.list().filter(function (x) { return !Projects.has(s, x.id); })[0];
        if (p && s.money > p.cost * 1.5) return { tone: 'good', text: 'Du har råd til et megaprosjekt: ' + p.label.toLowerCase() + ' (' + fmt(p.cost) + ').',
          action: { label: 'Til megaprosjekter', tab: 'konsern', focus: 'megaprojects' } };
      },
      function (s) {
        if (!s.subsidiaries.length) return { tone: 'good', text: 'Velg et land på kartet og start ditt første datterselskap, eller kjøp et som er til salgs.',
          action: { label: 'Til kartet', tab: 'konsern', focus: 'world-map' } };
      }
    ],
    privat: [
      function (s) {
        if (s.person.health < 40) return { topic: 'health', tone: 'bad', text: 'Helsa di er dårlig (' + Math.round(s.person.health) + '/100). Ta ferie og jobb mindre.',
          action: { label: 'Til deg', tab: 'privat', focus: 'person' } };
      },
      function (s) {
        if (s.person.stress >= 75) return { topic: 'stress', tone: 'warn', text: 'Du er svært stresset. Ta ferie, frigjør timer eller kjøp en hytte.',
          action: { label: 'Til deg', tab: 'privat', focus: 'person' } };
      },
      function (s) {
        if (s.person.partner && s.person.partner.happiness < 30) return { tone: 'warn', text: s.person.partner.name +
          ' savner deg. Frigjør minst 2 timer om dagen, eller ta ferie. Ellers kan forholdet ta slutt.',
          action: { label: 'Til familien', tab: 'privat', focus: 'family' } };
      },
      function (s) {
        if (Personal.age(s) >= 55 && !Personal.adultChildren(s).length) return { tone: 'warn', text: 'Du har ingen voksen arving. Uten en arv går selskapet ut av familien når du gir deg.',
          action: { label: 'Til familien', tab: 'privat', focus: 'family' } };
      },
      function (s) {
        var ch = Personal.adultChildren(s).filter(function (c) { return !c.trainee; })[0];
        if (ch) return { tone: 'good', text: ch.name.split(' ')[0] + ' er voksen. Opplæring i bedriften gjør hen til en bedre arving.',
          action: { label: 'Til familien', tab: 'privat', focus: 'family' } };
      },
      function (s) {
        if (!s.person.salary && s.personalWealth <= 0 && s.lastMonthProfit > 30000) return { tone: 'good', text: 'Du tar ikke ut lønn. Privat formue trengs til ferie, eiendeler og familie.',
          action: { label: 'Til lønnen', tab: 'privat', focus: 'person' } };
      },
      function (s) {
        // Retting: store summer som står ledig privat (mer enn bufferen og mer enn i fond) gir ingen avkastning.
        if (!Focus.on(s, 'investments') || !s.investments) return null;
        var idle = s.personalWealth - Steward.cashReserve(s), funds = s.investments.funds || {};
        var inFunds = Object.keys(funds).reduce(function (t, k) { return t + (funds[k].value || 0); }, 0);
        if (idle < Config.investments.steward.idleAdvice || idle <= inFunds) return null;
        var st = Steward.active(s), amount = Endgame.fmt(idle);
        if (st && s.steward.invest.cash > 0) return null;   // forvalteren setter allerede inn av dem hver måned
        return { topic: 'idle-private', tone: 'warn', text: amount + ' står ledig privat uten avkastning, mer enn du har i fond. ' +
            (st ? 'Forvalteren kan sette inn en del av dem hver måned.' : 'Sett noe i fond, eller la en forvalter gjøre det.'),
          action: { label: st ? 'Til forvalteren' : 'Til investeringene', tab: 'privat', focus: st ? 'steward-cash' : 'investments-card' } };
      }
    ]
  };

  function tabStatus(state, tab) {
    var rules = TAB_RULES[tab];
    if (!rules) return null;
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i](state);
      if (r && r.action && Focus.hides(state, r.action.focus)) continue;   // fase 91: råd om et avskrudd system
      if (r) return r;
    }
    return null;
  }

  // ---------- Varsler ----------
  // Ting som haster nå, vist i varsellinjen og bak bjella. Hvert varsel har et emne (topic), det samme som rådet
  // om samme sak har, så varsellinjen ikke gjentar det som allerede står i «Nå bør du».
  function unlocked(s, tab) { return !s.ui || !!s.ui.unlocked[tab]; }
  // Fase 55: dager til konkurs for den forfalte regningen som har kortest tid igjen (null uten forfalte).
  function overdueLeft(s) {
    var due = s.bills.filter(function (b) { return b.overdue; });
    if (!due.length) return null;
    return Math.max(0, Math.min.apply(null, due.map(function (b) { return Config.graceDays - (s.day - b.dueDay); })));
  }
  function dayWord(d) { return d <= 0 ? 'i dag' : d === 1 ? '1 dag' : d + ' dager'; }

  // Fase 55: en forfalt regning med så få dager igjen at spillet bør stoppe (én gang per regning).
  function dangerBill(s, days) {
    if (!days || !s.ui) return null;
    var seen = s.ui.dangerPaused || {};
    return s.bills.filter(function (b) { return b.overdue && !seen[b.id] && Config.graceDays - (s.day - b.dueDay) <= days; })
      .sort(function (a, b) { return a.dueDay - b.dueDay; })[0] || null;
  }
  function markDanger(s, bill) {
    if (!s.ui.dangerPaused) s.ui.dangerPaused = {};
    var ids = s.bills.map(function (b) { return String(b.id); });
    Object.keys(s.ui.dangerPaused).forEach(function (k) { if (ids.indexOf(k) < 0) delete s.ui.dangerPaused[k]; });   // betalte regninger
    s.ui.dangerPaused[bill.id] = s.day;
  }

  // Alle varsler. Fase 55: også fanemerkene telles herfra (tabCounts), og id-en er fast per emne.
  // level: hvor ille det er – et lukket varsel kommer tilbake bare når level blir høyere. count: antall til fanemerket.
  function alerts(s) {
    var money = Engine.formatMoney, list = [];
    var overdue = s.bills.filter(function (x) { return x.overdue; });
    if (overdue.length) {
      var sum = overdue.reduce(function (t, b) { return t + b.amount; }, 0), left = overdueLeft(s);
      list.push({ id: 'bills', topic: 'bills', cls: 'bad', icon: '!', tab: 'drift', focus: 'cashflow', go: 'Til regningene', everywhere: true,
        count: overdue.length, level: overdue.length * 100 + (Config.graceDays - left), pay: overdue.length > 1 ? 'Betal alle' : 'Betal',
        text: (overdue.length === 1 ? overdue[0].text + ' (' + money(sum) + ') er forfalt' : overdue.length + ' forfalte regninger, ' + money(sum)) +
          '. ' + (overdue.length === 1 ? 'Konkurs om ' : 'Første frist om ') + dayWord(left) + '.' });
    }
    if (!Engine.adminOk(s)) {
      // Fase 116: si hvor mange regninger som forfaller snart, og når den første kommer (de blir purret med en gang).
      var soon = s.bills.filter(function (b) { return !b.overdue && b.dueDay - s.day <= Config.adminLatePayDays; });
      var first = soon.reduce(function (m, b) { return Math.min(m, b.dueDay); }, Infinity);
      list.push({ id: 'admin', topic: 'admin', cls: 'warn', icon: '⚠', tab: 'drift', focus: 'hours-row-admin', go: 'Til timene', level: soon.length,
        text: 'Papirarbeidet er ' + String(Math.round(s.adminBacklog * 10) / 10).replace('.', ',') + ' t etter. ' +
          (soon.length ? (soon.length === 1 ? '1 regning forfaller ' : soon.length + ' regninger forfaller ') +
            (first <= s.day ? 'i dag' : 'om ' + dayWord(first - s.day)) + ' og blir betalt for sent, med purregebyr.'
            : 'Regninger betales for sent.') + ' Kundene får ikke fakturaer.' });
    }
    if (unlocked(s, 'marked') && Supply.daysLeft(s) <= 2 && !s.supply.orders.length) {
      list.push({ id: 'raw', topic: 'raw', cls: 'warn', icon: '⚠', tab: 'marked', focus: 'suppliers', go: 'Bestill', level: 3 - Supply.daysLeft(s),
        text: 'Råvarene rekker ' + (Supply.daysLeft(s) <= 0 ? 'ikke en dag til' : Supply.daysLeft(s) === 1 ? '1 dag til' : '2 dager til') + ', og ingenting er på vei.' });
    }
    // Fase 78: stamkundene i kundeklubben går tomhendte hjem
    var clubLost = s.club ? Club.emptyLoss(s) : 0;
    if (clubLost >= Math.max(Config.club.alertMin, Club.members(s) * Config.club.alertShare) && Club.members(s) >= 10) {
      // Fase 117: lager du allerede så mye kapasiteten tillater, er det kapasiteten som mangler, ikke viljen til å lage mer.
      var full = s.business.autoProduction || s.business.production >= Engine.capacity(s);
      list.push({ id: 'club-empty', topic: 'club-empty', cls: 'warn', icon: '💳', tab: 'drift', tabs: ['marked'],
        focus: full ? 'hours-row-production' : 'production', go: full ? 'Til timene' : 'Til produksjonen',
        level: Math.ceil(clubLost),
        text: 'Medlemmer i kundeklubben ' + Engine.shortage(s).went + '. ' + (clubLost < 1.5 ? 'Ett' : Math.round(clubLost)) + ' har meldt seg ut de siste ' +
          Config.club.alertDays + ' dagene. ' + (full ? 'Kapasiteten rekker ikke på travle dager.' : 'Lag mer.') });
    }
    var delayed = s.supply.orders.filter(function (o) { return o.delayed; }).length;
    if (unlocked(s, 'marked') && delayed) {
      list.push({ id: 'orders-delayed', topic: 'raw', cls: 'warn', icon: '🚚', tab: 'marked', focus: 'orders', count: delayed, level: delayed,
        text: (delayed === 1 ? 'En leveranse er forsinket.' : delayed + ' leveranser er forsinket.') });
    }
    // Fase 44: ansatte som ikke har noe å gjøre
    // Fase 101: bare når rollen har hatt for mange hver dag de siste to ukene (Staff.steadyIdle), ikke på en rolig dag.
    var idle = unlocked(s, 'ansatte') ? Staff.steadyIdle(s) : null;
    if (idle) {
      list.push({ id: 'idle-staff', level: idle.people, topic: 'idle-staff', cls: 'warn', icon: '⚠', tab: 'ansatte', focus: 'staff-roles', go: 'Til rollene',
        text: idle.label + ' har hatt minst ' + idle.people + (idle.people === 1 ? ' ansatt' : ' ansatte') + ' for mye hver dag de siste ' + idle.days +
          ' dagene (' + Engine.formatMoney(idle.cost) + '/mnd).' });
    }
    var lowMot = unlocked(s, 'ansatte') ? s.employees.filter(function (e) { return e.motivation < 40; }).length : 0;
    if (lowMot) {
      list.push({ id: 'motivation', topic: 'motivation', cls: 'warn', icon: '⚠', tab: 'ansatte', focus: 'employees', go: 'Til de ansatte', count: lowMot, level: lowMot,
        text: (lowMot === 1 ? 'En ansatt har' : lowMot + ' ansatte har') + ' lav motivasjon og kan slutte.' });
    }
    // Retting: obligasjonen forfaller med hele beløpet. Si fra et år før hvis kassa ikke ser ut til å rekke.
    var bond = Engine.bondDue(s), bcfg = Config.bonds;
    if (bond && bond.short > 0 && bond.days <= bcfg.warnMonths * Config.monthLength) {
      var bMonths = Math.max(0, Math.ceil(bond.days / Config.monthLength)), big = Endgame.fmt;
      list.push({ id: 'bond-due', topic: 'bond-due', cls: bMonths <= bcfg.urgentMonths ? 'bad' : 'warn', icon: '⚠', tab: 'finans', focus: 'loans', go: 'Til lånene',
        level: bcfg.warnMonths - bMonths + 1,
        text: 'Obligasjonslånet på ' + big(bond.loan.remaining) + ' forfaller ' + (bMonths <= 1 ? 'innen en måned' : 'om ' + bMonths + ' mnd') +
          '. Med dagens takt har kassa rundt ' + big(Math.max(0, bond.projected)) + ' da, ' + big(bond.short) + ' for lite. ' +
          'Spar opp, betal ned litt nå eller ta banklån i tide, ellers blir det konkurs.' });
    }
    var leaderless = s.subsidiaries.filter(function (x) { return x.management === 'none'; }).length;
    if (leaderless) {
      list.push({ id: 'leaderless', count: leaderless, level: leaderless, topic: 'leaderless', cls: 'warn', icon: '⚠', tab: 'konsern', focus: 'directors', go: 'Til direktørene',
        text: leaderless + (leaderless === 1 ? ' datterselskap mangler' : ' datterselskaper mangler') + ' leder og går dårlig.' });
    }
    // Fase 101: presset står til neste kvartalsrapport. Ligger kvartalet an til å slå forventningene, er det ingenting å gjøre, så varselet venter.
    if (s.stock && s.stock.listed && s.stock.pressure >= 2 && Stock.quarterProgress(s).onTrack !== true) {
      list.push({ id: 'stock-pressure', topic: 'stock', cls: 'warn', icon: '📉', tab: 'konsern', focus: 'stock-panel', go: 'Til børsen', level: s.stock.pressure,
        text: 'Du har bommet på forventningene ' + s.stock.pressure + ' kvartaler på rad. Aksjonærene blir utålmodige.' });
    }
    // Fase 118: flyselskapet taper penger. Ruter som taper ved alle priser først (med færre avganger som hjelper),
    // ellers underskuddet forrige måned. Prisene står i rådet (emnet air-price), ikke her.
    var airT = typeof Airline !== 'undefined' ? Airline.trouble(s) : null;
    if (airT && (airT.losing.length || airT.loss < 0)) {
      var r0 = airT.losing[0], city = r0 ? World.market(r0.to).city : '';
      // Retting: si hvor mange avganger den taper med, og at forslaget er et annet antall (før faste kostnader), så tekstene ikke sier imot hverandre.
      var deps = function (n) { return n + (n === 1 ? ' avgang' : ' avganger') + ' i uka'; };
      var fixText = r0 && r0.fix ? ' Med bare ' + deps(r0.fix.weekly) + ' ville den gitt rundt ' + money(r0.fix.profit) + ' i måneden før faste kostnader.'
        : r0 ? ' Prøv et annet fly, eller legg den ned.' : '';
      var withDeps = r0 && r0.weekly ? ' med ' + deps(r0.weekly) : '';
      list.push({ id: 'airline', topic: 'airline', cls: 'warn', icon: '✈️', tab: 'konsern', focus: r0 ? 'air-row-' + r0.to : 'airline-card',
        go: r0 ? 'Til ruta' : 'Til flyselskapet', level: airT.losing.length * 10 + (airT.loss < 0 ? 1 : 0),
        text: r0 ? (airT.losing.length === 1 ? 'Flyruta til ' + city + ' taper penger' + withDeps + ', uansett pris, også over året.'
          : airT.losing.length + ' flyruter taper penger med dagens avganger, uansett pris, også over året, blant dem ' + city + '.') + fixText
          : 'Flyselskapet gikk med ' + money(-airT.loss) + ' i underskudd forrige måned.' });
    }
    if (Engine.investorOffer(s)) {
      list.push({ id: 'investor', topic: 'investor', cls: 'note',   // ikke «info» (det er «i»-knappen)
        icon: '💼', tab: 'finans', focus: 'investor', go: 'Se tilbudet',
        text: 'En investor venter på svar.' });
    }
    // Fase 55: samme grense som fanemerket (80). Over 85 haster det.
    if (s.person.stress >= 80) {
      var hard = s.person.stress >= 85;
      list.push({ id: 'stress', topic: 'stress', cls: hard ? 'bad' : 'warn', icon: hard ? '!' : '⚠', tab: 'privat', focus: 'person', go: 'Ta fri', level: hard ? 2 : 1,
        text: 'Du er svært stresset (' + Math.round(s.person.stress) + '). Ta fri før du går på en smell.' });
    }
    if (s.person.partner && s.person.partner.happiness < 30) {
      list.push({ id: 'partner', topic: 'family', cls: 'warn', icon: '💔', tab: 'privat', focus: 'family', go: 'Til familien',
        text: s.person.partner.name.split(' ')[0] + ' er misfornøyd. Bruk mer tid sammen før det blir brudd.' });
    }
    // Fase 33: klubbkontoen er nesten tom, og formuen din kan ikke dekke lønningene.
    if (s.football && unlocked(s, 'privat')) {
      var fplan = Football.monthlyPlan(s), fneed = Object.keys(fplan.cost).reduce(function (t, k) { return t + fplan.cost[k]; }, 0);
      if (s.football.account < fneed && s.football.account + s.personalWealth < fneed) {
        list.push({ id: 'football-money', topic: 'football', cls: 'warn', icon: '⚽', tab: 'privat', focus: 'football-card',
          text: s.football.name + ' har ikke penger til neste måneds lønninger. Spillerbudsjettet blir halvert hvis du ikke setter inn penger.' });
      }
    }
    // Fase 18: investeringene. Lån nær taket, bygging som står stille, og ferdige prosjekter som venter.
    if (s.investments && unlocked(s, 'privat')) {
      var mframe = s.investments.properties.reduce(function (t, p) { return t + p.value * Config.investments.mortgage.maxShare; }, 0);
      var mloan = Investments.totalLoan(s);
      if (mloan > 0 && mloan > mframe * 0.8) {
        list.push({ id: 'mortgage', topic: 'invest', cls: 'warn', icon: '⚠', tab: 'privat', focus: 'investments',
          text: 'Boliglånene er ' + Math.round(mloan / mframe * 100) + ' % av lånerammen. Faller boligprisene, kan det bli trangt.' });
      }
      s.investments.projects.forEach(function (p) {
        if (p.waiting > 0) {
          list.push({ id: 'build-wait-' + p.id, topic: 'invest', cls: 'warn', icon: '⚠', tab: 'privat', focus: 'investments',
            text: Build.name(p) + ' står stille: mangler ' + money(p.waiting) + ' i privat formue.' });
        } else if (p.stage === 'ferdig') {
          list.push({ id: 'build-done-' + p.id, topic: 'invest', cls: 'warn', icon: '🏗', tab: 'privat', focus: 'investments',
            text: Build.name(p) + ' er ferdig. Velg om du vil selge eller leie ut.' });
        }
      });
    }
    if (s.person.health < 30) {
      list.push({ id: 'health', topic: 'health', cls: 'bad', icon: '!', tab: 'privat', focus: 'person',
        text: 'Helsa di er dårlig (' + Math.round(s.person.health) + '/100).' });
    }
    return list.filter(function (a) { return !Focus.hides(s, a.focus); });   // fase 91: ikke varsler fra avskrudde systemer
  }

  // Rådet som vises øverst i en fane. Drift gir det viktigste rådet for hele spillet – men når Oversikt
  // finnes, samler den alt, og Drift handler bare om hjemmebedriften.
  function headStatus(state, tab) {
    if (tab === 'oversikt') return null;
    if (tab !== 'drift') return tabStatus(state, tab);
    if (!unlocked(state, 'oversikt') || !state.ui) return status(state);
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i](state);
      if (r && (!r.action || r.action.tab === 'drift')) return r;
    }
    return steady(state);
  }

  // Varslene som skal stå i varsellinjen når fanen vises: de som ikke er lukket eller utsatt, og ikke det
  // «Nå bør du» i fanen allerede sier. Bjella viser fortsatt alle.
  // Fase 39: bare varslene for fanen (also = faner som vises sammen med den, f.eks. Marked og Ansatte i den samlede Drift),
  // pluss de som gjelder overalt (forfalte regninger kan gi konkurs).
  function alertLine(state, tab, also) {
    if (tab === 'oversikt') return [];   // «Gjør nå» i oversikten viser dem allerede
    var st = headStatus(state, tab);
    var topic = st && st.topic, tabs = [tab].concat(also || []);
    return alerts(state).filter(function (a) {
      if (isDismissed(state, a)) return false;
      if (topic && a.topic === topic) return false;
      if (a.everywhere) return true;
      return (tabs.indexOf(a.tab) >= 0 || (a.tabs || []).some(function (x) { return tabs.indexOf(x) >= 0; })) && !snoozed(state, a);   // fase 78: varsler i flere faner
    });
  }

  // Fase 39: «Utsett til neste måned». Emnet holdes unna statuslinjen til den første dagen i neste måned.
  function snoozeUntil(state) { return Math.floor((state.day - 1) / Config.monthLength + 1) * Config.monthLength + 1; }
  function snoozed(state, a) {
    var sn = state.ui && state.ui.snoozed;
    return !!(sn && a.topic && sn[a.topic] > state.day && !a.everywhere);
  }
  function snooze(state, topic) {
    if (!state.ui || !topic) return false;
    if (!state.ui.snoozed) state.ui.snoozed = {};
    state.ui.snoozed[topic] = snoozeUntil(state);
    Object.keys(state.ui.snoozed).forEach(function (k) { if (state.ui.snoozed[k] <= state.day) delete state.ui.snoozed[k]; });
    return true;
  }

  // ---------- Fanemerker ----------
  // Hvor mange ting som venter i hver fane, og hvor den første er (fanen åpnes der).
  // Loggen (uleste linjer) telles i visningen, siden den husker hva du har sett.
  // Fase 55: fra samme liste som varslene (alerts), så merket og bjella aldri er uenige.
  var CLS_RANK = { bad: 3, warn: 2, note: 1 };
  function tabCounts(s) {
    var out = {};
    alerts(s).forEach(function (a) {
      var t = out[a.tab];
      if (!t) t = out[a.tab] = { n: 0, focus: a.focus, cls: a.cls };
      t.n += a.count || 1;
      if ((CLS_RANK[a.cls] || 0) > (CLS_RANK[t.cls] || 0)) t.cls = a.cls;
    });
    return out;
  }

  // Fase 55: et lukket varsel er skjult til det blir verre (høyere level) eller forsvinner.
  function isDismissed(state, a) {
    var ui = state.ui;
    if (!ui || !ui.dismissed || !ui.dismissed[a.id]) return false;
    var lvl = (ui.dismissLevel || {})[a.id];
    return lvl === undefined || (a.level || 0) <= lvl;   // uten nivå (eldre lagring): lukket til det er løst
  }
  function dismiss(state, a) {
    if (!state.ui.dismissLevel) state.ui.dismissLevel = {};
    state.ui.dismissed[a.id] = state.day;
    state.ui.dismissLevel[a.id] = a.level || 0;
  }

  // ---------- Oversikt ----------
  var TONE_RANK = { bad: 0, warn: 1, good: 2, neutral: 3 };
  var TAB_LABELS = { drift: 'Drift', marked: 'Marked', ansatte: 'Ansatte', konsern: 'Konsern', finans: 'Finans', privat: 'Privat', logg: 'Logg' };

  // De viktigste tingene å gjøre nå, fra alle faner: råd og varsler, ett per emne, det som haster først.
  function todo(state, max) {
    var list = [];
    var add = function (it) {
      if (!it || it.tone === 'neutral') return;
      if (it.action && !unlocked(state, it.action.tab)) return;
      if (list.some(function (x) { return (it.topic && x.topic === it.topic) || x.text === it.text; })) return;
      list.push(it);
    };
    add(status(state));
    Object.keys(TAB_RULES).forEach(function (tab) { if (unlocked(state, tab)) add(tabStatus(state, tab)); });
    alerts(state).forEach(function (a) {
      add({ topic: a.topic, tone: a.cls === 'bad' ? 'bad' : a.cls === 'note' ? 'good' : 'warn', text: a.text, action: { label: 'Vis', tab: a.tab, focus: a.focus } });
    });
    list.sort(function (a, b) { return TONE_RANK[a.tone] - TONE_RANK[b.tone]; });   // stabil: råd før varsler med samme tone
    return list.slice(0, max || 3);
  }

  // Ett nøkkeltall per fane, med tone fra rådet i fanen (bad/warn) så det som trenger deg, synes.
  function tabFigures(state) {
    var money = Engine.formatMoney, s = state, out = [];
    var b = Engine.industry(s);
    // Fase 49: når kommer neste leveranse? Uten bestilling sies ingenting.
    var delivery = function () {
      var orders = s.supply.orders;
      if (!orders.length) return '';
      if (orders.some(function (o) { return o.delayed; })) return ' · levering forsinket';
      var next = Math.min.apply(null, orders.map(function (o) { return o.arrival; })) - s.day;
      return next <= 1 ? ' · levering i morgen' : ' · levering om ' + next + ' d';
    };
    var fig = {
      drift: function () {
        var t = s.today;
        return t ? 'Solgte ' + t.sold + ' ' + b.unit + ' i går · ' + money(t.revenue) : 'Første dag';
      },
      marked: function () {
        return 'Markedsandel ' + Math.round(Competitors.marketShare(s) * 100) + ' % · råvarer for ' + Supply.daysLeft(s) + ' d' + delivery();
      },
      ansatte: function () {
        var n = s.employees.length;
        if (!n) return 'Ingen ansatte ennå';
        var mot = s.employees.reduce(function (t, e) { return t + e.motivation; }, 0) / n;
        return n + (n === 1 ? ' ansatt' : ' ansatte') + ' · motivasjon ' + Math.round(mot);
      },
      konsern: function () {
        var subs = s.subsidiaries, none = subs.filter(function (x) { return x.management === 'none'; }).length;
        if (!subs.length) return 'Ingen datterselskaper ennå';
        if (none) return none + (none === 1 ? ' selskap' : ' selskaper') + ' uten leder (av ' + subs.length + ')';
        var p = subs.reduce(function (t, x) { return t + (x.lastMonthProfit || 0); }, 0);
        return subs.length + (subs.length === 1 ? ' selskap' : ' selskaper') + ' · ' + (p >= 0 ? '+' : '−') + money(Math.abs(p)) + ' forrige måned';
      },
      finans: function () {
        if (Engine.investorOffer(s)) return 'En investor venter på svar';
        var d = Engine.debt(s);
        return (d > 0 ? 'Gjeld ' + money(d) : 'Ingen banklån') + (s.stock.listed ? ' · aksjen ' + money(s.stock.price) : '');
      },
      privat: function () {
        // Fase 18: investeringene med, og avkastningen i år
        var invd = s.investments ? Investments.value(s) : 0;
        var gain = invd ? Investments.gainThisYear(s) : 0;
        return 'Stress ' + Math.round(s.person.stress) + ' · formue ' + money(s.personalWealth) +
          (invd ? ' · investert ' + money(invd) + ' (' + (gain >= 0 ? '+' : '−') + money(Math.abs(gain)) + ' i år)' : '');
      },
      logg: function () {
        return Object.keys(s.achievements).length + ' prestasjoner · ' + s.log.length + ' linjer i loggen';
      }
    };
    Object.keys(TAB_LABELS).forEach(function (tab) {
      if (!unlocked(s, tab)) return;
      var st = tab === 'drift' ? headStatus(s, 'drift') : tabStatus(s, tab);
      var tone = st && (st.tone === 'bad' || st.tone === 'warn') ? st.tone : 'neutral';
      out.push({ tab: tab, label: TAB_LABELS[tab], value: fig[tab](), tone: tone, hint: tone !== 'neutral' ? st.text : '',
        topic: tone !== 'neutral' ? st.topic || null : null });
    });
    return out;
  }

  // ---------- Innføringer ----------
  // Vises øverst i fanen første gang noe nytt dukker opp. state.ui.intros holder styr på hva du har sett.
  var INTROS = [
    { id: 'marked', tab: 'marked', title: 'Marked og forsyning', check: function (s) { return true; }, points: [
      'Leverandørene har ulik pris, kvalitet og leveringstid. Kvalitet gir flere kunder.',
      'Konkurrentene tar kunder. Merkevare fra kampanjer beskytter deg.',
      'Kundene varierer med sesongen. Fyll lageret før travle dager.'] },
    { id: 'ansatte', tab: 'ansatte', title: 'Ansatte', check: function (s) { return true; }, points: [
      'Hver ansatt jobber 7,5 timer om dagen, men gir papirarbeid og lønn.',
      'Godt betalte ansatte er motiverte og lojale. Underbetalte kan bli lokket bort.',
      'Med mange ansatte: kurs gjør dem flinkere, og en personalleder tar seg av 8 stykker.'] },
    { id: 'konsern', tab: 'konsern', title: 'Konsern', check: function (s) { return true; }, points: [
      'Start eller kjøp selskaper i andre land og bransjer. Hvert land har egen skatt, valuta og konkurranse.',
      'Et selskap uten leder går dårlig. Led det selv (koster timer) eller ansett en direktør.',
      'Jo flere selskaper, desto mer koster administrasjonen.'] },
    { id: 'bors', tab: 'konsern', title: 'Børsen', check: function (s) { return Stock.canIpo(s) || s.stock.listed; }, points: [
      'Du kan børsnotere konsernet og hente mye penger ved å selge aksjer.',
      'Aksjonærene vil ha vekst og utbytte. Blir de misfornøyde nok, kan de sparke deg.',
      'Eier du under halvparten, kan andre ta over styringen.'] },
    { id: 'privat', tab: 'privat', title: 'Privatliv', check: function (s) { return true; }, points: [
      'Ta ut lønn for å bygge privat formue. Selskapets penger er ikke dine.',
      'Stress og helse betyr noe. Ferie, fritid og eiendeler hjelper.',
      'Familien gir deg arvinger. Uten arving går selskapet ut av familien når du gir deg.'] },
    { id: 'arv', tab: 'privat', title: 'Arv og etterfølger', check: function (s) {
        return Personal.adultChildren(s).length > 0 || Personal.age(s) >= Config.person.retireAge - 5; }, points: [
      'Når du pensjonerer deg eller dør, kan et voksent barn ta over. Spillet fortsetter med neste generasjon.',
      'Barn som læres opp i bedriften blir flinkere. Personligheten betyr også noe.',
      'Formuen deles mellom barna, med mindre du har en familiestiftelse.'] }
  ];

  function intro(state, tab) {
    var seen = (state.ui && state.ui.intros) || {};
    return INTROS.find(function (i) { return i.tab === tab && !seen[i.id] && i.check(state); }) || null;
  }

  function dismissIntro(state, id) {
    state.ui.intros[id] = state.day;
  }

  // ---------- Fase 31: samme svar i hele tegningen ----------
  // UI.render kaller beginRender/endRender. I mellom gir status, råd, varsler og «Gjør nå» samme svar
  // uten å regne alt på nytt (de ble kalt opptil fire ganger per tegning). Utenfor tegningen: ingen mellomlagring.
  var renderMemo = null;
  function beginRender(state) { renderMemo = { state: state, values: {} }; }
  function endRender() { renderMemo = null; }
  function cached(name, fn) {
    return function (state, arg, arg2) {
      if (!renderMemo || renderMemo.state !== state) return fn(state, arg, arg2);
      var key = name + ':' + arg + ':' + (arg2 || '');
      if (!(key in renderMemo.values)) renderMemo.values[key] = fn(state, arg, arg2);
      return renderMemo.values[key];
    };
  }
  status = cached('status', status);
  tabStatus = cached('tabStatus', tabStatus);
  alerts = cached('alerts', alerts);
  headStatus = cached('headStatus', headStatus);
  alertLine = cached('alertLine', alertLine);
  todo = cached('todo', todo);
  tabCounts = cached('tabCounts', tabCounts);

  return { advice: advice, reportAdvice: reportAdvice, status: status, monthReport: monthReport, monthJustEnded: monthJustEnded, TAB_MILESTONES: TAB_MILESTONES, unlockTabs: unlockTabs, UNLOCK_GAP: UNLOCK_GAP,
    yearJustEnded: yearJustEnded, yearReport: yearReport, catchUpStart: catchUpStart, catchUp: catchUp,
    tabStatus: tabStatus, TAB_RULES: TAB_RULES, alerts: alerts, isDismissed: isDismissed, dismiss: dismiss, dangerBill: dangerBill, markDanger: markDanger, overdueLeft: overdueLeft, alertLine: alertLine, homeBalance: homeBalance, snooze: snooze, snoozed: snoozed, snoozeUntil: snoozeUntil, headStatus: headStatus, todo: todo, tabFigures: tabFigures, tabCounts: tabCounts, beginRender: beginRender, endRender: endRender, intro: intro, dismissIntro: dismissIntro, INTROS: INTROS };
})();
