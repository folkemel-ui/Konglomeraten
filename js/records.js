// Fase 36: rekordtavla – beste dag og måned, største oppkjøp og salg, høyeste verdi og raskeste vekst.
// state.recordBoard = { nøkkel: { value, day, text } }. Rekordene fra fase 19 ligger fortsatt i state.records.
var Records = (function () {
  var ROWS = [
    { key: 'bestDay', icon: '☀️', label: 'Beste dag (omsetning hjemme)', kind: 'money' },
    { key: 'bestMonth', icon: '📅', label: 'Beste måned (resultat)', kind: 'money' },
    { key: 'bestRevenue', icon: '💵', label: 'Høyeste månedsomsetning', kind: 'money' },
    { key: 'peakValue', icon: '📊', label: 'Høyeste selskapsverdi', kind: 'money' },
    { key: 'biggestDeal', icon: '🛍️', label: 'Største oppkjøp', kind: 'money' },
    { key: 'biggestSale', icon: '🤝', label: 'Største salg', kind: 'money' },
    { key: 'maxSubs', icon: '🏢', label: 'Flest datterselskaper', kind: 'count' },
    { key: 'maxEmployees', icon: '👥', label: 'Flest ansatte', kind: 'count' },
    { key: 'growth', icon: '🚀', label: 'Raskeste vekst (selskapsverdi på ett år)', kind: 'pct' },
    { key: 'asteroid', icon: '☄️', label: 'Største last fra en asteroide', kind: 'money', optional: true }   // fase 38: vises bare når den finnes
  ];

  function ensure(state) {
    if (state.recordBoard) return;
    state.recordBoard = {};
    // Gamle lagringer får de rekordene vi vet om, uten dag.
    var r = state.records;
    if (r && r.bestProfit > 0) state.recordBoard.bestMonth = { value: r.bestProfit, day: null };
    if (r && r.bestRevenue > 0) state.recordBoard.bestRevenue = { value: r.bestRevenue, day: null };
  }

  function board(state) { ensure(state); return state.recordBoard; }

  // Ny rekord hvis verdien er høyere enn den gamle. Gir true når rekorden ble slått.
  function note(state, key, value, text) {
    var b = board(state);
    if (!b || !(value > 0) || !isFinite(value)) return false;
    if (b[key] && b[key].value >= value) return false;
    b[key] = { value: Math.round(value), day: state.day };
    if (text) b[key].text = text;
    return true;
  }

  function daily(state, t) { note(state, 'bestDay', t.revenue); }

  function monthly(state, profit, revenue) {
    note(state, 'bestMonth', profit);
    note(state, 'bestRevenue', revenue);
    note(state, 'peakValue', Engine.valuation(state));
    note(state, 'maxSubs', state.subsidiaries.length);
    note(state, 'maxEmployees', Group.employeeCount(state));
  }

  function deal(state, price, name) { note(state, 'biggestDeal', price, name); }
  function sale(state, value, name) { note(state, 'biggestSale', value, name); }

  // Beste år målt på vekst i selskapsverdi. Krever en verdi å vokse fra (minst 100 000).
  function growth(state) {
    var yh = state.yearHistory || [], best = null;
    for (var i = 1; i < yh.length; i++) {
      var a = yh[i - 1].valuation, b = yh[i].valuation;
      if (!(a >= 100000) || !(b > a)) continue;
      var g = b / a - 1;
      if (!best || g > best.value) best = { value: g, year: yh[i].year };
    }
    return best;
  }

  // Radene til visningen, i fast rekkefølge. Rader uten rekord ennå får value 0.
  function list(state) {
    var b = board(state) || {};
    return ROWS.map(function (r) {
      var row = { key: r.key, icon: r.icon, label: r.label, kind: r.kind, value: 0, day: null, text: null };
      if (r.key === 'growth') {
        var g = growth(state);
        if (g) { row.value = g.value; row.year = g.year; }
      } else if (b[r.key]) {
        row.value = b[r.key].value; row.day = b[r.key].day; row.text = b[r.key].text || null;
      }
      return row;
    }).filter(function (row, i) { return !ROWS[i].optional || row.value > 0; });
  }

  return { ensure: ensure, note: note, daily: daily, monthly: monthly, deal: deal, sale: sale, growth: growth, list: list, ROWS: ROWS };
})();
