// Visning for fase 5: deg selv (stress, helse, lønn), eiendeler, familie og arv.
var UIPersonal = (function () {
  var H, el = {}, handlers;

  function $(id) { return document.getElementById(id); }

  function init(hd) {
    handlers = hd;
    H = UI.helpers;
    ['person', 'family', 'possessions'].forEach(function (id) { el[id] = $(id); });
    UIInvest.init(hd);   // investeringene har egen fil (ui-invest.js)
    UIFootball.init(hd);   // fase 33: fotballklubben (ui-football.js)
    // Fase 36: samfunnsrolle
    $('society').addEventListener('click', function (e) {
      if (e.target.closest('[data-go-hours]')) { UI.goTo('drift', 'hours'); return; }   // fase 47
      var b = e.target.closest('[data-role]');
      if (!b || b.disabled) return;
      var r = Society.role(b.dataset.role);
      if (b.dataset.do === 'quit') {
        UIKit.ask('Gå av som ' + r.short + '? Innflytelsen du har bygd opp, beholder du.', { title: 'Gå av', ok: 'Gå av' }, function () { handlers.role('quit', r.id); });
      } else if (r.campaign) {
        UIKit.ask('Stille til valg? Valgkampen koster ' + H.fmt(r.campaign.cost) + ' av din private formue og tar ' + r.campaign.days + ' dager. Du kan tape.',
          { title: r.label, ok: 'Still til valg' }, function () { handlers.role('take', r.id); });
      } else handlers.role('take', r.id);
    });
    // Fase 34: underfaner (huskes i nettleseren, som i Konsern).
    var sub = 'liv';
    try { sub = localStorage.getItem('konglomerat-privat-sub') || 'liv'; } catch (e) { /* ignorer */ }
    showSub(sub);
    $('privat-subtabs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-psub-btn]');
      if (!b) return;
      showSub(b.dataset.psubBtn);
      try { localStorage.setItem('konglomerat-privat-sub', b.dataset.psubBtn); } catch (err) { /* ignorer */ }
      // Fase 39: raden står fast øverst – har du rullt ned, går du til toppen av den nye underfanen.
      var nav = $('privat-subtabs').closest('.subnav') || $('privat-subtabs');
      if (nav.getBoundingClientRect().top <= (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h')) || 0) + 1) window.scrollTo(0, 0);
      if (lastState) render(lastState);
    });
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
        if (a === 'fund' && !Charity.foundation(lastState)) {
          UIKit.ask('Opprette ' + Charity.foundationName(lastState) + ' med ' + H.fmt(Number(b.dataset.arg)) + '?\nPengene er gitt bort for godt. Stiftelsen deler ut ' +
            Math.round(Config.charity.foundation.payout * 100) + ' % i året, også etter deg.', { title: 'Ny stiftelse', ok: 'Opprett' },
            function () { handlers.personal(a, b.dataset.arg, b.dataset.arg2); });
          return;
        }
        // Fase 47: kjøp kan angres (store kjøp spør først), gaver spør alltid – de kan ikke tas tilbake.
        if (a === 'buy') {
          var x47 = Config.possessions.find(function (q) { return q.id === b.dataset.arg; });
          if (x47) UIKit.bigBuy(lastState, x47.price, x47.label.toLowerCase(), function () { handlers.personalUndo('buy', x47.id); });
          return;
        }
        if (a === 'give') {
          var c47 = Charity.cause(b.dataset.arg2);
          UIKit.ask('Gi ' + H.fmt(Number(b.dataset.arg)) + ' til ' + c47.label.toLowerCase() + '? En gave kan ikke tas tilbake.', { title: 'Gave', ok: 'Gi' },
            function () { handlers.personal(a, b.dataset.arg, b.dataset.arg2); });
          return;
        }
        if (a === 'fund') {
          UIKit.ask('Gi ' + H.fmt(Number(b.dataset.arg)) + ' til ' + Charity.foundation(lastState).name + '? Pengene er gitt bort for godt.', { title: 'Stiftelsen', ok: 'Gi' },
            function () { handlers.personal(a, b.dataset.arg, b.dataset.arg2); });
          return;
        }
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
    box.appendChild(h('div', { class: 'control salary', id: 'salary-control' }, [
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
    // Fase 30: gaver har fått eget kort (Veldedighet).
    box.appendChild(h('div', { class: 'buttons' }, [vac]));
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

  // ---------- Fase 30: veldedighet og stiftelse ----------
  var charityKey = null, lastState = null;
  function renderCharity(state) {
    var h = H.h, fmt = H.fmt, short = H.short;
    var ch = state.charity;
    if (!ch) return;
    var f = ch.foundation, opts = Charity.options(state);
    var key = [Math.round(state.personalWealth / 1000), ch.given, ch.lastDay > state.day - Config.charity.cooldownDays, f ? f.capital + f.cause : 0].join('|');
    if (key === charityKey) return;
    charityKey = key;
    $('charity-summary').textContent = ch.given ? 'Du har gitt bort ' + fmt(ch.given) + (f ? ' · ' + f.name + ' har ' + short(f.capital) : '')
      : 'Du har ikke gitt noe ennå. Gaver gir omdømme og teller i poengsummen.';
    var grid = $('charity-causes');
    grid.innerHTML = '';
    var soon = state.day - ch.lastDay < Config.charity.cooldownDays;
    Config.charity.causes.forEach(function (c) {
      var given = ch.byCause[c.id] || 0;
      grid.appendChild(h('div', { class: 'vcard' + (given ? ' owned' : ' empty') }, [
        h('span', { class: 'vc-icon', 'aria-hidden': 'true', text: c.icon }),
        h('div', { class: 'vc-main' }, [
          h('div', { class: 'vc-title' }, [h('span', { text: c.label })]),
          h('div', { class: 'vc-value' }, [h('span', { class: 'vc-big', text: given ? short(given) : 'Ingen gaver' })])
        ]),
        h('div', { class: 'vc-actions' }, opts.map(function (o) {
          var b = h('button', { class: 'small', 'data-paction': 'give', 'data-arg': String(o.amount), 'data-arg2': c.id,
            text: 'Gi ' + short(o.amount), title: Math.round(o.share * 100) + ' % av formuen din' + (soon ? ' – halv effekt så rett etter forrige gave' : '') });
          if (!o.ok) b.disabled = true;
          return b;
        })),
        h('p', { class: 'vc-meta', text: c.text })
      ]));
    });
    var fb = $('charity-foundation');
    fb.innerHTML = '';
    var k = Config.charity.foundation;
    if (!f) {
      var start = Math.max(k.minStart, Math.round(state.personalWealth * 0.1 / 100000) * 100000);
      var sel = h('select', { id: 'foundation-cause', 'aria-label': 'Formål for stiftelsen' }, Config.charity.causes.map(function (c) {
        return h('option', { value: c.id, text: c.icon + ' ' + c.label });
      }));
      var btn = h('button', { 'data-paction': 'fund', 'data-arg': String(start), 'data-arg2': Config.charity.causes[0].id,
        text: 'Opprett stiftelse med ' + short(start) });
      if (state.personalWealth < k.minStart) btn.disabled = true;
      sel.addEventListener('change', function () { btn.dataset.arg2 = sel.value; });
      fb.appendChild(h('div', { class: 'foundation-box empty' }, [
        h('span', { class: 'vc-icon', 'aria-hidden': 'true', text: '🕊️' }),
        h('div', null, [
          h('strong', { text: 'Stiftelse' }),
          h('p', { class: 'muted small', text: 'Gi en kapital som vokser og deler ut ' + Math.round(k.payout * 100) + ' % i året til et formål – også etter at du er borte. Krever minst ' + short(k.minStart) + '.' })
        ]),
        h('div', { class: 'buttons' }, [sel, btn])
      ]));
    } else {
      var c0 = Charity.cause(f.cause);
      var yearly = Math.round(f.capital * k.payout);
      var sel2 = h('select', { 'data-fcause': '1', 'aria-label': 'Formål for stiftelsen' }, Config.charity.causes.map(function (c) {
        var o = h('option', { value: c.id, text: c.icon + ' ' + c.label });
        if (c.id === f.cause) o.selected = true;
        return o;
      }));
      sel2.addEventListener('change', function () { handlers.personal('fcause', sel2.value); });
      var adds = [1e6, 1e7].map(function (v) {
        var b = h('button', { class: 'small', 'data-paction': 'fund', 'data-arg': String(v), 'data-arg2': f.cause, text: '+' + short(v) });
        if (state.personalWealth < v) b.disabled = true;
        return b;
      });
      fb.appendChild(h('div', { class: 'foundation-box' }, [
        h('span', { class: 'vc-icon', 'aria-hidden': 'true', text: '🕊️' }),
        h('div', null, [
          h('strong', { text: f.name }),
          h('div', { class: 'vc-value' }, [h('span', { class: 'vc-big', text: short(f.capital) }), UIKit.pill('deler ut ca. ' + short(yearly) + '/år', 'muted')]),
          h('p', { class: 'muted small', text: 'Opprettet av ' + f.founder + ' ' + Engine.dateText(f.founded) + '. Har delt ut ' + fmt(f.paidOut) + ' til nå, nå til ' + c0.label.toLowerCase() + '.' })
        ]),
        h('div', { class: 'buttons' }, [sel2].concat(adds))
      ]));
    }
  }

  function render(state) {
    if (!state.person) return;
    lastState = state;
    renderPerson(state);
    renderFamily(state);
    renderPossessions(state);
    UIInvest.render(state);
    UIFootball.render(state);
    renderCharity(state);
    renderSociety(state);
  }

  // Fase 36: samfunnsrolle – verv og politikk.
  var societyKey = null;
  function renderSociety(state) {
    var box = $('society');
    if (!box) return;
    Society.ensure(state);
    var h = UIKit.h, fmt = H.fmt, p = state.person;
    var key = [JSON.stringify(p.roles), Math.floor(p.influence), JSON.stringify(p.campaign), Math.round(p.leaderRep), p.campaign ? state.day : '',
      Config.society.roles.map(function (r) { return Society.problem(state, r.id) || ''; }).join(',')].join('|');
    if (key === societyKey) return;
    societyKey = key;
    var roles = Society.active(state), hours = Society.hours(state);
    $('society-summary').textContent = (roles.length ? roles.length + (roles.length === 1 ? ' rolle' : ' roller') + ' · ' + String(hours).replace('.', ',') + ' t/dag' :
      'Ingen roller ennå') + ' · innflytelse ' + Math.floor(p.influence) + (p.campaign ? ' · valgkamp pågår' : '');
    box.innerHTML = '';
    Config.society.roles.forEach(function (r) {
      var holds = Society.holds(state, r.id), running = p.campaign && p.campaign.id === r.id;
      var facts = [String(r.hours).replace('.', ',') + ' t/dag', '+' + r.influence_gain + ' innflytelse/mnd'];
      if (r.fee) facts.push(fmt(r.fee) + '/mnd i honorar');
      if (r.perk && r.perk.acquisitions) facts.push(Math.round(r.perk.acquisitions * 100) + ' % billigere oppkjøp');
      if (r.perk && r.perk.reputation) facts.push('+' + r.perk.reputation + ' omdømme');
      var action;
      if (holds) action = h('button', { class: 'small secondary', 'data-role': r.id, 'data-do': 'quit', text: 'Gå av' });
      else if (running) action = h('span', { class: 'muted small', text: 'Valg om ' + Math.max(0, p.campaign.until - state.day) + ' dager · ' + Math.round(Society.electionChance(state, r.id) * 100) + ' % sjanse' });
      else {
        var prob = Society.problem(state, r.id);
        action = h('button', { class: 'small', 'data-role': r.id, 'data-do': 'take', text: r.campaign ? 'Still til valg (' + H.short(r.campaign.cost) + ')' : 'Ta vervet', title: prob || '' });
        action.disabled = !!prob;
        if (prob) facts.push(prob);
        // Fase 47: for få ledige timer – lenke rett til timene i Drift
        if (prob && /ledige timer/.test(prob)) action = h('span', { class: 'role-actions' }, [action,
          h('button', { class: 'small secondary', 'data-go-hours': '1', text: 'Til timene →', title: 'Frigjør timer ved å bruke færre timer selv i Drift' })]);
      }
      box.appendChild(h('div', { class: 'insure-row opt-row' + (holds ? ' on' : '') }, [
        h('span', { class: 'vc-icon', 'aria-hidden': 'true', text: r.icon }),
        h('span', { class: 'insure-main' }, [h('strong', { text: r.label + (holds ? ' ✓' : '') }), h('span', { class: 'muted small', text: r.text }),
          h('span', { class: 'muted small', text: facts.join(' · ') })]),
        action
      ]));
    });
  }

  // Fase 34: underfanene i Privat.
  var SUBS = ['liv', 'penger', 'klubb', 'engasjement'];   // fase 35: klubben fikk egen underfane
  function showSub(name) {
    var cur = SUBS.indexOf(name) >= 0 ? name : 'liv';
    document.body.dataset.privatSub = cur;
    document.querySelectorAll('[data-psub-btn]').forEach(function (b) {
      var on = b.dataset.psubBtn === cur;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.classList.toggle('active', on);
    });
  }

  return { init: init, render: render, showSub: showSub };
})();
