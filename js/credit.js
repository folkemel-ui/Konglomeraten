// Fase 30: kredittvurdering. En karakter fra AAA til C som styrer renta på nye lån.
// Poengene (0–100) regnes ut fra gjeld, resultat, betalingshistorikk og størrelse, og settes ved
// månedsslutt (og med en gang når en regning ikke blir betalt), så karakteren ikke hopper hver dag.
var Credit = (function () {
  function cfg() { return Config.credit; }

  function ensure(state) {
    if (!state.credit) state.credit = { score: null, grade: null, late: [], history: [] };
    var c = state.credit;
    if (!c.late) c.late = [];
    if (!c.history) c.history = [];
    if (c.score === null || c.score === undefined) { c.score = calc(state).score; c.grade = gradeFor(c.score).id; }
    return c;
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // Regninger som ikke ble betalt i tide det siste året.
  function lateCount(state) {
    var c = state.credit, mem = cfg().lateMemoryDays;
    if (!c || !c.late) return 0;
    return c.late.filter(function (d) { return state.day - d < mem; }).length;
  }

  // Poeng og delene de består av (til visningen).
  function calc(state) {
    var k = cfg();
    var parts = [];
    // Gjeld: hvor nær lånetaket du er.
    var debt = Engine.debt(state), max = Engine.maxDebt(state) + Engine.bondLimit(state);   // fase 72: obligasjonene har egen grense
    var use = max > 0 ? debt / max : 0;
    var debtPts = Math.round(clamp(k.debtMax - use * k.debtSlope, k.debtMin, k.debtMax));
    parts.push({ id: 'debt', label: 'Gjeld', points: debtPts,
      text: debt ? Math.round(use * 100) + ' % av lånetaket' : 'Ingen banklån' });
    // Resultat: driftsmarginen de siste tre månedene. Fase 115: investeringer (fase 70) er ikke tap, så en stor
    // investering betalt kontant trekker ikke ned (bruker `operating`, eller `profit` i gamle måneder uten det).
    var months = state.monthHistory.slice(-3);
    var rev = months.reduce(function (s, m) { return s + Math.max(0, m.revenue); }, 0);
    var prof = months.reduce(function (s, m) { return s + (typeof m.operating === 'number' ? m.operating : m.profit); }, 0);
    var margin = rev > 0 ? prof / rev : 0;
    var profPts = months.length ? Math.round(clamp(margin * k.marginWeight, -k.marginMax, k.marginMax)) : 0;
    parts.push({ id: 'profit', label: 'Resultat', points: profPts,
      text: months.length ? 'Margin ' + Math.round(margin * 100) + ' % siste ' + months.length + (months.length === 1 ? ' måned' : ' måneder') : 'Ingen måneder ennå' });
    // Betalingshistorikk: purringer det siste året trekker ned, en lang ren historikk trekker opp.
    var late = lateCount(state);
    var histPts = late ? -Math.min(k.maxLatePenalty, late * k.latePenalty)
      : Math.min(k.cleanMax, Math.floor(state.monthHistory.length / 3) * 2);
    // Fase 62: 0 poeng forklarer seg selv – pluss kommer med tiden, purringer trekker fra.
    parts.push({ id: 'history', label: 'Betalinger', points: histPts,
      text: late ? 'Purringer ' + (late === 1 ? '1 dag' : late + ' dager') + ' siste år'
        : histPts >= k.cleanMax ? 'Alt betalt i tide' : 'Alt betalt i tide · +2 per kvartal uten purring (opptil +' + k.cleanMax + ')' });
    // Størrelse: store selskaper regnes som tryggere.
    var value = Engine.creditValue(state);   // fase 70: banken ser hele resultatet, også investeringene
    var sizePts = value > 1e6 ? Math.round(Math.min(k.sizeMax, Math.log10(value / 1e6) * 4)) : 0;
    if (sizePts) parts.push({ id: 'size', label: 'Størrelse', points: sizePts, text: 'Verdi ' + Engine.formatMoney(value) });
    // Forsikret mot det meste. Fase 62: raden står alltid, så du ser hva alle tre gir.
    if (typeof Insurance !== 'undefined') {
      var nIns = Insurance.activeCount(state), all = Config.insurance.types.length;
      parts.push({ id: 'insured', label: 'Forsikret', points: nIns === all ? k.insuredBonus : 0,
        text: nIns === all ? 'Alle ' + all + ' forsikringer' : nIns + ' av ' + all + ' → +' + k.insuredBonus + ' med alle' });
    }
    var sum = k.base + parts.reduce(function (s, p) { return s + p.points; }, 0);
    // base og sum til visningen: «Utgangspunkt 50» øverst, og delene går opp i summen (poengene holdes mellom 0 og 100).
    return { score: Math.round(clamp(sum, 0, 100)), parts: parts, base: k.base, sum: Math.round(sum) };
  }

  function gradeFor(score) {
    var g = cfg().grades;
    for (var i = 0; i < g.length; i++) if (score >= g[i].min) return g[i];
    return g[g.length - 1];
  }

  function grade(state) {
    var c = state.credit;
    var id = c && c.grade ? c.grade : gradeFor(calc(state).score).id;
    return cfg().grades.find(function (g) { return g.id === id; }) || gradeFor(50);
  }

  // Ganges med renta på nye lån.
  function rateFactor(state) { return grade(state).rate; }

  function rank(id) { return cfg().grades.findIndex(function (g) { return g.id === id; }); }

  // Setter ny karakter. Gir logg og nyhet når den endres.
  function update(state) {
    var c = ensure(state);
    var before = c.grade;
    c.dirty = false;
    c.score = calc(state).score;
    c.grade = gradeFor(c.score).id;
    if (before && before !== c.grade) {
      var up = rank(c.grade) < rank(before);
      Engine.log(state, up ? 'good' : 'bad', 'Kredittvurderingen ble ' + (up ? 'hevet' : 'senket') + ' fra ' + before + ' til ' + c.grade +
        '. Nye lån får ' + (up ? 'lavere' : 'høyere') + ' rente.');
      // Fase 85: avisen skriver ikke om hver lille endring – høyst én sak per creditGap dager, unntatt toppen og bunnen.
      var nw = state.news, big = rank(c.grade) > rank('B');
      if (typeof News !== 'undefined' && nw && c.grade !== 'AAA' && (big || !nw.creditDay || state.day - nw.creditDay >= Config.news.creditGap)) {
        nw.creditDay = state.day;
        News.report(state, up ? 'credit_up' : 'credit_down', { g: c.grade }, { icon: up ? '📈' : '📉', tag: 'Finans', tone: up ? 'good' : 'bad' });
      }
      if (c.grade === 'AAA') Timeline.add(state, '🏦', state.business.name + ' fikk toppkarakteren AAA hos bankene.', { key: 'credit-aaa' });
    }
    return c.grade;
  }

  function monthly(state) {
    var c = ensure(state);
    update(state);
    c.history.push({ day: state.day, score: c.score, grade: c.grade });
    if (c.history.length > 36) c.history.shift();
  }

  // En regning ble ikke betalt i tide. Fase 31: karakteren regnes ut én gang per dag (daily), ikke per regning.
  // Fase 116: purringer teller per dag. Mange regninger med samme frist (skatten for alle datterselskapene)
  // gir én purring, ikke én per regning.
  function noteLate(state) {
    var c = ensure(state);
    if (c.late[c.late.length - 1] === state.day) return;
    c.late.push(state.day);
    if (c.late.length > 40) c.late = c.late.filter(function (d) { return state.day - d < cfg().lateMemoryDays; }).slice(-40);
    c.dirty = true;
  }

  // Kalles fra Engine.tick etter regningene.
  function daily(state) {
    if (state.credit && state.credit.dirty) update(state);
  }

  // Fase 62: hva karakteren betyr for renta. Per lånetype: renta nå, vanlig rente og hva det utgjør i året på et lån på 1 mill.
  // Bare kredittkarakteren (ikke egen bank i konsernet), så tallet er det karakteren gir.
  function savings(state) {
    var f = rateFactor(state);
    return Config.loanTypes.filter(function (t) { return !t.untilDay || state.day < t.untilDay; }).map(function (t) {
      var rate = Engine.loanRate(state, t.id), mine = t.annualRate * f;
      return { id: t.id, label: t.label, rate: rate, normal: t.annualRate, perYear: Math.round((t.annualRate - mine) * 1e6 / 100) * 100 };
    });
  }

  return { savings: savings, ensure: ensure, calc: calc, grade: grade, gradeFor: gradeFor, rateFactor: rateFactor, update: update,
    monthly: monthly, noteLate: noteLate, daily: daily, lateCount: lateCount };
})();
