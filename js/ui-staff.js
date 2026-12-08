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
      var b = e.target.closest('[data-raise],[data-fire],[data-train],[data-raise-all]');
      if (!b) return;
      if (b.dataset.raiseAll) handlers.raiseAll();   // små handlinger kan angres (fase 25)
      if (b.dataset.train) handlers.train(Number(b.dataset.train));
      if (b.dataset.raise) handlers.raise(Number(b.dataset.raise));
      if (b.dataset.fire) handlers.fire(Number(b.dataset.fire));
    });
    el.employees.addEventListener('toggle', function (e) {
      if (e.target.dataset && e.target.dataset.group) openGroups[e.target.dataset.group] = e.target.open;
    }, true);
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

  var openGroups = {};   // hvilke rollegrupper som er lukket (bare visning)

  function staffSummary(state) {
    var leaders = Staff.leaders(state).length;
    var others = state.employees.length - leaders;
    var text = state.employees.length + ' ansatte · lønn ' + fmt(Staff.monthlySalaries(state)) + '/mnd · papirarbeid ' +
      round1(Staff.adminLoad(state)) + ' t/dag';
    var hint = leaders
      ? 'Personalledere tar seg av ' + Staff.ledCount(state) + ' av ' + others + ' ansatte: halvparten så mye papirarbeid og mer motiverte.'
      : others >= 6 ? 'Tips: gjør en erfaren ansatt til personalleder. En leder tar seg av ' + Config.staff.leaderSpan +
        ' ansatte, som da gir halvparten så mye papirarbeid og blir mer motivert.' : '';
    var raiseAll = h('button', { class: 'small', 'data-raise-all': '1', text: 'Lønnsøkning til alle',
      title: '+' + Math.round(Config.staff.raise * 100) + ' % lønn til alle ansatte' });
    return h('div', { class: 'staff-summary' }, [
      h('p', { class: 'small', text: text }), hint ? h('p', { class: 'muted small', text: hint }) : null,
      h('div', { class: 'buttons' }, [raiseAll])
    ]);
  }

  // Fase 20: ansatte som kort med initialer, stjerner, rolle og små målere, i et rutenett.
  var TONES = ['accent', 'good', 'warn', 'demand', 'bad'];
  function avatar(name, id) {
    var ini = name.split(/\s+/).map(function (p) { return p.charAt(0); }).join('').slice(0, 2).toUpperCase();
    return h('span', { class: 'emp-avatar tone-' + TONES[id % TONES.length], 'aria-hidden': 'true', text: ini });
  }
  function meter(label, value, cls) {
    return h('div', { class: 'emp-meter' }, [
      h('span', { class: 'muted', text: label }),
      bar(value, cls, label + ' ' + Math.round(value) + ' av 100'),
      h('span', { class: 'emp-meter-v', text: String(Math.round(value)) })
    ]);
  }

  function personRow(state, e) {
    var select = h('select', { 'data-role': e.id, 'aria-label': 'Rolle for ' + e.name });
    Object.keys(Staff.ROLES).forEach(function (r) {
      var o = h('option', { value: r, text: Staff.ROLES[r] });
      if (r === e.role) o.selected = true;
      select.appendChild(o);
    });
    var effHours = Config.staff.hoursPerEmployee * e.skill / 3 * Staff.motivationFactor(e);
    var market = Staff.marketSalary(e.skill);
    var trainBtn = e.skill < 5 ? h('button', { class: 'small secondary', 'data-train': e.id,
      text: e.trainingDays > 0 ? 'På kurs' : 'Kurs ' + short(Staff.trainingCost(e)),
      title: 'Ferdighet ' + (e.skill + 1) + ' etter ' + Config.staff.trainingDays + ' dager borte. Ønsker høyere lønn etterpå.' }) : null;
    if (trainBtn && !Staff.canTrain(state, e.id)) trainBtn.disabled = true;
    var tags = [];
    if (e.sickDays > 0) tags.push(K.pill('Syk ' + e.sickDays + ' d', 'bad'));
    if (e.trainingDays > 0) tags.push(K.pill('På kurs ' + e.trainingDays + ' d', 'warn'));
    if (e.salary < market) tags.push(K.pill('Under markedslønn', 'warn'));
    return h('li', { class: 'emp-card' + (e.motivation < 40 ? ' low' : '') }, [
      h('div', { class: 'emp-head' }, [
        avatar(e.name, e.id),
        h('div', { class: 'emp-who' }, [
          h('strong', { text: e.name }),
          h('span', { class: 'stars', text: stars(e.skill), title: 'Ferdighet ' + e.skill + ' av 5' })
        ]),
        h('div', { class: 'emp-pay' }, [h('strong', { text: short(e.salary) }), h('span', { class: 'muted small', text: '/mnd' })])
      ]),
      tags.length ? h('div', { class: 'vc-tags' }, tags) : null,
      h('div', { class: 'emp-meters' }, [
        meter('Motivasjon', e.motivation, e.motivation < 40 ? 'bad' : e.motivation < 60 ? 'warn' : 'good'),
        meter('Lojalitet', e.loyalty, e.loyalty < 40 ? 'bad' : '')
      ]),
      h('div', { class: 'emp-role' }, [
        select,
        h('span', { class: 'muted small', text: e.role === 'leader' ? 'leder ' + Config.staff.leaderSpan + ' ansatte' : 'bidrar ' + round1(effHours) + ' t/dag' })
      ]),
      h('div', { class: 'actions' }, [
        h('button', { class: 'small', 'data-raise': e.id, text: 'Lønnsøkning', title: '+' + Math.round(Config.staff.raise * 100) + ' % lønn, mer motivert og lojal' }),
        trainBtn,
        UIKit.moreMenu('staff-' + e.id, [h('button', { class: 'small secondary danger', 'data-fire': e.id, 'data-name': e.name, text: 'Si opp' })])
      ])
    ]);
  }

  function renderStaff(state) {
    var active = document.activeElement;
    if (!(active && active.tagName === 'SELECT' && el.employees.contains(active))) {
      el.employees.innerHTML = '';
      if (!state.employees.length) {
        el.employees.appendChild(h('p', { class: 'muted small', text: 'Ingen ansatte ennå. Hver ansatt jobber 7,5 timer om dagen, men gir også mer papirarbeid (+' +
          String(Config.staff.adminPerEmployee).replace('.', ',') + ' t/dag) og lønn hver måned.' }));
      } else {
        el.employees.appendChild(staffSummary(state));
        // Gruppert etter rolle, så listen er lett å lese også med mange ansatte.
        Object.keys(Staff.ROLES).forEach(function (role) {
          var group = state.employees.filter(function (e) { return e.role === role; });
          if (!group.length) return;
          var details = h('details', { class: 'role-group', 'data-group': role }, [
            h('summary', { text: Staff.ROLES[role] + ' (' + group.length + ')' })
          ]);
          details.open = openGroups[role] !== false;
          var list = h('ul', { class: 'emp-grid' });
          group.forEach(function (e) { list.appendChild(personRow(state, e)); });
          details.appendChild(list);
          el.employees.appendChild(details);
        });
      }
    }

    el.candidates.innerHTML = '';
    var clist = h('ul', { class: 'emp-grid' });
    // Fase 25: hovedknappen står på søkeren som gir mest ferdighet for pengene.
    var bestId = null, bestScore = -1;
    state.candidates.forEach(function (c) { var sc = c.skill / Math.max(1, c.salary); if (sc > bestScore) { bestScore = sc; bestId = c.id; } });
    state.candidates.forEach(function (c) {
      var market = Staff.marketSalary(c.skill);
      clist.appendChild(h('li', { class: 'emp-card candidate' }, [
        h('div', { class: 'emp-head' }, [
          avatar(c.name, c.id),
          h('div', { class: 'emp-who' }, [
            h('strong', { text: c.name }),
            h('span', { class: 'stars', text: stars(c.skill), title: 'Ferdighet ' + c.skill + ' av 5' })
          ]),
          h('div', { class: 'emp-pay' }, [h('strong', { text: short(c.salary) }), h('span', { class: 'muted small', text: '/mnd' })])
        ]),
        h('div', { class: 'vc-tags' }, [K.pill(Staff.ROLES[c.role], 'muted'),
          c.salary > market * 1.05 ? K.pill('Dyr', 'warn') : c.salary < market * 0.95 ? K.pill('Rimelig', 'good') : null]),
        h('span', { class: 'muted small', text: 'Ca. ' + round1(Config.staff.hoursPerEmployee * c.skill / 3) + ' t/dag · markedslønn ' + short(market) }),
        h('div', { class: 'actions' }, [h('button', { class: 'small' + (c.id === bestId ? ' primary' : ''), 'data-hire': c.id, text: 'Ansett',
          title: c.id === bestId ? 'Mest ferdighet for pengene' : '' })])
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
