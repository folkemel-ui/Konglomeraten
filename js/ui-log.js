// Logg og prestasjoner.
var UILog = (function () {
  var K = UIKit, $ = K.$, h = K.h, fmt = K.fmt, short = K.short, trend = K.trend, round1 = K.round1;
  var setList = K.setList, bar = K.bar, stars = K.stars, pct = K.pct;
  var lineChart = K.lineChart, monthChart = K.monthChart;
  var el = {}, handlers = {}, lastState = null;
  function isUnlocked(state, tab) { return UI.isUnlocked(state, tab); }
  function showTab(tab) { UI.showTab(tab); }
  function grab(ids) { ids.forEach(function (id) { el[id] = $(id); }); }

  function init(hd) {
    handlers = hd;
    grab(['log', 'achievements', 'achievement-count', 'log-filter', 'log-search', 'log-empty', 'log-more', 'stats-chart', 'stats-table', 'dynasty-list']);
    // Fase 36: memoarene kan kopieres som tekst.
    $('memoir-copy').addEventListener('click', function () {
      if (!lastState) return;
      var text = Timeline.memoirText(lastState);
      var done = function () { UI.toast('Memoarene er kopiert.', 'good'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { UI.toast('Kunne ikke kopiere.', 'bad'); });
      else UI.toast('Kopiering virker ikke i denne nettleseren.', 'bad');
    });
    el['log-filter'].addEventListener('click', function (e) {
      var b = e.target.closest('[data-log-filter]');
      if (!b) return;
      logFilter = b.dataset.logFilter;
      el['log-filter'].querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      logKey = null;
      if (lastState) renderLog(lastState);
    });
    $('log-area').addEventListener('click', function (e) {
      var b = e.target.closest('[data-log-area]');
      if (!b) return;
      logArea = b.dataset.logArea;
      $('log-area').querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      logKey = null;
      if (lastState) renderLog(lastState);
    });
    el['log-search'].addEventListener('input', function () { logKey = null; if (lastState) renderLog(lastState); });
    $('share-dynasty').addEventListener('click', function () { if (lastState) UIShare.open(lastState); });
    // Fase 30: årsrapportene for årene som er ferdige
    $('open-year-report').addEventListener('click', function () { if (lastState) UIYear.show(lastState, undefined, { browse: true }); });
    $('timeline-modes').addEventListener('click', function (e) {
      var b = e.target.closest('[data-timeline]');
      if (!b) return;
      timelineMode = b.dataset.timeline;
      $('timeline-modes').querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      timelineKey = null;
      if (lastState) renderTimeline(lastState);
    });
    K.chartTip(el['stats-chart'], $('stats-tip'), $('stats-dot'), function () { return statsGeom; });
    el.achievements.addEventListener('click', function (e) {   // fase 34: vis forklaringen under rutenettet
      var b = e.target.closest('[data-ach]');
      if (!b) return;
      achOpen = achOpen === b.dataset.ach ? null : b.dataset.ach;
      if (lastState) renderAchievements(lastState);
      var nb = el.achievements.querySelector('[data-ach="' + b.dataset.ach + '"]');
      if (nb) nb.focus({ preventScroll: true });
    });
    $('stats-modes').addEventListener('click', function (e) {
      var b = e.target.closest('[data-stats]');
      if (!b) return;
      statsMode = b.dataset.stats;
      $('stats-modes').querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      if (lastState) renderStats(lastState);
    });
  }

  var logFilter = 'all', logArea = 'all', logKey = null, statsMode = 'valuation';
  var timelineMode = 'all', timelineKey = null;
  var LOG_MAX = 200;   // så mange linjer vises (resten finnes med søk eller filter)
  var LOG_STEP = 100, LOG_FIRST = 50;   // fase 31: de 50 nyeste først, «Vis flere» gir 100 til
  var logLimit = LOG_FIRST, logTop = null, logCount = 0, LOG_ICONS = null;
  var statsGeom = null;

  function render(state) {
    lastState = state;
    renderLog(state);
    renderStats(state);
    renderTimeline(state);
    renderRecords(state);
    renderMemoir(state);
    renderAchievements(state);
    $('open-year-report').hidden = !state.yearHistory.length;
  }

  // ---------- Fase 36: rekordtavla og memoarene ----------
  var recordsKey = null, memoirKey = null;
  function recordValue(r) {
    if (!r.value) return '–';
    if (r.kind === 'money') return fmt(r.value);
    if (r.kind === 'pct') return '+' + Engine.num(Math.round(r.value * 100)) + ' %';
    return Engine.num(r.value);
  }
  function renderRecords(state) {
    var rows = Records.list(state);
    var key = JSON.stringify(rows.map(function (r) { return [Math.round(r.value * 100), r.day, r.year]; }));
    if (key === recordsKey) return;
    recordsKey = key;
    var box = $('records');
    box.innerHTML = '';
    box.appendChild(h('ul', { class: 'record-list' }, rows.map(function (r) {
      var when = r.kind === 'pct' ? (r.year ? 'år ' + r.year : 'ingen ennå') : r.day ? Engine.dateText(r.day) : r.value ? 'før rekordtavla' : 'ingen ennå';
      return h('li', { class: 'record' + (r.value ? '' : ' empty') }, [
        h('span', { class: 'record-icon', 'aria-hidden': 'true', text: r.icon }),
        h('span', { class: 'record-main' }, [h('span', { class: 'muted small', text: r.label }), h('strong', { text: recordValue(r) })]),
        h('span', { class: 'muted small record-when', text: (r.text ? r.text + ' · ' : '') + when })
      ]);
    })));
  }
  // Memoarene som visning (brukes også på sluttskjermen).
  function memoirView(state) {
    var m = Timeline.memoir(state);
    var wrap = h('div', { class: 'memoir' });
    wrap.appendChild(h('p', { class: 'memoir-intro', text: m.title + '. ' + m.intro }));
    m.chapters.forEach(function (ch, i) {
      var sec = h('section', { class: 'memoir-chapter' });
      sec.appendChild(h('h3', { text: 'Kapittel ' + (i + 1) + ': ' + ch.name }));
      sec.appendChild(h('p', { class: 'muted small', text: 'Generasjon ' + ch.gen + ' · år ' + ch.fromYear + '–' + ch.toYear }));
      sec.appendChild(h('ol', { class: 'memoir-lines' }, ch.lines.map(function (l) {
        return h('li', { class: l.big ? 'big' : '' }, [h('span', { class: 'memoir-year', text: 'År ' + l.year }), h('span', { text: l.icon + ' ' + l.text })]);
      })));
      if (ch.more) sec.appendChild(h('p', { class: 'muted small', text: '… og ' + ch.more + ' andre øyeblikk i tidslinjen.' }));
      if (ch.how) sec.appendChild(h('p', { class: 'memoir-how', text: ch.how }));
      wrap.appendChild(sec);
    });
    wrap.appendChild(h('div', { class: 'memoir-epilogue' }, m.epilogue.map(function (t) { return h('p', { text: t }); })));
    return wrap;
  }
  function renderMemoir(state) {
    var list = state.timeline ? state.timeline.list : [];
    var key = list.length + ':' + state.person.generation + ':' + Math.floor(state.day / 360);
    if (key === memoirKey) return;
    memoirKey = key;
    var m = Timeline.memoir(state);
    $('memoir-summary').textContent = m.title + ' – ' + m.chapters.length + (m.chapters.length === 1 ? ' kapittel' : ' kapitler') + '.';
    var box = $('memoir');
    box.innerHTML = '';
    box.appendChild(memoirView(state));
  }

  // Fase 23: dynastiets tidslinje, nyeste år øverst. Bygges bare på nytt når noe nytt har skjedd.
  function renderTimeline(state) {
    var list = state.timeline ? state.timeline.list : [];
    var key = list.length + ':' + timelineMode + ':' + state.person.generation;
    if (key === timelineKey) return;
    timelineKey = key;
    var big = list.filter(function (e) { return e.big; }).length;
    var first = list.length ? Engine.calendar(list[0].day).year : 1;
    $('timeline-summary').textContent = list.length + ' øyeblikk over ' + (Engine.calendar(state.day).year - first + 1) + ' år · ' +
      big + ' store · generasjon ' + state.person.generation + ' leder nå';
    var box = $('timeline');
    box.innerHTML = '';
    var years = Timeline.byYear(state);
    var shown = 0;
    years.forEach(function (y) {
      var items = y.items.filter(function (e) { return timelineMode === 'all' || e.big; });
      if (!items.length) return;
      var ul = h('ul', { class: 'tl-items' });
      items.slice().reverse().forEach(function (e) {
        var c = Engine.calendar(e.day);
        ul.appendChild(h('li', { class: e.big ? 'big' : '' }, [
          h('span', { class: 'tl-icon', 'aria-hidden': 'true', text: e.icon }),
          h('span', { class: 'tl-text', text: e.text }),
          h('span', { class: 'when', text: c.dayOfMonth + '. ' + Config.monthNames[c.month] + (e.gen > 1 ? ' · gen. ' + e.gen : '') })
        ]));
        shown++;
      });
      box.appendChild(h('div', { class: 'tl-year' }, [h('h3', { class: 'tl-label', text: 'År ' + y.year }), ul]));
    });
    if (!shown) box.appendChild(h('p', { class: 'muted small', text: 'Ingen øyeblikk her ennå.' }));
  }

  function renderLog(state) {
    var b = Engine.industry(state);
    setList($('log-stats'), [
      ['Solgt totalt', Engine.num(state.totals.sold) + ' ' + b.unit],
      ['Omsetning totalt', fmt(state.totals.revenue)],
      ['Dager i drift', Engine.num(state.day)]
    ]);
    // Fase 31: nye linjer legges øverst i stedet for å bygge hele listen på nytt. Hele listen bygges
    // bare når filteret, søket eller antallet som vises, endres (eller loggen er byttet ut).
    var query = el['log-search'].value.trim().toLowerCase();
    var fkey = logFilter + '|' + logArea + '|' + query + '|' + logLimit;
    var match = function (entry) {
      if (logFilter !== 'all' && entry.type !== logFilter) return false;
      if (logArea !== 'all' && (entry.area || 'drift') !== logArea) return false;
      return !query || entry.text.toLowerCase().indexOf(query) >= 0;
    };
    var at = logTop ? state.log.indexOf(logTop) : -1;
    if (fkey === logKey && at === 0) return;
    if (fkey === logKey && at > 0) {
      var fresh = state.log.slice(0, at).filter(match);
      logTop = state.log[0];
      for (var i = fresh.length - 1; i >= 0; i--) prependEntry(fresh[i], query);
      logCount += fresh.length;
      trimLog();
      updateLogFooter(state, match);
      return;
    }
    logKey = fkey;
    logTop = state.log[0] || null;
    var shown = state.log.filter(match);
    el.log.innerHTML = '';
    var day = null, list = null;
    logCount = 0;
    shown.slice(0, logLimit).forEach(function (entry) {
      if (entry.day !== day) {
        day = entry.day;
        list = dayGroup(entry.day);
        el.log.appendChild(list.head);
        el.log.appendChild(list.ul);
      }
      list.ul.appendChild(entryItem(entry, query));
      logCount++;
    });
    updateLogFooter(state, match, shown.length);
  }

  function logIcons() {
    if (!LOG_ICONS) { LOG_ICONS = {}; Config.logAreas.forEach(function (a) { LOG_ICONS[a.id] = a; }); }
    return LOG_ICONS;
  }

  function dayGroup(day) {
    return { head: h('h4', { class: 'log-day', text: Engine.dateText(day), title: 'Dag ' + day, 'data-day': String(day) }), ul: h('ul', { class: 'log-list' }) };
  }

  function entryItem(entry, query) {
    var a = logIcons()[entry.area || 'drift'];
    return h('li', { class: 'log-' + entry.type }, [
      h('span', { class: 'log-icon', title: a.label, 'aria-label': a.label, text: a.icon }),
      // Ikke klassen «info» alene: den er «i»-knappen (samme kollisjon som før i varslene).
      highlight(h('span', { class: 'log-text ' + (entry.type === 'info' ? 'quiet' : entry.type) }), entry.text, query)
    ]);
  }

  // Ny linje øverst: i dagens gruppe hvis den finnes, ellers en ny gruppe.
  function prependEntry(entry, query) {
    var first = el.log.firstElementChild;
    if (first && first.dataset.day === String(entry.day) && first.nextElementSibling) {
      var ul = first.nextElementSibling;
      ul.insertBefore(entryItem(entry, query), ul.firstChild);
      return;
    }
    var g = dayGroup(entry.day);
    g.ul.appendChild(entryItem(entry, query));
    el.log.insertBefore(g.ul, el.log.firstChild);
    el.log.insertBefore(g.head, g.ul);
  }

  // Fjern de eldste linjene nederst til det er logLimit igjen.
  function trimLog() {
    while (logCount > logLimit) {
      var ul = el.log.lastElementChild;
      if (!ul) break;
      if (ul.lastElementChild) { ul.removeChild(ul.lastElementChild); logCount--; }
      if (!ul.firstElementChild) { var head = ul.previousElementSibling; ul.remove(); if (head) head.remove(); }
    }
  }

  function updateLogFooter(state, match, total) {
    if (total === undefined) total = state.log.filter(match).length;
    var foot = el['log-more'];
    foot.innerHTML = '';
    if (total > logLimit) {
      var more = h('button', { class: 'small secondary', id: 'log-show-more', text: 'Vis flere (' + Math.min(LOG_STEP, total - logLimit) + ' til)' });
      more.addEventListener('click', function () { logLimit += LOG_STEP; logKey = null; if (lastState) renderLog(lastState); });
      foot.appendChild(h('p', { class: 'muted small', text: 'Viser de ' + logLimit + ' nyeste av ' + total + '.' + (logLimit + LOG_STEP >= LOG_MAX ? ' Søk eller filtrer for å finne eldre.' : '') }));
      if (logLimit < LOG_MAX) foot.appendChild(more);
    }
    el['log-empty'].hidden = total > 0;
  }

  // Skriver teksten inn i elementet, med søkeordet markert.
  function highlight(node, text, query) {
    if (!query) { node.textContent = text; return node; }
    var lower = text.toLowerCase(), i = 0, at;
    while ((at = lower.indexOf(query, i)) >= 0) {
      node.appendChild(document.createTextNode(text.slice(i, at)));
      node.appendChild(h('mark', { text: text.slice(at, at + query.length) }));
      i = at + query.length;
    }
    node.appendChild(document.createTextNode(text.slice(i)));
    return node;
  }

  // ---------- Statistikk: år for år og generasjoner ----------

  var STATS = {
    valuation: { label: 'Selskapsverdi', get: function (y) { return y.valuation; } },
    // Omsetning mot kostnader (kostnad = omsetning − resultat)
    revenue: { label: 'Omsetning og kostnader per år', get: function (y) { return y.revenue; },
      extra: [{ get: function (y) { return y.revenue - y.profit; }, color: 'bad', dash: true }],
      legend: [{ label: 'Omsetning' }, { label: 'Kostnader', color: 'bad' }] },
    employees: { label: 'Ansatte i konsernet', get: function (y) { return y.employees; }, plain: true },
    wealth: { label: 'Familiens formue', get: function (y) { return y.netWorth; } }
  };

  // Fase 20: det første året vises måned for måned, så grafen ikke blir ett punkt.
  var MONTH_STATS = {
    valuation: function (m) { return m.valuation; },
    revenue: function (m) { return m.revenue; },
    employees: function (m) { return m.employees; },
    wealth: function (m) { return m.netWorth; }
  };
  function renderMonthStats(state, months) {
    var mode = STATS[statsMode], get = MONTH_STATS[statsMode];
    var monthName = function (m) { var c = Engine.calendar(m.endDay); return Engine.capitalize(Config.monthNames[c.month]); };
    statsGeom = lineChart(el['stats-chart'], months.map(get), {
      extra: statsMode === 'revenue' ? [{ data: months.map(function (m) { return m.cost; }), color: 'bad', dash: true }] : [],
      legend: mode.legend,
      label: mode.label.replace(' per år', '') + ' – måned for måned i år 1',
      fmtY: mode.plain ? function (v) { return Engine.num(Math.round(v)); } : short, minZero: true
    });
    el['stats-chart'].setAttribute('aria-label', mode.label + ' per måned');
    if (statsGeom) statsGeom.tip = function (i) {
      var m = months[i];
      return [monthName(m) + ' år 1', 'Omsetning ' + short(m.revenue), 'Resultat ' + short(m.profit), 'Selskapsverdi ' + short(m.valuation),
        Engine.num(m.employees) + ' ansatte', 'Familiens formue ' + short(m.netWorth)];
    };
  }

  // Fase 31: grafen og tabellen tegnes bare når året, måneden, visningen eller bredden er endret.
  var statsKey = null, achKey = null;
  function renderStats(state) {
    var sk = [state.yearHistory.length, state.monthHistory.length, statsMode, Math.floor(state.day / 7),
      el['stats-chart'].clientWidth, document.documentElement.dataset.theme || ''].join('|');
    if (sk === statsKey) return;
    statsKey = sk;
    var years = state.yearHistory.concat([Engine.yearSnapshot(state, true)]);
    var mode = STATS[statsMode];
    var months = state.yearHistory.length ? [] : state.monthHistory.filter(function (m) { return m.valuation !== undefined; });
    if (months.length >= 2) renderMonthStats(state, months);
    else {
    statsGeom = lineChart(el['stats-chart'], years.map(mode.get), {
      extra: (mode.extra || []).map(function (e) { return { data: years.map(e.get), color: e.color, dash: e.dash }; }),
      legend: mode.legend,
      label: mode.label + ' – år 1 til ' + years[years.length - 1].year + (years.length === 1 ? ' (første år er ikke ferdig)' : ''),
      fmtY: mode.plain ? function (v) { return Engine.num(Math.round(v)); } : short, minZero: true,
      dots: years.length === 1 ? [{ i: 0, cls: 'good' }] : []
    });
    el['stats-chart'].setAttribute('aria-label', mode.label + ' per år');
    if (statsGeom) statsGeom.tip = function (i) {
      var y = years[i];
      return ['År ' + y.year + (y.partial ? ' (så langt)' : ''), 'Omsetning ' + short(y.revenue), 'Resultat ' + short(y.profit),
        'Selskapsverdi ' + short(y.valuation), Engine.num(y.employees) + ' ansatte', 'Familiens formue ' + short(y.netWorth)];
    };
    }

    var table = el['stats-table'];
    table.innerHTML = '';
    table.appendChild(h('thead', null, [h('tr', null, ['År', 'Omsetning', 'Resultat', 'Verdi', 'Ansatte', 'Selskaper', 'Formue', 'Leder']
      .map(function (t) { return h('th', { text: t }); }))]));
    var body = h('tbody');
    years.slice().reverse().slice(0, 30).forEach(function (y) {
      body.appendChild(h('tr', { class: y.partial ? 'partial' : '' }, [
        h('td', { text: 'År ' + y.year + (y.partial ? ' (så langt)' : '') }),
        h('td', { text: short(y.revenue) }),
        h('td', { class: y.profit < 0 ? 'bad' : '', text: short(y.profit) }),
        h('td', { text: short(y.valuation) }),
        h('td', { text: Engine.num(y.employees) }),
        h('td', { text: y.subsidiaries }),
        h('td', { text: short(y.netWorth) }),
        h('td', { text: y.leader + (y.generation > 1 ? ' (gen. ' + y.generation + ')' : '') })
      ]));
    });
    table.appendChild(body);
    K.labelCells(table);   // fase 40: kort på mobil

    UI.renderScore($('live-score'), state);
    var list = el['dynasty-list'];
    list.innerHTML = '';
    var gens = state.dynasty.concat([{ name: state.person.name, generation: state.person.generation, fromDay: state.person.startDay,
      toDay: null, age: Math.floor(Personal.age(state)), how: 'leder nå', netWorth: Math.round(Personal.netWorth(state)) }]);
    gens.forEach(function (g) {
      list.appendChild(h('li', null, [
        h('span', { class: 'when', text: 'Gen. ' + g.generation }),
        h('span', { text: g.name + ' · ' + g.how + (g.toDay ? ' som ' + g.age + '-åring' : ', ' + g.age + ' år') +
          ' · år ' + Engine.calendar(g.fromDay).year + '–' + (g.toDay ? Engine.calendar(g.toDay).year : 'nå') }),
        h('span', { class: 'amount', text: short(g.netWorth) }),
        h('span')
      ]));
    });
  }

  // Fase 34: et rutenett med navnet; forklaringen i verktøytipset, og under rutenettet når du trykker (også på mobil).
  // De du har låst opp, står først.
  var achOpen = null;
  function renderAchievements(state) {
    var ak = Object.keys(state.achievements).length + '|' + Achievements.LIST.length + '|' + achOpen;
    if (ak === achKey) return;
    achKey = ak;
    var done = 0;
    el.achievements.innerHTML = '';
    var list = Achievements.LIST.slice().sort(function (a, b) { return (state.achievements[b.id] ? 1 : 0) - (state.achievements[a.id] ? 1 : 0); });
    list.forEach(function (a) {
      var day = state.achievements[a.id];
      if (day) done++;
      var tip = a.title + ': ' + a.text + (day ? ' Låst opp ' + Engine.dateText(day, true) + '.' : ' Ikke låst opp ennå.');
      el.achievements.appendChild(h('li', { class: day ? 'done' : '' }, [
        h('button', { type: 'button', class: 'ach', 'data-ach': a.id, title: tip, 'aria-expanded': String(achOpen === a.id),
          'aria-label': tip }, [
          h('span', { class: 'ach-icon', 'aria-hidden': 'true', text: day ? '🏆' : '🔒' }),
          h('span', { class: 'ach-name', text: a.title })
        ])
      ]));
    });
    el['achievement-count'].textContent = done + ' / ' + Achievements.LIST.length;
    var detail = $('achievement-detail');
    if (!detail) {
      detail = h('p', { class: 'ach-detail muted', id: 'achievement-detail', 'aria-live': 'polite' });
      el.achievements.parentNode.appendChild(detail);
    }
    var open = Achievements.LIST.find(function (a) { return a.id === achOpen; });
    detail.hidden = !open;
    detail.textContent = open ? (state.achievements[open.id] ? '🏆 ' : '🔒 ') + open.title + ' – ' + open.text +
      (state.achievements[open.id] ? ' Låst opp ' + Engine.dateText(state.achievements[open.id], true) + '.' : '') : '';
  }

  return { init: init, render: render, memoirView: memoirView };
})();
