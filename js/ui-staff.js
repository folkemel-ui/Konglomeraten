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
    var allCost = Staff.raiseAllCost(state);   // fase 44: hva det koster
    var raiseAll = h('button', { class: 'small', 'data-raise-all': '1', text: 'Lønnsøkning til alle (+' + fmt(allCost) + '/mnd)',
      title: '+' + Math.round(Config.staff.raise * 100) + ' % lønn til alle ansatte: ' + fmt(allCost) + ' mer i måneden' });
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
  function meter(label, value, cls, title) {
    return h('div', { class: 'emp-meter', title: title || '' }, [
      h('span', { class: 'muted', text: label }),
      bar(value, cls, label + ' ' + Math.round(value) + ' av 100'),
      h('span', { class: 'emp-meter-v', text: String(Math.round(value)) })
    ]);
  }

  function personRow(state, e) {
    var select = h('select', { class: 'role-select', 'data-role': e.id, 'aria-label': 'Rolle for ' + e.name });   // fase 44: i spillets stil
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
    if (Staff.underpaid(e)) tags.push(K.pill('Under markedslønn', 'warn'));   // fase 44: ikke når de har lønnen de ba om
    var isNew = state.day - (e.hiredDay || 0) < NEW_DAYS;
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
        // Fase 44: nyansatte starter lavt – det er ikke et problem de første ukene
        isNew ? meter('Lojalitet (ny)', e.loyalty, '', 'Nyansatte starter med lav lojalitet. Den vokser for hver dag de er hos deg.')
          : meter('Lojalitet', e.loyalty, e.loyalty < 40 ? 'bad' : '')
      ]),
      h('div', { class: 'emp-role' }, [
        select,
        h('span', { class: 'muted small', text: e.role === 'leader' ? 'leder ' + Config.staff.leaderSpan + ' ansatte' : 'bidrar ' + round1(effHours) + ' t/dag' })
      ]),
      h('div', { class: 'actions' }, [
        h('button', { class: 'small', 'data-raise': e.id, text: 'Lønnsøkning +' + fmt(Staff.raiseCost(e)) + '/mnd',
          title: '+' + Math.round(Config.staff.raise * 100) + ' % lønn (' + fmt(Staff.raisedSalary(e)) + '/mnd), mer motivert og lojal' }),
        trainBtn,
        UIKit.moreMenu('staff-' + e.id, [h('button', { class: 'small secondary danger', 'data-fire': e.id, 'data-name': e.name, text: 'Si opp' })])
      ])
    ]);
  }

  // Fase 44: hva hver rolle trenger og har (dine timer, de ansatte og daglig leder).
  var NEW_DAYS = 60;
  function roleOverview(state) {
    var box = h('div', { class: 'role-overview', id: 'staff-roles' });
    Staff.roleBalance(state).forEach(function (r) {
      var have = round1(r.have) + ' t', txt, cls = '';
      if (r.need === null) txt = 'har ' + have + ' · salgseffekt ' + Math.round(Engine.salesMultiplier(Engine.effectiveSalesHours(state)) * 100) + ' %';
      else {
        txt = 'trenger ' + round1(r.need) + ' t, har ' + have;
        if (r.have < r.need * 0.95) { cls = 'bad'; txt += ' – for lite'; }
        else if (r.people >= 1) { cls = 'warn'; txt += ' – ca. ' + r.people + (r.people === 1 ? ' ansatt' : ' ansatte') + ' for mye (' + fmt(r.cost) + '/mnd)'; }
        else cls = 'good';
      }
      box.appendChild(h('div', { class: 'role-line ' + cls }, [h('strong', { text: r.label }), h('span', { text: txt })]));
    });
    return box;
  }

  function renderStaff(state) {
    var active = document.activeElement;
    if (!(active && active.tagName === 'SELECT' && el.employees.contains(active))) {
      el.employees.innerHTML = '';
      if (!state.employees.length) {
        el.employees.appendChild(h('p', { class: 'muted small', text: 'Ingen ansatte ennå. Hver ansatt jobber 7,5 timer om dagen, men gir også mer papirarbeid (+' +
          String(Config.staff.adminPerEmployee).replace('.', ',') + ' t/dag) og lønn hver måned.' }));
      } else {
        el.employees.appendChild(roleOverview(state));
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
        h('div', { class: 'vc-tags' }, [h('span', { class: 'pill muted', title: 'Rollen kan byttes etter ansettelsen', text: Staff.ROLES[c.role] + ' · kan byttes' }),
          c.salary > market * 1.05 ? K.pill('Dyr', 'warn') : c.salary < market * 0.95 ? K.pill('Rimelig', 'good') : null]),
        h('span', { class: 'muted small', title: 'Motivasjonen starter på ' + Config.staff.startMotivation + ', så timene stiger når de trives',
          text: 'Ca. ' + round1(Staff.startHours(c.skill)) + ' t/dag · markedslønn ' + short(market) }),   // fase 44: det de faktisk gir fra start
        h('div', { class: 'actions' }, [h('button', { class: 'small' + (c.id === bestId ? ' primary' : ''), 'data-hire': c.id, text: 'Ansett',
          title: c.id === bestId ? 'Mest ferdighet for pengene' : '' })])
      ]));
    });
    if (!state.candidates.length) clist.appendChild(h('li', { class: 'muted small', text: 'Ingen søkere akkurat nå.' }));
    el.candidates.appendChild(clist);

    el['job-post'].innerHTML = '';
    var post = h('button', { class: 'small', 'data-post': '1', text: 'Lys ut stilling (' + fmt(Config.staff.hiringCost) + ')' });   // fase 44: like stor som de andre
    if (state.money < Config.staff.hiringCost) post.disabled = true;
    el['job-post'].appendChild(post);
    el['job-post'].appendChild(h('span', { class: 'muted small', text: 'Nye søkere kommer av seg selv om ' + Math.max(0, state.candidatesNextDay - state.day) + ' dager.' }));
  }

  return { init: init, render: render };
})();
