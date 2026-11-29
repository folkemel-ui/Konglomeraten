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
     'chart', 'log', 'save-status', 'game-over', 'game-over-text', 'start', 'industries', 'company-name'
    ].forEach(function (id) { el[id] = $(id); });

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

    document.addEventListener('keydown', function (e) {
      if (e.code === 'Space' && e.target.tagName !== 'INPUT') {
        e.preventDefault();
        handlers.togglePause();
      }
    });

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
      handlers.startGame(selectedIndustry, el['company-name'].value);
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

  function render(state, speed) {
    lastState = state;
    if (!state) return;
    var b = Engine.industry(state);
    var biz = state.business;

    el.day.textContent = 'Dag ' + state.day;
    el.weekday.textContent = Engine.weekday(state.day) + (Engine.isWeekend(state.day) ? ' (helg)' : '');
    el.money.textContent = fmt(state.money);
    el.money.classList.toggle('negative', state.money < 0);
    document.querySelectorAll('[data-speed]').forEach(function (btn) {
      btn.classList.toggle('active', Number(btn.dataset.speed) === speed);
    });

    renderAlerts(state);
    renderBusiness(state, b, biz);
    renderToday(state, b);
    renderHours(state, b);
    renderCashflow(state);
    renderFinance(state);
    renderLog(state);
    drawChart(state);

    el['game-over'].classList.toggle('hidden', !state.gameOver);
    if (state.gameOver) {
      el['game-over-text'].textContent = state.gameOverReason + ' ' + biz.name + ' overlevde ' + state.day +
        ' dager og solgte ' + state.totals.sold.toLocaleString('nb-NO') + ' ' + b.unit + '.';
    }
  }

  function renderAlerts(state) {
    el.alerts.innerHTML = '';
    var overdue = state.bills.filter(function (x) { return x.overdue; });
    overdue.forEach(function (bill) {
      var left = Config.graceDays - (state.day - bill.dueDay);
      el.alerts.appendChild(h('div', { class: 'alert bad',
        text: bill.text + ' (' + fmt(bill.amount) + ') er forfalt. Betal innen ' + left + ' dager, ellers blir du slått konkurs.' }));
    });
    if (!Engine.adminOk(state)) {
      el.alerts.appendChild(h('div', { class: 'alert',
        text: 'Papirarbeidet hoper seg opp (' + round1(state.adminBacklog) + ' timer etter). Regninger betales ikke automatisk, og butikker får ikke fakturaer. Sett av mer tid til administrasjon, eller betal regninger selv.' }));
    }
  }

  function renderBusiness(state, b, biz) {
    el['biz-name'].textContent = biz.name;
    el['biz-industry'].textContent = b.label;
    el['price-label'].textContent = 'Pris per ' + (b.unit === 'kopper' ? 'kopp' : 'plagg');
    el['production-label'].textContent = 'Ønsket produksjon per dag (' + b.unit + ')';
    if (document.activeElement !== el.price) el.price.value = biz.price;
    if (document.activeElement !== el.production) el.production.value = biz.production;

    var cap = Engine.capacity(state);
    el['price-hint'].textContent = 'Kostnad ' + fmt(b.unitCost) + ' · fortjeneste ' + fmt(biz.price - b.unitCost) + ' per salg';
    el['production-hint'].textContent = 'Du rekker ' + cap + ' ' + b.unit + ' med ' + state.hours.production +
      ' timer i produksjon' + (biz.production > cap ? ' – mer tid til produksjon trengs' : '');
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
    rows.push(['Varekostnad' + (b.supplierCreditDays > 0 ? ' (på kreditt)' : ''), '−' + fmt(t.materialCost), 'bad']);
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
    var sales = Math.round(Engine.salesMultiplier(hrs.sales) * 100);
    var backlog = state.adminBacklog;
    var adminDiff = hrs.admin - b.adminNeeded;
    var adminText = 'Trenger ' + b.adminNeeded + ' t/dag · ' +
      (backlog > 0 ? round1(backlog) + ' t etter' : 'à jour') +
      (adminDiff < 0 ? ' (øker ' + round1(-adminDiff) + ' t/dag)' : '');
    var adminBar = Math.min(100, backlog / Config.adminBacklogThreshold * 100);

    var rows = [
      { key: 'production', name: 'Produksjon', effect: 'Du rekker ' + Engine.capacity(state) + ' ' + b.unit + ' per dag' },
      { key: 'sales', name: 'Salg', effect: 'Salgseffekt ' + sales + ' % av normalt' },
      { key: 'admin', name: 'Administrasjon', effect: adminText,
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
    el['hours-total'].textContent = used + ' av ' + Config.hoursPerDay + ' timer brukt' + (free > 0 ? ' · ' + free + ' t fri' : '');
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
      ' måneder. Gjeld nå: ' + fmt(debt) + ' av maks ' + fmt(Config.loan.maxDebt) + '.';
    el['loan-buttons'].innerHTML = '';
    Config.loan.options.forEach(function (amount) {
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

  function round1(n) { return Math.round(n * 10) / 10; }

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

  return { init: init, render: render, showStart: showStart, setSaveStatus: setSaveStatus };
})();
