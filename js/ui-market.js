// Marked og forsyning: forsyningskjede, konkurrenter og markedsføring.
var UIMarket = (function () {
  var K = UIKit, $ = K.$, h = K.h, fmt = K.fmt, short = K.short, trend = K.trend, round1 = K.round1;
  var setList = K.setList, bar = K.bar, stars = K.stars, pct = K.pct;
  var lineChart = K.lineChart, monthChart = K.monthChart;
  var el = {}, handlers = {}, lastState = null;
  function isUnlocked(state, tab) { return UI.isUnlocked(state, tab); }
  function showTab(tab) { UI.showTab(tab); }
  function grab(ids) { ids.forEach(function (id) { el[id] = $(id); }); }

  function init(hd) {
    handlers = hd;
    grab(['supply-facts', 'raw-bar', 'storage', 'orders', 'auto-order', 'auto-hint', 'cover-days', 'order-qty',
      'suppliers', 'market-summary', 'competitors', 'brand-facts', 'channels', 'contract', 'products', 'research-status']);
    el.products.addEventListener('click', function (e) {
      var b = e.target.closest('[data-research]');
      if (b) handlers.research(b.dataset.research);
    });
    el.contract.addEventListener('click', function (e) {
      var b = e.target.closest('[data-contract]');
      if (!b) return;
      if (b.dataset.contract === 'cancel') {
        if (confirm('Si opp avtalen? Det koster ' + b.dataset.fee + '.')) handlers.cancelContract();
      } else {
        handlers.signContract(b.dataset.contract);
      }
    });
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
    el.channels.addEventListener('click', function (e) {
      var b = e.target.closest('[data-campaign]');
      if (b) handlers.startCampaign(b.dataset.campaign);
    });
  }

  function render(state) {
    lastState = state;
    renderSupply(state);
    renderContract(state);
    renderProducts(state);
    renderCompetitors(state);
    renderMarketing(state);
  }

  function renderSupply(state) {
    var b = Engine.industry(state);
    var sp = state.supply;
    var cap = Supply.capacity(state);
    var transit = Supply.inTransit(state);
    var days = Supply.daysLeft(state);
    setList(el['supply-facts'], [
      ['Råvarer på lager (' + b.rawLabel + ')', sp.rawStock + ' / ' + cap + ' ' + b.unit],
      ['Kvalitet på lageret', qualityText(Math.round(Supply.quality(state) * 100) / 100), Supply.quality(state) < 0.97 ? 'warn' : ''],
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
    el['auto-order'].disabled = Manager.has(state);   // daglig leder styrer innkjøpet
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
        h('td', { class: (s.quality || 1) > 1 ? 'good' : (s.quality || 1) < 1 ? 'warn' : '', text: qualityText(s.quality || 1),
          title: 'Kvalitet påvirker hvor mange kunder du får' }),
        h('td', { text: s.leadDays + ' d' }),
        h('td', { text: Math.round(s.reliability * 100) + ' %' }),
        h('td', { text: s.minOrder }),
        h('td', { text: s.creditDays ? s.creditDays + ' d kreditt' : 'Forskudd' }),
        h('td', null, [h('div', { class: 'actions' }, [useBtn, orderBtn])])
      ]));
    });
    K.labelCells(el.suppliers.closest('table'));
  }

  function qualityText(q) {
    var label = q >= 1.05 ? 'Høy' : q <= 0.95 ? 'Lav' : 'Vanlig';
    return label + (q === 1 ? '' : ' (' + (q > 1 ? '+' : '−') + Math.round(Math.abs(q - 1) * 100) + ' %)');
  }

  function renderContract(state) {
    var b = Engine.industry(state), k = state.supply.contract, c = Config.supply.contract;
    var box = el.contract;
    box.innerHTML = '';
    if (k) {
      var s = Supply.supplier(state, k.supplierId);
      var fee = Supply.cancelFee(state);
      box.appendChild(h('div', { class: 'channel running' }, [
        h('strong', { text: s.name }),
        h('button', { class: 'small secondary', 'data-contract': 'cancel', 'data-fee': fmt(fee), text: 'Si opp (' + fmt(fee) + ')' }),
        h('span', { class: 'meta', text: k.qty + ' ' + b.unit + ' hver uke à ' + fmt(k.unitPrice) + ' · ' +
          Math.max(0, k.untilDay - state.day) + ' dager igjen · neste levering om ' + Math.max(0, k.nextDay - state.day) + ' d' })
      ]));
      return;
    }
    var qty = Supply.contractWeeklyQty(state);
    box.appendChild(h('p', { class: 'muted small', text: 'Avtal faste leveranser på ' + qty + ' ' + b.unit + ' hver uke i ' + c.days +
      ' dager: ' + Math.round(c.discount * 100) + ' % billigere og mer pålitelig. Du betaler for hele mengden, også det som ikke får plass. ' +
      'Å si opp koster ' + Math.round(c.cancelShare * 100) + ' % av resten.' }));
    var row = h('div', { class: 'buttons' });
    Supply.list(state).forEach(function (s) {
      var btn = h('button', { class: 'small', 'data-contract': s.id,
        text: s.name + ' · ' + fmt(Supply.contractUnitPrice(state, s.id) * qty) + '/uke' });
      var problem = Supply.contractProblem(state, s.id, qty);
      if (problem) { btn.disabled = true; btn.title = problem; }
      row.appendChild(btn);
    });
    box.appendChild(row);
  }

  // Produktutvikling: ett prosjekt om gangen, produktene i rekkefølge og kvalitet i nivåer.
  var productsKey = null;
  function renderProducts(state) {
    var r = state.research, c = r.current;
    var key = (c ? c.id + c.daysLeft : '') + '|' + Object.keys(r.done).join() + '|' + r.qualityLevel + '|' +
      Products.list(state).map(function (p) { return Products.problem(state, p.id) ? 0 : 1; }).join('') + (Products.problem(state, 'quality') ? 0 : 1);
    if (key === productsKey) return;
    productsKey = key;
    var done = Object.keys(r.done).length;
    el['research-status'].textContent = c
      ? 'Utvikler ' + Products.label(state, c.id).toLowerCase() + ': ' + c.daysLeft + ' av ' + c.days + ' dager igjen.'
      : 'Utvikle nye produkter for flere kunder, eller bedre kvalitet. Ett prosjekt om gangen. Lansert: ' + done + ' av ' +
        Products.list(state).length + ', kvalitetsnivå ' + r.qualityLevel + ' av ' + Config.products.qualityMaxLevel + '.';
    el.products.innerHTML = '';
    var rows = Products.list(state).map(function (p) {
      return { id: p.id, icon: p.icon, label: p.label, cost: p.cost, days: p.days, meta: Products.effectText(p) + ' · ' + p.days + ' dager · ' + p.text,
        done: Products.has(state, p.id) };
    });
    var maxQ = r.qualityLevel >= Config.products.qualityMaxLevel;
    rows.push({ id: 'quality', label: 'Bedre kvalitet (nivå ' + Math.min(r.qualityLevel + 1, Config.products.qualityMaxLevel) + ')',
      cost: Products.qualityCost(state), days: Config.products.qualityDays, done: maxQ,
      meta: '+' + Math.round(Config.products.qualityStep * 100) + ' % kunder · ' + Config.products.qualityDays + ' dager · kan gjøres ' +
        Config.products.qualityMaxLevel + ' ganger' });
    rows.forEach(function (row) {
      var running = c && c.id === row.id;
      var btn = row.done ? K.pill('Lansert')
        : running ? K.pill(c.daysLeft + ' d igjen')
        : h('button', { class: 'small', 'data-research': row.id, text: fmt(row.cost) });
      var why = !row.done && !running ? Products.problem(state, row.id) : null;
      if (why) { btn.disabled = true; btn.title = why; }
      el.products.appendChild(h('div', { class: 'channel' + (row.done || running ? ' running' : '') }, [
        K.titled(row.label, row.icon || (row.id === 'quality' ? '⭐' : '')), btn, h('span', { class: 'meta', text: row.meta })
      ]));
    });
  }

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
      if (c.strategy === 'holding' || (c.rivalry || 0) >= Config.competitors.rivalryTakeover) status.push('Kan prøve å kjøpe deg opp');
      var priceDiff = c.price - state.business.price;
      var pers = c.leader ? Competitors.personality(c) : null;
      var quote = c.quote && state.day - c.quote.day <= 60 ? c.quote : null;
      el.competitors.appendChild(h('div', { class: 'competitor' }, [
        h('h3', { text: c.name }),
        h('span', { class: 'tag', text: st.label }),
        c.leader ? h('div', { class: 'rival-leader' }, [
          h('span', { class: 'rival-face', 'aria-hidden': 'true', text: c.leader.face }),
          h('div', null, [
            h('strong', { text: c.leader.name }),
            h('div', { class: 'meta', title: pers.text, text: 'Sjef · ' + pers.label + ' – ' + pers.text.toLowerCase() })
          ])
        ]) : null,
        quote ? h('blockquote', { class: 'rival-quote', text: '«' + quote.text + '»' }) : null,
        c.leader ? h('div', { class: 'rival-meter' }, [
          h('span', { class: 'small', text: 'Rivalisering' }),
          bar(c.rivalry, c.rivalry >= 70 ? 'bad' : c.rivalry >= 40 ? 'warn' : '')
        ]) : null,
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
        ? K.pill(running.daysLeft + ' d igjen')
        : h('button', { class: 'small', 'data-campaign': ch.id, text: fmt(Marketing.cost(state, ch.id)) });
      if (!running && !Marketing.canStart(state, ch.id)) btn.disabled = true;
      el.channels.appendChild(h('div', { class: 'channel' + (running ? ' running' : '') }, [
        h('strong', { text: ch.label }),
        btn,
        h('span', { class: 'meta', text: effects.join(' · ') })
      ]));
    });
  }

  return { init: init, render: render };
})();
