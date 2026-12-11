// Fase 96: egne nøkkeltall festet til Oversikt. Ren logikk: hvilke tall som kan festes (catalog),
// hva de viser nå (figure), og listen spilleren har valgt (state.ui.pins, rekkefølgen er visningen).
// Hvert tall hører til et kort (card = data-pin i index.html), så nåla på kortet viser tallene derfra.
var Pins = (function () {
  var MAX = 8;

  function hist(state, field, n) {
    return state.monthHistory.slice(-(n || 12)).map(function (m) { return m[field] || 0; });
  }
  function lastMonth(state) { var mh = state.monthHistory; return mh[mh.length - 1] || null; }
  function prevMonth(state) { var mh = state.monthHistory; return mh.length > 1 ? mh[mh.length - 2] : null; }
  // Endring mot måneden før, som tekst til kortet (bare når det finnes to måneder)
  function change(now, before) {
    if (before === null || before === undefined) return {};
    var d = now - before;
    if (Math.abs(d) < 1) return { note: 'som måneden før', noteCls: 'muted' };
    return { note: (d > 0 ? '▲ ' : '▼ ') + Engine.num(Math.abs(Math.round(d))) + ' kr mot måneden før', noteCls: d > 0 ? 'good' : 'bad', delta: d };
  }

  // Tallene som kan festes. available(state) sier om tallet finnes i dette spillet nå.
  var LIST = [
    { id: 'cash', card: 'chart', tab: 'drift', focus: 'chart-card', label: 'Kassa', kind: 'money',
      get: function (s) { return { raw: s.money, spark: hist(s, 'cash') }; } },
    { id: 'revenue', card: 'chart', tab: 'drift', focus: 'chart-card', label: 'Omsetning forrige måned', kind: 'money',
      available: function (s) { return !!lastMonth(s); },
      get: function (s) { var p = prevMonth(s); return Object.assign({ raw: lastMonth(s).revenue, spark: hist(s, 'revenue') }, change(lastMonth(s).revenue, p && p.revenue)); } },
    { id: 'profit', card: 'chart', tab: 'drift', focus: 'chart-card', label: 'Resultat forrige måned', kind: 'signed',
      available: function (s) { return !!lastMonth(s); },
      get: function (s) {
        var p = prevMonth(s), v = lastMonth(s).profit;
        return Object.assign({ raw: v, cls: v >= 0 ? 'good' : 'bad', spark: hist(s, 'profit') }, change(v, p && p.profit));
      } },
    { id: 'reputation', card: 'marketing', tab: 'marked', label: 'Omdømme', kind: 'pct',
      get: function (s) { return { raw: s.reputation }; } },
    { id: 'stars', card: 'satisfaction', tab: 'marked', label: 'Anmeldelser', kind: 'stars',
      available: function (s) { return Satisfaction.average(s) !== null; },
      get: function (s) { var n = s.satisfaction.reviews.length; return { raw: Satisfaction.average(s), note: n + (n === 1 ? ' anmeldelse' : ' anmeldelser'), noteCls: 'muted' }; } },
    { id: 'club', card: 'marketing', tab: 'marked', label: 'Kundeklubben', kind: 'num',
      available: function (s) { return Club.on(s) || Club.members(s) > 0; },
      get: function (s) {
        var r = Club.recent(s, 30), hs = (s.club.hist || []).slice(-30);
        return { raw: Club.members(s), spark: hs, note: r.net ? (r.net > 0 ? '▲ ' : '▼ ') + Engine.num(Math.abs(r.net)) + ' siste 30 dager' : '', noteCls: r.net > 0 ? 'good' : r.net < 0 ? 'bad' : 'muted' };
      } },
    { id: 'employees', card: 'staff', tab: 'ansatte', label: 'Ansatte i alt', kind: 'num',
      get: function (s) { return { raw: Group.employeeCount(s), spark: hist(s, 'employees') }; } },
    { id: 'valuation', card: 'group', tab: 'konsern', label: 'Selskapets verdi', kind: 'money',
      get: function (s) { return { raw: Engine.valuation(s), spark: hist(s, 'valuation') }; } },
    { id: 'subs', card: 'group', tab: 'konsern', label: 'Datterselskapene forrige måned', kind: 'signed',
      available: function (s) { return s.subsidiaries.length > 0 && !!lastMonth(s); },
      get: function (s) {
        var sp = s.monthHistory.slice(-12).map(function (m) { return (m.subRevenue || 0) - (m.subCost || 0); });
        var v = sp[sp.length - 1];
        return { raw: v, cls: v >= 0 ? 'good' : 'bad', spark: sp, note: s.subsidiaries.length + (s.subsidiaries.length === 1 ? ' selskap' : ' selskaper'), noteCls: 'muted' };
      } },
    { id: 'rank', card: 'ranking', tab: 'konsern', label: 'Plass på rangeringen', kind: 'place',
      available: function (s) { return !!(s.ranking && s.ranking.rank); },
      get: function (s) {
        var hs = (s.ranking.history || []).slice(-12), n = Rivals.table(s).length;
        return { raw: s.ranking.rank, spark: hs, invert: true, note: 'av ' + n, noteCls: 'muted' };
      } },
    { id: 'stock', card: 'stock', tab: 'konsern', label: 'Aksjekurs', kind: 'price',
      available: function (s) { return !!(s.stock && s.stock.listed); },
      get: function (s) {
        var ch = (s.stock.chart || []).slice(-30).map(function (x) { return x.p; });
        var first = ch[0], v = s.stock.price, d = first ? (v - first) / first * 100 : 0;
        return { raw: v, spark: ch, note: ch.length > 1 ? (d >= 0 ? '▲ ' : '▼ ') + Math.abs(d).toFixed(1).replace('.', ',') + ' % siste ' + ch.length * 3 + ' dager' : '',
          noteCls: d > 0 ? 'good' : d < 0 ? 'bad' : 'muted' };
      } },
    { id: 'airline', card: 'airline', tab: 'konsern', focus: 'airline-card', label: 'Flyselskapet forrige måned', kind: 'signed',
      available: function (s) { var a = Airline.air(s); return !!(a && a.last); },
      get: function (s) {
        var a = Airline.air(s), v = a.last.profit;
        return { raw: v, cls: v >= 0 ? 'good' : 'bad', spark: (a.history || []).slice(-12).map(function (x) { return x.profit; }),
          note: Engine.num(a.last.pax) + ' passasjerer', noteCls: 'muted' };
      } },
    { id: 'debt', card: 'finance', tab: 'finans', label: 'Gjeld', kind: 'money',
      get: function (s) { return { raw: Engine.debt(s), spark: hist(s, 'debt') }; } },
    { id: 'credit', card: 'credit', tab: 'finans', label: 'Kredittpoeng', kind: 'num',
      get: function (s) { var c = Credit.calc(s); return { raw: c.score, note: 'karakter ' + Credit.grade(s).id, noteCls: 'muted' }; } },
    { id: 'wealth', card: 'person', tab: 'privat', label: 'Privat formue', kind: 'money',
      get: function (s) { return { raw: Personal.netWorth(s), spark: hist(s, 'netWorth') }; } },
    { id: 'portfolio', card: 'portfolio', tab: 'privat', focus: 'portfolio-card', system: 'investments', label: 'Investert', kind: 'money',
      available: function (s) { return Investments.value(s) > 0; },
      get: function (s) {
        var hs = (s.investments.history || []).slice(-12).map(function (r) { return r.fund + r.safe + r.property + (r.collect || 0) + r.startup - r.debt; });
        var g = Investments.gainThisYear(s);
        return { raw: Investments.value(s), spark: hs, note: (g >= 0 ? '▲ ' : '▼ ') + Engine.num(Math.abs(Math.round(g))) + ' kr i år', noteCls: g >= 0 ? 'good' : 'bad' };
      } },
    { id: 'fb-pos', card: 'football', tab: 'privat', focus: 'football-card', system: 'football', label: 'Plass i serien', kind: 'place',
      available: function (s) { return !!Football.position(s); },
      get: function (s) {
        var c = s.football, me = c.season.table.find(function (t) { return t.me; });
        return { raw: Football.position(s), invert: true, spark: (c.hist || []).slice(-12).map(function (x) { return x.pos; }).filter(Boolean),
          note: me.pts + ' poeng etter ' + me.p + (me.p === 1 ? ' kamp' : ' kamper'), noteCls: 'muted' };
      } },
    { id: 'fb-account', card: 'football', tab: 'privat', focus: 'football-card', system: 'football', label: 'Klubbkontoen', kind: 'money',
      available: function (s) { return !!s.football; },
      get: function (s) { return { raw: s.football.account, spark: (s.football.hist || []).slice(-12).map(function (x) { return x.account; }) }; } },
    { id: 'fb-fans', card: 'football', tab: 'privat', focus: 'football-card', system: 'football', label: 'Supportere', kind: 'num',
      available: function (s) { return !!s.football; },
      get: function (s) { return { raw: s.football.fans, spark: (s.football.hist || []).slice(-12).map(function (x) { return x.fans; }) }; } }
  ];
  var BY_ID = {};
  LIST.forEach(function (d) { BY_ID[d.id] = d; });

  // Datterselskapene: «sub:<id>» er resultatet for ett selskap (de har ikke egen kasse).
  function subDef(state, id) {
    var sub = Group.find(state, Number(id.slice(4)));
    if (!sub) return null;
    return { id: id, card: 'sub', tab: 'konsern', label: sub.name, kind: 'signed', sub: sub,
      get: function () {
        var v = sub.lastMonthProfit || 0;
        return { raw: v, cls: v >= 0 ? 'good' : 'bad', spark: (sub.profitHistory || []).slice(), note: 'resultat forrige måned', noteCls: 'muted' };
      } };
  }

  function def(state, id) {
    if (typeof id !== 'string') return null;
    if (id.indexOf('sub:') === 0) return subDef(state, id);
    return BY_ID[id] || null;
  }
  function usable(state, d) {
    if (!d) return false;
    if (d.system && !Focus.on(state, d.system)) return false;
    try { return !d.available || !!d.available(state); } catch (e) { return false; }
  }

  function ensure(state) {
    if (!state.ui) state.ui = {};
    if (!Array.isArray(state.ui.pins)) state.ui.pins = [];
    return state.ui.pins;
  }
  function list(state) { return ensure(state).slice(); }
  function isPinned(state, id) { return ensure(state).indexOf(id) >= 0; }
  function full(state) { return ensure(state).length >= MAX; }

  // Tallene som kan festes nå, eventuelt bare fra ett kort.
  function catalog(state, card) {
    var out = LIST.filter(function (d) { return (!card || d.card === card) && usable(state, d); });
    // Selskapene festes fra siden for hvert selskap, ikke fra den samlede lista (den ville blitt for lang).
    if (card === 'sub') state.subsidiaries.forEach(function (s) { out.push(subDef(state, 'sub:' + s.id)); });
    return out.map(function (d) { return { id: d.id, label: d.label, card: d.card, tab: d.tab, pinned: isPinned(state, d.id) }; });
  }

  // Det festede tallet slik det er nå, eller null (selskapet er solgt, systemet er av, ingen tall ennå).
  function figure(state, id) {
    var d = def(state, id);
    if (!usable(state, d)) return null;
    var v;
    try { v = d.get(state); } catch (e) { return null; }
    if (!v || typeof v.raw !== 'number' || !isFinite(v.raw)) return null;
    return Object.assign({ id: id, label: d.label, kind: d.kind, tab: d.tab, focus: d.focus || '', card: d.card, sub: d.sub ? d.sub.id : null }, v);
  }
  function figures(state) {
    return ensure(state).map(function (id) { return figure(state, id); }).filter(Boolean);
  }

  function problem(state, id) {
    if (isPinned(state, id)) return null;
    if (!usable(state, def(state, id))) return 'Tallet finnes ikke i dette spillet nå';
    if (full(state)) return 'Du kan feste høyst ' + MAX + ' tall. Fjern ett først';
    return null;
  }
  function pin(state, id) {
    if (problem(state, id) || isPinned(state, id)) return false;
    // Rydd bort selskaper som ikke finnes lenger, så de ikke tar plass
    state.ui.pins = ensure(state).filter(function (p) { return p.indexOf('sub:') !== 0 || def(state, p); });
    state.ui.pins.push(id);
    return true;
  }
  function unpin(state, id) {
    var l = ensure(state), i = l.indexOf(id);
    if (i < 0) return false;
    l.splice(i, 1);
    return true;
  }
  function toggle(state, id) { return isPinned(state, id) ? unpin(state, id) : pin(state, id); }
  // Flytt ett steg mot venstre (−1) eller høyre (+1) blant tallene som vises.
  function move(state, id, dir) {
    var l = ensure(state), shown = l.filter(function (p) { return figure(state, p); });
    var i = shown.indexOf(id), j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= shown.length) return false;
    var a = l.indexOf(id), b = l.indexOf(shown[j]);
    l[a] = shown[j];
    l[b] = id;
    return true;
  }

  return { MAX: MAX, ensure: ensure, list: list, isPinned: isPinned, full: full, catalog: catalog, figure: figure, figures: figures,
    problem: problem, pin: pin, unpin: unpin, toggle: toggle, move: move };
})();
