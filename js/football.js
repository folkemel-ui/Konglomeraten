// Fase 33: fotballklubb. Kjøpes med privat formue og har sin egen konto (state.football.account).
// Laget har én styrke (1–100) som følger spillerbudsjettet, treneren, akademiet og stjernene.
// Én seriekamp i uka (søndag), cup og Europa på onsdager. Sesongen går fra april til november.
// All tilfeldighet bruker Investments.dayNoise, så hovedstrømmen rand() endres ikke.
var Football = (function () {
  function cfg() { return Config.football; }
  function fmt(n) { return Engine.formatMoney(n); }
  function club(state) { return state.football || null; }
  function owned(state) { return !!state.football; }
  function div(c) { return cfg().divisions[c.div]; }
  function doy(day) { return (day - 1) % 360 + 1; }
  function yearOf(day) { return Engine.calendar(day).year; }
  function isSunday(day) { return (day - 1) % 7 === 6; }
  function isWednesday(day) { return (day - 1) % 7 === 2; }
  function rng(state, n) { return Investments.dayNoise(state.day, 5000 + n); }
  function log(state, type, text, sound) { Engine.inArea('privat', function () { Engine.log(state, type, text, sound); }); }

  function ensure(state) {
    if (state.football === undefined) state.football = null;
    if (!state.footballStats) state.footballStats = { bought: 0, sold: 0, promotions: 0, cups: 0, titles: 0, europe: 0 };
    if (state.football) upgrade(state.football);
    return state.football;
  }
  // Fase 35: nye felter (anlegg, skader, supporterklubb, navnerett, derby, alder) i gamle lagringer.
  function upgrade(c) {
    if (!c.fac) c.fac = { training: 0, medical: 0 };
    if (c.facBuild === undefined) c.facBuild = null;
    if (!c.injured) c.injured = [];
    if (!c.supporters) c.supporters = { on: false, members: 0 };
    if (c.naming === undefined) c.naming = null;
    if (c.arena === undefined) c.arena = null;          // fase 131
    if (c.titleRun === undefined) c.titleRun = 0;       // fase 132
    if (c.winRun === undefined) c.winRun = 0;
    records(c);
    if (c.season && c.season.europe && c.season.europe.ko === undefined) c.season.europe.ko = null;
    if (c.arenaBuild === undefined) c.arenaBuild = null;
    if (c.seasonTickets === undefined) c.seasonTickets = 0;
    if (c.lastMatch === undefined) c.lastMatch = null;
    if (!c.hist) c.hist = [];
    // Fase 73: fotballskole, sesongrapporter og pengene siden forrige sesongslutt
    if (!c.school) c.school = { on: false, since: 0, kids: 0 };
    if (!c.reports) c.reports = [];
    if (!c.seasonMoney) c.seasonMoney = { inc: {}, cost: {} };
    if (!c.rival) {
      var k = cfg().clubs.find(function (x) { return x.id === c.id; });
      c.rival = k && k.rival && k.rival !== c.name ? k.rival : 'Nordvik FK';
    }
    c.stars.concat(c.market || []).forEach(function (x) { if (!x.age) { x.age = x.youth ? 19 : 26; x.retire = 34; } });
  }
  function stats(state) { ensure(state); return state.footballStats; }

  // ---------- Kjøp (punkt 1 og 3) ----------

  // Hvor mye av sponsorrabatten du har tjent opp som hovedsponsor for byens lag (0–1).
  function sponsorShare(state) { return Math.min(1, ((state.stats && state.stats.sponsorDays) || 0) / cfg().sponsorDays); }
  function price(state, k) {
    var p = k.price;
    if (k.sponsor) p *= 1 - cfg().sponsorDiscount * sponsorShare(state);
    return Math.round(p / 1000) * 1000;
  }
  function offers(state) {
    return cfg().clubs.map(function (k) {
      var share = k.sponsor ? sponsorShare(state) : 0;
      return { id: k.id, name: k.name, text: k.text, price: price(state, k), listPrice: k.price, fans: Math.round(k.fans * (1 + cfg().sponsorFans * share)),
        stadium: k.stadium, capacity: capacityAt(k.stadium), strength: k.strength, account: k.account, sponsor: !!k.sponsor, sponsorShare: share };
    });
  }
  function buyProblem(state, id) {
    if (owned(state)) return 'Du eier allerede en klubb';
    var o = offers(state).find(function (x) { return x.id === id; });
    if (!o) return 'Ukjent klubb';
    if (state.personalWealth < o.price) return 'Du har ikke nok privat formue';
    return null;
  }
  function buy(state, id) {
    ensure(state);
    if (buyProblem(state, id)) return false;
    var o = offers(state).find(function (x) { return x.id === id; });
    Wallet.spend(state, o.price, 'fotball');
    state.football = {
      id: o.id, name: o.name, div: 0, str: o.strength, fans: o.fans, stadium: o.stadium, account: o.account,
      budget: cfg().budget.start, coach: null, coaches: [], coachesDay: 0, academy: 0, stars: [], market: [],
      shirt: null, chair: null, building: null, inc: {}, cost: {}, lastMonth: null, form: [], streak: 0, asked: false,
      trophies: [], history: [], season: null, europeNext: false, boughtDay: state.day, paid: o.price, played: 0
    };
    upgrade(state.football);
    stats(state).bought += 1;
    refreshCoaches(state);
    newSeason(state);
    if (windowOpen(state)) refreshMarket(state);   // fase 57: overgangsmarkedet er ikke tomt når vinduet er åpent
    log(state, 'good', '⚽ Du kjøpte ' + o.name + ' for ' + fmt(o.price) + '. Klubben spiller i ' + div(state.football).label + '.' +
      (o.sponsor && o.sponsorShare > 0 ? ' Supporterne husker sponsoravtalen og tar godt imot deg.' : ''));
    Timeline.add(state, '⚽', state.person.name + ' kjøpte fotballklubben ' + o.name + '.', { key: 'football-bought-' + stats(state).bought });
    return true;
  }

  // ---------- Lagstyrke (punkt 4 og 5) ----------

  function capacityAt(level) { var s = cfg().stadium; return Math.round(s.seats * Math.pow(s.growth, level) / 10) * 10; }
  function capacity(c) { return c.arena ? c.arena.seats : capacityAt(c.stadium); }   // fase 131: nytt stadion
  // Fase 131: billettprisen er høyere på det nye stadionet.
  function ticketPrice(c) { return Math.round(div(c).ticket * (c.arena ? cfg().arena.ticket : 1)); }
  function styleOf(c) {
    var id = c.coach ? c.coach.style : 'balansert';
    return cfg().coach.styles.find(function (s) { return s.id === id; }) || cfg().coach.styles[0];
  }
  function budgetStrength(budget) {
    var s = cfg().strength;
    return s.base + s.perDouble * Math.log(1 + budget / s.unit) / Math.LN2;
  }
  // Det laget går mot: budsjett + trener + akademi + stjerner + styreleder.
  function parts(state) {
    var c = club(state), k = cfg();
    var youth = styleOf(c).youth || 1;
    var p = {
      budget: budgetStrength(c.budget),
      coach: c.coach ? c.coach.skill * k.coach.perSkill : 0,
      academy: c.academy * k.academy.perLevel * youth,
      stars: c.stars.reduce(function (s, x) { return s + x.boost; }, 0),
      chair: chair(state) ? k.chairBonus : 0,
      training: (c.fac ? c.fac.training : 0) * k.facilities.training.strength
    };
    p.total = Math.min(k.strength.max, p.budget + p.coach + p.academy + p.stars + p.chair + p.training);
    p.injuries = -injuryLoss(c);   // trekkes fra med en gang, ikke i målet
    return p;
  }
  function target(state) { return parts(state).total; }
  function formBonus(c) {
    return c.form.slice(-5).reduce(function (s, r) { return s + (r === 'V' ? 0.6 : r === 'T' ? -0.6 : 0); }, 0);
  }
  function strength(state) { var c = club(state); return Math.max(1, Math.min(99, c.str + formBonus(c) - injuryLoss(c))); }

  // ---------- Fase 35: skader og karantener (punkt 8) ----------

  function injuryLoss(c) {
    var k = cfg().injuries;
    return c.stars.reduce(function (s, x) { return s + (x.out ? x.boost : 0); }, 0) + Math.min(k.squadMax, (c.injured || []).length) * k.squad;
  }
  function medical(c) { return (c.fac && c.fac.medical) || 0; }
  // Etter hver kamp: kanskje en skade og kanskje et rødt kort. Rammer en stjerne eller en av de andre i troppen.
  function injure(state) {
    var c = club(state), k = cfg().injuries, f = cfg().facilities.medical, r = Investments.dayNoise(state.day, 5200);
    var med = medical(c), avail = c.stars.filter(function (x) { return !x.out; }), news = [];
    function pick() { var i = Math.floor(r() * (avail.length + 11)); return i < avail.length ? avail.splice(i, 1)[0] : null; }
    function squad(days, kind) {
      if (c.injured.length >= k.squadMax) return null;
      var p = { name: playerName(r), days: days, kind: kind };
      c.injured.push(p);
      return p;
    }
    if (r() < k.chance * (1 - f.chance * med)) {
      var days = Math.max(3, Math.round((k.days[0] + r() * (k.days[1] - k.days[0])) * (1 - f.heal * med)));
      var x = pick();
      if (x) { x.out = days; x.outKind = 'skade'; news.push('🩹 ' + x.name + ' er skadet og er borte i ca. ' + Math.max(1, Math.round(days / 7)) + ' uker (−' + x.boost + ' lagstyrke).'); }
      else { var p = squad(days, 'skade'); if (p) news.push('🩹 ' + p.name + ' er skadet og er borte i ca. ' + Math.max(1, Math.round(days / 7)) + ' uker.'); }
    }
    if (r() < k.red) {
      var y = pick();
      if (y) { y.out = k.ban; y.outKind = 'karantene'; news.push('🟥 ' + y.name + ' fikk rødt kort og står over neste kamp.'); }
      else { var q = squad(k.ban, 'karantene'); if (q) news.push('🟥 ' + q.name + ' fikk rødt kort og står over neste kamp.'); }
    }
    news.forEach(function (t) { log(state, 'warn', '⚽ ' + t); });
  }
  function heal(state) {
    var c = club(state);
    c.stars.forEach(function (x) {
      if (!(x.out > 0)) return;
      x.out--;
      if (!x.out) {
        if (x.outKind === 'skade') log(state, 'info', '⚽ ' + x.name + ' er tilbake etter skaden.');
        delete x.out; delete x.outKind;
      }
    });
    c.injured = c.injured.filter(function (p) { p.days--; return p.days > 0; });
  }

  // ---------- Fase 35: alder (punkt 7) ----------

  function newAge(r, youth) { var a = youth ? cfg().ages.youth : cfg().ages.buy; return a[0] + Math.floor(r() * (a[1] - a[0] + 1)); }
  function retireAge(r, age) { var a = cfg().ages.retire; return Math.max(age + 2, a[0] + Math.floor(r() * (a[1] - a[0] + 1))); }
  // Unge stjerner er verdt mer, eldre mindre.
  function ageFactor(x) { if (!x.age) return 1; return x.age <= 23 ? 1.3 : x.age >= 30 ? Math.max(0.3, 1 - 0.15 * (x.age - 29)) : 1; }
  function seasonsLeft(x) { return Math.max(0, (x.retire || 34) - (x.age || 26)); }
  // Ved sesongslutt: alle blir ett år eldre, unge vokser, eldre faller, og noen legger opp.
  function ageStars(state, r, skip) {
    var c = club(state), a = cfg().ages, tr = (c.fac ? c.fac.training : 0) * cfg().facilities.training.grow, gone = [];
    c.stars.forEach(function (x) {
      if (x === skip) return;
      x.age = (x.age || 26) + 1;
      if (x.age <= a.young && r() < a.grow + tr) x.boost++;
      else if (x.age >= a.decline && x.boost > 1) x.boost--;
      x.value = starValue(c, x);
      if (x.age >= (x.retire || 34)) gone.push(x);
    });
    c.stars = c.stars.filter(function (x) { return gone.indexOf(x) < 0; });
    return gone;
  }
  function attDef(state) {
    var s = strength(state), st = styleOf(club(state));
    return { att: s + st.att, def: s + st.def };
  }
  function setBudget(state, v) {
    var c = club(state), b = cfg().budget;
    if (!c) return false;
    v = Math.round(Math.max(b.min, Math.min(b.max, Number(v) || 0)) / b.step) * b.step;
    if (v === c.budget) return false;
    c.budget = v;
    return true;
  }

  // ---------- Kamper (punkt 8) ----------

  function poisson(l, r) {
    var L = Math.exp(-l), k = 0, p = 1;
    do { k++; p *= r(); } while (p > L && k < 12);
    return k - 1;
  }
  // Mål for hjemmelaget og bortelaget ut fra angrep og forsvar.
  function play(hAtt, hDef, aAtt, aDef, r, neutral) {
    var k = cfg(), edge = neutral ? 1 : k.homeEdge;
    var lh = Math.max(0.15, Math.min(5, k.goals * Math.exp((hAtt - aDef) / k.spread) * edge));
    var la = Math.max(0.15, Math.min(5, k.goals * Math.exp((aAtt - hDef) / k.spread) / edge));
    return [poisson(lh, r), poisson(la, r)];
  }

  function teamName(state, used, r) {
    var k = cfg();
    for (var i = 0; i < 50; i++) {
      var n = k.towns[Math.floor(r() * k.towns.length)] + ' ' + k.suffixes[Math.floor(r() * k.suffixes.length)];
      if (!used[n]) { used[n] = true; return n; }
    }
    var x = 'Lag ' + Object.keys(used).length;
    used[x] = true;
    return x;
  }

  // Ny sesong: 13 motstandere med styrke etter divisjonen. Kjøpt midt i sesongen: rundene som er spilt, spilles uten penger.
  function newSeason(state) {
    var c = club(state), k = cfg(), d = div(c), r = rng(state, 1);
    var used = {}; used[c.name] = true;
    var table = [{ name: c.name, me: true, s: 0, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }];
    // Fase 35: rivalen følger deg gjennom divisjonene (derby, punkt 4).
    used[c.rival] = true;
    var up = c.div === k.divisions.length - 1 ? dominance(c) : 0;   // fase 132: motstanderne ruster seg etter flere gull på rad
    table.push({ name: c.rival, rival: true, s: Math.round((d.opp[0] + d.opp[1]) / 2 + 3 + r() * 5) + up, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 });
    for (var i = 2; i < k.teams; i++) {
      table.push({ name: teamName(state, used, r), s: Math.round(d.opp[0] + r() * (d.opp[1] - d.opp[0])) + up, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 });
    }
    c.season = { year: yearOf(state.day), div: c.div, table: table, round: 0, rounds: (k.teams - 1) * 2, cupRound: 0, cupOut: false,
      europe: c.europeNext ? { played: 0, pts: 0, results: [], ko: null } : null, done: false, results: [], boost: up };
    c.europeNext = false;
    c.stars.forEach(function (x) { x.goals = 0; });
    c.season.fans0 = Math.round(c.fans);   // fase 73: til sesongrapporten
    c.season.scorers = {};
    c.season.bigWin = null;
    if (c.season.europe) stats(state).europe += 1;
    var today = doy(state.day);
    if (today > k.cup.start) c.season.cupOut = 'late';   // kjøpt etter at cupen startet
    if (today >= k.seasonEnd) { c.season.done = true; return; }
    // Søndager med seriekamp som allerede er passert i år
    var first = firstSunday(state.day);
    for (var day = first; day < state.day && c.season.round < c.season.rounds; day += 7) leagueRound(state, true, day);
    sellSeasonTickets(state);
  }

  // ---------- Fase 35: sesongkort og supporterklubb (punkt 14) ----------

  function homeGames() { return cfg().teams - 1; }
  function seasonTicketPrice(c) { return Math.round(ticketPrice(c) * homeGames() * cfg().seasonTickets.discount); }
  function memberShare(c) { return c.supporters && c.fans ? Math.min(1, c.supporters.members / c.fans) : 0; }
  function seasonTicketDemand(state) {
    var c = club(state), k = cfg().seasonTickets;
    return Math.round(Math.min(capacity(c) * k.maxShare, c.fans * (k.base + k.members * memberShare(c)) * interest(state)));
  }
  function sellSeasonTickets(state) {
    var c = club(state), s = c.season;
    c.seasonTickets = 0;
    if (s.done || s.round >= s.rounds) return;
    var n = seasonTicketDemand(state), left = (s.rounds - s.round) / s.rounds;
    if (n <= 0) return;
    c.seasonTickets = n;
    var amount = Math.round(n * seasonTicketPrice(c) * left);
    income(state, 'sesongkort', amount);
    log(state, 'good', '🎟️ ' + c.name + ' solgte ' + Engine.num(n) + ' sesongkort for ' + fmt(amount) + '.');
  }
  function setSupporters(state, on) {
    var c = club(state), k = cfg().supporters;
    if (!c) return false;
    on = !!on;
    if (on === !!c.supporters.on) return false;
    if (on) {
      if (c.account < k.start) return false;
      cost(state, 'supporterklubb', k.start);
      log(state, 'good', '⚽ ' + c.name + ' har startet en supporterklubb.');
    } else log(state, 'info', '⚽ Supporterklubben i ' + c.name + ' er lagt ned. Medlemmene forsvinner gradvis.');
    c.supporters.on = on;
    return true;
  }
  function supportersTick(state) {
    var c = club(state), sp = c.supporters, k = cfg().supporters;
    if (sp.on) sp.members += (c.fans * k.share * interest(state) - sp.members) * k.join;
    else if (sp.members) { sp.members *= 1 - k.leave; if (sp.members < 1) sp.members = 0; }
  }
  // Dag (i spillet) for første søndag fra sesongstart i året dagen hører til.
  function firstSunday(day) {
    var start = day - doy(day) + cfg().seasonStart;
    while (!isSunday(start)) start++;
    return start;
  }

  function row(c, name) { return c.season.table.find(function (t) { return t.name === name; }); }
  function record(t, gf, ga) {
    t.p++; t.gf += gf; t.ga += ga;
    if (gf > ga) { t.w++; t.pts += 3; } else if (gf === ga) { t.d++; t.pts += 1; } else t.l++;
  }
  function sorted(c) {
    return c.season.table.slice().sort(function (a, b) {
      return b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || (a.name < b.name ? -1 : 1);
    });
  }
  function position(state) {
    var c = club(state);
    if (!c || !c.season) return null;
    var list = sorted(c);
    for (var i = 0; i < list.length; i++) if (list[i].me) return i + 1;
    return null;
  }
  // Motstanderen i en runde: rundt hele tabellen, hjemme annenhver gang.
  function opponentIn(c, round) {
    var others = c.season.table.filter(function (t) { return !t.me; });
    return { team: others[round % others.length], home: round % 2 === 0 };
  }
  function nextMatch(state) {
    var c = club(state);
    if (!c || !c.season || c.season.done || c.season.round >= c.season.rounds) return null;
    var o = opponentIn(c, c.season.round), day = state.day;
    var first = firstSunday(state.day);
    if (day < first) day = first;
    while (!isSunday(day)) day++;
    return { name: o.team.name, home: o.home, day: day, strength: o.team.s, derby: !!o.team.rival };
  }
  // Fase 35: de neste kampene (serie søndag, cup og Europa onsdag). Senere cuprunder gjelder bare hvis laget går videre.
  function fixtures(state, n) {
    var c = club(state), k = cfg();
    if (!c || !c.season || c.season.done) return [];
    var s = c.season, list = [], round = s.round, cupR = s.cupRound, eu = s.europe ? s.europe.played : null;
    var kk = k.europe.knockout, ko = s.europe && s.europe.ko && !s.europe.ko.out && !s.europe.ko.won ? s.europe.ko.round : null;
    for (var d = state.day + 1; list.length < (n || 5) && d < state.day + 240; d++) {
      if (yearOf(d) !== s.year || doy(d) >= k.seasonEnd) break;
      if (isSunday(d) && doy(d) >= k.seasonStart && round < s.rounds) {
        var o = opponentIn(c, round);
        list.push({ day: d, kind: 'serie', opp: o.team.name, home: o.home, derby: !!o.team.rival, strength: o.team.s, round: round + 1 });
        round++;
      } else if (isWednesday(d) && !s.cupOut && cupR < k.cup.rounds && doy(d) >= k.cup.start + cupR * k.cup.every) {
        list.push({ day: d, kind: 'cup', label: k.cup.names[cupR], maybe: cupR > s.cupRound });
        cupR++;
      } else if (isWednesday(d) && eu !== null && eu < k.europe.matches && doy(d) >= k.europe.start + eu * k.europe.every) {
        list.push({ day: d, kind: 'europa', label: 'Gruppekamp ' + (eu + 1) });
        eu++;
      } else if (isWednesday(d) && ko !== null && ko < kk.names.length && doy(d) >= koStart() + ko * kk.every) {   // fase 132: sluttspillet
        list.push({ day: d, kind: 'europa', label: kk.names[ko] });
        ko++;
      }
    }
    return list;
  }

  function leagueRound(state, silent, day) {
    var c = club(state), s = c.season, r = Investments.dayNoise(day || state.day, 5100 + s.round);
    var o = opponentIn(c, s.round), me = row(c, c.name), ad = attDef(state);
    var g = o.home ? play(ad.att, ad.def, o.team.s, o.team.s, r) : play(o.team.s, o.team.s, ad.att, ad.def, r);
    var mine = o.home ? g[0] : g[1], theirs = o.home ? g[1] : g[0];
    record(me, mine, theirs);
    record(o.team, theirs, mine);
    // De andre lagene spiller mot hverandre (tilfeldige par hver runde).
    var rest = s.table.filter(function (t) { return !t.me && t !== o.team; });
    for (var i = rest.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var tmp = rest[i]; rest[i] = rest[j]; rest[j] = tmp; }
    for (var k = 0; k + 1 < rest.length; k += 2) {
      var x = play(rest[k].s, rest[k].s, rest[k + 1].s, rest[k + 1].s, r);
      record(rest[k], x[0], x[1]);
      record(rest[k + 1], x[1], x[0]);
    }
    s.round++;
    var res = mine > theirs ? 'V' : mine === theirs ? 'U' : 'T';
    s.results.push({ round: s.round, opp: o.team.name, home: o.home, gf: mine, ga: theirs, res: res, day: day || state.day });
    if (s.results.length > 30) s.results.shift();
    if (silent) return;
    afterMatch(state, res, o.home, mine, theirs, o.team.name, 'Serien', 1, { league: true, derby: !!o.team.rival });
  }

  // Felles for alle kamper: form, supportere, billetter og reiser.
  function afterMatch(state, res, home, gf, ga, opp, kind, ticketMult, info) {
    var c = club(state), k = cfg(), d = div(c), dk = k.derby;
    info = info || {};
    c.played++;
    c.form.push(res);
    if (c.form.length > 10) c.form.shift();
    var pts = res === 'V' ? 3 : res === 'U' ? 1 : 0;
    c.fans = Math.max(100, c.fans * (1 + k.fans.perPoint * (pts - 1)));
    c.streak = res === 'T' ? c.streak + 1 : 0;
    if (res !== 'T') c.asked = false;
    if (home) {
      var crowd = attendance(state, info.derby), st = info.league ? Math.min(crowd, c.seasonTickets || 0) : 0;
      income(state, 'billetter', (crowd - st) * ticketPrice(c) * (ticketMult || 1) * (info.derby ? dk.ticket : 1));
    } else {
      cost(state, 'reiser', d.travel);
    }
    // Derby (fase 35): seier gir supportere og omdømme, tap svir.
    if (info.derby && res !== 'U') {
      c.fans *= res === 'V' ? 1 + dk.fans : 1 - dk.fans;
      Personal.changeRep(state, res === 'V' ? dk.rep : -dk.rep);
    }
    matchReport(state, res, home, gf, ga, opp, kind, info);
    recordsAfterMatch(state, res, gf, ga, opp, kind);   // fase 132
    // Fase 73: største seier i sesongen
    var s73 = c.season;
    if (s73 && res === 'V' && gf > ga && (!s73.bigWin || gf - ga > s73.bigWin.gf - s73.bigWin.ga || (gf - ga === s73.bigWin.gf - s73.bigWin.ga && gf > s73.bigWin.gf))) {
      s73.bigWin = { gf: gf, ga: ga, opp: opp, kind: kind, day: state.day, home: home };
    }
    var pos = position(state);
    log(state, res === 'V' ? 'good' : res === 'T' ? 'bad' : 'info', (info.derby ? '🔥 Derby! ' : '⚽ ') + kind + ': ' + (home ? c.name + ' – ' + opp : opp + ' – ' + c.name) + ' ' +
      (home ? gf + '–' + ga : ga + '–' + gf) + ' (' + (res === 'V' ? 'seier' : res === 'U' ? 'uavgjort' : 'tap') + (kind === 'Serien' && pos ? ', ' + pos + '. plass' : '') + ').');
    coachPressure(state);
    injure(state);
  }

  // Fase 35: kampen minutt for minutt (punkt 3). Målene får minutt og målscorer; visningen spiller dem av.
  function matchReport(state, res, home, gf, ga, opp, kind, info) {
    var c = club(state), r = Investments.dayNoise(state.day, 5300), goals = [];
    var avail = c.stars.filter(function (x) { return !x.out; }), weight = avail.reduce(function (s, x) { return s + x.boost; }, 0) + 12;
    // Fase 73: resten av troppen har faste navn gjennom sesongen (så toppscoreren i sesongrapporten blir riktig).
    var squad = c.season && c.season.squad;
    if (c.season && !squad) {
      squad = c.season.squad = [];
      for (var q = 0; q < 8; q++) squad.push(playerName(r));
    }
    function scorer() {
      var t = r() * weight;
      for (var i = 0; i < avail.length; i++) { t -= avail[i].boost; if (t < 0) return avail[i].name; }
      return squad && squad.length ? squad[Math.floor(r() * squad.length)] : playerName(r);
    }
    for (var i = 0; i < gf; i++) goals.push({ min: 1 + Math.floor(r() * 90), mine: true });
    for (var j = 0; j < ga; j++) goals.push({ min: 1 + Math.floor(r() * 90), mine: false });
    goals.sort(function (a, b) { return a.min - b.min; });
    goals.forEach(function (g) {
      if (!g.mine) return;
      g.who = scorer();
      var st = c.stars.find(function (x) { return x.name === g.who; });
      if (st) st.goals = (st.goals || 0) + 1;   // mål i år (nullstilles ved ny sesong)
      if (c.season && c.season.scorers) c.season.scorers[g.who] = (c.season.scorers[g.who] || 0) + 1;   // fase 73: toppscorer
    });
    c.lastMatch = { day: state.day, kind: kind, opp: opp, home: home, gf: gf, ga: ga, res: res, derby: !!info.derby, pens: !!info.pens, goals: goals,
      crowd: home ? attendance(state, info.derby) : null };
  }

  function interest(state) {
    var c = club(state), k = cfg().fans, pos = position(state) || 7;
    var i = 0.55 + formBonus(c) * 0.05 + 0.25 * (1 - (pos - 1) / (cfg().teams - 1));
    return Math.max(k.interest[0], Math.min(k.interest[1], i));
  }
  function attendance(state, derby) {
    var c = club(state);
    return Math.round(Math.min(capacity(c), Math.max(c.seasonTickets || 0, c.fans * (derby ? 1 : interest(state)))));
  }

  // ---------- Cup og Europa (punkt 10 og 11) ----------

  function cupDue(state) {
    var c = club(state), s = c.season, k = cfg().cup;
    return !s.done && !s.cupOut && s.cupRound < k.rounds && isWednesday(state.day) && doy(state.day) >= k.start + s.cupRound * k.every;
  }
  function cupRound(state) {
    var c = club(state), s = c.season, k = cfg().cup, d = div(c), r = rng(state, 2);
    var lo = d.opp[0] + s.cupRound * 4, hi = d.opp[1] + 8 + s.cupRound * 6;
    var opp = Math.round(lo + r() * (hi - lo)), home = s.cupRound % 2 === 0, final = s.cupRound === k.rounds - 1;
    var name = teamName(state, {}, r), ad = attDef(state);
    var g = home ? play(ad.att, ad.def, opp, opp, r, final) : play(opp, opp, ad.att, ad.def, r, final);
    var mine = home ? g[0] : g[1], theirs = home ? g[1] : g[0];
    var won = mine > theirs || (mine === theirs && r() < 0.5);
    var res = mine === theirs ? (won ? 'V' : 'T') : mine > theirs ? 'V' : 'T';
    var label = k.names[s.cupRound];
    afterMatch(state, res, home && !final, mine, theirs, name + (mine === theirs ? ' (straffer)' : ''), 'Cupen, ' + label.toLowerCase(), 1, { pens: mine === theirs });
    if (won) {
      income(state, 'premier', k.prize[s.cupRound]);
      s.cupRound++;
      if (s.cupRound === k.rounds) {
        trophy(state, 'Cupmester', 5);
        stats(state).cups += 1;
        log(state, 'good', '🏆 ' + c.name + ' vant cupen! Premie ' + fmt(k.prize[k.rounds - 1]) + '.');
        Timeline.add(state, '🏆', c.name + ' vant cupfinalen.', { big: true });
      }
    } else {
      s.cupOut = true;
    }
  }
  function europeDue(state) {
    var c = club(state), s = c.season, k = cfg().europe;
    return !!s.europe && !s.done && s.europe.played < k.matches && isWednesday(state.day) && doy(state.day) >= k.start + s.europe.played * k.every;
  }
  function europeMatch(state) {
    var c = club(state), e = c.season.europe, k = cfg().europe, r = rng(state, 3);
    var opp = Math.round(k.opp[0] + r() * (k.opp[1] - k.opp[0])), home = e.played % 2 === 0;
    var name = ['Real', 'Sporting', 'Dynamo', 'Olympic', 'Union', 'Atletico'][e.played] + ' ' + ['Lisboa', 'Praha', 'Wien', 'Lyon', 'Gent', 'Porto'][Math.floor(r() * 6)];
    var ad = attDef(state);
    var g = home ? play(ad.att, ad.def, opp, opp, r) : play(opp, opp, ad.att, ad.def, r);
    var mine = home ? g[0] : g[1], theirs = home ? g[1] : g[0];
    var res = mine > theirs ? 'V' : mine === theirs ? 'U' : 'T';
    e.played++;
    e.pts += res === 'V' ? 3 : res === 'U' ? 1 : 0;
    e.results.push({ opp: name, home: home, gf: mine, ga: theirs, res: res });
    income(state, 'premier', k.perMatch + (res === 'V' ? k.perWin : 0));
    afterMatch(state, res, home, mine, theirs, name, 'Europa', 3);
    if (e.played === k.matches && e.pts >= 13) {
      income(state, 'premier', k.groupWin);
      trophy(state, 'Vant Europa-gruppa', 4);
      log(state, 'good', '🌍 ' + c.name + ' vant Europa-gruppa! Bonus ' + fmt(k.groupWin) + '.');
      Timeline.add(state, '🌍', c.name + ' vant gruppa si i Europa.', { big: true });
    }
    if (e.played === k.matches) {   // fase 132: videre til sluttspillet?
      if (e.pts >= k.knockout.advance) {
        e.ko = { round: 0, out: false, won: false, results: [] };
        log(state, 'good', '🌍 ' + c.name + ' er klar for sluttspillet i Europa med ' + e.pts + ' poeng. Neste: ' + k.knockout.names[0].toLowerCase() + '.');
      } else log(state, 'info', '🌍 Europa er over for i år: ' + e.pts + ' poeng i gruppa (' + k.knockout.advance + ' trengs for sluttspillet).');
    }
  }

  // ---------- Fase 132: sluttspillet i Europa ----------

  function koStart() { var k = cfg().europe; return k.start + k.matches * k.every; }
  function koDue(state) {
    var c = club(state), s = c.season, e = s.europe, kk = cfg().europe.knockout;
    return !!e && !!e.ko && !e.ko.out && !e.ko.won && !s.done && e.ko.round < kk.names.length && isWednesday(state.day) &&
      doy(state.day) >= koStart() + e.ko.round * kk.every;
  }
  var KO_CLUBS = ['Inter', 'Benfica', 'Ajax', 'Celtic', 'Dortmund', 'Feyenoord', 'Galatasaray', 'Napoli', 'Sevilla', 'Brugge', 'Salzburg', 'Olympiakos'];
  function koMatch(state) {
    var c = club(state), e = c.season.europe, ko = e.ko, kk = cfg().europe.knockout, r = rng(state, 6), i = ko.round;
    var final = i === kk.names.length - 1, home = !final && i % 2 === 0;
    var o = kk.opp[i], opp = Math.round(o[0] + r() * (o[1] - o[0])) + (c.season.boost || 0);
    var name = KO_CLUBS[Math.floor(r() * KO_CLUBS.length)];
    var ad = attDef(state);
    var g = home || final ? play(ad.att, ad.def, opp, opp, r, final) : play(opp, opp, ad.att, ad.def, r);
    var mine = home || final ? g[0] : g[1], theirs = home || final ? g[1] : g[0];
    var won = mine > theirs || (mine === theirs && r() < 0.5);
    var res = mine === theirs ? (won ? 'V' : 'T') : mine > theirs ? 'V' : 'T';
    ko.results.push({ round: i, label: kk.names[i], opp: name, home: home, gf: mine, ga: theirs, res: res, pens: mine === theirs });
    afterMatch(state, res, home, mine, theirs, name + (mine === theirs ? ' (straffer)' : ''), 'Europa, ' + kk.names[i].toLowerCase(), 4, { pens: mine === theirs });
    if (!won) {
      ko.out = true;
      log(state, 'info', '🌍 ' + c.name + ' er ute av Europa i ' + kk.names[i].toLowerCase() + '.');
      return;
    }
    income(state, 'premier', kk.prize[i]);
    ko.round++;
    if (final) {
      ko.won = true;
      income(state, 'premier', kk.winner);
      trophy(state, 'Vant Europa', 8);
      stats(state).europeWins = (stats(state).europeWins || 0) + 1;
      log(state, 'good', '🏆 ' + c.name + ' vant Europa! Premie ' + fmt(kk.prize[i] + kk.winner) + '.');
      Timeline.add(state, '🏆', c.name + ' vant Europa-finalen mot ' + name + '.', { big: true });
    } else {
      log(state, 'good', '🌍 ' + c.name + ' er videre til ' + kk.names[i + 1].toLowerCase() + ' i Europa. Premie ' + fmt(kk.prize[i]) + '.');
    }
  }

  // ---------- Fase 132: motstand etter dominans og klubbrekorder ----------

  function dominance(c) {
    var k = cfg().dominance, n = c.titleRun || 0;
    return Math.min(k.max, Math.max(0, n - 1) * k.perTitle);
  }
  function records(c) {
    if (!c.records) c.records = { unbeaten: [], goals: null, points: null, winRun: null, bigWin: null };
    return c.records;
  }
  // Ny rekord: lagres, og logges når den slår en gammel (første gang er det bare et utgangspunkt).
  // quiet: ikke logg (seiersrekken logges bare første gang den slår den gamle). Sesongen husker siste tekst per rekord.
  function setRecord(state, key, val, extra, text, quiet) {
    var c = club(state), rec = records(c), old = rec[key];
    if (old && old.n >= val) return false;
    rec[key] = Object.assign({ n: val, year: yearOf(state.day), day: state.day }, extra || {});
    if (old) {
      if (!quiet) log(state, 'good', '📈 Klubbrekord: ' + text + '.', 'record');   // fase 140
      if (c.season) {
        var nr = c.season.newRecords = c.season.newRecords || [];
        var i = nr.findIndex(function (x) { return x.key === key; });
        if (i >= 0) nr[i] = { key: key, text: text }; else nr.push({ key: key, text: text });
      }
    }
    return true;
  }
  function recordsAfterMatch(state, res, gf, ga, opp, kind) {
    var c = club(state);
    c.winRun = res === 'V' ? (c.winRun || 0) + 1 : 0;
    if (!c.winRun) c.winRunLogged = false;
    if (c.winRun >= 3 && setRecord(state, 'winRun', c.winRun, {}, c.winRun + ' seire på rad', c.winRunLogged)) c.winRunLogged = true;   // én logglinje per rekke
    if (res === 'V' && gf - ga >= 3) setRecord(state, 'bigWin', gf - ga, { gf: gf, ga: ga, opp: opp, kind: kind }, 'største seier, ' + gf + '–' + ga + ' mot ' + opp);
  }
  function recordsAtSeasonEnd(state, me, pos) {
    var c = club(state), rec = records(c), y = c.season.year;
    if (me.l === 0 && me.p > 0) {
      rec.unbeaten.push({ year: y, div: c.season.div });
      log(state, 'good', '📈 ' + c.name + ' gikk ubeseiret gjennom hele sesongen!');
      Timeline.add(state, '🛡️', c.name + ' gikk ubeseiret gjennom ' + cfg().divisions[c.season.div].label + '.', { big: true });
      (c.season.newRecords = c.season.newRecords || []).push({ key: 'unbeaten', text: 'ubeseiret sesong' });
    }
    setRecord(state, 'goals', me.gf, { div: c.season.div }, me.gf + ' seriemål på en sesong');
    setRecord(state, 'points', me.pts, { div: c.season.div }, me.pts + ' poeng på en sesong');
  }
  // Til visningen: rekordene som tekstlinjer.
  function recordList(state) {
    var c = club(state);
    if (!c) return [];
    var rec = records(c), out = [], k = cfg();
    if (rec.unbeaten.length) out.push({ key: 'unbeaten', icon: '🛡️', label: 'Ubeseiret sesong', text: rec.unbeaten.map(function (u) { return 'år ' + u.year; }).join(', ') });
    if (rec.points) out.push({ key: 'points', icon: '📊', label: 'Flest poeng', text: rec.points.n + ' (år ' + rec.points.year + ', ' + k.divisions[rec.points.div].label + ')' });
    if (rec.goals) out.push({ key: 'goals', icon: '⚽', label: 'Flest seriemål', text: rec.goals.n + ' (år ' + rec.goals.year + ', ' + k.divisions[rec.goals.div].label + ')' });
    if (rec.winRun) out.push({ key: 'winRun', icon: '🔥', label: 'Lengste seiersrekke', text: rec.winRun.n + ' kamper (år ' + rec.winRun.year + ')' + (c.winRun >= 3 && c.winRun === rec.winRun.n ? ', pågår' : '') });
    if (rec.bigWin) out.push({ key: 'bigWin', icon: '💥', label: 'Største seier', text: rec.bigWin.gf + '–' + rec.bigWin.ga + ' mot ' + rec.bigWin.opp + ' (år ' + rec.bigWin.year + ')' });
    return out;
  }

  // ---------- Sesongoppgjør (punkt 9) ----------

  function finalize(state) {
    var c = club(state), s = c.season, k = cfg(), d = div(c), pos = position(state);
    s.done = true;
    s.pos = pos;
    var prize = Math.round(d.prize * (pos === 1 ? 1 : pos === 2 ? 0.5 : pos === 3 ? 0.25 : 0));
    if (prize > 0) income(state, 'premier', prize);
    var before = c.div, text;
    if (pos === 1) {
      if (c.div === 4) { trophy(state, 'Seriemester', 6); stats(state).titles += 1; }
      else trophy(state, 'Vant ' + d.label, 2);
    }
    // Fase 132: gull på rad i Eliteserien gjør motstanderne sterkere neste år; et år uten tar det ned med ett.
    var runBefore = dominance(c);
    if (c.div === k.divisions.length - 1) c.titleRun = pos === 1 ? (c.titleRun || 0) + 1 : Math.max(0, (c.titleRun || 0) - 1);
    else c.titleRun = 0;
    if (dominance(c) > runBefore) log(state, 'info', '⚽ De andre lagene ruster seg etter ' + c.titleRun + ' gull på rad: +' + dominance(c) + ' lagstyrke hos motstanderne neste sesong.');
    recordsAtSeasonEnd(state, row(c, c.name), pos);
    if (c.div === 4 && pos <= k.europe.qualify) c.europeNext = true;
    if (pos <= k.up && c.div < k.divisions.length - 1) {
      c.div++;
      c.fans *= 1 + k.fans.promotion;
      stats(state).promotions += 1;
      prestigeChange(state, 3, 2);
      text = 'rykket opp til ' + div(c).label;
      Timeline.add(state, '⬆️', c.name + ' rykket opp til ' + div(c).label + '.', { big: c.div === 4 });
    } else if (pos > k.teams - k.down && c.div > 0) {
      c.div--;
      c.fans *= 1 + k.fans.relegation;
      prestigeChange(state, -2, -1);
      text = 'rykket ned til ' + div(c).label;
      Timeline.add(state, '⬇️', c.name + ' rykket ned til ' + div(c).label + '.');
    } else {
      text = 'blir i ' + d.label;
    }
    // Akademiet gir et talent (punkt 7)
    var r = rng(state, 4), chance = c.academy * k.academy.talentChance * (styleOf(c).youth || 1), talent = null;
    if (c.academy > 0 && r() < chance && c.stars.length < k.transfers.maxStars) {
      var boost = 2 + Math.floor(r() * (2 + c.academy));
      talent = { id: state.nextId++, name: playerName(r), boost: boost, wage: Math.round(boost * k.transfers.wagePerBoost * 0.3), youth: true };
      talent.age = newAge(r, true);
      talent.retire = retireAge(r, talent.age);
      talent.value = starValue(c, talent);
      c.stars.push(talent);
    }
    var retired = ageStars(state, r, talent);
    seasonReport(state, { before: before, pos: pos, prize: prize, text: text, talent: talent, retired: retired });
    c.history.push({ year: s.year, div: before, pos: pos, pts: row(c, c.name).pts, cup: s.cupOut === 'late' ? null : s.cupRound, europe: s.europe ? s.europe.pts : null });
    if (c.history.length > 40) c.history.shift();
    log(state, pos <= 3 ? 'good' : pos > k.teams - k.down ? 'bad' : 'info', '⚽ Sesongen er over: ' + c.name + ' ble nr. ' + pos + ' i ' + d.label + ' og ' + text + '.' +
      (prize ? ' Premie ' + fmt(prize) + '.' : '') + (c.europeNext ? ' Klubben skal spille i Europa neste år!' : '') +
      (talent ? ' Akademiet fant et talent: ' + talent.name + '.' : '') +
      (retired.length ? ' ' + retired.map(function (x) { return x.name; }).join(' og ') + ' la opp.' : ''));
  }

  // ---------- Fase 73: sesongrapporten ----------

  // Lages i finalize (30. november) og tas vare på i c.reports (nyeste først).
  function seasonReport(state, o) {
    var c = club(state), s = c.season, k = cfg(), me = row(c, c.name), sc = s.scorers || {};
    var top = Object.keys(sc).sort(function (a, b) { return sc[b] - sc[a]; })[0];
    var inc = sum(c.seasonMoney.inc), out = sum(c.seasonMoney.cost);
    var trophies = c.trophies.filter(function (t) { return t.year === s.year; }).map(function (t) { return t.name; });
    var moved = c.div > o.before ? 'up' : c.div < o.before ? 'down' : null;
    var rep = {
      year: s.year, day: state.day, name: c.name, div: o.before, divLabel: k.divisions[o.before].label, divNow: c.div, divNowLabel: div(c).label, moved: moved,
      pos: o.pos, pts: me.pts, w: me.w, d: me.d, l: me.l, gf: me.gf, ga: me.ga, teams: k.teams,
      top: top ? { name: top, goals: sc[top] } : null, bigWin: s.bigWin || null,
      cup: s.cupOut === 'late' ? null : s.cupRound, cupWon: s.cupRound >= k.cup.rounds, europe: s.europe ? s.europe.pts : null, europeNext: !!c.europeNext,
      europeKo: s.europe && s.europe.ko ? { round: s.europe.ko.round, won: !!s.europe.ko.won } : null, records: (s.newRecords || []).map(function (x) { return typeof x === 'string' ? x : x.text; }), boost: dominance(c),
      trophies: trophies, prize: o.prize,
      money: { inc: inc, cost: out, net: inc - out, top: topKind(c.seasonMoney.inc), account: Math.round(c.account) },
      fans: { start: s.fans0 || null, end: Math.round(c.fans), members: c.supporters && c.supporters.on ? Math.round(c.supporters.members) : 0 },
      school: c.school && c.school.on ? c.school.kids : 0,
      talent: o.talent ? o.talent.name : null, retired: o.retired.map(function (x) { return x.name; }),
      party: moved === 'up' || trophies.length > 0
    };
    c.reports.unshift(rep);
    if (c.reports.length > k.reports) c.reports.length = k.reports;
    c.seasonMoney = { inc: {}, cost: {} };
    return rep;
  }
  function topKind(o) {
    var best = null;
    Object.keys(o).forEach(function (k) { if (!best || o[k] > o[best]) best = k; });
    return best ? { kind: best, amount: o[best] } : null;
  }
  // Rapporten fra i dag som ikke er vist ennå (visningen merker den som sett i state.ui.seasonSeen).
  function reportDue(state) {
    var c = club(state), r = c && c.reports && c.reports[0];
    return r && state.day - r.day <= 1 && (!state.ui || state.ui.seasonSeen !== r.year) ? r : null;
  }
  function report(state, year) {
    var c = club(state);
    if (!c || !c.reports || !c.reports.length) return null;
    return year === undefined ? c.reports[0] : c.reports.find(function (r) { return r.year === year; }) || null;
  }

  // ---------- Fase 73: stadion hele året ----------

  function isEventMonth(state) { return cfg().events.months.indexOf(Engine.calendar(state.day).month) >= 0; }
  // Snittinntekt per arrangementsmåned for et stadiontrinn (visningen og stadiumGain).
  function eventIncomeAt(level) {
    var e = cfg().events;
    return Math.round(capacityAt(level) * e.perSeat * (1 + e.perLevel * level) * (e.fill[0] + e.fill[1]) / 2);
  }
  // Fase 131: det nye stadionet regnes som trinn arena.eventLevel.
  function eventLevel(c) { return c.arena ? cfg().arena.eventLevel : c.stadium; }
  function arenaEvents(seats) {
    var e = cfg().events;
    return Math.round(seats * e.perSeat * (1 + e.perLevel * cfg().arena.eventLevel) * (e.fill[0] + e.fill[1]) / 2);
  }
  function eventIncome(c) { return c.arena ? arenaEvents(c.arena.seats) : eventIncomeAt(c.stadium); }
  function eventsYear(c) { return eventIncome(c) * cfg().events.months.length; }
  function eventsMonthly(state) {
    var c = club(state), e = cfg().events;
    if (!isEventMonth(state) || c.building) return 0;   // ikke mens stadion bygges ut
    var r = Investments.dayNoise(state.day, 5400);
    var fill = e.fill[0] + r() * (e.fill[1] - e.fill[0]);
    var amount = Math.round(capacity(c) * e.perSeat * (1 + e.perLevel * eventLevel(c)) * fill);
    if (amount > 0) {
      income(state, 'arrangementer', amount);
      log(state, 'good', '🎤 Konserter og arrangementer på ' + (arenaName(state) || 'stadion') + ' ga ' + fmt(amount) + ' (' + Math.round(fill * 100) + ' % fullt).');
    }
    return amount;
  }

  // ---------- Fase 73: fotballskole ----------

  function schoolMonthly(c) { var k = cfg().school; return Math.round(k.monthly * (1 + k.divMult * c.div)); }
  function schoolRamp(state) {
    var c = club(state);
    if (!c || !c.school || !c.school.on) return 0;
    return Math.min(1, (state.day - c.school.since) / 30 / cfg().school.rampMonths);
  }
  function schoolProblem(state) {
    var c = club(state);
    if (!c) return 'Du eier ingen klubb';
    if (c.school.on) return null;
    if (c.account < cfg().school.start) return 'Klubbkontoen mangler ' + fmt(cfg().school.start - c.account);
    return null;
  }
  function setSchool(state, on) {
    var c = club(state), k = cfg().school;
    if (!c) return false;
    if (on) {
      if (c.school.on || schoolProblem(state)) return false;
      cost(state, 'fotballskole', k.start);
      Charity.record(state, k.cause, k.start, true);
      c.school = { on: true, since: state.day, kids: k.kids[0] };
      log(state, 'good', '⚽ ' + c.name + ' startet fotballskole for barn. ' + k.kids[0] + ' barn er påmeldt.');
      Timeline.add(state, '⚽', c.name + ' startet fotballskole for barna i byen.', { key: 'football-school' });
      return true;
    }
    if (!c.school.on) return false;
    c.school.on = false;
    log(state, 'warn', '⚽ Fotballskolen i ' + c.name + ' er lagt ned.');
    return true;
  }
  function schoolTick(state) {
    var c = club(state), k = cfg().school;
    if (!c.school.on) return;
    var pay = schoolMonthly(c), ramp = schoolRamp(state);
    cost(state, 'fotballskole', pay);
    Charity.record(state, k.cause, pay, true);   // teller som gave til lokalsamfunnet (poengsum og veldedighet)
    Marketing.changeReputation(state, k.rep * ramp);
    Personal.changeRep(state, k.leader * ramp);
    c.fans *= 1 + k.fans * ramp;
    c.school.kids = Math.round(k.kids[0] + (k.kids[1] - k.kids[0]) * ramp);
  }

  function playerName(r) {
    var k = cfg();
    return k.firstNames[Math.floor(r() * k.firstNames.length)] + ' ' + k.lastNames[Math.floor(r() * k.lastNames.length)];
  }

  // ---------- Omdømme og prestisje (punkt 16) ----------

  function trophy(state, name, rep) {
    var c = club(state);
    c.trophies.push({ name: name, year: yearOf(state.day), div: c.div });
    c.fans *= 1 + cfg().fans.trophy;
    prestigeChange(state, rep, Math.ceil(rep / 2));
  }
  function prestigeChange(state, leader, company) {
    Personal.changeRep(state, leader);
    Marketing.changeReputation(state, company);
  }
  // Varig prestisje (brukes i Personal.prestige): divisjonen og trofeene.
  function prestige(state) {
    var c = club(state);
    if (!c) return 0;
    return Math.min(cfg().prestigeMax, c.div * 0.8 + c.trophies.length * 0.5);
  }

  // ---------- Penger og konto (punkt 12, 15 og 24) ----------

  function income(state, kind, amount) {
    var c = club(state);
    amount = Math.round(amount);
    c.account += amount;
    c.inc[kind] = (c.inc[kind] || 0) + amount;
    c.seasonMoney.inc[kind] = (c.seasonMoney.inc[kind] || 0) + amount;   // fase 73
  }
  function cost(state, kind, amount) {
    var c = club(state);
    amount = Math.round(amount);
    c.account -= amount;
    c.cost[kind] = (c.cost[kind] || 0) + amount;
    c.seasonMoney.cost[kind] = (c.seasonMoney.cost[kind] || 0) + amount;   // fase 73
  }
  function wages(c) { return c.stars.reduce(function (s, x) { return s + x.wage; }, 0); }
  function upkeep(c) { return Math.round(capacity(c) * (c.arena ? cfg().arena.upkeep : cfg().stadium.upkeep)); }
  function academyMonthly(c) { return c.academy * cfg().academy.monthly; }
  // Trofeene selger drakter, men høyst +50 % (fase 35: før vokste det uten tak).
  function merch(c) { return Math.round(c.fans * cfg().fans.merch * (1 + Math.min(0.5, 0.1 * c.trophies.length))); }

  // Faste tall per måned (uten kamper og premier), til visningen og månedsoppgjøret.
  // Fase 35: verdikjeden (punkt 19). 0–1 for hvor sterk koblingen er (medieselskap → TV, klesmerke → drakter).
  function groupLink(state, sector) {
    var s = Group.chainStrength(state, { from: sector });
    if (state.industry === sector) s += cfg().group.homeIndustry;
    return Math.min(1, s);
  }
  function facilityMonthly(c) {
    var f = cfg().facilities;
    return Object.keys(f).reduce(function (s, id) { return s + ((c.fac && c.fac[id]) || 0) * f[id].monthly; }, 0);
  }
  function namingFee(c) { return Math.round(div(c).shirtFee * cfg().naming.feeMult * (c.arena ? cfg().arena.naming : 1)); }   // fase 131: mer verdt på nytt stadion
  function monthlyPlan(state) {
    var c = club(state), d = div(c), g = cfg().group, sp = cfg().supporters, on = c.supporters && c.supporters.on;
    var baseMerch = Math.round(merch(c) * (1 + sp.merch * memberShare(c)));
    var group = { tv: Math.round(d.tv * g.tv * groupLink(state, 'media')), drakter: Math.round(baseMerch * g.merch * groupLink(state, 'klesmerke')) };
    var inc = { tv: d.tv + group.tv, drakter: baseMerch + group.drakter, sponsor: c.shirt ? d.shirtFee : 0, navnerett: c.naming ? namingFee(c) : 0,
      medlemmer: on ? Math.round(c.supporters.members * sp.fee) : 0 };
    var out = { spillere: c.budget + wages(c), trener: c.coach ? c.coach.salary : 0, akademi: academyMonthly(c), stadion: upkeep(c),
      anlegg: facilityMonthly(c), supporterklubb: on ? sp.monthly : 0, fotballskole: c.school && c.school.on ? schoolMonthly(c) : 0 };
    var sum = function (o) { return Object.keys(o).reduce(function (s, k) { return s + o[k]; }, 0); };
    return { income: inc, cost: out, net: sum(inc) - sum(out), group: group };
  }

  function monthly(state) {
    var c = club(state), plan = monthlyPlan(state);
    // Draktsponsor (punkt 18): selskapet ditt betaler klubben.
    if (c.shirt && state.money >= plan.income.sponsor) {
      state.money -= plan.income.sponsor;
      Engine.addCost(state, plan.income.sponsor, 'markedsforing');
    } else plan.income.sponsor = 0;
    // Navnerett (fase 35): selskapet betaler for navnet på stadion.
    if (c.naming && !namingOwner(state)) c.naming = null;
    if (c.naming && state.money >= plan.income.navnerett) {
      state.money -= plan.income.navnerett;
      Engine.addCost(state, plan.income.navnerett, 'markedsforing');
    } else plan.income.navnerett = 0;
    Object.keys(plan.income).forEach(function (k) { if (plan.income[k]) income(state, k, plan.income[k]); });
    Object.keys(plan.cost).forEach(function (k) { if (plan.cost[k] && k !== 'fotballskole') cost(state, k, plan.cost[k]); });
    schoolTick(state);     // fase 73
    eventsMonthly(state);  // fase 73: konserter utenom sesongen
    var inc = sum(c.inc), out = sum(c.cost);
    c.lastMonth = { income: inc, cost: out, net: inc - out, inc: c.inc, costs: c.cost, day: state.day };
    // Fase 35: tall per måned til minigrafene i visningen (de siste 24).
    c.hist.push({ pos: position(state) || 0, str: Math.round(strength(state)), fans: Math.round(c.fans), account: Math.round(c.account) });
    if (c.hist.length > 24) c.hist.shift();
    c.inc = {}; c.cost = {};
    if (c.chair) c.fans *= 1.005;
    c.fans *= 1 + cfg().supporters.fans * memberShare(c);
    // Fase 35: hver divisjon har et tak for supporterbasen. Over taket trekkes den tilbake (40 % av det som er over, hver måned).
    var cap = div(c).fanCap || Infinity;
    if (c.fans > cap) c.fans = cap + (c.fans - cap) * 0.6;
    // Underskudd dekkes av eieren (punkt 15)
    if (c.account < 0) {
      var need = -c.account, take = Math.max(0, Math.min(need, state.personalWealth));
      if (take > 0) {
        Wallet.spend(state, take, 'fotball');
        c.account += take;
        c.covered = (c.covered || 0) + take;
        log(state, 'warn', '⚽ Klubbkontoen gikk tom. Du dekket ' + fmt(take) + ' fra egen formue.');
      }
      if (c.account < 0) {
        c.budget = Math.max(cfg().budget.min, Math.round(c.budget / 2 / cfg().budget.step) * cfg().budget.step);
        log(state, 'bad', '⚽ ' + c.name + ' har ikke penger til lønningene. Spillerbudsjettet er halvert til ' + fmt(c.budget) + '.');
      }
    }
    coachMarket(state);
  }
  function sum(o) { return Object.keys(o).reduce(function (s, k) { return s + o[k]; }, 0); }

  function deposit(state, amount) {
    var c = club(state);
    amount = Math.round(amount === 'all' ? state.personalWealth : Number(amount));
    if (!c || !(amount > 0) || state.personalWealth < amount) return false;
    Wallet.spend(state, amount, 'fotball');
    c.account += amount;
    c.deposited = (c.deposited || 0) + amount;
    log(state, 'info', '⚽ Du satte inn ' + fmt(amount) + ' på klubbkontoen.');
    return true;
  }
  function withdraw(state, amount) {
    var c = club(state);
    amount = Math.round(amount === 'all' ? c && c.account : Number(amount));
    if (!c || !(amount > 0) || c.account < amount) return false;
    c.account -= amount;
    Wallet.add(state, amount, 'fotball');
    c.withdrawn = (c.withdrawn || 0) + amount;
    log(state, 'info', '⚽ Du tok ut ' + fmt(amount) + ' fra klubbkontoen.');
    return true;
  }

  // ---------- Trener (punkt 6) ----------

  function coachSalary(c, skill) { return Math.round(cfg().coach.salary * Math.pow(skill, 1.6) * (1 + c.div) / 1000) * 1000; }
  function refreshCoaches(state) {
    var c = club(state), k = cfg().coach, r = rng(state, 5);
    c.coaches = [];
    var used = {};
    if (c.coach) used[c.coach.name] = true;
    for (var i = 0; i < 3; i++) {
      var name = k.names[Math.floor(r() * k.names.length)];
      if (used[name]) name = k.names[(k.names.indexOf(name) + i + 1) % k.names.length];
      used[name] = true;
      var skill = Math.max(1, Math.min(5, 1 + Math.floor(r() * (2 + c.div)) + (i === 2 ? 1 : 0)));
      var style = k.styles[Math.floor(r() * k.styles.length)].id;
      c.coaches.push({ id: state.nextId++, name: name, skill: skill, style: style, salary: coachSalary(c, skill) });
    }
    c.coachesDay = state.day;
  }
  function hireCoach(state, id) {
    var c = club(state);
    var cand = c && c.coaches.find(function (x) { return x.id === Number(id); });
    if (!cand) return false;
    if (c.coach) fireCoach(state, true);
    c.coach = cand;
    c.coaches = c.coaches.filter(function (x) { return x.id !== cand.id; });
    c.streak = 0; c.asked = false;
    log(state, 'good', '⚽ ' + cand.name + ' er ny trener i ' + c.name + ' (' + styleOf(c).label.toLowerCase() + ', ' + fmt(cand.salary) + '/mnd).');
    return true;
  }
  function severance(c) { return c.coach ? c.coach.salary * cfg().coach.severance : 0; }
  function fireCoach(state, quiet) {
    var c = club(state);
    if (!c || !c.coach) return false;
    var pay = severance(c);
    cost(state, 'trener', pay);
    if (!quiet) log(state, 'info', '⚽ ' + c.coach.name + ' fikk sparken. Sluttpakken var ' + fmt(pay) + '.');
    c.coach = null;
    c.streak = 0; c.asked = false;
    return true;
  }
  // Mange tap på rad: supporterne krever ny trener.
  function coachPressure(state) {
    var c = club(state);
    if (!c.coach || c.asked || c.streak < cfg().coach.losingStreak) return;
    if (state.decisions.some(function (d) { return d.type === 'football-coach'; })) return;
    c.asked = true;
    Engine.addDecision(state, 'football-coach', {
      title: 'Supporterne vil ha ny trener',
      text: c.name + ' har tapt ' + c.streak + ' kamper på rad, og tribunene synger mot ' + c.coach.name + '.',
      choices: [
        { id: 'fire', label: 'Spark treneren (' + fmt(severance(c)) + ')', hint: 'Du må finne en ny trener selv' },
        { id: 'keep', label: 'Behold treneren', hint: 'Supporterne blir sure: færre på tribunen en stund' }
      ]
    });
  }
  function resolveCoach(state, choice) {
    var c = club(state);
    if (!c) return;
    if (choice === 'fire') fireCoach(state);
    else c.fans *= 0.95;
  }
  // Gode trenere kan bli kjøpt av andre klubber.
  function coachMarket(state) {
    var c = club(state), k = cfg().coach, r = rng(state, 6);
    if (c.coach && c.coach.skill >= 4 && (position(state) || 99) <= 3 && r() < k.poachChance) {
      var fee = c.coach.salary * 12;
      income(state, 'overganger', fee);
      log(state, 'warn', '⚽ En større klubb kjøpte treneren ' + c.coach.name + ' for ' + fmt(fee) + '. Du må finne en ny.');
      c.coach = null;
    }
    if (state.day - c.coachesDay >= k.refreshDays) refreshCoaches(state);
  }

  // ---------- Akademi og stadion (punkt 7 og 13) ----------

  function academyCost(c) { return c.academy < cfg().academy.cost.length ? cfg().academy.cost[c.academy] : null; }
  function upgradeAcademy(state) {
    var c = club(state), price = c && academyCost(c);
    if (!price || c.account < price) return false;
    c.account -= price;
    c.academy++;
    log(state, 'good', '⚽ Ungdomsakademiet i ' + c.name + ' er bygd ut til nivå ' + c.academy + '.');
    return true;
  }
  function stadiumCost(c) {
    var s = cfg().stadium;
    return c.stadium >= s.levels ? null : Math.round(s.cost * Math.pow(s.costGrowth, c.stadium) / 1000) * 1000;
  }
  function stadiumDays(c) { var s = cfg().stadium; return s.days + s.daysPer * c.stadium; }
  // Fase 57: hva neste trinn gir når tribunen er full – flere solgte billetter per hjemmekamp, og hvor lenge det tar å tjene inn.
  function stadiumGain(state) {
    var c = club(state), price = c && stadiumCost(c);
    if (!price) return null;
    var cap = capacity(c), next = capacityAt(c.stadium + 1), want = Math.round(c.fans * interest(state));
    var full = want >= cap, extra = Math.max(0, Math.min(next, want) - cap);
    var perMatch = Math.round(extra * ticketPrice(c)), events = (eventIncomeAt(c.stadium + 1) - eventIncome(c)) * cfg().events.months.length;   // fase 73: konsertene
    var perYear = perMatch * homeGames() + events;
    return { full: full, extra: extra, perMatch: perMatch, events: events, cost: price, months: perYear > 0 ? Math.ceil(price / (perYear / 12)) : null };
  }
  function buildStadium(state) {
    var c = club(state), price = c && stadiumCost(c);
    if (!price || c.building || c.account < price) return false;
    c.account -= price;
    c.building = { level: c.stadium + 1, done: state.day + stadiumDays(c), cost: price, start: state.day };
    log(state, 'info', '⚽ Utbygging av stadion startet (trinn ' + c.building.level + ' av ' + cfg().stadium.levels + ', ' + stadiumDays(c) + ' dager).');
    return true;
  }

  // ---------- Fase 131: nytt stadion (sluttprosjekt når det gamle er fullt utbygd) ----------

  function arenaSize(seats) { return cfg().arena.sizes.find(function (x) { return x.seats === Number(seats); }) || null; }
  function arenaDefaultName(c) { return 'Nye ' + String(c.name).replace(/\s+(IL|FK|SK|BK|IF)$/, '') + ' stadion'; }
  // Grunnen til at det nye stadionet ikke kan startes (null = kan).
  function arenaProblem(state, seats) {
    var c = club(state);
    if (!c) return 'Du eier ingen klubb';
    if (c.arena) return 'Klubben har alt bygd nytt stadion';
    if (c.arenaBuild) return 'Det nye stadionet bygges nå';
    var lv = cfg().stadium.levels;
    if (c.stadium < lv) return 'Bygg ut det gamle stadionet først (trinn ' + c.stadium + ' av ' + lv + ')';
    if (c.building) return 'Det gamle stadionet bygges ut nå';
    var z = arenaSize(seats);
    if (!z) return 'Ukjent størrelse';
    if (c.account < z.cost) return 'Mangler ' + Endgame.fmt(z.cost - c.account) + ' på klubbkontoen';
    return null;
  }
  // Hva det nye stadionet gir i året med dagens supportere: billetter (fulle hjemmekamper), konserter og navnerett, minus vedlikehold.
  function arenaPlan(state, seats) {
    var c = club(state), z = arenaSize(seats);
    if (!c || !z) return null;
    var a = cfg().arena, want = Math.round(c.fans * interest(state)), oldCap = capacityAt(cfg().stadium.levels);
    var oldTicket = div(c).ticket, newTicket = Math.round(oldTicket * a.ticket);
    var oldCrowd = Math.min(oldCap, want), newCrowd = Math.min(z.seats, want);
    var tickets = (newCrowd * newTicket - oldCrowd * oldTicket) * homeGames();
    var events = (arenaEvents(z.seats) - eventIncomeAt(cfg().stadium.levels)) * cfg().events.months.length;
    var naming = c.naming ? namingFee(c) * (a.naming - 1) * 12 : 0;
    var upkeepYear = (z.seats * a.upkeep - oldCap * cfg().stadium.upkeep) * 12;
    var perYear = tickets + events + naming - upkeepYear;
    return { seats: z.seats, cost: z.cost, days: z.days, crowd: newCrowd, want: want, tickets: tickets, events: events, naming: naming, upkeep: upkeepYear,
      perYear: perYear, years: perYear > 0 ? Math.round(z.cost / perYear * 10) / 10 : null, problem: arenaProblem(state, seats) };
  }
  function buildArena(state, seats, name) {
    var c = club(state), z = arenaSize(seats);
    if (arenaProblem(state, seats)) return false;
    c.account -= z.cost;
    c.arenaBuild = { seats: z.seats, cost: z.cost, start: state.day, done: state.day + z.days, name: String(name || '').trim().slice(0, 40) || arenaDefaultName(c) };
    log(state, 'info', '🏗️ Byggingen av ' + c.arenaBuild.name + ' er i gang: ' + Engine.num(z.seats) + ' plasser for ' + fmt(z.cost) + ', ferdig om ' + z.days + ' dager.');
    Timeline.add(state, '🏗️', c.name + ' begynte å bygge ' + c.arenaBuild.name + ' med ' + Engine.num(z.seats) + ' plasser.', { key: 'football-arena-start' });
    return true;
  }
  function arenaProgress(state) {
    var c = club(state), b = c && c.arenaBuild;
    if (!b) return null;
    return { pct: Math.min(99, Math.floor((state.day - b.start) / Math.max(1, b.done - b.start) * 100)), daysLeft: Math.max(0, b.done - state.day), seats: b.seats, name: b.name, done: b.done };
  }
  function arenaTick(state) {
    var c = club(state), b = c && c.arenaBuild;
    if (!b || state.day < b.done) return;
    c.arena = { seats: b.seats, name: b.name, day: state.day, cost: b.cost };
    c.arenaBuild = null;
    log(state, 'good', '🏟️ ' + b.name + ' er ferdig: plass til ' + Engine.num(b.seats) + ' tilskuere.');
    Timeline.add(state, '🏟️', c.name + ' flyttet inn på ' + (arenaName(state) || b.name) + ' med ' + Engine.num(b.seats) + ' plasser.', { key: 'football-arena', big: true });
  }

  // ---------- Fase 35: treningsanlegg og medisinsk senter (punkt 8 og 12) ----------

  function facilityCost(c, id) {
    var f = cfg().facilities[id], lvl = c.fac[id] || 0;
    return f && lvl < f.cost.length ? f.cost[lvl] : null;
  }
  function facilityDays(c, id) { var f = cfg().facilities[id]; return f.days + f.daysPer * (c.fac[id] || 0); }
  function buildFacility(state, id) {
    var c = club(state), f = cfg().facilities[id];
    if (!c || !f || c.facBuild) return false;
    var price = facilityCost(c, id);
    if (!price || c.account < price) return false;
    c.account -= price;
    c.facBuild = { id: id, level: (c.fac[id] || 0) + 1, done: state.day + facilityDays(c, id), cost: price, start: state.day };
    log(state, 'info', '⚽ ' + f.label + ' bygges ut til nivå ' + c.facBuild.level + ' (' + facilityDays(c, id) + ' dager).');
    return true;
  }

  // ---------- Overganger (punkt 14) ----------

  function windowOpen(state) { return cfg().transfers.months.indexOf(Engine.calendar(state.day).month) >= 0; }
  function starValue(c, x) { return Math.round(x.boost * cfg().transfers.pricePerBoost * (1 + c.div) * (x.youth ? 1.2 : 1) * ageFactor(x) / 1000) * 1000; }
  function refreshMarket(state) {
    var c = club(state), k = cfg().transfers, r = rng(state, 7);
    c.market = [];
    for (var i = 0; i < k.offers; i++) {
      var boost = k.boost[0] + Math.floor(r() * (k.boost[1] - k.boost[0] + 1));
      var x = { id: state.nextId++, name: playerName(r), boost: boost, wage: Math.round(boost * k.wagePerBoost * (1 + c.div)) };
      x.age = newAge(r);
      x.retire = retireAge(r, x.age);
      x.price = Math.round(starValue(c, x) * (1.1 + r() * 0.4) / 1000) * 1000;
      c.market.push(x);
    }
    c.marketMonth = Engine.calendar(state.day).year * 12 + Engine.calendar(state.day).month;
  }
  // Fase 57: hvorfor et kjøp eller salg ikke går, og når neste vindu åpner.
  function nextWindow(state) {
    var m = Engine.calendar(state.day).month, months = cfg().transfers.months, names = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli',
      'august', 'september', 'oktober', 'november', 'desember'];
    for (var i = 1; i <= 12; i++) { var n = (m + i) % 12; if (months.indexOf(n) >= 0) return names[n]; }
    return names[months[0]];
  }
  function buyStarProblem(state, id) {
    var c = club(state), k = cfg().transfers;
    var x = c && c.market.find(function (m) { return m.id === Number(id); });
    if (!x) return 'Spilleren er ikke til salgs lenger';
    if (!windowOpen(state)) return 'Overgangsvinduet er stengt. Det åpner i ' + nextWindow(state);
    if (c.stars.length >= k.maxStars) return 'Full tropp: høyst ' + k.maxStars + ' stjerner. Selg en først';
    if (c.account < x.price) return 'For lite på klubbkontoen. Mangler ' + fmt(x.price - c.account);
    return null;
  }
  // Fase 133: med full tropp kan et tilbud byttes mot den svakeste stjernen (lavest styrke, eldst ved likt).
  function weakestStar(c) {
    return c.stars.slice().sort(function (a, b) { return a.boost - b.boost || (b.age || 0) - (a.age || 0); })[0] || null;
  }
  function saleValue(c, x) { return Math.round(starValue(c, x) * cfg().transfers.sellShare / 1000) * 1000; }
  function swapPlan(state, id) {
    var c = club(state), k = cfg().transfers;
    var x = c && c.market.find(function (m) { return m.id === Number(id); });
    if (!x || c.stars.length < k.maxStars) return null;
    var out = weakestStar(c), sale = saleValue(c, out), net = x.price - sale;
    var problem = !windowOpen(state) ? 'Overgangsvinduet er stengt. Det åpner i ' + nextWindow(state) :
      c.account < net ? 'For lite på klubbkontoen. Mangler ' + fmt(net - c.account) : null;
    return { out: out, star: x, gain: x.boost - out.boost, sale: sale, net: net, problem: problem };
  }
  function swapStar(state, id) {
    var p = swapPlan(state, id);
    if (!p || p.problem) return false;
    if (!sellStar(state, p.out.id)) return false;
    return buyStar(state, id);
  }
  function sellStarProblem(state) {
    return windowOpen(state) ? null : 'Overgangsvinduet er stengt. Det åpner i ' + nextWindow(state);
  }
  function marketNote(state) {
    var c = club(state);
    if (!c || c.market.length) return '';
    return windowOpen(state) ? 'Alle spillerne er solgt. Nye spillere kommer i ' + nextWindow(state) + '.' : 'Nye spillere kommer i ' + nextWindow(state) + ', når vinduet åpner.';
  }
  function buyStar(state, id) {
    var c = club(state);
    var x = c && c.market.find(function (m) { return m.id === Number(id); });
    if (!x || buyStarProblem(state, id)) return false;
    c.account -= x.price;
    c.market = c.market.filter(function (m) { return m !== x; });
    var star = { id: x.id, name: x.name, boost: x.boost, wage: x.wage, paid: x.price, age: x.age, retire: x.retire };
    star.value = starValue(c, star);
    c.stars.push(star);
    log(state, 'good', '⚽ ' + c.name + ' kjøpte ' + x.name + ' for ' + fmt(x.price) + ' (+' + x.boost + ' lagstyrke, ' + fmt(x.wage) + '/mnd).');
    return true;
  }
  function sellStar(state, id) {
    var c = club(state);
    var x = c && c.stars.find(function (m) { return m.id === Number(id); });
    if (!x || sellStarProblem(state)) return false;
    var value = saleValue(c, x);
    c.stars = c.stars.filter(function (m) { return m !== x; });
    income(state, 'overganger', value);
    log(state, 'good', '⚽ ' + x.name + ' ble solgt for ' + fmt(value) + '.');
    return true;
  }

  // ---------- Draktreklame og styreleder (punkt 18 og 20) ----------

  // Hvor mye flere kunder draktreklamen gir (0,02–0,15).
  function exposure(state) {
    var c = club(state);
    return c ? Math.min(0.15, 0.02 + 0.02 * c.div + c.fans / 100000 * 0.05) : 0;
  }
  // Fase 133: hva draktreklamen (eller navneretten, mult = naming.exposure) gir selskapet i ekstra fortjeneste per måned.
  // Hjemmebedriften: flere kunder (homeFactor) på salget forrige måned × marginen. Datterselskap: halv effekt på omsetningen × marginen.
  function sponsorGain(state, target, mult) {
    var e = exposure(state) * (mult || 1);
    if (!e) return 0;
    if (target === 'home') {
      // Flere kunder om dagen, men høyst det det er kapasitet til, ganger fortjenesten per salg.
      var biz = state.business, demand = Engine.expectedDemand(state);
      var room = Math.max(0, Engine.capacity(state) + (biz.stock || 0) - demand);
      var extra = Math.min(Engine.walkInDemand(state) * e, room);
      return Math.round(extra * Math.max(0, (biz.price || 0) - (Engine.unitCost(state) || 0)) * Config.monthLength);
    }
    var sub = state.subsidiaries.find(function (s) { return String(s.id) === String(target); });
    if (!sub) return 0;
    var ex = Group.expected(state, sub);
    return Math.round(Math.max(0, ex.revenue) * Config.monthLength * e * 0.5 * Math.max(0, 1 - Group.varCostRate(state, sub)));
  }
  // Alle selskapene som kan ha reklamen, sortert etter gevinsten (størst først).
  function sponsorOptions(state, mult) {
    var list = [{ id: 'home', name: state.business.name, home: true, gain: sponsorGain(state, 'home', mult) }];
    state.subsidiaries.forEach(function (s) { list.push({ id: String(s.id), name: s.name, gain: sponsorGain(state, String(s.id), mult) }); });
    return list.sort(function (a, b) { return b.gain - a.gain || (a.home ? -1 : b.home ? 1 : 0); });
  }

  // Fase 133: trofeene samlet med antall. Fire divisjonstitler (4.–1. divisjon) blir «alle fire divisjonene».
  var TROPHY_LABELS = { 'Vant Europa': 'Europamester', 'Vant Europa-gruppa': 'Europa-gruppa', 'Seriemester': 'Seriemester', 'Cupmester': 'Cupmester' };
  var TROPHY_ORDER = ['Vant Europa', 'Seriemester', 'Cupmester', 'Vant Europa-gruppa'];
  function trophySummary(c) {
    var groups = {}, k = cfg();
    (c.trophies || []).forEach(function (t) {
      var g = groups[t.name] = groups[t.name] || { name: t.name, label: TROPHY_LABELS[t.name] || t.name.replace(/^Vant /, ''), count: 0, years: [] };
      g.count++; g.years.push(t.year);
    });
    var lower = k.divisions.slice(0, -1).map(function (d) { return 'Vant ' + d.label; });
    var allLower = lower.every(function (n) { return groups[n]; });
    var list = Object.keys(groups).map(function (n) { return groups[n]; });
    if (allLower) {
      list = list.filter(function (g) { return lower.indexOf(g.name) < 0; });
      list.push({ name: 'divisions', label: 'alle fire divisjonene', count: 1, years: [], all: true });
    }
    var rank = function (g) { var i = TROPHY_ORDER.indexOf(g.name); return i < 0 ? 10 + lower.indexOf(g.name) : i; };
    list.sort(function (a, b) { return rank(a) - rank(b); });
    return { list: list, total: (c.trophies || []).length,
      text: list.map(function (g) { return g.label + (g.count > 1 ? ' ×' + g.count : ''); }).join(', ') };
  }
  function setShirt(state, target) {
    var c = club(state);
    if (!c) return false;
    if (target && target !== 'home' && !state.subsidiaries.some(function (s) { return String(s.id) === String(target); })) return false;
    c.shirt = target ? String(target) : null;
    return true;
  }
  // Draktreklame og navnerett (fase 35) på samme selskap legges sammen.
  function exposureFor(state, target) {
    var c = state.football;
    if (!c) return 0;
    return (c.shirt === target ? exposure(state) : 0) + (c.naming === target ? exposure(state) * cfg().naming.exposure : 0);
  }
  function homeFactor(state) { return 1 + exposureFor(state, 'home'); }
  function subFactor(state, sub) { return 1 + exposureFor(state, String(sub.id)) * 0.5; }

  // ---------- Fase 35: navnerett til stadion (punkt 18) ----------

  function namingOwner(state) {
    var c = club(state);
    if (!c || !c.naming) return null;
    if (c.naming === 'home') return state.business.name;
    var sub = state.subsidiaries.find(function (s) { return String(s.id) === c.naming; });
    return sub ? sub.name : null;
  }
  function arenaName(state) {
    var n = namingOwner(state), c = club(state);
    if (n) return n + ' Arena';
    return c && c.arena ? c.arena.name : null;   // fase 131: det nye stadionet har sitt eget navn uten navnerett
  }
  function setNaming(state, target) {
    var c = club(state);
    if (!c) return false;
    if (target && target !== 'home' && !state.subsidiaries.some(function (s) { return String(s.id) === String(target); })) return false;
    c.naming = target ? String(target) : null;
    if (c.naming) log(state, 'good', '🏟️ Stadion heter nå ' + arenaName(state) + '.');
    return true;
  }
  function chairCandidates(state) {
    return Personal.adultChildren(state).filter(function (ch) { return cfg().chairTraits.indexOf(ch.trait) >= 0; });
  }
  function chair(state) {
    var c = club(state);
    if (!c || !c.chair) return null;
    return Personal.adultChildren(state).find(function (ch) { return ch.id === c.chair && ch.name !== state.person.name; }) || null;
  }
  function setChair(state, id) {
    var c = club(state);
    if (!c) return false;
    if (!id) { c.chair = null; return true; }
    var ch = chairCandidates(state).find(function (x) { return x.id === Number(id); });
    if (!ch) return false;
    c.chair = ch.id;
    log(state, 'good', '⚽ ' + ch.name + ' er ny styreleder i ' + c.name + '.');
    return true;
  }

  // ---------- Salg (punkt 21) ----------

  function value(state) {
    var c = club(state);
    if (!c) return 0;
    var d = div(c);
    var stadium = c.stadium / cfg().stadium.levels + (c.arena ? cfg().arena.value : 0);   // fase 131
    var v = d.value * (0.7 + 0.6 * stadium) + c.fans * 200 + c.trophies.length * d.value * 0.05 +
      c.stars.reduce(function (s, x) { return s + starValue(c, x); }, 0) + c.academy * 300000 +
      (c.fac ? c.fac.training * 400000 + c.fac.medical * 300000 : 0) + (c.supporters ? c.supporters.members * 300 : 0);
    return Math.round(v / 1000) * 1000;
  }
  function sell(state) {
    var c = club(state);
    if (!c) return false;
    var v = value(state), payout = v + Math.max(0, c.account);
    Wallet.add(state, payout, 'fotball');
    stats(state).sold += 1;
    log(state, 'good', '⚽ Du solgte ' + c.name + ' for ' + fmt(v) + (c.account > 0 ? ' og tok med deg ' + fmt(c.account) + ' fra klubbkontoen' : '') + '.');
    Timeline.add(state, '⚽', state.person.name + ' solgte ' + c.name + ' for ' + fmt(v) + '.');
    state.football = null;
    return true;
  }
  function netWorth(state) { var c = club(state); return c ? value(state) + c.account : 0; }

  // ---------- Hver dag ----------

  function tick(state) {
    var c = club(state);
    if (!c) return;
    var y = yearOf(state.day);
    if (!c.season || c.season.year !== y) newSeason(state);
    var s = c.season;
    if (c.building && state.day >= c.building.done) {
      c.stadium = c.building.level;
      c.building = null;
      log(state, 'good', '🏟️ Stadion er bygd ut: plass til ' + Engine.num(capacity(c)) + ' tilskuere.');
      if (c.stadium === cfg().stadium.levels) Timeline.add(state, '🏟️', c.name + ' har bygd ferdig storstadion.', { key: 'football-stadium' });
    }
    arenaTick(state);   // fase 131
    if (c.facBuild && state.day >= c.facBuild.done) {
      var fb = c.facBuild, fl = cfg().facilities[fb.id];
      c.fac[fb.id] = fb.level;
      c.facBuild = null;
      log(state, 'good', '⚽ ' + fl.label + ' er ferdig bygd ut til nivå ' + fb.level + '.');
    }
    heal(state);
    supportersTick(state);
    // Laget nærmer seg målet en gang i uka (budsjettendringer tar tid). Treningsanlegget gjør det raskere.
    if (state.day % 7 === 0) c.str += (target(state) - c.str) * cfg().strength.adjust * (1 + cfg().facilities.training.adjust * c.fac.training);
    if (!s.done) {
      if (s.round < s.rounds && isSunday(state.day) && doy(state.day) >= cfg().seasonStart) leagueRound(state, false);
      else if (cupDue(state)) cupRound(state);
      else if (europeDue(state)) europeMatch(state);
      else if (koDue(state)) koMatch(state);   // fase 132
      if (doy(state.day) >= cfg().seasonEnd && club(state)) finalize(state);
    }
    if (!club(state)) return;
    var cal = Engine.calendar(state.day), mk = cal.year * 12 + cal.month;
    if (windowOpen(state) && c.marketMonth !== mk) refreshMarket(state);
    if (!windowOpen(state) && c.market.length) c.market = [];
    if (state.day % Config.monthLength === 0) monthly(state);
  }

  return {
    ensure: ensure, stats: stats, owned: owned, club: club, offers: offers, price: price, buyProblem: buyProblem, buy: buy, sponsorShare: sponsorShare,
    capacity: capacity, capacityAt: capacityAt, parts: parts, target: target, strength: strength, attDef: attDef, setBudget: setBudget,
    budgetStrength: budgetStrength, play: play, position: position, sorted: sorted, nextMatch: nextMatch, attendance: attendance,
    prestige: prestige, monthlyPlan: monthlyPlan, deposit: deposit, withdraw: withdraw, styleOf: styleOf,
    refreshCoaches: refreshCoaches, hireCoach: hireCoach, fireCoach: fireCoach, severance: severance, resolveCoach: resolveCoach,
    academyCost: academyCost, upgradeAcademy: upgradeAcademy, stadiumCost: stadiumCost, stadiumDays: stadiumDays, buildStadium: buildStadium,
    swapPlan: swapPlan, swapStar: swapStar, weakestStar: weakestStar, sponsorGain: sponsorGain, sponsorOptions: sponsorOptions, trophySummary: trophySummary,
    dominance: dominance, records: records, recordList: recordList, recordsAfterMatch: recordsAfterMatch, koMatch: koMatch, koDue: koDue,
    arenaProblem: arenaProblem, arenaPlan: arenaPlan, buildArena: buildArena, arenaProgress: arenaProgress, arenaDefaultName: arenaDefaultName, ticketPrice: ticketPrice,
    windowOpen: windowOpen, starValue: starValue, nextWindow: nextWindow, buyStarProblem: buyStarProblem, sellStarProblem: sellStarProblem,
    marketNote: marketNote, stadiumGain: stadiumGain, refreshMarket: refreshMarket, buyStar: buyStar, sellStar: sellStar,
    exposure: exposure, setShirt: setShirt, homeFactor: homeFactor, subFactor: subFactor, chairCandidates: chairCandidates, chair: chair, setChair: setChair,
    value: value, sell: sell, netWorth: netWorth, tick: tick, finalize: finalize, newSeason: newSeason, leagueRound: leagueRound,
    // Fase 35
    injuryLoss: injuryLoss, seasonsLeft: seasonsLeft, ageFactor: ageFactor, fixtures: fixtures, facilityCost: facilityCost, facilityDays: facilityDays,
    buildFacility: buildFacility, seasonTicketPrice: seasonTicketPrice, seasonTicketDemand: seasonTicketDemand, memberShare: memberShare,
    setSupporters: setSupporters, setNaming: setNaming, arenaName: arenaName, namingFee: namingFee, groupLink: groupLink, exposureFor: exposureFor,
    upgrade: upgrade,
    // Fase 73
    monthly: monthly, seasonReport: seasonReport, reportDue: reportDue, report: report, isEventMonth: isEventMonth, eventIncome: eventIncome, eventIncomeAt: eventIncomeAt,
    eventsYear: eventsYear, schoolMonthly: schoolMonthly, schoolRamp: schoolRamp, schoolProblem: schoolProblem, setSchool: setSchool
  };
})();
// Fase 144: faktorene modulen melder inn (Engine.addFactor)
Engine.addFactor('demand', 'football', Football.homeFactor, { order: 120, label: 'Reklame på drakta' });   // fase 33
Engine.addFactor('subRevenue', 'football', Football.subFactor, { order: 110, label: 'Reklame på drakta' });
