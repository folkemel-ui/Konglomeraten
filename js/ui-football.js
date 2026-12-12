// Fase 33: fotballklubben i Privat. Fase 35: egen underfane «Klubben» med nøkkeltall, resultattavle, kampprogram,
// og kortet «Laget og klubben» delt i fanene Laget, Anlegg, Sponsorer og Økonomi.
var UIFootball = (function () {
  var K = UIKit, h = K.h, fmt = K.fmt, short = K.short;
  var handlers = {}, lastState = null, keys = {}, tableOpen = null;   // tableOpen null: åpen når det står noe på spill (fase 34)
  var facPick = 'stadium', replay = null, replayTimer = null;
  function $(id) { return document.getElementById(id); }
  // Budsjett-glideren går i trinn som vokser, så både 20 000 og 3 mill. er lette å treffe.
  var BUDGETS = [10000, 20000, 30000, 40000, 60000, 80000, 100000, 150000, 200000, 300000, 400000, 600000, 800000,
    1000000, 1500000, 2000000, 3000000, 4000000, 5000000];
  function budgetIndex(v) {
    var best = 0;
    BUDGETS.forEach(function (b, i) { if (Math.abs(b - v) < Math.abs(BUDGETS[best] - v)) best = i; });
    return best;
  }
  // Tegner bare på nytt når nøkkelen endres.
  function changed(name, key) { if (keys[name] === key) return false; keys[name] = key; return true; }

  function init(hd) {
    handlers = hd;
    initReport();
    document.querySelectorAll('.football-panel').forEach(function (panel) {
      panel.addEventListener('click', function (e) {
        var rep = e.target.closest('[data-fb-report]');   // fase 73
        if (rep && lastState) { showReport(lastState, Number(rep.dataset.fbReport)); return; }
        var pick = e.target.closest('[data-fac-pick]');
        if (pick) { facPick = pick.dataset.facPick; keys.fac = null; if (lastState) renderFacilities(lastState, Football.club(lastState)); return; }
        var b = e.target.closest('[data-fb]');
        if (!b || b.disabled) return;
        var a = b.dataset.fb;
        if (a === 'buy') {
          UIKit.ask('Kjøpe ' + b.dataset.name + ' for ' + b.dataset.value + '?\nDe fleste klubber taper penger. Underskudd på klubbkontoen dekkes fra din private formue.',
            { title: 'Kjøp fotballklubb', ok: 'Kjøp' }, function () { handlers.football('buy', b.dataset.arg); });
          return;
        }
        if (a === 'swapStar') {   // fase 133
          UIKit.ask('Selge ' + b.dataset.out + ' for ' + b.dataset.sale + ' og kjøpe ' + b.dataset.name + ' for ' + b.dataset.price + '?',
            { title: 'Bytt spiller', ok: 'Bytt' }, function () { handlers.football('swapStar', b.dataset.arg); });
          return;
        }
        if (a === 'arena') {   // fase 131
          UIKit.ask('Bygge ' + b.dataset.name + ' med ' + b.dataset.seats + ' plasser for ' + b.dataset.value + '? Det tar ' + b.dataset.days +
            ' dager. Kampene spilles på det gamle stadionet til det nye står ferdig.', { title: 'Nytt stadion', ok: 'Bygg' }, function () { handlers.football('arena', b.dataset.arg); });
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
        // Fase 57: salg av stjerner spør først; kjøp av stjerner og trenerbytte kan angres.
        if (a === 'sellStar') {
          UIKit.ask('Selge ' + b.dataset.name + ' for ' + b.dataset.value + '? Lagstyrken går ned med ' + b.dataset.boost + ', og pengene går til klubbkontoen.',
            { title: 'Selg spilleren', ok: 'Selg', danger: true }, function () { handlers.football('sellStar', b.dataset.arg); });
          return;
        }
        if (a === 'buyStar' && handlers.footballBuyStar) { handlers.footballBuyStar(b.dataset.arg); return; }
        if (a === 'hire' && handlers.footballHire) { handlers.footballHire(b.dataset.arg); return; }
        handlers.football(a, b.dataset.arg);
      });
      panel.addEventListener('change', function (e) {
        var t = e.target;
        if (t.matches('[data-fbudget]')) (handlers.footballBudget || function (v) { handlers.football('budget', v); })(BUDGETS[Number(t.value)]);
        if (t.matches('[data-fshirt]')) handlers.football('shirt', t.value);
        if (t.matches('[data-fnaming]')) handlers.football('naming', t.value);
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
    $('football-kpis').hidden = !c;
    $('football-board').hidden = !c;
    $('football-team-card').hidden = !c;
    if (!c) { renderOffers(state); stopReplay(); delete $('football-card').dataset.kit; return; }
    $('football-card').dataset.kit = String(kitOf(c.name));   // fase 87: klubbfargene på kortet
    renderKpis(state, c);
    renderBoard(state, c);
    renderMain(state, c);
    if (K.sliding && K.sliding()) return;
    renderTeam(state, c);
    renderFacilities(state, c);
    renderSponsors(state, c);
    renderEconomy(state, c);
  }
  function sum(o) { return Object.keys(o).reduce(function (s, k) { return s + o[k]; }, 0); }
  function fbButton(action, arg, text, disabled, cls) {
    var b = h('button', { class: 'small ' + (cls || ''), 'data-fb': action, 'data-arg': String(arg), text: text });
    if (disabled) b.disabled = true;
    return b;
  }
  // Fase 57: salgsknappen bærer navn, pris og styrke til spørsmålet, og sier hvorfor den er grå.
  function sellButton(state, x, v) {
    var why = Football.sellStarProblem(state), b = fbButton('sellStar', x.id, 'Selg · ' + fmt(v), !!why, 'secondary');
    b.dataset.name = x.name; b.dataset.value = fmt(v); b.dataset.boost = String(x.boost);
    if (why) b.title = why;
    return b;
  }
  function round1(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }
  function divLabel(c) { return Config.football.divisions[c.div].label; }

  // ---------- V3: nøkkeltall ----------

  function renderKpis(state, c) {
    var pos = Football.position(state), parts = Football.parts(state), hist = c.hist || [], s = c.season;
    var loss = -parts.injuries;
    K.kpiCards($('football-kpis'), [
      { key: 'pos', label: 'Plassering', value: pos && s.round ? pos + '.' : '–', note: divLabel(c) + (s.round ? ' · ' + s.round + ' av ' + s.rounds + ' runder' : ''),
        cls: pos && s.round ? (pos <= Config.football.up ? 'good' : pos > Config.football.teams - Config.football.down ? 'bad' : '') : '',
        spark: hist.length > 1 ? hist.map(function (x) { return -(x.pos || 14); }) : null, title: 'Grafen: plassering ved hvert månedsskifte (høyere er bedre)' },
      { key: 'str', label: 'Lagstyrke', raw: Math.round(Football.strength(state)), format: function (v) { return String(Math.round(v)); },
        note: strNote(state, parts) + (loss ? ' · skader −' + round1(loss) : ''), noteCls: loss ? 'bad' : 'muted',
        title: 'Laget nærmer seg målet uke for uke. Målet er summen av budsjett, trener, akademi, trening og stjerner.',
        spark: hist.length > 1 ? hist.map(function (x) { return x.str; }) : null },
      { key: 'fans', label: 'Supportere', raw: Math.round(c.fans), format: function (v) { return Engine.num(Math.round(v)); },
        note: c.supporters && c.supporters.members >= 1 ? Engine.num(Math.round(c.supporters.members)) + ' medlemmer' : '',
        spark: hist.length > 1 ? hist.map(function (x) { return x.fans; }) : null },
      { key: 'acc', label: 'Klubbkonto', raw: Math.round(c.account), format: function (v) { return fmt(v); }, cls: c.account < 0 ? 'bad' : '',
        note: c.lastMonth ? 'forrige måned ' + (c.lastMonth.net >= 0 ? '+' : '−') + fmt(Math.abs(c.lastMonth.net)) : '',
        noteCls: c.lastMonth ? (c.lastMonth.net >= 0 ? 'good' : 'bad') : 'muted',
        spark: hist.length > 1 ? hist.map(function (x) { return x.account; }) : null }
    ]);
  }

  // Fase 57: «mål 27 ↗» (laget går mot målet), ikke «mot 27», som ligner motstanderens styrke.
  function strNote(state, parts) {
    var now = Math.round(Football.strength(state)), goal = Math.round(parts.total);
    return 'mål ' + goal + (goal > now ? ' ↗' : goal < now ? ' ↘' : '');
  }

  // ---------- V4: resultattavle (kampdag minutt for minutt, ellers neste kamp) ----------

  function kindIcon(kind) { return /^Cup/.test(kind) || kind === 'cup' ? '🏆' : /^Europa/.test(kind) || kind === 'europa' ? '🌍' : '⚽'; }
  function stopReplay() { if (replayTimer) { clearInterval(replayTimer); replayTimer = null; } }
  function renderBoard(state, c) {
    var m = c.lastMatch, today = m && m.day === state.day;
    var id = m ? m.day + '|' + m.kind : '';
    // En ny kamp i dag: spill den av over noen sekunder (bare med animasjoner på).
    if (today && (!replay || replay.id !== id)) {
      replay = { id: id, start: Date.now(), dur: window.UISettings && UISettings.animations() ? 6000 : 0 };
      stopReplay();
      if (replay.dur) replayTimer = setInterval(function () { if (lastState) drawBoard(lastState, Football.club(lastState)); }, 250);
    }
    drawBoard(state, c);
  }
  function drawBoard(state, c) {
    var box = $('football-board');
    if (!c) { stopReplay(); return; }
    var m = c.lastMatch, live = m && replay && replay.id === m.day + '|' + m.kind && m.day >= state.day - 0;
    var minute = 90, running = false;
    if (live && replay.dur) {
      minute = Math.min(90, Math.floor((Date.now() - replay.start) / replay.dur * 90));
      running = minute < 90;
      if (!running) stopReplay();
    }
    if (live) {
      var shown = m.goals.filter(function (g) { return g.min <= minute; });
      var gf = shown.filter(function (g) { return g.mine; }).length, ga = shown.length - gf;
      var key = ['live', m.day, minute, shown.length].join('|');
      if (!changed('board', key)) return;
      box.innerHTML = '';
      box.appendChild(board(c, {
        head: kindIcon(m.kind) + ' ' + m.kind + (m.derby ? ' · 🔥 Derby' : ''), derby: m.derby, home: m.home, opp: m.opp,
        score: m.home ? gf + ' – ' + ga : ga + ' – ' + gf,
        sub: running ? minute + '. minutt' : 'Slutt' + (m.pens ? ', avgjort på straffer' : '') + (m.crowd ? ' · ' + Engine.num(m.crowd) + ' tilskuere' : ''),
        res: running ? '' : m.res, progress: minute / 90, goals: shown, live: running
      }));
      return;
    }
    var next = Football.nextMatch(state), fx = Football.fixtures(state, 1)[0];
    var k2 = ['next', fx ? fx.day + fx.kind : '', next ? next.name : '', m ? m.day : '', c.season.done].join('|');
    if (!changed('board', k2)) return;
    box.innerHTML = '';
    if (fx) {
      var str = Math.round(Football.strength(state));
      // Fase 57: cup og Europa før trekningen: «?» som motstander og runden i overskriften.
      var what = fx.kind === 'serie' ? 'Neste kamp' : (fx.kind === 'cup' ? 'Cupen, ' : 'Europa, ') + fx.label.toLowerCase();
      box.appendChild(board(c, {
        head: kindIcon(fx.kind) + ' ' + what + ' · ' + weekday(fx.day) + ' ' + Engine.dateText(fx.day, true) + (fx.derby ? ' · 🔥 Derby' : ''), derby: fx.derby,
        home: fx.kind === 'serie' ? fx.home : null, opp: fx.kind === 'serie' ? fx.opp : '?',
        score: '–', sub: fx.kind === 'serie' ? 'Motstanderen har styrke ' + fx.strength + ', dere ' + str : 'Motstanderen trekkes på kampdagen',
        last: m ? lastLine(m) : ''
      }));
    } else {
      box.appendChild(board(c, { head: '⚽ Sesongen er over', home: null, opp: '', score: '', sub: 'Neste seriekamp i april', last: m ? lastLine(m) : '' }));
    }
  }
  function weekday(day) { return ['man.', 'tir.', 'ons.', 'tor.', 'fre.', 'lør.', 'søn.'][(day - 1) % 7]; }
  function lastLine(m) {
    return 'Sist: ' + (m.home ? 'hjemme mot ' : 'borte mot ') + m.opp + ' ' + m.gf + '–' + m.ga + ' (' + ({ V: 'seier', U: 'uavgjort', T: 'tap' }[m.res]) + ')';
  }
  // Fase 87: klubbfargene – fast for hvert klubbnavn (draktene --kit<n>-a/b/ink i style.css).
  var KITS = 8;
  function kitOf(name) {
    var n = 0, s = String(name || '');
    for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) % 104729;
    return n % KITS;
  }
  function board(c, o) {
    var homeName = o.home === null ? c.name : o.home ? c.name : o.opp, awayName = o.home === null ? o.opp : o.home ? o.opp : c.name;
    var el = h('div', { class: 'fb-board' + (o.derby ? ' derby' : '') + (o.live ? ' live' : '') + (o.res ? ' res-' + o.res.toLowerCase() : ''),
      'data-kit': String(kitOf(c.name)), role: 'group', 'aria-label': 'Resultattavle' }, [
      h('div', { class: 'fb-board-head', text: o.head }),
      h('div', { class: 'fb-board-score' }, [
        h('span', { class: 'fb-team home' + (homeName === c.name ? ' me' : ''), text: homeName }),
        h('span', { class: 'fb-score', 'aria-live': o.live ? 'off' : 'polite', text: o.score }),
        h('span', { class: 'fb-team away' + (awayName === c.name ? ' me' : ''), text: awayName })
      ]),
      h('div', { class: 'fb-board-sub', text: o.sub })
    ]);
    if (o.progress !== undefined) el.appendChild(K.bar(o.progress * 100, o.live ? 'warn' : 'good', 'Kampklokka'));
    if (o.goals && o.goals.length) {
      var ul = h('ul', { class: 'fb-goals' });
      o.goals.forEach(function (g) {
        var mySide = (o.home ? 'home' : 'away');
        ul.appendChild(h('li', { class: 'fb-goal ' + (g.mine ? mySide + ' mine' : (mySide === 'home' ? 'away' : 'home')),
          text: g.min + '′ ⚽ ' + (g.mine ? g.who : String(o.opp).replace(/ \(straffer\)$/, '')) }));
      });
      el.appendChild(ul);
    }
    if (o.last) el.appendChild(h('div', { class: 'fb-board-last muted small', text: o.last }));
    return el;
  }

  // ---------- Fotballklubb: kampprogram (V5) og tabell ----------

  function renderMain(state, c) {
    var s = c.season, pos = Football.position(state), plan = Football.monthlyPlan(state);
    var fx = Football.fixtures(state, 5);
    var key = ['own', c.name, c.div, Math.round(Football.strength(state)), s.year, s.round, s.cupRound, s.cupOut, s.done, s.europe ? s.europe.played + '/' + (s.europe.ko ? s.europe.ko.round + (s.europe.ko.out ? 'x' : '') + (s.europe.ko.won ? 'w' : '') : '') : '', Football.recordList(state).map(function (x) { return x.text; }).join(), fx.map(function (f) { return f.day; }).join(),
      Math.round(c.account / 1000), plan.net, c.trophies.length, c.form.join(''), Math.round(c.fans / 100), c.covered || 0, (c.reports || []).length].join('|');
    if (!changed('main', key)) return;
    $('football-summary').textContent = c.name + ' · ' + Config.football.divisions[s.div].label + ' · ' +
      (s.round ? pos + '. plass etter ' + s.round + ' av ' + s.rounds + ' runder' : 'sesongen starter i april') +
      (Football.arenaName(state) ? ' · ' + Football.arenaName(state) : '');
    var box = $('football-main');
    box.innerHTML = '';
    var row = h('div', { class: 'fb-main-row' });
    // Kampprogram
    var list = h('ul', { class: 'fb-fixtures', 'aria-label': 'De neste kampene' }), myStr = Math.round(Football.strength(state));
    fx.forEach(function (f) {
      var what = f.kind === 'serie' ? (f.home ? 'Hjemme mot ' : 'Borte mot ') + f.opp : f.kind === 'cup' ? 'Cupen, ' + f.label.toLowerCase() + (f.maybe ? ' (hvis dere går videre)' : '') : 'Europa, ' + f.label.toLowerCase();
      list.appendChild(h('li', { class: 'fb-fixture ' + f.kind + (f.derby ? ' derby' : '') + (f.maybe ? ' maybe' : '') }, [
        h('span', { class: 'fb-fx-icon', 'aria-hidden': 'true', text: kindIcon(f.kind) }),
        h('span', { class: 'fb-fx-date', text: weekday(f.day) + ' ' + Engine.dateText(f.day, true).replace(/ år \d+$/, '') }),
        h('span', { class: 'fb-fx-what', text: what }),
        f.derby ? h('span', { class: 'fb-fx-derby', title: 'Derby mot rivalen', text: '🔥' }) : null,
        f.kind === 'serie' ? h('span', { class: 'fb-fx-str ' + (f.strength > myStr + 2 ? 'bad' : f.strength < myStr - 2 ? 'good' : 'muted'),
          title: 'Motstanderens styrke (dere har ' + myStr + ')', text: 'styrke ' + f.strength }) : null
      ]));
    });
    if (!fx.length) list.appendChild(h('li', { class: 'muted small', text: s.done ? 'Sesongen er over. Ny sesong starter i april.' : 'Ingen kamper de neste ukene.' }));
    var left = h('div', { class: 'fb-col' }, [h('h3', { text: 'Kampprogram' }), list]);
    // Form og cup/Europa
    var facts = h('dl', { class: 'facts' });
    var rows = [
      ['Form (siste fem)', c.form.length ? '' : 'ingen kamper ennå'],
      ['Cupen', s.cupOut === 'late' ? 'ikke med i år' : s.cupRound >= Config.football.cup.rounds ? '🏆 Cupmester!' :
        (s.cupOut ? 'ute i ' + Config.football.cup.names[s.cupRound].toLowerCase() : 'videre til ' + Config.football.cup.names[s.cupRound].toLowerCase())],
      ['Rival', c.rival]
    ];
    if (s.europe) rows.push(['Europa', europeText(s.europe)]);
    if (s.boost) rows.push(['Motstanderne', '+' + s.boost + ' lagstyrke etter flere gull på rad']);   // fase 132
    var tsum = Football.trophySummary(c);   // fase 133: samlet med antall
    if (tsum.total) rows.push(['Trofeer', tsum.text]);
    K.setList(facts, rows);
    if (c.form.length) facts.querySelectorAll('dd')[0].appendChild(formDots(c.form.slice(-5)));
    left.appendChild(facts);
    if (tsum.total > 1) {   // fase 133: hele lista med år
      var byYear = {};
      c.trophies.forEach(function (t) { (byYear[t.year] = byYear[t.year] || []).push(t.name); });
      var tl = h('dl', { class: 'facts fb-trophy-list' });
      K.setList(tl, Object.keys(byYear).map(Number).sort(function (a, b) { return b - a; }).map(function (y) { return ['År ' + y, byYear[y].join(', ')]; }));
      left.appendChild(h('details', { class: 'more', id: 'fb-trophies' }, [h('summary', { text: 'Vis alle ' + tsum.total + ' trofeer' }), tl]));
    }
    // Fase 132: klubbrekordene
    var recs = Football.recordList(state);
    if (recs.length) {
      var rl = h('dl', { class: 'facts fb-records' });
      K.setList(rl, recs.map(function (x) { return [x.icon + ' ' + x.label, x.text]; }));
      left.appendChild(h('details', { class: 'more', id: 'fb-records' }, [h('summary', { text: 'Klubbrekorder (' + recs.length + ')' }), rl]));
    }
    // Fase 73: sesongrapportene
    if (c.reports && c.reports.length) {
      left.appendChild(h('button', { class: 'small secondary', id: 'fb-reports', 'data-fb-report': String(c.reports[0].year),
        text: '📋 Sesongrapport år ' + c.reports[0].year + (c.reports.length > 1 ? ' (og ' + (c.reports.length - 1) + ' til)' : '') }));
    }
    row.appendChild(left);
    row.appendChild(h('div', { class: 'fb-col' }, [leagueTable(c, pos)]));
    box.appendChild(row);
    // Pengesluk-advarsel (punkt 15)
    var hint = $('football-hint');
    if (plan.net < 0) {
      hint.className = 'hint bad';
      K.setHint(hint, 'Klubben taper ca. ' + fmt(-plan.net) + ' i måneden utenom kampene. Går kontoen tom, dekkes underskuddet fra din formue' +
        (c.covered ? ' (hittil ' + fmt(c.covered) + ')' : '') + '. Prestisjen er gevinsten: divisjon og trofeer løfter omdømmet ditt.');
    } else {
      hint.className = 'hint';
      K.setHint(hint, 'Klubben går i pluss med de faste tallene. Billetter og premier kommer i tillegg, og prestisjen løfter omdømmet ditt.');
    }
  }

  // Fase 132: gruppespill og sluttspill i Europa på én linje.
  function europeText(e) {
    var k = Config.football.europe, kk = k.knockout, ko = e.ko;
    if (ko && ko.won) return '🏆 Vant Europa!';
    if (ko && ko.out) return 'ute i ' + kk.names[ko.round].toLowerCase() + ' (gruppa: ' + e.pts + ' poeng)';
    if (ko) return 'videre til ' + kk.names[ko.round].toLowerCase() + ' (gruppa: ' + e.pts + ' poeng)';
    if (e.played >= k.matches) return e.pts + ' poeng i gruppa, ' + kk.advance + ' trengs for sluttspillet';
    return e.played + ' av ' + k.matches + ' gruppekamper · ' + e.pts + ' poeng (' + kk.advance + ' gir sluttspill)';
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
      body.appendChild(h('tr', { class: (r.me ? 'me ' : '') + (r.rival ? 'rival ' : '') + zone }, [
        h('td', { text: String(i + 1) }), h('td', { text: r.name + (r.rival ? ' 🔥' : '') }), h('td', { text: String(r.p) }), h('td', { text: String(r.w) }),
        h('td', { text: String(r.d) }), h('td', { text: String(r.l) }), h('td', { text: r.gf + '–' + r.ga }), h('td', { text: String(r.pts) })
      ]));
    });
    t.appendChild(body);
    var det = h('details', { class: 'more league' }, [h('summary', { text: 'Tabellen i ' + k.divisions[c.season.div].label + (c.season.done ? ' (ferdig)' : '') }), t]);
    // Åpen av seg selv når klubben ligger an til opprykk eller nedrykk (eller nær), til du velger selv.
    var hot = pos && c.season.round > 0 && (pos <= k.up + 1 || pos >= k.teams - k.down);
    det.open = tableOpen === null ? !!hot : tableOpen;
    det.addEventListener('toggle', function () { if (det.isConnected) tableOpen = det.open; });
    return det;
  }

  function renderOffers(state) {
    var list = Football.offers(state);
    var key = ['offers', Math.round(state.personalWealth / 10000), list.map(function (o) { return o.price; }).join()].join('|');
    if (!changed('main', key)) return;
    keys.board = null;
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
    K.setHint(hint, 'En klubb kjøpes med din private formue og har sin egen konto. De fleste klubber taper penger. Gevinsten er prestisjen: ' +
      'opprykk og trofeer løfter omdømmet til deg og selskapet. Klubben går i arv.');
  }

  // ---------- Laget: budsjett, trener, troppen (V7) og overganger ----------

  function renderTeam(state, c) {
    var k = Config.football, parts = Football.parts(state), open = Football.windowOpen(state);
    var key = [c.budget, c.coach ? c.coach.id : '', c.coaches.map(function (x) { return x.id; }).join(), c.market.map(function (x) { return x.id; }).join(),
      c.stars.map(function (x) { return x.id + ':' + x.boost + ':' + x.age + ':' + (x.out || 0) + ':' + (x.goals || 0); }).join(), c.injured.map(function (x) { return x.days; }).join(),
      open, Math.round(c.account / 10000), Math.round(parts.total)].join('|');
    if (!changed('team', key)) return;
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
      strengthParts(state, c, parts)
    ]));

    // Trener (punkt 6)
    if (c.coach) {
      var st = Football.styleOf(c);
      wrap.appendChild(h('div', { class: 'channel running' }, [
        K.titled('Trener: ' + c.coach.name, '📋'),
        K.moreMenu('fb-coach', [h('button', { class: 'small secondary danger', 'data-fb': 'fire', 'data-name': c.coach.name, 'data-value': fmt(Football.severance(c)), text: 'Spark (' + fmt(Football.severance(c)) + ')' })]),
        h('span', { class: 'meta', text: K.stars(c.coach.skill) + ' · ' + st.label + ': ' + st.text.charAt(0).toLowerCase() + st.text.slice(1) + ' · ' + fmt(c.coach.salary) + '/mnd' })
      ]));
    }
    c.coaches.forEach(function (x) {
      var st2 = Config.football.coach.styles.find(function (y) { return y.id === x.style; });
      wrap.appendChild(h('div', { class: 'channel' }, [
        h('strong', { text: (c.coach ? 'Bytt til ' : 'Ansett ') + x.name }),
        fbButton('hire', x.id, fmt(x.salary) + '/mnd', false),
        h('span', { class: 'meta', text: K.stars(x.skill) + ' · ' + st2.label + ': ' + st2.text.charAt(0).toLowerCase() + st2.text.slice(1) + (c.coach ? ' · sluttpakke til ' + c.coach.name + ': ' + fmt(Football.severance(c)) : '') })
      ]));
    });
    box.appendChild(wrap);

    // Troppen (V7): stjernene med alder, styrke, mål, status og hvor lenge til de legger opp.
    box.appendChild(h('h3', { text: 'Troppen' }));
    if (c.stars.length) {
      var t = h('table', { class: 'subs fb-squad' });
      t.appendChild(h('thead', {}, [h('tr', {}, ['Spiller', 'Alder', 'Styrke', 'Mål i år', 'Status', 'Legger opp', 'Lønn', ''].map(function (x) { return h('th', { text: x }); }))]));
      var body = h('tbody');
      c.stars.forEach(function (x) {
        var left = Football.seasonsLeft(x), v = Math.round(Football.starValue(c, x) * k.transfers.sellShare / 1000) * 1000;
        var status = x.out ? (x.outKind === 'karantene' ? '🟥 karantene' : '🩹 skadet, ' + x.out + ' d') : 'klar';
        var trend = x.age <= Config.football.ages.young ? ' ↗' : x.age >= Config.football.ages.decline ? ' ↘' : '';
        body.appendChild(h('tr', { class: x.out ? 'out' : '' }, [
          h('td', {}, [h('strong', { text: x.name }), x.youth ? h('span', { class: 'muted small', text: ' fra akademiet' }) : null]),
          h('td', { text: String(x.age || '–') }),
          h('td', { title: trend === ' ↗' ? 'Ung: kan bli bedre' : trend ? 'Eldre: blir svakere' : '', text: '+' + x.boost + trend }),
          h('td', { text: String(x.goals || 0) }),
          h('td', { class: x.out ? 'bad' : 'good', text: status }),
          h('td', { text: left <= 0 ? 'etter sesongen' : 'om ' + left + (left === 1 ? ' sesong' : ' sesonger') }),
          h('td', { text: fmt(x.wage) + '/mnd' }),
          h('td', {}, [sellButton(state, x, v)])
        ]));
      });
      t.appendChild(body);
      K.labelCells(t);
      box.appendChild(t);
      if (!open) box.appendChild(h('p', { class: 'muted small fb-why', text: 'Salg: ' + Football.sellStarProblem(state).replace(/^Overgangsvinduet/, 'overgangsvinduet') + '.' }));
    } else {
      box.appendChild(h('p', { class: 'muted small', text: 'Ingen stjerner i troppen. Kjøp i overgangsvinduet, eller bygg ut akademiet.' }));
    }
    if (c.injured.length) {
      box.appendChild(h('p', { class: 'small fb-injured', text: 'Ellers borte: ' + c.injured.map(function (p) {
        return p.name + ' (' + (p.kind === 'karantene' ? 'karantene' : 'skadet') + ', ' + p.days + ' d)';
      }).join(', ') + ' (−' + round1(Config.football.injuries.squad) + ' lagstyrke hver).' }));
    }

    // Overganger (punkt 14)
    box.appendChild(h('h3', { text: 'Overganger ' + (open ? '– vinduet er åpent' : '– vinduet åpner i januar og juli') }));
    var tr = h('div', { class: 'channels' });
    // Fase 133: full tropp står én gang øverst, og hvert tilbud kan byttes mot den svakeste stjernen.
    var full = c.stars.length >= k.transfers.maxStars;
    if (full && c.market.length) box.appendChild(h('p', { class: 'small fb-why', id: 'fb-full', text: 'Full tropp: høyst ' + k.transfers.maxStars + ' stjerner. Selg en først, eller bytt ut den svakeste.' }));
    c.market.forEach(function (x) {
      var sw = full ? Football.swapPlan(state, x.id) : null, why, b, swapLine = null;
      if (sw) {
        why = sw.problem;
        b = fbButton('swapStar', x.id, 'Bytt · ' + (sw.net >= 0 ? fmt(sw.net) : 'får ' + fmt(-sw.net)), !!why);
        b.id = 'fb-swap-' + x.id;
        b.dataset.name = x.name; b.dataset.out = sw.out.name; b.dataset.value = fmt(sw.net); b.dataset.sale = fmt(sw.sale); b.dataset.price = fmt(x.price);
        swapLine = h('span', { class: 'meta fb-swap' + (sw.gain > 0 ? '' : ' bad'), text: 'Bytt ut ' + sw.out.name + ' (+' + sw.out.boost + ') med ' + x.name + ' (+' + x.boost + ')' +
          (sw.gain > 0 ? ': +' + sw.gain + ' lagstyrke.' : sw.gain === 0 ? ': like sterk.' : ': ' + sw.gain + ' lagstyrke, svakere enn den du har.') });
      } else {
        why = Football.buyStarProblem(state, x.id);
        b = fbButton('buyStar', x.id, fmt(x.price), !!why);
      }
      if (why) b.title = why;
      tr.appendChild(h('div', { class: 'channel', id: 'fb-offer-' + x.id }, [
        h('strong', { text: x.name + (x.age ? ', ' + x.age + ' år' : '') }), b,
        h('span', { class: 'meta', text: '+' + x.boost + ' lagstyrke · ' + fmt(x.price) + ' · lønn ' + fmt(x.wage) + '/mnd' + (x.retire ? ' · legger opp om ca. ' + Football.seasonsLeft(x) + ' sesonger' : '') }),
        swapLine,
        why && !/^Full tropp/.test(why) ? h('span', { class: 'meta fb-why bad', text: why + '.' }) : null
      ].filter(Boolean)));
    });
    if (!c.market.length) tr.appendChild(h('p', { class: 'muted small', text: Football.marketNote(state) }));
    box.appendChild(tr);
  }

  // Fase 57: lagstyrken som en liten oversikt (delene, målet og hvor laget står nå), og én linje om at det tar tid.
  function strengthParts(state, c, parts) {
    var k = Config.football, now = Math.round(Football.strength(state));
    var rows = [['Budsjett', Math.round(parts.budget)], ['Trener', parts.coach], ['Akademi', parts.academy], ['Trening', parts.training],
      ['Stjerner', parts.stars], ['Styreleder', parts.chair], ['Skader', parts.injuries]].filter(function (x, i) { return i === 0 || x[1]; });
    var list = h('ul', { class: 'fb-str-parts', 'aria-label': 'Lagstyrken' });
    rows.forEach(function (x, i) {
      var v = x[1], txt = i === 0 ? String(v) : (v > 0 ? '+' : '−') + round1(Math.abs(v));
      list.appendChild(h('li', { class: v < 0 ? 'bad' : '' }, [h('span', { class: 'muted', text: x[0] }), h('strong', { text: txt })]));
    });
    list.appendChild(h('li', { class: 'sum' }, [h('span', { class: 'muted', text: 'Mål' }), h('strong', { text: String(Math.round(parts.total)) })]));
    return h('div', { class: 'fb-str-box' }, [list,
      h('span', { class: 'meta', text: 'Laget er ' + now + ' nå og nærmer seg målet uke for uke. Motstanderne i ' + k.divisions[c.div].label + ' har styrke ' + k.divisions[c.div].opp.join('–') + '.' })]);
  }

  // ---------- Anlegg: stadion (V10), tribunen (V11) og rutene (V9) ----------

  var FAC = ['stadium', 'training', 'medical', 'academy'];
  function facInfo(state, c, id) {
    var k = Config.football;
    if (id === 'stadium' && (c.arena || c.arenaBuild)) {   // fase 131: nytt stadion
      var ab = c.arenaBuild, ar = c.arena;
      return { icon: '🏟️', label: ar ? ar.name : 'Stadion', tile: 'Stadion', level: k.stadium.levels, max: k.stadium.levels, cost: null, days: 0, action: 'arena', arg: '',
        building: ab ? { start: ab.start, done: ab.done } : null, arena: true,
        text: ar ? Engine.num(ar.seats) + ' plasser på det nye stadionet. Billettene koster ' + fmt(Football.ticketPrice(c)) + ', og konserter og arrangementer gir ca. ' +
          fmt(Football.eventIncome(c)) + '/mnd utenom sesongen. Vedlikehold ' + fmt(Math.round(ar.seats * k.arena.upkeep)) + '/mnd.' :
          'Det gamle stadionet med ' + Engine.num(Football.capacity(c)) + ' plasser brukes til ' + ab.name + ' står ferdig.' };
    }
    if (id === 'stadium') {
      var sc = Football.stadiumCost(c), b = c.building;
      return { icon: '🏟️', label: 'Stadion', level: c.stadium, max: k.stadium.levels, cost: sc, building: b, days: Football.stadiumDays(c), action: 'stadium', arg: '',
        text: Engine.num(Football.capacity(c)) + ' plasser' + (sc && !b ? ' → ' + Engine.num(Football.capacityAt(c.stadium + 1)) + ' etter neste trinn' : '') +
          '. ' + gainText(state) + ' Utenom sesongen (desember–mars) gir konserter og arrangementer ca. ' + fmt(Football.eventIncome(c)) + '/mnd' +
          (sc && !b ? ' (' + fmt(Football.eventIncomeAt(c.stadium + 1)) + ' etter neste trinn)' : '') + '. Vedlikehold ' + fmt(Math.round(Football.capacity(c) * k.stadium.upkeep)) + '/mnd.' };
    }
    if (id === 'academy') {
      var ac = Football.academyCost(c);
      return { icon: '🌱', label: 'Akademi', level: c.academy, max: k.academy.cost.length, cost: ac, building: null, days: 0, action: 'academy', arg: '',
        text: '+' + String(k.academy.perLevel).replace('.', ',') + ' lagstyrke per nivå og ' + Math.round(k.academy.talentChance * 100) +
          ' % sjanse per nivå for et talent ved sesongslutt. Koster ' + fmt(k.academy.monthly) + '/mnd per nivå. Bygges med en gang.' };
    }
    var f = k.facilities[id], fb = c.facBuild && c.facBuild.id === id ? c.facBuild : null;
    return { icon: f.icon, label: f.label, level: c.fac[id], max: f.cost.length, cost: Football.facilityCost(c, id), building: fb, days: Football.facilityDays(c, id),
      action: 'facility', arg: id, blocked: c.facBuild && !fb ? 'Ett anlegg om gangen. ' + k.facilities[c.facBuild.id].label + ' bygges nå' : '',
      text: f.text + ' Koster ' + fmt(f.monthly) + '/mnd per nivå.' +
        (id === 'training' ? ' Nå: +' + round1(c.fac.training * f.strength) + ' lagstyrke.' : ' Nå: ' + Math.round(c.fac.medical * f.chance * 100) + ' % færre skader.') };
  }
  // Fase 57: hva neste stadiontrinn gir i billetter.
  function gainText(state) {
    var g = Football.stadiumGain(state);
    if (!g) return 'Fulle tribuner gir mer billettinntekt.';
    var pay = g.months ? ' Med konsertene (+' + fmt(g.events) + ' i året) betaler trinnet seg på ca. ' + g.months + ' måneder.' : '';   // fase 73
    if (!g.full) return 'Tribunen er ikke full på en vanlig hjemmekamp, så flere plasser gir ikke flere billetter nå.' + pay;
    return 'Tribunen er full. Neste trinn gir rundt ' + fmt(g.perMatch) + ' mer per hjemmekamp.' + pay;
  }
  function progress(state, b, days) {
    if (!b) return 0;
    var start = b.start || (b.done - days);
    return Math.max(0, Math.min(1, (state.day - start) / Math.max(1, b.done - start)));
  }
  function renderFacilities(state, c) {
    var crowd = Football.attendance(state), cap = Football.capacity(c);
    var key = [c.stadium, c.building ? c.building.done : '', c.fac.training, c.fac.medical, c.facBuild ? c.facBuild.id + c.facBuild.done : '', c.academy, facPick,
      Math.round(c.account / 10000), Math.round(crowd / 50), c.seasonTickets, Football.arenaName(state) || '',
      c.arena ? c.arena.seats : '', c.arenaBuild ? c.arenaBuild.done : '', Math.round(c.fans / 1000),
      c.building || c.facBuild || c.arenaBuild ? Math.floor(state.day / 3) : ''].join('|');
    if (!changed('fac', key)) return;
    var box = $('football-fac');
    box.innerHTML = '';
    box.appendChild(stadiumScene(state, c, crowd, cap));
    box.appendChild(standBar(c, crowd, cap));
    var tiles = h('div', { class: 'mega-tiles fb-fac-tiles', role: 'group', 'aria-label': 'Anlegg' });
    FAC.forEach(function (id) {
      var x = facInfo(state, c, id), b = x.building, p = progress(state, b, x.days);
      var can = x.cost && c.account >= x.cost && !b && !x.blocked;
      tiles.appendChild(h('button', { type: 'button', class: 'mega-tile' + (x.level >= x.max ? ' done' : b ? ' building' : can ? ' can' : '') + (id === facPick ? ' selected' : ''),
        'data-fac-pick': id, 'aria-pressed': String(id === facPick) }, [
        h('span', { class: 'mega-icon', 'aria-hidden': 'true', text: x.icon }),
        h('span', { class: 'mega-name', text: x.tile || x.label }),
        h('span', { class: 'mega-status', text: b ? 'Bygges ' + Math.round(p * 100) + ' %' : x.arena ? 'Nytt stadion' : 'Nivå ' + x.level + ' av ' + x.max }),
        b ? K.bar(p * 100, 'warn') : K.bar(x.level / x.max * 100, x.level >= x.max ? 'good' : '')
      ]));
    });
    box.appendChild(tiles);
    var x = facInfo(state, c, facPick), btn;
    if (x.building) btn = K.pill('Ferdig ' + Engine.dateText(x.building.done, true), 'warn');
    else if (!x.cost) btn = K.pill('Fullt utbygd', 'good');
    else {
      btn = fbButton(x.action, x.arg, 'Bygg ut · ' + fmt(x.cost), c.account < x.cost || !!x.blocked);
      if (x.blocked) btn.title = x.blocked; else if (c.account < x.cost) btn.title = 'For lite på klubbkontoen';
    }
    if (x.arena && x.building) btn = K.pill('Ferdig ' + Engine.dateText(x.building.done, true), 'warn');
    else if (x.arena) btn = K.pill(Engine.num(c.arena.seats) + ' plasser', 'good');
    box.appendChild(h('div', { class: 'channel fb-fac-detail' + (x.building ? ' running' : '') }, [
      K.titled(x.arena ? x.label : x.label + ', nivå ' + x.level + ' av ' + x.max, x.icon), btn,
      h('span', { class: 'meta', text: x.text + (x.cost && !x.building && x.days ? ' Neste trinn tar ' + x.days + ' dager.' : '') + (x.blocked ? ' ' + x.blocked + '.' : '') })
    ]));
    if (facPick === 'stadium') box.appendChild(arenaBox(state, c));
  }
  // Fase 131: nytt stadion som sluttprosjekt (tre størrelser), når det gamle er fullt utbygd.
  function arenaBox(state, c) {
    var k = Config.football, A = k.arena, lv = k.stadium.levels;
    var wrap = h('div', { class: 'fb-arena', id: 'fb-arena' });
    if (c.arena) return wrap;
    var pr = Football.arenaProgress(state);
    if (pr) {
      wrap.appendChild(h('div', { class: 'channel running', id: 'fb-arena-build' }, [
        K.titled(pr.name + ': ' + Engine.num(pr.seats) + ' plasser', '🏗️'), K.pill(pr.pct + ' %', 'warn'),
        h('span', { class: 'meta', text: 'Ferdig ' + Engine.dateText(pr.done, true) + ' (om ' + pr.daysLeft + ' dager). Kampene spilles på det gamle stadionet så lenge.' }),
        K.bar(pr.pct, 'warn')
      ]));
      return wrap;
    }
    var seatsText = Engine.num(A.sizes[0].seats) + '–' + Engine.num(A.sizes[A.sizes.length - 1].seats);
    if (c.stadium < lv) {
      wrap.appendChild(h('p', { class: 'muted small', id: 'fb-arena-later', text: 'Nytt stadion: når det gamle er fullt utbygd (trinn ' + lv + '), kan klubben bygge et nytt med ' + seatsText + ' plasser.' }));
      return wrap;
    }
    var name = Football.arenaDefaultName(c);
    wrap.appendChild(h('h3', { class: 'fb-arena-head', text: 'Nytt stadion' }));
    wrap.appendChild(h('p', { class: 'muted small', text: 'Det gamle stadionet er fullt utbygd. ' + name + ' får dyrere billetter, større konserter og en navnerett som er ' +
      A.naming + ' ganger så mye verdt.' }));
    var list = h('div', { class: 'channels fb-arena-sizes' });
    A.sizes.forEach(function (z) {
      var p = Football.arenaPlan(state, z.seats);
      var b = fbButton('arena', z.seats, 'Bygg · ' + fmt(z.cost), !!p.problem);
      b.id = 'fb-arena-' + z.seats;
      b.dataset.name = name; b.dataset.value = fmt(z.cost); b.dataset.days = String(z.days); b.dataset.seats = Engine.num(z.seats);
      if (p.problem) b.title = p.problem;
      var months = Math.round(z.days / 30);
      var meta = 'Ferdig etter ' + months + ' måneder. Rundt ' + Engine.num(p.crowd) + ' på en vanlig hjemmekamp' +
        (p.want < z.seats ? ' (ikke fullt med dagens supportere)' : '') + '. ' +
        (p.perYear > 0 ? 'Gir ca. ' + fmt(p.perYear) + ' mer i året med billetter, konserter og navnerett, etter vedlikehold, og betaler seg på ' + String(p.years).replace('.', ',') + ' år.' :
          'Gir ikke mer i året med dagens supportere.');
      list.appendChild(h('div', { class: 'channel' + (p.problem ? ' blocked' : ''), id: 'fb-arena-size-' + z.seats }, [
        K.titled(Engine.num(z.seats) + ' plasser', '🏟️'), b, h('span', { class: 'meta', text: meta }),
        p.problem ? h('span', { class: 'meta fb-arena-why', text: p.problem + '.' }) : null
      ].filter(Boolean)));
    });
    wrap.appendChild(list);
    return wrap;
  }
  // V11: hvem som sitter på tribunen på en vanlig hjemmekamp.
  function standBar(c, crowd, cap) {
    var st = Math.min(c.seasonTickets || 0, crowd), loose = Math.max(0, crowd - st), empty = Math.max(0, cap - crowd);
    var pct = function (n) { return cap ? n / cap * 100 : 0; };
    var bar = h('div', { class: 'fb-stand-bar', role: 'img', 'aria-label': 'Tribunen: ' + Engine.num(st) + ' sesongkort, ' + Engine.num(loose) + ' løssalg, ' + Engine.num(empty) + ' tomme plasser' }, [
      h('span', { class: 'seg st', title: 'Sesongkort: ' + Engine.num(st) }), h('span', { class: 'seg loose', title: 'Løssalg: ' + Engine.num(loose) }),
      h('span', { class: 'seg empty', title: 'Tomme plasser: ' + Engine.num(empty) })
    ]);
    bar.children[0].style.width = pct(st) + '%';
    bar.children[1].style.width = pct(loose) + '%';
    bar.children[2].style.width = pct(empty) + '%';
    return h('div', { class: 'fb-stand' }, [bar, h('div', { class: 'fb-stand-legend small' }, [
      h('span', { class: 'key st', text: 'Sesongkort ' + Engine.num(st) }), h('span', { class: 'key loose', text: 'Løssalg ' + Engine.num(loose) }),
      h('span', { class: 'key empty', text: 'Tomme ' + Engine.num(empty) }),
      h('span', { class: 'muted', text: '· ' + Engine.num(crowd) + ' av ' + Engine.num(cap) + ' på en vanlig hjemmekamp' })
    ])]);
  }
  // V10: stadion sett ovenfra. Tribunene blir tykkere for hvert trinn, fylles etter tilskuerne og har navnet på langsiden.
  function stadiumScene(state, c, crowd, cap) {
    var NS = 'http://www.w3.org/2000/svg', W = 360, H = 200;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('class', 'fb-stadium');
    svg.setAttribute('role', 'img');
    var name = Football.arenaName(state) || c.name + ' stadion';
    svg.setAttribute('aria-label', name + ': ' + Engine.num(cap) + ' plasser, ' + (c.arena ? 'nytt stadion' : 'trinn ' + c.stadium + ' av ' + Config.football.stadium.levels));
    function el(tag, a, text) {
      var n = document.createElementNS(NS, tag);
      Object.keys(a).forEach(function (k) { n.setAttribute(k, a[k]); });
      if (text) n.textContent = text;
      svg.appendChild(n);
      return n;
    }
    var lvl = c.arena ? Config.football.stadium.levels + 4 : c.stadium, max = Config.football.stadium.levels, t = 8 + lvl * 1.1;   // tribunetykkelse (fase 131: tykkere på nytt stadion)
    var pw = 170, ph = 92, px = (W - pw) / 2, py = (H - ph) / 2 + 8;
    el('rect', { x: 0, y: 0, width: W, height: H, rx: 10, class: 'st-ground' });
    // Tribuner: lang side oppe og nede, kortsider til venstre og høyre (kortsidene kommer fra trinn 3).
    var stands = [
      { x: px - 4, y: py - t - 4, w: pw + 8, h: t, main: true },
      { x: px - 4, y: py + ph + 4, w: pw + 8, h: t }
    ];
    if (lvl >= 3) { stands.push({ x: px - t - 4, y: py - 4, w: t, h: ph + 8 }); stands.push({ x: px + pw + 4, y: py - 4, w: t, h: ph + 8 }); }
    var fill = cap ? Math.min(1, crowd / cap) : 0, seats = [];
    stands.forEach(function (s) {
      el('rect', { x: s.x, y: s.y, width: s.w, height: s.h, rx: 2, class: 'st-stand' + (lvl >= 12 ? ' roof' : '') });
      for (var yy = s.y + 2.5; yy < s.y + s.h - 1; yy += 4) for (var xx = s.x + 2.5; xx < s.x + s.w - 1; xx += 4) seats.push([xx, yy]);
    });
    // Fyll setene jevnt (fast rekkefølge, så bildet ikke flimrer).
    var n = Math.round(seats.length * fill);
    seats.forEach(function (p, i) {
      var on = ((i * 37) % seats.length) < n;
      el('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: 1.3, class: on ? 'st-fan' : 'st-seat' });
    });
    // Banen
    el('rect', { x: px, y: py, width: pw, height: ph, class: 'st-pitch' });
    el('rect', { x: px + 4, y: py + 4, width: pw - 8, height: ph - 8, class: 'st-line' });
    el('line', { x1: W / 2, y1: py + 4, x2: W / 2, y2: py + ph - 4, class: 'st-line' });
    el('circle', { cx: W / 2, cy: py + ph / 2, r: 12, class: 'st-line' });
    el('rect', { x: px + 4, y: py + ph / 2 - 18, width: 22, height: 36, class: 'st-line' });
    el('rect', { x: px + pw - 26, y: py + ph / 2 - 18, width: 22, height: 36, class: 'st-line' });
    // Lysmaster fra trinn 5
    if (lvl >= 5) [[px - t - 10, py - t - 10], [px + pw + t + 10, py - t - 10], [px - t - 10, py + ph + t + 10], [px + pw + t + 10, py + ph + t + 10]].forEach(function (q) {
      el('circle', { cx: q[0], cy: q[1], r: 3.5, class: 'st-light' });
    });
    // Navnet over hovedtribunen
    el('text', { x: W / 2, y: Math.max(12, py - t - 9), 'text-anchor': 'middle', class: 'st-name' }, name);
    el('text', { x: W - 10, y: H - 8, 'text-anchor': 'end', class: 'st-info' }, Engine.num(cap) + ' plasser · ' + (c.arena ? 'nytt stadion' : 'trinn ' + lvl + '/' + max));
    if (c.arenaBuild) el('text', { x: 10, y: H - 8, class: 'st-info warn' }, '🏗️ Nytt stadion: ' + Football.arenaProgress(state).pct + ' %');
    if (c.building) el('text', { x: 10, y: H - 8, class: 'st-info warn' }, '🏗️ Bygges ut: ' + Math.round(progress(state, c.building, Football.stadiumDays(c)) * 100) + ' %');
    return svg;
  }

  // ---------- Sponsorer: drakt, navnerett, supporterklubb og styreleder ----------

  function renderSponsors(state, c) {
    var k = Config.football, cands = Football.chairCandidates(state), sp = c.supporters;
    var key = [c.shirt, c.naming, c.chair, sp.on, Math.round(sp.members / 10), JSON.stringify(c.school), Math.round(Football.schoolRamp(state) * 20), state.subsidiaries.length, cands.length, c.div, Math.round(c.fans / 500), Math.round(c.account / 10000), Math.floor(state.day / 30)].join('|');   // fase 133: beløpene følger måneden
    if (!changed('spons', key)) return;
    var box = $('football-spons');
    box.innerHTML = '';
    // Fase 133: selskapene sortert etter hva reklamen gir dem, med beløpet i lista.
    function companySelect(attr, label, current, opts) {
      var sel = h('select', { 'aria-label': label });
      sel.setAttribute(attr, '1');
      [['', 'Ingen']].concat(opts.map(function (o) { return [o.id, o.name + (o.home ? ' (hjemme)' : '') + (o.gain > 0 ? ' · +' + fmt(o.gain) + '/mnd' : '')]; }))
        .forEach(function (o) { var op = h('option', { value: o[0], text: o[1] }); if ((current || '') === o[0]) op.selected = true; sel.appendChild(op); });
      return sel;
    }
    var shirtOpts = Football.sponsorOptions(state, 1), namingOpts = Football.sponsorOptions(state, k.naming.exposure);
    var bestShirt = shirtOpts[0], suggest = null;
    if (bestShirt && bestShirt.gain > 0 && c.shirt !== bestShirt.id) {
      var curGain = c.shirt ? (shirtOpts.find(function (o) { return o.id === c.shirt; }) || { gain: 0 }).gain : 0;
      if (bestShirt.gain > curGain) {
        suggest = h('span', { class: 'meta fb-suggest', id: 'fb-shirt-suggest' }, [
          h('span', { text: 'Gir mest: ' + bestShirt.name + ' (+' + fmt(bestShirt.gain) + '/mnd' + (c.shirt ? ', ' + fmt(bestShirt.gain - curGain) + ' mer enn nå' : '') + '). ' }),
          fbButton('shirt', bestShirt.id, 'Velg', false, 'secondary')
        ]);
      }
    }
    var ex = Math.round(Football.exposure(state) * 100);
    var wrap = h('div', { class: 'channels' }, [
      h('div', { class: 'channel' + (c.shirt ? ' running' : ''), id: 'fb-shirt' }, [K.titled('Reklame på drakta', '👕'), companySelect('data-fshirt', 'Draktreklame', c.shirt, shirtOpts),
        h('span', { class: 'meta', text: 'Selskapet betaler klubben ' + fmt(k.divisions[c.div].shirtFee) + '/mnd og får ca. +' + ex +
          ' % kunder (datterselskaper halvparten). Beløpet i lista er ekstra fortjeneste per måned.' }), suggest].filter(Boolean)),
      h('div', { class: 'channel' + (c.naming ? ' running' : '') }, [K.titled(Football.arenaName(state) ? 'Navnerett: ' + Football.arenaName(state) : 'Navnerett til stadion', '🏟️'),
        companySelect('data-fnaming', 'Navnerett til stadion', c.naming, namingOpts),
        h('span', { class: 'meta', text: 'Stadion får navnet til selskapet. Selskapet betaler ' + fmt(Football.namingFee(c)) + '/mnd og får ca. +' +
          Math.round(Football.exposure(state) * k.naming.exposure * 100) + ' % kunder (datterselskaper halvparten). Kan kombineres med draktreklamen.' })])
    ]);
    // Supporterklubb (punkt 14)
    var ms = Football.memberShare(c);
    wrap.appendChild(h('div', { class: 'channel' + (sp.on ? ' running' : '') }, [K.titled('Supporterklubb' + (sp.members >= 1 ? ', ' + Engine.num(Math.round(sp.members)) + ' medlemmer' : ''), '📣'),
      sp.on ? K.moreMenu('fb-supporters', [fbButton('supporters', 'off', 'Legg ned', false, 'secondary danger')]) :
        fbButton('supporters', 'on', 'Start · ' + fmt(k.supporters.start), c.account < k.supporters.start),
      h('span', { class: 'meta', text: (sp.on ? 'Medlemmene betaler ' + fmt(k.supporters.fee) + '/mnd hver (' + fmt(Math.round(sp.members * k.supporters.fee)) + ' i alt), kjøper ' +
        Math.round(ms * k.supporters.merch * 100) + ' % flere drakter og flere sesongkort. Drift ' + fmt(k.supporters.monthly) + '/mnd.' :
        'Supporterne melder seg inn over tid. De betaler kontingent, kjøper flere drakter og sesongkort, og gjør flere til supportere. Drift ' + fmt(k.supporters.monthly) + '/mnd.') +
        ' Sesongkort til neste sesong: ca. ' + Engine.num(Football.seasonTicketDemand(state)) + ' à ' + fmt(Football.seasonTicketPrice(c)) + '.' })]));
    // Fase 73: fotballskole for barn
    var sc73 = c.school, sk = k.school, prob73 = Football.schoolProblem(state);
    var schoolBtn = sc73.on ? K.moreMenu('fb-school', [fbButton('school', 'off', 'Legg ned', false, 'secondary danger')]) : fbButton('school', 'on', 'Start · ' + fmt(sk.start), !!prob73);
    if (!sc73.on && prob73) schoolBtn.title = prob73;
    wrap.appendChild(h('div', { class: 'channel' + (sc73.on ? ' running' : ''), id: 'fb-school' }, [
      K.titled('Fotballskole' + (sc73.on ? ', ' + sc73.kids + ' barn' : ''), '🧒'), schoolBtn,
      h('span', { class: 'meta', text: (sc73.on ? 'Effekten er ' + Math.round(Football.schoolRamp(state) * 100) + ' % av full styrke (full etter ' + sk.rampMonths + ' måneder). ' :
        'Fotball for barna i byen. ') + 'Koster ' + fmt(Football.schoolMonthly(c)) + '/mnd fra klubbkontoen og teller som gave til lokalsamfunnet. Gir omdømme til ' +
        state.business.name + ' og flere supportere over tid.' })
    ]));
    var chairSel = h('select', { 'data-fchair': '1', 'aria-label': 'Styreleder' });
    [['', 'Ingen']].concat(cands.map(function (ch) { return [String(ch.id), ch.name + ' (' + Personal.traitOf(ch).label.toLowerCase() + ')']; }))
      .forEach(function (o) { var op = h('option', { value: o[0], text: o[1] }); if (String(c.chair || '') === o[0]) op.selected = true; chairSel.appendChild(op); });
    if (!cands.length) chairSel.disabled = true;
    wrap.appendChild(h('div', { class: 'channel' + (c.chair ? ' running' : '') }, [K.titled('Styreleder', '🤝'), chairSel,
      h('span', { class: 'meta', text: cands.length ? 'Et voksent barn som er sosialt eller ambisiøst kan lede styret: +' + k.chairBonus + ' lagstyrke og flere supportere.' :
        'Krever et voksent barn som er sosialt eller ambisiøst. Klubben går i arv uansett.' })]));
    box.appendChild(wrap);
  }

  // ---------- Økonomi: konto, inntekter og kostnader (V12) og salg ----------

  var INC_LABELS = { tv: 'TV-avtale', drakter: 'Drakter', sponsor: 'Draktreklame', navnerett: 'Navnerett', medlemmer: 'Medlemmer',
    billetter: 'Billetter', sesongkort: 'Sesongkort', premier: 'Premier', overganger: 'Overganger', arrangementer: 'Konserter' };
  var COST_LABELS = { spillere: 'Spillere', trener: 'Trener', akademi: 'Akademi', stadion: 'Stadion', anlegg: 'Anlegg', supporterklubb: 'Supporterklubb', reiser: 'Reiser', fotballskole: 'Fotballskole' };
  function renderEconomy(state, c) {
    var plan = Football.monthlyPlan(state), lm = c.lastMonth;
    var key = [Math.round(c.account / 1000), Math.round(state.personalWealth / 100000), plan.net, JSON.stringify(plan.group), lm ? lm.day : '', Math.round(Football.value(state) / 100000)].join('|');
    if (!changed('eco', key)) return;
    var box = $('football-eco');
    box.innerHTML = '';
    box.appendChild(h('div', { class: 'channel' + (c.account < plan.cost.spillere ? '' : ' running') }, [
      K.titled('Klubbkonto: ' + fmt(c.account), '🏦'),
      h('div', { class: 'buttons' }, [
        fbButton('deposit', '100000', '+100 k', state.personalWealth < 100000),
        fbButton('deposit', '1000000', '+1 mill.', state.personalWealth < 1000000),
        fbButton('withdraw', '100000', '−100 k', c.account < 100000, 'secondary'),
        fbButton('withdraw', 'all', 'Ta ut alt', c.account <= 0, 'secondary')
      ]),
      h('span', { class: 'meta', text: 'Inn og ut av din private formue (' + fmt(state.personalWealth) + ').' })
    ]));
    // Faste tall per måned, med det konsernet bidrar med i egen farge.
    box.appendChild(h('h3', { text: 'Faste tall per måned' }));
    var rows = [];
    Object.keys(plan.income).forEach(function (k) { if (plan.income[k]) rows.push({ label: INC_LABELS[k] || k, v: plan.income[k], group: plan.group[k] || 0, kind: 'inc' }); });
    Object.keys(plan.cost).forEach(function (k) { if (plan.cost[k]) rows.push({ label: COST_LABELS[k] || k, v: plan.cost[k], kind: 'cost' }); });
    box.appendChild(flowBars(rows));
    box.appendChild(h('p', { class: 'small ' + (plan.net >= 0 ? 'good' : 'bad'), text: 'Netto ' + (plan.net >= 0 ? '+' : '−') + fmt(Math.abs(plan.net)) + '/mnd før kamper, billetter og premier.' +
      (plan.group.tv || plan.group.drakter ? ' Konsernet bidrar med ' + fmt(plan.group.tv + plan.group.drakter) + '/mnd (medieselskap gir TV, klesmerke gir drakter).' :
        ' Et medieselskap eller et klesmerke i konsernet gir bedre TV-avtale og flere drakter.') }));
    if (lm) {
      box.appendChild(h('h3', { text: 'Forrige måned, med kampene' }));
      var r2 = [];
      Object.keys(lm.inc).forEach(function (k) { if (lm.inc[k]) r2.push({ label: INC_LABELS[k] || k, v: lm.inc[k], kind: 'inc' }); });
      Object.keys(lm.costs).forEach(function (k) { if (lm.costs[k]) r2.push({ label: COST_LABELS[k] || k, v: lm.costs[k], kind: 'cost' }); });
      box.appendChild(flowBars(r2));
      box.appendChild(h('p', { class: 'small ' + (lm.net >= 0 ? 'good' : 'bad'), text: 'Resultat ' + (lm.net >= 0 ? '+' : '−') + fmt(Math.abs(lm.net)) + '.' }));
    }
    box.appendChild(h('div', { class: 'channel' }, [K.titled('Selg klubben', '💼'),
      h('button', { class: 'small secondary', 'data-fb': 'sell', 'data-name': c.name, 'data-value': fmt(Football.value(state)), text: fmt(Football.value(state)) }),
      h('span', { class: 'meta', text: 'Verdien følger divisjon, stadion, anlegg, supportere, trofeer og stjerner. Pengene på klubbkontoen (' + fmt(c.account) + ') får du i tillegg.' })]));
  }
  function flowBars(rows) {
    var max = rows.reduce(function (m, r) { return Math.max(m, r.v); }, 1);
    var list = h('div', { class: 'fb-flow' });
    rows.forEach(function (r) {
      var bar = h('div', { class: 'fb-flow-bar ' + r.kind });
      var own = h('span', { class: 'seg own' }), grp = h('span', { class: 'seg group', title: 'Fra konsernet: ' + fmt(r.group || 0) });
      own.style.width = ((r.v - (r.group || 0)) / max * 100) + '%';
      grp.style.width = ((r.group || 0) / max * 100) + '%';
      bar.appendChild(own);
      if (r.group) bar.appendChild(grp);
      list.appendChild(h('div', { class: 'fb-flow-row' }, [
        h('span', { class: 'fb-flow-label', text: r.label }), bar,
        h('span', { class: 'fb-flow-v ' + (r.kind === 'inc' ? 'good' : 'bad'), text: (r.kind === 'inc' ? '+' : '−') + fmt(r.v) + (r.group ? ' (' + fmt(r.group) + ' fra konsernet)' : '') })
      ]));
    });
    return list;
  }

  // ---------- Fase 73: sesongrapporten ----------

  var reportOpen = false, reportResume = false;
  function initReport() {
    var box = $('season-report');
    if (!box) return;
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-season]');
      if (b && !b.disabled && lastState) { showReport(lastState, Number(b.dataset.season)); return; }
      if (e.target.closest('#season-continue')) closeReport();
      if (e.target.closest('#season-month')) {
        hideReport();
        reportResume = false;
        UI.showMonthReport(lastState);   // månedsrapporten fortsetter spillet når den lukkes
      }
    });
    document.addEventListener('keydown', function (e) {
      if (reportOpen && e.key === 'Escape') { e.stopPropagation(); closeReport(); }
    }, true);
  }
  function hideReport() { $('season-report').classList.add('hidden'); reportOpen = false; }
  function closeReport() {
    hideReport();
    if (reportResume) { reportResume = false; handlers.resumeAfterReport(); }
  }
  function isReportOpen() { return reportOpen; }
  function kindText(k) { return INC_LABELS[k] || COST_LABELS[k] || k; }
  function reportCard(label, value, cls, note, noteCls) {
    return h('div', { class: 'kpi-card' }, [h('span', { class: 'kpi-label', text: label }), h('span', { class: 'kpi-big ' + (cls || ''), text: value }),
      note ? h('span', { class: 'kpi-trend ' + (noteCls || 'muted'), text: note }) : null]);
  }
  // opts.fromLoop: spillet står på pause og fortsetter når rapporten lukkes («Se november» viser månedsrapporten først).
  function showReport(state, year, opts) {
    opts = opts || {};
    var c = Football.club(state), r = Football.report(state, year);
    if (!c || !r) return false;
    lastState = state;
    if (opts.fromLoop) reportResume = true;
    var list = c.reports, i = list.indexOf(r), k = Config.football;
    $('season-title').textContent = r.name + ', sesongen år ' + r.year;
    $('season-sub').textContent = r.divLabel + ' · ' + r.teams + ' lag';
    var nav = $('season-nav');
    nav.innerHTML = '';
    var older = list[i + 1], newer = list[i - 1];
    var pb = h('button', { class: 'small secondary', 'data-season': older ? String(older.year) : '', 'aria-label': 'Sesongen før', text: '◀' });
    var nb = h('button', { class: 'small secondary', 'data-season': newer ? String(newer.year) : '', 'aria-label': 'Sesongen etter', text: '▶' });
    pb.disabled = !older; nb.disabled = !newer;
    nav.appendChild(pb); nav.appendChild(h('span', { class: 'muted small', text: (list.length - i) + ' av ' + list.length })); nav.appendChild(nb);
    var party = $('season-party');
    party.hidden = !r.party;
    party.textContent = r.party ? '🎉 ' + (r.moved === 'up' ? 'Opprykk til ' + r.divNowLabel + '!' : '') + (r.trophies.length ? (r.moved === 'up' ? ' ' : '') + r.trophies.join(' og ') + '!' : '') : '';
    $('season-summary').textContent = r.name + ' ble nr. ' + r.pos + ' av ' + r.teams + ' i ' + r.divLabel + ' med ' + r.pts + ' poeng' +
      (r.moved === 'up' ? ' og rykket opp til ' + r.divNowLabel : r.moved === 'down' ? ' og rykket ned til ' + r.divNowLabel : ' og spiller i ' + r.divNowLabel + ' neste år') + '.';
    var cards = $('season-cards');
    cards.innerHTML = '';
    cards.appendChild(reportCard('Plassering', r.pos + '. plass', r.pos <= k.up ? 'good' : r.pos > r.teams - k.down ? 'bad' : '', r.w + ' V · ' + r.d + ' U · ' + r.l + ' T'));
    cards.appendChild(reportCard('Mål', r.gf + '–' + r.ga, r.gf >= r.ga ? 'good' : 'bad', (r.gf - r.ga >= 0 ? '+' : '−') + Math.abs(r.gf - r.ga) + ' i målforskjell'));
    cards.appendChild(reportCard('Toppscorer', r.top ? r.top.name : '–', '', r.top ? r.top.goals + ' mål' : ''));
    cards.appendChild(reportCard('Største seier', r.bigWin ? (r.bigWin.home ? r.bigWin.gf + '–' + r.bigWin.ga : r.bigWin.ga + '–' + r.bigWin.gf) : '–', r.bigWin ? 'good' : '',
      r.bigWin ? (r.bigWin.home ? 'hjemme mot ' : 'borte mot ') + r.bigWin.opp : 'ingen seire'));
    cards.appendChild(reportCard('Økonomi', (r.money.net >= 0 ? '+' : '−') + short(Math.abs(r.money.net)), r.money.net >= 0 ? 'good' : 'bad',
      'inn ' + short(r.money.inc) + ' · ut ' + short(r.money.cost)));
    var fd = r.fans.start ? r.fans.end - r.fans.start : null;
    cards.appendChild(reportCard('Supportere', Engine.num(r.fans.end), '', fd === null ? '' : (fd >= 0 ? '▲ +' : '▼ −') + Engine.num(Math.abs(fd)) + ' i sesongen', fd === null ? 'muted' : fd >= 0 ? 'good' : 'bad'));
    var notes = $('season-notes');
    notes.innerHTML = '';
    function note(icon, text, big) { notes.appendChild(h('li', { class: big ? 'big' : '' }, [h('span', { class: 'ev-sign', 'aria-hidden': 'true', text: icon }), h('span', { text: text })])); }
    r.trophies.forEach(function (t) { note('🏆', t, true); });
    if (r.cup !== null && !r.cupWon) note('🏆', r.cupWon ? 'Vant cupen' : 'Cupen: ute i ' + k.cup.names[Math.min(r.cup, k.cup.rounds - 1)].toLowerCase());
    if (r.europe !== null) if (!(r.europeKo && r.europeKo.won)) note('🌍', r.europeKo ? ('Europa: ' + r.europe + ' poeng i gruppa, ute i ' + k.europe.knockout.names[r.europeKo.round].toLowerCase()) :
      'Europa: ' + r.europe + ' poeng i gruppa');
    (r.records || []).forEach(function (t) { note('📈', 'Klubbrekord: ' + t, true); });   // fase 132
    if (r.boost) note('💪', 'Motstanderne ruster seg: +' + r.boost + ' lagstyrke neste sesong');
    if (r.europeNext) note('🌍', 'Klar for Europa neste sesong', true);
    if (r.prize) note('💰', 'Premie for plasseringen: ' + fmt(r.prize));
    if (r.money.top) note('📈', 'Største inntekt: ' + kindText(r.money.top.kind).toLowerCase() + ' (' + fmt(r.money.top.amount) + ')');
    if (r.fans.members) note('📣', Engine.num(r.fans.members) + ' medlemmer i supporterklubben');
    if (r.school) note('🧒', r.school + ' barn på fotballskolen');
    if (r.talent) note('🌱', 'Akademiet fant et talent: ' + r.talent, true);
    r.retired.forEach(function (n) { note('👋', n + ' la opp'); });
    note('🏦', 'Klubbkontoen: ' + fmt(r.money.account));
    $('season-month').hidden = !opts.fromLoop;
    $('season-report').classList.remove('hidden');
    reportOpen = true;
    if (r.party && opts.fromLoop && window.UISettings && UISettings.beep) UISettings.beep('record');
    $('season-continue').focus({ preventScroll: true });
    return true;
  }

  return { init: init, render: render, BUDGETS: BUDGETS, showReport: showReport, closeReport: closeReport, isReportOpen: isReportOpen, kitOf: kitOf };
})();
