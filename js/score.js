// Poengsum for et dynasti. Ren logikk: regnes ut fra state, og brukes på sluttskjermen,
// i statistikken og i dynastitavlen (som Save lagrer).
var Score = (function () {
  function cfg() { return Config.score; }

  // Poeng delt opp, så spilleren ser hvor de kommer fra.
  function calc(state) {
    var c = cfg();
    var worth = Math.max(0, Personal.netWorth(state));
    var years = Math.floor(state.day / (Config.monthLength * 12));
    var generations = state.person.generation;
    var achievements = Object.keys(state.achievements).length;
    var parts = [
      { id: 'worth', label: 'Familiens formue', detail: Engine.formatMoney(worth), points: Math.round(worth / c.krPerPoint) },
      { id: 'achievements', label: 'Prestasjoner', detail: achievements + ' stk', points: achievements * c.perAchievement },
      { id: 'generations', label: 'Generasjoner', detail: generations + (generations === 1 ? ' generasjon' : ' generasjoner'),
        points: (generations - 1) * c.perGeneration },
      { id: 'years', label: 'År i drift', detail: years + ' år', points: years * c.perYear }
    ];
    var legacy = typeof Charity !== 'undefined' ? Charity.legacy(state) : 0;   // fase 30: gitt bort og stiftelsen
    if (legacy > 0) {
      var f = state.charity.foundation;
      parts.push({ id: 'charity', label: 'Veldedighet', detail: Engine.formatMoney(state.charity.given) + ' gitt bort' + (f ? ' · ' + f.name : ''),
        points: Math.round(legacy / c.krPerPoint) });
    }
    var spaceDone = Space.founded(state) ? Space.doneVersions(state).length : 0;   // fase 38: en Mars-ferd teller når den er fram
    var moon = spaceDone && SpaceBiz.baseDone(state);   // fase 22: månebasen teller som en versjon til
    var town = spaceDone && Frontier.cityDone(state);   // fase 38: månebyen teller som en til
    if (spaceDone) parts.push({ id: 'space', label: 'Romfart', detail: spaceDone + ' av ' + Space.versions().length + ' versjoner' +
      (town ? ' · månebyen ' + state.space.frontier.city.name : moon ? ' · månebase' : ''),
      points: (spaceDone + (moon ? 1 : 0) + (town ? 1 : 0)) * (c.perSpaceVersion || 0) });
    var mars = Mars.subs(state);   // fase 107: selskapene på Mars
    if (mars.length) {
      var lv = mars.reduce(function (s, x) { return s + x.level; }, 0);
      parts.push({ id: 'mars', label: 'Mars', detail: mars.length + (mars.length === 1 ? ' selskap' : ' selskaper') + ', nivå ' + lv + ' i alt', points: lv * (c.perMarsLevel || 0) });
    }
    var base = parts.reduce(function (s, p) { return s + p.points; }, 0);
    var mult = state.gameOver ? (c.endMultiplier[state.gameOverKind] || 1) : 1;
    if (mult !== 1) {
      parts.push({ id: 'end', label: endLabel(state.gameOverKind), detail: (mult > 1 ? '+' : '−') + Math.round(Math.abs(mult - 1) * 100) + ' %',
        points: Math.round(base * (mult - 1)) });
    }
    return { total: Math.round(base * mult), parts: parts };
  }

  // Fase 53: poengsummen hvis spillet sluttet nå på denne måten (extraWorth: penger familien får, f.eks. ved salg).
  // Endrer ingenting i state (feltene settes tilbake).
  function endPreview(state, kind, extraWorth) {
    var keep = { over: state.gameOver, kind: state.gameOverKind, wealth: state.personalWealth };
    try {
      state.gameOver = true;
      state.gameOverKind = kind;
      state.personalWealth += extraWorth || 0;
      return calc(state).total;
    } finally {
      state.gameOver = keep.over;
      state.gameOverKind = keep.kind;
      state.personalWealth = keep.wealth;
    }
  }

  function endLabel(kind) {
    return { bankrupt: 'Konkurs', fired: 'Sparket', retired: 'Pensjonert med arving', sold: 'Solgt', died: 'Døde' }[kind] || 'Slutt';
  }

  // En rad i dynastitavlen.
  function entry(state, dateText) {
    var founder = state.dynasty.length ? state.dynasty[0].name : state.person.name;
    var parts = founder.trim().split(/\s+/);
    return {
      score: calc(state).total,
      family: 'Familien ' + parts[parts.length - 1],
      business: state.business.name,
      industry: Engine.industry(state).label,
      years: Math.floor(state.day / (Config.monthLength * 12)),
      generations: state.person.generation,
      kind: state.gameOverKind || null,
      ending: state.gameOverKind ? endLabel(state.gameOverKind) : 'Pågår',
      netWorth: Math.round(Personal.netWorth(state)),
      date: dateText || '',
      dev: !!(state.stats && state.stats.devUsed)
    };
  }

  // Legger en rad inn i en liste (høyest først) og returnerer { list, rank } (rank = plass, 1 er best).
  function addTo(list, row, max) {
    var out = (list || []).slice();
    out.push(row);
    out.sort(function (a, b) { return b.score - a.score; });
    var rank = out.indexOf(row) + 1;
    out = out.slice(0, max || cfg().hallSize);
    return { list: out, rank: rank <= out.length ? rank : null };
  }

  // Innholdet i dynastikortet som kan deles: nøkkeltall og generasjonene.
  function card(state) {
    var row = entry(state);
    var gens = state.dynasty.map(function (g) {
      return { generation: g.generation, name: g.name, text: g.how + ' som ' + g.age + '-åring' };
    });
    if (!state.gameOver || state.gameOverKind === 'retired') {
      gens.push({ generation: state.person.generation, name: state.person.name,
        text: state.gameOver ? 'ga stafettpinnen videre' : 'leder nå, ' + Math.floor(Personal.age(state)) + ' år' });
    }
    var markets = {};
    state.subsidiaries.forEach(function (s) { markets[s.market] = true; });
    markets.norge = true;
    return {
      title: row.family,
      subtitle: row.business + ' · ' + row.industry + (state.gameOver ? ' · ' + row.ending : ''),
      stats: [
        { label: 'Poengsum', value: Engine.num(row.score) },
        { label: 'Familiens formue', value: short(row.netWorth) },
        { label: 'År', value: String(row.years) },
        { label: 'Generasjoner', value: String(row.generations) },
        { label: 'Ansatte', value: Engine.num(Group.employeeCount(state)) },
        { label: 'Land', value: String(Object.keys(markets).length) }
      ],
      generations: gens.slice(-5),
      achievements: Object.keys(state.achievements).length + ' av ' + Focus.achievements(state).length + ' prestasjoner'   // fase 91
    };
  }

  function short(n) {
    var a = Math.abs(n);
    if (a >= 1e9) return Engine.num((Math.round(n / 1e8) / 10)) + ' mrd. kr';
    if (a >= 1e6) return Engine.num((Math.round(n / 1e5) / 10)) + ' mill. kr';
    return Engine.formatMoney(n);
  }

  // Samme innhold som tekst (til å lime inn i en melding).
  function cardText(state, link) {
    var c = card(state);
    var lines = ['🏛️ ' + c.title + ' – Konglomerat', c.subtitle, ''];
    c.stats.forEach(function (s) { lines.push(s.label + ': ' + s.value); });
    lines.push(c.achievements, '');
    c.generations.forEach(function (g) { lines.push(g.generation + '. ' + g.name + ' – ' + g.text); });
    if (link) lines.push('', 'Spill selv: ' + link);
    return lines.join('\n');
  }

  return { calc: calc, endPreview: endPreview, entry: entry, addTo: addTo, endLabel: endLabel, card: card, cardText: cardText };
})();
