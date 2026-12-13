// Visning – kjernen: faner, toppfelt, varsler, valg, månedsrapport, innføring og sluttskjerm.
// Hver fane har sin egen fil (ui-drift.js, ui-market.js, ui-staff.js, ui-group.js, ui-finance.js,
// ui-personal.js, ui-log.js) med init(handlers) og render(state). Felles byggeklosser ligger i ui-kit.js.
// UI endrer aldri tilstanden direkte – det går via handlers i main.js (unntak: state.ui, visningsvalg).
var UI = (function () {
  var K = UIKit, $ = K.$, h = K.h, fmt = K.fmt, short = K.short, trend = K.trend, round1 = K.round1;
  var setList = K.setList, pct = K.pct;
  var el = {};
  var handlers = {};
  var lastState = null;
  var selectedIndustry = null;

  // Fanene og filene som tegner dem. Bare fanen som vises, tegnes.
  function panels() {
    return {
      oversikt: window.UIOverview, drift: window.UIDrift, marked: window.UIMarket, ansatte: window.UIStaff, konsern: window.UIGroup,
      finans: window.UIFinance, privat: window.UIPersonal, logg: window.UILog
    };
  }

  // ---------- Oppsett ----------

  function init(hd) {
    handlers = hd;
    ['day', 'weekday', 'money', 'alerts', 'save-status', 'game-over', 'game-over-text', 'start', 'industries',
     'company-name', 'decision', 'decision-title', 'decision-text', 'decision-choices'
    ].forEach(function (id) { el[id] = $(id); });

    // Fase 34: varselet står i statuslinjen i fanen, bjella i toppfeltet. Samme knapper begge steder.
    var alertClick = function (e) {
      if (e.target.closest('[data-alert-more]') && lastState) { alertPanelOpen = !alertPanelOpen; renderAlerts(lastState); return; }
      var go = e.target.closest('[data-alert-go]');
      if (go) { alertPanelOpen = false; goTo(go.dataset.alertGo, go.dataset.alertFocus); if (lastState) renderAlerts(lastState); }
      var later = e.target.closest('[data-alert-snooze]');   // fase 39: utsett til neste måned
      if (later && lastState) {
        Advisor.snooze(lastState, later.dataset.alertSnooze);
        renderAlerts(lastState);
        renderTabHead(lastState, activeTab);
        toast('Varselet er utsatt til ' + Engine.dateText(Advisor.snoozeUntil(lastState)) + '. Det står fortsatt i bjella.', 'info');
        return;
      }
      // Fase 55: «Betal alle» rett i varselet.
      if (e.target.closest('[data-alert-pay]') && lastState) {
        var before = lastState.bills.filter(function (b) { return b.overdue; }).length;
        handlers.payOverdue();
        var after = lastState.bills.filter(function (b) { return b.overdue; }).length;
        toast(after === 0 ? 'De forfalte regningene er betalt.' : 'Betalte ' + (before - after) + ' av ' + before + '. Kassa rekker ikke til resten.', after === 0 ? 'good' : 'bad');
        return;
      }
      var close = e.target.closest('[data-alert-dismiss]');
      if (close && lastState) {
        var hit = Advisor.alerts(lastState).filter(function (a) { return a.id === close.dataset.alertDismiss; })[0];
        if (hit) Advisor.dismiss(lastState, hit);   // fase 55: med nivå, så det kommer tilbake bare når det blir verre
        renderAlerts(lastState);
        renderTabHead(lastState, activeTab);
      }
    };
    el.alerts.addEventListener('click', alertClick);
    $('layout').addEventListener('click', function (e) { if (e.target.closest('.status-strip')) alertClick(e); });
    el['decision-choices'].addEventListener('click', function (e) {
      var b = e.target.closest('[data-choice]');
      if (!b) return;
      var go = function () { handlers.decide(Number(b.dataset.decision), b.dataset.choice); };
      // Fase 53: valg som avslutter spillet, spør først – som andre farlige handlinger.
      if (b.dataset.ends) K.ask('Dette avslutter spillet: ' + b.querySelector('strong').textContent + '. ' + (b.dataset.hint || ''),
        { title: 'Avslutte spillet?', ok: 'Ja, avslutt', danger: true }, go);
      else go();
    });
    // Fase 52: valgdialogen holder på tastaturet – Tab går rundt mellom valgene, og ingen hurtigtaster
    // går videre (mellomrom skal trykke valget, ikke starte tiden).
    document.addEventListener('keydown', function (e) {
      if (el.decision.classList.contains('hidden') || K.asking() || !el.start.classList.contains('hidden')) return;
      e.stopPropagation();
      if (e.key === 'Tab') {
        var btns = Array.prototype.slice.call(el['decision-choices'].querySelectorAll('button'));
        if (!btns.length) return;
        e.preventDefault();
        var i = btns.indexOf(document.activeElement);
        btns[(i + (e.shiftKey ? -1 : 1) + btns.length) % btns.length].focus();
      }
    }, true);

    // Tid: én spill/pause-knapp og en hastighetsvelger.
    $('play').addEventListener('click', function () {
      if (pressCycled) { pressCycled = false; return; }   // langt trykk byttet hastighet
      togglePlay();
    });
    initPressSpeed();
    $('report-continue').addEventListener('click', closeMonthReport);
    $('catchup').addEventListener('click', function (e) { if (e.target.closest('[data-catchup-close]')) hideCatchUp(); });
    $('coach').addEventListener('click', coachClick);
    $('speed-select').addEventListener('change', function () {
      handlers.setSpeed(Number($('speed-select').value));
    });
    // Fase 41: tegn på nytt når en glider slippes, ellers blir den stående der du slapp mens tiden står.
    window.addEventListener('konglomerat-slide-end', function () { if (lastState) render(lastState, lastSpeed); });
    // Fase 40: på mobil viser toppfeltet bare dato, kasse, ▶ og bjelle. «▾» viser resten (visningsvalg, ikke i state).
    $('topbar-more').addEventListener('click', function () {
      var open = document.body.classList.toggle('topbar-open');
      this.setAttribute('aria-expanded', String(open));
      this.textContent = open ? '▴' : '▾';
      this.setAttribute('aria-label', open ? 'Skjul nøkkeltall og innstillinger' : 'Vis nøkkeltall og innstillinger');
    });
    $('kpis').addEventListener('click', function (e) {
      var b = e.target.closest('[data-kpi-tab]');
      if (b) showTab(b.dataset.kpiTab);
    });
    // Fase 53: «Start på nytt» spør først, og du kan se tilbake på spillet uten å spille videre.
    $('restart').addEventListener('click', function () {
      K.ask('Starte et nytt spill? Dette spillet slettes fra lagringsplassen (det står fortsatt på dynastitavlen). Last det ned først hvis du vil ta vare på det.',
        { title: 'Start på nytt', ok: 'Start på nytt', danger: true }, function () { reviewing = false; handlers.newGame(); });
    });
    $('review-game').addEventListener('click', function () {
      reviewing = true;
      if (lastState) renderGameOver(lastState);
    });
    $('game-over-bar-show').addEventListener('click', function () {
      reviewing = false;
      if (lastState) renderGameOver(lastState);
      $('review-game').focus({ preventScroll: true });
    });
    $('download-end').addEventListener('click', function () { if (window.UISettings) UISettings.exportSave(); });

    buildStartScreen();
    addSectionIcons();
    var p = panels();
    Object.keys(p).forEach(function (k) { if (p[k]) p[k].init(handlers); });
    if (window.UISettings) UISettings.init(handlers);
    if (window.UISearch) UISearch.init(handlers);   // fase 92: Ctrl+K
    if (window.UIPins) UIPins.init(handlers);   // fase 96: festede tall
    K.initAsk();   // fase 25: bekreftelse i spillets stil
    $('celebrate-close').addEventListener('click', closeCelebration);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('celebrate').classList.contains('hidden')) { e.stopPropagation(); closeCelebration(); }
    }, true);
    if (window.UIDev) UIDev.init(handlers);
    if (window.UIYear) UIYear.init(handlers);

    document.addEventListener('keydown', function (e) {
      if (reportOpen && e.key === 'Escape') { closeMonthReport(); return; }
      if (e.key === 'Escape' && $('catchup') && !$('catchup').hidden) { hideCatchUp(); return; }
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
      if (!typing && e.key === '?') { e.preventDefault(); toggleShortcuts(); return; }
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'i' || e.key === 'I') && $('settings').classList.contains('hidden')) {
        e.preventDefault();
        $('open-settings').click();
        return;
      }
      if (!typing && !e.ctrlKey && !e.metaKey && (e.key === 'v' || e.key === 'V') && $('alert-bell')) {
        e.preventDefault();
        $('alert-bell').click();
        return;
      }
      // Tast 1–8 bytter mellom fanene som er låst opp.
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && /^[1-9]$/.test(e.key)) {
        var btn = visibleTabButtons()[Number(e.key) - 1];
        if (btn) showTab(btn.dataset.tabButton);
      }
    });

    initTabs();
    initTabHeads();
    initSubnav();
    initMergeDividers();   // fase 36
    $('open-shortcuts').addEventListener('click', toggleShortcuts);
    K.initInfo();
    K.foldHints($('layout'));   // fase 34
    K.initPanes();
    document.addEventListener('click', function (e) {
      // composedPath: klikket kan ha tegnet varslene på nytt, så målet er ikke lenger i siden
      if (alertPanelOpen && e.composedPath().indexOf(el.alerts) < 0 && lastState) { alertPanelOpen = false; renderAlerts(lastState); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && alertPanelOpen && lastState) { alertPanelOpen = false; renderAlerts(lastState); $('alert-bell') && $('alert-bell').focus(); }
    });
    $('share-end').addEventListener('click', function () { if (lastState) UIShare.open(lastState); });

    // Ny bredde kan endre både grafer og hvor mange varsler som får plass.
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { fitTabs(); if (lastState) render(lastState, lastSpeed); }, 150);
    });
  }

  // Hver seksjon får sitt ikon (fase 82: data-icon på kortet, ellers fanens ikon).
  function iconOf(sec) { return '#i-' + (sec.dataset.icon || sec.dataset.tab); }
  function svgIcon(href, cls) {
    var ns = 'http://www.w3.org/2000/svg';
    var icon = document.createElementNS(ns, 'svg');
    icon.setAttribute('class', cls);
    icon.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS(ns, 'use');
    use.setAttribute('href', href);
    icon.appendChild(use);
    return icon;
  }
  function addSectionIcons() {
    document.querySelectorAll('#layout section.card[data-tab]').forEach(function (sec) {
      var h2 = sec.querySelector('h2');
      if (!h2 || h2.id) return; // overskrifter med id får teksten byttet ut underveis
      h2.insertBefore(svgIcon(iconOf(sec), 'icon section-icon'), h2.firstChild);
    });
  }

  // ---------- Startskjerm ----------

  function buildStartScreen() {
    el.industries.innerHTML = '';
    Object.keys(Config.industries).forEach(function (id) {
      var ind = Config.industries[id];
      // Kompakte kort; beskrivelsen og fordeler/ulemper vises under for bransjen som er valgt.
      // Fase 51: hvor krevende bransjen er, og hvilken som passer første gang
      var card = h('button', { class: 'industry', 'data-industry': id, type: 'button', 'aria-pressed': 'false' }, [
        h('div', { class: 'industry-icon', 'aria-hidden': 'true', text: ind.icon || '' }),
        h('h3', { text: ind.label }),
        h('p', { text: ind.tagline || '' }),
        ind.recommended ? h('span', { class: 'industry-level recommended', text: 'Anbefalt første gang' })
          : ind.difficulty ? h('span', { class: 'industry-level level-' + ind.difficulty, text: Engine.capitalize(ind.difficulty) }) : null
      ]);
      card.addEventListener('click', function () { selectIndustry(id); });
      el.industries.appendChild(card);
    });
    $('start-game').addEventListener('click', function () {
      if (window.UISettings && UISettings.setSoundAll) UISettings.setSoundAll($('start-sound').checked);   // fase 143 (klikket lar musikken starte)
      handlers.startGame(selectedIndustry, el['company-name'].value, $('player-name').value, startSystems);
    });
    // Fase 54: tilbake til spillet du hadde, når du startet et nytt på en annen plass (også med Esc).
    $('start-back').addEventListener('click', function () { handlers.backFromStart(); });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || el.start.classList.contains('hidden') || $('start-back').hidden || K.asking()) return;
      e.preventDefault();
      e.stopPropagation();
      handlers.backFromStart();
    }, true);
    selectIndustry(Object.keys(Config.industries)[0]);
    // Fase 90: velg systemene ved start (alle er på til du skrur noen av).
    renderStartSystems();
    $('start-systems-list').addEventListener('change', function (e) {
      var id = e.target.dataset && e.target.dataset.system;
      if (!id) return;
      if (e.target.checked) delete startSystems[id]; else startSystems[id] = false;
      renderStartSystems();
    });
  }

  var startSystems = {};
  function renderStartSystems() {
    K.systemRows($('start-systems-list'), function (id) { return startSystems[id] !== false; }, null, 'start-sys');
    var off = Focus.list().filter(function (x) { return startSystems[x.id] === false; });
    $('start-systems-sum').textContent = off.length ? 'Systemer: ' + off.length + ' av ' + Focus.list().length + ' er av' : 'Systemer: alle er på';
  }

  function selectIndustry(id) {
    var prevDefault = selectedIndustry ? Config.industries[selectedIndustry].defaultName : '';
    selectedIndustry = id;
    el.industries.querySelectorAll('.industry').forEach(function (c) {
      c.classList.toggle('selected', c.dataset.industry === id);
      c.setAttribute('aria-pressed', c.dataset.industry === id ? 'true' : 'false');
    });
    var ind = Config.industries[id], box = $('industry-detail');
    box.innerHTML = '';
    box.appendChild(h('p', { text: ind.description }));
    box.appendChild(h('ul', null, ind.pros.map(function (p) { return h('li', { class: 'good', text: p }); })
      .concat(ind.cons.map(function (c) { return h('li', { class: 'bad', text: c }); }))));
    var input = el['company-name'];
    if (!input.value || input.value === prevDefault) input.value = Config.industries[id].defaultName;
  }

  // opts (fase 54): { back: navnet på spillet du kan gå tilbake til, slot: plassen det nye spillet startes på }.
  function showStart(show, opts) {
    opts = opts || {};
    var back = $('start-back');
    back.hidden = !(show && opts.back);
    if (show && opts.back) back.textContent = '← Tilbake til ' + opts.back;
    $('start-slot-note').hidden = !(show && opts.slot);
    if (show && window.UISettings && UISettings.soundOn) $('start-sound').checked = UISettings.soundOn();   // fase 143
    if (show && opts.slot) $('start-slot-note').textContent = 'Det nye spillet lagres på plass ' + opts.slot + '.';
    el.start.classList.toggle('hidden', !show);
    document.body.classList.toggle('on-start', !!show);   // fase 51: menyen nederst skjules bak startskjermen
    if (show) renderHall($('start-hall'), null);
    window.scrollTo(0, 0);
  }

  // Dynastitavlen: dine beste avsluttede spill (lagres i nettleseren, på tvers av lagringsplassene).
  function renderHall(box, highlightRank) {
    if (!box) return;
    var list = Save.hall();
    box.innerHTML = '';
    if (!list.length) return;
    box.appendChild(h('h3', { class: 'section-title', text: 'Dine beste dynastier' }));
    var ol = h('ol', { class: 'hall-list' });
    list.slice(0, 10).forEach(function (r, i) {
      ol.appendChild(h('li', { class: highlightRank === i + 1 ? 'current' : '' }, [
        h('span', { class: 'hall-rank', text: (i + 1) + '.' }),
        h('span', { class: 'hall-name' }, [
          h('strong', { text: r.family }),
          h('span', { class: 'muted small', text: ' ' + r.business + ' · ' + r.industry + ' · ' + r.years + ' år · ' +
            r.generations + ' gen. · ' + r.ending + (r.dev ? ' · utviklerverktøy' : '') })
        ]),
        h('span', { class: 'hall-score', text: Engine.num(r.score) })
      ]));
    });
    box.appendChild(ol);
  }

  function renderScore(box, state) {
    var sc = Score.calc(state);
    box.innerHTML = '';
    box.appendChild(h('div', { class: 'score-total' }, [
      h('span', { class: 'kpi-label', text: 'Poengsum' }),
      h('span', { class: 'kpi-big', text: Engine.num(sc.total) })
    ]));
    var dl = h('dl', { class: 'facts score-parts' });
    sc.parts.forEach(function (p) {
      dl.appendChild(h('dt', { text: p.label + ' (' + p.detail + ')' }));
      dl.appendChild(h('dd', { class: p.points < 0 ? 'bad' : '', text: (p.points >= 0 ? '+' : '−') + Engine.num(Math.abs(p.points)) }));
    });
    box.appendChild(dl);
    return sc;
  }

  // ---------- Faner ----------

  var TAB_KEY = 'konglomerat-tab';
  var activeTab = 'drift';
  var lastSpeed = 0;
  var seenLogTop = null; // siste loggmelding du har sett i loggfanen

  function initTabs() {
    try { activeTab = localStorage.getItem(TAB_KEY) || 'drift'; } catch (e) { /* ignorer */ }
    var tabs = document.querySelectorAll('[data-tab-button]');
    if (!document.querySelector('[data-tab-button="' + activeTab + '"]')) activeTab = 'drift';
    tabs.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tab = btn.dataset.tabButton, target = tab !== activeTab ? badgeTargets[tab] : null;
        if (target) goTo(tab, target); else showTab(tab);
      });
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

  // Fase 36: når en daglig leder styrer hjemmebedriften (og Konsern er åpnet), står Drift, Marked og Ansatte
  // samlet under «Hjemmebedriften». Fanene finnes fortsatt; knappene for Marked og Ansatte skjules.
  var MERGED_TABS = { marked: '🛒 Marked og forsyning', ansatte: '👥 Ansatte' };
  function merged(state) { return !!(state && state.business && state.business.manager && isUnlocked(state, 'konsern')); }
  function homeTab(name) { return merged(lastState) && MERGED_TABS[name] ? 'drift' : name; }
  // Overskrifter mellom delene i den samlede fanen (vises bare da).
  function initMergeDividers() {
    var layout = $('layout');
    Object.keys(MERGED_TABS).forEach(function (tab) {
      var first = layout.querySelector('.card[data-tab="' + tab + '"]');
      if (!first) return;
      layout.insertBefore(h('h2', { class: 'merge-divider wide', 'data-tab': tab, 'data-merge-only': '', text: MERGED_TABS[tab] }), first);
    });
  }

  function showTab(name) {
    name = homeTab(name);
    if (lastState && !isUnlocked(lastState, name)) return;
    if (name !== activeTab) {
      // Fase 34: innføringen vises til du går ut av fanen første gang.
      if (shownIntro && lastState && shownIntro.tab === activeTab) Advisor.dismissIntro(lastState, shownIntro.id);
      shownIntro = null;
      if (window.UIGroup && UIGroup.releaseOrder) UIGroup.releaseOrder();   // fase 45: konserntabellen sorteres på nytt
      var layout = $('layout');
      layout.classList.remove('tab-enter');
      void layout.offsetWidth;   // start animasjonen på nytt
      layout.classList.add('tab-enter');
    }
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
    var mg = merged(state);
    if (mg && MERGED_TABS[activeTab]) activeTab = 'drift';
    document.body.toggleAttribute('data-merged', mg);
    document.querySelectorAll('[data-tab-button]').forEach(function (btn) {
      var tab = btn.dataset.tabButton, on = tab === activeTab;
      btn.hidden = !!state && (!isUnlocked(state, tab) || (mg && !!MERGED_TABS[tab]));
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
      if (tab === 'drift') {
        var long = btn.querySelector('.label-long'), short = btn.querySelector('.label-short');
        if (long.dataset.orig === undefined) { long.dataset.orig = long.textContent; short.dataset.orig = short.textContent; }
        long.textContent = mg ? 'Hjemmebedriften' : long.dataset.orig;
        short.textContent = mg ? 'Bedriften' : short.dataset.orig;
      }
    });
    var both = mg && activeTab === 'drift';
    document.body.toggleAttribute('data-merged-view', both);   // den samlede fanen vises nå
    document.body.dataset.activeTab = activeTab;   // fase 45: brukes av murverket i «Børs og vekst»
    document.querySelectorAll('#layout > [data-tab]').forEach(function (sec) {
      var tab = sec.dataset.tab;
      if (sec.hasAttribute('data-merge-only')) { sec.hidden = !both; return; }
      // I den samlede fanen vises kortene fra Marked og Ansatte, men ikke statuslinjen, innføringen eller undermenyen deres.
      var extra = both && MERGED_TABS[tab] && sec.classList.contains('card');
      sec.hidden = tab !== activeTab && !extra;
    });
    var fitKey = activeTab + ':' + visibleTabButtons().length + ':' + mg;
    if (fitKey !== lastFitKey) { lastFitKey = fitKey; fitTabs(); }
  }
  var lastFitKey = '';

  function visibleTabButtons() {
    return Array.prototype.filter.call(document.querySelectorAll('[data-tab-button]'), function (b) { return !b.hidden; });
  }

  // Reglene for når fanene låses opp, ligger i Advisor (TAB_MILESTONES).
  function isUnlocked(state, tab) {
    return !state.ui || !!state.ui.unlocked[tab];
  }

  function checkUnlocks(state) {
    var fresh = Advisor.unlockTabs(state);
    if (!fresh.length) return;
    applyTab();
    if (state.gameOver) return;
    fresh.forEach(function (tab) {
      var m = Advisor.TAB_MILESTONES.find(function (x) { return x.tab === tab; });
      toast('✨ Ny fane: ' + (m ? m.label : tab), 'good');
    });
  }

  // ---------- Små varsler (toasts) og animerte tall ----------

  // Fase 50: opts = { group, item, many(liste) } – varsler i samme gruppe mens det første står, blir ett («3 nye prestasjoner»).
  var toastGroups = {};
  function toast(text, type, opts) {
    var box = $('toasts');
    if (!box) return;
    opts = opts || {};
    var g = opts.group && toastGroups[opts.group];
    if (g && g.el.isConnected && !g.el.classList.contains('leaving')) {
      g.items.push(opts.item || text);
      g.el.textContent = opts.many ? opts.many(g.items) : g.items.length + ' varsler';
      g.arm();
      return;
    }
    var lead = UIKit.withLead(text);   // fase 83: emojien først blir et ikon fra settet
    var t = lead ? h('div', { class: 'toast has-lead ' + (type || ''), role: 'status' }, [lead[0], h('span', { text: lead[1] })])
      : h('div', { class: 'toast ' + (type || ''), role: 'status', text: text });
    var rec = { el: t, items: [opts.item || text], timers: [] };
    rec.arm = function () {
      rec.timers.forEach(clearTimeout);
      rec.timers = [setTimeout(function () { t.classList.add('leaving'); }, 3200), setTimeout(function () { t.remove(); }, 3700)];
    };
    if (opts.group) toastGroups[opts.group] = rec;
    box.appendChild(t);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    rec.arm();
  }

  // Fase 25: lite varsel med «Angre». onUndo returnerer false hvis det er for sent.
  // Fase 44: flere like handlinger på rad blir ett varsel («3 ansatt · Angre»). Angre legger da tilbake alle sammen
  // (tilstanden fra før den første). opts = { group, many(n) }.
  var lastUndo = null;
  function undoToast(text, onUndo, opts) {
    var box = $('toasts');
    if (!box) return;
    opts = opts || {};
    if (lastUndo && opts.group && lastUndo.group === opts.group && !lastUndo.done && lastUndo.el.isConnected) {
      var u = lastUndo;
      u.count += 1;
      var many = opts.many ? opts.many(u.count) : u.count + '× ' + text;
      u.el.firstChild.textContent = many;
      u.btn.setAttribute('aria-label', 'Angre: ' + many);
      u.arm();
      return;
    }
    var btn = h('button', { class: 'small', text: 'Angre', 'aria-label': 'Angre: ' + text });
    var t = h('div', { class: 'toast undo-toast', role: 'status' }, [h('span', { text: text }), btn]);
    var rec = { group: opts.group, el: t, btn: btn, count: 1, done: false, timers: [] };
    rec.arm = function () {   // varselet står i 6 sekunder etter siste handling
      rec.timers.forEach(clearTimeout);
      t.classList.remove('leaving');
      rec.timers = [setTimeout(function () { rec.done = true; t.classList.add('leaving'); }, 6000), setTimeout(function () { t.remove(); }, 6500)];
    };
    btn.addEventListener('click', function () {
      if (rec.done) return;
      rec.done = true;
      rec.timers.forEach(clearTimeout);
      var ok = onUndo();
      t.firstChild.textContent = ok === false ? 'For sent å angre, dagen er over' : 'Angret';
      btn.remove();
      setTimeout(function () { t.classList.add('leaving'); }, 1200);
      setTimeout(function () { t.remove(); }, 1700);
    });
    box.appendChild(t);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    rec.arm();
    lastUndo = rec;
  }

  // «Mens du spolte»: oppsummering når farten settes ned etter rask spoling (Advisor.catchUp).
  function showCatchUp(r) {
    var box = $('catchup');
    if (!box || !r) return;
    box.innerHTML = '';
    box.appendChild(h('div', { class: 'catchup-head' }, [
      h('div', null, [
        h('div', { class: 'report-kicker', text: 'Mens du spolte' }),
        h('h2', { id: 'catchup-title', text: r.title })
      ]),
      h('button', { class: 'alert-close', 'data-catchup-close': '1', 'aria-label': 'Lukk oppsummeringen', title: 'Lukk', text: '×' })
    ]));
    var cards = h('div', { class: 'kpi-cards' });
    r.cards.forEach(function (k) {
      var up = k.delta >= 0;
      var note = k.delta ? (up ? '▲ +' : '▼ −') + (k.money ? short(Math.abs(k.delta)) : Math.abs(Math.round(k.delta))) : '';
      cards.appendChild(h('div', { class: 'kpi-card' }, [
        h('span', { class: 'kpi-label', text: k.label }),
        h('span', { class: 'kpi-big', text: k.money ? short(k.raw) : k.value }),
        note ? h('span', { class: 'kpi-trend ' + (up ? 'good' : 'bad'), text: note }) : null
      ]));
    });
    box.appendChild(cards);
    var c = r.counts;
    box.appendChild(h('p', { class: 'muted small', text: c.good + ' gode, ' + c.bad + ' dårlige og ' + c.warn + ' advarsler i loggen. De viktigste:' }));
    var list = h('ul', { class: 'report-events' });
    if (!r.events.length) list.appendChild(h('li', { class: 'muted', text: 'Ingenting spesielt skjedde.' }));
    r.events.forEach(function (ev) {
      list.appendChild(h('li', { class: ev.type }, [
        h('span', { class: 'ev-sign', 'aria-hidden': 'true', text: ev.type === 'good' ? '▲' : ev.type === 'warn' ? '!' : '▼' }),
        h('span', { text: ev.text })
      ]));
    });
    box.appendChild(list);
    if (r.advice) box.appendChild(h('div', { class: 'advice' }, [h('strong', { text: 'Nå bør du' }), h('p', { text: r.advice })]));
    box.hidden = false;
  }
  function hideCatchUp() { var box = $('catchup'); if (box) box.hidden = true; }

  // Nye prestasjoner siden sist (ikke ved oppstart eller når et annet spill lastes).
  var knownAchievements = null, knownGame = null;
  // Fase 48: husker hvilke prestasjoner som er vist (ikke bare antallet), så to samme dag ikke gir samme varsel to ganger.
  function checkAchievementToasts(state) {
    var ids = Object.keys(state.achievements);
    if (knownAchievements === null || knownGame !== state) {
      knownAchievements = {}; knownGame = state;
      ids.forEach(function (id) { knownAchievements[id] = true; });
      return;
    }
    var fresh = ids.filter(function (id) { return !knownAchievements[id]; });
    fresh.forEach(function (id) { knownAchievements[id] = true; });
    if (!fresh.length || state.gameOver) return;
    // Fase 50: flere prestasjoner på rad blir ett varsel, så de ikke dekker menyen
    fresh.forEach(function (id) {
      var a = Achievements.LIST.find(function (x) { return x.id === id; });
      if (a) toast('🏆 Prestasjon: ' + a.title, 'good', { group: 'achievement', item: a.title, many: function (list) {
        return '🏆 ' + list.length + ' nye prestasjoner: ' + list.join(', ');
      } });
    });
  }

  // ---------- Fase 25: feiring ved store øyeblikk ----------
  // Nye store øyeblikk i tidslinjen (børsnotering, måneferd, generasjonsskifte, førsteplass …) får en egen skjerm.
  // Starten, slutten og dødsfall feires ikke.
  var celebrateGame = null, celebrateSeen = null, celebrateResume = 0;
  var NO_PARTY = /^(🕯️|🌅|🌱)$/;
  function checkCelebration(state) {
    var list = state.timeline && state.timeline.list;
    if (!list) return;
    if (celebrateGame !== state) {
      celebrateGame = state;
      celebrateSeen = {};
      list.forEach(function (e) { celebrateSeen[e.day + '|' + e.text] = true; });
      return;
    }
    var fresh = null;
    list.forEach(function (e) {
      var k = e.day + '|' + e.text;
      if (celebrateSeen[k]) return;
      celebrateSeen[k] = true;
      if (e.big && !NO_PARTY.test(e.icon) && e.day >= state.day - 1) fresh = e;
    });
    if (!fresh || state.gameOver) return;
    // Fase 37: en oppskyting spilles først av i bildet; feiringen kommer når raketten er oppe.
    if (window.UISpace && UISpace.versionFor(fresh) && animationsOn() && activeTab === 'konsern') {
      setTimeout(function () { celebrate(fresh, state); }, 4300);
    } else celebrate(fresh, state);
  }
  function celebrate(e, state) {
    var box = $('celebrate');
    if (!box) return;
    var icon = $('celebrate-icon'), vid = window.UISpace && UISpace.versionFor(e);
    icon.textContent = vid ? '' : e.icon;
    icon.classList.toggle('has-pic', !!vid);
    if (vid) icon.appendChild(UISpace.rocketPicture(vid, { flame: 'go' }));   // fase 37: eget bilde for raketten
    $('celebrate-text').textContent = e.text;
    $('celebrate-date').textContent = Engine.dateText(e.day);
    box.classList.remove('hidden');
    if (lastSpeed > 0 && !celebrateResume) { celebrateResume = lastSpeed; handlers.setSpeed(0); }
    if (window.UISettings && UISettings.beep) UISettings.beep('celebrate');
    if ($('sr-live')) $('sr-live').textContent = 'Stort øyeblikk: ' + e.text;
    $('celebrate-close').focus({ preventScroll: true });
    confetti();
  }
  function closeCelebration() {
    var box = $('celebrate');
    if (!box || box.classList.contains('hidden')) return;
    box.classList.add('hidden');
    var c = $('confetti');
    if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height);
    if (celebrateResume) { var s = celebrateResume; celebrateResume = 0; handlers.setSpeed(s); }
  }
  // Konfetti på et lerret – hoppes over når animasjoner er slått av.
  function confetti() {
    var c = $('confetti');
    if (!c || !animationsOn()) return;
    var w = c.width = window.innerWidth, hgt = c.height = window.innerHeight, ctx = c.getContext('2d');
    var css = getComputedStyle(document.documentElement);
    var colors = ['--accent', '--good', '--warn', '--demand', '--area'].map(function (v) { return css.getPropertyValue(v).trim() || '#f5b342'; });
    var bits = [];
    for (var i = 0; i < 140; i++) {
      bits.push({ x: Math.random() * w, y: -20 - Math.random() * hgt * 0.5, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3,
        r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.2, s: 5 + Math.random() * 6, c: colors[i % colors.length] });
    }
    var start = performance.now();
    function frame(now) {
      if ($('celebrate').classList.contains('hidden')) return;
      ctx.clearRect(0, 0, w, hgt);
      bits.forEach(function (b) {
        b.x += b.vx; b.y += b.vy; b.r += b.vr; b.vy += 0.03;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = b.c; ctx.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); ctx.restore();
      });
      if (now - start < 4000) requestAnimationFrame(frame); else ctx.clearRect(0, 0, w, hgt);
    }
    requestAnimationFrame(frame);
  }

  function animationsOn() { return !window.UISettings || UISettings.animations(); }

  // Tall som teller seg fram til ny verdi (pengene i toppfeltet).
  var counter = { shown: null, from: 0, to: 0, start: 0, raf: 0 };
  // Fase 49: under 720 px står kassa kort (892 k), så ▶ ikke dekker tallet.
  var narrowTop = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(max-width: 720px)') : null;
  function moneyText(v) { return narrowTop && narrowTop.matches ? short(v) : fmt(v); }
  if (narrowTop) {
    var onNarrow = function () { if (counter.shown !== null) el.money.textContent = moneyText(counter.shown); };
    if (narrowTop.addEventListener) narrowTop.addEventListener('change', onNarrow); else if (narrowTop.addListener) narrowTop.addListener(onNarrow);
  }
  function countMoney(value) {
    var c = counter;
    if (c.shown === null || !animationsOn() || Math.abs(value - c.shown) < 500) {
      if (c.raf) cancelAnimationFrame(c.raf);
      c.raf = 0; c.shown = value; c.to = value;
      el.money.textContent = moneyText(value);
      el.money.title = 'Kasse: ' + Engine.formatMoney(value);
      return;
    }
    if (value === c.to && c.raf) return;
    c.from = c.shown; c.to = value; c.start = performance.now();
    if (c.raf) return;
    var step = function (now) {
      var t = Math.min(1, (now - c.start) / 450);
      var eased = 1 - Math.pow(1 - t, 3);
      c.shown = t >= 1 ? c.to : c.from + (c.to - c.from) * eased;
      el.money.textContent = moneyText(c.shown);
      if (t >= 1) el.money.title = 'Kasse: ' + Engine.formatMoney(c.to);
      c.raf = t < 1 ? requestAnimationFrame(step) : 0;
    };
    c.raf = requestAnimationFrame(step);
  }

  // Små merker på fanene når noe trenger oppmerksomhet.
  // Fanen som har et tall i merket, åpnes der det første som venter ligger.
  var badgeTargets = {};
  var badgeKey = null;
  function renderBadges(state) {
    if (activeTab === 'logg' || seenLogTop === null) seenLogTop = state.log[0];
    var unseenLog = 0;
    for (var i = 0; i < state.log.length && state.log[i] !== seenLogTop; i++) unseenLog++;
    // Lagrede spill lager nye objekter, så sammenlign også innhold.
    if (unseenLog === state.log.length && seenLogTop) {
      unseenLog = state.log.findIndex(function (l) { return l.day === seenLogTop.day && l.text === seenLogTop.text; });
      if (unseenLog < 0) unseenLog = state.log.length;
    }
    var counts = Advisor.tabCounts(state);
    counts.logg = { n: unseenLog, cls: 'info' };
    if (merged(state)) {   // fase 36: den samlede fanen får merkene fra Marked og Ansatte
      var d = counts.drift || { n: 0, cls: '' };
      Object.keys(MERGED_TABS).forEach(function (t) {
        var c = counts[t];
        if (!c || !c.n) return;
        d = { n: d.n + c.n, cls: d.cls === 'bad' || c.cls === 'bad' ? 'bad' : d.cls || c.cls, focus: d.focus || c.focus };
      });
      counts.drift = d;
    }
    var bkey = JSON.stringify(counts) + activeTab + JSON.stringify(state.ui.newTabs);   // fase 31
    if (bkey === badgeKey) return;
    badgeKey = bkey;
    badgeTargets = {};
    document.querySelectorAll('[data-tab-button]').forEach(function (btn) {
      var k = btn.dataset.tabButton;
      var badge = btn.querySelector('.badge');
      if (!badge) return;
      var c = counts[k] || { n: 0, cls: '' };
      if (c.n > 0 && c.focus) badgeTargets[k] = c.focus;
      // Skjermlesere: antallet står i navnet på fanen
      var label = btn.querySelector('.label-long').textContent;
      var waiting = c.n > 0 && k !== activeTab;
      btn.setAttribute('aria-label', waiting ? label + ', ' + c.n + ' ting venter' : label);
      btn.title = waiting && c.focus ? c.n + ' ting venter. Klikk for å gå til det første' : '';
      if (state.ui.newTabs[k] && k !== activeTab) {
        badge.textContent = 'Ny!';
        badge.className = 'badge info';
        return;
      }
      // Fase 25: rødt tall bare når noe haster; ellers en dempet prikk (antallet står i aria-label).
      var show = c.n > 0 && k !== activeTab;
      var urgent = show && c.cls === 'bad';
      badge.textContent = urgent ? (c.n > 9 ? '9+' : String(c.n)) : '';
      badge.className = 'badge ' + (urgent ? 'bad' : show ? 'dot ' + (c.cls === 'warn' ? 'warn' : 'quiet') : '');
    });
  }

  // ---------- Tegning ----------

  // Mens tiden går, tegnes fanene høyst så ofte (ms). Toppfeltet tegnes hver gang.
  // Når du gjør noe selv, eller spillet står på pause, tegnes alt med en gang.
  var PANEL_INTERVAL = 200;
  var kpiInfoDone = false;
  var lastPanelRender = 0;

  function render(state, speed, opts) {
    lastState = state;
    if (speed !== undefined) lastSpeed = speed;
    if (!state) return;
    Advisor.beginRender(state);   // fase 31: råd og varsler regnes ut én gang per tegning
    try { renderAll(state, opts); } finally { Advisor.endRender(); }
  }

  // Fase 91: kort og knapper med data-system forsvinner når systemet er skrudd av (data-system-off, CSS).
  var systemsKey = null;
  function applySystems(state) {
    var off = Focus.list().filter(function (x) { return !Focus.on(state, x.id); }).map(function (x) { return x.id; });
    var key = off.join(',');
    if (key === systemsKey) return;
    systemsKey = key;
    document.querySelectorAll('[data-system]').forEach(function (n) {
      var gone = off.indexOf(n.dataset.system) >= 0;
      if (gone) n.setAttribute('data-system-off', ''); else n.removeAttribute('data-system-off');
    });
    document.body.dataset.systemsOff = key;
    if (off.indexOf('football') >= 0 && document.body.dataset.privatSub === 'klubb' && typeof UIPersonal !== 'undefined') UIPersonal.showSub('liv');
  }

  function renderAll(state, opts) {
    checkUnlocks(state);
    applySystems(state);
    renderTopbar(state, lastSpeed);
    checkAchievementToasts(state);
    checkCelebration(state);
    var now = Date.now();
    var lazy = opts && opts.lazy && !state.gameOver && !state.decisions.length;
    if (!lazy || now - lastPanelRender >= PANEL_INTERVAL) {
      lastPanelRender = now;
      renderBadges(state);
      applyTab();
      renderAlerts(state);
      // Bare fanen som vises tegnes – de andre tegnes når du bytter til dem.
      var panel = panels()[activeTab];
      if (window.UIPins) UIPins.render(state);   // fase 96: nåla på kortene
      if (panel) panel.render(state);
      if (activeTab === 'drift' && merged(state)) {   // fase 36: den samlede fanen
        Object.keys(MERGED_TABS).forEach(function (t) {
          var p2 = panels()[t];
          if (p2) p2.render(state);
          document.querySelectorAll('#layout > .card[data-tab="' + t + '"]').forEach(function (sec) { K.addInfo(sec); });
        });
      }
      renderTabHead(state, activeTab);
      markSubnav();
      document.querySelectorAll('#layout > [data-tab="' + activeTab + '"]').forEach(function (sec) { K.addInfo(sec); });   // fase 31: bare fanen som vises
      if (!kpiInfoDone) { K.addInfo($('kpis')); kpiInfoDone = !!$('kpis').querySelector('.info'); }
    }
    renderDecision(state);
    renderHint(state);
    if (window.UISettings) UISettings.onRender(state, lastSpeed);
    renderGameOver(state);
  }

  // Fase 50: «1. april» (kort: «1. apr.») – dagen et utsatt varsel kommer tilbake
  function snoozeDate(state, brief) {
    var day = Advisor.snoozeUntil(state);
    var c = Engine.calendar(day);
    return c.dayOfMonth + '. ' + (brief ? K.monthShort(day) : Config.monthNames[c.month]);
  }

  // ---------- Hurtigtaster ----------

  var SHORTCUTS = [
    ['Mellomrom', 'Start eller pause tiden'],
    ['+ og −', 'Raskere eller saktere'],
    ['1–8', 'Bytt fane (i rekkefølgen de står)'],
    ['← og →', 'Neste eller forrige fane, når en fane har fokus'],
    ['V', 'Vis alle varsler'],
    ['Esc', 'Lukk vinduer, varsler og forklaringer'],
    ['I', 'Innstillinger'],
    ['Ctrl+K', 'Søk etter kort, handlinger og selskaper'],
    ['F9', 'Utviklerpanelet'],
    ['?', 'Denne hjelpen']
  ];

  // Fase 129: innføringen fra starten (fra hjelpen «?» og fra Innstillinger → Spill).
  function restartIntro() {
    if (!lastState || lastState.gameOver) return;
    lastState.ui.hintStep = 0;
    coachScrolled = null;
    showTab('drift');
    renderHint(lastState);
  }

  function toggleShortcuts() {
    var old = $('shortcuts');
    if (old) { old.remove(); return; }
    var dl = h('dl', { class: 'facts shortcuts-list' });
    SHORTCUTS.forEach(function (sc) {
      dl.appendChild(h('dt', null, [h('kbd', { text: sc[0] })]));
      dl.appendChild(h('dd', { text: sc[1] }));
    });
    var close = h('button', { class: 'primary', text: 'Lukk' });
    // Fase 50: hjelpen gir også innføringen på nytt og ordlisten
    var again = h('button', { class: 'secondary', id: 'help-coach', text: 'Vis innføringen igjen' });
    var words = h('details', { class: 'more help-glossary' }, [
      h('summary', { text: 'Ordliste (' + K.GLOSSARY.length + ' ord)' }),
      h('dl', { class: 'help-words' }, K.GLOSSARY.reduce(function (out, g) {
        return out.concat([h('dt', { text: g[0] }), h('dd', { text: g[1] })]);
      }, []))
    ]);
    var overlay = h('div', { class: 'overlay', id: 'shortcuts', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'shortcuts-title' }, [
      h('div', { class: 'dialog help' }, [h('h2', { id: 'shortcuts-title', text: 'Hjelp' }),
        h('h3', { text: 'Hurtigtaster' }), dl,
        h('h3', { text: 'Innføringen' }),
        h('p', { class: 'muted small', text: 'De fem tipsene fra starten av spillet, ett om gangen.' }),
        h('div', { class: 'buttons' }, [again]),
        words, h('div', { class: 'buttons' }, [close])])
    ]);
    again.disabled = !lastState || lastState.gameOver;
    again.addEventListener('click', function () {
      if (!lastState) return;
      done();
      restartIntro();
    });
    function done() { overlay.remove(); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') done(); }
    close.addEventListener('click', done);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) done(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
    close.focus({ preventScroll: true });
  }

  // ---------- Undermeny i lange faner ----------
  // Bygges fra kortene (h2) i hver fane, så nye kort kommer med av seg selv. Vises når fanen har minst tre kort.

  var SUBNAV_TABS = ['drift', 'marked', 'konsern', 'finans', 'privat', 'logg'];

  function initSubnav() {
    var layout = $('layout');
    SUBNAV_TABS.forEach(function (tab) {
      var cards = Array.prototype.filter.call(layout.querySelectorAll('.card[data-tab="' + tab + '"]'), function (c) {
        return c.querySelector('h2');
      });
      if (cards.length < 3) return;
      var nav = h('nav', { class: 'subnav wide', 'data-tab': tab, 'aria-label': 'Hopp til' });
      cards.forEach(function (card, i) {
        if (!card.id) card.id = 'card-' + tab + '-' + i;
        var hd = card.querySelector('h2').cloneNode(true);
        hd.querySelectorAll('.tag, .badge').forEach(function (t) { t.remove(); });   // bare selve tittelen
        var title = hd.textContent.trim();
        var chip = h('button', { class: 'chip', 'data-subnav': card.id }, [svgIcon(iconOf(card), 'icon chip-icon'), h('span', { text: title })]);
        if (card.dataset.sub) chip.dataset.sub = card.dataset.sub;   // fase 29: underfanene i Konsern
        if (card.hidden || card.hasAttribute('data-gone')) chip.hidden = true;   // fase 32: skjult til kortet låses opp (også før første tegning)
        nav.appendChild(chip);
      });
      // Fase 39: underfanene (Konsern og Privat) står først i samme rad, så det er én rad som blir stående.
      var subtabs = layout.querySelector('.subtabs[data-tab="' + tab + '"]');
      if (subtabs) {
        // Snarveiene får en egen rullbar del, så underfanene alltid synes (to linjer på mobil).
        var chips = h('div', { class: 'subnav-chips' });
        while (nav.firstChild) chips.appendChild(nav.firstChild);
        nav.classList.add('has-subtabs');
        nav.appendChild(subtabs);
        nav.appendChild(h('span', { class: 'subnav-sep', 'aria-hidden': 'true' }));
        nav.appendChild(chips);
        subtabs.removeAttribute('data-tab');   // raden (nav) viser og skjuler den sammen med fanen
        subtabs.hidden = false;
      }
      // Etter innføring og statusfelt, før første kort
      var first = Array.prototype.find.call(layout.children, function (c) {
        return c.dataset.tab === tab && !c.classList.contains('tab-intro') && !c.classList.contains('status-strip') &&
          !c.classList.contains('konsern-kpis');
      });
      layout.insertBefore(nav, first || null);
    });
    layout.addEventListener('click', function (e) {
      var b = e.target.closest('[data-subnav]');
      if (!b) return;
      var card = $(b.dataset.subnav);
      if (card) card.scrollIntoView({ behavior: animationsOn() ? 'smooth' : 'auto', block: 'start' });
    });
    // Toppfeltets høyde, så undermenyen og kortene havner rett under det.
    var header = document.querySelector('.topbar');
    var setH = function () { document.documentElement.style.setProperty('--topbar-h', header.offsetHeight + 'px'); };
    setH();
    if (window.ResizeObserver) new ResizeObserver(setH).observe(header);
    // Marker kortet du ser på
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { ticking = false; markSubnav(); });
    }, { passive: true });
  }

  function markSubnav() {
    var nav = document.querySelector('.subnav[data-tab="' + activeTab + '"]');
    if (!nav) return;
    var limit = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h')) || 0) + nav.offsetHeight + 24;
    var current = null, currentTop = -Infinity;
    nav.querySelectorAll('[data-subnav]').forEach(function (b) {
      var card = $(b.dataset.subnav);
      var gone = !!(card && (card.hidden || card.hasAttribute('data-gone') || card.hasAttribute('data-system-off')));   // fase 32: kort som ikke er låst opp ennå (Franchise); fase 45: data-gone; fase 91: avskrudd system
      if (b.hidden !== gone) b.hidden = gone;
      // Fase 42: kortet som sist rullet forbi linjen (i to kolonner er det ikke det siste i rekkefølgen)
      var top = card && card.offsetParent ? card.getBoundingClientRect().top : null;
      if (top !== null && top <= limit && top > currentTop) { current = b; currentTop = top; }
    });
    if (!current) current = nav.querySelector('[data-subnav]');
    // Fase 47: med bare ett kort i underfanen er snarveiene unødvendige (Klubben → «Fotballklubb»).
    var chipBox = nav.querySelector('.subnav-chips');
    if (chipBox) {
      var shown = Array.prototype.filter.call(chipBox.querySelectorAll('[data-subnav]'), function (b) { return !b.hidden && getComputedStyle(b).display !== 'none'; }).length;
      var few = shown <= 1, sep = nav.querySelector('.subnav-sep');
      if (chipBox.hidden !== few) { chipBox.hidden = few; if (sep) sep.hidden = few; }
    }
    var was = nav.querySelector('.active');
    nav.querySelectorAll('[data-subnav]').forEach(function (b) {
      var on = b === current;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    // Fase 34: på smal skjerm ruller menyen så valget du er på, synes.
    var strip = nav.querySelector('.subnav-chips') || nav;   // fase 39: snarveiene ruller for seg når underfanene står først
    if (current && current !== was && strip.scrollWidth > strip.clientWidth) {
      var nr = strip.getBoundingClientRect(), cr = current.getBoundingClientRect();
      if (cr.left < nr.left || cr.right > nr.right) strip.scrollLeft += cr.left - nr.left - 16;
    }
  }

  // ---------- Statusfelt og innføring øverst i fanene ----------

  // Tegner et statusfelt: tone, tekst og en knapp som tar deg til løsningen. st = { tone, text, action }.
  // Fase 34: samme felt viser også det viktigste varselet (more.alert) og innføringen første gang (more.intro),
  // så toppen av fanen er én boks i stedet for tre.
  function statusStrip(box, st, state, more) {
    if (!box) return;
    more = more || {};
    var alert = more.alert || null, it = more.intro || null;
    if (!st && !alert && !it) { if (box.dataset.key) { box.dataset.key = ''; box.innerHTML = ''; } return; }
    var key = (st ? st.tone + '|' + st.text : '') + '#' + (alert ? alert.id + '|' + alert.text + '|' + activeTab + '|' + snoozeDate(state) : '') + '#' + (it ? it.id : '');
    if (box.dataset.key === key) return; // ikke tegn på nytt (og les opp igjen) uten endring
    box.dataset.key = key;
    var tone = st ? st.tone : alert ? (alert.cls === 'bad' ? 'bad' : 'warn') : 'neutral';
    box.className = 'wide status-strip tone-' + tone;
    box.innerHTML = '';
    function alertBits(a) {
      // Fase 39: knappen går rett til det som løser problemet (også i samme fane), og varselet kan utsettes.
      var canGo = isUnlocked(state, a.tab) && (a.tab !== activeTab || a.focus);
      return [
        a.pay ? h('button', { class: 'small primary', 'data-alert-pay': '1', text: a.pay }) : null,   // fase 55
        canGo && !a.pay ? h('button', { class: 'small secondary', 'data-alert-go': a.tab, 'data-alert-focus': a.focus || '', text: (a.go || 'Vis') + ' →' }) : null,
        a.everywhere ? null : h('button', { class: 'small ghost', 'data-alert-snooze': a.topic, title: 'Skjul varselet her til ' + snoozeDate(state) + ' (det står fortsatt i bjella)', text: 'Utsett til ' + snoozeDate(state, true) }),
        h('button', { class: 'alert-close', 'data-alert-dismiss': a.id, 'aria-label': 'Skjul til det er løst', title: 'Skjul til det er løst', text: '×' })
      ];
    }
    if (st) {
      var sign = st.tone === 'bad' ? '▼' : st.tone === 'warn' ? '!' : st.tone === 'good' ? '▲' : '▬';
      box.appendChild(h('div', { class: 'strip-main' }, [
        h('span', { class: 'status-sign', 'aria-hidden': 'true', text: sign }),
        h('div', { class: 'status-text' }, [
          h('span', { class: 'status-kicker', text: st.tone === 'neutral' ? 'Status' : st.tone === 'good' ? 'Mulighet' : 'Nå bør du' }),
          h('span', { text: st.text })
        ]),
        st.action && isUnlocked(state, st.action.tab) ?
          h('button', { class: 'small', 'data-status-tab': st.action.tab, 'data-status-focus': st.action.focus || '', text: st.action.label + ' →' }) : null
      ]));
    }
    if (alert) {
      box.appendChild(h('div', { class: st ? 'strip-alert ' + alert.cls : 'strip-main' }, [
        UIKit.iconBox(alert.icon, st ? 'alert-icon' : 'status-sign'),
        h('div', { class: 'status-text' }, [
          st ? null : h('span', { class: 'status-kicker', text: 'Varsel' }),
          h('span', { class: st ? 'alert-text' : '', text: alert.text, title: alert.text })
        ])
      ].concat(alertBits(alert))));
    }
    if (it) {   // fase 39: én linje som kan foldes ut
      box.appendChild(h('div', { class: 'strip-intro' }, [
        h('details', null, [
          h('summary', { text: 'Nytt: ' + it.title }),
          h('ul', null, it.points.map(function (pt) { return h('li', { text: pt }); }))
        ]),
        h('button', { class: 'small ghost', 'data-intro-done': it.id, text: 'Skjønner' })
      ]));
    }
  }

  // Bytter fane og viser fram et element (kortet blinker kort).
  function goTo(tab, focusId) {
    if (tab !== activeTab) showTab(tab);
    if (!focusId) return;
    var target = $(focusId);
    if (!target) return;
    var card = target.closest('.card') || target;
    if (card.dataset.sub && card.dataset.tab === 'privat' && window.UIPersonal) UIPersonal.showSub(card.dataset.sub);   // fase 34
    else if (card.dataset.sub && card.dataset.tab === 'logg' && window.UILog) UILog.showSub(card.dataset.sub);   // fase 48
    else if (card.dataset.sub && window.UIGroup) UIGroup.showSub(card.dataset.sub);   // fase 29: riktig underfane
    K.revealPane(target);   // fase 34: riktig fane inne i kortet
    // Fase 39: peker målet på en glider eller en rad med glider, blinker den (ikke hele kortet) og får fokus.
    var ctl = /^(INPUT|SELECT)$/.test(target.tagName) ? target : target.querySelector('input[type="range"]:not([disabled]), input:not([disabled])');
    var spot = target !== card && ctl ? (target.tagName === 'INPUT' ? (target.closest('.row, .field, .control') || target) : target) : card;
    spot.scrollIntoView({ behavior: 'smooth', block: 'center' });
    spot.classList.add('flash-target');
    setTimeout(function () { spot.classList.remove('flash-target'); }, 1600);
    if (ctl && !ctl.disabled) ctl.focus({ preventScroll: true });
  }

  // Fase 34: statuslinjen i fanen samler råd («Nå bør du»), det viktigste varselet og innføringen.
  var shownIntro = null;
  function renderTabHead(state, tab) {
    var box = $(tab === 'drift' ? 'status-strip' : 'status-' + tab);
    if (!box) return;
    var line = Advisor.alertLine(state, tab, tab === 'drift' && merged(state) ? Object.keys(MERGED_TABS) : null);   // fase 39: bare fanens egne varsler
    var it = Advisor.intro(state, tab);
    shownIntro = it ? { tab: tab, id: it.id } : null;
    statusStrip(box, Advisor.headStatus(state, tab), state, { alert: line[0] || null, intro: it });
  }

  function initTabHeads() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-status-tab]');
      if (b) { goTo(b.dataset.statusTab, b.dataset.statusFocus); return; }
      var done = e.target.closest('[data-intro-done]');
      if (done && lastState) {
        Advisor.dismissIntro(lastState, done.dataset.introDone);
        renderTabHead(lastState, activeTab);
      }
    });
  }

  var reviewing = false;   // fase 53: sluttskjermen er lukket for å se på fanene (visningsvalg, ikke i state)
  function renderGameOver(state) {
    if (!state.gameOver) reviewing = false;
    document.body.classList.toggle('game-ended', !!state.gameOver);   // skjuler statuslinjer og varsler
    el['game-over'].classList.toggle('hidden', !state.gameOver || reviewing);
    $('game-over-bar').hidden = !state.gameOver || !reviewing;
    if (!state.gameOver || reviewing) return;
    var kind = state.gameOverKind;
    var titles = { sold: 'Selskapet er solgt', fired: 'Du er sparket', retired: 'God pensjonisttilværelse!', died: 'Slutten på en æra', bankrupt: 'Konkurs' };
    $('game-over-title').textContent = titles[kind] || 'Spillet er over';
    $('game-over-dialog').className = 'dialog ' + (kind === 'sold' || kind === 'retired' ? 'sold' : 'bad');
    el['game-over-text'].textContent = state.gameOverReason;
    var years = Math.floor(state.day / Config.person.daysPerYear);
    setList($('game-over-summary'), [
      ['Tid i drift', years + ' år og ' + (state.day % Config.person.daysPerYear) + ' dager'],
      ['Generasjoner', String(state.person.generation)],
      ['Ansatte i konsernet', Engine.num(Group.employeeCount(state))],
      ['Prestasjoner', Object.keys(state.achievements).length + ' av ' + Focus.achievements(state).length],   // fase 91
      ['Familiens formue', fmt(Personal.netWorth(state)), 'good total']
    ]);
    // Poengsum, og plass på dynastitavlen (registreres én gang per spill).
    var box = $('game-over-score');
    renderScore(box, state);
    K.addInfo(box);
    if (state.ui.hallRank === undefined) {
      state.ui.hallRank = Save.addToHall(Score.entry(state, new Date().toLocaleDateString('nb-NO')));
    }
    var rank = state.ui.hallRank;
    box.appendChild(h('p', { class: 'small', text: rank === 1 ? '🏆 Ny rekord: ditt beste dynasti!' :
      rank ? 'Plass ' + rank + ' på dynastitavlen.' : 'Ikke blant dine beste dynastier denne gangen.' }));
    var hallBox = h('div', { class: 'hall' });
    box.appendChild(hallBox);
    renderHall(hallBox, rank);
    // Fase 36: memoarene på sluttskjermen.
    var mem = $('game-over-memoir');
    if (mem && mem.dataset.day !== String(state.day)) {
      mem.dataset.day = String(state.day);
      mem.innerHTML = '';
      mem.appendChild(UILog.memoirView(state));
    }
  }

  // ---------- Toppfeltet ----------

  // Synlige pengebevegelser: kassa blinker grønt/rødt når den endres, og en liten «+1 350 kr» flyter opp.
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

  // Fase 31: toppfeltet tegnes hvert bilde. Skriv bare tekst og attributter som faktisk er endret.
  function setText(node, text) { if (node.textContent !== text) node.textContent = text; }
  function setAttr(node, name, value) { if (node.getAttribute(name) !== value) node.setAttribute(name, value); }
  var topDay = -1;
  function renderTopbar(state, speed) {
    if (state.day !== topDay) {
      topDay = state.day;
      el.day.textContent = Engine.dateText(state.day);
      el.day.title = 'Dag ' + state.day + ' totalt';
      el.weekday.textContent = Engine.capitalize(Engine.weekday(state.day)) + (Engine.isWeekend(state.day) ? ' (helg)' : '');
    }
    countMoney(state.money);
    el.money.classList.toggle('negative', state.money < 0);
    animateMoney(state);

    var play = $('play');
    setText(play, speed > 0 ? '⏸' : '▶');
    setAttr(play, 'aria-label', speed > 0 ? 'Pause' : 'Start');
    play.classList.toggle('active', speed > 0);
    if (speed > 0) $('speed-select').value = String(speed);
    markPlaySpeed();

    // Nøkkeltallene bygges én gang og oppdateres, slik at resultatet kan telle og blinke (fase 25).
    var kp = $('kpis');
    if (!topKpi) {
      kp.innerHTML = '';
      topKpi = {
        result: h('span', { class: 'kpi', tabindex: '0' }), resultLabel: h('span', { class: 'kpi-label' }), resultValue: h('span', { class: 'kpi-value' }),
        age: h('span', { class: 'kpi' }), ageValue: h('span', { class: 'kpi-value' }),
        // Fase 40: det ytre feltet er en div (det har «i»-knappen inni seg); bare måleren er en knapp
        stress: h('div', { class: 'kpi stress-kpi' }), stressGo: h('button', { type: 'button', class: 'stress-go' }),
        meter: h('span', { class: 'stress-meter' }, [h('span')])
      };
      topKpi.stressGo.appendChild(topKpi.meter);
      topKpi.result.appendChild(topKpi.resultLabel); topKpi.result.appendChild(topKpi.resultValue);
      topKpi.age.appendChild(h('span', { class: 'kpi-label', text: 'Alder' })); topKpi.age.appendChild(topKpi.ageValue);
      topKpi.stress.appendChild(h('span', { class: 'kpi-label', text: 'Stress' })); topKpi.stress.appendChild(topKpi.stressGo);
      kp.appendChild(topKpi.result); kp.appendChild(topKpi.age); kp.appendChild(topKpi.stress);
    }
    var hasMonth = state.day > Config.monthLength;
    var last = hasMonth && state.monthHistory.length ? state.monthHistory[state.monthHistory.length - 1] : null;
    var rev = last ? last.revenue : state.month.revenue, cost = last ? last.cost : state.month.cost;
    var value = hasMonth ? state.lastMonthProfit : state.month.revenue - state.month.cost;
    var tr = hasMonth ? trend(state.lastMonthProfit, state.day > Config.monthLength * 2 ? state.prevMonthProfit : null) : { sign: '', cls: '' };
    var monthName = K.monthShort(hasMonth ? state.day - Config.monthLength : state.day);
    setText(topKpi.resultLabel, 'Resultat ' + monthName + (hasMonth ? '' : ' så langt'));
    var resTitle = (hasMonth ? 'Resultat i ' : 'Resultat hittil i ') + Config.monthNames[Engine.calendar(hasMonth ? state.day - Config.monthLength : state.day).month] +
      ': inntekter ' + Engine.formatMoney(rev) + ' − kostnader ' + Engine.formatMoney(cost) + ' = ' + Engine.formatMoney(value) +
      (tr.sign ? '. Pil: endring fra måneden før.' : '');
    if (topKpi.result.title !== resTitle) { topKpi.result.title = resTitle; topKpi.result.setAttribute('aria-label', resTitle); }
    setAttr(topKpi.resultValue, 'class', 'kpi-value ' + (value >= 0 ? 'good' : 'bad'));
    K.countTo(topKpi.resultValue, value, function (v) { return (v >= 0 ? '+' : '') + short(v) + (tr.sign ? ' ' + tr.sign : ''); });
    var pr = state.person;
    topKpi.age.title = pr.name + ', ' + Math.floor(Personal.age(state)) + ' år';
    setText(topKpi.ageValue, Math.floor(Personal.age(state)) + ' år');
    var stressCls = pr.stress >= 75 ? 'bad' : pr.stress >= 50 ? 'warn' : 'good';
    var stressText = 'Stress ' + Math.round(pr.stress) + ' av 100' + (pr.stress >= 75 ? ', farlig høyt. Ta fri' : pr.stress >= 50 ? ', høyt' : ', greit');
    var privOpen = isUnlocked(state, 'privat');
    var goText = stressText + (privOpen ? '. Åpne Privat' : '');
    if (topKpi.stress.title !== stressText) topKpi.stress.title = stressText;
    if (topKpi.stressGo.getAttribute('aria-label') !== goText) topKpi.stressGo.setAttribute('aria-label', goText);
    setAttr(topKpi.meter, 'class', 'stress-meter ' + stressCls);
    var sw = Math.round(pr.stress) + '%';
    if (topKpi.meter.firstChild.style.width !== sw) topKpi.meter.firstChild.style.width = sw;
    if (privOpen) topKpi.stressGo.setAttribute('data-kpi-tab', 'privat'); else topKpi.stressGo.removeAttribute('data-kpi-tab');
    topKpi.stressGo.disabled = !privOpen;
  }
  var topKpi = null;

  // Fase 25: fanene får plass – korte navn når de lange ikke får plass, og en glidende kant hvis det fortsatt er for trangt.
  function fitTabs() {
    var tabs = $('tabs');
    if (!tabs) return;
    var mobile = window.matchMedia && window.matchMedia('(max-width: 720px)').matches;
    tabs.classList.remove('compact', 'overflow');
    if (!mobile) {
      if (tabs.scrollWidth > tabs.clientWidth + 1) tabs.classList.add('compact');
      if (tabs.scrollWidth > tabs.clientWidth + 1) tabs.classList.add('overflow');
    }
    var cur = tabs.querySelector('[aria-selected="true"]');
    if (cur && tabs.scrollWidth > tabs.clientWidth + 1) {
      var l = cur.offsetLeft - tabs.offsetLeft, r = l + cur.offsetWidth;
      if (l < tabs.scrollLeft) tabs.scrollLeft = l - 8;
      else if (r > tabs.scrollLeft + tabs.clientWidth) tabs.scrollLeft = r - tabs.clientWidth + 24;
    }
  }

  // Fase 50: hold inne ▶ for å bytte hastighet (på mobil er velgeren skjult bak «▾»).
  var pressCycled = false;
  function cycleSpeed() {
    var sel = $('speed-select');
    sel.selectedIndex = (sel.selectedIndex + 1) % sel.options.length;
    if (lastSpeed > 0) handlers.setSpeed(Number(sel.value));   // står tiden, gjelder den nye hastigheten når du trykker ▶
    markPlaySpeed();
    toast('Hastighet ' + sel.value + 'x', 'info', { group: 'speed', many: function (l) { return 'Hastighet ' + sel.value + 'x'; } });
  }
  function markPlaySpeed() {
    var play = $('play'), v = $('speed-select').value + 'x';
    if (play.dataset.speed !== v) play.dataset.speed = v;
  }
  function initPressSpeed() {
    var play = $('play'), timer = null;
    var stop = function () { clearTimeout(timer); timer = null; };
    play.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      pressCycled = false;
      stop();
      timer = setTimeout(function () { timer = null; pressCycled = true; cycleSpeed(); }, 500);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { play.addEventListener(n, stop); });
    play.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    play.title = 'Start / pause (mellomrom). Hold inne for å bytte hastighet';
    markPlaySpeed();
  }

  function togglePlay() {
    if (reportOpen) { closeMonthReport(); return; }
    if (window.UIYear && UIYear.isOpen()) { UIYear.close(); return; }
    if (window.UIFootball && UIFootball.isReportOpen()) { UIFootball.closeReport(); return; }   // fase 73
    handlers.setSpeed(lastSpeed > 0 ? 0 : Number($('speed-select').value));
  }

  // ---------- Varsler ----------

  // Varsler som trenger handling. Hvert varsel har en id, slik at det kan lukkes,
  // og en fane som klikket tar deg til.
  // Varsler: det viktigste på én linje i toppfeltet, og en bjelle som åpner alle varsler og aktive effekter.
  var alertPanelOpen = false;
  function renderAlerts(state) {
    var alerts = Advisor.alerts(state);
    // Glem lukkede varsler som ikke lenger gjelder, så de kan dukke opp igjen neste gang.
    var ids = alerts.map(function (a) { return a.id; });
    Object.keys(state.ui.dismissed).forEach(function (id) {
      if (ids.indexOf(id) >= 0) return;
      delete state.ui.dismissed[id];
      if (state.ui.dismissLevel) delete state.ui.dismissLevel[id];
    });
    var shown = alerts.filter(function (a) { return !Advisor.isDismissed(state, a); });
    // Linjen viser ikke det «Nå bør du» i fanen allerede sier (én kanal for råd og varsler). Bjella har alt.
    var mods = state.modifiers;
    var key = shown.map(function (a) { return a.id + a.text + (Advisor.snoozed(state, a) ? 'z' : ''); }).join('|') +
      '#' + mods.map(function (m) { return m.label + m.daysLeft; }).join('|') + '#' + alertPanelOpen + activeTab + snoozeDate(state);
    if (el.alerts.dataset.key === key) return;
    el.alerts.dataset.key = key;
    el.alerts.innerHTML = '';
    if (!shown.length && !mods.length) { alertPanelOpen = false; return; }

    function alertRow(a, compact) {
      var canGo = isUnlocked(state, a.tab) && a.tab !== activeTab;
      return h('div', { class: 'alert ' + a.cls + (compact ? ' compact' : ''), role: compact ? (a.cls === 'bad' ? 'alert' : 'status') : 'group' }, [
        UIKit.iconBox(a.icon, 'alert-icon'),
        h('span', { class: 'alert-text', text: a.text, title: a.text }),
        a.pay ? h('button', { class: 'small primary', 'data-alert-pay': '1', text: a.pay }) : null,   // fase 55
        canGo || a.focus ? h('button', { class: 'small secondary', 'data-alert-go': a.tab, 'data-alert-focus': a.focus || '', text: a.go || 'Vis' }) : null,
        a.everywhere || Advisor.snoozed(state, a) ? null : h('button', { class: 'small ghost', 'data-alert-snooze': a.topic, title: 'Skjul varselet her til ' + snoozeDate(state) + ' (det står fortsatt i bjella)', text: 'Utsett til ' + snoozeDate(state, true) }),
        // Fase 50: i bjella står det med ord hva knappen gjør
        compact ? h('button', { class: 'alert-close', 'data-alert-dismiss': a.id, 'aria-label': 'Skjul til det er løst', title: 'Skjul til det er løst', text: '×' })
          : h('button', { class: 'small ghost', 'data-alert-dismiss': a.id, title: 'Varselet kommer tilbake hvis det skjer igjen', text: 'Skjul til det er løst' })
      ]);
    }
    // Fase 39: utsatte varsler står nederst i bjella og telles ikke.
    var later = shown.filter(function (a) { return Advisor.snoozed(state, a); });
    shown = shown.filter(function (a) { return !Advisor.snoozed(state, a); });
    var worst = shown.some(function (a) { return a.cls === 'bad'; }) ? 'bad' : shown.some(function (a) { return a.cls === 'warn'; }) ? 'warn' : 'quiet';
    var count = shown.length;   // fase 55: bjella teller bare det som krever handling, ikke effektene
    // Står varselet allerede i «Nå bør du», vises bare bjella (og eventuelle effekter).
    // NB: ikke klassen «info» her – den er «i»-knappen (16 px).
    // Fase 34: varsellinjen står i statuslinjen i fanen. Her er bare bjella (og effektene ved siden av).
    var bar = h('div', { class: 'alert-bar' }, [
      mods.length ? h('button', { class: 'alert compact quiet effects', 'data-alert-more': '1', 'aria-expanded': String(alertPanelOpen),
        'aria-controls': 'alert-panel', title: 'Vis effektene' }, [
        h('span', { class: 'alert-text muted', text: mods.length + (mods.length === 1 ? ' aktiv effekt' : ' aktive effekter') })
      ]) : null,
      h('button', { class: 'bell ' + worst, id: 'alert-bell', 'data-alert-more': '1', 'aria-expanded': String(alertPanelOpen),
        'aria-controls': 'alert-panel', title: 'Alle varsler og effekter',
        'aria-label': (count === 1 ? '1 varsel' : count + ' varsler') + (mods.length ? ' og ' + mods.length + (mods.length === 1 ? ' effekt' : ' effekter') : '') }, [
        h('span', { 'aria-hidden': 'true', text: '🔔' }), count ? h('span', { class: 'bell-count', text: String(count) }) : null
      ])
    ]);
    el.alerts.appendChild(bar);
    if (!alertPanelOpen) return;
    var panel = h('div', { class: 'alert-panel', id: 'alert-panel', role: 'region', 'aria-label': 'Varsler' });
    if (shown.length) {
      panel.appendChild(h('h3', { class: 'section-title', text: 'Varsler' }));
      shown.forEach(function (a) { panel.appendChild(alertRow(a, false)); });
    }
    if (later.length) {
      panel.appendChild(h('h3', { class: 'section-title', text: 'Utsatt til ' + Engine.dateText(Advisor.snoozeUntil(state)) }));
      later.forEach(function (a) { panel.appendChild(alertRow(a, false)); });
    }
    if (mods.length) {
      panel.appendChild(h('h3', { class: 'section-title', text: 'Aktive effekter' }));
      panel.appendChild(h('div', { class: 'chips' }, mods.map(function (m) {
        var parts = [];
        if (m.demandMult !== 1) parts.push(pct(m.demandMult) + ' kunder');
        if (m.costMult !== 1) parts.push(pct(m.costMult) + ' varekostnad');
        return h('span', { class: 'chip ' + (m.good ? 'good' : 'bad'),
          text: m.label + ': ' + parts.join(', ') + ' · ' + m.daysLeft + ' d igjen' });
      })));
    }
    el.alerts.appendChild(panel);
  }


  // ---------- Valg (hendelser) ----------

  function renderDecision(state) {
    var d = state.decisions[0];
    var wasOpen = !el.decision.classList.contains('hidden');
    el.decision.classList.toggle('hidden', !d || state.gameOver);
    if (!d || state.gameOver) {
      // Fase 52: fokus tilbake dit det var før dialogen åpnet.
      if (el.decision.contains(document.activeElement)) {   // også om dialogen ble skjult av en annen tegning
        var back = el.decision.dataset.returnFocus && $(el.decision.dataset.returnFocus);
        if (back) back.focus({ preventScroll: true });
        if (el.decision.contains(document.activeElement)) document.activeElement.blur();   // målet kan være skjult
      }
      return;
    }
    if (el.decision.dataset.id === String(d.id)) return; // allerede vist
    if (!wasOpen) el.decision.dataset.returnFocus = document.activeElement && document.activeElement.id ? document.activeElement.id : '';
    el.decision.dataset.id = d.id;
    el['decision-title'].textContent = d.title;
    el['decision-text'].textContent = d.text;
    el['decision-choices'].innerHTML = '';
    d.choices.forEach(function (c) {
      var attrs = { 'data-decision': d.id, 'data-choice': c.id, id: 'decision-choice-' + c.id.replace(/[^a-z0-9-]/gi, '-') };   // id: fokus tilbake etter spørsmålet
      if (c.ends) { attrs['data-ends'] = '1'; attrs['data-hint'] = c.hint || ''; }
      el['decision-choices'].appendChild(h('button', attrs, [
        h('strong', { text: c.label }),
        c.hint ? h('div', { class: 'hint', text: c.hint }) : null
      ]));
    });
    var first = el['decision-choices'].querySelector('button');
    if (first) first.focus({ preventScroll: true });   // fase 52: skjermleseren leser dialogen, Enter velger
  }

  // ---------- Innføring for nye spillere ----------

  var HINTS = [
    { target: '#price', tab: 'drift', when: function () { return true; },
      text: 'Velkommen! Dette er bedriften din. Sett prisen og hvor mye du vil lage hver dag. Lavere pris gir flere kunder, men mindre fortjeneste per salg.' },
    { target: '#play', when: function () { return true; },
      text: 'Trykk ▶ (eller mellomrom) for å la tiden gå. Med velgeren ved siden av kan du spole raskere.' },
    { target: '#hours', tab: 'drift', when: function (s) { return s.day >= 3; },
      text: 'Du har 10 timer om dagen. Fordel dem mellom produksjon, salg og administrasjon. Får du for lite tid til papirarbeid, hoper det seg opp.' },
    { target: '#cashflow', tab: 'drift', when: function (s) { return s.day >= 6; },
      text: 'Følg med på kontantstrømmen. En regning som står ubetalt i 14 dager gjør deg konkurs, selv om du tjener penger.' },
    { target: '#tabs', when: function (s) { return !!s.ui.unlocked.marked; },
      text: 'Nye faner låses opp etter hvert som bedriften vokser. Se etter «Ny!»-merket. Lykke til!' }
  ];

  var coachScrolled = null;   // fase 42: steget vi allerede har rullet fram målet for
  function renderHint(state) {
    var box = $('coach');
    document.querySelectorAll('.coach-target').forEach(function (n) { n.classList.remove('coach-target'); });
    // Fase 42: ▶ er svaret på tips 2 – da går innføringen videre av seg selv.
    if (state.ui.hintStep === 1 && lastSpeed > 0) state.ui.hintStep = 2;
    var step = state.ui.hintStep;
    var hint = step >= 0 ? HINTS[step] : null;
    if (!hint || !hint.when(state) || state.gameOver || state.decisions.length) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    if (box.dataset.step !== String(step)) {
      // Fase 51: et nytt tips mens tiden går, setter spillet på pause (ikke tips 2, som ber deg trykke ▶)
      if (lastSpeed > 0 && step !== 1) setTimeout(function () { if (lastSpeed > 0) handlers.setSpeed(0); }, 0);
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
    var card = target ? (target.closest('.card') || target) : null;
    if (card) card.classList.add('coach-target');
    // Fase 42: målet rulles fram (én gang per tips), og tipset står ved siden av det – ikke over et annet kort.
    // Fase 51: bare når tiden står, så siden ikke hopper mens du spiller.
    if (card && card.closest('#layout') && coachScrolled !== step && lastSpeed === 0) {
      coachScrolled = step;
      var r0 = card.getBoundingClientRect(), topH = topbarHeight();
      if (r0.top < topH || r0.top > window.innerHeight * 0.5) card.scrollIntoView({ block: 'start', behavior: window.UISettings && !UISettings.animations() ? 'auto' : 'smooth' });
    }
    coachCard = card;
    coachTarget = target || null;
    placeCoach(box, coachCard, coachTarget);
  }
  var coachCard = null, coachTarget = null;
  if (typeof window !== 'undefined') {
    var replace = function () { var b = $('coach'); if (b && !b.hidden) placeCoach(b, coachCard, coachTarget); };
    window.addEventListener('scroll', replace, { passive: true });
    window.addEventListener('resize', replace);
  }
  function topbarHeight() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h')) || 0; }
  // Fase 51: tipset står ved siden av, under eller over kortet det forklarer (aldri over det), med en pil mot målet.
  // Er det ikke plass, står det nederst i den andre kolonnen (PC) eller nederst på skjermen (mobil, uten pil).
  var ARROWS = ['arrow-up', 'arrow-down', 'arrow-left', 'arrow-right'];
  function placeCoach(box, card, target) {
    var st = box.style;
    ARROWS.forEach(function (c) { box.classList.remove(c); });
    var reset = function () { st.left = st.top = st.right = st.bottom = ''; box.dataset.place = 'corner'; };
    if (!card) { reset(); return; }
    var r = card.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
    var bw = box.offsetWidth, bh = box.offsetHeight, gap = 14;
    var inLayout = !!card.closest('#layout');
    var tabsBar = $('tabs'), barTop = vw <= 720 && tabsBar ? tabsBar.getBoundingClientRect().top : vh;   // menyen nederst på mobil
    var minTop = (inLayout ? topbarHeight() : 0) + 8, maxBottom = Math.min(vh, card === tabsBar ? vh : barTop) - 8;
    if (r.width === 0 || r.bottom < minTop || r.top > maxBottom) { reset(); return; }
    var pos = null;
    // Pila peker mot selve målet (for eksempel timeradene), ikke bare kortet. Ved siden av står tipset på høyde med målet.
    var t = target && target.getBoundingClientRect && target.getBoundingClientRect().width ? target.getBoundingClientRect() : r;
    var tMid = Math.max(t.top, minTop) + Math.min(t.height, 60) / 2;
    var sideTop = Math.max(minTop, Math.min(tMid - 32, maxBottom - bh));
    if (inLayout && vw >= 1000) {
      var lay = $('layout').getBoundingClientRect();   // plassen utenfor kortene, ikke over nabokolonnen
      if (vw - lay.right >= bw + gap && r.right > lay.left + lay.width / 2) pos = { left: lay.right + gap / 2, top: sideTop, arrow: 'arrow-left' };
      else if (lay.left >= bw + gap && r.left < lay.left + lay.width / 2) pos = { left: lay.left - bw - gap / 2, top: sideTop, arrow: 'arrow-right' };
    }
    if (!pos && inLayout && vw > 720) {
      // I den andre kolonnen, på høyde med målet – kortet med målet (og kortene under det) er fritt
      var lay2 = $('layout').getBoundingClientRect(), mid = lay2.left + lay2.width / 2, leftSide = r.left + r.width / 2 < mid;
      if (r.width < lay2.width * 0.75) pos = { left: leftSide ? Math.max(8, Math.min(vw - bw - 8, r.right + gap)) : Math.max(8, r.left - bw - gap),
        top: sideTop, arrow: leftSide ? 'arrow-left' : 'arrow-right' };
    }
    var across = function (top, arrow) { return { left: Math.max(8, Math.min(r.left + r.width / 2 - bw / 2, vw - bw - 8)), top: top, arrow: arrow }; };
    if (!pos && r.bottom + gap + bh <= maxBottom) pos = across(r.bottom + gap, 'arrow-up');
    if (!pos && r.top - gap - bh >= minTop) pos = across(r.top - gap - bh, 'arrow-down');
    if (!pos) { reset(); return; }
    st.left = Math.round(pos.left) + 'px'; st.top = Math.round(pos.top) + 'px'; st.right = st.bottom = 'auto';
    box.dataset.place = pos.arrow;
    if (pos.arrow === 'arrow-up' || pos.arrow === 'arrow-down') {
      st.setProperty('--arrow-x', Math.max(16, Math.min(t.left + t.width / 2 - pos.left, bw - 16)) + 'px');
      box.classList.add(pos.arrow);
    } else {
      var ty = tMid - pos.top;
      if (ty >= 12 && ty <= bh - 12) { st.setProperty('--arrow-y', ty + 'px'); box.classList.add(pos.arrow); }
    }
  }

  function coachClick(e) {
    var b = e.target.closest('[data-coach]');
    if (!b || !lastState) return;
    var ui = lastState.ui;
    ui.hintStep = b.dataset.coach === 'skip' || ui.hintStep >= HINTS.length - 1 ? -1 : ui.hintStep + 1;
    renderHint(lastState);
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
        note: K.trendNote(tr, 'måneden før'), noteCls: tr.cls },
      // Fase 70: investeringene for seg, og driftsresultatet uten dem
      r.invest > 0 ? { label: 'Driftsresultat', value: (r.operating >= 0 ? '+' : '') + short(r.operating), cls: r.operating >= 0 ? 'good' : 'bad', id: 'report-operating',
        note: 'uten ' + short(r.invest) + ' i investeringer', noteCls: 'muted' } : null,
      { label: 'Kassa nå', value: short(r.cash), note: (r.cashChange >= 0 ? '▲ +' : '▼ ') + short(r.cashChange) + ' denne måneden', noteCls: r.cashChange >= 0 ? 'good' : 'bad' }
    ].filter(Boolean).forEach(function (k) {
      cards.appendChild(h('div', k.id ? { class: 'kpi-card', id: k.id } : { class: 'kpi-card' }, [
        h('span', { class: 'kpi-label', text: k.label }),
        h('span', { class: 'kpi-big ' + (k.cls || ''), text: k.value }),
        k.note ? h('span', { class: 'kpi-trend ' + (k.noteCls || ''), text: k.note }) : null
      ]));
    });
    renderMood(r);
    renderSplit(r);
    renderCosts(r);
    renderPersonal(r);
    renderReportNews(r);
    renderReportEvents(r, false);
    $('report-kicker').textContent = 'Månedsrapport';   // fase 30: årsrapporten har egen skjerm (ui-year.js)
    renderReportAdvice(r);
    $('report-toggle').value = UISettings.reportMode();
    $('month-report').classList.remove('hidden');
    reportOpen = true;
    $('report-continue').focus({ preventScroll: true });   // rapporten skal vises fra toppen
    document.querySelector('#month-report .dialog').scrollTop = 0;
  }

  // Fase 19: overskrift etter stemningen, og rekorder som merker.
  function renderMood(r) {
    var box = $('report-mood');
    box.innerHTML = '';
    box.className = 'report-mood tone-' + r.mood.tone;
    $('month-report').querySelector('.dialog').dataset.mood = r.mood.tone;
    box.appendChild(h('strong', { class: 'mood-text', text: r.mood.text }));
    r.records.forEach(function (rec) {
      box.appendChild(h('span', { class: 'record-badge', text: rec.icon + ' ' + rec.text }));
    });
  }

  // Hjemmebedriften og datterselskapene hver for seg.
  function renderSplit(r) {
    var box = $('report-split');
    box.hidden = !r.split;
    box.innerHTML = '';
    if (!r.split) return;
    function col(title, x, note) {
      return h('div', { class: 'split-col' }, [
        h('div', { class: 'split-title' }, [h('strong', { text: title }), note ? h('span', { class: 'muted', text: note }) : null]),
        h('dl', { class: 'split-facts' }, [
          h('dt', { text: 'Inntekt' }), h('dd', { text: short(x.revenue) }),
          h('dt', { text: 'Kostnader' }), h('dd', { text: '−' + short(x.cost) }),
          h('dt', { text: 'Resultat' }), h('dd', { class: x.profit >= 0 ? 'good' : 'bad', text: (x.profit >= 0 ? '+' : '−') + short(Math.abs(x.profit)) })
        ])
      ]);
    }
    box.appendChild(col('🏪 Hjemmebedriften', r.split.home));
    box.appendChild(col('🌍 Datterselskapene', r.split.group, r.split.count + ' stk., skatt medregnet'));
  }

  // Hvor pengene gikk: én stolpe, og den kostnaden som økte mest er markert.
  // Fase 111: samme stolpe for inntektene (#report-incomes), den som økte mest markert i grønt.
  function renderCosts(r) {
    splitBar($('report-incomes'), r.incomes, 'Hvor pengene kom fra', 'Inntekter', 'good');
    splitBar($('report-costs'), r.costs, 'Hvor pengene gikk', 'Kostnader', 'warn');
  }
  function splitBar(box, data, title, aria, tone) {
    box.hidden = !data;
    box.innerHTML = '';
    if (!data) return;
    box.appendChild(h('h3', { text: title }));
    var bar = h('div', { class: 'cost-bar', role: 'img', 'aria-label': aria + ': ' + data.list.map(function (c) {
      return c.label + ' ' + Math.round(c.share * 100) + ' %'; }).join(', ') });
    var legend = h('ul', { class: 'cost-legend' });
    data.list.slice().sort(function (a, b) { return b.value - a.value; }).forEach(function (c) {
      legend.appendChild(h('li', { class: c.grew ? 'grew' : '' }, [
        h('span', { class: 'cost-dot cost-' + c.color, 'aria-hidden': 'true' }),
        h('span', { class: 'cost-label', text: c.label }),
        c.id === 'investering' ? h('span', { class: 'muted small', text: '(ikke i driftsresultatet)' }) : null,
        h('span', { class: 'cost-value', text: short(c.value) }),
        c.grew ? h('span', { class: 'pill ' + tone, text: '▲ +' + short(c.change) + ' mot forrige mnd' }) : null
      ]));
    });
    data.list.forEach(function (c) {
      var seg = h('span', { class: 'cost-seg cost-' + c.color + (c.grew ? ' grew' : ''), title: c.label + ': ' + short(c.value) });
      seg.style.width = (c.share * 100) + '%';
      bar.appendChild(seg);
    });
    box.appendChild(bar);
    box.appendChild(legend);
  }

  // Privatøkonomien i én linje.
  function renderPersonal(r) {
    var box = $('report-personal'), p = r.personal;
    box.hidden = !p;
    box.innerHTML = '';
    if (!p) return;
    var parts = [
      h('strong', { text: '🏠 Privat' }),
      h('span', { text: 'Lønn ut ' + (p.salary ? short(p.salary) : '0') }),
      h('span', { text: 'Formue ' + short(p.wealth) })
    ];
    if (p.invest !== null) parts.push(h('span', { class: p.invest >= 0 ? 'good' : 'bad', text: 'Investeringer ' + (p.invest >= 0 ? '+' : '−') + short(Math.abs(p.invest)) }));
    if (p.club) parts.push(h('span', { class: p.club.net >= 0 ? 'good' : 'bad', title: p.club.name + ': konto ' + short(p.club.account),
      text: '⚽ Klubben ' + (p.club.net >= 0 ? '+' : '−') + short(Math.abs(p.club.net)) }));   // fase 33: pengesluk-varsel
    if (p.steward) parts.push(h('span', { class: p.steward.change === null ? 'muted' : p.steward.change >= 0 ? 'good' : 'bad', title: p.steward.text, id: 'report-steward',
      text: '📊 Forvalteren ' + (p.steward.change === null ? 'har startet' : (p.steward.change >= 0 ? '+' : '−') + short(Math.abs(p.steward.change))) }));   // fase 94
    if (p.gift) parts.push(h('span', { class: p.gift.skipped ? 'warn' : 'good', id: 'report-gift', title: p.gift.cause,
      text: p.gift.skipped ? '🤝 Gaven ble hoppet over' : '🤝 Gave ' + short(p.gift.amount) + ' til ' + p.gift.cause.toLowerCase() }));   // fase 95
    parts.push(h('span', { class: p.stressTone, text: 'Stress ' + p.stress }));
    parts.forEach(function (x) { box.appendChild(x); });
  }

  // Fase 52: nytt denne måneden (nye faner) øverst, med lenker.
  function renderReportNews(r) {
    var box = $('report-news');
    box.innerHTML = '';
    box.hidden = !r.newTabs.length;
    if (!r.newTabs.length) return;
    box.appendChild(h('strong', { text: '✨ Nytt denne måneden:' }));
    r.newTabs.forEach(function (t, i) {
      var b = h('button', { class: 'link-button', 'data-report-tab': t.tab, text: t.label });
      b.addEventListener('click', function () { closeMonthReport(); goTo(t.tab); });
      if (i) box.appendChild(document.createTextNode(i === r.newTabs.length - 1 ? ' og ' : ', '));
      box.appendChild(b);
    });
  }

  // Fase 52: rådet med tone og knapp, som i «Gjør nå».
  function renderReportAdvice(r) {
    var a = r.adviceItem || { tone: 'neutral', text: r.advice };
    var box = $('report-advice-box');
    box.className = 'advice tone-' + a.tone;
    $('report-advice').textContent = a.text;
    var go = $('report-advice-go');
    go.hidden = !a.action;
    if (!a.action) return;
    go.textContent = a.action.label;
    go.onclick = function () { closeMonthReport(); goTo(a.action.tab, a.action.focus); };
  }

  // Hendelsene gruppert etter område. Er det flere enn fem, vises de fem første og en «Vis alle».
  var REPORT_EVENTS = 5;
  function renderReportEvents(r, all) {
    var box = $('report-events');
    box.innerHTML = '';
    var total = r.groups.reduce(function (s, g) { return s + g.events.length; }, 0);
    if (!total) { box.appendChild(h('p', { class: 'muted', text: 'En rolig måned.' })); return; }
    var left = all ? Infinity : REPORT_EVENTS;
    r.groups.forEach(function (g) {
      if (left <= 0) return;
      var shown = g.events.slice(0, left);
      left -= shown.length;
      box.appendChild(h('h4', { class: 'event-group' }, [h('span', { 'aria-hidden': 'true', text: g.icon }), h('span', { text: ' ' + g.label })]));
      box.appendChild(h('ul', { class: 'report-events' }, shown.map(function (ev) {
        return h('li', { class: ev.type }, [
          h('span', { class: 'ev-sign', 'aria-hidden': 'true', text: ev.type === 'good' ? '▲' : '▼' }),
          h('span', { text: ev.text }),
          ev.count > 1 ? h('span', { class: 'pill ev-count', title: ev.count + ' ganger', text: '×' + ev.count }) : null   // fase 52
        ]);
      })));
    });
    if (!all && total > REPORT_EVENTS) {
      var more = h('button', { class: 'small secondary', id: 'report-more', text: 'Vis alle (' + total + ')' });
      more.addEventListener('click', function () { renderReportEvents(r, true); });
      box.appendChild(more);
    }
  }

  // Lite varsel ved månedsslutt (innstilling «Lite varsel med Åpne»), uten pause.
  function reportToast(state) {
    var r = Advisor.monthReport(state);
    var box = $('toasts');
    if (!r || !box) return;
    var t = h('div', { class: 'toast report-toast ' + (r.mood.tone === 'bad' ? 'bad' : r.mood.tone === 'good' ? 'good' : ''), role: 'status' }, [
      h('span', { text: r.title + ': ' + r.mood.text + ' ' + (r.profit >= 0 ? '+' : '−') + short(Math.abs(r.profit)) }),
      h('button', { class: 'small', text: 'Åpne' })
    ]);
    t.querySelector('button').addEventListener('click', function () { t.remove(); handlers.openReport(); });
    box.appendChild(t);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(function () { t.classList.add('leaving'); }, 9000);
    setTimeout(function () { t.remove(); }, 9500);
  }

  function closeMonthReport() {
    $('month-report').classList.add('hidden');
    reportOpen = false;
    handlers.resumeAfterReport();
  }

  function setSaveStatus(text) { el['save-status'].textContent = text; }

  // Fase 54: lagringen feilet (full eller sperret lagring i nettleseren). Varselet blir stående til det lukkes.
  function saveFailed() {
    var box = $('toasts');
    if (!box || box.querySelector('.save-failed')) return;
    var t = h('div', { class: 'toast bad save-failed', role: 'alert' }, [
      h('span', { text: 'Spillet kunne ikke lagres i denne nettleseren (lagringen kan være full eller sperret). Last ned en kopi så du ikke mister det.' }),
      h('span', { class: 'toast-actions' }, [
        h('button', { class: 'small', 'data-save-failed': 'download', text: 'Last ned lagring' }),
        h('button', { class: 'small ghost', 'data-save-failed': 'close', 'aria-label': 'Lukk', text: '×' })
      ])
    ]);
    t.addEventListener('click', function (e) {
      var b = e.target.closest('[data-save-failed]');
      if (!b) return;
      if (b.dataset.saveFailed === 'download' && window.UISettings) UISettings.exportSave();
      t.remove();
    });
    box.appendChild(t);
  }

  return {
    init: init, render: render, showStart: showStart, setSaveStatus: setSaveStatus, saveFailed: saveFailed, showMonthReport: showMonthReport, reportToast: reportToast, showCatchUp: showCatchUp, hideCatchUp: hideCatchUp,
    restartIntro: restartIntro,   // fase 129
    isUnlocked: isUnlocked, showTab: showTab, activeTab: function () { return activeTab; },
    statusStrip: statusStrip, goTo: goTo, toast: toast, undoToast: undoToast, celebrate: celebrate, renderScore: renderScore, toggleShortcuts: toggleShortcuts,
    // Hjelpefunksjoner som ui-group.js og ui-personal.js bruker (samme som UIKit, pluss showTab).
    helpers: { h: h, fmt: fmt, setList: setList, round1: round1, bar: K.bar, stars: K.stars,
      short: short, trend: trend, lineChart: K.lineChart, showTab: function (t) { showTab(t); } }
  };
})();
