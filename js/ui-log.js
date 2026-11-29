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
    grab(['log', 'achievements', 'achievement-count']);
  }

  function render(state) {
    lastState = state;
    renderLog(state);
    renderAchievements(state);
  }

  function renderLog(state) {
    var b = Engine.industry(state);
    setList($('log-stats'), [
      ['Solgt totalt', state.totals.sold.toLocaleString('nb-NO') + ' ' + b.unit],
      ['Omsetning totalt', fmt(state.totals.revenue)],
      ['Dager i drift', state.day.toLocaleString('nb-NO')]
    ]);
    el.log.innerHTML = '';
    state.log.forEach(function (entry) {
      el.log.appendChild(h('li', null, [
        h('span', { class: 'day', text: Engine.dateText(entry.day, true), title: 'Dag ' + entry.day }),
        h('span', { class: entry.type, text: entry.text })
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
