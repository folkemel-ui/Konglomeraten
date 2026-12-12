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
        UIKit.ask('Stille til valg? Valgkampen koster ' + H.fmt(r.campaign.cost) + ' av din private formue og tar ' + r.campaign.days + ' dager. Sjansen for å bli valgt er ca. ' +
          Math.round(Society.electionChance(lastState, r.id) * 100) + ' % nå, så du kan tape.',
          { title: r.label, ok: 'Still til valg' }, function () { handlers.role('take', r.id); });
      } else handlers.role('take', r.id);
    });
    // Fase 128: lenkene fra «Pengene dine» til lønnen og utbyttet
    $('wallet-links').addEventListener('click', function (e) {
      var b = e.target.closest('[data-wallet-go]');
      if (!b) return;
      var go = b.dataset.walletGo;
      if (go === 'salary') UI.goTo('privat', 'salary-control');
      else if (go === 'stock') UI.goTo('konsern', 'stock-card');
      else if (go === 'owner') UI.goTo('finans', 'owner-div');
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
        if (a === 'fund' && b.dataset.amountFrom) {   // fase 59: eget beløp til stiftelsen
          var inp = document.getElementById(b.dataset.amountFrom), v59 = inp ? Math.round(Number(String(inp.value).replace(/\s/g, '').replace(',', '.'))) : 0;
          var min59 = Charity.foundation(lastState) ? Config.charity.minGift : Config.charity.foundation.minStart;
          if (!(v59 >= min59) || v59 > lastState.personalWealth) {
            UI.toast(v59 > lastState.personalWealth ? 'Du har ikke så mye i privat formue.' : 'Skriv et beløp på minst ' + H.fmt(min59) + '.', 'warn');
            if (inp) inp.focus();
            return;
          }
          b.dataset.arg = String(v59);
        }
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
          var e59 = Charity.giftEffect(lastState, c47.id, Number(b.dataset.arg));
          UIKit.ask('Gi ' + H.fmt(Number(b.dataset.arg)) + ' til ' + c47.label.toLowerCase() + '? ' + effectText(e59) + '. En gave kan ikke tas tilbake.', { title: 'Gave', ok: 'Gi' },
            function () {
              var g0 = lastState.charity && lastState.charity.gifts[0];
              handlers.personal(a, b.dataset.arg, b.dataset.arg2);
              // Fase 59: et varsel med det gaven ga (står ellers bare i loggen).
              var g1 = lastState.charity && lastState.charity.gifts[0];
              if (g1 && g1 !== g0 && g1.day === lastState.day) UI.toast(c47.icon + ' Takk! ' + effectText(e59), 'good');
            });
          return;
        }
        if (a === 'fund') {
          UIKit.ask('Gi ' + H.fmt(Number(b.dataset.arg)) + ' til ' + Charity.foundation(lastState).name + '? Pengene er gitt bort for godt.', { title: 'Stiftelsen', ok: 'Gi' },
            function () { handlers.personal(a, b.dataset.arg, b.dataset.arg2); });
          return;
        }
        // Fase 72: aksjer i rivalene og stiftelsens bygg
        if (a === 'stakeBuy') {
          var pl72 = Rivals.buyPlan(lastState, b.dataset.arg, Number(b.dataset.arg2)), r72 = Rivals.rival(b.dataset.arg);
          UIKit.bigBuy(lastState, Number(b.dataset.arg2), 'aksjer i ' + r72.name + ' (' + pctOf(pl72.share) + ')', function () { handlers.personalUndo(a, b.dataset.arg, b.dataset.arg2); });
          return;
        }
        if (a === 'stakeSell') {
          UIKit.ask('Selge alle aksjene i ' + b.dataset.name + ' for ca. ' + b.dataset.value + '?', { title: 'Selg aksjer', ok: 'Selg' }, function () { handlers.personal(a, b.dataset.arg); });
          return;
        }
        if (a === 'fbuild') {
          var bd72 = Charity.building(b.dataset.arg);
          UIKit.ask('La stiftelsen bygge ' + Charity.buildingName(lastState, bd72) + ' for ' + H.fmt(bd72.cost) + '? Pengene tas fra kapitalen, og bygget står ferdig om ' +
            Math.round(bd72.days / 30) + ' måneder.', { title: bd72.label, ok: 'Bygg' }, function () { handlers.personal(a, b.dataset.arg); });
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
      ['Helse', pr.health, Math.round(pr.health) + ' / 100' + (pr.health < 30 ? ', svak' : pr.health < 60 ? ', middels' : ', god'), pr.health < 30 ? 'bad' : pr.health < 60 ? 'warn' : 'good'],
      ['Omdømme som leder', pr.leaderRep, Math.round(pr.leaderRep) + ' / 100' + (pr.leaderRep < 35 ? ', svakt' : pr.leaderRep >= 65 ? ', sterkt' : ''), pr.leaderRep < 35 ? 'bad' : pr.leaderRep >= 65 ? 'good' : '']
    ].forEach(function (m) {
      meters.appendChild(h('div', { class: 'meter' }, [
        h('div', { class: 'meter-head' }, [h('span', { text: m[0] }), h('span', { class: 'muted', text: m[2] })]),
        H.bar(m[1], m[3])
      ]));
    });
    box.appendChild(meters);

    var tips = [];
    var work = Math.round(Personal.workload(state) * 100);
    tips.push('Du jobber ' + work + ' % av døgnets ' + Config.hoursPerDay + ' timer.');   // fase 88: tallet, ikke forklaringen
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
      box.appendChild(h('p', { class: 'muted small', text: 'Ingen partner. Kanskje møter du noen, hvis du har tid.' }));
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

  // Fase 59: «≈ +2,4 omdømme til deg og +1,2 til selskapet».
  function one(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }
  function effectText(e) {
    var parts = [];
    if (e.leader >= 0.05) parts.push('+' + one(e.leader) + ' omdømme til deg');
    if (e.company >= 0.05) parts.push('+' + one(e.company) + ' til selskapet');
    if (e.stress >= 0.05) parts.push('−' + one(e.stress) + ' stress');
    return parts.join(', ') + (e.half ? ' (halv effekt)' : '');   // fase 88: uten «≈»
  }
  function dot(s) { return /\.$/.test(s) ? s : s + '.'; }

  // ---------- Fase 30: veldedighet og stiftelse ----------
  var charityKey = null, lastState = null;
  function renderCharity(state) {
    var h = H.h, fmt = H.fmt, short = H.short;
    var ch = state.charity;
    if (!ch) return;
    var f = ch.foundation, opts = Charity.options(state);
    var key = [Math.round(state.personalWealth / 1000), ch.given, Charity.cooldownLeft(state), f ? f.capital + f.cause : 0,
      f ? [f.prize, f.prizes, JSON.stringify(f.building), (f.built || []).join(), f.building ? state.day : ''].join(':') : '',
      state.steward ? JSON.stringify(state.steward.give) : ''].join('|');   // fase 72; fase 95: fast gave
    if (key === charityKey) return;
    var act59 = document.activeElement;
    if (act59 && act59.id === 'foundation-amount' && act59.value) return;   // ikke tegn bort et beløp du skriver inn
    charityKey = key;
    $('charity-summary').textContent = ch.given ? 'Du har gitt bort ' + fmt(ch.given) + (f ? ' · ' + f.name + ' har ' + short(f.capital) : '')
      : 'Du har ikke gitt noe ennå. Gaver gir omdømme og teller i poengsummen.';
    var grid = $('charity-causes');
    grid.innerHTML = '';
    var soon = Charity.cooldownLeft(state);
    // Fase 59: halv effekt rett etter en gave står på kortet.
    var cool = $('charity-cool');
    if (!cool) { cool = h('p', { id: 'charity-cool', class: 'charity-cool' }); grid.parentNode.insertBefore(cool, grid); }
    cool.hidden = !soon;
    cool.textContent = soon ? '⏳ Neste gave gir full effekt om ' + soon + (soon === 1 ? ' dag' : ' dager') + '. Nå gir den halv effekt.' : '';
    var mid = opts[Math.min(1, opts.length - 1)];
    Config.charity.causes.forEach(function (c) {
      var given = ch.byCause[c.id] || 0;
      grid.appendChild(h('div', { class: 'vcard' + (given ? ' owned' : ' empty') }, [
        UIKit.iconBox(c.icon, 'vc-icon'),
        h('div', { class: 'vc-main' }, [
          h('div', { class: 'vc-title' }, [h('span', { text: c.label })]),
          h('div', { class: 'vc-value' }, [h('span', { class: 'vc-big', text: given ? short(given) : 'Ingen gaver' })])
        ]),
        h('div', { class: 'vc-actions' }, opts.map(function (o) {
          var b = h('button', { class: 'small', 'data-paction': 'give', 'data-arg': String(o.amount), 'data-arg2': c.id,
            text: 'Gi ' + short(o.amount) + ' (' + pctOf(o.pct) + ')', title: pctOf(o.pct) + ' av formuen din' });
          if (!o.ok) b.disabled = true;
          return b;
        })),
        mid && mid.ok ? h('p', { class: 'vc-note', text: 'Gi ' + short(mid.amount) + ': ' + effectText(Charity.giftEffect(state, c.id, mid.amount)) + '.' }) :
          h('p', { class: 'vc-note muted', text: 'Minste gave er ' + dot(short(Config.charity.minGift)) }),
        h('p', { class: 'vc-meta', text: c.text })
      ]));
    });
    renderGiftPlan(state, grid);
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
      var own = amountBox('foundation-amount', 'Opprett med eget beløp', k.minStart, Config.charity.causes[0].id, state.personalWealth < k.minStart);
      sel.addEventListener('change', function () { btn.dataset.arg2 = sel.value; own.querySelector('button').dataset.arg2 = sel.value; });
      fb.appendChild(h('div', { class: 'foundation-box empty' }, [
        UIKit.iconBox('🕊️', 'vc-icon'),
        h('div', null, [
          h('strong', { text: 'Stiftelse' }),
          h('p', { class: 'muted small', text: 'Gi en kapital som vokser og deler ut ' + Math.round(k.payout * 100) + ' % i året til et formål, også etter at du er borte. Krever minst ' + dot(short(k.minStart)) +
            (state.personalWealth < k.minStart ? ' Du har ' + dot(short(state.personalWealth)) : '') })
        ]),
        h('div', { class: 'buttons' }, [sel, btn]),
        own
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
        UIKit.iconBox('🕊️', 'vc-icon'),
        h('div', null, [
          h('strong', { text: f.name }),
          h('div', { class: 'vc-value' }, [h('span', { class: 'vc-big', text: short(f.capital) }), UIKit.pill('deler ut ca. ' + short(yearly) + '/år', 'muted')]),
          h('p', { class: 'muted small', text: 'Opprettet av ' + f.founder + ' ' + Engine.dateText(f.founded) + '. Har delt ut ' + fmt(f.paidOut) + ' til nå, nå til ' + c0.label.toLowerCase() + '.' })
        ]),
        h('div', { class: 'buttons' }, [sel2].concat(adds)),
        amountBox('foundation-amount', 'Fyll på', Config.charity.minGift, f.cause, state.personalWealth < Config.charity.minGift)
      ]));
      fb.appendChild(foundationActs(state, f));
    }
  }

  // Fase 72: stiftelsen som aktør – prisen i navnet ditt og bygg som synes.
  function foundationActs(state, f) {
    var h = H.h, short = H.short, box = h('div', { class: 'foundation-acts', id: 'foundation-acts' });
    var pp = Charity.prizeProblem(state), name = Charity.prizeName(state);
    var pb = h('button', { class: 'small' + (f.prize ? ' secondary' : ''), 'data-paction': 'prize', 'data-arg': f.prize ? 'off' : 'on', id: 'prize-toggle',
      text: f.prize ? 'Stopp prisen' : 'Del ut ' + name });
    if (!f.prize && pp) { pb.disabled = true; pb.title = pp; }
    box.appendChild(h('div', { class: 'channel' + (f.prize ? ' running' : '') }, [
      UIKit.titled(name, '🏅'), pb,
      h('span', { class: 'meta', text: f.prize ? 'Deles ut hver desember: ca. ' + short(Charity.prizeAmount(state)) + ' fra kapitalen' +
        (f.lastPrize ? ' · sist til ' + f.lastPrize.who + ' (år ' + f.lastPrize.year + ')' : '') + '. Gir omdømme til deg og selskapet, og kommer i avisen.'
        : pp ? pp + '.' : 'En årlig pris i navnet ditt, delt ut i desember (ca. ' + short(Charity.prizeAmount(state)) + '). Gir omdømme og kommer i avisen.' })
    ]));
    var prog = Charity.buildingProgress(state);
    Config.charity.buildings.forEach(function (b) {
      var built = (f.built || []).indexOf(b.id) >= 0, now = prog && prog.id === b.id, prob = Charity.buildProblem(state, b.id);
      var act = built || now ? null : h('button', { class: 'small', 'data-paction': 'fbuild', 'data-arg': b.id, text: 'Bygg (' + short(b.cost) + ')' });
      if (act && prob) { act.disabled = true; act.title = prob; }
      box.appendChild(h('div', { class: 'channel' + (built ? ' running' : ''), id: 'fbuild-' + b.id }, [
        UIKit.titled(built || now ? Charity.buildingName(state, b) : b.label, b.icon), act,
        h('span', { class: 'meta', text: built ? 'Åpnet. ' + b.text : now ? 'Bygges: ' + prog.pct + ' % · ' + prog.daysLeft + ' dager igjen' :
          b.text + ' ' + Math.round(b.days / 30) + ' måneder å bygge.' + (prob && !/bygger/.test(prob) ? ' ' + prob + '.' : '') })
      ]));
    });
    return box;
  }

  // Fase 72: aksjer i rivalene (privat formue).
  var stakesKey = null;
  function renderStakes(state) {
    var box = $('stakes');
    if (!box) return;
    Rivals.ensure(state);
    var h = H.h, short = H.short, k = Config.rivals.stakes;
    var key = [Math.round(state.personalWealth / 1e4), JSON.stringify(state.rivalStakes || {}), JSON.stringify(state.ranking.values), stakePick].join('|');
    if (key === stakesKey) return;
    stakesKey = key;
    var total = Rivals.stakesValue(state), owned = Object.keys(state.rivalStakes || {});
    $('stakes-summary').textContent = owned.length ? 'Aksjer for ' + short(total) + ' i ' + owned.length + (owned.length === 1 ? ' konsern' : ' konsern') : 'Ingen aksjer ennå.';
    box.innerHTML = '';
    // Postene du eier
    owned.forEach(function (id) {
      var r = Rivals.rival(id), st = Rivals.stake(state, id), v = state.ranking.values[id], gain = Rivals.stakeGain(state, id);
      var worth = Rivals.stakeValue(state, id) * (1 - k.spread);
      box.appendChild(h('div', { class: 'channel running', id: 'stake-' + id }, [
        UIKit.titled(r.name, r.icon),
        h('button', { class: 'small secondary', 'data-paction': 'stakeSell', 'data-arg': id, 'data-name': r.name, 'data-value': H.fmt(Math.round(worth)), text: 'Selg (' + short(worth) + ')' }),
        h('span', { class: 'meta', text: 'Du eier ' + pctOf(st.share) + ' av ' + short(v) + (st.share >= k.seat ? ' · styreplass' : '') + ' · ' +
          (gain >= 0 ? 'gevinst ' : 'tap ') + short(Math.abs(gain)) + ' med utbytte (' + short(st.dividends || 0) + ')' })
      ]));
    });
    // Kjøp: velg konsern, så beløp
    if (!Config.rivals.list.some(function (r) { return r.id === stakePick; })) stakePick = Config.rivals.list[0].id;
    var sel = h('select', { id: 'stake-pick', 'aria-label': 'Konsern' }, Config.rivals.list.map(function (r) {
      var st = Rivals.stake(state, r.id), o = h('option', { value: r.id, text: r.icon + ' ' + r.name + ' · ' + short(state.ranking.values[r.id]) + (st ? ' · du eier ' + pctOf(st.share) : '') });
      if (r.id === stakePick) o.selected = true;
      return o;
    }));
    sel.addEventListener('change', function () { stakePick = sel.value; stakesKey = null; renderStakes(lastState); });
    // Fase 128: grunnen til grå knapper står under knappene (title virker ikke på mobil), og «Kjøp opp til 49 %».
    var why = {}, whyOrder = [];
    function noteWhy(label, problem) {
      if (!problem) return;
      if (/^Mangler /.test(problem)) problem = 'For lite i privat formue (du har ' + H.fmt(Math.max(0, Math.floor(state.personalWealth))) + ')';
      if (!why[problem]) { why[problem] = []; whyOrder.push(problem); }
      why[problem].push(label);
    }
    var buys = k.amounts.map(function (amt) {
      var p = Rivals.buyPlan(state, stakePick, amt), label = '+' + short(amt), b = h('button', { class: 'small', 'data-paction': 'stakeBuy', 'data-arg': stakePick, 'data-arg2': String(amt),
        text: label + (p.problem ? '' : ' (' + pctOf(p.share) + ')') });
      if (p.problem) { b.disabled = true; b.title = p.problem; noteWhy(label, p.problem); }
      return b;
    });
    var top = Rivals.maxBuy(state, stakePick), maxPct = Math.round(k.maxShare * 100) + ' %';
    if (top >= k.min && k.amounts.indexOf(top) < 0) {
      var pm = Rivals.buyPlan(state, stakePick, top), mLabel = 'Kjøp opp til ' + maxPct;
      var mb = h('button', { class: 'small secondary', id: 'stake-max', 'data-paction': 'stakeBuy', 'data-arg': stakePick, 'data-arg2': String(top), text: mLabel + ' (' + short(top) + ')' });
      if (pm.problem) { mb.disabled = true; mb.title = pm.problem; noteWhy(mLabel, pm.problem); }
      buys.push(mb);
    }
    var whyText = whyOrder.map(function (pb) {
      var all = why[pb].length === buys.length;
      return (all ? '' : why[pb].join(', ') + ': ') + (all ? pb : pb.charAt(0).toLowerCase() + pb.slice(1)) + '.';
    }).join(' ');
    var pr = Rivals.rival(stakePick);
    box.appendChild(h('div', { class: 'channel', id: 'stake-buy' }, [
      UIKit.titled('Kjøp aksjer', '📈'), h('div', { class: 'actions' }, [sel]),
      h('div', { class: 'buttons' }, buys),
      whyText ? h('span', { class: 'meta stake-why warn', id: 'stake-why', text: whyText }) : null,
      h('span', { class: 'meta', text: pr.name + ' eies av ' + pr.owner + ' og vokser ca. ' + Math.round(pr.growth * 100) + ' % i året, men svinger. Utbytte ' +
        Math.round(k.yield * 100) + ' % i året.' })
    ]));
  }
  var stakePick = null;

  function pctOf(x) { var v = x * 100; return (v < 1 ? String(Math.round(v * 10) / 10).replace('.', ',') : String(Math.round(v))) + ' %'; }
  // Fase 59: felt for eget beløp til stiftelsen (knappen leser feltet, se klikket på data-amount-from).
  // Fase 95: fast gave hver måned via forvalteren (beløp og formål, start og stopp).
  function renderGiftPlan(state, grid) {
    var h = H.h, short = H.short, x = Steward.ensure(state).give;
    var box = document.getElementById('steward-give');
    if (!box) { box = h('div', { id: 'steward-give', class: 'steward-give' }); grid.parentNode.insertBefore(box, grid.nextSibling); }
    box.innerHTML = '';
    var amount = h('select', { id: 'steward-give-amount', 'aria-label': 'Beløp i måneden' }, Config.investments.steward.giveBudgets.map(function (v) {
      var o = h('option', { value: String(v), text: short(v) + ' i måneden' }); if (v === x.budget) o.selected = true; return o;
    }));
    var cause = h('select', { id: 'steward-give-cause', 'aria-label': 'Formål' }, Config.charity.causes.map(function (c) {
      var o = h('option', { value: c.id, text: c.icon + ' ' + c.label }); if (c.id === x.cause) o.selected = true; return o;
    }));
    var go = h('button', { class: 'small' + (x.on ? ' secondary' : ''), id: 'steward-give-go', 'data-paction': 'stewardGive', 'data-arg': String(x.budget), 'data-arg2': x.cause,
      text: x.on ? 'Endre' : 'Start fast gave' });
    var sync = function () { go.dataset.arg = amount.value; go.dataset.arg2 = cause.value; };
    amount.addEventListener('change', sync); cause.addEventListener('change', sync);
    var actions = [amount, cause, go];
    if (x.on) actions.push(h('button', { class: 'small secondary', id: 'steward-give-stop', 'data-paction': 'stewardGiveStop', text: 'Stopp' }));
    var last = x.on && x.last ? (x.last.skipped ? 'Sist hoppet over: for lite på konto.' : 'Sist: ' + short(x.last.amount) + ' til ' + Charity.cause(x.last.cause).label.toLowerCase() + ' (' + Engine.dateText(x.last.day) + ').') : '';
    box.appendChild(h('div', { class: 'vcard' + (x.on ? ' owned' : ' empty') }, [
      UIKit.iconBox('📊', 'vc-icon'),
      h('div', { class: 'vc-main' }, [
        h('div', { class: 'vc-title' }, [h('span', { text: 'Fast gave' })]),
        h('div', { class: 'vc-value' }, [h('span', { class: 'vc-big', text: x.on ? short(x.budget) + '/mnd' : 'Av' })])
      ]),
      h('div', { class: 'vc-actions' }, actions),
      last ? h('p', { class: 'vc-note', text: last }) : null,
      h('p', { class: 'vc-meta', text: 'Forvalteren gir beløpet hver månedsslutt fra den private formuen' + (x.on ? '. Gitt i alt: ' + short(x.total) + '.' : ', så lenge du har pengene.') })
    ]));
  }

  function amountBox(id, label, min, cause, disabled) {
    var h = H.h;
    var input = h('input', { id: id, class: 'amount-input', type: 'number', min: String(min), step: '100000', inputmode: 'numeric', placeholder: 'Eget beløp i kr', 'aria-label': label });
    var b = h('button', { class: 'small secondary', 'data-paction': 'fund', 'data-arg': '0', 'data-arg2': cause, 'data-amount-from': id, text: label });
    if (disabled) { input.disabled = true; b.disabled = true; }
    return h('div', { class: 'buttons foundation-own' }, [input, b]);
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
    renderStakes(state);   // fase 72
    renderWallet(state);   // fase 127
  }

  // Fase 128: hvordan penger flyttes fra selskapet til deg: lønnen (i Liv) og utbytte (Børs, eller Finans uten børs).
  var linksKey = null;
  function walletLinks(state) {
    var box = $('wallet-links');
    if (!box) return;
    var h = H.h, fmt = H.fmt, pr = state.person, tax = Config.person.incomeTax, listed = !!(state.stock && state.stock.listed);
    var minCash = Config.endgame.minCash, ownerShown = !listed && state.money >= minCash,   // som #owner-div i ui-finance.js
        last = Wallet.ensure(state).last, got = last && last.in.utbytte ? last.in.utbytte : 0;
    var konsern = UI.isUnlocked(state, 'konsern'), finans = UI.isUnlocked(state, 'finans');
    var key = [pr.salary, listed, ownerShown, got, konsern, finans, state.money >= minCash].join('|');
    if (key === linksKey && box.childNodes.length) return;
    linksKey = key;
    box.innerHTML = '';
    var line = function (id, text, go, btnText) {
      return h('p', { class: 'wallet-link small', id: id }, [h('span', { text: text }),
        go ? h('button', { type: 'button', class: 'link-button', 'data-wallet-go': go, text: btnText }) : null]);
    };
    box.appendChild(line('wallet-salary', 'Lønn ' + fmt(pr.salary) + '/mnd' + (pr.salary > 0 ? ' (' + fmt(Math.round(pr.salary * (1 - tax))) + ' etter skatt)' : '') + ' · ',
      'salary', 'endre i Liv →'));
    var gotText = got ? ' Forrige måned: ' + fmt(got) + '.' : '';
    if (listed && konsern) box.appendChild(line('wallet-dividend', 'Utbytte fra konsernet: betales fra Børs.' + gotText + ' ', 'stock', 'Til Børs →'));
    else if (!listed && finans && ownerShown) box.appendChild(line('wallet-dividend', 'Utbytte til deg som eier: velg i Finans.' + gotText + ' ', 'owner', 'Til Finans →'));
    else if (!listed && finans) box.appendChild(line('wallet-dividend', 'Utbytte til deg som eier blir mulig i Finans når kassa i selskapet er minst ' + fmt(minCash) + ', eller fra Børs når selskapet er notert.' + gotText));
  }
  function walletChart(canvas, hist) {
    UIKit.lineChart(canvas, hist.map(function (x) { return x.worth; }), {
      height: 180, fmtY: H.short, extra: [{ data: hist.map(function (x) { return x.cash; }), color: 'muted' }],
      legend: [{ label: 'Hele formuen' }, { label: 'Kontanter', color: 'muted' }]
    });
  }
  // Fase 127: pengene inn og ut av privat formue forrige måned, og formuen måned for måned.
  var walletKey = null;
  function renderWallet(state) {
    var box = $('wallet-flows');
    if (!box) return;
    var w = Wallet.ensure(state), hist = w.history;
    var key = [w.last ? w.last.day : 'now', hist.length, w.last ? '' : Math.round(state.personalWealth / 1e3)].join('|');
    walletLinks(state);
    var canvas = $('wallet-chart'), note = $('wallet-chart-note');
    if (key === walletKey && box.childNodes.length) {
      // Kortet var skjult da det sist ble tegnet (lerretet hadde ingen bredde): tegn grafen nå.
      if (hist.length >= 2 && !canvas.__drawn && canvas.clientWidth) walletChart(canvas, hist);
      return;
    }
    walletKey = key;
    var h = H.h, short = H.short, fmt = H.fmt, sm = Wallet.summary(state);
    var when = sm.period === 'last' ? 'Forrige måned' : 'Denne måneden så langt';
    $('wallet-summary').textContent = when + ': inn ' + fmt(sm.totalIn) + ', ut ' + fmt(sm.totalOut) + ', ' +
      (sm.net >= 0 ? 'til gode ' + fmt(sm.net) : 'brukte ' + fmt(-sm.net) + ' mer enn du fikk') + ' · privat formue ' + fmt(state.personalWealth);
    box.innerHTML = '';
    var top = Math.max(1, sm.ins.concat(sm.outs).reduce(function (m, r) { return Math.max(m, r.amount); }, 0));
    function col(title, list, total, cls, none) {
      return h('div', { class: 'wallet-col', id: 'wallet-' + cls }, [
        h('h3', null, [h('span', { text: title }), h('span', { class: cls === 'in' ? 'good' : 'bad', text: fmt(total) })]),
        list.length ? h('ul', { class: 'wallet-list' }, list.map(function (r) {
          var b = UIKit.bar(r.amount / top * 100, cls === 'in' ? 'good' : 'bad');
          return h('li', { 'data-cat': r.id }, [h('span', { class: 'wallet-label', text: r.label }), h('span', { class: 'wallet-amount', text: fmt(r.amount) }), b]);
        })) : h('p', { class: 'muted small', text: none })
      ]);
    }
    box.appendChild(col('Inn', sm.ins, sm.totalIn, 'in', 'Ingen inntekter. Sett lønn under Liv, eller ta utbytte fra konsernet.'));
    box.appendChild(col('Ut', sm.outs, sm.totalOut, 'out', 'Ingenting brukt.'));
    // Grafen: kontanter og hele formuen ved hver månedsslutt
    if (hist.length < 2) {
      canvas.parentNode.hidden = true;
      note.textContent = 'Grafen kommer etter to månedsslutter.';
      return;
    }
    canvas.parentNode.hidden = false;
    canvas.__drawn = false;
    if (canvas.clientWidth) walletChart(canvas, hist);
    var first = hist[0], last = hist[hist.length - 1], diff = last.worth - first.worth;
    note.textContent = 'Siste ' + hist.length + ' måneder: formuen ' + (diff >= 0 ? 'økte' : 'falt') + ' med ' + fmt(Math.abs(diff)) + ' til ' + fmt(last.worth) + '.';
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
        // Fase 59: valgsjansen før du betaler, og veien til et låst verv.
        action = h('button', { class: 'small', 'data-role': r.id, 'data-do': 'take', title: prob || '',
          text: r.campaign ? 'Still til valg (' + H.short(r.campaign.cost) + ') · ca. ' + Math.round(Society.electionChance(state, r.id) * 100) + ' % sjanse' : 'Ta vervet' });
        action.disabled = !!prob;
        if (prob) facts.push(prob);
        var way = prob ? Society.path(state, r.id) : null;
        if (way) facts.push('→ ' + way);
        // Fase 47: for få ledige timer – lenke rett til timene i Drift
        if (prob && /ledige timer/.test(prob)) action = h('span', { class: 'role-actions' }, [action,
          h('button', { class: 'small secondary', 'data-go-hours': '1', text: 'Til timene →', title: 'Frigjør timer ved å bruke færre timer selv i Drift' })]);
      }
      box.appendChild(h('div', { class: 'insure-row opt-row' + (holds ? ' on' : '') }, [
        UIKit.iconBox(r.icon, 'vc-icon'),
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
