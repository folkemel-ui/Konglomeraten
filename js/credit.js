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
    var debt = Engine.debt(state), max = Engine.maxDebt(state);
    var use = max > 0 ? debt / max : 0;
    var debtPts = Math.round(clamp(k.debtMax - use * k.debtSlope, k.debtMin, k.debtMax));
    parts.push({ id: 'debt', label: 'Gjeld', points: debtPts,
      text: debt ? Math.round(use * 100) + ' % av lånetaket' : 'Ingen banklån' });
    // Resultat: marginen de siste tre månedene.
    var months = state.monthHistory.slice(-3);
    var rev = months.reduce(function (s, m) { return s + Math.max(0, m.revenue); }, 0);
    var prof = months.reduce(function (s, m) { return s + m.profit; }, 0);
    var margin = rev > 0 ? prof / rev : 0;
    var profPts = months.length ? Math.round(clamp(margin * k.marginWeight, -k.marginMax, k.marginMax)) : 0;
    parts.push({ id: 'profit', label: 'Resultat', points: profPts,
      text: months.length ? 'Margin ' + Math.round(margin * 100) + ' % siste ' + months.length + (months.length === 1 ? ' måned' : ' måneder') : 'Ingen måneder ennå' });
    // Betalingshistorikk: purringer det siste året trekker ned, en lang ren historikk trekker opp.
    var late = lateCount(state);
    var histPts = late ? -Math.min(k.maxLatePenalty, late * k.latePenalty)
      : Math.min(k.cleanMax, Math.floor(state.monthHistory.length / 3) * 2);
    parts.push({ id: 'history', label: 'Betalinger', points: histPts,
      text: late ? late + (late === 1 ? ' regning' : ' regninger') + ' betalt for sent siste år' : 'Alt betalt i tide' });
    // Størrelse: store selskaper regnes som tryggere.
    var value = Engine.valuation(state);
    var sizePts = value > 1e6 ? Math.round(Math.min(k.sizeMax, Math.log10(value / 1e6) * 4)) : 0;
    if (sizePts) parts.push({ id: 'size', label: 'Størrelse', points: sizePts, text: 'Verdi ' + Engine.formatMoney(value) });
    // Forsikret mot det meste.
    if (typeof Insurance !== 'undefined' && Insurance.activeCount(state) === Config.insurance.types.length) {
      parts.push({ id: 'insured', label: 'Forsikret', points: k.insuredBonus, text: 'Alle forsikringer' });
    }
    var score = clamp(k.base + parts.reduce(function (s, p) { return s + p.points; }, 0), 0, 100);
    return { score: Math.round(score), parts: parts };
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
      if (typeof News !== 'undefined') News.add(state, state.business.name + ' får ' + (up ? 'bedre' : 'dårligere') + ' kredittvurdering: ' + c.grade,
        { icon: up ? '📈' : '📉', tag: 'Finans', tone: up ? 'good' : 'bad' });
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
  function noteLate(state) {
    var c = ensure(state);
    c.late.push(state.day);
    if (c.late.length > 40) c.late = c.late.filter(function (d) { return state.day - d < cfg().lateMemoryDays; }).slice(-40);
    c.dirty = true;
  }

  // Kalles fra Engine.tick etter regningene.
  function daily(state) {
    if (state.credit && state.credit.dirty) update(state);
  }

  return { ensure: ensure, calc: calc, grade: grade, gradeFor: gradeFor, rateFactor: rateFactor, update: update,
    monthly: monthly, noteLate: noteLate, daily: daily, lateCount: lateCount };
})();
