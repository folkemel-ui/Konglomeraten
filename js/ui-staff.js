// Ansatte: dine ansatte, søkere og utlysning.
var UIStaff = (function () {
  var K = UIKit, $ = K.$, h = K.h, fmt = K.fmt, short = K.short, trend = K.trend, round1 = K.round1;
  var setList = K.setList, bar = K.bar, stars = K.stars, pct = K.pct;
  var lineChart = K.lineChart, monthChart = K.monthChart;
  var el = {}, handlers = {}, lastState = null;
  function isUnlocked(state, tab) { return UI.isUnlocked(state, tab); }
  function showTab(tab) { UI.showTab(tab); }
  function grab(ids) { ids.forEach(function (id) { el[id] = $(id); }); }

  function init(hd) {
    handlers = hd;
    grab(['employees', 'candidates', 'job-post']);
    el.employees.addEventListener('click', function (e) {
      var b = e.target.closest('[data-raise],[data-fire]');
      if (!b) return;
      if (b.dataset.raise) handlers.raise(Number(b.dataset.raise));
      if (b.dataset.fire && confirm('Si opp ' + b.dataset.name + '?')) handlers.fire(Number(b.dataset.fire));
    });
    el.employees.addEventListener('change', function (e) {
      if (e.target.dataset.role) handlers.setRole(Number(e.target.dataset.role), e.target.value);
    });
    el.candidates.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hire]');
      if (b) handlers.hire(Number(b.dataset.hire));
    });
    el['job-post'].addEventListener('click', function (e) {
      if (e.target.closest('[data-post]')) handlers.postJob();
    });
  }

  function render(state) {
    lastState = state;
    renderStaff(state);
  }

  function renderStaff(state) {
    var active = document.activeElement;
    if (!(active && active.tagName === 'SELECT' && el.employees.contains(active))) {
      el.employees.innerHTML = '';
      if (!state.employees.length) {
        el.employees.appendChild(h('p', { class: 'muted small', text: 'Ingen ansatte ennå. Hver ansatt jobber 7,5 timer om dagen, men gir også mer papirarbeid (+' +
          String(Config.staff.adminPerEmployee).replace('.', ',') + ' t/dag) og lønn hver måned.' }));
      } else {
        var list = h('ul', { class: 'people' });
        state.employees.forEach(function (e) {
          var select = h('select', { 'data-role': e.id, 'aria-label': 'Rolle for ' + e.name });
          Object.keys(Staff.ROLES).forEach(function (r) {
            var o = h('option', { value: r, text: Staff.ROLES[r] });
            if (r === e.role) o.selected = true;
            select.appendChild(o);
          });
          var effHours = Config.staff.hoursPerEmployee * e.skill / 3 * Staff.motivationFactor(e);
          var market = Staff.marketSalary(e.skill);
          list.appendChild(h('li', { class: 'person' }, [
            h('div', { class: 'who' }, [
              h('strong', { text: e.name }),
              h('span', { class: 'stars', text: stars(e.skill), title: 'Ferdighet ' + e.skill + ' av 5' }),
              e.sickDays > 0 ? h('span', { class: 'sick', text: ' syk ' + e.sickDays + ' d' }) : null,
              h('div', { class: 'meta', text: fmt(e.salary) + '/mnd' + (e.salary < market ? ' (under markedslønn)' : '') })
            ]),
            select,
            h('div', { class: 'bars' }, [
              h('span', { text: 'Motivasjon' }), bar(e.motivation, e.motivation < 40 ? 'bad' : e.motivation < 60 ? 'warn' : ''),
              h('span', { text: 'Lojalitet' }), bar(e.loyalty),
              h('span', { text: 'Bidrar' }), h('span', { text: round1(effHours) + ' t/dag' })
            ]),
            h('div', { class: 'actions' }, [
              h('button', { class: 'small', 'data-raise': e.id, text: 'Lønnsøkning', title: '+' + Math.round(Config.staff.raise * 100) + ' % lønn, mer motivert og lojal' }),
              h('button', { class: 'small secondary', 'data-fire': e.id, 'data-name': e.name, text: 'Si opp' })
            ])
          ]));
        });
        el.employees.appendChild(list);
      }
    }

    el.candidates.innerHTML = '';
    var clist = h('ul', { class: 'people' });
    state.candidates.forEach(function (c) {
      clist.appendChild(h('li', { class: 'person' }, [
        h('div', { class: 'who' }, [
          h('strong', { text: c.name }),
          h('span', { class: 'stars', text: stars(c.skill), title: 'Ferdighet ' + c.skill + ' av 5' })
        ]),
        h('span', { text: Staff.ROLES[c.role] }),
        h('span', { class: 'meta', text: 'Ønsker ' + fmt(c.salary) + '/mnd · ca. ' + round1(Config.staff.hoursPerEmployee * c.skill / 3) + ' t/dag' }),
        h('div', { class: 'actions' }, [h('button', { class: 'small', 'data-hire': c.id, text: 'Ansett' })])
      ]));
    });
    if (!state.candidates.length) clist.appendChild(h('li', { class: 'muted small', text: 'Ingen søkere akkurat nå.' }));
    el.candidates.appendChild(clist);

    el['job-post'].innerHTML = '';
    var post = h('button', { 'data-post': '1', text: 'Lys ut stilling (' + fmt(Config.staff.hiringCost) + ')' });
    if (state.money < Config.staff.hiringCost) post.disabled = true;
    el['job-post'].appendChild(post);
    el['job-post'].appendChild(h('span', { class: 'muted small', text: 'Nye søkere kommer av seg selv om ' + Math.max(0, state.candidatesNextDay - state.day) + ' dager.' }));
  }

  return { init: init, render: render };
})();
