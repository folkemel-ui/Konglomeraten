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
    grab(['log', 'achievements', 'achievement-count', 'log-filter', 'log-search', 'log-empty', 'stats-chart', 'stats-table', 'dynasty-list']);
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
  var LOG_MAX = 300;   // så mange linjer vises (resten finnes med søk eller filter)
  var statsGeom = null;

  function render(state) {
    lastState = state;
    renderLog(state);
    renderStats(state);
    renderTimeline(state);
    renderAchievements(state);
    $('open-year-report').hidden = !state.yearHistory.length;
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
      ['Solgt totalt', state.totals.sold.toLocaleString('nb-NO') + ' ' + b.unit],
      ['Omsetning totalt', fmt(state.totals.revenue)],
      ['Dager i drift', state.day.toLocaleString('nb-NO')]
    ]);
    // Bygg listen på nytt bare når loggen, filteret eller søket er endret.
    var query = el['log-search'].value.trim().toLowerCase();
    var key = state.log.length + '|' + (state.log[0] && state.log[0].day + state.log[0].text) + '|' + logFilter + '|' + logArea + '|' + query;
    if (key === logKey) return;
    logKey = key;
    var shown = state.log.filter(function (entry) {
      if (logFilter !== 'all' && entry.type !== logFilter) return false;
      if (logArea !== 'all' && (entry.area || 'drift') !== logArea) return false;
      return !query || entry.text.toLowerCase().indexOf(query) >= 0;
    });
    // Fase 20: gruppert per dag med datoen som overskrift, og et ikon for området.
    var icons = {};
    Config.logAreas.forEach(function (a) { icons[a.id] = a; });
    el.log.innerHTML = '';
    var day = null, list = null;
    shown.slice(0, LOG_MAX).forEach(function (entry) {
      if (entry.day !== day) {
        day = entry.day;
        el.log.appendChild(h('h4', { class: 'log-day', text: Engine.dateText(entry.day), title: 'Dag ' + entry.day }));
        list = h('ul', { class: 'log-list' });
        el.log.appendChild(list);
      }
      var a = icons[entry.area || 'drift'];
      list.appendChild(h('li', { class: 'log-' + entry.type }, [
        h('span', { class: 'log-icon', title: a.label, 'aria-label': a.label, text: a.icon }),
        // Ikke klassen «info» alene: den er «i»-knappen (samme kollisjon som før i varslene).
        highlight(h('span', { class: 'log-text ' + (entry.type === 'info' ? 'quiet' : entry.type) }), entry.text, query)
      ]));
    });
    if (shown.length > LOG_MAX) el.log.appendChild(h('p', { class: 'muted small', text: 'Viser de ' + LOG_MAX + ' nyeste av ' + shown.length + '. Søk eller filtrer for å finne eldre.' }));
    el['log-empty'].hidden = shown.length > 0;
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
      fmtY: mode.plain ? function (v) { return Math.round(v).toLocaleString('nb-NO'); } : short, minZero: true
    });
    el['stats-chart'].setAttribute('aria-label', mode.label + ' per måned');
    if (statsGeom) statsGeom.tip = function (i) {
      var m = months[i];
      return [monthName(m) + ' år 1', 'Omsetning ' + short(m.revenue), 'Resultat ' + short(m.profit), 'Selskapsverdi ' + short(m.valuation),
        m.employees.toLocaleString('nb-NO') + ' ansatte', 'Familiens formue ' + short(m.netWorth)];
    };
  }

  function renderStats(state) {
    var years = state.yearHistory.concat([Engine.yearSnapshot(state, true)]);
    var mode = STATS[statsMode];
    var months = state.yearHistory.length ? [] : state.monthHistory.filter(function (m) { return m.valuation !== undefined; });
    if (months.length >= 2) renderMonthStats(state, months);
    else {
    statsGeom = lineChart(el['stats-chart'], years.map(mode.get), {
      extra: (mode.extra || []).map(function (e) { return { data: years.map(e.get), color: e.color, dash: e.dash }; }),
      legend: mode.legend,
      label: mode.label + ' – år 1 til ' + years[years.length - 1].year + (years.length === 1 ? ' (første år er ikke ferdig)' : ''),
      fmtY: mode.plain ? function (v) { return Math.round(v).toLocaleString('nb-NO'); } : short, minZero: true,
      dots: years.length === 1 ? [{ i: 0, cls: 'good' }] : []
    });
    el['stats-chart'].setAttribute('aria-label', mode.label + ' per år');
    if (statsGeom) statsGeom.tip = function (i) {
      var y = years[i];
      return ['År ' + y.year + (y.partial ? ' (så langt)' : ''), 'Omsetning ' + short(y.revenue), 'Resultat ' + short(y.profit),
        'Selskapsverdi ' + short(y.valuation), y.employees.toLocaleString('nb-NO') + ' ansatte', 'Familiens formue ' + short(y.netWorth)];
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
        h('td', { text: y.employees.toLocaleString('nb-NO') }),
        h('td', { text: y.subsidiaries }),
        h('td', { text: short(y.netWorth) }),
        h('td', { text: y.leader + (y.generation > 1 ? ' (gen. ' + y.generation + ')' : '') })
      ]));
    });
    table.appendChild(body);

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

  function renderAchievements(state) {
    var done = 0;
    el.achievements.innerHTML = '';
    Achievements.LIST.forEach(function (a) {
      var day = state.achievements[a.id];
      if (day) done++;
      el.achievements.appendChild(h('li', { class: day ? 'done' : '', title: day ? 'Låst opp dag ' + day : 'Ikke låst opp ennå' }, [
        h('strong', { text: (day ? '🏆 ' : '') + a.title }),
        h('span', { class: 'muted', text: a.text })
      ]));
    });
    el['achievement-count'].textContent = done + ' / ' + Achievements.LIST.length;
  }

  return { init: init, render: render };
})();
