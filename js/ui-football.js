// Fase 33: fotballklubben i Privat – kjøp, tabell, konto (Fotballklubb) og laget (Laget og klubben).
var UIFootball = (function () {
  var K = UIKit, h = K.h, fmt = K.fmt;
  var handlers = {}, lastState = null, mainKey = null, teamKey = null, tableOpen = null;   // null: åpen når det står noe på spill (fase 34)
  function $(id) { return document.getElementById(id); }
  // Budsjett-glideren går i trinn som vokser, så både 20 000 og 3 mill. er lette å treffe.
  var BUDGETS = [10000, 20000, 30000, 40000, 60000, 80000, 100000, 150000, 200000, 300000, 400000, 600000, 800000,
    1000000, 1500000, 2000000, 3000000, 4000000, 5000000];
  function budgetIndex(v) {
    var best = 0;
    BUDGETS.forEach(function (b, i) { if (Math.abs(b - v) < Math.abs(BUDGETS[best] - v)) best = i; });
    return best;
  }

  function init(hd) {
    handlers = hd;
    document.querySelectorAll('.football-panel').forEach(function (panel) {
      panel.addEventListener('click', function (e) {
        var b = e.target.closest('[data-fb]');
        if (!b || b.disabled) return;
        var a = b.dataset.fb;
        if (a === 'buy') {
          UIKit.ask('Kjøpe ' + b.dataset.name + ' for ' + b.dataset.value + '?\nDe fleste klubber taper penger. Underskudd på klubbkontoen dekkes fra din private formue.',
            { title: 'Kjøp fotballklubb', ok: 'Kjøp' }, function () { handlers.football('buy', b.dataset.arg); });
          return;
        }
        if (a === 'sell') {
          UIKit.ask('Selge ' + b.dataset.name + ' for ' + b.dataset.value + '? Pengene på klubbkontoen tar du med deg.',
            { title: 'Selg klubben', ok: 'Selg', danger: true }, function () { handlers.football('sell'); });
          return;
        }
        if (a === 'fire') {
          UIKit.ask('Sparke ' + b.dataset.name + '? Sluttpakken er ' + b.dataset.value + '.', { title: 'Spark treneren', ok: 'Spark', danger: true },
            function () { handlers.football('fire'); });
          return;
        }
        handlers.football(a, b.dataset.arg);
      });
      panel.addEventListener('change', function (e) {
        var t = e.target;
        if (t.matches('[data-fbudget]')) handlers.football('budget', BUDGETS[Number(t.value)]);
        if (t.matches('[data-fshirt]')) handlers.football('shirt', t.value);
        if (t.matches('[data-fchair]')) handlers.football('chair', t.value);
      });
      panel.addEventListener('input', function (e) {
        var t = e.target;
        if (!t.matches('[data-fbudget]')) return;
        var v = BUDGETS[Number(t.value)], out = $('football-budget-value');
        if (out) out.textContent = fmt(v) + '/mnd → lagstyrke ca. ' + Math.round(Football.budgetStrength(v)) + ' fra budsjettet';
      });
    });
  }

  function render(state) {
    lastState = state;
    var c = Football.club(state);
    renderMain(state, c);
    $('football-team-card').hidden = !c;
    if (c) renderTeam(state, c);
  }

  // ---------- Fotballklubb: kjøp, eller tabell, kamper og konto ----------

  function renderMain(state, c) {
    if (!c) return renderOffers(state);
    var s = c.season, pos = Football.position(state), next = Football.nextMatch(state), plan = Football.monthlyPlan(state);
    var key = ['own', c.name, c.div, s.year, s.round, s.cupRound, s.cupOut, s.done, s.europe ? s.europe.played : '', Math.round(c.account / 1000), Math.round(state.personalWealth / 100000),
      c.form.join(''), Math.round(c.str), Math.round(c.fans / 10), c.lastMonth ? c.lastMonth.day : '', plan.net, c.trophies.length].join('|');
    if (key === mainKey) return;
    mainKey = key;
    var d = Config.football.divisions[c.div];
    $('football-summary').textContent = c.name + ' · ' + Config.football.divisions[s.div].label + ' · ' +
      (s.round ? pos + '. plass etter ' + s.round + ' av ' + s.rounds + ' runder' : 'sesongen starter i april') +
      ' · konto ' + fmt(c.account) + (c.lastMonth ? ' · forrige måned ' + (c.lastMonth.net >= 0 ? '+' : '−') + fmt(Math.abs(c.lastMonth.net)) : '');
    var box = $('football-main');
    box.innerHTML = '';
    var facts = h('dl', { class: 'facts' });
    var parts = Football.parts(state);
    var rows = [
      ['Lagstyrke', Math.round(Football.strength(state)) + ' (på vei mot ' + Math.round(parts.total) + ')'],
      ['Form (siste fem)', c.form.length ? c.form.slice(-5).join(' ') : 'ingen kamper ennå'],
      ['Neste kamp', next ? Engine.dateText(next.day, true) + ': ' + (next.home ? 'hjemme mot ' : 'borte mot ') + next.name + ' (styrke ' + next.strength + ')' : (s.done ? 'sesongen er over' : '–')],
      ['Tilskuere', 'ca. ' + Engine.num(Football.attendance(state)) + ' av ' + Engine.num(Football.capacity(c)) + ' plasser'],
      ['Supportere', Engine.num(Math.round(c.fans))],
      ['Cupen', s.cupOut === 'late' ? 'ikke med i år' : s.cupRound >= Config.football.cup.rounds ? '🏆 Cupmester!' :
        (s.cupOut ? 'ute i ' + Config.football.cup.names[s.cupRound].toLowerCase() : 'videre til ' + Config.football.cup.names[s.cupRound].toLowerCase())]
    ];
    if (s.europe) rows.push(['Europa', s.europe.played + ' av ' + Config.football.europe.matches + ' kamper · ' + s.europe.pts + ' poeng']);
    if (c.trophies.length) rows.push(['Trofeer', c.trophies.map(function (t) { return t.name + ' (år ' + t.year + ')'; }).join(', ')]);
    K.setList(facts, rows);
    // Fase 34: formen som fargede prikker (V grønn, U grå, T rød), siste kamp til høyre.
    if (c.form.length) {
      var formDd = facts.querySelectorAll('dd')[1];
      formDd.textContent = '';
      formDd.appendChild(formDots(c.form.slice(-5)));
    }
    box.appendChild(facts);
    box.appendChild(leagueTable(c, pos));
    // Klubbkontoen (punkt 24)
    var acc = h('div', { class: 'channel' + (c.account < plan.cost.spillere ? '' : ' running') }, [
      K.titled('Klubbkonto: ' + fmt(c.account), '🏦'),
      h('div', { class: 'buttons' }, [
        fbButton('deposit', '100000', '+100 k', state.personalWealth < 100000),
        fbButton('deposit', '1000000', '+1 mill.', state.personalWealth < 1000000),
        fbButton('withdraw', '100000', '−100 k', c.account < 100000, 'secondary'),
        fbButton('withdraw', 'all', 'Ta ut alt', c.account <= 0, 'secondary')
      ]),
      h('span', { class: 'meta', text: 'Inn og ut av din private formue (' + fmt(state.personalWealth) + '). Faste inntekter ' + fmt(sum(plan.income)) +
        '/mnd, faste kostnader ' + fmt(sum(plan.cost)) + '/mnd – i tillegg kommer billetter, reiser og premier.' })
    ]);
    box.appendChild(acc);
    // Pengesluk-advarsel (punkt 15)
    var hint = $('football-hint');
    if (plan.net < 0) {
      hint.className = 'hint bad';
      hint.textContent = 'Klubben taper ca. ' + fmt(-plan.net) + ' i måneden utenom kampene. Går kontoen tom, dekkes underskuddet fra din formue' +
        (c.covered ? ' (hittil ' + fmt(c.covered) + ')' : '') + '. Prestisjen er gevinsten: divisjon og trofeer løfter omdømmet ditt.';
    } else {
      hint.className = 'hint';
      hint.textContent = 'Klubben går i pluss med de faste tallene. Billetter og premier kommer i tillegg, og prestisjen løfter omdømmet ditt.';
    }
  }
  function sum(o) { return Object.keys(o).reduce(function (s, k) { return s + o[k]; }, 0); }
  function fbButton(action, arg, text, disabled, cls) {
    var b = h('button', { class: 'small ' + (cls || ''), 'data-fb': action, 'data-arg': String(arg), text: text });
    if (disabled) b.disabled = true;
    return b;
  }

  var FORM_WORDS = { V: 'seier', U: 'uavgjort', T: 'tap' };
  function formDots(list) {
    return h('span', { class: 'form-dots', role: 'img', 'aria-label': 'Form, siste kamp sist: ' + list.map(function (r) { return FORM_WORDS[r] || r; }).join(', ') },
      list.map(function (r) { return h('span', { class: 'form-dot form-' + r.toLowerCase(), title: FORM_WORDS[r] || r, text: r }); }));
  }

  function leagueTable(c, pos) {
    var k = Config.football, list = Football.sorted(c);
    var t = h('table', { class: 'subs league-table' });
    t.appendChild(h('thead', {}, [h('tr', {}, ['#', 'Lag', 'K', 'V', 'U', 'T', 'Mål', 'P'].map(function (x) { return h('th', { text: x }); }))]));
    var body = h('tbody');
    list.forEach(function (r, i) {
      var zone = i < k.up && c.season.div < k.divisions.length - 1 ? 'up' : i >= k.teams - k.down && c.season.div > 0 ? 'down' : '';
      var tr = h('tr', { class: (r.me ? 'me ' : '') + zone }, [
        h('td', { text: String(i + 1) }), h('td', { text: r.name }), h('td', { text: String(r.p) }), h('td', { text: String(r.w) }),
        h('td', { text: String(r.d) }), h('td', { text: String(r.l) }), h('td', { text: r.gf + '–' + r.ga }), h('td', { text: String(r.pts) })
      ]);
      body.appendChild(tr);
    });
    t.appendChild(body);
    var det = h('details', { class: 'more league' }, [h('summary', { text: 'Tabellen i ' + k.divisions[c.season.div].label + (c.season.done ? ' (ferdig)' : '') }), t]);
    // Åpen av seg selv når klubben ligger an til opprykk eller nedrykk (eller nær), til du velger selv.
    var k2 = Config.football, hot = pos && c.season.round > 0 && (pos <= k2.up + 1 || pos >= k2.teams - k2.down);
    det.open = tableOpen === null ? !!hot : tableOpen;
    det.addEventListener('toggle', function () { if (det.isConnected) tableOpen = det.open; });
    return det;
  }

  function renderOffers(state) {
    var list = Football.offers(state);
    var key = ['offers', Math.round(state.personalWealth / 10000), list.map(function (o) { return o.price; }).join()].join('|');
    if (key === mainKey) return;
    mainKey = key;
    $('football-summary').textContent = 'Du eier ingen klubb. Tre lag i 4. divisjon er til salgs. Privat formue: ' + fmt(state.personalWealth) + '.';
    var box = $('football-main');
    box.innerHTML = '';
    var wrap = h('div', { class: 'channels' });
    list.forEach(function (o) {
      var b = h('button', { class: 'small primary', 'data-fb': 'buy', 'data-arg': o.id, 'data-name': o.name, 'data-value': fmt(o.price), text: fmt(o.price) });
      var why = Football.buyProblem(state, o.id);
      if (why) { b.disabled = true; b.title = why; }
      var extra = o.sponsor ? (o.sponsorShare > 0 ? ' · byens lag: ' + Math.round((1 - o.price / o.listPrice) * 100) + ' % rabatt fordi du har vært hovedsponsor' :
        ' · byens lag: blir billigere hvis du er hovedsponsor (Marked → Faste programmer)') : '';
      wrap.appendChild(h('div', { class: 'channel' }, [
        K.titled(o.name, '⚽'), b,
        h('span', { class: 'meta', text: 'Lagstyrke ' + o.strength + ' · ' + Engine.num(o.fans) + ' supportere · stadion ' + Engine.num(o.capacity) + ' plasser · ' +
          fmt(o.account) + ' på kontoen' + extra + '. ' + o.text })
      ]));
    });
    box.appendChild(wrap);
    var hint = $('football-hint');
    hint.className = 'hint';
    hint.textContent = 'En klubb kjøpes med din private formue og har sin egen konto. De fleste klubber taper penger – gevinsten er prestisjen: ' +
      'opprykk og trofeer løfter omdømmet til deg og selskapet. Klubben går i arv.';
  }

  // ---------- Laget og klubben ----------

  function renderTeam(state, c) {
    if (K.sliding && K.sliding()) return;
    var k = Config.football, parts = Football.parts(state), open = Football.windowOpen(state);
    var key = [c.budget, c.coach ? c.coach.id : '', c.coaches.map(function (x) { return x.id; }).join(), c.academy, c.stadium, c.building ? c.building.done : '',
      c.market.map(function (x) { return x.id; }).join(), c.stars.map(function (x) { return x.id; }).join(), open, c.shirt, c.chair, Math.round(c.account / 10000),
      state.subsidiaries.length, Football.chairCandidates(state).length, Math.round(Football.value(state) / 100000), Math.round(parts.total)].join('|');
    if (key === teamKey) return;
    teamKey = key;
    var box = $('football-team');
    box.innerHTML = '';
    var wrap = h('div', { class: 'channels' });

    // Spillerbudsjett (punkt 5)
    var r = K.range({ min: 0, max: BUDGETS.length - 1, value: budgetIndex(c.budget), label: 'Spillerbudsjett', data: { fbudget: '1' } });
    K.setRange(r, 0, BUDGETS.length - 1, budgetIndex(c.budget));
    wrap.appendChild(h('div', { class: 'channel running' }, [
      K.titled('Spillerbudsjett', '👟'), h('span'),
      h('span', { class: 'meta', id: 'football-budget-value', text: fmt(c.budget) + '/mnd → lagstyrke ca. ' + Math.round(parts.budget) + ' fra budsjettet' }),
      r,
      h('span', { class: 'meta', text: 'Lagstyrke ' + Math.round(parts.total) + ' = budsjett ' + Math.round(parts.budget) + (parts.coach ? ' + trener ' + round1(parts.coach) : '') +
        (parts.academy ? ' + akademi ' + round1(parts.academy) : '') + (parts.stars ? ' + stjerner ' + parts.stars : '') + (parts.chair ? ' + styreleder ' + parts.chair : '') +
        '. Endringer slår inn gradvis, uke for uke. Motstanderne i ' + k.divisions[c.div].label + ' har styrke ' + k.divisions[c.div].opp.join('–') + '.' })
    ]));

    // Trener (punkt 6)
    if (c.coach) {
      var st = Football.styleOf(c);
      wrap.appendChild(h('div', { class: 'channel running' }, [
        K.titled('Trener: ' + c.coach.name, '📋'),
        K.moreMenu('fb-coach', [h('button', { class: 'small secondary danger', 'data-fb': 'fire', 'data-name': c.coach.name, 'data-value': fmt(Football.severance(c)), text: 'Spark (' + fmt(Football.severance(c)) + ')' })]),
        h('span', { class: 'meta', text: K.stars(c.coach.skill) + ' · ' + st.label + ' – ' + st.text + ' · ' + fmt(c.coach.salary) + '/mnd' })
      ]));
    }
    c.coaches.forEach(function (x) {
      var st = Config.football.coach.styles.find(function (y) { return y.id === x.style; });
      wrap.appendChild(h('div', { class: 'channel' }, [
        h('strong', { text: (c.coach ? 'Bytt til ' : 'Ansett ') + x.name }),
        fbButton('hire', x.id, fmt(x.salary) + '/mnd', false),
        h('span', { class: 'meta', text: K.stars(x.skill) + ' · ' + st.label + ' – ' + st.text + (c.coach ? ' · sluttpakke til ' + c.coach.name + ': ' + fmt(Football.severance(c)) : '') })
      ]));
    });

    // Akademi (punkt 7)
    var ac = Football.academyCost(c);
    wrap.appendChild(h('div', { class: 'channel' + (c.academy ? ' running' : '') }, [
      K.titled('Ungdomsakademi' + (c.academy ? ' – nivå ' + c.academy + ' av ' + k.academy.cost.length : ''), '🌱'),
      ac ? fbButton('academy', '', fmt(ac), c.account < ac) : h('span', { class: 'muted small', text: 'Fullt utbygd' }),
      h('span', { class: 'meta', text: 'Gir +' + String(k.academy.perLevel).replace('.', ',') + ' lagstyrke per nivå og ' + Math.round(k.academy.talentChance * 100) +
        ' % sjanse per nivå for et talent ved sesongslutt. Koster ' + fmt(k.academy.monthly) + '/mnd per nivå. Betales fra klubbkontoen.' })
    ]));

    // Stadion (punkt 13)
    var sc = Football.stadiumCost(c);
    var stadiumBtn = c.building ? h('span', { class: 'muted small', text: 'Ferdig ' + Engine.dateText(c.building.done, true) }) :
      sc ? fbButton('stadium', '', fmt(sc), c.account < sc) : h('span', { class: 'muted small', text: 'Ferdig utbygd' });
    wrap.appendChild(h('div', { class: 'channel' + (c.building ? ' running' : '') }, [
      K.titled('Stadion – trinn ' + c.stadium + ' av ' + k.stadium.levels, '🏟️'), stadiumBtn,
      h('span', { class: 'meta', text: Engine.num(Football.capacity(c)) + ' plasser' + (sc && !c.building ? ' → ' + Engine.num(Football.capacityAt(c.stadium + 1)) + ' etter neste trinn (' +
        Football.stadiumDays(c) + ' dager)' : '') + '. Fulle tribuner gir mer billettinntekt. Vedlikehold ' + fmt(Math.round(Football.capacity(c) * k.stadium.upkeep)) + '/mnd.' })
    ]));
    box.appendChild(wrap);

    // Overganger (punkt 14)
    var tr = h('div', { class: 'channels' });
    box.appendChild(h('h3', { text: 'Overganger ' + (open ? '– vinduet er åpent' : '– vinduet åpner i januar og juli') }));
    c.market.forEach(function (x) {
      tr.appendChild(h('div', { class: 'channel' }, [
        h('strong', { text: x.name }), fbButton('buyStar', x.id, fmt(x.price), !open || c.account < x.price || c.stars.length >= k.transfers.maxStars),
        h('span', { class: 'meta', text: '+' + x.boost + ' lagstyrke · lønn ' + fmt(x.wage) + '/mnd' })
      ]));
    });
    c.stars.forEach(function (x) {
      var v = Math.round(Football.starValue(c, x) * k.transfers.sellShare / 1000) * 1000;
      tr.appendChild(h('div', { class: 'channel running' }, [
        K.titled(x.name + (x.youth ? ' (fra akademiet)' : ''), '⭐'), fbButton('sellStar', x.id, 'Selg · ' + fmt(v), !open, 'secondary'),
        h('span', { class: 'meta', text: '+' + x.boost + ' lagstyrke · lønn ' + fmt(x.wage) + '/mnd' })
      ]));
    });
    if (!c.market.length && !c.stars.length) tr.appendChild(h('p', { class: 'muted small', text: 'Ingen stjerner i troppen. Kjøp i overgangsvinduet, eller bygg ut akademiet.' }));
    box.appendChild(tr);

    // Draktreklame (punkt 18) og styreleder (punkt 20)
    var shirt = h('select', { 'data-fshirt': '1', 'aria-label': 'Draktreklame' });
    [['', 'Ingen'], ['home', state.business.name + ' (hjemme)']].concat(state.subsidiaries.map(function (sub) { return [String(sub.id), sub.name]; }))
      .forEach(function (o) { var op = h('option', { value: o[0], text: o[1] }); if ((c.shirt || '') === o[0]) op.selected = true; shirt.appendChild(op); });
    var fee = k.divisions[c.div].shirtFee;
    var cands = Football.chairCandidates(state);
    var chairSel = h('select', { 'data-fchair': '1', 'aria-label': 'Styreleder' });
    [['', 'Ingen']].concat(cands.map(function (ch) { return [String(ch.id), ch.name + ' (' + Personal.traitOf(ch).label.toLowerCase() + ')']; }))
      .forEach(function (o) { var op = h('option', { value: o[0], text: o[1] }); if (String(c.chair || '') === o[0]) op.selected = true; chairSel.appendChild(op); });
    if (!cands.length) chairSel.disabled = true;
    var more = h('div', { class: 'channels' }, [
      h('div', { class: 'channel' + (c.shirt ? ' running' : '') }, [K.titled('Reklame på drakta', '👕'), shirt,
        h('span', { class: 'meta', text: 'Selskapet betaler klubben ' + fmt(fee) + '/mnd og får ca. +' + Math.round(Football.exposure(state) * 100) +
          ' % kunder (datterselskaper halvparten). Mer i høyere divisjoner og med flere supportere.' })]),
      h('div', { class: 'channel' + (c.chair ? ' running' : '') }, [K.titled('Styreleder', '🤝'), chairSel,
        h('span', { class: 'meta', text: cands.length ? 'Et voksent barn som er sosialt eller ambisiøst kan lede styret: +' + k.chairBonus + ' lagstyrke og flere supportere.' :
          'Krever et voksent barn som er sosialt eller ambisiøst. Klubben går i arv uansett.' })]),
      h('div', { class: 'channel' }, [K.titled('Selg klubben', '💼'),
        h('button', { class: 'small secondary', 'data-fb': 'sell', 'data-name': c.name, 'data-value': fmt(Football.value(state)), text: fmt(Football.value(state)) }),
        h('span', { class: 'meta', text: 'Verdien følger divisjon, stadion, supportere, trofeer og stjerner. Pengene på klubbkontoen (' + fmt(c.account) + ') får du i tillegg.' })])
    ]);
    box.appendChild(more);
  }
  function round1(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }

  return { init: init, render: render, BUDGETS: BUDGETS };
})();
