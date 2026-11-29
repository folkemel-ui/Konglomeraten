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

    document.querySelectorAll('[data-speed]').forEach(function (btn) {
      btn.addEventListener('click', function () { handlers.setSpeed(Number(btn.dataset.speed)); });
    });
    document.querySelectorAll('[data-step]').forEach(function (btn) {
      btn.addEventListener('click', function () { handlers.step(btn.dataset.step, Number(btn.dataset.delta)); });
    });
    el.price.addEventListener('change', function () { handlers.setPrice(Number(el.price.value)); });
    el.production.addEventListener('change', function () { handlers.setProduction(Number(el.production.value)); });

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

    $('new-game').addEventListener('click', function () {
      if (confirm('Starte et nytt spill? Det lagrede spillet blir slettet.')) handlers.newGame();
    });
    $('restart').addEventListener('click', handlers.newGame);

    buildStartScreen();
    if (window.UIGroup) UIGroup.init(handlers);
    if (window.UIPersonal) UIPersonal.init(handlers);

    document.addEventListener('keydown', function (e) {
      var typing = e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA';
      if (e.code === 'Space' && !typing) {
        e.preventDefault();
        handlers.togglePause();
      }
      // Tast 1–7 bytter mellom fanene som er låst opp.
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && /^[1-9]$/.test(e.key)) {
        var btn = visibleTabButtons()[Number(e.key) - 1];
        if (btn) showTab(btn.dataset.tabButton);
      }
    });

    initTabs();

    window.addEventListener('resize', function () { if (lastState) drawChart(lastState); });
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
  }

  // ---------- Tegning ----------

  // ---------- Faner ----------

  var TAB_KEY = 'konglomerat-tab';
  var activeTab = 'drift';
  var lastSpeed = 0;
  var seenLogTop = null; // siste loggmelding du har sett i loggfanen
  var showAllAlerts = false;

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
  var TAB_LABELS = { marked: 'Marked og forsyning', ansatte: 'Ansatte', konsern: 'Konsern og børs', privat: 'Privatliv' };
  var TAB_UNLOCK = {
    marked: function (s) { return s.day >= 7 || s.competitors.length > 1; },
    ansatte: function (s) { return s.day >= 20 || s.money >= 15000 || s.employees.length > 0; },
    konsern: function (s) { return s.money >= 40000 || s.subsidiaries.length > 0; },
    privat: function (s) { return s.day >= 60 || s.personalWealth > 0 || !!s.person.partner; }
  };

  function isUnlocked(state, tab) {
    return !state.ui || !!state.ui.unlocked[tab];
  }

  function checkUnlocks(state) {
    var changed = false;
    Object.keys(TAB_UNLOCK).forEach(function (tab) {
      if (!state.ui.unlocked[tab] && TAB_UNLOCK[tab](state)) {
        state.ui.unlocked[tab] = state.day;
        state.ui.newTabs[tab] = true;
        Engine.log(state, 'good', 'Ny fane: «' + TAB_LABELS[tab] + '» er låst opp.');
        changed = true;
      }
    });
    if (changed) applyTab();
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

    el.day.textContent = 'Dag ' + state.day;
    el.weekday.textContent = Engine.weekday(state.day) + (Engine.isWeekend(state.day) ? ' (helg)' : '');
    el.money.textContent = fmt(state.money);
    el.money.classList.toggle('negative', state.money < 0);
    document.querySelectorAll('[data-speed]').forEach(function (btn) {
      btn.classList.toggle('active', Number(btn.dataset.speed) === speed);
    });

    applyTab();
    renderAlerts(state);
    // Bare fanen som vises tegnes – de andre tegnes når du bytter til dem.
    switch (activeTab) {
      case 'drift':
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
    var hidden = showAllAlerts ? 0 : Math.max(0, shown.length - 3);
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

    var cap = Engine.capacity(state);
    var uc = Engine.unitCost(state);
    el['price-hint'].textContent = 'Kostnad ' + fmt(uc) + ' · fortjeneste ' + fmt(biz.price - uc) + ' per salg';
    el['production-hint'].textContent = 'Kapasitet ' + cap + ' ' + b.unit + ' per dag' +
      (biz.production > cap ? ' – flere timer i produksjon trengs' : '');
    el['production-hint'].className = 'hint' + (biz.production > cap ? ' warn' : '');

    var rows = [
      ['Forventede kunder i dag', '≈ ' + round1(Engine.expectedDemand(state))],
      ['På lager', biz.stock + ' ' + b.unit]
    ];
    if (b.supplierCreditDays > 0) {
      var sd = Engine.supplierDebt(state);
      rows.push(['Leverandørkreditt brukt', fmt(sd) + ' av ' + fmt(b.supplierCreditLimit), sd > b.supplierCreditLimit * 0.8 ? 'warn' : '']);
    }
    var monthResult = state.month.revenue - state.month.cost;
    rows.push(['Resultat denne måneden', fmt(monthResult), monthResult >= 0 ? 'good' : 'bad']);
    rows.push(['Solgt totalt', state.totals.sold.toLocaleString('nb-NO') + ' ' + b.unit]);
    setList(el.facts, rows);
  }

  function renderToday(state, b) {
    var t = state.today;
    if (!t) {
      el.today.innerHTML = '';
      el.today.appendChild(h('dt', { text: 'Trykk 1x for å åpne dørene.' }));
      el.today.appendChild(h('dd'));
      return;
    }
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
    el.log.innerHTML = '';
    state.log.forEach(function (entry) {
      el.log.appendChild(h('li', null, [
        h('span', { class: 'day', text: 'Dag ' + entry.day }),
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

  function drawChart(state) {
    var c = el.chart;
    var dpr = window.devicePixelRatio || 1;
    var w = c.clientWidth, hgt = 180;
    if (!w) return;
    c.width = w * dpr;
    c.height = hgt * dpr;
    var ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, hgt);

    var data = state.history;
    var css = getComputedStyle(document.documentElement);
    var colMuted = css.getPropertyValue('--muted').trim();
    var colBorder = css.getPropertyValue('--border').trim();
    var colAccent = css.getPropertyValue('--accent').trim();
    var colBad = css.getPropertyValue('--bad').trim();

    var padL = 70, padR = 8, padT = 12, padB = 20;
    var min = Math.min(0, Math.min.apply(null, data));
    var max = Math.max(1000, Math.max.apply(null, data));
    var range = max - min || 1;
    var plotW = w - padL - padR, plotH = hgt - padT - padB;
    function x(i) { return padL + (data.length <= 1 ? 0 : i / (Config.historyLength - 1) * plotW); }
    function y(v) { return padT + (1 - (v - min) / range) * plotH; }

    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = colMuted;
    ctx.strokeStyle = colBorder;
    ctx.lineWidth = 1;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (var g = 0; g <= 3; g++) {
      var v = min + range * g / 3;
      var gy = Math.round(y(v)) + 0.5;
      ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(w - padR, gy); ctx.stroke();
      ctx.fillText(fmt(v), padL - 6, gy);
    }
    if (min < 0) {
      ctx.strokeStyle = colBad;
      var zy = Math.round(y(0)) + 0.5;
      ctx.beginPath(); ctx.moveTo(padL, zy); ctx.lineTo(w - padR, zy); ctx.stroke();
    }

    ctx.strokeStyle = colAccent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    data.forEach(function (v, i) { if (i === 0) ctx.moveTo(x(i), y(v)); else ctx.lineTo(x(i), y(v)); });
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = colMuted;
    ctx.fillText('Siste ' + data.length + ' dager', padL, hgt);
  }

  function setSaveStatus(text) { el['save-status'].textContent = text; }

  return {
    init: init, render: render, showStart: showStart, setSaveStatus: setSaveStatus,
    // Hjelpefunksjoner som andre visningsfiler (ui-group.js) bruker.
    helpers: { h: h, fmt: fmt, setList: setList, round1: round1, bar: bar, stars: stars }
  };
})();
