// Finansiering: banklån og investor.
var UIFinance = (function () {
  var K = UIKit, $ = K.$, h = K.h, fmt = K.fmt, short = K.short, trend = K.trend, round1 = K.round1;
  var setList = K.setList, bar = K.bar, stars = K.stars, pct = K.pct;
  var lineChart = K.lineChart, monthChart = K.monthChart;
  var el = {}, handlers = {}, lastState = null;
  function isUnlocked(state, tab) { return UI.isUnlocked(state, tab); }
  function showTab(tab) { UI.showTab(tab); }
  function grab(ids) { ids.forEach(function (id) { el[id] = $(id); }); }

  function init(hd) {
    handlers = hd;
    grab(['loan-info', 'loan-buttons', 'loans', 'ownership', 'investor']);
    el['loan-buttons'].addEventListener('click', function (e) {
      var b = e.target.closest('[data-loan]');
      if (b) handlers.takeLoan(Number(b.dataset.loan));
    });
    el.investor.addEventListener('click', function (e) {
      var b = e.target.closest('[data-investor]');
      if (b) handlers.investor(b.dataset.investor === 'yes');
    });
  }

  function render(state) {
    lastState = state;
    renderFinance(state);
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

  return { init: init, render: render };
})();
