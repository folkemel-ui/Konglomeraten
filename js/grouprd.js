// Fase 21: forskning på tvers av konsernet. Ren logikk.
// state.groupRD = { levels: { sektor: nivå }, current: { sector, daysLeft, days } | null }
// Et nivå gir alle datterselskapene i bransjen mer omsetning (Group.revenueFactor leser subFactor).
// Datterselskaper i samme bransje som hjemmebedriften får også nytte av produktene du har utviklet hjemme,
// og hjemmebedriften får litt flere kunder av konsernets forskning i sin bransje (Products.demandFactor).
var GroupRD = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.groupRD; }
  function rd(state) { return state.groupRD; }

  function level(state, sector) { return rd(state).levels[sector] || 0; }
  function busy(state) { return !!rd(state).current; }

  function subsIn(state, sector) { return state.subsidiaries.filter(function (s) { return s.sector === sector; }); }
  function totalLevels(state, sector) { return subsIn(state, sector).reduce(function (s, x) { return s + x.level; }, 0); }

  // Bransjene du har datterselskaper i (i samme rekkefølge som Config.sectors).
  function sectors(state) {
    return Object.keys(Config.sectors).filter(function (id) { return subsIn(state, id).length > 0; });
  }

  function cost(state, sector) {
    var c = cfg();
    return Math.round(Config.sectors[sector].setup * c.costShare * Math.pow(c.costGrowth, level(state, sector)) *
      Math.pow(Math.max(2, totalLevels(state, sector)), c.levelExp) / 1000) * 1000;
  }
  function days(state, sector) { return cfg().baseDays + cfg().daysPerLevel * level(state, sector); }

  function problem(state, sector) {
    if (!Config.sectors[sector]) return 'Ukjent bransje';
    if (busy(state)) return 'Konsernet forsker allerede på noe';
    if (level(state, sector) >= cfg().maxLevel) return 'Høyeste nivå er nådd';
    if (!subsIn(state, sector).length) return 'Du har ingen datterselskaper i bransjen';
    if (state.money < cost(state, sector)) return 'Ikke nok penger';
    return null;
  }

  function start(state, sector) {
    if (problem(state, sector)) return false;
    var c = cost(state, sector), d = days(state, sector);
    state.money -= c;
    Engine.addInvest(state, c);   // fase 70
    rd(state).current = { sector: sector, daysLeft: d, days: d };
    Engine.log(state, 'info', '🧪 Konsernet forsker på ' + Config.sectors[sector].label.toLowerCase() + ' (nivå ' +
      (level(state, sector) + 1) + ', ' + fmt(c) + ', ' + d + ' dager).');
    return true;
  }

  function tick(state) {
    var cur = rd(state).current;
    if (!cur) return;
    cur.daysLeft -= 1;
    if (cur.daysLeft > 0) return;
    rd(state).current = null;
    var lv = level(state, cur.sector) + 1;
    rd(state).levels[cur.sector] = lv;
    var n = subsIn(state, cur.sector).length;
    Engine.log(state, 'good', '🧪 Forskningen er ferdig: ' + Config.sectors[cur.sector].label.toLowerCase() + ' nivå ' + lv + '. ' +
      (n === 1 ? 'Datterselskapet' : 'De ' + n + ' datterselskapene') + ' i bransjen får +' + Math.round(cfg().step * 100) + ' % omsetning.' +
      (cur.sector === state.industry ? ' Hjemmebedriften får også flere kunder.' : ''));
  }

  // Hjemmebedriftens produkter hjelper datterselskapene i samme bransje.
  function homeProducts(state) { return Object.keys(state.research ? state.research.done : {}).length + (state.research ? state.research.qualityLevel : 0); }
  function synergy(state, sector) { return sector === state.industry ? homeProducts(state) * cfg().homeSynergy : 0; }

  // Ganges med omsetningen til et datterselskap.
  function subFactor(state, sub) {
    if (!state.groupRD) return 1;
    return (1 + level(state, sub.sector) * cfg().step) * (1 + synergy(state, sub.sector));
  }

  // Ganges med kundene hjemme.
  function homeFactor(state) {
    if (!state.groupRD) return 1;
    return 1 + level(state, state.industry) * cfg().homeBoost;
  }

  // Omtrent hvor mye mer resultat per måned neste nivå gir (til å vise på kortet).
  function nextGain(state, sector) {
    var lv = level(state, sector), s = Config.sectors[sector];
    return subsIn(state, sector).reduce(function (sum, sub) {
      var e = Group.expected(state, sub);
      return sum + e.revenue / ((1 + lv * cfg().step)) * cfg().step * (1 - s.varCost);
    }, 0) * Config.monthLength;
  }

  return {
    level: level, busy: busy, sectors: sectors, subsIn: subsIn, cost: cost, days: days, problem: problem, start: start,
    tick: tick, synergy: synergy, subFactor: subFactor, homeFactor: homeFactor, nextGain: nextGain
  };
})();
// Fase 144: faktorene modulen melder inn (Engine.addFactor)
Engine.addFactor('subRevenue', 'research', GroupRD.subFactor, { order: 90, label: 'Felles forskning' });   // fase 21
