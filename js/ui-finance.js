// Finansiering: banklån og investor.
var UIFinance = (function () {
  var K = UIKit, $ = K.$, h = K.h, fmt = K.fmt, short = K.short, trend = K.trend, round1 = K.round1;
  var setList = K.setList, bar = K.bar, stars = K.stars, pct = K.pct;
  var lineChart = K.lineChart, monthChart = K.monthChart;
  var el = {}, handlers = {}, lastState = null;
  var loanTypeId = 'bank';   // valgt låntype (bare visning)
  var chartKey = null, chartGeom = null, kpiKey = null, loansKey = null, ownKey = null;
  function isUnlocked(state, tab) { return UI.isUnlocked(state, tab); }
  function showTab(tab) { UI.showTab(tab); }
  function grab(ids) { ids.forEach(function (id) { el[id] = $(id); }); }

  function init(hd) {
    handlers = hd;
    grab(['loan-types', 'loan-info', 'loan-buttons', 'loans', 'loans-title', 'ownership-box', 'investor', 'finance-kpis', 'debt-chart', 'debt-summary']);
    K.chartTip(el['debt-chart'], $('debt-tip'), $('debt-dot'), function () { return chartGeom; });
    el['loan-buttons'].addEventListener('click', function (e) {
      var b = e.target.closest('[data-loan]');
      if (b) handlers.takeLoan(Number(b.dataset.loan), loanTypeId);
    });
    el['loan-types'].addEventListener('click', function (e) {
      var b = e.target.closest('[data-loan-type]');
      if (b && lastState) { loanTypeId = b.dataset.loanType; renderFinance(lastState); }
    });
    el.investor.addEventListener('click', function (e) {
      var b = e.target.closest('[data-investor]');
      if (b) handlers.investor(b.dataset.investor === 'yes');
    });
  }

  function render(state) {
    lastState = state;
    renderFinance(state);
    renderChart(state);
  }

  function lastMonth(state) { return state.monthHistory[state.monthHistory.length - 1] || null; }

  // Nøkkeltall øverst (fase 20): gjeld mot taket, renter, avdrag per måned og eierandel.
  function renderKpis(state, debt) {
    var max = Engine.maxDebt(state), m = lastMonth(state);
    var interest = m && m.costs ? m.costs.renter || 0 : null;
    var monthly = state.loans.reduce(function (s2, l) { return s2 + l.payment; }, 0);
    var key = [Math.round(debt / 1000), Math.round(max / 1000), interest, monthly, Math.round(state.ownership * 10), Math.round(state.money / 1000)].join('|');
    if (key === kpiKey) return;
    kpiKey = key;
    var box = el['finance-kpis'];
    var use = max > 0 ? debt / max : 0;
    // Fase 25: kortene oppdateres på stedet, med minigraf og stolpe farget etter nivå.
    K.kpiCards(box, [
      { key: 'debt', label: 'Gjeld', value: debt ? short(debt) : 'Ingen', cls: debt ? '' : 'good', note: 'av maks ' + short(max), spark: K.history(state, 'debt'),
        title: 'Gjeld: ' + Engine.formatMoney(debt) + ' av maks ' + Engine.formatMoney(max),
        extra: K.levelBar(use * 100, { warn: 50, bad: 80, title: Math.round(use * 100) + ' % av det du kan låne',
          note: use > 0.8 ? 'Nær taket – lite rom for nye lån' : use > 0.5 ? 'Over halvparten av taket' : debt ? 'God avstand til taket' : '' }) },
      { key: 'pay', label: 'Avdrag og renter', value: monthly ? short(monthly) + '/mnd' : '–', note: state.loans.length ? state.loans.length + ' lån' : 'ingen lån' },
      { key: 'interest', label: 'Renter forrige mnd', value: interest === null ? '–' : short(interest), cls: interest ? 'bad' : '', note: 'inkl. purregebyr' },
      { key: 'cash', label: 'Kassa', raw: state.money, format: short, cls: state.money < 0 ? 'bad' : '', spark: K.history(state, 'cash'),
        note: debt ? 'netto ' + short(state.money - debt) + ' etter lånene' : 'ingen lån å trekke fra', title: 'Kassa: ' + Engine.formatMoney(state.money) }
    ]);
  }

  // Ett kort per lån (fase 20): restgjeld, rente, måneder igjen og hvor mye som er nedbetalt.
  function renderLoans(state) {
    var key = JSON.stringify(state.loans.map(function (l) { return [l.id, Math.round(l.remaining), l.paymentsLeft]; }));
    if (key === loansKey) return;
    loansKey = key;
    var box = el.loans;
    box.innerHTML = '';
    el['loans-title'].textContent = state.loans.length ? 'Lånene dine (' + state.loans.length + ')' : 'Lånene dine';
    if (!state.loans.length) {
      box.appendChild(h('p', { class: 'muted small', text: 'Du har ingen lån. Lån kan gi fart, men renter og avdrag må betales hver måned.' }));
      return;
    }
    state.loans.forEach(function (loan) {
      var t = Engine.loanType(loan.type || 'bank'), rate = loan.rate !== undefined ? loan.rate : t.annualRate;
      var total = t.months || loan.paymentsLeft, paid = loan.principal ? 1 - loan.remaining / loan.principal : 0;
      var dueIn = Math.max(0, loan.nextDueDay - state.day);
      box.appendChild(h('div', { class: 'loan-card' }, [
        h('div', { class: 'loan-head' }, [
          h('strong', { text: loan.label || 'Banklån' }),
          K.pill(String(Math.round(rate * 1000) / 10).replace('.', ',') + ' % rente', 'muted'),
          h('span', { class: 'muted small', text: 'lånte ' + short(loan.principal) })
        ]),
        h('div', { class: 'loan-main' }, [
          h('div', null, [h('span', { class: 'loan-big', text: short(loan.remaining) }), h('span', { class: 'muted small', text: ' igjen' })]),
          h('div', { class: 'loan-side' }, [
            h('span', { text: short(loan.payment) + '/mnd' }),
            h('span', { class: 'muted small', text: loan.paymentsLeft + ' av ' + total + ' mnd igjen · neste om ' + dueIn + ' d' })
          ])
        ]),
        bar(paid * 100, 'good', Math.round(paid * 100) + ' % nedbetalt'),
        h('span', { class: 'muted small', text: Math.round(paid * 100) + ' % nedbetalt' })
      ]));
    });
  }

  // Eierskapet som ring (fase 20): din andel mot investorer og aksjonærer.
  function renderOwnership(state) {
    var own = Math.max(0, Math.min(100, state.ownership));
    var key = Math.round(own * 10) + '|' + (state.stock && state.stock.listed ? 1 : 0);
    if (key === ownKey) return;
    ownKey = key;
    var box = el['ownership-box'];
    box.innerHTML = '';
    var NS = 'http://www.w3.org/2000/svg', R = 36, C = 2 * Math.PI * R;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 96 96');
    svg.setAttribute('class', 'own-ring');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Du eier ' + Engine.formatPercent(own) + ' av selskapet');
    function circle(cls, dash, offset) {
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', 48); c.setAttribute('cy', 48); c.setAttribute('r', R);
      c.setAttribute('class', cls);
      if (dash !== undefined) { c.setAttribute('stroke-dasharray', dash + ' ' + (C - dash)); c.setAttribute('stroke-dashoffset', offset); }
      svg.appendChild(c);
    }
    circle('own-others');
    if (own > 0) circle('own-you', C * own / 100, C / 4);
    var txt = document.createElementNS(NS, 'text');
    txt.setAttribute('x', 48); txt.setAttribute('y', 53); txt.setAttribute('text-anchor', 'middle'); txt.setAttribute('class', 'own-text');
    txt.textContent = Math.round(own) + ' %';
    svg.appendChild(txt);
    var others = state.stock && state.stock.listed ? 'Investorer og aksjonærer' : 'Investorer';
    box.appendChild(svg);
    box.appendChild(h('ul', { class: 'own-legend' }, [
      h('li', null, [h('span', { class: 'own-dot own-you-bg', 'aria-hidden': 'true' }), h('span', { text: 'Deg ' + Engine.formatPercent(own) })]),
      own < 100 ? h('li', null, [h('span', { class: 'own-dot own-others-bg', 'aria-hidden': 'true' }), h('span', { text: others + ' ' + Engine.formatPercent(100 - own) })]) : null,
      h('li', { class: 'muted small', text: own >= 50 ? 'Du har flertallet og bestemmer selv.' : 'Du har ikke lenger flertallet – andre eiere kan presse deg.' })
    ]));
  }

  // Gjeld og kassa per måned (fase 20).
  function renderChart(state) {
    if (UI.activeTab && UI.activeTab() !== 'finans') return;
    // Måneder fra før fase 20 mangler lånetallet: da starter grafen når tallene finnes.
    var all = state.monthHistory.filter(function (m) { return m.cash !== undefined; });
    var withDebt = all.filter(function (m) { return m.debt !== undefined; });
    var hist = (withDebt.length ? withDebt : all).slice(-24);
    var key = hist.length + '|' + (hist.length ? hist[hist.length - 1].endDay : 0) + '|' + el['debt-chart'].clientWidth;
    if (key === chartKey) return;
    chartKey = key;
    var cash = hist.map(function (m) { return m.cash || 0; });
    var debt = hist.map(function (m) { return m.debt || 0; });
    var has = hist.some(function (m) { return m.debt !== undefined; });
    chartGeom = K.lineChart(el['debt-chart'], cash, { fmtY: short, minZero: true, color: 'good', height: 200,
      extra: has ? [{ data: debt, color: 'bad' }] : [], legend: has ? [{ label: 'Kassa', color: 'good' }, { label: 'Banklån', color: 'bad' }] : null,
      empty: 'Grafen fylles ut når den første måneden er over.' });
    if (chartGeom) {
      chartGeom.tip = function (i) {
        var m = hist[i], cal = Engine.calendar(m.endDay || 1);
        var lines = [Engine.capitalize(Config.monthNames[cal.month]) + ' år ' + cal.year, 'Kassa: ' + short(m.cash || 0)];
        if (m.debt !== undefined) lines.push('Banklån: ' + short(m.debt));
        if (m.costs) lines.push('Renter: ' + short(m.costs.renter || 0));
        return lines;
      };
    }
    var withInt = hist.filter(function (m) { return m.costs; });
    var sumInt = withInt.reduce(function (s2, m) { return s2 + (m.costs.renter || 0); }, 0);
    el['debt-summary'].textContent = hist.length
      ? 'Kassa ' + short(cash[cash.length - 1]) + (has ? ' · banklån ' + short(debt[debt.length - 1]) : '') +
        (withInt.length ? ' · renter siste ' + withInt.length + ' mnd: ' + short(sumInt) : '')
      : 'Ingen måneder ennå.';
  }

  function renderFinance(state) {
    var debt = Engine.debt(state);
    $('finance-summary').textContent = (debt > 0 ? 'Gjeld ' + fmt(debt) + ' av maks ' + fmt(Engine.maxDebt(state)) : 'Ingen banklån · du kan låne inntil ' +
      fmt(Engine.maxDebt(state))) + ' · du eier ' + Math.round(state.ownership) + ' % av selskapet';
    var t = Engine.loanType(loanTypeId);
    if (Engine.loanTypeBlocked(state, t.id)) { loanTypeId = 'bank'; t = Engine.loanType('bank'); }
    el['loan-types'].innerHTML = '';
    Config.loanTypes.forEach(function (lt) {
      var blocked = Engine.loanTypeBlocked(state, lt.id);
      var b = h('button', { class: 'small' + (lt.id === t.id ? ' active' : ''), 'data-loan-type': lt.id,
        'aria-pressed': String(lt.id === t.id), text: lt.label + ' · ' + Math.round(lt.annualRate * 100) + ' %',
        title: blocked || lt.text });
      if (blocked) b.disabled = true;
      el['loan-types'].appendChild(b);
    });
    el['loan-info'].textContent = t.text + ' ' + Math.round(t.annualRate * 100) + ' % rente, ' + t.months +
      ' måneder. Gjeld nå: ' + fmt(debt) + ' av maks ' + fmt(Engine.maxDebt(state)) + '.';
    el['loan-buttons'].innerHTML = '';
    Config.loan.options.forEach(function (amount) {
      if (amount > Engine.maxDebt(state)) return;
      if (t.maxTotal && amount > t.maxTotal) return;
      var b = h('button', { 'data-loan': amount, text: 'Lån ' + fmt(amount),
        title: fmt(Engine.loanPayment(amount, t.id)) + ' i måneden' });
      if (!Engine.canTakeLoan(state, amount, t.id)) b.disabled = true;
      el['loan-buttons'].appendChild(b);
    });
    renderKpis(state, debt);
    renderLoans(state);
    renderOwnership(state);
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
    } else if (state.stock && state.stock.listed) {
      el.investor.appendChild(h('p', { class: 'muted small', text: 'Selskapet er på børsen. Nye eiere kjøper aksjer der i stedet (se «Børs» i Konsern).' }));
    } else if (state.ownership <= Config.investor.minOwnership) {
      el.investor.appendChild(h('p', { class: 'muted small', text: 'Ingen investorer vil gå inn når du eier så lite selv.' }));
    } else {
      var days = state.investorNextDay - state.day;
      el.investor.appendChild(h('p', { class: 'muted small',
        text: days > 0 ? 'Ingen tilbud akkurat nå. Investorer tar kontakt om ' + days + (days === 1 ? ' dag.' : ' dager.') + ' Godt overskudd gir bedre tilbud.'
          : 'Ingen tilbud akkurat nå. Investorer tar kontakt når selskapet går bedre – godt overskudd gir bedre tilbud.' }));
    }
  }

  return { init: init, render: render };
})();
