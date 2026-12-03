// Visning for fase 5: deg selv (stress, helse, lønn), eiendeler, familie og arv.
var UIPersonal = (function () {
  var H, el = {}, handlers, lastState = null;
  var buyType = 'leilighet', buyMarket = 'norge';   // valgt boligtype og land (huskes mellom tegningene)
  var invKey = null, portKey = null;

  function $(id) { return document.getElementById(id); }

  function init(hd) {
    handlers = hd;
    H = UI.helpers;
    ['person', 'family', 'possessions', 'investments', 'investments-summary', 'portfolio-kpis', 'portfolio-chart',
      'portfolio-summary', 'portfolio-save'].forEach(function (id) { el[id] = $(id); });
    document.querySelectorAll('.personal-panel').forEach(function (panel) {
      panel.addEventListener('click', function (e) {
        var b = e.target.closest('[data-paction]');
        if (!b || b.disabled) return;
        var a = b.dataset.paction;
        if (a === 'sell' && !confirm('Selge ' + b.dataset.name + '?')) return;
        if (a === 'retire' && !confirm('Vil du gi fra deg ledelsen av selskapet?')) return;
        if (a === 'sellProperty' && !confirm('Selge ' + b.dataset.name + '?')) return;
        if (a === 'buyProperty') { handlers.personal(a, buyType, buyMarket); return; }
        handlers.personal(a, b.dataset.arg, b.dataset.arg2);
      });
      // Valglister: valget huskes her, siden kortet tegnes på nytt.
      panel.addEventListener('change', function (e) {
        var t = e.target;
        if (t.id === 'buy-type') buyType = t.value;
        else if (t.id === 'buy-market') buyMarket = t.value;
        else if (t.id === 'save-share' || t.id === 'save-target') {
          handlers.personal('autoSave', $('save-share').value, $('save-target').value);
        } else return;
        t.blur();
        invKey = null;
        if (lastState) render(lastState);
      });
    });
  }

  function stressText(s) {
    if (s < 25) return 'Avslappet';
    if (s < 50) return 'Travel';
    if (s < 75) return 'Stresset';
    if (s < 90) return 'Svært stresset';
    return 'På bristepunktet';
  }

  function renderPerson(state) {
    var h = H.h, fmt = H.fmt;
    var pr = state.person;
    var age = Personal.age(state);
    var change = Personal.stressChange(state);
    var box = el.person;
    box.innerHTML = '';
    box.appendChild(h('h3', { text: pr.name + (pr.generation > 1 ? ' (generasjon ' + pr.generation + ')' : '') }));
    box.appendChild(h('p', { class: 'muted small', text: Math.floor(age) + ' år · talent ' + H.stars(pr.talent) +
      (pr.vacationDays > 0 ? ' · ' + (pr.burnout ? 'sykmeldt' : 'på ferie') + ' ' + pr.vacationDays + ' d til' : '') }));

    var meters = h('div', { class: 'meters' });
    [
      ['Stress', pr.stress, stressText(pr.stress) + ' (' + (change >= 0 ? '+' : '−') + H.round1(Math.abs(change)) + '/dag)', pr.stress >= 75 ? 'bad' : pr.stress >= 50 ? 'warn' : ''],
      ['Helse', pr.health, Math.round(pr.health) + ' / 100', pr.health < 30 ? 'bad' : pr.health < 60 ? 'warn' : ''],
      ['Omdømme som leder', pr.leaderRep, Math.round(pr.leaderRep) + ' / 100', pr.leaderRep < 35 ? 'bad' : '']
    ].forEach(function (m) {
      meters.appendChild(h('div', { class: 'meter' }, [
        h('div', { class: 'meter-head' }, [h('span', { text: m[0] }), h('span', { class: 'muted', text: m[2] })]),
        H.bar(m[1], m[3])
      ]));
    });
    box.appendChild(meters);

    var tips = [];
    var work = Math.round(Personal.workload(state) * 100);
    tips.push('Du jobber ' + work + ' % av døgnets ' + Config.hoursPerDay + ' timer. Ledige timer gir fritid og mindre stress.');
    if (Personal.relief(state) > 0) tips.push('Eiendelene dine tar ' + H.round1(Personal.relief(state)) + ' stress per dag.');
    if (pr.stress > 50) tips.push('Over 50 i stress gjør deg mindre effektiv på jobb.');
    box.appendChild(h('p', { class: 'hint', text: tips.join(' ') }));

    var facts = h('dl', { class: 'facts' });
    H.setList(facts, [
      ['Privat formue', fmt(state.personalWealth), state.personalWealth >= 0 ? '' : 'bad'],
      ['Eiendeler', fmt(Personal.possessionValue(state))],
      ['Dine aksjer i selskapet', fmt(Engine.valuation(state) * state.ownership / 100)],
      ['Total formue', fmt(Personal.netWorth(state)), 'good total']
    ]);
    box.appendChild(facts);

    var c = Config.person;
    var salaryNet = pr.salary * (1 - c.incomeTax);
    box.appendChild(h('div', { class: 'control salary' }, [
      h('label', { text: 'Din lønn fra selskapet (per måned)' }),
      h('div', { class: 'stepper' }, [
        h('button', { class: 'small', 'data-paction': 'salary', 'data-arg': String(pr.salary - c.salaryStep * 5), text: '−50k' }),
        h('button', { class: 'small', 'data-paction': 'salary', 'data-arg': String(pr.salary - c.salaryStep), text: '−10k' }),
        h('span', { class: 'value', text: fmt(pr.salary) }),
        h('button', { class: 'small', 'data-paction': 'salary', 'data-arg': String(pr.salary + c.salaryStep), text: '+10k' }),
        h('button', { class: 'small', 'data-paction': 'salary', 'data-arg': String(pr.salary + c.salaryStep * 5), text: '+50k' })
      ]),
      h('div', { class: 'hint', text: 'Etter ' + Math.round(c.incomeTax * 100) + ' % skatt får du ' + fmt(salaryNet) + ' i måneden. Lønnen er en kostnad for selskapet.' })
    ]));

    var vac = h('button', { 'data-paction': 'vacation', text: 'Ta ' + c.vacationDays + ' dager ferie (' + fmt(c.vacationCost) + ')' });
    if (pr.vacationDays > 0 || state.personalWealth < c.vacationCost) vac.disabled = true;
    var donation = Math.round(state.personalWealth * c.donationShare / 1000) * 1000;
    var don = h('button', { class: 'secondary', 'data-paction': 'donate', text: 'Gi ' + fmt(Math.max(0, donation)) + ' til veldedighet' });
    if (donation < 10000) don.disabled = true;
    box.appendChild(h('div', { class: 'buttons' }, [vac, don]));
  }

  function renderFamily(state) {
    var h = H.h, fmt = H.fmt;
    var pr = state.person;
    var box = el.family;
    box.innerHTML = '';
    if (pr.partner) {
      box.appendChild(h('div', { class: 'meter' }, [
        h('div', { class: 'meter-head' }, [h('span', { text: 'Partner: ' + pr.partner.name }), h('span', { class: 'muted', text: 'Trivsel ' + Math.round(pr.partner.happiness) })]),
        H.bar(pr.partner.happiness, pr.partner.happiness < 30 ? 'bad' : pr.partner.happiness < 50 ? 'warn' : '')
      ]));
      box.appendChild(h('p', { class: 'hint', text: Engine.freeHours(state) >= 2
        ? 'Du har nok fritid, så ' + pr.partner.name + ' trives.'
        : pr.partner.name + ' savner deg. Frigjør minst 2 timer om dagen, eller ta ferie.' }));
    } else {
      box.appendChild(h('p', { class: 'muted small', text: 'Ingen partner. Kanskje møter du noen – hvis du har tid.' }));
    }

    box.appendChild(h('h3', { class: 'section-title', text: 'Barn' }));
    if (!pr.children.length) {
      box.appendChild(h('p', { class: 'muted small', text: 'Ingen barn ennå. Uten en voksen arving må selskapet selges eller ledes av andre når du gir deg.' }));
    } else {
      var list = h('ul', { class: 'people' });
      pr.children.forEach(function (ch) {
        var age = Personal.childAge(state, ch);
        var adult = age >= Config.person.adultAge;
        var btn = adult
          ? h('button', { class: 'small' + (ch.trainee ? ' secondary' : ''), 'data-paction': 'trainee', 'data-arg': String(ch.id), 'data-arg2': ch.trainee ? '' : '1',
            text: ch.trainee ? 'Avslutt opplæring' : 'Lær opp i bedriften' })
          : h('span', { class: 'muted small', text: 'Voksen om ' + Math.ceil(Config.person.adultAge - age) + ' år' });
        list.appendChild(h('li', { class: 'person' }, [
          h('div', { class: 'who' }, [h('strong', { text: ch.name }), h('span', { class: 'stars', text: H.stars(Math.round(ch.talent)), title: 'Talent' })]),
          h('span', { text: Math.floor(age) + ' år' }),
          h('span', { class: 'meta', title: Personal.traitOf(ch).text, text: Personal.traitOf(ch).label + ' · interessert i ' + Config.sectors[ch.interest].label.toLowerCase() + (ch.trainee ? ' · lærling (' + fmt(Config.person.traineeSalary) + '/mnd)' : '') }),
          h('div', { class: 'actions' }, [btn])
        ]));
      });
      box.appendChild(list);
    }

    box.appendChild(h('h3', { class: 'section-title', text: 'Etterfølger' }));
    var canRetire = Personal.age(state) >= Config.person.retireAge;
    var retire = h('button', { 'data-paction': 'retire', text: 'Pensjoner deg og velg etterfølger' });
    if (!canRetire) retire.disabled = true;
    box.appendChild(h('p', { class: 'small', text: canRetire
      ? 'Du kan gi stafettpinnen videre når du vil. Et voksent barn kan ta over, og da spiller du videre som neste generasjon.'
      : 'Du kan pensjonere deg fra du er ' + Config.person.retireAge + ' år (om ' + Math.ceil(Config.person.retireAge - Personal.age(state)) + ' år).' }));
    box.appendChild(h('div', { class: 'buttons' }, [retire]));

    if (state.dynasty.length) {
      box.appendChild(h('h3', { class: 'section-title', text: 'Familiens historie' }));
      var hist = h('ul', { class: 'flow' });
      state.dynasty.forEach(function (d) {
        hist.appendChild(h('li', null, [
          h('span', { class: 'when', text: 'Gen. ' + d.generation }),
          h('span', { text: d.name + ' (' + d.how + ' som ' + d.age + '-åring)' }),
          h('span', { class: 'amount', text: fmt(d.netWorth) }),
          h('span')
        ]));
      });
      box.appendChild(hist);
    }
  }

  function renderPossessions(state) {
    var h = H.h, fmt = H.fmt;
    var pr = state.person;
    el.possessions.innerHTML = '';
    Config.possessions.forEach(function (x) {
      var own = pr.possessions[x.id];
      var effects = ['−' + H.round1(x.relief) + ' stress/dag', 'vedlikehold ' + fmt(x.price * x.upkeep) + '/mnd'];
      if (x.prestige) effects.push((x.prestige > 0 ? '+' : '−') + Math.abs(x.prestige) + ' omdømme');
      if (x.appreciation) effects.push('stiger ' + Math.round(x.appreciation * 100) + ' %/år i verdi');
      var btn;
      if (own) {
        btn = h('button', { class: 'small secondary', 'data-paction': 'sell', 'data-arg': x.id, 'data-name': x.label.toLowerCase(), text: 'Selg (' + fmt(own.value * 0.8) + ')' });
      } else {
        btn = h('button', { class: 'small', 'data-paction': 'buy', 'data-arg': x.id, text: fmt(x.price) });
        if (state.personalWealth < x.price) btn.disabled = true;
      }
      el.possessions.appendChild(h('div', { class: 'channel' + (own ? ' running' : '') }, [
        UIKit.titled((own ? '✓ ' : '') + x.label, x.icon),
        btn,
        h('span', { class: 'meta', text: effects.join(' · ') })
      ]));
    });
  }

  function render(state) {
    lastState = state;
    if (!state.person) return;
    renderPerson(state);
    renderFamily(state);
    renderPossessions(state);
    renderPortfolio(state);
    renderInvestments(state);
  }

  function pctText(x) { return (Math.round(x * 1000) / 10).toString().replace('.', ',') + ' %'; }
  function signed(n) { return (n >= 0 ? '+' : '−') + H.short(Math.abs(n)); }
  function busy(box) { var a = document.activeElement; return a && a.tagName === 'SELECT' && box.contains(a); }

  function pbtn(action, arg, text, disabled, cls, extra) {
    var attrs = { class: 'small' + (cls ? ' ' + cls : ''), 'data-paction': action, 'data-arg': arg === undefined || arg === null ? '' : String(arg), text: text };
    Object.keys(extra || {}).forEach(function (k) { attrs[k] = extra[k]; });
    var b = H.h('button', attrs);
    if (disabled) b.disabled = true;
    return b;
  }

  function kpi(label, value, cls, note, noteCls) {
    var h = H.h;
    return h('div', { class: 'kpi-card' }, [
      h('span', { class: 'kpi-label', text: label }),
      h('span', { class: 'kpi-big ' + (cls || ''), text: value }),
      note ? h('span', { class: 'kpi-trend ' + (noteCls || 'muted'), text: note }) : null
    ]);
  }

  // Portefølje (fase 16): verdien øverst, graf per type, risiko og fast sparing.
  function renderPortfolio(state) {
    var h = H.h, fmt = H.fmt, short = H.short, inv = state.investments, c = Config.investments;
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
    rk.appendChild(H.bar(risk * 100, risk >= 0.7 ? 'bad' : risk >= 0.45 ? 'warn' : 'good', 'Risiko ' + Math.round(risk * 100) + ' av 100'));
    k.appendChild(rk);

    // Graf: samlet verdi og hver type for seg
    var hist = inv.history, col = UIKit.colors();
    // Boligene får fanens egen farge (--area), så de skiller seg fra totallinja.
    var warn = getComputedStyle(el['portfolio-chart']).getPropertyValue('--area').trim() || 'muted';
    var net = hist.map(function (r) { return r.fund + r.safe + r.property + r.startup - r.debt; });
    UIKit.lineChart(el['portfolio-chart'], net, {
      height: 180, fmtY: short, minZero: true, slots: Math.max(12, hist.length), empty: 'Grafen fylles ut måned for måned når du har investert.',
      label: 'Investeringene de siste ' + hist.length + ' månedene',
      extra: [
        { data: hist.map(function (r) { return r.fund; }), color: col.good },
        { data: hist.map(function (r) { return r.safe; }), color: 'muted', dash: true },
        { data: hist.map(function (r) { return r.property; }), color: warn }
      ],
      legend: [{ label: 'Totalt', color: col.accent }, { label: 'Fond', color: col.good }, { label: 'Trygt', color: 'muted' }, { label: 'Boliger', color: warn }]
    });
    el['portfolio-summary'].textContent = hist.length > 1
      ? 'Verdien har gått fra ' + fmt(net[0]) + ' til ' + fmt(net[net.length - 1]) + ' de siste ' + (hist.length - 1) + ' månedene.'
      : '';

    // Fast sparing
    var box = el['portfolio-save'], a = inv.autoSave;
    box.innerHTML = '';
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
    box.appendChild(h('div', { class: 'channel' + (a.share ? ' running' : '') }, [
      h('strong', { text: 'Fast sparing' + (amount ? ': ' + fmt(amount) + '/mnd' : '') }),
      h('div', { class: 'actions' }, [share, target]),
      h('span', { class: 'meta', text: state.person.salary
        ? 'Går fra lønna etter skatt til fondet hver måned, så lenge du har pengene.'
        : 'Du tar ikke ut lønn nå. Sett opp lønna i «Deg» for å spare fast.' })
    ]));
  }

  // Investeringer: fond og trygge plasseringer, boliger og oppstartsselskaper.
  function renderInvestments(state) {
    var h = H.h, fmt = H.fmt, short = H.short, c = Config.investments, inv = state.investments;
    var w = state.personalWealth;
    var key = JSON.stringify([inv.funds, inv.properties, inv.startups.length, Math.floor(w / 1000), buyType, buyMarket, state.day >> 5]);
    if (key === invKey || busy(el.investments)) return;
    invKey = key;
    el['investments-summary'].textContent = 'Til rådighet: ' + fmt(w) + ' · fond ' + short(Investments.fundTotal(state)) +
      ' · boliger ' + short(Investments.propertyValue(state)) + (inv.startups.length ? ' · oppstart ' + short(inv.startups.length * c.startup.ticket) : '');
    var box = el.investments;
    box.innerHTML = '';
    var crisis = Investments.inCrisis(state);

    // Fond og trygge plasseringer
    box.appendChild(h('h3', { class: 'section-title', text: 'Fond og trygge plasseringer' + (crisis ? ' · krise nå' : '') }));
    var grid = h('div', { class: 'channels inv-grid' });
    c.funds.forEach(function (f) {
      var x = inv.funds[f.id], g = x.value - x.paid;
      grid.appendChild(h('div', { class: 'channel' + (x.value > 0 ? ' running' : '') }, [
        h('strong', { text: f.icon + ' ' + f.label + (x.value > 0 ? ': ' + short(x.value) : '') }),
        h('div', { class: 'actions' }, [
          pbtn('deposit', 100000, '+100 k', w < 100000, '', { 'data-arg2': f.id }),
          pbtn('deposit', 1000000, '+1 mill.', w < 1000000, '', { 'data-arg2': f.id }),
          pbtn('withdraw', 'all', 'Ta ut', x.value < 1, 'secondary', { 'data-arg2': f.id })
        ]),
        h('span', { class: 'meta', text: f.text + ' Ca. ' + pctText(f.annualReturn) + ' i året.' +
          (x.value > 0 ? ' ' + (g >= 0 ? 'Opp ' : 'Ned ') + fmt(Math.abs(g)) + '.' : '') })
      ]));
    });
    box.appendChild(grid);

    // Boliger
    var n = inv.properties.length;
    box.appendChild(h('h3', { class: 'section-title', text: 'Boliger' + (n ? ' (' + n + ' av ' + c.property.max + ')' : '') }));
    var typeSel = h('select', { id: 'buy-type', 'aria-label': 'Boligtype' });
    c.propertyTypes.forEach(function (t) {
      var o = h('option', { value: t.id, text: t.icon + ' ' + t.label });
      if (t.id === buyType) o.selected = true;
      typeSel.appendChild(o);
    });
    var marketSel = h('select', { id: 'buy-market', 'aria-label': 'Land' });
    c.propertyMarkets.forEach(function (id) {
      var o = h('option', { value: id, text: World.market(id).name });
      if (id === buyMarket) o.selected = true;
      marketSel.appendChild(o);
    });
    var t = Investments.typeDef(buyType), price = Investments.propertyPrice(state, buyType, buyMarket);
    box.appendChild(h('div', { class: 'channel' }, [
      h('strong', { text: 'Kjøp ' + t.label.toLowerCase() + ' i ' + World.market(buyMarket).name }),
      h('div', { class: 'actions' }, [typeSel, marketSel, pbtn('buyProperty', '', 'Kjøp (' + short(price) + ')', w < price || n >= c.property.max)]),
      h('span', { class: 'meta', text: t.text + ' Leie ca. ' + pctText(t.rentYield) + ' av verdien i året, prisvekst ca. ' + pctText(t.appreciation) +
        '. Står tom ca. ' + String(Math.round(t.vacancy * 12 * 10) / 10).replace('.', ',') + ' mnd i året.' + (buyMarket !== 'norge' ? ' Verdien følger valutaen.' : '') })
    ]));
    if (n) {
      var list = h('div', { class: 'channels inv-grid' });
      inv.properties.forEach(function (p) {
        var pt = Investments.typeDef(p.type), name = pt.label.toLowerCase() + ' i ' + World.market(p.market).name;
        var why = Investments.renovationProblem(state, p);
        var cost = Investments.renovationCost(p), maxLoan = Investments.maxLoan(p);
        var bits = [p.renovating > 0 ? 'Pusses opp, ' + p.renovating + ' mnd igjen' : 'Leie ' + fmt(Investments.propertyRent(p)) + '/mnd'];
        if (p.level) bits.push('pusset opp ' + p.level + (p.level === 1 ? ' gang' : ' ganger'));
        if (p.loan) bits.push('lån ' + fmt(p.loan));
        list.appendChild(h('div', { class: 'channel running' }, [
          h('strong', { text: pt.icon + ' ' + pt.label + ', ' + World.market(p.market).name + ': ' + short(p.value) }),
          h('div', { class: 'actions' }, [
            pbtn('renovate', p.id, 'Pusse opp (' + short(cost) + ')', !!why, 'secondary', { title: why || 'Verdien stiger ca. ' + Math.round(c.renovation.valueGain * 100) + ' %, og leia øker' }),
            p.loan > 0
              ? pbtn('repay', p.id, 'Betal ned', w < 1, 'secondary')
              : pbtn('borrow', p.id, 'Lån ' + short(maxLoan), maxLoan <= 0, 'secondary', { title: 'Boliglån til ' + pctText(c.mortgage.annualRate) + ' rente i året' }),
            pbtn('sellProperty', p.id, 'Selg', false, 'secondary', { 'data-name': name + ' for ca. ' + fmt(p.value * c.property.sellShare - p.loan) })
          ]),
          h('span', { class: 'meta', text: bits.join(' · ') + '.' })
        ]));
      });
      box.appendChild(list);
    }

    // Oppstartsselskaper
    var st = inv.startups;
    box.appendChild(h('h3', { class: 'section-title', text: 'Oppstartsselskaper' }));
    box.appendChild(h('div', { class: 'channel' + (st.length ? ' running' : '') }, [
      h('strong', { text: '🚀 Oppstartsselskaper' + (st.length ? ': ' + st.length : '') }),
      pbtn('startup', '', 'Invester ' + short(c.startup.ticket), w < c.startup.ticket || st.length >= c.startup.max),
      h('span', { class: 'meta', text: (st.length ? st.map(function (x) { return x.name + ' (svar om ' + Math.max(1, Math.ceil((x.resolveDay - state.day) / 30)) + ' mnd)'; }).join(', ') + '. ' : '') +
        'De fleste går konkurs, noen blir kjøpt opp, og en sjelden gang blir det en suksess.' })
    ]));
  }

  return { init: init, render: render };
})();
