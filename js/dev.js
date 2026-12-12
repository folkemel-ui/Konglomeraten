// Utviklerpanel for testspilling (åpnes med F9 eller fra innstillingene).
// DevTools.apply er ren logikk og kan brukes fra testene. UIDev tegner panelet.
var DevTools = (function () {
  var TABS = ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'];

  // Utfører en handling og returnerer en kort tekst om hva som skjedde.
  function apply(state, action, arg, rand) {
    rand = rand || Math.random;
    state.stats.devUsed = true; // spillet er merket som testet med utviklerverktøy
    var fmt = Engine.formatMoney;
    switch (action) {
      case 'days': {
        var n = Number(arg), ran = 0;
        while (ran < n && !state.gameOver && !state.decisions.length) {
          Engine.tick(state, rand);
          ran++;
        }
        var why = state.gameOver ? ' Spillet er over.' : state.decisions.length ? ' Stoppet: en hendelse krever et valg.' : '';
        return 'Spolte ' + ran + ' dager fram til dag ' + state.day + '.' + why;
      }
      case 'money':
        state.money += Number(arg);
        return 'La til ' + fmt(Number(arg)) + ' i kassa.';
      case 'wealth':
        state.personalWealth += Number(arg);
        return 'La til ' + fmt(Number(arg)) + ' i privat formue.';
      case 'clearBills':
        var count = state.bills.length;
        state.bills = [];
        return 'Fjernet ' + count + ' regninger.';
      case 'raw':
        state.supply.rawStock = Supply.capacity(state);
        return 'Råvarelageret er fullt (' + state.supply.rawStock + ').';
      case 'admin':
        state.adminBacklog = 0;
        return 'Papirarbeidet er à jour.';
      case 'event':
        var ev = Events.EVENTS.filter(function (e) { return e.id === arg; })[0];
        if (!ev) return 'Ukjent hendelse.';
        // Hendelser som trenger noe (ansatte, datterselskaper ...) kan ikke tvinges fram uten det.
        if (ev.when && !ev.when(state)) return 'Hendelsen «' + arg + '» passer ikke nå (mangler f.eks. ansatte eller datterselskaper).';
        Events.trigger(state, arg, rand);
        return 'Utløste hendelsen «' + arg + '».';
      case 'unlock':
        TABS.forEach(function (t) { state.ui.unlocked[t] = state.ui.unlocked[t] || state.day; });
        state.ui.newTabs = {};
        state.ui.hintStep = -1;
        return 'Alle faner er låst opp.';
      case 'subsidiary': {
        var sectors = Object.keys(Config.sectors);
        var markets = Config.markets.map(function (m) { return m.id; });
        var sector = sectors[Math.floor(rand() * sectors.length)];
        var market = markets[Math.floor(rand() * markets.length)];
        state.money += Group.setupCost(sector, market);
        Group.establish(state, sector, market);
        return 'Startet ' + Config.sectors[sector].label.toLowerCase() + ' i ' + World.market(market).name + ' (gratis).';
      }
      case 'ipoReady':
        while (state.subsidiaries.length < Config.stock.minSubsidiaries) apply(state, 'subsidiary', null, rand);
        state.lastMonthProfit = Math.max(state.lastMonthProfit, Math.ceil(Config.stock.minValuation / Config.investor.profitMultiple));
        state.bills.forEach(function (b) { b.overdue = false; });
        return 'Klar for børsnotering (verdi ' + fmt(Engine.valuation(state)) + ').';
      case 'age':
        state.person.startAge += Number(arg);
        state.person.lastBirthday = Math.floor(Personal.age(state));
        return 'Du er nå ' + Math.floor(Personal.age(state)) + ' år.';
      case 'calm':
        state.person.stress = 0;
        state.person.health = 100;
        return 'Stress 0 og full helse.';
      case 'child': {
        var surname = state.person.name.trim().split(/\s+/).pop();
        state.person.children.push({
          id: state.nextId++, name: 'Testbarn ' + surname, birthDay: state.day - Config.person.daysPerYear * 20,
          talent: 3, trainee: false, interest: 'app'
        });
        return 'La til et voksent barn (20 år).';
      }
      default:
        return 'Ukjent handling.';
    }
  }

  return { apply: apply };
})();

// Selve panelet.
var UIDev = (function () {
  var handlers, panel;

  var BUTTONS = [
    { title: 'Tid', items: [['days', 1, '+1 dag'], ['days', 7, '+7 dager'], ['days', 30, '+30 dager'], ['days', 90, '+90 dager'], ['days', 360, '+1 år']] },
    { title: 'Penger', items: [['money', 10000, '+10 k'], ['money', 100000, '+100 k'], ['money', 1000000, '+1 mill.'], ['money', 100000000, '+100 mill.'], ['wealth', 10000000, '+10 mill. privat']] },
    { title: 'Drift', items: [['clearBills', null, 'Fjern regninger'], ['raw', null, 'Fullt lager'], ['admin', null, 'Papirarbeid à jour'], ['unlock', null, 'Lås opp alle faner']] },
    { title: 'Konsern', items: [['subsidiary', null, '+ datterselskap'], ['ipoReady', null, 'Klar for børs']] },
    { title: 'Deg', items: [['age', 10, '+10 år'], ['calm', null, 'Null stress'], ['child', null, '+ voksent barn']] }
  ];

  function $(id) { return document.getElementById(id); }

  function init(hd) {
    handlers = hd;
    var h = UI.helpers.h;
    panel = h('aside', { class: 'dev-panel', id: 'dev-panel', hidden: '', 'aria-label': 'Utviklerpanel' });
    panel.appendChild(h('div', { class: 'card-head' }, [
      h('strong', { text: 'Utviklerpanel' }),
      h('button', { class: 'alert-close', 'data-dev-close': '1', 'aria-label': 'Lukk utviklerpanelet', title: 'Lukk (F9)', text: '×' })
    ]));
    panel.appendChild(h('p', { class: 'muted small', text: 'For testspilling. Spill der panelet er brukt, merkes som testet.' }));
    BUTTONS.forEach(function (group) {
      panel.appendChild(h('div', { class: 'dev-title', text: group.title }));
      panel.appendChild(h('div', { class: 'buttons' }, group.items.map(function (it) {
        return h('button', { class: 'small', 'data-dev': it[0], 'data-arg': it[1] === null ? '' : String(it[1]), text: it[2] });
      })));
    });
    var select = h('select', { id: 'dev-event', 'aria-label': 'Hendelse' });
    Events.EVENTS.forEach(function (e) { select.appendChild(h('option', { value: e.id, text: e.id })); });
    panel.appendChild(h('div', { class: 'dev-title', text: 'Hendelse' }));
    panel.appendChild(h('div', { class: 'buttons' }, [select, h('button', { class: 'small', 'data-dev': 'event', text: 'Utløs' })]));
    panel.appendChild(h('p', { class: 'hint', id: 'dev-status', role: 'status' }));
    document.body.appendChild(panel);

    panel.addEventListener('click', function (e) {
      if (e.target.closest('[data-dev-close]')) { toggle(false); return; }
      var b = e.target.closest('[data-dev]');
      if (!b) return;
      var arg = b.dataset.dev === 'event' ? $('dev-event').value : b.dataset.arg;
      var msg = handlers.dev(b.dataset.dev, arg);
      $('dev-status').textContent = msg || '';
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'F9') { e.preventDefault(); toggle(); }
    });
  }

  // Fase 129: første gang i et spill som ikke er merket, spør først at spillet blir merket som testet.
  function toggle(show, forState) {   // forState: spillet det gjelder (testene), ellers spillet som spilles
    if (!panel) return;
    var open = show === undefined ? panel.hidden : !!show;
    if (!open) { panel.hidden = true; return; }
    var state = forState || (handlers && handlers.currentState ? handlers.currentState() : null);
    if (state && !state.gameOver && !(state.stats && state.stats.devUsed) && !(state.ui && state.ui.devAsked)) {
      UIKit.ask('Åpne utviklerpanelet? Bruker du et av verktøyene, blir spillet merket som testet i dynastitavla.',
        { title: 'Utviklerpanel', ok: 'Åpne panelet' }, function () { state.ui.devAsked = true; panel.hidden = false; });
      return;
    }
    panel.hidden = false;
  }

  return { init: init, toggle: toggle };
})();
