// Visning: tegner tilstanden og sender spillerens valg videre.
// UI endrer aldri tilstanden direkte – det går via handlers i main.js.
var UI = (function () {
  var el = {};
  var handlers = {};
  var lastState = null;
  var selectedIndustry = null;
  var fmt = Engine.formatMoney;

  function $(id) { return document.getElementById(id); }

  function h(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'class') n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  // ---------- Oppsett ----------

  function init(hd) {
    handlers = hd;
    ['day', 'weekday', 'money', 'alerts', 'biz-name', 'biz-industry', 'price', 'price-label', 'price-hint',
     'production', 'production-label', 'production-hint', 'facts', 'today', 'hours', 'hours-total',
     'cashflow', 'cash-summary', 'loan-info', 'loan-buttons', 'loans', 'ownership', 'investor',
     'chart', 'log', 'save-status', 'game-over', 'game-over-text', 'start', 'industries', 'company-name',
     'garage-tag', 'hours-intro', 'employees', 'candidates', 'job-post', 'brand-facts', 'channels',
     'achievements', 'achievement-count', 'decision', 'decision-title', 'decision-text', 'decision-choices',
     'supply-facts', 'raw-bar', 'storage', 'orders', 'auto-order', 'auto-hint', 'cover-days', 'order-qty',
     'suppliers', 'market-summary', 'competitors'
    ].forEach(function (id) { el[id] = $(id); });

    el.suppliers.addEventListener('click', function (e) {
      var o = e.target.closest('[data-order]');
      if (o) handlers.order(o.dataset.order, Number(o.dataset.qty));
      var s = e.target.closest('[data-supplier]');
      if (s) handlers.setSupplier(s.dataset.supplier);
    });
    el.storage.addEventListener('click', function (e) {
      if (e.target.closest('[data-storage]') && confirm('Flytte til større lager? Det koster mer i måneden.')) handlers.upgradeStorage();
    });
    el['auto-order'].addEventListener('change', function () { handlers.setAuto(el['auto-order'].checked); });
    document.querySelectorAll('[data-cover]').forEach(function (btn) {
      btn.addEventListener('click', function () { handlers.stepCover(Number(btn.dataset.cover)); });
    });
    el['order-qty'].addEventListener('input', function () { if (lastState) renderSupply(lastState); });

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
    el.channels.addEventListener('click', function (e) {
      var b = e.target.closest('[data-campaign]');
      if (b) handlers.startCampaign(b.dataset.campaign);
    });
    el.alerts.addEventListener('click', function (e) {
      if (e.target.closest('[data-alert-more]') && lastState) { showAllAlerts = true; renderAlerts(lastState); return; }
      var go = e.target.closest('[data-alert-go]');
      if (go) showTab(go.dataset.alertGo);
      var close = e.target.closest('[data-alert-dismiss]');
      if (close && lastState) {
        lastState.ui.dismissed[close.dataset.alertDismiss] = lastState.day;
        renderAlerts(lastState);
      }
    });
    el['decision-choices'].addEventListener('click', function (e) {
      var b = e.target.closest('[data-choice]');
      if (b) handlers.decide(Number(b.dataset.decision), b.dataset.choice);
    });

    // Tid: én spill/pause-knapp og en hastighetsvelger.
    $('play').addEventListener('click', togglePlay);
    $('report-continue').addEventListener('click', closeMonthReport);
    document.addEventListener('keydown', function (e) {
      if (reportOpen && e.key === 'Escape') closeMonthReport();
    });
    $('coach').addEventListener('click', coachClick);
    $('speed-select').addEventListener('change', function () {
      handlers.setSpeed(Number($('speed-select').value));
    });
    $('kpis').addEventListener('click', function (e) {
      var b = e.target.closest('[data-kpi-tab]');
      if (b) showTab(b.dataset.kpiTab);
    });
    el.chart.addEventListener('mousemove', chartHover);
    el.chart.addEventListener('mouseleave', chartLeave);
    $('chart-modes').addEventListener('click', function (e) {
      var b = e.target.closest('[data-chart]');
      if (!b) return;
      chartMode = b.dataset.chart;
      if (lastState) drawChart(lastState);
    });
    document.querySelectorAll('[data-step]').forEach(function (btn) {
      btn.addEventListener('click', function () { handlers.step(btn.dataset.step, Number(btn.dataset.delta)); });
    });
    el.price.addEventListener('change', function () { handlers.setPrice(Number(el.price.value)); });
    el.production.addEventListener('change', function () { handlers.setProduction(Number(el.production.value)); });
    $('auto-production').addEventListener('change', function () { handlers.setAutoProduction($('auto-production').checked); });
    $('status-strip').addEventListener('click', function (e) {
      var b = e.target.closest('[data-status-tab]');
      if (b) goTo(b.dataset.statusTab, b.dataset.statusFocus);
    });

    // Knapper som tegnes på nytt hver dag bruker delegering.
    el.hours.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hours]');
      if (b) handlers.stepHours(b.dataset.hours, Number(b.dataset.delta));
    });
    el.cashflow.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pay]');
      if (b) handlers.payBill(Number(b.dataset.pay));
    });
    el['loan-buttons'].addEventListener('click', function (e) {
      var b = e.target.closest('[data-loan]');
      if (b) handlers.takeLoan(Number(b.dataset.loan));
    });
    el.investor.addEventListener('click', function (e) {
      var b = e.target.closest('[data-investor]');
      if (b) handlers.investor(b.dataset.investor === 'yes');
    });

    $('restart').addEventListener('click', handlers.newGame);

    buildStartScreen();
    addSectionIcons();
    if (window.UIGroup) UIGroup.init(handlers);
    if (window.UIPersonal) UIPersonal.init(handlers);
    if (window.UISettings) UISettings.init(handlers);
    if (window.UIDev) UIDev.init(handlers);

    document.addEventListener('keydown', function (e) {
      var typing = e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA';
      if (e.code === 'Space' && !typing) {
        e.preventDefault();
        togglePlay();
      }
      if (!typing && (e.key === '+' || e.key === '-')) {
        var sel = $('speed-select');
        sel.selectedIndex = Math.max(0, Math.min(sel.options.length - 1, sel.selectedIndex + (e.key === '+' ? 1 : -1)));
        if (lastSpeed > 0) handlers.setSpeed(Number(sel.value));
      }
      // Tast 1–7 bytter mellom fanene som er låst opp.
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && /^[1-9]$/.test(e.key)) {
        var btn = visibleTabButtons()[Number(e.key) - 1];
        if (btn) showTab(btn.dataset.tabButton);
      }
    });

    initTabs();

    // Ny bredde kan endre både grafer og hvor mange varsler som får plass.
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { if (lastState) render(lastState, lastSpeed); }, 150);
    });
  }

  // Hver seksjon får ikonet til fanen den hører til.
  function addSectionIcons() {
    document.querySelectorAll('#layout section.card[data-tab]').forEach(function (sec) {
      var h2 = sec.querySelector('h2');
      if (!h2 || h2.id) return; // overskrifter med id får teksten byttet ut underveis
      var ns = 'http://www.w3.org/2000/svg';
      var icon = document.createElementNS(ns, 'svg');
      icon.setAttribute('class', 'icon section-icon');
      icon.setAttribute('aria-hidden', 'true');
      var use = document.createElementNS(ns, 'use');
      use.setAttribute('href', '#i-' + sec.dataset.tab);
      icon.appendChild(use);
      h2.insertBefore(icon, h2.firstChild);
    });
  }

  // ---------- Startskjerm ----------

  function buildStartScreen() {
    el.industries.innerHTML = '';
    Object.keys(Config.industries).forEach(function (id) {
      var ind = Config.industries[id];
      var card = h('button', { class: 'industry', 'data-industry': id, type: 'button' }, [
        h('h3', { text: ind.label }),
        h('p', { text: ind.description }),
        h('ul', null, ind.pros.map(function (p) { return h('li', { class: 'good', text: p }); })
          .concat(ind.cons.map(function (c) { return h('li', { class: 'bad', text: c }); })))
      ]);
      card.addEventListener('click', function () { selectIndustry(id); });
      el.industries.appendChild(card);
    });
    $('start-game').addEventListener('click', function () {
      handlers.startGame(selectedIndustry, el['company-name'].value, $('player-name').value);
    });
    selectIndustry(Object.keys(Config.industries)[0]);
  }

  function selectIndustry(id) {
    var prevDefault = selectedIndustry ? Config.industries[selectedIndustry].defaultName : '';
    selectedIndustry = id;
    el.industries.querySelectorAll('.industry').forEach(function (c) {
      c.classList.toggle('selected', c.dataset.industry === id);
    });
    var input = el['company-name'];
    if (!input.value || input.value === prevDefault) input.value = Config.industries[id].defaultName;
  }

  function showStart(show) {
    el.start.classList.toggle('hidden', !show);
    window.scrollTo(0, 0);
  }

  // ---------- Tegning ----------

  // ---------- Faner ----------

  var TAB_KEY = 'konglomerat-tab';
  var activeTab = 'drift';
  var lastSpeed = 0;
  var seenLogTop = null; // siste loggmelding du har sett i loggfanen
  var showAllAlerts = false;
  var chartMode = 'cash';

  // ---------- Innføring for nye spillere ----------

  var HINTS = [
    { target: '#price', tab: 'drift', when: function () { return true; },
      text: 'Velkommen! Dette er bedriften din. Sett prisen og hvor mye du vil lage hver dag. Lavere pris gir flere kunder, men mindre fortjeneste per salg.' },
    { target: '#play', when: function () { return true; },
      text: 'Trykk ▶ (eller mellomrom) for å la tiden gå. Med velgeren ved siden av kan du spole raskere.' },
    { target: '#hours', tab: 'drift', when: function (s) { return s.day >= 3; },
      text: 'Du har 10 timer om dagen. Fordel dem mellom produksjon, salg og administrasjon. Får du for lite tid til papirarbeid, hoper det seg opp.' },
    { target: '#cashflow', tab: 'drift', when: function (s) { return s.day >= 6; },
      text: 'Følg med på kontantstrømmen. En regning som står ubetalt i 14 dager gjør deg konkurs – selv om du tjener penger.' },
    { target: '#tabs', when: function (s) { return !!s.ui.unlocked.marked; },
      text: 'Nye faner låses opp etter hvert som bedriften vokser. Se etter «Ny!»-merket. Lykke til!' }
  ];

  function renderHint(state) {
    var box = $('coach');
    document.querySelectorAll('.coach-target').forEach(function (n) { n.classList.remove('coach-target'); });
    var step = state.ui.hintStep;
    var hint = step >= 0 ? HINTS[step] : null;
    if (!hint || !hint.when(state) || state.gameOver || state.decisions.length) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    if (box.dataset.step !== String(step)) {
      box.dataset.step = step;
      box.innerHTML = '';
      box.appendChild(h('div', { class: 'coach-step', text: 'Tips ' + (step + 1) + ' av ' + HINTS.length }));
      box.appendChild(h('p', { text: hint.text }));
      box.appendChild(h('div', { class: 'buttons' }, [
        h('button', { class: 'primary small', 'data-coach': 'next', text: step === HINTS.length - 1 ? 'Ferdig' : 'Neste' }),
        h('button', { class: 'small secondary', 'data-coach': 'skip', text: 'Hopp over innføringen' })
      ]));
    }
    var target = (!hint.tab || hint.tab === activeTab) && document.querySelector(hint.target);
    if (target) (target.closest('.card') || target).classList.add('coach-target');
  }

  function coachClick(e) {
    var b = e.target.closest('[data-coach]');
    if (!b || !lastState) return;
    var ui = lastState.ui;
    ui.hintStep = b.dataset.coach === 'skip' || ui.hintStep >= HINTS.length - 1 ? -1 : ui.hintStep + 1;
    renderHint(lastState);
  }

  function togglePlay() {
    if (reportOpen) { closeMonthReport(); return; }
    handlers.setSpeed(lastSpeed > 0 ? 0 : Number($('speed-select').value));
  }

  // ---------- Månedsrapport ----------

  var reportOpen = false;

  function showMonthReport(state) {
    var r = Advisor.monthReport(state);
    if (!r) return;
    $('report-title').textContent = r.title;
    var cards = $('report-cards');
    cards.innerHTML = '';
    var tr = trend(r.profit, r.prevProfit);
    [
      { label: 'Inntekt', value: short(r.revenue), cls: 'good' },
      { label: 'Kostnader', value: '−' + short(r.cost), cls: 'bad' },
      { label: 'Resultat', value: (r.profit >= 0 ? '+' : '') + short(r.profit), cls: r.profit >= 0 ? 'good' : 'bad',
        note: tr.sign ? tr.sign + ' mot måneden før' : '', noteCls: tr.cls },
      { label: 'Kassa nå', value: short(r.cash), note: (r.cashChange >= 0 ? '▲ +' : '▼ ') + short(r.cashChange) + ' denne måneden', noteCls: r.cashChange >= 0 ? 'good' : 'bad' }
    ].forEach(function (k) {
      cards.appendChild(h('div', { class: 'kpi-card' }, [
        h('span', { class: 'kpi-label', text: k.label }),
        h('span', { class: 'kpi-big ' + (k.cls || ''), text: k.value }),
        k.note ? h('span', { class: 'kpi-trend ' + (k.noteCls || ''), text: k.note }) : null
      ]));
    });
    var list = $('report-events');
    list.innerHTML = '';
    if (!r.events.length) list.appendChild(h('li', { class: 'muted', text: 'En rolig måned.' }));
    r.events.forEach(function (ev) {
      list.appendChild(h('li', { class: ev.type }, [
        h('span', { class: 'ev-sign', 'aria-hidden': 'true', text: ev.type === 'good' ? '▲' : '▼' }),
        h('span', { text: ev.text })
      ]));
    });
    $('report-advice').textContent = r.advice;
    $('report-toggle').checked = true;
    $('month-report').classList.remove('hidden');
    reportOpen = true;
    $('report-continue').focus();
  }

  function closeMonthReport() {
    $('month-report').classList.add('hidden');
    reportOpen = false;
    handlers.resumeAfterReport();
  }

  // Pil og farge for endring: ▲ opp, ▼ ned, ▬ uendret. Tegnet gjør at det ikke bare er fargen som forteller.
  function trend(now, before) {
    if (before === undefined || before === null) return { sign: '', cls: '' };
    if (now > before) return { sign: '▲', cls: 'good' };
    if (now < before) return { sign: '▼', cls: 'bad' };
    return { sign: '▬', cls: 'muted' };
  }

  // Kompakte beløp: 3,6 mill., 12 k
  function short(n) {
    var a = Math.abs(n), s = n < 0 ? '−' : '';
    if (a >= 1e9) return s + (Math.round(a / 1e8) / 10).toLocaleString('nb-NO') + ' mrd.';
    if (a >= 1e6) return s + (Math.round(a / 1e5) / 10).toLocaleString('nb-NO') + ' mill.';
    if (a >= 1e4) return s + Math.round(a / 1e3).toLocaleString('nb-NO') + ' k';
    return s + Math.round(a).toLocaleString('nb-NO') + ' kr';
  }

  // ---------- Synlige pengebevegelser ----------
  // Kassa blinker grønt/rødt når den endres, og en liten «+1 350 kr» flyter opp.
  // På høy hastighet samles endringene, så det kommer høyst ett tall i sekundet.
  var moneySeen = null, moneyState = null, moneyPending = 0, lastFloatAt = 0;

  function animateMoney(state) {
    if (moneyState !== state) { moneyState = state; moneySeen = state.money; moneyPending = 0; return; }
    var delta = state.money - moneySeen;
    moneySeen = state.money;
    if (Math.abs(delta) < 1) return;
    moneyPending += delta;
    var box = $('money-wrap');
    box.classList.remove('money-up', 'money-down');
    void box.offsetWidth; // start blinkingen på nytt
    box.classList.add(delta > 0 ? 'money-up' : 'money-down');
    var now = Date.now();
    if (now - lastFloatAt < 900) return;
    lastFloatAt = now;
    var amount = moneyPending;
    moneyPending = 0;
    if (Math.abs(amount) < 1) return;
    var f = h('span', { class: 'money-float ' + (amount > 0 ? 'good' : 'bad'), 'aria-hidden': 'true',
      text: (amount > 0 ? '+' : '−') + short(Math.abs(amount)).replace(/^−/, '') });
    box.appendChild(f);
    setTimeout(function () { f.remove(); }, 1400);
  }

  function renderTopbar(state, speed) {
    el.day.textContent = Engine.dateText(state.day);
    el.day.title = 'Dag ' + state.day + ' totalt';
    el.weekday.textContent = Engine.capitalize(Engine.weekday(state.day)) + (Engine.isWeekend(state.day) ? ' (helg)' : '');
    el.money.textContent = fmt(state.money);
    el.money.classList.toggle('negative', state.money < 0);
    animateMoney(state);

    var play = $('play');
    play.textContent = speed > 0 ? '⏸' : '▶';
    play.setAttribute('aria-label', speed > 0 ? 'Pause' : 'Start');
    play.classList.toggle('active', speed > 0);
    if (speed > 0) $('speed-select').value = String(speed);

    var kp = $('kpis');
    kp.innerHTML = '';
    var hasMonth = state.day > Config.monthLength;
    var value = hasMonth ? state.lastMonthProfit : state.month.revenue - state.month.cost;
    var tr = hasMonth ? trend(state.lastMonthProfit, state.day > Config.monthLength * 2 ? state.prevMonthProfit : null) : { sign: '', cls: '' };
    kp.appendChild(h('span', { class: 'kpi', title: hasMonth ? 'Resultat forrige måned' : 'Resultat hittil denne måneden' }, [
      h('span', { class: 'kpi-label', text: hasMonth ? 'Forrige mnd' : 'Denne mnd' }),
      h('span', { class: 'kpi-value ' + (value >= 0 ? 'good' : 'bad'), text: (value >= 0 ? '+' : '') + short(value) + (tr.sign ? ' ' + tr.sign : '') })
    ]));
    var pr = state.person;
    kp.appendChild(h('span', { class: 'kpi', title: pr.name }, [
      h('span', { class: 'kpi-label', text: 'Alder' }),
      h('span', { class: 'kpi-value', text: Math.floor(Personal.age(state)) + ' år' })
    ]));
    var stressCls = pr.stress >= 75 ? 'bad' : pr.stress >= 50 ? 'warn' : 'good';
    var stressBtn = h('button', { class: 'kpi stress-kpi', title: 'Stress ' + Math.round(pr.stress) + ' av 100', 'aria-label': 'Stress ' + Math.round(pr.stress) + ' av 100',
      'data-kpi-tab': isUnlocked(state, 'privat') ? 'privat' : '' }, [
      h('span', { class: 'kpi-label', text: 'Stress' }),
      h('span', { class: 'stress-meter ' + stressCls }, [h('span')])
    ]);
    stressBtn.querySelector('.stress-meter span').style.width = Math.round(pr.stress) + '%';
    if (!isUnlocked(state, 'privat')) stressBtn.removeAttribute('data-kpi-tab');
    kp.appendChild(stressBtn);
  }

  function initTabs() {
    try { activeTab = localStorage.getItem(TAB_KEY) || 'drift'; } catch (e) { /* ignorer */ }
    var tabs = document.querySelectorAll('[data-tab-button]');
    if (!document.querySelector('[data-tab-button="' + activeTab + '"]')) activeTab = 'drift';
    tabs.forEach(function (btn) {
      btn.addEventListener('click', function () { showTab(btn.dataset.tabButton); });
    });
    // Piltaster flytter mellom faner når en fane har fokus.
    $('tabs').addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var list = visibleTabButtons();
      var i = list.findIndex(function (b) { return b.dataset.tabButton === activeTab; });
      var next = list[(i + (e.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length];
      showTab(next.dataset.tabButton);
      next.focus();
    });
    applyTab();
  }

  function showTab(name) {
    if (lastState && !isUnlocked(lastState, name)) return;
    activeTab = name;
    try { localStorage.setItem(TAB_KEY, name); } catch (e) { /* ignorer */ }
    if (lastState && lastState.ui.newTabs[name]) delete lastState.ui.newTabs[name];
    applyTab();
    window.scrollTo(0, 0);
    if (lastState) render(lastState, lastSpeed); // tegn fanen du byttet til
  }

  function applyTab() {
    var state = lastState;
    if (state && !isUnlocked(state, activeTab)) activeTab = 'drift';
    document.querySelectorAll('[data-tab-button]').forEach(function (btn) {
      var on = btn.dataset.tabButton === activeTab;
      btn.hidden = !!state && !isUnlocked(state, btn.dataset.tabButton);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll('#layout > [data-tab]').forEach(function (sec) {
      sec.hidden = sec.dataset.tab !== activeTab;
    });
  }

  function visibleTabButtons() {
    return Array.prototype.filter.call(document.querySelectorAll('[data-tab-button]'), function (b) { return !b.hidden; });
  }

  // Fanene låses opp etter hvert som spillet utvikler seg.
  // Reglene for når fanene låses opp, ligger i Advisor (TAB_MILESTONES).

  function isUnlocked(state, tab) {
    return !state.ui || !!state.ui.unlocked[tab];
  }

  function checkUnlocks(state) {
    if (Advisor.unlockTabs(state).length) applyTab();
  }

  // Små merker på fanene når noe trenger oppmerksomhet.
  function renderBadges(state) {
    if (activeTab === 'logg' || seenLogTop === null) seenLogTop = state.log[0];
    var unseenLog = 0;
    for (var i = 0; i < state.log.length && state.log[i] !== seenLogTop; i++) unseenLog++;
    // Lagrede spill lager nye objekter, så sammenlign også innhold.
    if (unseenLog === state.log.length && seenLogTop) {
      unseenLog = state.log.findIndex(function (l) { return l.day === seenLogTop.day && l.text === seenLogTop.text; });
      if (unseenLog < 0) unseenLog = state.log.length;
    }
    var counts = {
      drift: { n: state.bills.filter(function (b) { return b.overdue; }).length + (Engine.adminOk(state) ? 0 : 1), cls: '' },
      marked: { n: (Supply.daysLeft(state) <= 2 ? 1 : 0) + state.supply.orders.filter(function (o) { return o.delayed; }).length, cls: '' },
      ansatte: { n: state.employees.filter(function (e) { return e.motivation < 40; }).length, cls: '' },
      konsern: { n: state.subsidiaries.filter(function (s) { return s.management === 'none'; }).length + (state.stock.pressure >= 2 ? 1 : 0), cls: '' },
      finans: { n: Engine.investorOffer(state) ? 1 : 0, cls: 'info' },
      privat: { n: (state.person.stress >= 80 ? 1 : 0) + (state.person.health < 30 ? 1 : 0) +
        (state.person.partner && state.person.partner.happiness < 30 ? 1 : 0), cls: '' },
      logg: { n: unseenLog, cls: 'info' }
    };
    Object.keys(counts).forEach(function (k) {
      var badge = document.querySelector('[data-tab-button="' + k + '"] .badge');
      if (!badge) return;
      var c = counts[k];
      if (state.ui.newTabs[k] && k !== activeTab) {
        badge.textContent = 'Ny!';
        badge.className = 'badge info';
        return;
      }
      badge.textContent = c.n > 0 && k !== activeTab ? (c.n > 9 ? '9+' : String(c.n)) : '';
      badge.className = 'badge ' + c.cls;
    });
  }

  function render(state, speed) {
    lastState = state;
    if (speed !== undefined) lastSpeed = speed;
    if (!state) return;
    checkUnlocks(state);
    renderBadges(state);
    var b = Engine.industry(state);
    var biz = state.business;

    renderTopbar(state, lastSpeed);

    applyTab();
    renderAlerts(state);
    // Bare fanen som vises tegnes – de andre tegnes når du bytter til dem.
    switch (activeTab) {
      case 'drift':
        renderStatus(state);
        renderBusiness(state, b, biz);
        renderToday(state, b);
        renderHours(state, b);
        renderCashflow(state);
        drawChart(state);
        break;
      case 'marked':
        renderSupply(state);
        renderCompetitors(state);
        renderMarketing(state);
        break;
      case 'ansatte': renderStaff(state); break;
      case 'konsern': if (window.UIGroup) UIGroup.render(state); break;
      case 'finans': renderFinance(state); break;
      case 'privat': if (window.UIPersonal) UIPersonal.render(state); break;
      case 'logg':
        renderLog(state);
        renderAchievements(state);
        break;
    }
    renderDecision(state);
    renderHint(state);
    if (window.UISettings) UISettings.onRender(state);

    el['game-over'].classList.toggle('hidden', !state.gameOver);
    if (state.gameOver) {
      var kind = state.gameOverKind;
      var titles = { sold: 'Selskapet er solgt', fired: 'Du er sparket', retired: 'God pensjonisttilværelse!', died: 'Slutten på en æra', bankrupt: 'Konkurs' };
      $('game-over-title').textContent = titles[kind] || 'Spillet er over';
      $('game-over-dialog').className = 'dialog ' + (kind === 'sold' || kind === 'retired' ? 'sold' : 'bad');
      el['game-over-text'].textContent = state.gameOverReason;
      var years = Math.floor(state.day / Config.person.daysPerYear);
      setList($('game-over-summary'), [
        ['Tid i drift', years + ' år og ' + (state.day % Config.person.daysPerYear) + ' dager'],
        ['Generasjoner', String(state.person.generation)],
        ['Ansatte i konsernet', Group.employeeCount(state).toLocaleString('nb-NO')],
        ['Prestasjoner', Object.keys(state.achievements).length + ' av ' + Achievements.LIST.length],
        ['Familiens formue', fmt(Personal.netWorth(state)), 'good total']
      ]);
    }
  }

  // ---------- Forsyningskjede ----------

  function renderSupply(state) {
    var b = Engine.industry(state);
    var sp = state.supply;
    var cap = Supply.capacity(state);
    var transit = Supply.inTransit(state);
    var days = Supply.daysLeft(state);
    setList(el['supply-facts'], [
      ['Råvarer på lager (' + b.rawLabel + ')', sp.rawStock + ' / ' + cap + ' ' + b.unit],
      ['Rekker ca.', days + (days === 1 ? ' dag' : ' dager'), days <= 2 ? 'bad' : days <= 4 ? 'warn' : ''],
      ['På vei', transit + ' ' + b.unit],
      ['Ledig plass', Supply.freeSpace(state) + ' ' + b.unit]
    ]);
    var fill = el['raw-bar'];
    fill.firstChild.style.width = Math.min(100, sp.rawStock / cap * 100) + '%';
    fill.className = 'bar' + (days <= 2 ? ' bad' : days <= 4 ? ' warn' : '');

    el.storage.innerHTML = '';
    var lvl = Supply.storageLevel(state);
    el.storage.appendChild(h('span', { class: 'small', text: 'Lager: ' + lvl.label + (lvl.monthly ? ' (' + fmt(lvl.monthly) + '/mnd)' : '') }));
    var next = Supply.nextStorageLevel(state);
    if (next) {
      el.storage.appendChild(h('button', { class: 'small', 'data-storage': '1',
        text: 'Flytt til ' + next.label.toLowerCase() + ' (' + Math.round(b.storageBase * next.mult) + ' plass, ' + fmt(next.monthly) + '/mnd)' }));
    }

    el.orders.innerHTML = '';
    if (!sp.orders.length) el.orders.appendChild(h('li', null, [h('span', { class: 'empty', text: 'Ingen bestillinger på vei.' })]));
    sp.orders.slice().sort(function (a, c) { return a.arrival - c.arrival; }).forEach(function (o) {
      var s = Supply.supplier(state, o.supplierId);
      var left = o.delayed ? o.arrival - state.day : o.eta - state.day;
      el.orders.appendChild(h('li', { class: o.delayed ? 'overdue' : '' }, [
        h('span', { class: 'when', text: o.delayed ? 'Forsinket' : left <= 0 ? 'I dag' : 'Om ' + left + ' d' }),
        h('span', { text: s.name }),
        h('span', { class: 'amount', text: o.qty + ' ' + b.unit }),
        h('span')
      ]));
    });

    el['auto-order'].checked = sp.auto;
    el['auto-hint'].textContent = sp.auto
      ? 'Bestiller fra ' + Supply.supplier(state, sp.supplierId).name + ' når lageret bare rekker leveringstiden + ' + Config.supply.safetyDays + ' dager.'
      : 'Du må bestille selv. Pass på at lageret ikke går tomt!';
    el['cover-days'].textContent = sp.coverDays;

    var qtyInput = Number(el['order-qty'].value);
    el.suppliers.innerHTML = '';
    Supply.list(state).forEach(function (s) {
      var available = Supply.isAvailable(state, s.id);
      var qty = qtyInput > 0 ? qtyInput : Supply.suggestedQty(state, s.id);
      var problem = Supply.orderProblem(state, s.id, qty);
      var orderBtn = h('button', { class: 'small', 'data-order': s.id, 'data-qty': qty,
        text: 'Bestill ' + qty, title: problem || fmt(qty * Supply.price(state, s.id)) });
      if (problem || qty <= 0) orderBtn.disabled = true;
      var useBtn = s.id === sp.supplierId
        ? h('span', { class: 'tag', text: 'Valgt' })
        : h('button', { class: 'small secondary', 'data-supplier': s.id, text: 'Velg' });
      el.suppliers.appendChild(h('tr', { class: (s.id === sp.supplierId ? 'selected' : '') + (available ? '' : ' unavailable') }, [
        h('td', { text: s.name + (available ? '' : ' (stengt ' + (sp.unavailable[s.id] - state.day) + ' d)') }),
        h('td', { text: fmt(Supply.price(state, s.id)) }),
        h('td', { text: s.leadDays + ' d' }),
        h('td', { text: Math.round(s.reliability * 100) + ' %' }),
        h('td', { text: s.minOrder }),
        h('td', { text: s.creditDays ? s.creditDays + ' d kreditt' : 'Forskudd' }),
        h('td', null, [h('div', { class: 'actions' }, [useBtn, orderBtn])])
      ]));
    });
  }

  // ---------- Konkurrenter ----------

  function renderCompetitors(state) {
    var b = Engine.industry(state);
    var comps = state.competitors;
    if (!comps.length) {
      el['market-summary'].textContent = 'Ingen konkurrenter i nærheten ennå.';
      el.competitors.innerHTML = '';
      return;
    }
    var lost = Math.round((1 - Competitors.demandMult(state)) * 100);
    el['market-summary'].textContent = 'Din markedsandel: ca. ' + Math.round(Competitors.marketShare(state) * 100) +
      ' %. Konkurrentene tar ' + lost + ' % av kundene du ellers ville hatt. Lavere pris, bedre omdømme og sterkere merkevare hjelper.';
    el.competitors.innerHTML = '';
    comps.forEach(function (c) {
      var st = Competitors.strategy(c);
      var status = [];
      if (c.campaignDays > 0) status.push('Kjører kampanje (' + c.campaignDays + ' d)');
      if (c.aggressiveDays > 0) status.push('Priskrig mot deg (' + c.aggressiveDays + ' d)');
      if (c.strategy === 'lavpris' && c.price < state.business.price) status.push('Billigere enn deg');
      if (c.strategy === 'holding') status.push('Kan prøve å kjøpe deg opp');
      var priceDiff = c.price - state.business.price;
      el.competitors.appendChild(h('div', { class: 'competitor' }, [
        h('h3', { text: c.name }),
        h('span', { class: 'tag', text: st.label }),
        h('dl', null, [
          h('dt', { text: 'Pris' }),
          h('dd', { class: priceDiff < 0 ? 'bad' : '', text: fmt(c.price) + ' (' + (priceDiff >= 0 ? '+' : '−') + fmt(Math.abs(priceDiff)) + ')' }),
          h('dt', { text: 'Omdømme' }), h('dd', { text: Math.round(c.reputation) }),
          h('dt', { text: 'Størrelse' }), h('dd', { text: round1(c.size) }),
          h('dt', { text: 'Tar av kundene dine' }), h('dd', { class: 'bad', text: Math.round(Competitors.steal(state, c) * 100) + ' %' })
        ]),
        status.length ? h('div', { class: 'status warn', text: status.join(' · ') }) : null
      ]));
    });
  }

  // Varsler som trenger handling. Hvert varsel har en id, slik at det kan lukkes,
  // og en fane som klikket tar deg til.
  function currentAlerts(state) {
    var list = [];
    state.bills.filter(function (x) { return x.overdue; }).forEach(function (bill) {
      var left = Config.graceDays - (state.day - bill.dueDay);
      list.push({ id: 'bill-' + bill.id, cls: 'bad', icon: '!', tab: 'drift',
        text: bill.text + ' (' + fmt(bill.amount) + ') er forfalt – betal innen ' + left + ' d, ellers konkurs.' });
    });
    if (!Engine.adminOk(state)) {
      list.push({ id: 'admin', cls: 'warn', icon: '⚠', tab: 'drift',
        text: 'Papirarbeidet er ' + round1(state.adminBacklog) + ' t etter – regninger betales for sent og butikker får ikke fakturaer.' });
    }
    if (isUnlocked(state, 'marked') && Supply.daysLeft(state) <= 1 && !state.supply.orders.length) {
      list.push({ id: 'raw', cls: 'warn', icon: '⚠', tab: 'marked', text: 'Råvarelageret er nesten tomt, og ingenting er på vei.' });
    }
    var leaderless = state.subsidiaries.filter(function (s) { return s.management === 'none'; }).length;
    if (leaderless) {
      list.push({ id: 'leaderless-' + leaderless, cls: 'warn', icon: '⚠', tab: 'konsern',
        text: leaderless + (leaderless === 1 ? ' datterselskap mangler' : ' datterselskaper mangler') + ' leder og går dårlig.' });
    }
    if (state.person.stress >= 85) {
      list.push({ id: 'stress', cls: 'bad', icon: '!', tab: 'privat', text: 'Du er svært stresset (' + Math.round(state.person.stress) + '). Ta fri før du går på en smell.' });
    }
    if (state.person.health < 30) {
      list.push({ id: 'health', cls: 'bad', icon: '!', tab: 'privat', text: 'Helsa di er dårlig (' + Math.round(state.person.health) + '/100).' });
    }
    return list;
  }

  function renderAlerts(state) {
    el.alerts.innerHTML = '';
    var alerts = currentAlerts(state);
    // Glem lukkede varsler som ikke lenger gjelder, så de kan dukke opp igjen neste gang.
    var ids = alerts.map(function (a) { return a.id; });
    Object.keys(state.ui.dismissed).forEach(function (id) { if (ids.indexOf(id) < 0) delete state.ui.dismissed[id]; });
    var shown = alerts.filter(function (a) { return !state.ui.dismissed[a.id]; });
    var maxShown = window.innerWidth <= 720 ? 1 : 3; // smal skjerm: bare det viktigste
    var hidden = showAllAlerts ? 0 : Math.max(0, shown.length - maxShown);
    shown.slice(0, shown.length - hidden).forEach(function (a) {
      var canGo = isUnlocked(state, a.tab) && a.tab !== activeTab;
      el.alerts.appendChild(h('div', { class: 'alert ' + a.cls, role: a.cls === 'bad' ? 'alert' : 'status' }, [
        h('span', { class: 'alert-icon', 'aria-hidden': 'true', text: a.icon }),
        h('span', { class: 'alert-text', text: a.text }),
        canGo ? h('button', { class: 'small secondary', 'data-alert-go': a.tab, text: 'Vis' }) : null,
        h('button', { class: 'alert-close', 'data-alert-dismiss': a.id, 'aria-label': 'Lukk varselet', title: 'Lukk', text: '×' })
      ]));
    });
    if (hidden) el.alerts.appendChild(h('button', { class: 'more', 'data-alert-more': '1', text: '+' + hidden + ' flere varsler' }));
    if (state.modifiers.length) {
      el.alerts.appendChild(h('div', { class: 'chips' }, state.modifiers.map(function (m) {
        var parts = [];
        if (m.demandMult !== 1) parts.push(pct(m.demandMult) + ' kunder');
        if (m.costMult !== 1) parts.push(pct(m.costMult) + ' varekostnad');
        var good = m.good;
        return h('span', { class: 'chip ' + (good ? 'good' : 'bad'),
          text: m.label + ': ' + parts.join(', ') + ' · ' + m.daysLeft + ' d igjen' });
      })));
    }
  }

  function pct(mult) {
    var p = Math.round((mult - 1) * 100);
    return (p > 0 ? '+' : '−') + Math.abs(p) + ' %';
  }

  function stars(n) {
    return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
  }

  function bar(value, cls, title) {
    var b = h('div', { class: 'bar ' + (cls || ''), title: title || '' }, [h('div')]);
    b.firstChild.style.width = Math.max(0, Math.min(100, value)) + '%';
    return b;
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

  function renderMarketing(state) {
    setList(el['brand-facts'], [
      ['Omdømme', Math.round(state.reputation) + ' / 100', state.reputation >= 60 ? 'good' : state.reputation < 40 ? 'bad' : ''],
      ['Merkevare', Math.round(state.brand) + ' / 100'],
      ['Ekstra kunder fra markedsføring', '+' + Math.round(Marketing.demandBonus(state) * 100) + ' %', 'good']
    ]);
    el.channels.innerHTML = '';
    Config.marketing.channels.forEach(function (ch) {
      var running = state.campaigns.find(function (c) { return c.channelId === ch.id; });
      var effects = ['+' + Math.round(ch.demand * 100) + ' % kunder i ' + ch.days + ' d'];
      if (ch.brand) effects.push('+' + ch.brand + ' merkevare');
      if (ch.reputation) effects.push('+' + ch.reputation + ' omdømme');
      var btn = running
        ? h('span', { class: 'good small', text: running.daysLeft + ' d igjen' })
        : h('button', { class: 'small', 'data-campaign': ch.id, text: fmt(ch.cost) });
      if (!running && !Marketing.canStart(state, ch.id)) btn.disabled = true;
      el.channels.appendChild(h('div', { class: 'channel' + (running ? ' running' : '') }, [
        h('strong', { text: ch.label }),
        btn,
        h('span', { class: 'meta', text: effects.join(' · ') })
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

  function renderDecision(state) {
    var d = state.decisions[0];
    el.decision.classList.toggle('hidden', !d || state.gameOver);
    if (!d) return;
    if (el.decision.dataset.id === String(d.id)) return; // allerede vist
    el.decision.dataset.id = d.id;
    el['decision-title'].textContent = d.title;
    el['decision-text'].textContent = d.text;
    el['decision-choices'].innerHTML = '';
    d.choices.forEach(function (c) {
      el['decision-choices'].appendChild(h('button', { 'data-decision': d.id, 'data-choice': c.id }, [
        h('strong', { text: c.label }),
        c.hint ? h('div', { class: 'hint', text: c.hint }) : null
      ]));
    });
  }

  function renderBusiness(state, b, biz) {
    el['biz-name'].textContent = biz.name;
    el['biz-industry'].textContent = b.label;
    el['price-label'].textContent = 'Pris per ' + (b.unit === 'kopper' ? 'kopp' : 'plagg');
    el['production-label'].textContent = 'Ønsket produksjon per dag (' + b.unit + ')';
    if (document.activeElement !== el.price) el.price.value = biz.price;
    if (document.activeElement !== el.production) el.production.value = biz.production;

    // Prisen: margin, hvor mange kunder den gir, og hva konkurrentene tar.
    var uc = Engine.unitCost(state);
    var margin = biz.price > 0 ? Math.round((biz.price - uc) / biz.price * 100) : 0;
    var demand = Engine.expectedDemand(state);
    var priceParts = [
      'Kostnad ' + fmt(uc) + ' · fortjeneste ' + fmt(biz.price - uc) + ' per salg (' + margin + ' %)',
      'Ved denne prisen: ≈ ' + Math.round(demand) + ' kunder i dag'
    ];
    if (isUnlocked(state, 'marked') && state.competitors.length) {
      var avg = state.competitors.reduce(function (s, c) { return s + c.price; }, 0) / state.competitors.length;
      var diff = Math.round(biz.price - avg);
      priceParts.push('Konkurrentene tar i snitt ' + fmt(avg) + ' (du er ' + (diff === 0 ? 'likt' : (diff > 0 ? fmt(diff) + ' dyrere' : fmt(-diff) + ' billigere')) + ')');
    }
    el['price-hint'].innerHTML = '';
    priceParts.forEach(function (t) { el['price-hint'].appendChild(h('div', { text: t })); });

    // «Lag det kundene trenger»
    var auto = !!biz.autoProduction;
    $('auto-production').checked = auto;
    el.production.disabled = auto;
    // Med automatisk produksjon vises dagens mål (motoren setter det samme når dagen starter).
    if (auto) el.production.value = Engine.autoProductionTarget(state);
    document.querySelectorAll('[data-step="production"]').forEach(function (bt) { bt.disabled = auto; });

    renderBalance(state, b, biz, demand);

    var rows = [];
    if (b.supplierCreditDays > 0) {
      var sd = Engine.supplierDebt(state);
      rows.push(['Leverandørkreditt brukt', fmt(sd) + ' av ' + fmt(b.supplierCreditLimit), sd > b.supplierCreditLimit * 0.8 ? 'warn' : '']);
    }
    setList(el.facts, rows);
    el.facts.hidden = !rows.length;
  }

  // Balansen mellom kunder, produksjon og kapasitet – tre stolper og én konklusjon.
  function renderBalance(state, b, biz, demand) {
    var box = $('balance');
    var cap = Engine.capacity(state);
    var want = biz.autoProduction ? Engine.autoProductionTarget(state) : biz.production;
    var max = Math.max(demand, want, cap, 1);
    var rows = [
      { label: 'Kunder i dag', value: '≈ ' + Math.round(demand), n: demand, cls: 'demand' },
      { label: 'Du vil lage', value: String(want), n: want, cls: 'production' },
      { label: 'Kapasitet', value: String(cap), n: cap, cls: 'capacity' }
    ];
    box.innerHTML = '';
    var grid = h('div', { class: 'balance-rows' });
    rows.forEach(function (r) {
      var bar = h('div', { class: 'balance-bar ' + r.cls }, [h('span')]);
      bar.firstChild.style.width = Math.round(r.n / max * 100) + '%';
      grid.appendChild(h('span', { class: 'balance-label', text: r.label }));
      grid.appendChild(bar);
      grid.appendChild(h('span', { class: 'balance-value', text: r.value }));
    });
    box.appendChild(grid);

    // Konklusjonen (med tegn, så det ikke bare er fargen som forteller).
    var effective = Math.min(want, cap) + biz.stock;
    var msg, cls;
    if (cap < demand * 0.95 && want >= cap) {
      msg = '▼ Kapasiteten er for liten – rundt ' + Math.round(demand - cap - biz.stock) + ' kunder går tomhendt. Sett av flere timer til produksjon.'; cls = 'bad';
    } else if (effective < demand * 0.95) {
      msg = '▼ Du lager for lite – rundt ' + Math.max(1, Math.round(demand - effective)) + ' kunder går tomhendt.'; cls = 'warn';
    } else if (effective > demand * 1.2) {
      msg = b.spoilRate > 0
        ? '▲ Du lager mer enn kundene vil ha – det som ikke selges, kastes.'
        : '▲ Du lager mer enn kundene vil ha – resten havner på lageret.';
      cls = 'warn';
    } else {
      msg = '▬ Produksjonen passer med kundene.'; cls = 'good';
    }
    box.appendChild(h('p', { class: 'balance-note ' + cls, text: msg }));
    var extra = [];
    if (biz.stock > 0) extra.push(biz.stock + ' ' + (biz.stock === 1 && b.unit === 'kopper' ? 'kopp' : b.unit) + ' på lager fra i går');
    var days = Supply.daysLeft(state);
    extra.push('råvarer for ca. ' + days + (days === 1 ? ' dag' : ' dager'));
    box.appendChild(h('p', { class: 'hint', text: Engine.capitalize(extra.join(' · ')) + '.' }));
  }

  // Statusfeltet øverst i Drift: det viktigste rådet, med én knapp til løsningen.
  function renderStatus(state) {
    var box = $('status-strip');
    var st = Advisor.status(state);
    var key = st.tone + '|' + st.text;
    if (box.dataset.key === key) return; // ikke tegn på nytt (og les opp igjen) uten endring
    box.dataset.key = key;
    var sign = st.tone === 'bad' ? '▼' : st.tone === 'warn' ? '!' : st.tone === 'good' ? '▲' : '▬';
    box.className = 'wide status-strip tone-' + st.tone;
    box.innerHTML = '';
    box.appendChild(h('span', { class: 'status-sign', 'aria-hidden': 'true', text: sign }));
    box.appendChild(h('div', { class: 'status-text' }, [
      h('span', { class: 'status-kicker', text: st.tone === 'neutral' ? 'Status' : 'Nå bør du' }),
      h('span', { text: st.text })
    ]));
    if (st.action && isUnlocked(state, st.action.tab)) {
      box.appendChild(h('button', { class: 'small', 'data-status-tab': st.action.tab, 'data-status-focus': st.action.focus || '', text: st.action.label + ' →' }));
    }
  }

  function goTo(tab, focusId) {
    showTab(tab);
    if (!focusId) return;
    var target = $(focusId);
    if (!target) return;
    var card = target.closest('.card') || target;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.add('flash-target');
    setTimeout(function () { card.classList.remove('flash-target'); }, 1600);
    if (target.tagName === 'INPUT' && !target.disabled) target.focus({ preventScroll: true });
  }

  function renderToday(state, b) {
    var t = state.today;
    var cards = $('today-cards');
    cards.innerHTML = '';
    if (!t) {
      cards.appendChild(h('p', { class: 'muted small', text: 'Trykk ▶ (eller mellomrom) for å åpne dørene.' }));
      el.today.innerHTML = '';
      return;
    }
    var p = state.prevToday;
    [
      { label: 'Kunder', value: String(t.demand), now: t.demand, before: p && p.demand },
      { label: 'Solgt', value: t.sold + ' ' + b.unit, now: t.sold, before: p && p.sold },
      { label: 'Endring i kassa', value: (t.cashChange >= 0 ? '+' : '') + short(t.cashChange), now: t.cashChange, before: p && p.cashChange, valueCls: t.cashChange >= 0 ? 'good' : 'bad' },
      // Færre tapte kunder er bra, så pilen snus.
      { label: 'Tapte kunder', value: String(t.lostCustomers), now: t.lostCustomers, before: p && p.lostCustomers, invert: true,
        valueCls: t.lostCustomers > 0 ? 'warn' : '' }
    ].forEach(function (k) {
      var tr = trend(k.now, k.before);
      if (k.invert && tr.cls) tr.cls = tr.cls === 'good' ? 'bad' : tr.cls === 'bad' ? 'good' : tr.cls;
      cards.appendChild(h('div', { class: 'kpi-card' }, [
        h('span', { class: 'kpi-label', text: k.label }),
        h('span', { class: 'kpi-big ' + (k.valueCls || ''), text: k.value }),
        tr.sign ? h('span', { class: 'kpi-trend ' + tr.cls, text: tr.sign + ' mot dagen før', 'aria-label': tr.cls === 'good' ? 'opp fra dagen før' : tr.cls === 'bad' ? 'ned fra dagen før' : 'uendret' }) : null
      ]));
    });
    var rows = [
      ['Laget', t.produced + ' ' + b.unit, t.limited ? 'warn' : ''],
      ['Kunder', t.demand],
      ['Solgt', t.sold + ' ' + b.unit],
      ['Tapte kunder (tomt)', t.lostCustomers, t.lostCustomers > 0 ? 'warn' : '']
    ];
    if (b.spoilRate > 0) rows.push(['Kastet', t.wasted + ' ' + b.unit, t.wasted > 0 ? 'warn' : '']);
    rows.push(['Salg', fmt(t.revenue), 'good']);
    if (t.creditSales) rows.push(['…hvorav betales senere', fmt(t.creditSales), 'muted']);
    if (t.ordered) rows.push(['Råvarer bestilt', '−' + fmt(t.ordered), 'bad']);
    if (t.cashIn) rows.push(['Innbetalt fra butikker', fmt(t.cashIn), 'good']);
    if (t.billsPaid) rows.push(['Betalte regninger', '−' + fmt(t.billsPaid), 'bad']);
    if (t.fees) rows.push(['Purregebyr', '−' + fmt(t.fees), 'bad']);
    rows.push(['Endring i kassa', fmt(t.cashChange), (t.cashChange >= 0 ? 'good' : 'bad') + ' total']);
    setList(el.today, rows);
  }

  function renderHours(state, b) {
    var hrs = state.hours;
    var used = Engine.hoursUsed(state);
    var free = Config.hoursPerDay - used;
    var sales = Math.round(Engine.salesMultiplier(Engine.totalHours(state, 'sales')) * 100);
    var backlog = state.adminBacklog;
    var needed = Engine.adminNeeded(state);
    var adminDiff = Engine.totalHours(state, 'admin') - needed;
    var adminText = 'Trenger ' + round1(needed) + ' t/dag · ' +
      (backlog > 0 ? round1(backlog) + ' t etter' : 'à jour') +
      (adminDiff < 0 ? ' (øker ' + round1(-adminDiff) + ' t/dag)' : '');
    var adminBar = Math.min(100, backlog / Config.adminBacklogThreshold * 100);
    var hasStaff = state.employees.length > 0;
    function staffText(role) {
      var s = Staff.hours(state, role);
      return s > 0 ? ' (+ ' + round1(s) + ' t fra ansatte)' : '';
    }
    el['garage-tag'].style.display = hasStaff ? 'none' : '';
    el['hours-intro'].textContent = hasStaff
      ? 'Fordel dine egne timer. De ansatte jobber i rollen de har fått.'
      : 'Du gjør alt selv. Fordel timene dine hver dag.';

    var rows = [
      { key: 'production', name: 'Produksjon', effect: 'Kapasitet ' + Engine.capacity(state) + ' ' + b.unit + ' per dag' + staffText('production') },
      { key: 'sales', name: 'Salg', effect: 'Salgseffekt ' + sales + ' % av normalt' + staffText('sales') },
      { key: 'admin', name: 'Administrasjon', effect: adminText + staffText('admin'),
        bar: adminBar, barClass: Engine.adminOk(state) ? (backlog > 0 ? 'warn' : '') : 'bad' }
    ];

    el.hours.innerHTML = '';
    rows.forEach(function (r) {
      var row = h('div', { class: 'row' }, [
        h('span', { class: 'name', text: r.name }),
        h('span', { class: 'stepper' }, [
          h('button', { class: 'small', 'data-hours': r.key, 'data-delta': '-1', text: '−' }),
          h('span', { class: 'value', text: hrs[r.key] + ' t' }),
          h('button', { class: 'small', 'data-hours': r.key, 'data-delta': '1', text: '+' })
        ]),
        h('span', { class: 'effect' + (r.key === 'admin' && adminDiff < 0 ? ' warn' : ''), text: r.effect })
      ]);
      if (r.bar !== undefined) {
        var bar = h('div', { class: 'bar ' + r.barClass, title: 'Etterslep i papirarbeid' }, [h('div')]);
        bar.firstChild.style.width = r.bar + '%';
        row.appendChild(bar);
      }
      el.hours.appendChild(row);
    });
    var manual = Group.manualCount(state) * Config.group.manualHours;
    free = Engine.freeHours(state);
    el['hours-total'].textContent = used + ' av ' + Config.hoursPerDay + ' timer brukt' +
      (manual ? ' · ' + manual + ' t til å lede datterselskaper' : '') + (free > 0 ? ' · ' + free + ' t fri' : '');
  }

  function renderCashflow(state) {
    var items = Engine.upcoming(state, 30);
    el.cashflow.innerHTML = '';
    if (!items.length) {
      el.cashflow.appendChild(h('li', null, [h('span', { class: 'empty', text: 'Ingen kjente inn- eller utbetalinger.' })]));
    }
    var sumIn = 0, sumOut = 0;
    items.forEach(function (it) {
      if (it.amount >= 0) sumIn += it.amount; else sumOut -= it.amount;
      var when = it.overdue ? 'Forfalt' : it.day === state.day ? 'I dag' : 'Om ' + (it.day - state.day) + ' d';
      var btn = null;
      if (it.billId) {
        btn = h('button', { class: 'small', 'data-pay': it.billId, text: 'Betal' });
        if (state.money < -it.amount) btn.disabled = true;
      }
      el.cashflow.appendChild(h('li', { class: it.overdue ? 'overdue' : '' }, [
        h('span', { class: 'when', text: when }),
        h('span', { text: it.text }),
        h('span', { class: 'amount ' + (it.amount >= 0 ? 'good' : ''), text: (it.amount >= 0 ? '+' : '−') + fmt(Math.abs(it.amount)) }),
        btn || h('span')
      ]));
    });
    var after = state.money + sumIn - sumOut;
    setList(el['cash-summary'], [
      ['Kommer inn', '+' + fmt(sumIn), 'good'],
      ['Skal betales', '−' + fmt(sumOut), 'bad'],
      ['Kassa etter (uten nytt salg)', fmt(after), (after >= 0 ? 'good' : 'bad') + ' total']
    ]);
  }

  function renderFinance(state) {
    var debt = Engine.debt(state);
    el['loan-info'].textContent = Math.round(Config.loan.annualRate * 100) + ' % rente, nedbetales over ' + Config.loan.months +
      ' måneder. Gjeld nå: ' + fmt(debt) + ' av maks ' + fmt(Engine.maxDebt(state)) + '.';
    el['loan-buttons'].innerHTML = '';
    Config.loan.options.forEach(function (amount) {
      if (amount > Engine.maxDebt(state)) return;
      var b = h('button', { 'data-loan': amount, text: 'Lån ' + fmt(amount),
        title: fmt(Engine.loanPayment(amount)) + ' i måneden' });
      if (!Engine.canTakeLoan(state, amount)) b.disabled = true;
      el['loan-buttons'].appendChild(b);
    });
    el.loans.innerHTML = '';
    state.loans.forEach(function (loan) {
      el.loans.appendChild(h('li', null, [
        h('span', { class: 'when', text: loan.paymentsLeft + ' igjen' }),
        h('span', { text: 'Lån på ' + fmt(loan.principal) + ' · ' + fmt(loan.payment) + '/mnd' }),
        h('span', { class: 'amount', text: 'rest ' + fmt(loan.remaining) }),
        h('span')
      ]));
    });

    el.ownership.textContent = Engine.formatPercent(state.ownership);
    el.investor.innerHTML = '';
    var offer = Engine.investorOffer(state);
    if (offer) {
      el.investor.appendChild(h('div', { class: 'offer' }, [
        h('p', { text: 'En investor tilbyr ' + fmt(offer.amount) + ' for ' + Math.round(offer.share * 100) +
          ' % av selskapet. Det betyr at investoren verdsetter bedriften til ' + fmt(offer.valuation) + '.' }),
        h('p', { class: 'muted small', text: 'Pengene trenger ikke betales tilbake, men du eier en mindre del av alt du bygger.' }),
        h('div', { class: 'buttons' }, [
          h('button', { class: 'primary', 'data-investor': 'yes', text: 'Ta imot' }),
          h('button', { 'data-investor': 'no', text: 'Nei takk' })
        ])
      ]));
    } else if (state.ownership <= Config.investor.minOwnership) {
      el.investor.appendChild(h('p', { class: 'muted small', text: 'Ingen investorer vil gå inn når du eier så lite selv.' }));
    } else {
      var days = state.investorNextDay - state.day;
      el.investor.appendChild(h('p', { class: 'muted small',
        text: 'Ingen tilbud akkurat nå. Investorer tar kontakt om ' + days + (days === 1 ? ' dag.' : ' dager.') + ' Godt overskudd gir bedre tilbud.' }));
    }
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

  function setList(dl, rows) {
    dl.innerHTML = '';
    rows.forEach(function (r) {
      var dt = h('dt', { text: r[0] });
      var dd = h('dd', { text: String(r[1]) });
      if (r[2]) {
        dd.className = r[2];
        if (r[2].indexOf('total') >= 0) dt.className = 'total';
      }
      dl.appendChild(dt);
      dl.appendChild(dd);
    });
  }

  function round1(n) { return (Math.round(n * 10) / 10).toLocaleString('nb-NO'); }

  // ---------- Grafer ----------

  function colors() {
    var css = getComputedStyle(document.documentElement);
    function v(n) { return css.getPropertyValue(n).trim(); }
    return { muted: v('--muted'), border: v('--border'), accent: v('--accent'), good: v('--good'), bad: v('--bad'), text: v('--text') };
  }

  function prepCanvas(c, hgt) {
    var dpr = window.devicePixelRatio || 1;
    var w = c.clientWidth;
    if (!w) return null;
    c.width = w * dpr;
    c.height = hgt * dpr;
    c.style.height = hgt + 'px';
    var ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, hgt);
    ctx.font = '11px system-ui, sans-serif';
    return { ctx: ctx, w: w, h: hgt, col: colors() };
  }

  // Y-akse med rutenett. Returnerer funksjon som gjør verdi om til y-posisjon.
  function axis(p, min, max, pad, fmtY) {
    var range = max - min || 1;
    var plotH = p.h - pad.t - pad.b;
    function y(v) { return pad.t + (1 - (v - min) / range) * plotH; }
    var ctx = p.ctx;
    ctx.fillStyle = p.col.muted;
    ctx.strokeStyle = p.col.border;
    ctx.lineWidth = 1;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (var g = 0; g <= 3; g++) {
      var v = min + range * g / 3;
      var gy = Math.round(y(v)) + 0.5;
      ctx.beginPath(); ctx.moveTo(pad.l, gy); ctx.lineTo(p.w - pad.r, gy); ctx.stroke();
      ctx.fillText(fmtY(v), pad.l - 6, gy);
    }
    if (min < 0) {
      ctx.strokeStyle = p.col.bad;
      var zy = Math.round(y(0)) + 0.5;
      ctx.beginPath(); ctx.moveTo(pad.l, zy); ctx.lineTo(p.w - pad.r, zy); ctx.stroke();
    }
    return y;
  }

  // Linjegraf. opts: height, fmtY, color, slots (antall plasser på x-aksen), minZero, label
  function lineChart(canvas, data, opts) {
    var p = prepCanvas(canvas, opts.height || 200);
    if (!p) return;
    var pad = { l: 64, r: 8, t: 12, b: 20 };
    if (!data.length) {
      p.ctx.fillStyle = p.col.muted;
      p.ctx.fillText(opts.empty || 'Ingen data ennå', pad.l, p.h / 2);
      return;
    }
    var min = Math.min.apply(null, data), max = Math.max.apply(null, data);
    if (opts.minZero) min = Math.min(0, min);
    if (opts.minMax !== undefined) max = Math.max(opts.minMax, max);
    if (min === max) { max += 1; min -= opts.minZero ? 0 : 1; }
    var y = axis(p, min, max, pad, opts.fmtY);
    var slots = Math.max(data.length, opts.slots || data.length);
    var plotW = p.w - pad.l - pad.r;
    function x(i) { return pad.l + (slots <= 1 ? 0 : i / (slots - 1) * plotW); }
    var ctx = p.ctx;
    ctx.strokeStyle = opts.color || p.col.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    data.forEach(function (v, i) { if (i === 0) ctx.moveTo(x(i), y(v)); else ctx.lineTo(x(i), y(v)); });
    ctx.stroke();
    // Prikker for hendelser (grønn = bra, rød = dårlig)
    (opts.dots || []).forEach(function (d) {
      if (d.i < 0 || d.i >= data.length) return;
      ctx.beginPath();
      ctx.arc(x(d.i), y(data[d.i]), 4, 0, Math.PI * 2);
      ctx.fillStyle = d.cls === 'bad' ? p.col.bad : p.col.good;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = p.col.text;
      ctx.stroke();
    });
    if (opts.label) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = p.col.muted;
      ctx.fillText(opts.label, pad.l, p.h);
    }
    // Hvor punktene havnet, så musepekeren kan vise verdiene.
    return { points: data.map(function (v, i) { return { x: x(i), y: y(v), i: i }; }) };
  }

  // Søylegraf for inntekt og kostnad per måned, med resultatet som linje.
  function monthChart(canvas, months) {
    var p = prepCanvas(canvas, 200);
    if (!p) return;
    var pad = { l: 64, r: 8, t: 12, b: 20 };
    var ctx = p.ctx;
    if (!months.length) {
      ctx.fillStyle = p.col.muted;
      ctx.fillText('Den første måneden er ikke ferdig ennå.', pad.l, p.h / 2);
      return;
    }
    var data = months.slice(-12);
    var max = Math.max.apply(null, data.map(function (m) { return Math.max(m.revenue, m.cost); }));
    var min = Math.min(0, Math.min.apply(null, data.map(function (m) { return m.profit; })));
    var y = axis(p, min, max, pad, short);
    var plotW = p.w - pad.l - pad.r;
    var slot = plotW / data.length;
    var bw = Math.max(3, Math.min(18, slot / 3));
    data.forEach(function (m, i) {
      var cx = pad.l + slot * i + slot / 2;
      ctx.fillStyle = p.col.good;
      ctx.fillRect(cx - bw - 1, y(m.revenue), bw, y(0) - y(m.revenue));
      ctx.fillStyle = p.col.bad;
      ctx.fillRect(cx + 1, y(m.cost), bw, y(0) - y(m.cost));
      ctx.fillStyle = p.col.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      // Månedsnavn (kort), med året under januar.
      var cal = Engine.calendar((m.month - 1) * Config.monthLength + 1);
      var name = Config.monthNames[cal.month].slice(0, 3);
      ctx.fillText(cal.month === 0 ? name + ' ' + cal.year : name, cx, p.h);
    });
    ctx.strokeStyle = p.col.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    data.forEach(function (m, i) {
      var cx = pad.l + slot * i + slot / 2;
      if (i === 0) ctx.moveTo(cx, y(m.profit)); else ctx.lineTo(cx, y(m.profit));
    });
    ctx.stroke();
    return { points: data.map(function (m, i) { return { x: pad.l + slot * i + slot / 2, y: y(m.profit), i: i }; }), months: data };
  }

  // ---------- Verdier i grafen ----------

  var chartGeom = null;   // { points, tip(i) → tekst } fra siste tegning
  var chartMouse = null;  // siste musehendelse over grafen

  function monthTitle(m) {
    var cal = Engine.calendar((m.month - 1) * Config.monthLength + 1);
    return Engine.capitalize(Config.monthNames[cal.month]) + ' år ' + cal.year;
  }

  function chartHover(e) {
    var tip = $('chart-tip');
    chartMouse = e;
    if (!chartGeom || !chartGeom.points.length) { tip.hidden = true; return; }
    var rect = el.chart.getBoundingClientRect();
    var mx = e.clientX - rect.left;
    var best = chartGeom.points[0];
    chartGeom.points.forEach(function (pt) { if (Math.abs(pt.x - mx) < Math.abs(best.x - mx)) best = pt; });
    tip.innerHTML = '';
    chartGeom.tip(best.i).forEach(function (line, n) {
      tip.appendChild(h(n === 0 ? 'strong' : 'div', { text: line }));
    });
    tip.hidden = false;
    var left = Math.max(4, Math.min(rect.width - tip.offsetWidth - 4, best.x - tip.offsetWidth / 2));
    tip.style.left = left + 'px';
    tip.style.top = Math.max(0, best.y - tip.offsetHeight - 12) + 'px';
    var dot = $('chart-dot');
    dot.hidden = false;
    dot.style.left = (best.x - 5) + 'px';
    dot.style.top = (best.y - 5) + 'px';
  }

  function chartLeave(e) {
    if (e && e.type === 'mouseleave') chartMouse = null;
    $('chart-tip').hidden = true;
    $('chart-dot').hidden = true;
  }

  // Hendelser fra loggen som prikker på kassalinjen (én per dag, dårlige først).
  function chartEvents(state, firstDay, length) {
    var byDay = {};
    state.log.forEach(function (l) {
      if (l.type !== 'good' && l.type !== 'bad') return;
      if (/år \d+: (overskudd|underskudd)|^Ny fane|Prestasjon/.test(l.text)) return;
      var i = l.day - firstDay;
      if (i < 0 || i >= length) return;
      var d = byDay[i] || (byDay[i] = { i: i, cls: l.type, texts: [] });
      if (l.type === 'bad') d.cls = 'bad';
      d.texts.push(l.text);
    });
    return byDay;
  }

  function drawChart(state) {
    document.querySelectorAll('[data-chart]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.chart === chartMode ? 'true' : 'false');
    });
    var title = $('chart-title'), note = $('chart-note'), summary = $('chart-summary');
    var geom;
    if (chartMode === 'months') {
      title.textContent = 'Inntekt og kostnad per måned';
      note.textContent = 'Grønn søyle: inntekt · rød søyle: kostnad · linje: resultat.';
      geom = monthChart(el.chart, state.monthHistory);
      var months = state.monthHistory.slice(-12);
      var last = months[months.length - 1];
      summary.textContent = last
        ? monthTitle(last) + ': resultat ' + (last.profit >= 0 ? '+' : '') + fmt(last.profit) + ' (inntekt ' + fmt(last.revenue) + ', kostnader ' + fmt(last.cost) + ').'
        : '';
      if (geom) geom.tip = function (i) {
        var m = months[i];
        return [monthTitle(m), 'Inntekt ' + fmt(m.revenue), 'Kostnader ' + fmt(m.cost), 'Resultat ' + (m.profit >= 0 ? '+' : '') + fmt(m.profit)];
      };
    } else if (chartMode === 'share') {
      title.textContent = 'Markedsandel i hjemmemarkedet';
      note.textContent = 'Målt hver uke. Konkurrentene, prisen din og merkevaren avgjør hvor stor andel du får.';
      var sh = state.shareHistory;
      geom = lineChart(el.chart, sh, { fmtY: function (v) { return Math.round(v) + ' %'; }, minZero: true, minMax: 10,
        label: 'Siste ' + sh.length + ' uker', empty: 'Markedsandelen måles første gang etter én uke.' });
      var lastWeekDay = Math.floor((state.day - 1) / 7) * 7;
      summary.textContent = sh.length > 1
        ? 'Markedsandelen er ' + round1(sh[sh.length - 1]) + ' % nå, mot ' + round1(sh[0]) + ' % for ' + (sh.length - 1) + ' uker siden.'
        : '';
      if (geom) geom.tip = function (i) {
        return [Engine.dateText(lastWeekDay - (sh.length - 1 - i) * 7, true), round1(sh[i]) + ' % av markedet'];
      };
    } else {
      title.textContent = 'Kassa siste dager';
      note.textContent = 'Prikkene er store hendelser: grønn er bra, rød er dårlig. Hold musa over grafen for detaljer.';
      var hist = state.history;
      var firstDay = state.day - hist.length; // history[i] = kassa ved slutten av dag firstDay + i
      var events = chartEvents(state, firstDay, hist.length);
      geom = lineChart(el.chart, hist, { fmtY: short, minZero: true, minMax: 1000, slots: Config.historyLength,
        label: 'Siste ' + hist.length + ' dager', dots: Object.keys(events).map(function (k) { return events[k]; }) });
      if (hist.length > 1) {
        var lowI = 0;
        hist.forEach(function (v, i) { if (v < hist[lowI]) lowI = i; });
        var change = hist[hist.length - 1] - hist[0];
        summary.textContent = 'Kassa har ' + (change >= 0 ? 'økt' : 'sunket') + ' fra ' + fmt(hist[0]) + ' til ' + fmt(hist[hist.length - 1]) +
          ' de siste ' + (hist.length - 1) + ' dagene. Lavest: ' + fmt(hist[lowI]) + (firstDay + lowI >= 1 ? ' (' + Engine.dateText(firstDay + lowI, true) + ')' : '') + '.';
      } else {
        summary.textContent = '';
      }
      if (geom) geom.tip = function (i) {
        var day = firstDay + i;
        var lines = [day >= 1 ? Engine.dateText(day, true) : 'Start', 'Kassa ' + fmt(hist[i])];
        if (events[i]) events[i].texts.slice(0, 2).forEach(function (t) { lines.push(t); });
        return lines;
      };
    }
    chartGeom = geom || null;
    // Holder du musa over grafen mens tiden går, oppdateres verdien i stedet for å forsvinne.
    if (chartMouse) chartHover(chartMouse); else chartLeave();
  }

  function setSaveStatus(text) { el['save-status'].textContent = text; }

  return {
    init: init, render: render, showStart: showStart, setSaveStatus: setSaveStatus, showMonthReport: showMonthReport,
    // Hjelpefunksjoner som andre visningsfiler (ui-group.js) bruker.
    helpers: { h: h, fmt: fmt, setList: setList, round1: round1, bar: bar, stars: stars,
      short: short, trend: trend, lineChart: lineChart, showTab: function (t) { showTab(t); } }
  };
})();
