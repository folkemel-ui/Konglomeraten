// Visning for fase 5: deg selv (stress, helse, lønn), eiendeler, familie og arv.
var UIPersonal = (function () {
  var H, el = {}, handlers;

  function $(id) { return document.getElementById(id); }

  function init(hd) {
    handlers = hd;
    H = UI.helpers;
    ['person', 'family', 'possessions'].forEach(function (id) { el[id] = $(id); });
    UIInvest.init(hd);   // investeringene har egen fil (ui-invest.js)
    document.querySelectorAll('.personal-panel').forEach(function (panel) {
      // Fase 25: glider for lønn – endringen gjelder når du slipper.
      panel.addEventListener('change', function (e) {
        var r = e.target.closest('[data-salary-range]');
        if (r) handlers.personal('salary', r.value);
      });
      panel.addEventListener('input', function (e) {
        var r = e.target.closest('[data-salary-range]');
        if (r) { var v = r.parentNode.querySelector('.stepper .value'); if (v) v.textContent = H.fmt(Number(r.value)); }
      });
      panel.addEventListener('click', function (e) {
        var b = e.target.closest('[data-paction]');
        if (!b || b.disabled) return;
        var a = b.dataset.paction;
        if (a === 'sell') { UIKit.ask('Selge ' + b.dataset.name + '?', { ok: 'Selg' }, function () { handlers.personal(a, b.dataset.arg, b.dataset.arg2); }); return; }
        if (a === 'retire') { UIKit.ask('Vil du gi fra deg ledelsen av selskapet?', { title: 'Gå av', ok: 'Gå av', danger: true }, function () { handlers.personal(a, b.dataset.arg, b.dataset.arg2); }); return; }
        handlers.personal(a, b.dataset.arg, b.dataset.arg2);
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
    if (UIKit.sliding() && box.contains(document.activeElement)) return;   // glideren for lønn er i bruk
    box.innerHTML = '';
    box.appendChild(h('h3', { text: pr.name + (pr.generation > 1 ? ' (generasjon ' + pr.generation + ')' : '') }));
    box.appendChild(h('p', { class: 'muted small', text: Math.floor(age) + ' år · talent ' + H.stars(pr.talent) +
      (pr.vacationDays > 0 ? ' · ' + (pr.burnout ? 'sykmeldt' : 'på ferie') + ' ' + pr.vacationDays + ' d til' : '') }));

    var meters = h('div', { class: 'meters' });
    [
      ['Stress', pr.stress, stressText(pr.stress) + ' (' + (change >= 0 ? '+' : '−') + H.round1(Math.abs(change)) + '/dag)', pr.stress >= 75 ? 'bad' : pr.stress >= 50 ? 'warn' : 'good'],
      ['Helse', pr.health, Math.round(pr.health) + ' / 100' + (pr.health < 30 ? ' – svak' : pr.health < 60 ? ' – middels' : ' – god'), pr.health < 30 ? 'bad' : pr.health < 60 ? 'warn' : 'good'],
      ['Omdømme som leder', pr.leaderRep, Math.round(pr.leaderRep) + ' / 100' + (pr.leaderRep < 35 ? ' – svakt' : pr.leaderRep >= 65 ? ' – sterkt' : ''), pr.leaderRep < 35 ? 'bad' : pr.leaderRep >= 65 ? 'good' : '']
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
      UIKit.range({ min: 0, max: Math.min(c.salaryMax, Math.max(200000, pr.salary * 2)), step: c.salaryStep, value: pr.salary, label: 'Lønn (glider)', data: { salaryRange: '1' } }),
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
      if (x.effect) effects.push(x.effect);   // fase 22: varig fordel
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
    if (!state.person) return;
    renderPerson(state);
    renderFamily(state);
    renderPossessions(state);
    UIInvest.render(state);
  }

  return { init: init, render: render };
})();
