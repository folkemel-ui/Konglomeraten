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
  function log(state, type, text) { Engine.inArea('privat', function () { Engine.log(state, type, text); }); }

  function ensure(state) {
    if (state.football === undefined) state.football = null;
    if (!state.footballStats) state.footballStats = { bought: 0, sold: 0, promotions: 0, cups: 0, titles: 0, europe: 0 };
    return state.football;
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
    state.personalWealth -= o.price;
    state.football = {
      id: o.id, name: o.name, div: 0, str: o.strength, fans: o.fans, stadium: o.stadium, account: o.account,
      budget: cfg().budget.start, coach: null, coaches: [], coachesDay: 0, academy: 0, stars: [], market: [],
      shirt: null, chair: null, building: null, inc: {}, cost: {}, lastMonth: null, form: [], streak: 0, asked: false,
      trophies: [], history: [], season: null, europeNext: false, boughtDay: state.day, paid: o.price, played: 0
    };
    stats(state).bought += 1;
    refreshCoaches(state);
    newSeason(state);
    log(state, 'good', '⚽ Du kjøpte ' + o.name + ' for ' + fmt(o.price) + '. Klubben spiller i ' + div(state.football).label + '.' +
      (o.sponsor && o.sponsorShare > 0 ? ' Supporterne husker sponsoravtalen og tar godt imot deg.' : ''));
    Timeline.add(state, '⚽', state.person.name + ' kjøpte fotballklubben ' + o.name + '.', { key: 'football-bought-' + stats(state).bought });
    return true;
  }

  // ---------- Lagstyrke (punkt 4 og 5) ----------

  function capacityAt(level) { var s = cfg().stadium; return Math.round(s.seats * Math.pow(s.growth, level) / 10) * 10; }
  function capacity(c) { return capacityAt(c.stadium); }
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
      chair: chair(state) ? k.chairBonus : 0
    };
    p.total = Math.min(k.strength.max, p.budget + p.coach + p.academy + p.stars + p.chair);
    return p;
  }
  function target(state) { return parts(state).total; }
  function formBonus(c) {
    return c.form.slice(-5).reduce(function (s, r) { return s + (r === 'V' ? 0.6 : r === 'T' ? -0.6 : 0); }, 0);
  }
  function strength(state) { var c = club(state); return Math.max(1, Math.min(99, c.str + formBonus(c))); }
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
    for (var i = 1; i < k.teams; i++) {
      table.push({ name: teamName(state, used, r), s: Math.round(d.opp[0] + r() * (d.opp[1] - d.opp[0])), p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 });
    }
    c.season = { year: yearOf(state.day), div: c.div, table: table, round: 0, rounds: (k.teams - 1) * 2, cupRound: 0, cupOut: false,
      europe: c.europeNext ? { played: 0, pts: 0, results: [] } : null, done: false, results: [] };
    c.europeNext = false;
    if (c.season.europe) stats(state).europe += 1;
    var today = doy(state.day);
    if (today > k.cup.start) c.season.cupOut = 'late';   // kjøpt etter at cupen startet
    if (today >= k.seasonEnd) { c.season.done = true; return; }
    // Søndager med seriekamp som allerede er passert i år
    var first = firstSunday(state.day);
    for (var day = first; day < state.day && c.season.round < c.season.rounds; day += 7) leagueRound(state, true, day);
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
    return { name: o.team.name, home: o.home, day: day, strength: o.team.s };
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
    afterMatch(state, res, o.home, mine, theirs, o.team.name, 'Serien');
  }

  // Felles for alle kamper: form, supportere, billetter og reiser.
  function afterMatch(state, res, home, gf, ga, opp, kind, ticketMult) {
    var c = club(state), k = cfg(), d = div(c);
    c.played++;
    c.form.push(res);
    if (c.form.length > 10) c.form.shift();
    var pts = res === 'V' ? 3 : res === 'U' ? 1 : 0;
    c.fans = Math.max(100, c.fans * (1 + k.fans.perPoint * (pts - 1)));
    c.streak = res === 'T' ? c.streak + 1 : 0;
    if (res !== 'T') c.asked = false;
    if (home) {
      var crowd = attendance(state);
      income(state, 'billetter', crowd * d.ticket * (ticketMult || 1));
    } else {
      cost(state, 'reiser', d.travel);
    }
    var pos = position(state);
    log(state, res === 'V' ? 'good' : res === 'T' ? 'bad' : 'info', '⚽ ' + kind + ': ' + (home ? c.name + ' – ' + opp : opp + ' – ' + c.name) + ' ' +
      (home ? gf + '–' + ga : ga + '–' + gf) + ' (' + (res === 'V' ? 'seier' : res === 'U' ? 'uavgjort' : 'tap') + (kind === 'Serien' && pos ? ', ' + pos + '. plass' : '') + ').');
    coachPressure(state);
  }

  function interest(state) {
    var c = club(state), k = cfg().fans, pos = position(state) || 7;
    var i = 0.55 + formBonus(c) * 0.05 + 0.25 * (1 - (pos - 1) / (cfg().teams - 1));
    return Math.max(k.interest[0], Math.min(k.interest[1], i));
  }
  function attendance(state) { var c = club(state); return Math.round(Math.min(capacity(c), c.fans * interest(state))); }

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
    afterMatch(state, res, home && !final, mine, theirs, name + (mine === theirs ? ' (straffer)' : ''), 'Cupen, ' + label.toLowerCase());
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
      talent.value = starValue(c, talent);
      c.stars.push(talent);
    }
    c.history.push({ year: s.year, div: before, pos: pos, pts: row(c, c.name).pts, cup: s.cupOut === 'late' ? null : s.cupRound, europe: s.europe ? s.europe.pts : null });
    if (c.history.length > 40) c.history.shift();
    log(state, pos <= 3 ? 'good' : pos > k.teams - k.down ? 'bad' : 'info', '⚽ Sesongen er over: ' + c.name + ' ble nr. ' + pos + ' i ' + d.label + ' og ' + text + '.' +
      (prize ? ' Premie ' + fmt(prize) + '.' : '') + (c.europeNext ? ' Klubben skal spille i Europa neste år!' : '') +
      (talent ? ' Akademiet fant et talent: ' + talent.name + '.' : ''));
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
  }
  function cost(state, kind, amount) {
    var c = club(state);
    amount = Math.round(amount);
    c.account -= amount;
    c.cost[kind] = (c.cost[kind] || 0) + amount;
  }
  function wages(c) { return c.stars.reduce(function (s, x) { return s + x.wage; }, 0); }
  function upkeep(c) { return Math.round(capacity(c) * cfg().stadium.upkeep); }
  function academyMonthly(c) { return c.academy * cfg().academy.monthly; }
  function merch(c) { return Math.round(c.fans * cfg().fans.merch * (1 + 0.1 * c.trophies.length)); }

  // Faste tall per måned (uten kamper og premier), til visningen og månedsoppgjøret.
  function monthlyPlan(state) {
    var c = club(state), d = div(c);
    var inc = { tv: d.tv, drakter: merch(c), sponsor: c.shirt ? d.shirtFee : 0 };
    var out = { spillere: c.budget + wages(c), trener: c.coach ? c.coach.salary : 0, akademi: academyMonthly(c), stadion: upkeep(c) };
    var sum = function (o) { return Object.keys(o).reduce(function (s, k) { return s + o[k]; }, 0); };
    return { income: inc, cost: out, net: sum(inc) - sum(out) };
  }

  function monthly(state) {
    var c = club(state), plan = monthlyPlan(state);
    // Draktsponsor (punkt 18): selskapet ditt betaler klubben.
    if (c.shirt && state.money >= plan.income.sponsor) {
      state.money -= plan.income.sponsor;
      Engine.addCost(state, plan.income.sponsor, 'markedsforing');
    } else plan.income.sponsor = 0;
    Object.keys(plan.income).forEach(function (k) { if (plan.income[k]) income(state, k, plan.income[k]); });
    Object.keys(plan.cost).forEach(function (k) { if (plan.cost[k]) cost(state, k, plan.cost[k]); });
    var inc = sum(c.inc), out = sum(c.cost);
    c.lastMonth = { income: inc, cost: out, net: inc - out, inc: c.inc, costs: c.cost, day: state.day };
    c.inc = {}; c.cost = {};
    if (c.chair) c.fans *= 1.005;
    // Underskudd dekkes av eieren (punkt 15)
    if (c.account < 0) {
      var need = -c.account, take = Math.max(0, Math.min(need, state.personalWealth));
      if (take > 0) {
        state.personalWealth -= take;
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
    state.personalWealth -= amount;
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
    state.personalWealth += amount;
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
  function buildStadium(state) {
    var c = club(state), price = c && stadiumCost(c);
    if (!price || c.building || c.account < price) return false;
    c.account -= price;
    c.building = { level: c.stadium + 1, done: state.day + stadiumDays(c), cost: price };
    log(state, 'info', '⚽ Utbygging av stadion startet (trinn ' + c.building.level + ' av ' + cfg().stadium.levels + ', ' + stadiumDays(c) + ' dager).');
    return true;
  }

  // ---------- Overganger (punkt 14) ----------

  function windowOpen(state) { return cfg().transfers.months.indexOf(Engine.calendar(state.day).month) >= 0; }
  function starValue(c, x) { return Math.round(x.boost * cfg().transfers.pricePerBoost * (1 + c.div) * (x.youth ? 1.2 : 1) / 1000) * 1000; }
  function refreshMarket(state) {
    var c = club(state), k = cfg().transfers, r = rng(state, 7);
    c.market = [];
    for (var i = 0; i < k.offers; i++) {
      var boost = k.boost[0] + Math.floor(r() * (k.boost[1] - k.boost[0] + 1));
      var x = { id: state.nextId++, name: playerName(r), boost: boost, wage: Math.round(boost * k.wagePerBoost * (1 + c.div)) };
      x.price = Math.round(starValue(c, x) * (1.1 + r() * 0.4) / 1000) * 1000;
      c.market.push(x);
    }
    c.marketMonth = Engine.calendar(state.day).year * 12 + Engine.calendar(state.day).month;
  }
  function buyStar(state, id) {
    var c = club(state);
    var x = c && c.market.find(function (m) { return m.id === Number(id); });
    if (!x || !windowOpen(state) || c.account < x.price || c.stars.length >= cfg().transfers.maxStars) return false;
    c.account -= x.price;
    c.market = c.market.filter(function (m) { return m !== x; });
    var star = { id: x.id, name: x.name, boost: x.boost, wage: x.wage, paid: x.price };
    star.value = starValue(c, star);
    c.stars.push(star);
    log(state, 'good', '⚽ ' + c.name + ' kjøpte ' + x.name + ' for ' + fmt(x.price) + ' (+' + x.boost + ' lagstyrke, ' + fmt(x.wage) + '/mnd).');
    return true;
  }
  function sellStar(state, id) {
    var c = club(state);
    var x = c && c.stars.find(function (m) { return m.id === Number(id); });
    if (!x || !windowOpen(state)) return false;
    var value = Math.round(starValue(c, x) * cfg().transfers.sellShare / 1000) * 1000;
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
  function setShirt(state, target) {
    var c = club(state);
    if (!c) return false;
    if (target && target !== 'home' && !state.subsidiaries.some(function (s) { return String(s.id) === String(target); })) return false;
    c.shirt = target ? String(target) : null;
    return true;
  }
  function homeFactor(state) { var c = state.football; return c && c.shirt === 'home' ? 1 + exposure(state) : 1; }
  function subFactor(state, sub) {
    var c = state.football;
    return c && c.shirt && c.shirt !== 'home' && c.shirt === String(sub.id) ? 1 + exposure(state) * 0.5 : 1;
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
    var stadium = c.stadium / cfg().stadium.levels;
    var v = d.value * (0.7 + 0.6 * stadium) + c.fans * 200 + c.trophies.length * d.value * 0.05 +
      c.stars.reduce(function (s, x) { return s + starValue(c, x); }, 0) + c.academy * 300000;
    return Math.round(v / 1000) * 1000;
  }
  function sell(state) {
    var c = club(state);
    if (!c) return false;
    var v = value(state), payout = v + Math.max(0, c.account);
    state.personalWealth += payout;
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
    // Laget nærmer seg målet en gang i uka (budsjettendringer tar tid).
    if (state.day % 7 === 0) c.str += (target(state) - c.str) * cfg().strength.adjust;
    if (!s.done) {
      if (s.round < s.rounds && isSunday(state.day) && doy(state.day) >= cfg().seasonStart) leagueRound(state, false);
      else if (cupDue(state)) cupRound(state);
      else if (europeDue(state)) europeMatch(state);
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
    windowOpen: windowOpen, starValue: starValue, refreshMarket: refreshMarket, buyStar: buyStar, sellStar: sellStar,
    exposure: exposure, setShirt: setShirt, homeFactor: homeFactor, subFactor: subFactor, chairCandidates: chairCandidates, chair: chair, setChair: setChair,
    value: value, sell: sell, netWorth: netWorth, tick: tick, finalize: finalize, newSeason: newSeason, leagueRound: leagueRound
  };
})();
