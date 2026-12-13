// Investeringer i Privat-fanen (fase 16–18): porteføljekortet og kortet med fond, boliger, utbygging, samleobjekter og oppstartsselskaper.
// Tegnes fra UIPersonal.render. Handlingene har data-act="personal:…" og går til handlers.act (fase 147); data-iaction er bare visningen (faner, felt, valg).
var UIInvest = (function () {
  var K = UIKit, h = K.h, fmt = K.fmt, short = K.short;
  var el = {}, handlers, lastState = null;
  var tab = 'fond';                                  // fanen i Investeringer-kortet: fond | boliger | samling | oppstart
  var buyType = 'leilighet', buyMarket = 'norge';    // valgt boligtype og land
  var amountFor = null;                              // fondet der feltet for eget beløp er åpent
  var invKey = null, portKey = null, chartGeom = null;
  var cards = [];
  var GROUP_FROM = 7;                                // så mange boliger før de grupperes etter land

  function $(id) { return document.getElementById(id); }

  function init(hd) {
    handlers = hd;
    ['investments', 'investments-summary', 'portfolio-market', 'portfolio-kpis', 'portfolio-alloc', 'portfolio-chart', 'portfolio-summary', 'portfolio-save']
      .forEach(function (id) { el[id] = $(id); });
    cards = [el.investments.closest('.card'), el['portfolio-kpis'].closest('.card')];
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
    handlers.act('personal', 'deposit', v, fund);   // fase 58: kan angres
    redraw();
  }

  function onClick(e) {
    var t = e.target.closest('[data-inv-tab]');
    if (t) { tab = t.dataset.invTab; redraw(); return; }
    var v = e.target.closest('[data-iaction]');
    if (v && !v.disabled) {
      var arg = v.dataset.arg;
      switch (v.dataset.iaction) {
        case 'pick-type': buyType = arg; redraw(); return;
        case 'pick-market': buyMarket = arg; redraw(); return;
        case 'amount-open': amountFor = arg; redraw(); var i = el.investments.querySelector('.amount-input'); if (i) i.focus(); return;
        case 'amount-cancel': amountFor = null; redraw(); return;
        case 'amount-go': depositAmount(arg); return;
        case 'to-investments': UI.goTo('privat', 'investments'); return;   // fase 47
        case 'to-salary': UI.goTo('privat', 'salary-control'); return;
      }
      return;
    }
    // Fase 147: kjøp spør først når de er store og kan angres, salg spør (tabellen i main.js).
    var b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    e.investDone = true;   // kortet tegnes på nytt, så lytteren i UIPersonal kan ikke se at knappen var her
    UIKit.actButton(handlers, b, redraw);   // redraw etter handlingen (også etter et spørsmål)
  }

  // Fase 147: knappene i disse kortene håndteres her, ikke av lytteren i UIPersonal.
  function owns(node) { return cards.some(function (c) { return c && c.contains(node); }); }

  function onChange(e) {
    var t = e.target;
    if (t.dataset.reinvest) { handlers.act('personal', 'reinvest', t.dataset.reinvest, t.checked ? '1' : '0'); redraw(); return; }
    if (t.id === 'steward-cash') { handlers.act('personal', 'stewardCash', t.value); t.blur(); redraw(); return; }   // fase 120
    if (t.id !== 'save-share' && t.id !== 'save-target') return;
    handlers.act('personal', 'autoSave', $('save-share').value, $('save-target').value);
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

  var VIEW_ACTIONS = ['amount-open', 'amount-cancel', 'amount-go', 'to-investments', 'to-salary', 'pick-type', 'pick-market'];
  function btn(action, arg, text, disabled, cls, extra) {
    var attrs = { class: 'small' + (cls ? ' ' + cls : ''), [VIEW_ACTIONS.indexOf(action) >= 0 ? 'data-iaction' : 'data-act']: VIEW_ACTIONS.indexOf(action) >= 0 ? action : 'personal:' + action, 'data-arg': arg === undefined || arg === null ? '' : String(arg), text: text };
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
      UIKit.iconBox(o.icon, 'vc-icon'),
      h('div', { class: 'vc-main' }, [
        h('div', { class: 'vc-title' }, Array.isArray(o.title) ? o.title : [h('span', { text: o.title })]),
        o.value !== undefined ? h('div', { class: 'vc-value' }, [h('span', { class: 'vc-big', text: o.value }), o.pill || null]) : null
      ]),
      o.side ? h('div', { class: 'vc-side' }, [o.side]) : null,
      o.actions ? h('div', { class: 'vc-actions' }, o.actions) : null,
      o.extra || null,
      o.note ? h('p', { class: 'vc-note' + (o.noteCls ? ' ' + o.noteCls : ''), text: o.note }) : null,   // fase 58: synlig, ikke bare som title
      o.meta ? h('p', { class: 'vc-meta', text: o.meta }) : null
    ]);
  }

  // Fase 58: grunnen til en grå knapp som synlig tekst.
  function whyText(why) { var s = String(why).replace(/\.$/, ''); return s.charAt(0).toUpperCase() + s.slice(1) + '.'; }
  function marketTag(state, id) {
    var l = Investments.marketLevel(state, id, buyType), d = Math.round(l.diff * 100);
    return (d === 0 ? '±0 %' : (d > 0 ? '+' : '−') + Math.abs(d) + ' %') + ' · ' + l.currency;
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
    { id: 'collect', label: 'Samling', color: 'warn' },
    { id: 'startup', label: 'Oppstart', color: 'accent' }
  ];
  function netOf(r) { return SERIES.reduce(function (s, se) { return s + (r[se.id] || 0); }, 0) - (r.debt || 0); }

  // Markedet nå (fase 18): fase i syklusen, styringsrente og boliglånsrente.
  function renderMarket(state) {
    var box = el['portfolio-market'];
    if (!box || !state.investments.market) return;
    var ph = Investments.marketPhase(state), mk = state.investments.market;
    var dir = mk.prevRate === undefined || Math.abs(mk.rate - mk.prevRate) < 1e-5 ? '' : mk.rate > mk.prevRate ? ' ↑' : ' ↓';
    box.innerHTML = '';
    box.className = 'market-strip tone-' + ph.tone;
    box.appendChild(h('span', { class: 'market-icon', 'aria-hidden': 'true', text: ph.icon }));
    box.appendChild(h('div', { class: 'market-main' }, [
      h('strong', { text: 'Markedet: ' + ph.label }),
      h('span', { class: 'muted', text: ph.text })
    ]));
    box.appendChild(h('div', { class: 'market-rates' }, [
      h('span', { title: 'Styringsrenta. Rentefondet og obligasjonene følger den.', text: 'Rente ' + pctText(mk.rate) + dir }),
      h('span', { class: 'muted', title: 'Det du betaler på boliglån', text: 'Boliglån ' + pctText(Investments.mortgageRate(state)) })
    ]));
  }

  function renderPortfolio(state) {
    var inv = state.investments, c = Config.investments;
    var value = Investments.value(state), year = Investments.gainThisYear(state), total = Investments.gain(state);
    var risk = Investments.risk(state), loan = Investments.totalLoan(state), rent = Investments.monthlyRent(state);
    var key = [Math.round(value / 1000), Math.round(year / 1000), Math.round(rent / 100), Math.round(risk * 100), loan, inv.history.length,
      inv.autoSave.share, inv.autoSave.target, state.person.salary, Math.floor(state.personalWealth / 10000), stewardKey(state)].join('|');
    key += '|' + Investments.marketPhase(state).id + '|' + Math.round(inv.market.rate * 1000);
    if (key === portKey || busy(el['portfolio-save'])) return;
    portKey = key;
    // Fase 47: uten investeringer er kortet én linje (og fast sparing), ikke et tomt felt med nuller.
    var none = !(value > 0) && !inv.properties.length && !(loan > 0) && !inv.history.some(function (r) { return netOf(r) !== 0; }) &&
      !Investments.allocation(state).some(function (a) { return a.value > 0; });
    $('portfolio-empty').hidden = !none;
    $('portfolio-full').hidden = none;
    renderSave(state);   // fast sparing og forvalteren står også før du har investert
    if (none) return;
    renderMarket(state);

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
    var cs = getComputedStyle(el['portfolio-chart']);
    var area = cs.getPropertyValue('--area').trim(), warn = cs.getPropertyValue('--warn').trim();
    var shown = SERIES.filter(function (se) { return se.id !== 'collect' || hist.some(function (r) { return r.collect > 0; }); });
    chartGeom = K.stackChart(el['portfolio-chart'], shown.map(function (se) {
      return { label: se.label, color: se.color === 'area' ? area : se.color === 'warn' ? warn : se.color, data: hist.map(function (r) { return r[se.id] || 0; }) };
    }), { height: 190, fmtY: short, slots: Math.max(12, hist.length), empty: 'Grafen fylles ut måned for måned når du har investert.' });
    if (chartGeom) {
      chartGeom.tip = function (i) {
        var r = hist[i], back = hist.length - 1 - i;
        var lines = [back === 0 ? 'Denne måneden' : back + (back === 1 ? ' måned' : ' måneder') + ' siden'];
        SERIES.forEach(function (se) { if (r[se.id]) lines.push(se.label + ': ' + short(r[se.id])); });
        if (r.debt) lines.push('Boliglån: −' + short(r.debt));
        lines.push('Netto: ' + short(netOf(r)));
        return lines;
      };
    }
    var net = hist.map(netOf);
    el['portfolio-summary'].textContent = hist.length > 1
      ? 'Netto har gått fra ' + fmt(net[0]) + ' til ' + fmt(net[net.length - 1]) + ' de siste ' + (hist.length - 1) + ' månedene.'
      : '';

  }

  // Fast sparing og forvalteren (fase 94).
  function stewardKey(state) {
    var x = state.steward && state.steward.invest;
    return x ? [x.on, x.profile, x.cash, x.reports.length, x.reports[0] ? x.reports[0].day : 0].join(':') : '';
  }
  function renderSave(state) {
    var inv = state.investments, c = Config.investments;
    var save = el['portfolio-save'], a = inv.autoSave, managed = Steward.active(state);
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
    if (managed) { share.disabled = true; target.disabled = true; }
    save.appendChild(vcard({
      icon: '🐷', cls: managed ? 'muted' : a.share ? 'owned' : 'empty', title: 'Fast sparing',
      value: managed ? 'Forvalteren' : amount ? short(amount) + '/mnd' : a.share ? Math.round(a.share * 100) + ' % av lønna' : 'Av',
      actions: [share, target].concat(state.person.salary ? [] : [btn('to-salary', '', 'Sett opp lønna →', false, 'secondary')]),   // fase 47
      meta: managed ? 'Forvalteren sparer etter profilen. Valget ditt her gjelder igjen når du tar over.'
        : state.person.salary
        ? 'Går fra lønna etter skatt til fondet hver måned, så lenge du har pengene.'
        : 'Du tar ikke ut lønn nå. Sett opp lønna i «Deg» for å spare fast.'
    }));
    save.appendChild(stewardCard(state));
  }

  // Fase 94: forvalteren. Tre profiler som knapper, «Ta over selv» og siste rapport.
  function stewardCard(state) {
    var x = Steward.ensure(state).invest, on = Steward.active(state), cur = Steward.profile(x.profile);
    var fee = Config.investments.steward.feeYear;
    var picks = Steward.profiles().map(function (p) {
      var chosen = on && p.id === x.profile;
      return btn('stewardStart', p.id, p.icon + ' ' + p.label, chosen, chosen ? 'primary' : 'secondary',
        { id: 'steward-' + p.id, 'aria-pressed': String(chosen), title: p.text });
    });
    if (on) picks.push(btn('stewardStop', '', 'Ta over selv', false, 'secondary', { id: 'steward-stop' }));
    // Fase 120: ledige penger på privatkontoen, over en buffer
    if (on) {
      var cash = h('select', { id: 'steward-cash', 'aria-label': 'Ledige penger hver måned' }, Config.investments.steward.cashShares.map(function (v) {
        var o = h('option', { value: String(v), text: v ? Math.round(v * 100) + ' % av ledige penger i måneden' : 'Ikke ledige penger' });
        if (v === (x.cash || 0)) o.selected = true;
        return o;
      }));
      picks.push(cash);
    }
    var last = Steward.lastReport(state);
    var note = on ? (last && last.day >= (x.since || 0) ? Steward.reportText(last) : 'Første rapport kommer ved månedsslutt.') : null;
    return vcard({
      icon: '📊', cls: on ? 'owned' : 'empty', title: 'Forvalter',
      value: on ? cur.label : 'Av',
      actions: picks,
      note: note,
      meta: (on ? cur.text + ' ' : '') + 'Forvalteren sparer ' + Math.round((cur ? cur.save : 0.2) * 100) + ' % av lønna, holder fondene etter profilen og tar ' +
        String(Math.round(fee * 1000) / 10).replace('.', ',') + ' % av fondene i året i honorar. Setter du inn selv, fordeles det ved månedsslutt.' +
        (on && x.cash ? ' Ledige penger over ' + short(Steward.cashReserve(state)) + ' settes også inn, ' + short(Steward.cashAmount(state)) + ' denne måneden.' : '')
    });
  }

  // ---------- Investeringer ----------
  function tabs(state) {
    var inv = state.investments;
    var list = [
      ['fond', 'Fond', short(Investments.fundTotal(state))],
      ['boliger', 'Boliger', String(inv.properties.length + inv.projects.length)],
      ['samling', 'Samling', String(inv.collection.length)],
      ['oppstart', 'Oppstart', String(inv.startups.length)]
    ];
    return h('div', { class: 'inv-tabs', role: 'tablist', 'aria-label': 'Typer investeringer' }, list.map(function (t) {
      return h('button', { class: 'inv-tab', role: 'tab', 'aria-selected': String(tab === t[0]), 'data-inv-tab': t[0] }, [
        h('span', { text: t[1] }), h('span', { class: 'inv-tab-count', text: t[2] })
      ]);
    }));
  }

  // Fase 128: innskudd som passer formuen: 1 % og 10 %, rundet ned til pene tall (1, 2, 5 …), minst 1 000 kr og ingen like.
  var DEPOSIT_SHARES = [0.01, 0.1];
  function depositAmounts(w) {
    var seen = {}, out = [];
    DEPOSIT_SHARES.forEach(function (s) {
      var a = Charity.nice(w * s);
      if (a >= 1000 && a < w && !seen[a]) { seen[a] = true; out.push({ amount: a, pct: Math.round(s * 100) + ' %' }); }
    });
    return out;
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
        // Fase 128: beløpene følger formuen (1 % og 10 %, rundet til pene tall) pluss «Alt» og «Eget beløp»; uttak bak «⋯».
        actions = depositAmounts(w).map(function (d) {
          return btn('deposit', d.amount, '+' + short(d.amount), false, '', { 'data-arg2': f.id, title: d.pct + ' av den private formuen' });
        }).concat([
          btn('deposit', 'all', 'Alt (' + short(w) + ')', w < 1000, 'secondary', { 'data-arg2': f.id, title: 'Sett inn hele den private formuen' }),
          btn('amount-open', f.id, 'Eget beløp …', w < 1000, 'secondary', { title: 'Skriv inn et eget beløp' }),
          K.moreMenu('fund-' + f.id, [
            owned ? btn('withdraw', Math.floor(x.value / 2), 'Ta ut halvparten (' + short(Math.floor(x.value / 2)) + ')', false, 'secondary', { 'data-arg2': f.id }) : null,
            owned ? btn('withdraw', 'all', 'Ta ut alt (' + short(x.value) + ')', false, 'secondary danger', { 'data-arg2': f.id }) : null
          ], 'Uttak fra ' + f.label.toLowerCase())
        ]);
      }
      var div = null;
      if (f.dividend) {
        var cb = h('input', { type: 'checkbox', 'data-reinvest': f.id });
        cb.checked = Investments.reinvests(state, f.id);
        var last = inv.dividends.last[f.id];
        div = h('div', { class: 'vc-extra' }, [h('label', { class: 'check small dividend-check' }, [cb,
          h('span', { text: ' Reinvester utbyttet (' + pctText(f.dividend) + ' i des.)' + (last ? ' · sist ' + short(last) : '') })])]);
      }
      grid.appendChild(vcard({
        icon: f.icon, cls: 'fund kind-' + f.kind + (owned ? ' owned' : ' empty'),
        title: [h('span', { text: f.label }), h('span', { class: 'vc-sub', text: pctText(f.annualReturn) + '/år' })],
        value: owned ? short(x.value) : 'Ikke investert',
        pill: owned ? gainPill(g, 'Gevinst siden du satte inn') : null,
        side: h('div', { class: 'vc-spark' }, [
          K.sparkline(series, f.label + ' siste ' + series.length + ' måneder'),
          h('span', { class: 'vc-spark-label ' + (change === null ? 'muted' : change >= 0 ? 'good' : 'bad'),
            text: change === null ? '12 mnd' : (change >= 0 ? '+' : '−') + pctText(Math.abs(change)) + ' 12 mnd' })
        ]),
        actions: actions,
        extra: div,
        note: w < 100000 && amountFor !== f.id ? 'Til rådighet: ' + short(w) + '.' : null, noteCls: 'muted',
        meta: f.text
      }));
    });
    box.appendChild(grid);
    if (inv.dividends.total > 0) box.appendChild(h('p', { class: 'muted small', text: 'Utbytte tatt ut til nå: ' + fmt(inv.dividends.total) + '.' }));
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
    var loanRoom = p.value * c.mortgage.maxShare, rate = Investments.mortgageRate(state);
    var sale = Investments.sellNow(p), net = Investments.propertyNet(state, p), rg = Investments.renovationGain(p);
    // Fase 58: lånet og renta på kortet, gevinsten med salgskostnaden, og hva boligen faktisk tjener.
    var extra = h('div', { class: 'vc-extra' }, [
      tags.length ? h('div', { class: 'vc-tags' }, tags) : null,
      h('p', { class: 'vc-gain small' }, [
        h('span', { class: p.value - p.paid >= 0 ? 'good' : 'bad', text: signed(p.value - p.paid) + ' i verdi' }),
        h('span', { class: 'muted', text: ' · −' + short(sale.cost) + ' ved salg nå' })
      ]),
      h('p', { class: 'vc-net small ' + (net.net >= 0 ? '' : 'bad'), text: 'Netto ca. ' + signed(net.net) + '/mnd etter tomgang og vedlikehold' +
        (p.loan ? ' og renter' : '') + ' (' + pctText(net.yearly) + ' i året)' }),
      p.loan ? h('div', { class: 'loan-line' }, [
        h('span', { class: 'muted', text: 'Lån ' + short(p.loan) + ' av ' + short(loanRoom) + ' · rente ' + pctText(rate) + ' · ca. ' + short(net.interest) + '/mnd' }),
        K.bar(p.loan / loanRoom * 100, p.loan > loanRoom * 0.9 ? 'bad' : 'warn', 'Hvor mye av lånerammen som er brukt')
      ]) : null
    ]);
    var renoBtn = btn('renovate', p.id, 'Pusse opp (' + short(cost) + ')', !!why, 'secondary');
    var loanBtn = p.loan > 0
      ? btn('repay', p.id, 'Betal ned lån', w < 1, 'secondary')
      : btn('borrow', p.id, 'Ta opp lån (' + short(maxLoan) + ')', maxLoan <= 0, 'secondary');
    return vcard({
      icon: pt.icon, cls: 'property owned',
      title: [h('span', { text: pt.label }), K.countryBadge(p.market), h('span', { class: 'vc-sub', text: m.name })],
      value: short(p.value), pill: gainPill(p.value - p.paid, 'Endring siden kjøpet (med oppussing)'),
      side: h('div', { class: 'vc-rent' }, [
        h('span', { class: 'vc-rent-value', text: p.renovating > 0 ? '0' : short(Investments.propertyRent(p)) }),
        h('span', { class: 'muted', text: 'leie/mnd' })
      ]),
      extra: extra,
      // Fase 58: oppussing, lån og salg som egne knapper (ikke bak «⋯»).
      actions: [renoBtn, loanBtn,
        btn('sellProperty', p.id, 'Selg (ca. ' + short(sale.got) + ')', false, 'secondary danger', { 'data-name': name + ' for ca. ' + fmt(sale.got) })],
      note: why ? 'Oppussing: ' + why.replace(/\.$/, '') + '.' : 'Pusse opp for ' + short(rg.cost) + ': +' + short(rg.value) + ' i verdi og +' + short(rg.rent) + '/mnd i leie, men ' + rg.months + ' mnd uten leie.' +
        (p.loan ? '' : ' Boliglån nå: ' + pctText(rate) + ' rente i året.'),
      noteCls: why ? 'muted' : ''
    });
  }

  // Utbygging (fase 18): ett kort per prosjekt, med knappene som passer til stadiet.
  function projectCard(state, p) {
    var c = Config.investments, k = Build.kindDef(p.kind), worth = Build.projectWorth(state, p), actions = [], extra = null, side = null, projWhy = null;
    if (p.stage === 'tomt') {
      var why = Build.problem(state, 'start', p.id), cost = Build.buildPrice(state, p.kind, p.market);
      projWhy = why;
      actions.push(btn('startBuild', p.id, 'Start bygging (' + short(cost) + ')', !!why, 'primary', { title: why || k.months + ' måneder', 'data-price': cost, 'data-what': 'byggingen av ' + k.label.toLowerCase() }));
      actions.push(btn('sellPlot', p.id, 'Selg tomta', false, 'secondary',
        { 'data-confirm': 'Selge tomta i ' + World.market(p.market).name + ' for ca. ' + fmt(Build.plotPrice(state, p.kind, p.market) * c.plotSellShare) + '?' }));
    } else if (p.stage === 'bygger') {
      var total = k.months, done = Math.max(0, total - p.monthsLeft);
      side = h('div', { class: 'vc-rent' }, [h('span', { class: 'vc-rent-value', text: p.monthsLeft + ' mnd' }), h('span', { class: 'muted', text: 'igjen' })]);
      extra = h('div', { class: 'vc-extra' }, [
        K.bar(done / total * 100, p.waiting ? 'bad' : 'good', done + ' av ' + total + ' måneder bygget'),
        p.waiting ? h('p', { class: 'warn small', text: '⏸ Står stille: trenger ' + fmt(p.waiting) + ' i privat formue for å fortsette.' }) : null,
        p.delays ? h('div', { class: 'vc-tags' }, [K.pill(p.delays + (p.delays === 1 ? ' forsinkelse' : ' forsinkelser'), 'warn')]) : null
      ]);
    } else {
      var sellGot = Build.finishedValue(state, p.kind, p.market) * c.property.sellShare, keepWhy = Build.problem(state, 'keep', p.id);
      projWhy = keepWhy ? 'Behold: ' + keepWhy : null;
      actions.push(btn('sellProject', p.id, 'Selg for ' + short(sellGot), false, 'primary',
        { 'data-confirm': 'Selge ' + Build.name(p).toLowerCase() + ' for ca. ' + fmt(sellGot) + '?' }));
      actions.push(btn('keepProject', p.id, 'Behold og lei ut', !!keepWhy, 'secondary',
        { title: keepWhy || 'Blir ' + k.units + (k.units === 1 ? ' bolig' : ' boliger') + ' du kan leie ut' }));
    }
    var stage = { tomt: ['Tomt', 'muted'], bygger: ['Bygges', 'warn'], ferdig: ['Ferdig', 'good'] }[p.stage];
    return vcard({
      icon: k.icon, cls: 'project owned stage-' + p.stage,
      title: [h('span', { text: k.label }), K.countryBadge(p.market), h('span', { class: 'vc-sub', text: World.market(p.market).name }), K.pill(stage[0], stage[1])],
      value: short(worth), pill: gainPill(worth - p.paid, p.stage === 'bygger' ? 'Under bygging regnes verdien som det du har betalt' : 'Verdi nå mot det du har betalt'),
      side: side, extra: extra, actions: actions.length ? actions : null,
      note: projWhy ? whyText(projWhy) : null, noteCls: 'bad',
      meta: 'Betalt ' + short(p.paid) + '. Ferdig verdt ca. ' + short(Build.finishedValue(state, p.kind, p.market)) + ' i dag.'
    });
  }

  function renderProperties(state, box) {
    var c = Config.investments, inv = state.investments, w = state.personalWealth, n = inv.properties.length;
    if (inv.projects.length) {
      box.appendChild(h('h3', { class: 'section-title', text: 'Utbygging (' + inv.projects.length + ' av ' + c.maxProjects + ')' }));
      var pg = h('div', { class: 'vgrid' });
      inv.projects.forEach(function (p) { pg.appendChild(projectCard(state, p)); });
      box.appendChild(pg);
    }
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
        title: 'Kostnadsnivå ' + Math.round(m.costLevel * 100) + ' %' + (id !== 'norge' ? ', valuta ' + m.currency : '') }, [K.countryBadge(id), h('span', { text: m.name }),
          h('span', { class: 'pick-chip-sub muted', text: marketTag(state, id) })]));   // fase 58: prisnivå og valuta synlig
    });
    box.appendChild(markets);
    var t = Investments.typeDef(buyType), price = Investments.propertyPrice(state, buyType, buyMarket);
    var buyWhy = Investments.buyProblem(state, buyType, buyMarket);
    box.appendChild(h('div', { class: 'buy-row' }, [
      h('p', { class: 'muted small', text: t.text + (buyMarket !== 'norge' ? ' Verdien følger ' + World.market(buyMarket).currency + '.' : '') }),
      btn('buyProperty', buyType, 'Kjøp ' + t.label.toLowerCase() + ' i ' + World.market(buyMarket).name + ' for ' + short(price), !!buyWhy, 'primary',
        { 'data-arg2': buyMarket, 'data-price': price, 'data-what': t.label.toLowerCase() + ' i ' + World.market(buyMarket).name }),
      buyWhy ? h('p', { class: 'vc-note bad', text: buyWhy + '.' }) : null
    ]));

    // Eller bygg selv: kjøp en tomt i landet du har valgt
    box.appendChild(h('h3', { class: 'section-title', text: 'Eller bygg selv i ' + World.market(buyMarket).name }));
    var bg = h('div', { class: 'vgrid' });
    c.projects.forEach(function (k) {
      var plot = Build.plotPrice(state, k.id, buyMarket), cost = Build.buildPrice(state, k.id, buyMarket), fin = Build.finishedValue(state, k.id, buyMarket);
      var why = Build.problem(state, 'buy', { kind: k.id, market: buyMarket });
      bg.appendChild(vcard({
        icon: k.icon, cls: 'empty',
        title: [h('span', { text: k.label }), h('span', { class: 'vc-sub', text: k.units + (k.units === 1 ? ' enhet' : ' enheter') + ' · ' + k.months + ' mnd' })],
        value: short(plot), pill: K.pill('ferdig verdt ' + short(fin), 'muted'),
        actions: [btn('buyPlot', k.id, 'Kjøp tomt (' + short(plot) + ')', !!why, '', { title: why || '', 'data-arg2': buyMarket, 'data-price': plot, 'data-what': 'tomt til ' + k.label.toLowerCase() })],
        note: why ? whyText(why) : null, noteCls: 'bad',
        meta: k.text + ' Bygging ca. ' + short(cost) + ' til, og det kan bli forsinkelser som koster ekstra.'
      }));
    });
    box.appendChild(bg);
  }

  // Samling (fase 18): månedens auksjon og samleobjektene du eier.
  function renderCollection(state, box) {
    var c = Config.investments, inv = state.investments, coll = inv.collection;
    var relief = Collect.relief(state), prestige = Collect.prestige(state);
    if (coll.length) {
      var val = Collect.value(state), paid = coll.reduce(function (s, x) { return s + x.paid; }, 0);
      box.appendChild(h('h3', { class: 'section-title', text: 'Din samling (' + coll.length + ' av ' + c.maxCollectibles + ') · ' + short(val) + ' · ' + signed(val - paid) }));
      var g = h('div', { class: 'vgrid' });
      coll.forEach(function (x) {
        var t = Collect.typeDef(x.type);
        var actions = x.selling > 0
          ? [K.pill('På auksjon, svar om ' + x.selling + ' mnd', 'warn'), btn('cancelSale', x.id, 'Trekk tilbake', false, 'secondary')]
          : [btn('sellCollectible', x.id, 'Selg på auksjon', false, 'secondary', {
              title: 'Tar ' + t.sellMonths + ' mnd. Auksjonshuset tar ' + Math.round(t.fee * 100) + ' %.',
              'data-confirm': 'Sende ' + x.name + ' til auksjon? Det tar ' + t.sellMonths + ' mnd, og auksjonshuset tar ' + Math.round(t.fee * 100) + ' %. Budene kan bli høyere eller lavere enn verdien.' })];
        g.appendChild(vcard({
          icon: t.icon, cls: 'collectible owned',
          title: [h('span', { text: x.name }), h('span', { class: 'vc-sub', text: t.label })],
          value: short(x.value), pill: gainPill(x.value - x.paid, 'Anslått verdi mot det du betalte'),
          actions: actions,
          meta: 'Kjøpt ' + Engine.dateText(x.boughtDay) + ' for ' + short(x.paid) + '.'
        }));
      });
      box.appendChild(g);
    }
    var lots = Collect.lots(state);
    box.appendChild(h('h3', { class: 'section-title', text: 'Månedens auksjon' }));
    var lg = h('div', { class: 'vgrid' });
    lots.forEach(function (lot) {
      var t = Collect.typeDef(lot.type), est = Collect.estimate(lot), why = Collect.problem(state, lot.id);
      lg.appendChild(vcard({
        icon: t.icon, cls: lot.sold ? 'empty sold' : 'empty',
        title: [h('span', { text: lot.name }), h('span', { class: 'vc-sub', text: t.label })],
        value: short(lot.price), pill: lot.sold ? K.pill('Solgt', 'muted') : K.pill('anslag ' + short(est[0]) + '–' + short(est[1]), 'muted'),
        actions: lot.sold ? null : [btn('buyLot', lot.id, 'Kjøp for ' + short(lot.price), !!why, 'primary', { title: why || 'Hva den egentlig er verdt, ser du først etter kjøpet', 'data-price': lot.price, 'data-what': lot.name })],
        note: lot.sold ? null : why ? whyText(why) : 'Verdien ser du først etter kjøpet.', noteCls: why ? 'bad' : 'muted',
        meta: t.text
      }));
    });
    box.appendChild(lg);
    box.appendChild(h('p', { class: 'muted small', text: 'Nye objekter kommer hver måned. Samlingen stiger med ca. ' +
      c.collectibles.map(function (t) { return t.label.toLowerCase() + ' ' + pctText(t.appreciation); }).join(', ') + ' i året, men svinger mye. ' +
      (relief > 0 ? 'Nå gir den ' + Math.round(relief * 100) + ' % mindre stress og +' + prestige + ' i prestisje.' : 'Den gir litt mindre stress og noe prestisje.') }));
  }

  function renderStartups(state, box) {
    var c = Config.investments.startup, inv = state.investments, w = state.personalWealth, st = inv.startups;
    box.appendChild(vcard({
      icon: '🚀', cls: st.length ? 'owned' : 'empty', title: 'Invester i et oppstartsselskap',
      value: short(c.ticket),
      actions: [btn('startup', '', 'Invester ' + short(c.ticket), w < c.ticket || st.length >= c.max, 'primary', { 'data-price': c.ticket, 'data-what': 'en andel i et oppstartsselskap' })],
      note: st.length >= c.max ? 'Du har ' + c.max + ' om gangen. Vent på svar.' : w < c.ticket ? 'Mangler ' + short(c.ticket - w) + ' i privat formue.' : null, noteCls: 'bad',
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
      inv.history.length, Math.floor(w / 1000), state.day >> 5, Investments.inCrisis(state), inv.projects, inv.collection, inv.lots, inv.reinvest,
      inv.dividends.total, Investments.marketPhase(state).id]);
    if (key === invKey || busy(el.investments)) return;
    invKey = key;
    el['investments-summary'].textContent = 'Til rådighet: ' + fmt(w);
    var box = el.investments;
    box.innerHTML = '';
    box.appendChild(tabs(state));
    var panel = h('div', { class: 'inv-panel', role: 'tabpanel' });
    if (tab === 'fond') renderFunds(state, panel);
    else if (tab === 'boliger') renderProperties(state, panel);
    else if (tab === 'samling') renderCollection(state, panel);
    else renderStartups(state, panel);
    box.appendChild(panel);
  }

  function render(state) {
    lastState = state;
    if (!state.investments) return;
    renderPortfolio(state);
    renderInvestments(state);
  }

  return { init: init, render: render, owns: owns };
})();
