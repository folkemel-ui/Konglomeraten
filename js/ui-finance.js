// Finansiering: banklån og investor.
var UIFinance = (function () {
  var K = UIKit, $ = K.$, h = K.h, fmt = K.fmt, short = K.short, trend = K.trend, round1 = K.round1;
  var setList = K.setList, bar = K.bar, stars = K.stars, pct = K.pct;
  var lineChart = K.lineChart, monthChart = K.monthChart;
  var el = {}, handlers = {}, lastState = null;
  var loanTypeId = 'bank';   // valgt låntype (bare visning)
  var chartKey = null, chartGeom = null, kpiKey = null, loansKey = null, ownKey = null, creditKey = null, insureKey = null;
  function isUnlocked(state, tab) { return UI.isUnlocked(state, tab); }
  function showTab(tab) { UI.showTab(tab); }
  function grab(ids) { ids.forEach(function (id) { el[id] = $(id); }); }

  function init(hd) {
    handlers = hd;
    grab(['loan-types', 'loan-info', 'loan-buttons', 'loans', 'loans-title', 'ownership-box', 'investor', 'finance-kpis', 'debt-chart', 'debt-summary', 'bonds']);
    // Fase 72: obligasjoner
    el.bonds.addEventListener('click', function (e) {
      var b = e.target.closest('[data-bond]');
      if (!b || b.disabled || !lastState) return;
      var p = Engine.bondPlan(lastState, Number(b.dataset.bond));
      if (p.problem) return;
      UIKit.ask('Selge obligasjoner for ' + fmt(p.amount) + '? Du får ' + fmt(p.net) + ' etter gebyret, betaler ' + fmt(p.interest) + ' i renter hver måned (' +
        pctText(p.rate) + '), og hele ' + fmt(p.amount) + ' forfaller om ' + Math.round(p.months / 12) + ' år.', { title: 'Obligasjonslån', ok: 'Selg obligasjoner' },
        function () { handlers.issueBond(p.amount); });
    });
    K.chartTip(el['debt-chart'], $('debt-tip'), $('debt-dot'), function () { return chartGeom; });
    el['loan-buttons'].addEventListener('click', function (e) {
      var b = e.target.closest('[data-loan]');
      if (b) handlers.takeLoan(Number(b.dataset.loan), loanTypeId);
    });
    el['loan-types'].addEventListener('click', function (e) {
      var b = e.target.closest('[data-loan-type]');
      if (b && lastState) { loanTypeId = b.dataset.loanType; renderFinance(lastState); }
    });
    // Fase 109: utbytte til deg selv (når konsernet ikke er på børs)
    $('owner-div').addEventListener('click', function (e) {
      var b = e.target.closest('[data-owner-div]');
      if (!b || b.disabled || !lastState) return;
      var p = Endgame.ownerPlan(lastState, Number(b.dataset.ownerDiv));
      if (p.problem) return;
      UIKit.ask('Ta ut ' + fmt(p.amount) + ' fra kassa? Skatten er ' + fmt(p.tax) + ', og ' + fmt(p.yours) + ' går til privat formue. Pengene kommer ikke tilbake til selskapet.',
        { title: 'Utbytte til deg', ok: 'Ta ut ' + short(p.amount) }, function () { handlers.ownerDividend(p.share); });
    });
    // Fase 30: forsikringene slås av og på
    $('insurance').addEventListener('change', function (e) {
      var cb = e.target.closest('[data-insure]');
      if (cb) handlers.insure(cb.dataset.insure, cb.checked);
      if (e.target.id === 'steward-insure') handlers.stewardInsure(e.target.checked);   // fase 95
    });
    // Fase 36: valutasikring
    $('hedges').addEventListener('click', function (e) {
      var b = e.target.closest('[data-hedge]');
      if (b && !b.disabled) handlers.hedge(b.dataset.hedge, b.dataset.on === '1');
    });
    // Fase 46: å gi bort en del av selskapet kan ikke angres – spør først.
    el.investor.addEventListener('click', function (e) {
      var b = e.target.closest('[data-investor]');
      if (!b) return;
      if (b.dataset.investor !== 'yes') { handlers.investor(false); return; }
      var offer = lastState && Engine.investorOffer(lastState);
      if (!offer) return;
      UIKit.ask('Gi bort ' + Math.round(offer.share * 100) + ' % av selskapet for ' + Engine.formatMoney(offer.amount) + '? Det kan ikke angres: du eier ' +
        Engine.formatPercent(lastState.ownership * (1 - offer.share)) + ' etterpå.', { title: 'Investor', ok: 'Ta imot', cancel: 'Avbryt' }, function () { handlers.investor(true); });
    });
    // Fase 46: betal ned lån før tiden
    el.loans.addEventListener('click', function (e) {
      var rf = e.target.closest('[data-refinance]');   // fase 72
      if (rf && !rf.disabled) { handlers.refinance(Number(rf.dataset.refinance)); return; }
      var b = e.target.closest('[data-repay]');
      if (!b || b.disabled) return;
      handlers.repayLoan(Number(b.dataset.repay), b.dataset.amount ? Number(b.dataset.amount) : undefined);
    });
  }

  function render(state) {
    lastState = state;
    renderFinance(state);
    renderChart(state);
    renderCredit(state);
    renderInsurance(state);
    renderHedges(state);
    renderOwnerDiv(state);
  }

  // Fase 109: utbytte til deg selv. Vises når kassa er stor og konsernet ikke er på børs.
  var ownerKey = null;
  function renderOwnerDiv(state) {
    var box = $('owner-div'), show = !state.stock.listed && state.money >= Config.endgame.minCash;
    box.hidden = !show;
    if (!show) { ownerKey = null; return; }
    var plans = Config.endgame.dividendShares.map(function (x) { return Endgame.ownerPlan(state, x); });
    var key = plans.map(function (p) { return p.amount; }).join('|') + ':' + (state.ownerPaid || 0);
    if (key === ownerKey) return;
    ownerKey = key;
    box.innerHTML = '';
    box.appendChild(h('h3', { text: 'Utbytte til deg' }));
    box.appendChild(h('p', { class: 'muted small', id: 'owner-div-note', text: plans[0].problem ? plans[0].problem + '.' :
      'Kassa over ' + Config.endgame.reserveYears + ' års resultat (' + short(plans[0].reserve) + ') kan tas ut. Skatten er ' + Math.round(Config.endgame.dividendTax * 100) + ' %.' +
      (state.ownerPaid ? ' Tatt ut hittil: ' + fmt(state.ownerPaid) + '.' : '') }));
    box.appendChild(h('div', { class: 'buttons' }, plans.map(function (p) {
      var b = h('button', { class: 'small secondary', 'data-owner-div': String(p.share), text: Math.round(p.share * 100) + ' %: ' + short(p.amount),
        title: p.problem || 'Du får ' + fmt(p.yours) + ' etter skatt' });
      b.disabled = !!p.problem;
      return b;
    })));
  }

  // Fase 36: valutasikring for land med egen valuta der du har selskaper.
  var hedgeKey = null;
  function rate2(r) { return r.toFixed(2).replace('.', ','); }
  function renderHedges(state) {
    var card = $('hedge-card');
    var list = Config.markets.filter(function (m) {
      return m.fxVolatility && state.subsidiaries.some(function (s) { return s.market === m.id; });
    });
    card.hidden = !list.length;
    if (!list.length) { hedgeKey = null; return; }
    var hd = state.hedges || {};
    var key = JSON.stringify(hd) + '|' + Math.floor(state.day / Config.monthLength) + '|' + list.map(function (m) {
      return m.id + ':' + rate2(World.spot(state, m.id)) + ':' + (World.hedgeProblem(state, m.id) || '') + ':' + short(World.hedgeFee(state, m.id));
    }).join(',');
    if (key === hedgeKey) return;
    hedgeKey = key;
    var on = list.filter(function (m) { return hd[m.id] && state.day < hd[m.id].until; });
    $('hedge-summary').textContent = on.length ? on.length + ' av ' + list.length + ' land er sikret' :
      'Ingen land er sikret. Faller kursen, blir overskuddet mindre verdt i kroner.';
    var box = $('hedges');
    box.innerHTML = '';
    list.forEach(function (m) {
      var x = hd[m.id], active = x && state.day < x.until, spot = World.spot(state, m.id);
      var text = active ? 'Låst til ' + rate2(x.rate) + ' (nå ' + rate2(spot) + ') · ' + Math.max(1, Math.ceil((x.until - state.day) / Config.monthLength)) +
        ' mnd igjen · ' + (x.auto ? 'fornyes' : 'fornyes ikke') : 'Kurs nå ' + rate2(spot) + ' · ett år koster ' + short(World.hedgeFee(state, m.id));
      var diff = active ? (x.rate - spot) / spot : 0;
      var btn;
      if (active && x.auto) btn = h('button', { class: 'small secondary', 'data-hedge': m.id, 'data-on': '0', text: 'Stopp fornyelse' });
      else if (active) btn = h('span', { class: 'muted small', text: 'Går ut' });
      else {
        var prob = World.hedgeProblem(state, m.id);
        btn = h('button', { class: 'small', 'data-hedge': m.id, 'data-on': '1', text: 'Sikre', title: prob || 'Lås kursen i ett år' });
        btn.disabled = !!prob;
      }
      box.appendChild(h('div', { class: 'insure-row opt-row' + (active ? ' on' : '') }, [
        UIKit.iconBox('💱', 'vc-icon'),
        h('span', { class: 'insure-main' }, [h('strong', { text: m.name + ' (' + m.currency + ')' }), h('span', { class: 'muted small', text: text })]),
        h('span', { class: 'insure-price ' + (diff > 0.005 ? 'good' : diff < -0.005 ? 'bad' : 'muted'), title: 'Hva sikringen gir nå',
          text: !active ? '' : Math.abs(diff) < 0.0005 ? '0 %' : (diff > 0 ? '+' : '−') + String(Math.round(Math.abs(diff) * 1000) / 10).replace('.', ',') + ' %' }),
        btn
      ]));
    });
  }

  function rateText(r) { return String(Math.round(r * 1000) / 10).replace('.', ',') + ' %'; }

  // ---------- Fase 30: kredittvurdering ----------
  function gradeTone(id) {
    var i = Config.credit.grades.findIndex(function (g) { return g.id === id; });
    return i <= 2 ? 'good' : i <= 3 ? 'muted' : i <= 5 ? 'warn' : 'bad';
  }

  function renderCredit(state) {
    if (!state.credit) return;
    var g = Credit.grade(state), live = Credit.calc(state);
    var key = [g.id, state.credit.score, live.score, state.credit.history.length, Group.loanRateFactor(state),
      live.parts.map(function (p) { return p.text; }).join(','), state.day < 360].join('|');
    if (key === creditKey) return;
    creditKey = key;
    var grades = Config.credit.grades, idx = grades.indexOf(g);
    var next = idx > 0 ? grades[idx - 1] : null;
    $('credit-summary').textContent = 'Karakter ' + g.id + ' (' + g.text.toLowerCase() + ') · ' + state.credit.score + ' av 100 poeng' +
      (g.rate !== 1 ? ' · ' + (g.rate < 1 ? '−' : '+') + Math.round(Math.abs(g.rate - 1) * 100) + ' % på renta' : ' · vanlig rente');
    var box = $('credit');
    box.innerHTML = '';
    var hist = state.credit.history.map(function (x) { return x.score; });
    box.appendChild(h('div', { class: 'credit-top' }, [
      h('div', { class: 'credit-grade tone-' + gradeTone(g.id), title: g.text }, [h('span', { text: g.id })]),
      h('div', { class: 'credit-main' }, [
        h('div', { class: 'credit-scale', 'aria-hidden': 'true' }, grades.slice().reverse().map(function (x) {
          return h('span', { class: x.id === g.id ? 'on tone-' + gradeTone(x.id) : '', text: x.id });
        })),
        bar(state.credit.score, gradeTone(g.id) === 'muted' ? '' : gradeTone(g.id), state.credit.score + ' av 100'),
        h('span', { class: 'muted small', text: next ? (next.min - state.credit.score) + ' poeng til ' + next.id + (live.score !== state.credit.score ? ' · nå ' + live.score + ' poeng (settes ved månedsslutt)' : '')
          : 'Toppkarakter' })
      ]),
      hist.length > 1 ? K.sparkline(hist, 'Poeng per måned') : null
    ]));
    // Fase 62: utgangspunktet øverst og summen nederst, så delene går opp
    var rows = h('ul', { class: 'credit-parts' });
    rows.appendChild(h('li', { class: 'credit-base' }, [
      h('span', { text: 'Utgangspunkt' }), h('span', { class: 'muted small', text: 'Alle selskaper starter her' }),
      h('span', { class: 'credit-pts', text: String(live.base) })
    ]));
    live.parts.forEach(function (p) {
      rows.appendChild(h('li', null, [
        h('span', { text: p.label }),
        h('span', { class: 'muted small', text: p.text }),
        h('span', { class: 'credit-pts ' + (p.points > 0 ? 'good' : p.points < 0 ? 'bad' : 'muted'), text: (p.points > 0 ? '+' : p.points < 0 ? '−' : '') + Math.abs(p.points) })
      ]));
    });
    rows.appendChild(h('li', { class: 'credit-sum' }, [
      h('span', { text: 'Sum' }),
      h('span', { class: 'muted small', text: live.sum !== live.score ? live.sum + ', men poengene holdes mellom 0 og 100' :
        live.score !== state.credit.score ? 'Poeng nå, settes ved månedsslutt' : '' }),
      h('span', { class: 'credit-pts', text: String(live.score) })
    ]));
    box.appendChild(rows);
    // Fase 62: hva karakteren betyr for renta, med vanlig rente ved siden av
    var sv = Credit.savings(state), bank = sv[0];
    box.appendChild(h('p', { class: 'muted small credit-rates', text: 'Rente på nye lån nå: ' + sv.map(function (x) {
      return x.label + ' ' + rateText(x.rate) + (Math.abs(x.rate - x.normal) > 0.0001 ? ' (vanlig ' + rateText(x.normal) + ')' : '');
    }).join(' · ') + '.' }));
    if (bank) box.appendChild(h('p', { class: 'credit-save ' + (bank.perYear > 0 ? 'good' : bank.perYear < 0 ? 'bad' : 'muted'), text: bank.perYear > 0
      ? g.id + ' sparer deg ca. ' + short(bank.perYear) + ' i året på et banklån på 1 mill.'
      : bank.perYear < 0 ? g.id + ' koster deg ca. ' + short(-bank.perYear) + ' ekstra i året på et banklån på 1 mill.'
      : g.id + ' gir vanlig rente. Fra ' + next.id + ' blir lånene billigere.' }));
  }

  // ---------- Fase 30: forsikring ----------
  function renderInsurance(state) {
    if (!state.insurance) return;
    var ins = state.insurance;
    var sti = state.steward && state.steward.insure, stOn = !!(sti && sti.on);
    var key = [JSON.stringify(ins.active), stOn, sti && sti.last ? sti.last.day : 0, state.steward ? state.steward.invest.profile : '', Insurance.totalPremium(state), ins.covered, ins.incidents.length, ins.claims.length,
      Config.insurance.types.map(function (t) { return Insurance.premium(state, t.id) + ':' + Insurance.risk(state, t.id).text; }).join(',')].join('|');
    if (key === insureKey) return;
    insureKey = key;
    var n = Insurance.activeCount(state), total = Insurance.totalPremium(state);
    $('insurance-summary').textContent = n ? n + ' av ' + Config.insurance.types.length + ' forsikringer · ' + short(total) + ' i måneden' +
      (ins.covered ? ' · har dekket ' + short(ins.covered) : '') : 'Ingen forsikringer. Brann, innbrudd og rettssaker betaler du selv.';
    var box = $('insurance');
    box.innerHTML = '';
    Config.insurance.types.forEach(function (t) {
      var on = Insurance.has(state, t.id), r = Insurance.risk(state, t.id);
      var cb = h('input', { type: 'checkbox', 'data-insure': t.id, 'aria-label': t.label });
      cb.checked = on;
      if (stOn) { cb.disabled = true; cb.title = 'Forvalteren styrer forsikringene'; }
      box.appendChild(h('label', { class: 'insure-row' + (on ? ' on' : '') }, [
        UIKit.iconBox(t.icon, 'vc-icon'),
        h('span', { class: 'insure-main' }, [
          h('strong', { text: t.label }),
          // Fase 62: hvor ofte det skjer og hva det koster. Fase 88: to linjer – risikoen og hva forsikringen tar av den.
          h('span', { class: 'small insure-risk', id: 'insure-risk-' + t.id, text: r.text.charAt(0).toUpperCase() + r.text.slice(1) + '.' }),
          h('span', { class: 'muted small insure-math', title: t.text + ' Dekker ' + Math.round(t.cover * 100) + ' % etter egenandel.',
            text: 'Tar ' + short(r.covered) + ' av ' + short(r.expected) + ' i året · premie ' + short(r.premiumYear) })
        ]),
        h('span', { class: 'insure-price', text: short(Insurance.premium(state, t.id)) + '/mnd' }),
        h('span', { class: 'switch' }, [cb, h('span', { class: 'switch-ui', 'aria-hidden': 'true' })])
      ]));
    });
    // Fase 95: forvalteren kan holde forsikringene etter profilen.
    var prof = Steward.profile(state.steward ? state.steward.invest.profile : 'balansert');
    var scb = h('input', { type: 'checkbox', id: 'steward-insure', 'aria-label': 'La forvalteren styre forsikringene' });
    scb.checked = stOn;
    var names = function (l) { return l.length === 1 ? l[0].toLowerCase() : l.length + ' forsikringer'; };
    var stLast = stOn && sti.last ? 'Sist ' + Engine.dateText(sti.last.day) + ': ' + [sti.last.added.length ? 'tegnet ' + names(sti.last.added) : '',
      sti.last.dropped.length ? 'sa opp ' + names(sti.last.dropped) : ''].filter(Boolean).join(', ') + '.' : '';
    box.appendChild(h('label', { class: 'insure-row steward-row' + (stOn ? ' on' : ''), id: 'steward-insure-row' }, [
      UIKit.iconBox('📊', 'vc-icon'),
      h('span', { class: 'insure-main' }, [
        h('strong', { text: 'La forvalteren styre' }),
        h('span', { class: 'small', text: 'Profil «' + prof.label + '» (velges under Forvalter i Portefølje): ' + (prof.insure <= 0 ? 'tegner alle.' : prof.insure < 1 ? 'tegner de som dekker omtrent det de koster.' : 'bare de som lønner seg godt.') +
          ' Sjekkes ved månedsslutt.' }),
        stLast ? h('span', { class: 'muted small', text: stLast }) : null
      ]),
      h('span', { class: 'insure-price', text: '' }),
      h('span', { class: 'switch' }, [scb, h('span', { class: 'switch-ui', 'aria-hidden': 'true' })])
    ]));
    var all = Config.insurance.types.length;
    box.appendChild(h('p', { class: 'insure-credit ' + (n === all ? 'good' : 'muted'), id: 'insurance-credit',
      text: '🏦 Alle ' + all + ' gir +' + Config.credit.insuredBonus + ' kredittpoeng' + (n === all ? '. Det har du nå.' : ' (du har ' + n + ' av ' + all + ').') }));
    var claims = $('insurance-claims');
    claims.innerHTML = '';
    var items = ins.incidents.slice(0, 4).map(function (x) {
      return { day: x.day, text: x.text + ': ' + short(x.amount) + (x.insured ? ' (forsikret)' : ' (uforsikret)'), cls: x.insured ? 'good' : 'bad' };
    }).concat(ins.claims.slice(0, 4).filter(function (c) {
      return !ins.incidents.some(function (x) { return x.day === c.day; });
    }).map(function (c) { return { day: c.day, text: c.text + ': forsikringen dekket ' + short(c.covered) + ' av ' + short(c.amount), cls: 'good' }; }))
      .sort(function (a, b) { return b.day - a.day; }).slice(0, 5);
    if (items.length) {
      claims.appendChild(h('h3', { class: 'section-title', text: 'Skader' }));
      claims.appendChild(h('ul', { class: 'insure-claims' }, items.map(function (x) {
        return h('li', { class: x.cls }, [h('span', { class: 'muted small', text: Engine.dateText(x.day) }), h('span', { text: x.text })]);
      })));
    }
  }

  function lastMonth(state) { return state.monthHistory[state.monthHistory.length - 1] || null; }

  // Fase 46: minigrafen for gjeld vises bare når det har vært gjeld (ellers er den en flat strek).
  function debtSpark(state, debt) {
    var hist = K.history(state, 'debt');
    return debt > 0 || (hist || []).some(function (v) { return v > 0; }) ? hist : null;
  }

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
      { key: 'debt', label: 'Gjeld', value: debt ? short(debt) : 'Ingen', cls: debt ? '' : 'good', note: 'av maks ' + short(max), spark: debtSpark(state, debt),
        title: 'Gjeld: ' + Engine.formatMoney(debt) + ' av maks ' + Engine.formatMoney(max),
        extra: K.levelBar(use * 100, { warn: 50, bad: 80, title: Math.round(use * 100) + ' % av det du kan låne',
          note: use > 0.8 ? 'Nær taket, lite rom for nye lån' : use > 0.5 ? 'Over halvparten av taket' : debt ? 'God avstand til taket' : '' }) },
      { key: 'pay', label: 'Avdrag og renter', value: monthly ? short(monthly) + '/mnd' : '–', note: state.loans.length ? state.loans.length + ' lån' : 'ingen lån' },
      { key: 'interest', label: 'Renter forrige mnd', value: interest === null ? '–' : short(interest), cls: interest ? 'bad' : '', note: 'inkl. purregebyr' },
      { key: 'cash', label: 'Kassa', raw: state.money, format: short, cls: state.money < 0 ? 'bad' : '', spark: K.history(state, 'cash'),
        note: debt ? 'netto ' + short(state.money - debt) + ' etter lånene' : 'ingen lån å trekke fra', title: 'Kassa: ' + Engine.formatMoney(state.money) }
    ]);
  }

  // Ett kort per lån (fase 20): restgjeld, rente, måneder igjen og hvor mye som er nedbetalt.
  function renderLoans(state) {
    var key = JSON.stringify(state.loans.map(function (l) { return [l.id, Math.round(l.remaining), l.paymentsLeft, state.money >= Engine.repayStep(l), state.money >= l.remaining, l.rate,
      !Engine.refinancePlan(state, l.id).problem]; }));   // fase 72: refinansiering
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
      var total = loan.bullet ? Config.bonds.months : t.months || loan.paymentsLeft, paid = loan.principal ? 1 - loan.remaining / loan.principal : 0;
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
        loan.bullet ? null : bar(paid * 100, 'good', Math.round(paid * 100) + ' % nedbetalt'),
        h('span', { class: 'muted small', text: loan.bullet ? 'Bare renter hver måned. Hele beløpet forfaller om ' + loan.paymentsLeft + ' mnd' : Math.round(paid * 100) + ' % nedbetalt' }),
        repayButtons(state, loan)
      ]));
    });
  }

  // Fase 46: «Betal ned» (en fjerdedel av lånet) og «Innfri alt» på hvert lånekort.
  function repayButtons(state, loan) {
    var step = Engine.repayStep(loan), row = h('div', { class: 'buttons loan-repay' });
    if (step < loan.remaining) {
      var part = h('button', { class: 'small secondary', 'data-repay': loan.id, 'data-amount': step, text: 'Betal ned ' + short(step) });
      part.disabled = state.money < step;
      if (part.disabled) part.title = 'Du har ikke nok i kassa';
      row.appendChild(part);
    }
    var all = h('button', { class: 'small secondary', 'data-repay': loan.id, text: 'Innfri alt (' + short(loan.remaining) + ')' });
    all.disabled = state.money < loan.remaining;
    if (all.disabled) all.title = 'Du har ikke nok i kassa';
    row.appendChild(all);
    // Fase 72: bytt til renta du får nå, når det lønner seg
    var rp = Engine.refinancePlan(state, loan.id);
    if (rp && !rp.problem) {
      row.appendChild(h('button', { class: 'small', 'data-refinance': loan.id, id: 'refinance-' + loan.id,
        title: 'Gebyr ' + fmt(rp.fee) + ' · avdraget blir ' + fmt(rp.newPayment) + ' i måneden',
        text: 'Refinansier: ' + pctText(rp.oldRate) + ' → ' + pctText(rp.newRate) + ' (spar ' + short(rp.saving) + ')' }));
    }
    return row;
  }
  function pctText(r) { return String(Math.round(r * 1000) / 10).replace('.', ',') + ' %'; }

  // Fase 72: obligasjoner – tredje valg mellom banklån og emisjon.
  var bondsKey = null;
  function renderBonds(state) {
    var k = Config.bonds, value = Engine.creditValue(state), opts = value >= k.minValue ? Engine.bondOptions(state) : [];
    var key = [value >= k.minValue, Credit.grade(state).id, opts.map(function (o) { return o.amount + (o.problem ? 'x' : ''); }).join(','), Math.round(Engine.bondDebt(state))].join('|');
    if (key === bondsKey) return;
    bondsKey = key;
    var box = el.bonds;
    box.innerHTML = '';
    if (value < k.minValue) {
      box.appendChild(h('p', { class: 'muted small', text: 'Når selskapet er verdt ' + fmt(k.minValue) + ', kan du låne i obligasjonsmarkedet: bare renter hver måned, og hele beløpet tilbake etter ' +
        Math.round(k.months / 12) + ' år. Kredittvurderingen bestemmer renta.' }));
      return;
    }
    var rate = Engine.bondRate(state);
    box.appendChild(h('p', { class: 'muted small', id: 'bond-info', text: 'Rente ' + pctText(rate) + ' med kredittvurdering ' + Credit.grade(state).id + ' · ' + Math.round(k.months / 12) +
      ' år, bare renter til slutt · gebyr ' + String(k.fee * 100).replace('.', ',') + ' % · ledig ' + short(Math.max(0, Engine.bondLimit(state) - Engine.bondDebt(state))) +
      ' (egen grense, banklånene påvirkes ikke)' }));
    box.appendChild(h('div', { class: 'buttons' }, opts.map(function (o) {
      var b = h('button', { 'data-bond': o.amount, text: short(o.amount) + ' · ' + short(o.interest) + '/mnd' });
      if (o.problem) { b.disabled = true; b.title = o.problem; }
      return b;
    })));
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
      h('li', { class: 'muted small', text: own >= 50 ? 'Du har flertallet og bestemmer selv.' : 'Du har ikke lenger flertallet. Andre eiere kan presse deg.' })
    ]));
  }

  // Gjeld og kassa per måned (fase 20).
  function renderChart(state) {
    if (UI.activeTab && UI.activeTab() !== 'finans') return;
    // Måneder fra før fase 20 mangler lånetallet: da starter grafen når tallene finnes.
    var all = state.monthHistory.filter(function (m) { return m.cash !== undefined; });
    var withDebt = all.filter(function (m) { return m.debt !== undefined; });
    var hist = (withDebt.length ? withDebt : all).slice(-24);
    // Fase 46: et «nå»-punkt til slutt, så grafen stemmer med kortene over (ikke bare slutten av forrige måned).
    if (hist.length) hist = hist.concat([{ cash: Math.round(state.money), debt: Math.round(Engine.debt(state)), endDay: state.day, now: true }]);
    var key = hist.length + '|' + (hist.length ? hist[hist.length - 2].endDay : 0) + '|' + el['debt-chart'].clientWidth + '|' +
      Math.round(state.money / 1000) + '|' + Math.round(Engine.debt(state) / 1000);
    if (key === chartKey) return;
    chartKey = key;
    var cash = hist.map(function (m) { return m.cash || 0; });
    var debt = hist.map(function (m) { return m.debt || 0; });
    var has = hist.some(function (m) { return m.debt !== undefined; });
    chartGeom = K.lineChart(el['debt-chart'], cash, { fmtY: short, minZero: true, color: 'good', height: 200,
      extra: has ? [{ data: debt, color: 'bad' }] : [], legend: has ? [{ label: 'Kassa', color: 'good' }, { label: 'Lån', color: 'bad' }] : null,
      empty: 'Grafen fylles ut når den første måneden er over.' });
    if (chartGeom) {
      chartGeom.tip = function (i) {
        var m = hist[i], cal = Engine.calendar(m.endDay || 1);
        var lines = [m.now ? 'Nå (' + Engine.dateText(state.day) + ')' : Engine.capitalize(Config.monthNames[cal.month]) + ' år ' + cal.year, 'Kassa: ' + short(m.cash || 0)];
        if (m.debt !== undefined) lines.push('Lån: ' + short(m.debt));
        if (m.costs) lines.push('Renter: ' + short(m.costs.renter || 0));
        return lines;
      };
    }
    var withInt = hist.filter(function (m) { return m.costs && !m.now; });
    var sumInt = withInt.reduce(function (s2, m) { return s2 + (m.costs.renter || 0); }, 0);
    el['debt-summary'].textContent = hist.length
      ? 'Nå: kassa ' + short(cash[cash.length - 1]) + (has ? ' · lån ' + short(debt[debt.length - 1]) : '') +
        (withInt.length ? ' · renter siste ' + withInt.length + ' mnd: ' + short(sumInt) : '')
      : 'Ingen måneder ennå.';
  }

  function renderFinance(state) {
    var debt = Engine.debt(state), bank = Engine.bankDebt(state), bonds = Engine.bondDebt(state);   // fase 72: obligasjonene for seg
    $('finance-summary').textContent = (bank > 0 ? 'Banklån ' + fmt(bank) + ' av maks ' + fmt(Engine.maxDebt(state)) : 'Ingen banklån · du kan låne inntil ' +
      fmt(Engine.maxDebt(state))) + (bonds > 0 ? ' · obligasjoner ' + fmt(bonds) : '') + ' · du eier ' + Math.round(state.ownership) + ' % av selskapet';
    var t = Engine.loanType(loanTypeId);
    if (Engine.loanTypeBlocked(state, t.id)) { loanTypeId = 'bank'; t = Engine.loanType('bank'); }
    el['loan-types'].innerHTML = '';
    Config.loanTypes.forEach(function (lt) {
      var blocked = Engine.loanTypeBlocked(state, lt.id);
      var b = h('button', { class: 'small' + (lt.id === t.id ? ' active' : ''), 'data-loan-type': lt.id,
        'aria-pressed': String(lt.id === t.id), text: lt.label + ' · ' + rateText(Engine.loanRate(state, lt.id)),
        title: blocked || lt.text });
      if (blocked) b.disabled = true;
      el['loan-types'].appendChild(b);
    });
    var myRate = Engine.loanRate(state, t.id);
    el['loan-info'].textContent = t.text + ' ' + rateText(myRate) + ' rente' + (myRate !== t.annualRate ? ' (vanlig ' + rateText(t.annualRate) + ', kredittvurdering ' + Credit.grade(state).id + ')' : '') + ', ' + t.months +
      ' måneder. Banklån nå: ' + fmt(bank) + ' av maks ' + fmt(Engine.maxDebt(state)) + '.';
    el['loan-buttons'].innerHTML = '';
    Config.loan.options.forEach(function (amount) {
      if (amount > Engine.maxDebt(state)) return;
      if (t.maxTotal && amount > t.maxTotal) return;
      var pay = Engine.loanPayment(amount, t.id, myRate);   // fase 46: hva lånet koster i måneden står på knappen
      var b = h('button', { 'data-loan': amount, text: 'Lån ' + fmt(amount) + ' · ' + Engine.num(pay) + ' kr/mnd',
        title: Engine.formatMoney(pay) + ' i måneden i ' + t.months + ' måneder' });
      if (!Engine.canTakeLoan(state, amount, t.id)) b.disabled = true;
      el['loan-buttons'].appendChild(b);
    });
    renderKpis(state, debt);
    renderLoans(state);
    renderBonds(state);   // fase 72
    renderOwnership(state);
    el.investor.innerHTML = '';
    var offer = Engine.investorOffer(state);
    if (offer) {
      el.investor.appendChild(h('div', { class: 'offer' }, [
        h('p', { text: 'En investor tilbyr ' + Engine.formatMoney(offer.amount) + ' for ' + Math.round(offer.share * 100) + ' % av selskapet.' }),
        // Fase 46: hele tall, og investorens verdi mot din egen
        h('ul', { class: 'offer-compare' }, [
          h('li', { text: 'Investoren verdsetter selskapet til ' + Engine.formatMoney(offer.valuation) + ' · din verdi nå: ' + Engine.formatMoney(Engine.valuation(state)) }),
          h('li', { text: 'Du eier ' + Engine.formatPercent(state.ownership) + ' nå, verdt ' + Engine.formatMoney(offer.valuation * state.ownership / 100) }),
          h('li', { text: 'Etterpå eier du ' + Engine.formatPercent(state.ownership * (1 - offer.share)) + ', verdt ' +
            Engine.formatMoney((offer.valuation + offer.amount) * state.ownership * (1 - offer.share) / 100) + ' med pengene i selskapet' })
        ]),
        h('p', { class: 'muted small', text: 'Pengene trenger ikke betales tilbake, men du eier en mindre del av alt du bygger. Det kan ikke angres.' }),
        h('div', { class: 'buttons' }, [
          h('button', { class: 'secondary', 'data-investor': 'yes', text: 'Ta imot …' }),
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
          : 'Ingen tilbud akkurat nå. Investorer tar kontakt når selskapet går bedre, og godt overskudd gir bedre tilbud.' }));
    }
  }

  return { init: init, render: render };
})();
