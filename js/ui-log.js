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
    // Fase 48: velg måned, eller trykk på en dato i tidslinjen for å se loggen den dagen
    $('log-month').addEventListener('change', function () { logMonth = this.value; logKey = null; if (lastState) renderLog(lastState); });
    $('timeline').addEventListener('click', function (e) {
      var b = e.target.closest('[data-log-day]');
      if (b) showLogDay(Number(b.dataset.logDay));
    });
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
    // Fase 48: underfanene «Hendelser» og «Historie» (huskes i nettleseren).
    var sub = 'hendelser';
    try { sub = localStorage.getItem('konglomerat-logg-sub') || 'hendelser'; } catch (e) { /* ignorer */ }
    showSub(sub);
    $('logg-subtabs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-lsub-btn]');
      if (!b) return;
      showSub(b.dataset.lsubBtn);
      try { localStorage.setItem('konglomerat-logg-sub', b.dataset.lsubBtn); } catch (err) { /* ignorer */ }
      var nav = $('logg-subtabs').closest('.subnav') || $('logg-subtabs');
      if (nav.getBoundingClientRect().top <= (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h')) || 0) + 1) window.scrollTo(0, 0);
      statsKey = null;   // grafen kan ha vært skjult (bredde 0)
      if (lastState) render(lastState);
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
  var logMonth = '', monthsKey = null;   // fase 48: valgt måned ('' = alle), som år*12+måned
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
    // Fase 48: rekordene uten verdi samles på én linje under de som er satt.
    var empty = rows.filter(function (r) { return !r.value; });
    rows = rows.filter(function (r) { return r.value; });
    box.appendChild(h('ul', { class: 'record-list' }, rows.map(function (r) {
      var when = r.kind === 'pct' ? (r.year ? 'år ' + r.year : 'ingen ennå') : r.day ? Engine.dateText(r.day) : r.value ? 'før rekordtavla' : 'ingen ennå';
      return h('li', { class: 'record' + (r.value ? '' : ' empty') }, [
        h('span', { class: 'record-icon', 'aria-hidden': 'true', text: r.icon }),
        h('span', { class: 'record-main' }, [h('span', { class: 'muted small', text: r.label }), h('strong', { text: recordValue(r) })]),
        h('span', { class: 'muted small record-when', text: (r.text ? r.text + ' · ' : '') + when })
      ]);
    })));
    if (empty.length) box.appendChild(h('p', { class: 'muted small records-empty', text: (rows.length ? 'Ikke satt ennå: ' : 'Ingen rekorder ennå: ') +
      empty.map(function (r) { return r.label.charAt(0).toLowerCase() + r.label.slice(1); }).join(', ') + '.' }));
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
    $('memoir-summary').textContent = m.title + ': ' + m.chapters.length + (m.chapters.length === 1 ? ' kapittel' : ' kapitler') + '.';
    var box = $('memoir');
    box.innerHTML = '';
    box.appendChild(memoirView(state));
  }

  // Fase 23: dynastiets tidslinje, nyeste år øverst. Bygges bare på nytt når noe nytt har skjedd.
  function renderTimeline(state) {
    var list = state.timeline ? state.timeline.list : [];
    var oldest = state.log.length ? state.log[state.log.length - 1].day : 0;
    var key = list.length + ':' + timelineMode + ':' + state.person.generation + ':' + oldest;
    if (key === timelineKey) return;
    var logDays = {};
    state.log.forEach(function (e) { logDays[e.day] = true; });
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
        var c = Engine.calendar(e.day), whenText = c.dayOfMonth + '. ' + Config.monthNames[c.month] + (e.gen > 1 ? ' · gen. ' + e.gen : '');
        // Fase 48: datoen lenker til loggen den dagen, så lenge loggen har linjer derfra
        ul.appendChild(h('li', { class: e.big ? 'big' : '' }, [
          UIKit.iconBox(e.icon, 'tl-icon'),
          h('span', { class: 'tl-text', text: e.text }),
          logDays[e.day] ? h('button', { type: 'button', class: 'when link-btn', 'data-log-day': String(e.day), text: whenText, title: 'Vis loggen ' + Engine.dateText(e.day) })
            : h('span', { class: 'when', text: whenText })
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
    renderMonths(state);
    var limit = logMonth ? LOG_MAX : logLimit;   // en hel måned vises samlet
    var fkey = logFilter + '|' + logArea + '|' + query + '|' + logLimit + '|' + logMonth;
    var match = function (entry) {
      if (logMonth && String(monthOf(entry.day)) !== logMonth) return false;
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
    shown.slice(0, limit).forEach(function (entry) {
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

  // Fase 48: månedene som finnes i loggen (nyeste først) i valglisten.
  function monthOf(day) { var c = Engine.calendar(day); return c.year * 12 + c.month; }
  function renderMonths(state) {
    var seen = [], last = null;
    state.log.forEach(function (e) { var m = monthOf(e.day); if (m !== last) { last = m; if (seen.indexOf(m) < 0) seen.push(m); } });
    var key = seen.join(',');
    if (logMonth && seen.indexOf(Number(logMonth)) < 0) { logMonth = ''; logKey = null; }
    if (key === monthsKey) return;
    monthsKey = key;
    var sel = $('log-month');
    sel.innerHTML = '';
    sel.appendChild(h('option', { value: '', text: 'Alle måneder' }));
    seen.forEach(function (m) {
      var o = h('option', { value: String(m), text: Engine.capitalize(Config.monthNames[m % 12]) + ' år ' + Math.floor(m / 12) });
      if (String(m) === logMonth) o.selected = true;
      sel.appendChild(o);
    });
    sel.hidden = seen.length < 2;
  }
  // Fra tidslinjen: vis måneden i loggen og rull til dagen.
  function showLogDay(day) {
    if (!lastState) return;
    logMonth = String(monthOf(day));
    logFilter = 'all'; logArea = 'all'; el['log-search'].value = '';
    el['log-filter'].querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.logFilter === 'all')); });
    $('log-area').querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.logArea === 'all')); });
    logKey = null;
    showSub('hendelser');
    try { localStorage.setItem('konglomerat-logg-sub', 'hendelser'); } catch (err) { /* ignorer */ }
    renderLog(lastState);
    $('log-month').value = logMonth;
    var head = el.log.querySelector('.log-day[data-day="' + day + '"]');
    if (head) {
      head.scrollIntoView({ behavior: UISettings && UISettings.animations() ? 'smooth' : 'auto', block: 'start' });
      var ul = head.nextElementSibling;
      if (ul) { ul.classList.add('flash-target'); setTimeout(function () { ul.classList.remove('flash-target'); }, 1600); }
    }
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
    var lead = UIKit.leadIcon(entry.text);   // fase 83: emojien først i linjen blir et ikon fra settet
    // Fase 48: området vises som en farget stripe (teksten har ofte sitt eget ikon), og leses opp for skjermlesere.
    return h('li', { class: 'log-' + entry.type, 'data-area': a.id, title: a.label }, [
      h('span', { class: 'sr-only', text: a.label + ': ' }),
      lead ? h('span', { class: 'lead-icon has-svg', 'aria-hidden': 'true', 'data-icon': lead.id }, [UIKit.svgIcon(lead.id)]) : null,
      // Ikke klassen «info» alene: den er «i»-knappen (samme kollisjon som før i varslene).
      highlight(h('span', { class: 'log-text ' + (entry.type === 'info' ? 'quiet' : entry.type) }), lead ? lead.rest : entry.text, query)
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
    var monthName = function (m) { var c = Engine.calendar(m.endDay); return Engine.capitalize(Config.monthNames[c.month]) + ' år ' + c.year; };
    var y0 = Engine.calendar(months[0].endDay).year, y1 = Engine.calendar(months[months.length - 1].endDay).year;
    statsGeom = lineChart(el['stats-chart'], months.map(get), {
      extra: statsMode === 'revenue' ? [{ data: months.map(function (m) { return m.cost; }), color: 'bad', dash: true }] : [],
      legend: mode.legend,
      label: mode.label.replace(' per år', '') + ' – måned for måned i år ' + (y0 === y1 ? y0 : y0 + '–' + y1),
      fmtY: mode.plain ? function (v) { return Engine.num(Math.round(v)); } : short, minZero: true
    });
    el['stats-chart'].setAttribute('aria-label', mode.label + ' per måned');
    if (statsGeom) statsGeom.tip = function (i) {
      var m = months[i];
      return [monthName(m), 'Omsetning ' + short(m.revenue), 'Resultat ' + short(m.profit), 'Selskapsverdi ' + short(m.valuation),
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
    // Fase 48: måned for måned til det finnes tre år (ellers to punkter og en flat linje i år 2)
    var months = state.yearHistory.length >= 2 ? [] : state.monthHistory.filter(function (m) { return m.valuation !== undefined; });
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
    var shownList = Focus.achievements(state);   // fase 91: uten låste prestasjoner fra avskrudde systemer
    var ak = Object.keys(state.achievements).length + '|' + shownList.length + '|' + achOpen;
    if (ak === achKey) return;
    achKey = ak;
    var done = 0;
    el.achievements.innerHTML = '';
    var list = shownList.slice().sort(function (a, b) { return (state.achievements[b.id] ? 1 : 0) - (state.achievements[a.id] ? 1 : 0); });
    list.forEach(function (a) {
      var day = state.achievements[a.id];
      if (day) done++;
      var tip = a.title + ': ' + a.text + (day ? ' Låst opp ' + Engine.dateText(day, true) + '.' : ' Ikke låst opp ennå.');
      el.achievements.appendChild(h('li', { class: day ? 'done' : '' }, [
        h('button', { type: 'button', class: 'ach', 'data-ach': a.id, title: tip, 'aria-expanded': String(achOpen === a.id),
          'aria-label': tip }, [
          UIKit.iconBox(day ? '🏆' : '🔒', 'ach-icon'),
          h('span', { class: 'ach-name', text: a.title })
        ])
      ]));
    });
    el['achievement-count'].textContent = done + ' / ' + shownList.length;
    var detail = $('achievement-detail');
    if (!detail) {
      detail = h('p', { class: 'ach-detail muted', id: 'achievement-detail', 'aria-live': 'polite' });
      el.achievements.parentNode.appendChild(detail);
    }
    var open = shownList.find(function (a) { return a.id === achOpen; });
    detail.hidden = !open;
    detail.textContent = open ? (state.achievements[open.id] ? '🏆 ' : '🔒 ') + open.title + ': ' + open.text +
      (state.achievements[open.id] ? ' Låst opp ' + Engine.dateText(state.achievements[open.id], true) + '.' : '') : '';
  }

  var SUBS = ['hendelser', 'historie'];
  function showSub(name) {
    var cur = SUBS.indexOf(name) >= 0 ? name : 'hendelser';
    document.body.dataset.loggSub = cur;
    document.querySelectorAll('[data-lsub-btn]').forEach(function (b) {
      var on = b.dataset.lsubBtn === cur;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.classList.toggle('active', on);
    });
  }

  return { init: init, render: render, memoirView: memoirView, showSub: showSub };
})();
