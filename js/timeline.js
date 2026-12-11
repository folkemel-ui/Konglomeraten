// Fase 23: dynastiets historie – de viktige øyeblikkene på en tidslinje.
// state.timeline = { list: [{ day, icon, text, big, gen }], seen: { nøkkel: true } }
// Øyeblikkene kommer på to måter: Timeline.check ser etter milepæler (mange av dem er prestasjoner, så dagen er kjent
// også i gamle lagringer), og modulene legger til hendelser med navn direkte (Timeline.add): generasjonsskifter,
// bryllup, barn, megaprosjekter, oppskytinger og leverandørkjøp.
var Timeline = (function () {
  var MAX = 250;
  var END_ICONS = { bankrupt: '💸', sold: '🤝', fired: '🚪', retired: '🌅', died: '🕯️' };

  function biz(s) { return s.business.name; }

  // Milepæler fra prestasjonene: dagen står i state.achievements.
  var FROM_ACHIEVEMENTS = [
    { id: 'first-sale', icon: '🛒', text: function (s) { return 'Det første salget i ' + biz(s) + '.'; } },
    { id: 'first-hire', icon: '🤝', text: function () { return 'Den første ansatte var på plass.'; } },
    { id: 'millionaire', icon: '💰', text: function () { return 'Den første millionen i kassa.'; } },
    { id: 'first-product', icon: '💡', text: function () { return 'Lanserte det første nye produktet.'; } },
    { id: 'own-chain', icon: '🏪', text: function () { return 'Fem utsalgssteder – en ekte kjede.'; } },
    { id: 'market-leader', icon: '🥇', text: function () { return 'Ble markedsleder med over halvparten av kundene.'; } },
    { id: 'first-subsidiary', icon: '🏢', big: true, text: function (s) { return 'Det første datterselskapet – ' + biz(s) + ' ble et konsern.'; } },
    { id: 'first-abroad', icon: '✈️', text: function () { return 'Det første selskapet i utlandet.'; } },
    { id: 'first-acquisition', icon: '🛍️', text: function () { return 'Det første oppkjøpet.'; } },
    { id: 'conglomerate', icon: '🧩', text: function () { return 'Selskaper i tre bransjer – et ekte konglomerat.'; } },
    { id: 'five-markets', icon: '🌍', text: function () { return 'Til stede i fem land.'; } },
    { id: 'ipo', icon: '🔔', big: true, text: function (s) { return biz(s) + ' ble børsnotert.'; } },
    { id: 'employees-1000', icon: '👥', text: function () { return 'Tusen ansatte i konsernet.'; } },
    { id: 'employees-100000', icon: '👥', big: true, text: function () { return '100 000 ansatte i konsernet.'; } },
    { id: 'space-founded', icon: '🛰️', big: true, text: function () { return 'Romselskapet ble grunnlagt.'; } },
    { id: 'space-moon', icon: '🌕', big: true, text: function () { return 'Måneferden lyktes.'; } },
    { id: 'space-base', icon: '🏗️', big: true, text: function () { return 'Månebasen sto ferdig.'; } },
    { id: 'rich-100m', icon: '💎', text: function (s) { return 'Familien hadde 100 millioner i privat formue.'; } }
  ];

  // Milepæler uten prestasjon: legges til den dagen de skjer. I gamle lagringer vet vi ikke dagen, så de hoppes over.
  var MILESTONES = [
    { key: 'first-profit', icon: '📈', text: 'Den første måneden med overskudd.', check: function (s) { return s.records && s.records.hadProfit; } },
    { key: 'rank-10', icon: '🏆', text: 'Blant de ti største konsernene.', check: function (s) { return s.ranking && s.ranking.best > 0 && s.ranking.best <= 10; } },
    { key: 'rank-1', icon: '👑', big: true, text: 'Det største konsernet av dem alle.', check: function (s) { return s.ranking && s.ranking.best === 1; } },
    // Selskapsverdien sjekkes bare ved månedsslutt.
    { key: 'value-100m', icon: '📊', monthly: true, text: 'Selskapet var verdt 100 millioner.', check: function (s) { return Engine.valuation(s) >= 1e8; } },
    { key: 'value-1b', icon: '📊', big: true, monthly: true, text: 'Selskapet var verdt en milliard.', check: function (s) { return Engine.valuation(s) >= 1e9; } },
    { key: 'value-100b', icon: '📊', big: true, monthly: true, text: 'Selskapet var verdt 100 milliarder.', check: function (s) { return Engine.valuation(s) >= 1e11; } }
  ];

  function tl(state) { return state.timeline; }

  // Hvem som ledet selskapet en gitt dag.
  function whoAt(state, day) {
    var g = state.dynasty.find(function (x) { return day >= x.fromDay && day <= x.toDay; });
    return g ? { name: g.name, gen: g.generation } : { name: state.person.name, gen: state.person.generation };
  }

  // opts: { key, big, day }. Med nøkkel legges øyeblikket bare til én gang.
  function add(state, icon, text, opts) {
    opts = opts || {};
    var t = tl(state);
    if (!t) return false;
    if (opts.key) {
      if (t.seen[opts.key]) return false;
      t.seen[opts.key] = true;
    }
    var day = opts.day || state.day;
    var e = { day: day, icon: icon, text: text, gen: whoAt(state, day).gen };
    if (opts.big) e.big = true;
    // Sortert etter dag; nye øyeblikk samme dag kommer etter de gamle.
    var i = t.list.length;
    while (i > 0 && t.list[i - 1].day > day) i--;
    t.list.splice(i, 0, e);
    News.fromTimeline(state, e, opts.key);   // fase 24: det som skjer, kommer i avisen (fase 85: med nøkkelen)
    if (t.list.length > MAX) {
      var drop = t.list.findIndex(function (x) { return !x.big; });
      t.list.splice(drop < 0 ? 0 : drop, 1);
    }
    return true;
  }

  // retro = true: gamle lagringer. Milepæler uten kjent dag merkes som sett uten å legges til.
  function check(state, retro) {
    var t = tl(state);
    if (!t || state.gameOver) return;
    if (!t.seen.start) {
      var first = whoAt(state, 1);
      add(state, '🌱', first.name + ' startet ' + biz(state) + ' – ' + Engine.industry(state).label.toLowerCase() + '.', { key: 'start', day: 1, big: true });
    }
    FROM_ACHIEVEMENTS.forEach(function (a) {
      var day = state.achievements[a.id];
      if (day && !t.seen['ach:' + a.id]) add(state, a.icon, a.text(state), { key: 'ach:' + a.id, day: day, big: a.big });
    });
    var monthEnd = state.day % Config.monthLength === 0;
    MILESTONES.forEach(function (m) {
      if (t.seen[m.key] || (m.monthly && !monthEnd && !retro)) return;
      if (!m.check(state)) return;
      if (retro) t.seen[m.key] = true;
      else add(state, m.icon, m.text, { key: m.key, big: m.big });
    });
  }

  // Fyller ut tidslinjen for gamle lagringer med det som står i state fra før.
  function backfill(state) {
    var pr = state.person;
    state.dynasty.forEach(function (g) {
      if (g.generation > 1) add(state, '👑', g.name + ' tok over som generasjon ' + g.generation + '.', { day: g.fromDay, big: true });
      add(state, g.how === 'døde' ? '🕯️' : '🌅', g.name + ' ' + g.how + ', ' + g.age + ' år gammel.', { day: g.toDay });
    });
    if (pr.generation > 1) add(state, '👑', pr.name + ' tok over som generasjon ' + pr.generation + '.', { day: pr.startDay, big: true });
    if (pr.partner && pr.partner.sinceDay) add(state, '💍', pr.name + ' og ' + pr.partner.name + ' ble et par.', { day: pr.partner.sinceDay });
    pr.children.forEach(function (ch) {
      if (ch.birthDay >= pr.startDay) add(state, '👶', ch.name + ' ble født.', { day: ch.birthDay });
    });
    Object.keys(state.megaprojects || {}).forEach(function (id) {
      var p = Config.megaprojects.find(function (x) { return x.id === id; });
      if (p) add(state, '🏗️', p.label + ' sto ferdig.', { day: state.megaprojects[id], key: 'mega:' + id });
    });
    if (state.space && state.space.launches) {
      state.space.launches.forEach(function (l) {
        var v = Config.space.versions.find(function (x) { return x.id === l.version; });
        if (l.success && v) add(state, v.icon || '🚀', v.label + ' ble skutt opp.', { day: l.day, key: 'launch:' + l.version, big: true });
      });
    }
  }

  function ensure(state) {
    if (state.timeline) return;
    state.timeline = { list: [], seen: {} };
    if ((state.day || 1) > 1) backfill(state);
    check(state, (state.day || 1) > 1);
  }

  // Tidslinjen gruppert per år, nyeste år først, til visningen.
  function byYear(state) {
    var years = [];
    (tl(state) ? tl(state).list : []).forEach(function (e) {
      var y = Engine.calendar(e.day).year;
      var last = years[years.length - 1];
      if (!last || last.year !== y) years.push(last = { year: y, items: [] });
      last.items.push(e);
    });
    return years.reverse();
  }

  // Fase 36: memoarene – livshistorien fra tidslinjen, ett kapittel per generasjon.
  // Gir { title, intro, chapters: [{ gen, name, fromYear, toYear, how, lines: [{ year, icon, text, big }], more }], epilogue }.
  var MEMOIR_LINES = 9;
  function memoir(state) {
    var list = tl(state) ? tl(state).list : [];
    var gens = state.dynasty.map(function (g) {
      return { gen: g.generation, name: g.name, from: g.fromDay, to: g.toDay, how: g.how, age: g.age };
    });
    gens.push({ gen: state.person.generation, name: state.person.name, from: state.person.startDay || 1, to: state.day, current: true });
    var chapters = gens.map(function (g) {
      var items = list.filter(function (e) { return (e.gen || 1) === g.gen; });
      // De store øyeblikkene først; er det for mange, velges de store og de tidligste av resten.
      var chosen = items.filter(function (e) { return e.big; });
      items.forEach(function (e) { if (!e.big && chosen.length < MEMOIR_LINES) chosen.push(e); });
      chosen = chosen.slice(0, Math.max(MEMOIR_LINES, items.filter(function (e) { return e.big; }).length))
        .sort(function (a, b) { return a.day - b.day; });
      var ch = {
        gen: g.gen, name: g.name, fromYear: Engine.calendar(g.from || 1).year, toYear: Engine.calendar(g.to || 1).year,
        lines: chosen.map(function (e) { return { year: Engine.calendar(e.day).year, icon: e.icon, text: e.text, big: !!e.big }; }),
        more: Math.max(0, items.length - chosen.length)
      };
      if (!g.current) ch.how = g.name + ' ' + g.how + ', ' + g.age + ' år gammel.';
      return ch;
    }).filter(function (ch) { return ch.lines.length > 0 || ch.how; });
    var years = Engine.calendar(state.day).year;
    var title = 'Historien om ' + biz(state);
    var intro = 'Et dynasti over ' + gens.length + (gens.length === 1 ? ' generasjon' : ' generasjoner') + ' og ' + years + ' år.';
    var epilogue = [];
    if (state.gameOver && state.gameOverReason) epilogue.push(state.gameOverReason);
    epilogue.push('Selskapsverdi til slutt: ' + Engine.formatMoney(Engine.valuation(state)) + '. Familiens formue: ' + Engine.formatMoney(Personal.netWorth(state)) + '.');
    if (state.subsidiaries.length) epilogue.push(state.subsidiaries.length + ' datterselskaper og ' + Engine.num(Group.employeeCount(state)) + ' ansatte.');
    return { title: title, intro: intro, chapters: chapters, epilogue: epilogue };
  }

  // Som ren tekst (til kopiering).
  function memoirText(state) {
    var m = memoir(state), out = [m.title.toUpperCase(), m.intro, ''];
    m.chapters.forEach(function (ch, i) {
      out.push('Kapittel ' + (i + 1) + ': ' + ch.name + ' (år ' + ch.fromYear + '–' + ch.toYear + ')');
      ch.lines.forEach(function (l) { out.push('  År ' + l.year + ': ' + l.text); });
      if (ch.more) out.push('  … og ' + ch.more + ' andre øyeblikk.');
      if (ch.how) out.push('  ' + ch.how);
      out.push('');
    });
    return out.concat(m.epilogue).join(String.fromCharCode(10));
  }

  return { add: add, check: check, ensure: ensure, byYear: byYear, whoAt: whoAt, memoir: memoir, memoirText: memoirText, END_ICONS: END_ICONS };
})();
