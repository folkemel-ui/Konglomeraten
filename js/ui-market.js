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
      'suppliers', 'market-summary', 'competitors', 'brand-facts', 'channels', 'programs', 'contract', 'products', 'research-status']);
    el.products.addEventListener('click', function (e) {
      var b = e.target.closest('[data-research]');
      if (b) handlers.research(b.dataset.research);
    });
    el.contract.addEventListener('click', function (e) {
      var b = e.target.closest('[data-contract]');
      if (!b) return;
      if (b.dataset.contract === 'cancel') {
        handlers.cancelContract();   // kan angres (fase 25)
      } else {
        handlers.signContract(b.dataset.contract);
      }
    });
    el.suppliers.addEventListener('click', function (e) {
      var o = e.target.closest('[data-order]');
      if (o) handlers.order(o.dataset.order, Number(o.dataset.qty));
      var s = e.target.closest('[data-supplier]');
      if (s) handlers.setSupplier(s.dataset.supplier);
      var buy = e.target.closest('[data-buy-supplier]');
      if (buy) UIKit.ask('Kjøpe ' + buy.dataset.name + ' for ' + buy.dataset.price + '?', { title: 'Kjøpe leverandøren', ok: 'Kjøp' }, function () { handlers.buySupplier(buy.dataset.buySupplier); });
      var sell = e.target.closest('[data-sell-supplier]');
      if (sell) UIKit.ask('Selge ' + sell.dataset.name + ' for ' + sell.dataset.price + '? Du mister rabatten og den sikre leveransen.', { title: 'Selge leverandøren', ok: 'Selg', danger: true }, function () { handlers.sellSupplier(sell.dataset.sellSupplier); });
    });
    el.storage.addEventListener('click', function (e) {
      if (e.target.closest('[data-storage]')) handlers.upgradeStorage();   // kan angres (fase 25)
    });
    el['auto-order'].addEventListener('change', function () { handlers.setAuto(el['auto-order'].checked); });
    document.querySelectorAll('[data-cover]').forEach(function (btn) {
      btn.addEventListener('click', function () { handlers.stepCover(Number(btn.dataset.cover)); });
    });
    el['order-qty'].addEventListener('input', function () { if (lastState) renderSupply(lastState); });
    el.programs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-program]');
      if (!b) return;
      handlers.setProgram(b.dataset.program, b.dataset.on === '1');
    });
    el.channels.addEventListener('click', function (e) {
      var b = e.target.closest('[data-campaign]');
      if (!b || !lastState) return;
      // Fase 43: uten varer til flere kunder går kampanjepengene til kunder som går tomhendt.
      var est = Marketing.campaignEstimate(lastState, b.dataset.campaign);
      if (est.noRoom) {
        UIKit.ask('Du har ikke varer til flere kunder nå. Kampanjen gir ca. ' + Math.round(est.customers) + ' flere kunder om dagen, men de går tomhendt. ' +
          'det trekker ned kundetilfredsheten og omdømmet. Gi flere timer til produksjonen først, eller start likevel.',
          { title: 'Ingen varer til flere kunder', ok: 'Start likevel', cancel: 'Avbryt' }, function () { handlers.startCampaign(b.dataset.campaign); });
        return;
      }
      handlers.startCampaign(b.dataset.campaign);
    });
    // Fase 43: lenker fra kundetilfredsheten dit du fikser det som trekker ned
    $('satisfaction').addEventListener('click', function (e) {
      var g = e.target.closest('[data-sat-go]');
      if (g) UI.goTo(g.dataset.satGo, g.dataset.satFocus);
      // Fase 68: svar på en anmeldelse
      var r = e.target.closest('[data-reply]');
      if (r && !r.disabled) handlers.replyReview(Number(r.dataset.index), r.dataset.reply);
    });
  }

  function render(state) {
    lastState = state;
    renderSupply(state);
    renderContract(state);
    renderProducts(state);
    renderCompetitors(state);
    renderMarketing(state);
    renderSatisfaction(state);
  }

  // Fase 36: kundetilfredshet og ukentlige anmeldelser.
  var satKey = null;
  var SAT_PARTS = [['price', 'Pris'], ['shelves', 'Fulle hyller'], ['quality', 'Kvalitet'], ['products', 'Nye produkter'], ['admin', 'Papirarbeid']];
  // Fase 43: hvor du fikser hver del (fane, mål, knappetekst)
  var SAT_FIX = {
    price: ['drift', 'price', 'Til prisen'], shelves: ['drift', 'hours-row-production', 'Til produksjonen'],
    quality: ['marked', 'suppliers', 'Til leverandørene'], products: ['marked', 'products', 'Til produktutvikling'],
    admin: ['drift', 'hours-row-admin', 'Til timene']
  };
  function starRow(n) { n = Math.round(n); return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n); }
  function renderSatisfaction(state) {
    var s = state.satisfaction;
    if (!s) return;
    var p = s.parts || {};
    var key = [Math.round(s.value), Math.round(s.target || 0), s.reviews.length ? s.reviews[0].day : '', s.reviews.map(function (r) { return r.reply || ''; }).join(','), state.day, Math.round(state.money / 1000),
      SAT_PARTS.map(function (x) { return Math.round(p[x[0]] || 0); }).join(',')].join('|');
    if (key === satKey) return;
    satKey = key;
    var v = Math.round(s.value), tgt = Math.round(s.target === undefined ? s.value : s.target), avg = Satisfaction.average(state);
    $('satisfaction-summary').textContent = v + ' av 100' + (avg ? ' · ' + String(Math.round(avg * 10) / 10).replace('.', ',') + ' stjerner i snitt' : '') +
      (Math.abs(tgt - v) >= 2 ? ' · på vei ' + (tgt > v ? 'opp' : 'ned') + ' mot ' + tgt : '');
    var box = $('satisfaction');
    box.innerHTML = '';
    var tone = v >= 70 ? 'good' : v >= 50 ? 'warn' : 'bad';
    var meter = h('div', { class: 'sat-meter ' + tone, role: 'img', 'aria-label': 'Tilfredshet ' + v + ' av 100' }, [h('span')]);
    meter.firstChild.style.width = v + '%';
    var df = Satisfaction.demandFactor(state) - 1;
    box.appendChild(h('div', { class: 'sat-top' }, [
      h('strong', { class: 'sat-value ' + tone, text: String(v) }), meter,
      h('span', { class: 'muted small', text: 'Kunder: ' + (Math.abs(df) < 0.0005 ? '±0' : (df > 0 ? '+' : '−') + String(Math.round(Math.abs(df) * 1000) / 10).replace('.', ',')) + ' %' })
    ]));
    var parts = h('ul', { class: 'sat-parts' });
    SAT_PARTS.forEach(function (x) {
      var n = Math.round(p[x[0]] || 0);
      var fix = n < 0 && SAT_FIX[x[0]] && UI.isUnlocked(state, SAT_FIX[x[0]][0]) ? SAT_FIX[x[0]] : null;
      var label = x[0] === 'shelves' ? Engine.shortage(state).label : x[1];   // fase 117: «Nok kapasitet» i appen
      parts.appendChild(h('li', { class: n > 0 ? 'good' : n < 0 ? 'bad' : 'muted' }, [h('span', { text: label }), h('strong', { text: n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0' }),
        fix ? h('button', { type: 'button', class: 'small ghost', 'data-sat-go': fix[0], 'data-sat-focus': fix[1], text: fix[2] + ' →' }) : null]));
    });
    box.appendChild(parts);
    if (s.reviews.length) {
      box.appendChild(h('h3', { class: 'section-title', text: 'Siste anmeldelser' }));
      box.appendChild(h('ul', { class: 'sat-reviews' }, s.reviews.slice(0, 4).map(function (r) {
        return h('li', null, [
          h('span', { class: 'sat-stars s' + r.stars, 'aria-label': r.stars + ' av 5 stjerner', text: starRow(r.stars) }),
          h('span', { class: 'sat-text', text: '«' + r.text + '»' }),
          h('span', { class: 'muted small', text: r.who + ' · ' + Engine.dateText(r.day) }),
          replyRow(state, s, r)
        ]);
      })));
      var open = Satisfaction.openReviews(state);
      if (open) box.appendChild(h('p', { class: 'muted small', text: 'Svar på dårlige anmeldelser innen ' + Config.satisfaction.replyDays + ' dager: en unnskyldning hjelper litt, kompensasjon mer, og å ignorere dem koster litt omdømme.' }));
    }
  }

  // Fase 68: knappene under en dårlig anmeldelse, eller hva du svarte.
  var REPLY_DONE = { sorry: '✓ Du ba om unnskyldning', compensate: '✓ Du ga kompensasjon', ignore: 'Ignorert' };
  function replyRow(state, s, r) {
    var h = UIKit.h, i = s.reviews.indexOf(r);
    if (r.reply) return h('span', { class: 'small sat-replied ' + (r.reply === 'ignore' ? 'muted' : 'good'), text: REPLY_DONE[r.reply] });
    if (!Satisfaction.canReply(state, r)) return null;
    var reps = Config.satisfaction.replies;
    return h('div', { class: 'sat-reply', id: 'sat-reply-' + i }, Object.keys(reps).map(function (k) {
      var cost = Satisfaction.replyCost(state, k), prob = Satisfaction.replyProblem(state, i, k);
      var b = h('button', { type: 'button', class: 'small ' + (k === 'ignore' ? 'ghost' : 'secondary'), 'data-reply': k, 'data-index': String(i),
        title: (reps[k].sat ? 'Tilfredshet +' + String(reps[k].sat).replace('.', ',') + ' · ' : '') + 'omdømme ' + (reps[k].rep > 0 ? '+' : '−') + String(Math.abs(reps[k].rep)).replace('.', ','),
        text: reps[k].label + (cost ? ' (' + UIKit.fmt(cost) + ')' : '') });
      if (prob) { b.disabled = true; b.title = prob; }
      return b;
    }));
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

    renderSuppliers(state);
  }

  // Fase 20: leverandørene som valgkort – pris, kvalitet, levering og pålitelighet som små stolper, og den beste markert.
  var suppliersKey = null;
  var SUP_BADGES = [
    { icon: '💰', label: 'Billigst', test: function (r) { return r.isCheapest; } },
    { icon: '⭐', label: 'Best kvalitet', test: function (r) { return r.isBestQ; } },
    { icon: '⚡', label: 'Raskest', test: function (r) { return r.isFastest; } },
    { icon: '🛡️', label: 'Mest pålitelig', test: function (r) { return r.isReliable; } }
  ];
  function renderSuppliers(state) {
    var sp = state.supply, list = Supply.list(state);
    var qtyInput = Number(el['order-qty'].value);
    var rows = list.map(function (s) {
      var qty = qtyInput > 0 ? qtyInput : Supply.suggestedQty(state, s.id);
      return { s: s, price: Supply.price(state, s.id), q: s.quality || 1, available: Supply.isAvailable(state, s.id), qty: qty,
        problem: Supply.orderProblem(state, s.id, qty), owned: Supply.owns(state, s.id),
        showBuy: Supply.showBuy(state, s.id), buyProblem: Supply.buyProblem(state, s.id) };
    });
    var key = JSON.stringify([sp.supplierId, rows.map(function (r) { return [r.price, r.available, r.qty, r.problem, r.owned, r.showBuy, r.buyProblem]; }), sp.unavailable]);
    if (key === suppliersKey && el.suppliers.children.length) return;
    suppliersKey = key;
    var minPrice = Math.min.apply(null, rows.map(function (r) { return r.price; }));
    var maxQ = Math.max.apply(null, rows.map(function (r) { return r.q; }));
    var minLead = Math.min.apply(null, rows.map(function (r) { return r.s.leadDays; }));
    var maxRel = Math.max.apply(null, rows.map(function (r) { return r.s.reliability; }));
    rows.forEach(function (r) {
      r.isCheapest = r.price === minPrice; r.isBestQ = r.q === maxQ; r.isFastest = r.s.leadDays === minLead; r.isReliable = r.s.reliability === maxRel;
    });
    el.suppliers.innerHTML = '';
    // Fase 23: kjøp leverandøren (vises når du har råd til halve prisen) eller selg den igjen.
    function ownBtn(r) {
      if (r.owned) {
        var got = Supply.sellPrice(state, r.s.id);
        return h('button', { class: 'small secondary', 'data-sell-supplier': r.s.id, 'data-name': r.s.name, 'data-price': fmt(got), text: 'Selg (' + short(got) + ')' });
      }
      if (!r.showBuy) return null;
      var cost = Supply.buyPrice(state, r.s.id);
      var b = h('button', { class: 'small secondary', 'data-buy-supplier': r.s.id, 'data-name': r.s.name, 'data-price': fmt(cost),
        text: 'Kjøp (' + short(cost) + ')', 'aria-label': 'Kjøp leverandøren for ' + fmt(cost),
        title: r.buyProblem || 'Kjøp leverandøren: råvarene blir ' + Math.round(Config.supply.buyout.discount * 100) + ' % billigere, leveransene kommer alltid fram, og den tjener penger på andre kunder.' });
      if (r.buyProblem) b.disabled = true;
      return b;
    }
    // Fase 34: én rad per leverandør (tabell, kort på mobil). Kjøp/salg av leverandøren ligger bak «⋯».
    var tbody = h('tbody');
    var table = h('table', { class: 'subs supplier-table' }, [
      h('thead', null, [h('tr', null, ['Leverandør', 'Pris', 'Kvalitet', 'Levering', 'Pålitelig', ''].map(function (t) { return h('th', { text: t }); }))]),
      tbody
    ]);
    rows.forEach(function (r) {
      var s = r.s, chosen = s.id === sp.supplierId;
      var rel = r.owned ? Math.max(s.reliability, Config.supply.buyout.reliability) : s.reliability;
      // Fase 43: merkene er små ikoner med forklaring (tegnforklaring under tabellen), så raden ikke blir høy
      var best = [];
      SUP_BADGES.forEach(function (bd) {
        if (bd.test(r, s)) { var bg = K.iconBox(bd.icon, 'sup-badge'); bg.setAttribute('role', 'img'); bg.removeAttribute('aria-hidden'); bg.title = bd.label; bg.setAttribute('aria-label', bd.label); best.push(bg); }
      });
      if (r.owned) best.unshift(K.pill('🏭 Din egen', 'good'));
      // Fase 25: én hovedknapp – bestillingen hos leverandøren du har valgt.
      var orderBtn = h('button', { class: 'small' + (chosen ? ' primary' : ''), 'data-order': s.id, 'data-qty': r.qty,
        text: 'Bestill ' + r.qty + ' (' + short(r.qty * r.price) + ')', title: r.problem || fmt(r.qty * r.price) });
      if (r.problem || r.qty <= 0) orderBtn.disabled = true;
      var useBtn = chosen ? K.pill('✓ Valgt', 'good') : h('button', { class: 'small secondary', 'data-supplier': s.id, text: 'Velg' });
      // Verdien med en kort stolpe under (lengre = bedre), farget grønt for den beste.
      function stat(value, pctFull, cls, title) {
        return h('td', { class: 'sup-cell', title: title || '' }, [h('span', { class: 'sup-v ' + (cls === 'good' ? 'good' : ''), text: value }), bar(pctFull, cls || 'good', title || value)]);
      }
      var tags = r.available ? best : [K.pill('Stengt ' + (sp.unavailable[s.id] - state.day) + ' d', 'bad')];
      tbody.appendChild(h('tr', { class: 'supplier-row' + (chosen ? ' chosen' : '') + (r.available ? '' : ' unavailable') }, [
        h('td', null, [
          h('div', { class: 'sup-name' }, [h('strong', { text: s.name })].concat(tags)),
          h('div', { class: 'meta', text: 'Minst ' + s.minOrder + ' per bestilling · ' + (s.creditDays ? s.creditDays + ' dager kreditt' : 'betales på forskudd') +
            (r.owned ? ' · du eier den: ' + Math.round(Config.supply.buyout.discount * 100) + ' % billigere, leverer alltid, tjener ' +
              fmt(Math.round(sp.owned[s.id].paid * Config.supply.buyout.profitPerMonth)) + '/mnd' : '') })
        ]),
        stat(fmt(r.price), minPrice / r.price * 100, r.price === minPrice ? 'good' : 'warn', 'Pris per enhet (kortere stolpe = dyrere)'),
        stat(qualityText(r.q), Math.max(5, Math.min(100, (r.q - 0.8) / 0.35 * 100)), r.q === maxQ ? 'good' : r.q < 1 ? 'warn' : '',
          'Kvalitet påvirker hvor mange kunder du får'),
        stat(s.leadDays + ' d', minLead / s.leadDays * 100, s.leadDays === minLead ? 'good' : 'warn', 'Leveringstid (kortere stolpe = tregere)'),
        stat(Math.round(rel * 100) + ' %', rel * 100, rel >= 0.9 ? 'good' : 'warn', 'Hvor ofte leveransen kommer fram'),
        h('td', null, [h('div', { class: 'actions' }, [orderBtn, useBtn, K.moreMenu('supplier-' + s.id, [ownBtn(r)], 'Kjøp eller selg leverandøren')])])
      ]));
    });
    el.suppliers.appendChild(table);
    el.suppliers.appendChild(h('p', { class: 'sup-legend muted small' }, SUP_BADGES.map(function (bd) {
      return h('span', null, [K.iconBox(bd.icon, 'sup-badge'), document.createTextNode(' ' + bd.label.toLowerCase())]);
    })));
    K.labelCells(table);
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
        UIKit.moreMenu('contract', [h('button', { class: 'small secondary danger', 'data-contract': 'cancel', 'data-fee': fmt(fee), text: 'Si opp (' + fmt(fee) + ')' })]),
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
      var save = Supply.contractSaving(state, s.id, qty);   // fase 43: hva du sparer mot vanlige bestillinger
      var btn = h('button', { class: 'small', 'data-contract': s.id,
        text: s.name + ' · ' + fmt(Supply.contractUnitPrice(state, s.id) * qty) + '/uke · sparer ' + fmt(save) + '/uke',
        'aria-label': 'Fast avtale med ' + s.name + ': ' + fmt(Supply.contractUnitPrice(state, s.id) * qty) + ' per uke, sparer ca. ' + fmt(save) + ' per uke mot vanlige bestillinger' });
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
      Products.list(state).map(function (p) { return Products.problem(state, p.id) ? 0 : 1; }).join('') + (Products.problem(state, 'quality') ? 0 : 1) +
      '|' + Math.floor(state.money / 100) + '|' + state.industry;   // fase 43: «mangler X kr» følger kassa
    if (key === productsKey) return;
    productsKey = key;
    var done = Object.keys(r.done).length;
    // Tallet øverst: hvor langt du har kommet, og hva som utvikles nå.
    el['research-status'].textContent = 'Lansert ' + done + ' av ' + Products.list(state).length + ' · kvalitetsnivå ' +
      r.qualityLevel + ' av ' + Config.products.qualityMaxLevel +
      (c ? ' · utvikler ' + Products.label(state, c.id).toLowerCase() + ' (' + c.daysLeft + ' d igjen)' : '');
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
      // Fase 43: hvor mye som mangler, ikke bare prisen
      if (why === 'Ikke nok penger') { btn.textContent = fmt(row.cost) + ' · mangler ' + fmt(row.cost - state.money); btn.title = 'Du mangler ' + fmt(row.cost - state.money); }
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
      el.competitors.dataset.count = String(comps.length);   // fase 43: få konkurrenter fyller bredden
      el.competitors.appendChild(h('div', { class: 'competitor' }, [
        h('h3', { text: c.name }),
        h('span', { class: 'tag', text: st.label }),
        c.leader ? h('div', { class: 'rival-leader' }, [
          h('span', { class: 'rival-face', 'aria-hidden': 'true', text: c.leader.face }),
          h('div', null, [
            h('strong', { text: c.leader.name }),
            h('div', { class: 'meta', title: pers.text, text: 'Sjef · ' + pers.label + ': ' + pers.text.toLowerCase() })
          ])
        ]) : null,
        quote ? h('blockquote', { class: 'rival-quote', text: '«' + quote.text + '»' }) : null,
        c.leader ? h('div', { class: 'rival-meter', title: 'Hvor mye ' + c.leader.name + ' vil ta deg. Stiger når du tar kundene deres, kutter prisen eller kjører kampanjer; synker sakte av seg selv. ' +
          'Høy rivalisering gir priskrig og motangrep' + (c.strategy === 'holding' ? ', og fra ' + Config.competitors.rivalryTakeover + ' kan de prøve å kjøpe deg' : '') + '.' }, [
          h('span', { class: 'small', text: 'Rivalisering ' + Math.round(c.rivalry) + ' / 100' + (c.rivalry >= 70 ? ', høy' : c.rivalry >= 40 ? ', merkbar' : ', lav') }),
          bar(c.rivalry, c.rivalry >= 70 ? 'bad' : c.rivalry >= 40 ? 'warn' : '')
        ]) : null,
        h('dl', null, [
          h('dt', { text: 'Pris' }),
          h('dd', { class: priceDiff < 0 ? 'bad' : '', text: fmt(c.price) + ' (' + (priceDiff >= 0 ? '+' : '−') + fmt(Math.abs(priceDiff)) + ')' }),
          h('dt', { text: 'Omdømme' }), h('dd', { text: Math.round(c.reputation) }),
          h('dt', { text: 'Størrelse' }), h('dd', { title: 'Størrelse ' + round1(c.size) + ' (0,3–' + Config.competitors.maxSize + ')', text: Competitors.sizeLabel(c) }),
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
    renderPrograms(state);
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
        h('span', { class: 'meta', text: effects.join(' · ') }),
        running ? null : estimateLine(Marketing.campaignEstimate(state, ch.id), 'på ' + ch.days + ' dager')
      ]));
    });
  }

  // Fase 22: faste programmer med effekt som bygger seg opp.
  var programsKey = null;
  function renderPrograms(state) {
    var list = Config.marketing.programs;
    var key = list.map(function (p) {
      var x = state.programs[p.id];
      return p.id + (x && x.on ? 1 : 0) + ':' + Math.round(Marketing.programLevel(state, p.id) * 50) + (Marketing.programProblem(state, p.id) ? 0 : 1) + Marketing.programMonthly(state, p.id);
    }).join() + '|' + Math.round(Club.members(state)) + '/' + (state.club ? state.club.cap : 0) + '/' + Club.monthlyVisits(state) +
      '/' + (state.club && state.club.hist ? state.club.hist.length + ':' + Math.round(Club.recent(state).net) + ':' + Math.round(Club.emptyLoss(state) * 2) : '') +   // fase 78
      '|' + Math.round(Math.max(0, Engine.capacity(state) - Engine.expectedDemand(state))) + '|' + state.business.price;   // fase 43: anslaget
    if (key === programsKey) return;
    programsKey = key;
    el.programs.innerHTML = '';
    list.forEach(function (p) {
      var x = state.programs[p.id], on = !!(x && x.on), lv = Marketing.programLevel(state, p.id);
      var price = p.revenueShare ? Math.round(p.revenueShare * 100) + ' % av salget' : fmt(Marketing.programMonthly(state, p.id)) + '/mnd';
      var btn = on
        ? h('button', { class: 'small secondary', 'data-program': p.id, 'data-on': '0', 'data-name': p.label, text: 'Stopp' })
        : h('button', { class: 'small', 'data-program': p.id, 'data-on': '1', 'aria-label': 'Start ' + p.label + ' for ' + price, text: 'Start · ' + price });
      var why = !on ? Marketing.programProblem(state, p.id) : null;
      if (why) { btn.disabled = true; btn.title = why; }
      var effects = p.demand ? ['opptil +' + Math.round(p.demand * 100) + ' % kunder'] : [];
      if (p.reputation) effects.push('omdømmet stiger');
      if (p.protection) effects.push('konkurrentene tar færre kunder');
      var now = (lv > 0.005 ? ' · nå ' + Math.round(lv * 100) + ' % av full effekt' + (on ? '' : ' (faller)') : '') + (on ? ' · koster ' + price : '');
      var club = p.id === 'lojalitet' ? clubLine(state, on) : null;
      var est = !on ? Marketing.programEstimate(state, p.id) : null;
      el.programs.appendChild(h('div', { class: 'channel' + (on ? ' running' : '') }, [
        K.titled(p.label, p.icon), btn,
        club,
        h('span', { class: 'meta', text: effects.join(' · ') + (effects.length ? now : now.replace(/^ · /, '')) + (effects.length || now ? '. ' : '') + p.text }),
        est ? estimateLine(est, 'per måned ved full effekt') : null,
        K.bar(lv * 100, on ? 'good' : '', Math.round(lv * 100) + ' % av full effekt')
      ].filter(Boolean)));
    });
  }

  // Fase 43: anslag ut fra dagens kunder og fortjeneste per salg.
  function estimateLine(e, period) {
    var txt, cls;
    if (e.noRoom) {
      txt = '⚠ +' + Math.round(e.customers) + ' kunder om dagen, men ingen varer til dem';
      cls = 'bad';
    } else {
      var pays = e.cost === null || e.cost === undefined ? null : e.profit >= e.cost;
      txt = '+' + Math.max(1, Math.round(e.sellable)) + ' kunder om dagen' +
        (e.sellable + 0.5 < e.customers ? ' (varer til ' + Math.round(e.sellable) + ' av ' + Math.round(e.customers) + ')' : '') +
        ' · ' + (e.profit >= 0 ? '+' : '−') + fmt(Math.abs(e.profit)) + ' ' + period +
        (pays === null ? '' : pays ? ', mer enn den koster' : ', mindre enn den koster');
      cls = pays === false ? 'warn' : 'good';
    }
    return h('span', { class: 'meta estimate ' + cls, text: txt });
  }

  // Fase 32: medlemmene i kundeklubben. Fase 78: inn og ut siste 30 dager, minigraf og besøk per måned i hele tall.
  function clubLine(state, on) {
    var cl = state.club, n = Math.round(Club.members(state));
    if (!n && !on) return null;
    var visits = Club.monthlyVisits(state), r = Club.recent(state), lost = Club.emptyLoss(state);
    var joined = Math.round(r.joined), left = Math.round(r.left);
    var trend = r.days ? (joined || left ? '+' + Engine.num(joined) + ' inn · −' + Engine.num(left) + ' ut siste ' + (r.days >= Config.club.days ? Config.club.days : r.days) + ' dager' : 'ingen inn eller ut ennå') : '';
    var dir = joined > left ? 'good' : left > joined ? 'bad' : '';
    var hist = (cl && cl.hist || []).slice();
    return h('div', { class: 'club-box', id: 'club-box' }, [
      h('span', { class: 'meta club-members' }, [
        h('strong', { text: Engine.num(n) + (n === 1 ? ' medlem' : ' medlemmer') }),
        document.createTextNode((on && cl.cap ? ' av plass til ca. ' + Engine.num(cl.cap) : '') + ' · ' +
          (visits ? 'ca. ' + Engine.num(visits) + ' besøk i måneden fra stamkundene' : 'ingen faste besøk ennå') +
          (on ? '' : ' · melder seg ut når klubben er stoppet'))
      ]),
      trend ? h('span', { class: 'meta club-trend ' + dir, id: 'club-trend', text: trend + (lost >= Config.club.alertMin ? ' · noen gikk fordi ' + Engine.shortage(state).why : '') }) : null,
      hist.length >= 2 ? K.sparkline(hist, 'Medlemmer de siste ' + hist.length + ' dagene') : null
    ].filter(Boolean));
  }

  return { init: init, render: render };
})();
