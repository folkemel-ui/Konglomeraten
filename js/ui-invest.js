// Investeringer i Privat-fanen (fase 16–17): porteføljekortet og kortet med fond, boliger og oppstartsselskaper.
// Tegnes fra UIPersonal.render. Knappene bruker data-iaction og går til handlers.personal(...).
var UIInvest = (function () {
  var K = UIKit, h = K.h, fmt = K.fmt, short = K.short;
  var el = {}, handlers, lastState = null;
  var tab = 'fond';                                  // fanen i Investeringer-kortet: fond | boliger | oppstart
  var buyType = 'leilighet', buyMarket = 'norge';    // valgt boligtype og land
  var amountFor = null;                              // fondet der feltet for eget beløp er åpent
  var invKey = null, portKey = null, chartGeom = null;
  var GROUP_FROM = 7;                                // så mange boliger før de grupperes etter land

  function $(id) { return document.getElementById(id); }

  function init(hd) {
    handlers = hd;
    ['investments', 'investments-summary', 'portfolio-kpis', 'portfolio-alloc', 'portfolio-chart', 'portfolio-summary', 'portfolio-save']
      .forEach(function (id) { el[id] = $(id); });
    var cards = [el.investments.closest('.card'), el['portfolio-kpis'].closest('.card')];
    cards.forEach(function (card) {
      card.addEventListener('click', onClick);
      card.addEventListener('change', onChange);
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target.classList.contains('amount-input')) { e.preventDefault(); depositAmount(e.target.dataset.fund); }
        if (e.key === 'Escape' && e.target.classList.contains('amount-input')) { amountFor = null; redraw(); }
      });
    });
    K.chartTip(el['portfolio-chart'], $('portfolio-tip'), $('portfolio-dot'), function () { return chartGeom; });
  }

  // Tegner på nytt etter en handling. Et felt eller en liste med fokus ville ellers stoppe tegningen (busy).
  function redraw() {
    var a = document.activeElement;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'SELECT') && (el.investments.contains(a) || el['portfolio-save'].contains(a))) a.blur();
    invKey = null; portKey = null;
    if (lastState) render(lastState);
  }

  function depositAmount(fund) {
    var input = el.investments.querySelector('.amount-input[data-fund="' + fund + '"]');
    var v = input ? Math.round(Number(String(input.value).replace(/\s/g, '').replace(',', '.'))) : 0;
    if (!(v > 0)) { if (input) input.focus(); return; }
    amountFor = null;
    handlers.personal('deposit', v, fund);
    redraw();
  }

  function onClick(e) {
    var t = e.target.closest('[data-inv-tab]');
    if (t) { tab = t.dataset.invTab; redraw(); return; }
    var b = e.target.closest('[data-iaction]');
    if (!b || b.disabled) return;
    var a = b.dataset.iaction, arg = b.dataset.arg, arg2 = b.dataset.arg2;
    switch (a) {
      case 'pick-type': buyType = arg; redraw(); return;
      case 'pick-market': buyMarket = arg; redraw(); return;
      case 'amount-open': amountFor = arg; redraw(); var i = el.investments.querySelector('.amount-input'); if (i) i.focus(); return;
      case 'amount-cancel': amountFor = null; redraw(); return;
      case 'amount-go': depositAmount(arg); return;
      case 'buyProperty': handlers.personal('buyProperty', buyType, buyMarket); break;
      case 'sellProperty': if (!confirm('Selge ' + b.dataset.name + '?')) return; handlers.personal(a, arg); break;
      default: handlers.personal(a, arg, arg2);
    }
    redraw();
  }

  function onChange(e) {
    var t = e.target;
    if (t.id !== 'save-share' && t.id !== 'save-target') return;
    handlers.personal('autoSave', $('save-share').value, $('save-target').value);
    t.blur();
    redraw();
  }

  // ---------- Små byggeklosser ----------
  function pctText(x) { return (Math.round(x * 1000) / 10).toString().replace('.', ',') + ' %'; }
  function signed(n) { return (n >= 0 ? '+' : '−') + short(Math.abs(n)); }
  function busy(box) {
    var a = document.activeElement;
    return a && (a.tagName === 'SELECT' || a.tagName === 'INPUT') && box.contains(a);
  }

  function btn(action, arg, text, disabled, cls, extra) {
    var attrs = { class: 'small' + (cls ? ' ' + cls : ''), 'data-iaction': action, 'data-arg': arg === undefined || arg === null ? '' : String(arg), text: text };
    Object.keys(extra || {}).forEach(function (k) { attrs[k] = extra[k]; });
    var b = h('button', attrs);
    if (disabled) b.disabled = true;
    return b;
  }

  // Gevinst som farget pille: ▲ +66 k / ▼ −32 k
  function gainPill(g, title) {
    var up = g >= 0;
    return h('span', { class: 'pill ' + (Math.abs(g) < 1 ? 'muted' : up ? 'good' : 'bad'), title: title || '',
      text: (up ? '▲ ' : '▼ ') + signed(g) });
  }

  // Felles valgkort (fase 17): ikon i farget rute, tall øverst, valgfritt noe til høyre, knapper og forklaring under.
  //   o = { icon, title, value, pill, side, actions, meta, cls, extra }
  function vcard(o) {
    return h('div', { class: 'vcard' + (o.cls ? ' ' + o.cls : '') }, [
      h('span', { class: 'vc-icon', 'aria-hidden': 'true', text: o.icon }),
      h('div', { class: 'vc-main' }, [
        h('div', { class: 'vc-title' }, Array.isArray(o.title) ? o.title : [h('span', { text: o.title })]),
        o.value !== undefined ? h('div', { class: 'vc-value' }, [h('span', { class: 'vc-big', text: o.value }), o.pill || null]) : null
      ]),
      o.side ? h('div', { class: 'vc-side' }, [o.side]) : null,
      o.actions ? h('div', { class: 'vc-actions' }, o.actions) : null,
      o.extra || null,
      o.meta ? h('p', { class: 'vc-meta', text: o.meta }) : null
    ]);
  }

  function kpi(label, value, cls, note, noteCls) {
    return h('div', { class: 'kpi-card' }, [
      h('span', { class: 'kpi-label', text: label }),
      h('span', { class: 'kpi-big ' + (cls || ''), text: value }),
      note ? h('span', { class: 'kpi-trend ' + (noteCls || 'muted'), text: note }) : null
    ]);
  }

  // ---------- Portefølje ----------
  var SERIES = [
    { id: 'fund', label: 'Fond', color: 'good' },
    { id: 'safe', label: 'Trygt', color: 'muted' },
    { id: 'property', label: 'Boliger', color: 'area' },
    { id: 'startup', label: 'Oppstart', color: 'accent' }
  ];

  function renderPortfolio(state) {
    var inv = state.investments, c = Config.investments;
    var value = Investments.value(state), year = Investments.gainThisYear(state), total = Investments.gain(state);
    var risk = Investments.risk(state), loan = Investments.totalLoan(state), rent = Investments.monthlyRent(state);
    var key = [Math.round(value / 1000), Math.round(year / 1000), Math.round(rent / 100), Math.round(risk * 100), loan, inv.history.length,
      inv.autoSave.share, inv.autoSave.target, state.person.salary, Math.floor(state.personalWealth / 10000)].join('|');
    if (key === portKey || busy(el['portfolio-save'])) return;
    portKey = key;

    var k = el['portfolio-kpis'];
    k.innerHTML = '';
    k.appendChild(kpi('Investert, netto', short(value), '', loan ? 'etter ' + short(loan) + ' i boliglån' : 'til rådighet: ' + short(state.personalWealth)));
    k.appendChild(kpi('Avkastning i år', signed(year), year >= 0 ? 'good' : 'bad', 'totalt ' + signed(total), total >= 0 ? 'good' : 'bad'));
    k.appendChild(kpi('Leie per måned', short(rent), '', inv.properties.length ? inv.properties.length + (inv.properties.length === 1 ? ' bolig' : ' boliger') : 'ingen boliger'));
    var rk = kpi('Risiko', value > 0 ? Investments.riskLabel(risk) : '–', risk >= 0.7 ? 'bad' : risk >= 0.45 ? 'warn' : '');
    rk.appendChild(K.bar(risk * 100, risk >= 0.7 ? 'bad' : risk >= 0.45 ? 'warn' : 'good', 'Risiko ' + Math.round(risk * 100) + ' av 100'));
    k.appendChild(rk);

    // Fordeling (12): én stolpe med en bit per type
    var alloc = Investments.allocation(state), gross = alloc.reduce(function (s, a) { return s + a.value; }, 0);
    var box = el['portfolio-alloc'];
    box.innerHTML = '';
    if (gross > 0) {
      var barEl = h('div', { class: 'alloc-bar', role: 'img', 'aria-label': 'Fordeling: ' + alloc.filter(function (a) { return a.value > 0; })
        .map(function (a) { return a.label + ' ' + Math.round(a.value / gross * 100) + ' %'; }).join(', ') });
      var legend = h('div', { class: 'alloc-legend' });
      alloc.forEach(function (a) {
        if (a.value <= 0) return;
        var seg = h('span', { class: 'alloc-seg alloc-' + a.id, title: a.label + ': ' + fmt(a.value) });
        seg.style.width = (a.value / gross * 100) + '%';
        barEl.appendChild(seg);
        legend.appendChild(h('span', { class: 'alloc-key' }, [
          h('span', { class: 'alloc-dot alloc-' + a.id, 'aria-hidden': 'true' }),
          h('span', { text: a.label + ' ' + Math.round(a.value / gross * 100) + ' %' })
        ]));
      });
      box.appendChild(barEl);
      box.appendChild(legend);
    }

    // Stablet graf (13)
    var hist = inv.history;
    var area = getComputedStyle(el['portfolio-chart']).getPropertyValue('--area').trim();
    chartGeom = K.stackChart(el['portfolio-chart'], SERIES.map(function (se) {
      return { label: se.label, color: se.color === 'area' ? area : se.color, data: hist.map(function (r) { return r[se.id] || 0; }) };
    }), { height: 190, fmtY: short, slots: Math.max(12, hist.length), empty: 'Grafen fylles ut måned for måned når du har investert.' });
    if (chartGeom) {
      chartGeom.tip = function (i) {
        var r = hist[i], back = hist.length - 1 - i;
        var lines = [back === 0 ? 'Denne måneden' : back + (back === 1 ? ' måned' : ' måneder') + ' siden'];
        SERIES.forEach(function (se) { if (r[se.id]) lines.push(se.label + ': ' + short(r[se.id])); });
        if (r.debt) lines.push('Boliglån: −' + short(r.debt));
        lines.push('Netto: ' + short(r.fund + r.safe + r.property + r.startup - r.debt));
        return lines;
      };
    }
    var net = hist.map(function (r) { return r.fund + r.safe + r.property + r.startup - r.debt; });
    el['portfolio-summary'].textContent = hist.length > 1
      ? 'Netto har gått fra ' + fmt(net[0]) + ' til ' + fmt(net[net.length - 1]) + ' de siste ' + (hist.length - 1) + ' månedene.'
      : '';

    // Fast sparing
    var save = el['portfolio-save'], a = inv.autoSave;
    save.innerHTML = '';
    var share = h('select', { id: 'save-share', 'aria-label': 'Andel av lønna' });
    for (var x = 0; x <= c.autoSaveMax + 1e-9; x += 0.05) {
      var o = h('option', { value: String(Math.round(x * 100) / 100), text: x ? Math.round(x * 100) + ' % av lønna' : 'Av' });
      if (Math.abs(x - a.share) < 1e-6) o.selected = true;
      share.appendChild(o);
    }
    var target = h('select', { id: 'save-target', 'aria-label': 'Fond for sparingen' });
    c.funds.forEach(function (f) {
      var o2 = h('option', { value: f.id, text: f.icon + ' ' + f.label });
      if (f.id === a.target) o2.selected = true;
      target.appendChild(o2);
    });
    var amount = Investments.autoSaveAmount(state);
    save.appendChild(vcard({
      icon: '🐷', cls: a.share ? 'owned' : 'empty', title: 'Fast sparing',
      value: amount ? short(amount) + '/mnd' : a.share ? Math.round(a.share * 100) + ' % av lønna' : 'Av', actions: [share, target],
      meta: state.person.salary
        ? 'Går fra lønna etter skatt til fondet hver måned, så lenge du har pengene.'
        : 'Du tar ikke ut lønn nå. Sett opp lønna i «Deg» for å spare fast.'
    }));
  }

  // ---------- Investeringer ----------
  function tabs(state) {
    var inv = state.investments;
    var list = [
      ['fond', 'Fond', short(Investments.fundTotal(state))],
      ['boliger', 'Boliger', String(inv.properties.length)],
      ['oppstart', 'Oppstart', String(inv.startups.length)]
    ];
    return h('div', { class: 'inv-tabs', role: 'tablist', 'aria-label': 'Typer investeringer' }, list.map(function (t) {
      return h('button', { class: 'inv-tab', role: 'tab', 'aria-selected': String(tab === t[0]), 'data-inv-tab': t[0] }, [
        h('span', { text: t[1] }), h('span', { class: 'inv-tab-count', text: t[2] })
      ]);
    }));
  }

  function renderFunds(state, box) {
    var c = Config.investments, inv = state.investments, w = state.personalWealth;
    if (Investments.inCrisis(state)) {
      box.appendChild(h('p', { class: 'inv-crisis', text: '⚠ Krise nå: aksjefondene faller, mens gull og obligasjoner stiger.' }));
    }
    var grid = h('div', { class: 'vgrid' });
    // Fondene du eier først
    var order = c.funds.slice().sort(function (a, b) { return (inv.funds[b.id].value > 0) - (inv.funds[a.id].value > 0); });
    order.forEach(function (f) {
      var x = inv.funds[f.id], owned = x.value > 0, g = x.value - x.paid;
      var series = Investments.fundSeries(state, f.id, 12);
      var change = series.length > 1 ? series[series.length - 1] / series[0] - 1 : null;
      var actions;
      if (amountFor === f.id) {
        actions = [
          h('input', { class: 'amount-input', type: 'number', min: '1000', step: '10000', inputmode: 'numeric', 'data-fund': f.id,
            placeholder: 'Beløp i kr', 'aria-label': 'Beløp til ' + f.label.toLowerCase() }),
          btn('amount-go', f.id, 'Sett inn', w < 1),
          btn('amount-cancel', f.id, 'Avbryt', false, 'secondary')
        ];
      } else {
        actions = [
          btn('deposit', 100000, '+100 k', w < 100000, '', { 'data-arg2': f.id }),
          btn('deposit', 1000000, '+1 mill.', w < 1000000, '', { 'data-arg2': f.id }),
          btn('amount-open', f.id, 'Beløp …', w < 1000, 'secondary', { title: 'Skriv inn et eget beløp' })
        ];
        if (owned) {
          actions.push(btn('withdraw', Math.floor(x.value / 2), 'Ta ut ½', false, 'secondary', { 'data-arg2': f.id }));
          actions.push(btn('withdraw', 'all', 'Ta ut alt', false, 'secondary', { 'data-arg2': f.id }));
        }
      }
      grid.appendChild(vcard({
        icon: f.icon, cls: 'fund kind-' + f.kind + (owned ? ' owned' : ' empty'),
        title: [h('span', { text: f.label }), h('span', { class: 'vc-sub', text: 'ca. ' + pctText(f.annualReturn) + '/år' })],
        value: owned ? short(x.value) : 'Ikke investert',
        pill: owned ? gainPill(g, 'Gevinst siden du satte inn') : null,
        side: h('div', { class: 'vc-spark' }, [
          K.sparkline(series, f.label + ' siste ' + series.length + ' måneder'),
          h('span', { class: 'vc-spark-label ' + (change === null ? 'muted' : change >= 0 ? 'good' : 'bad'),
            text: change === null ? '12 mnd' : (change >= 0 ? '+' : '−') + pctText(Math.abs(change)) + ' 12 mnd' })
        ]),
        actions: actions,
        meta: f.text
      }));
    });
    box.appendChild(grid);
  }

  function propertyCard(state, p) {
    var c = Config.investments, pt = Investments.typeDef(p.type), m = World.market(p.market), w = state.personalWealth;
    var why = Investments.renovationProblem(state, p), cost = Investments.renovationCost(p), maxLoan = Investments.maxLoan(p);
    var name = pt.label.toLowerCase() + ' i ' + m.name;
    var tags = [];
    if (p.renovating > 0) tags.push(K.pill('🔨 Pusses opp, ' + p.renovating + ' mnd', 'warn'));
    if (p.lastEmpty) tags.push(K.pill('Sto tom forrige mnd', 'warn'));
    if (p.lastDamage) tags.push(K.pill('Skade ' + short(p.lastDamage), 'bad'));
    if (p.level) tags.push(K.pill('Pusset opp ' + p.level + '×', 'muted'));
    var loanRoom = p.value * c.mortgage.maxShare;
    var extra = h('div', { class: 'vc-extra' }, [
      tags.length ? h('div', { class: 'vc-tags' }, tags) : null,
      p.loan ? h('div', { class: 'loan-line' }, [
        h('span', { class: 'muted', text: 'Lån ' + short(p.loan) + ' av ' + short(loanRoom) }),
        K.bar(p.loan / loanRoom * 100, p.loan > loanRoom * 0.9 ? 'bad' : 'warn', 'Hvor mye av lånerammen som er brukt')
      ]) : null
    ]);
    return vcard({
      icon: pt.icon, cls: 'property owned',
      title: [h('span', { text: pt.label }), K.countryBadge(p.market), h('span', { class: 'vc-sub', text: m.name })],
      value: short(p.value), pill: gainPill(p.value - p.paid, 'Endring siden kjøpet (med oppussing)'),
      side: h('div', { class: 'vc-rent' }, [
        h('span', { class: 'vc-rent-value', text: p.renovating > 0 ? '0' : short(Investments.propertyRent(p)) }),
        h('span', { class: 'muted', text: 'leie/mnd' })
      ]),
      extra: extra,
      actions: [
        btn('renovate', p.id, 'Pusse opp (' + short(cost) + ')', !!why, 'secondary', { title: why || 'Verdien stiger ca. ' + Math.round(c.renovation.valueGain * 100) + ' %, og leia øker' }),
        p.loan > 0
          ? btn('repay', p.id, 'Betal ned lån', w < 1, 'secondary')
          : btn('borrow', p.id, 'Lån ' + short(maxLoan), maxLoan <= 0, 'secondary', { title: 'Boliglån til ' + pctText(c.mortgage.annualRate) + ' rente i året' }),
        btn('sellProperty', p.id, 'Selg', false, 'secondary', { 'data-name': name + ' for ca. ' + fmt(p.value * c.property.sellShare - p.loan) })
      ]
    });
  }

  function renderProperties(state, box) {
    var c = Config.investments, inv = state.investments, w = state.personalWealth, n = inv.properties.length;
    if (n) {
      box.appendChild(h('h3', { class: 'section-title', text: 'Dine boliger (' + n + ' av ' + c.property.max + ')' }));
      if (n >= GROUP_FROM) {
        // Gruppert etter land (9), med sum per land
        var byMarket = {};
        inv.properties.forEach(function (p) { (byMarket[p.market] = byMarket[p.market] || []).push(p); });
        Object.keys(byMarket).sort(function (a, b) { return byMarket[b].length - byMarket[a].length; }).forEach(function (id) {
          var list = byMarket[id];
          var sum = list.reduce(function (s, p) { return s + p.value; }, 0);
          var rent = list.reduce(function (s, p) { return s + Investments.propertyRent(p); }, 0);
          box.appendChild(h('div', { class: 'group-head' }, [
            K.countryBadge(id), h('strong', { text: World.market(id).name }),
            h('span', { class: 'muted', text: list.length + (list.length === 1 ? ' bolig' : ' boliger') + ' · ' + short(sum) + ' · leie ' + short(rent) + '/mnd' })
          ]));
          var g = h('div', { class: 'vgrid' });
          list.forEach(function (p) { g.appendChild(propertyCard(state, p)); });
          box.appendChild(g);
        });
      } else {
        var grid = h('div', { class: 'vgrid' });
        inv.properties.forEach(function (p) { grid.appendChild(propertyCard(state, p)); });
        box.appendChild(grid);
      }
    }

    // Kjøp (7): kort for boligtype og land med flagg
    box.appendChild(h('h3', { class: 'section-title', text: 'Kjøp bolig' }));
    var types = h('div', { class: 'pick-grid', role: 'radiogroup', 'aria-label': 'Boligtype' });
    c.propertyTypes.forEach(function (t) {
      types.appendChild(h('button', { class: 'pick-card', role: 'radio', 'aria-checked': String(t.id === buyType), 'data-iaction': 'pick-type', 'data-arg': t.id }, [
        h('span', { class: 'pick-icon', 'aria-hidden': 'true', text: t.icon }),
        h('strong', { text: t.label }),
        h('span', { class: 'pick-price', text: short(Investments.propertyPrice(state, t.id, buyMarket)) }),
        h('span', { class: 'muted', text: 'Leie ' + pctText(t.rentYield) + ' · vekst ' + pctText(t.appreciation) }),
        h('span', { class: 'muted', text: 'Tom ca. ' + String(Math.round(t.vacancy * 12 * 10) / 10).replace('.', ',') + ' mnd/år' })
      ]));
    });
    box.appendChild(types);
    var markets = h('div', { class: 'pick-chips', role: 'radiogroup', 'aria-label': 'Land' });
    c.propertyMarkets.forEach(function (id) {
      var m = World.market(id);
      markets.appendChild(h('button', { class: 'chip pick-chip', role: 'radio', 'aria-checked': String(id === buyMarket), 'data-iaction': 'pick-market', 'data-arg': id,
        title: 'Kostnadsnivå ' + Math.round(m.costLevel * 100) + ' %' + (id !== 'norge' ? ', valuta ' + m.currency : '') }, [K.countryBadge(id), h('span', { text: m.name })]));
    });
    box.appendChild(markets);
    var t = Investments.typeDef(buyType), price = Investments.propertyPrice(state, buyType, buyMarket);
    var full = n >= c.property.max;
    box.appendChild(h('div', { class: 'buy-row' }, [
      h('p', { class: 'muted small', text: full ? 'Du har nådd grensen på ' + c.property.max + ' boliger.' :
        t.text + (buyMarket !== 'norge' ? ' Verdien følger ' + World.market(buyMarket).currency + '.' : '') }),
      btn('buyProperty', '', 'Kjøp ' + t.label.toLowerCase() + ' i ' + World.market(buyMarket).name + ' – ' + short(price), w < price || full, 'primary')
    ]));
  }

  function renderStartups(state, box) {
    var c = Config.investments.startup, inv = state.investments, w = state.personalWealth, st = inv.startups;
    box.appendChild(vcard({
      icon: '🚀', cls: st.length ? 'owned' : 'empty', title: 'Invester i et oppstartsselskap',
      value: short(c.ticket),
      actions: [btn('startup', '', 'Invester ' + short(c.ticket), w < c.ticket || st.length >= c.max, 'primary')],
      meta: 'De fleste går konkurs, noen blir kjøpt opp, og en sjelden gang blir det en suksess. Svaret kommer om ' +
        c.minYears + '–' + c.maxYears + ' år. Du kan ha ' + c.max + ' om gangen.'
    }));
    if (st.length) {
      box.appendChild(h('h3', { class: 'section-title', text: 'Venter på svar (' + st.length + ')' }));
      var list = h('div', { class: 'startup-list' });
      st.slice().sort(function (a, b) { return a.resolveDay - b.resolveDay; }).forEach(function (x) {
        var prog = Investments.startupProgress(state, x);
        var months = Math.max(1, Math.ceil((x.resolveDay - state.day) / 30));
        list.appendChild(h('div', { class: 'startup-row' }, [
          h('strong', { text: x.name }),
          h('span', { class: 'muted', text: short(x.amount) }),
          h('span', { class: 'startup-left', text: 'svar om ' + months + ' mnd' }),
          K.bar(prog * 100, 'good', Math.round(prog * 100) + ' % av ventetiden')
        ]));
      });
      box.appendChild(list);
    }
    var log = inv.startupLog || [];
    if (log.length) {
      var got = log.reduce(function (s, x) { return s + x.amount * x.mult; }, 0), put = log.reduce(function (s, x) { return s + x.amount; }, 0);
      box.appendChild(h('h3', { class: 'section-title', text: 'Tidligere (' + log.length + ') · ' + signed(got - put) + ' totalt' }));
      var ul = h('ul', { class: 'startup-log' });
      log.slice().reverse().forEach(function (x) {
        var text = x.mult === 0 ? 'Konkurs' : x.mult < 3 ? 'Kjøpt opp · ' + x.mult + '×' : '🦄 Suksess · ' + x.mult + '×';
        ul.appendChild(h('li', null, [
          h('span', { text: x.name }),
          h('span', { class: 'muted', text: Engine.dateText(x.day) }),
          K.pill(text, x.mult === 0 ? 'bad' : x.mult < 3 ? 'muted' : 'good')
        ]));
      });
      box.appendChild(ul);
    }
  }

  function renderInvestments(state) {
    var inv = state.investments, w = state.personalWealth;
    var key = JSON.stringify([tab, amountFor, buyType, buyMarket, inv.funds, inv.properties, inv.startups.length, (inv.startupLog || []).length,
      inv.history.length, Math.floor(w / 1000), state.day >> 5, Investments.inCrisis(state)]);
    if (key === invKey || busy(el.investments)) return;
    invKey = key;
    el['investments-summary'].textContent = 'Til rådighet: ' + fmt(w);
    var box = el.investments;
    box.innerHTML = '';
    box.appendChild(tabs(state));
    var panel = h('div', { class: 'inv-panel', role: 'tabpanel' });
    if (tab === 'fond') renderFunds(state, panel);
    else if (tab === 'boliger') renderProperties(state, panel);
    else renderStartups(state, panel);
    box.appendChild(panel);
  }

  function render(state) {
    lastState = state;
    if (!state.investments) return;
    renderPortfolio(state);
    renderInvestments(state);
  }

  return { init: init, render: render };
})();
