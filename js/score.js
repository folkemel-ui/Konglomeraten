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
    var base = parts.reduce(function (s, p) { return s + p.points; }, 0);
    var mult = state.gameOver ? (c.endMultiplier[state.gameOverKind] || 1) : 1;
    if (mult !== 1) {
      parts.push({ id: 'end', label: endLabel(state.gameOverKind), detail: (mult > 1 ? '+' : '−') + Math.round(Math.abs(mult - 1) * 100) + ' %',
        points: Math.round(base * (mult - 1)) });
    }
    return { total: Math.round(base * mult), parts: parts };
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

  return { calc: calc, entry: entry, addTo: addTo, endLabel: endLabel };
})();
