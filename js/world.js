// Markeder, valuta og kartdata.
var World = (function () {
  function market(id) {
    return Config.markets.find(function (m) { return m.id === id; });
  }

  function fx(state, id) {
    return state.fx[id] || 1;
  }

  // Valutakursene svinger litt hver dag (tilfeldig vandring rundt 1,0).
  function tick(state, rand) {
    Config.markets.forEach(function (m, i) {
      if (!m.fxVolatility) return;
      var v = fx(state, m.id);
      // Fase 22: de nye landene (med risk) bruker egen tilfeldighet, så hovedstrømmen rand() er den samme som før.
      var r = m.risk ? Investments.dayNoise(state.day, 1600 + i)() : rand();
      var shock = (r * 2 - 1) * m.fxVolatility * 1.7;
      v = v * (1 + shock) + (1 - v) * 0.01;  // trekkes svakt tilbake mot 1
      state.fx[m.id] = Math.max(m.fxFloor || 0.6, Math.min(1.4, v));
    });
    if (state.day % Config.monthLength === 0) { risks(state); recordFx(state); }
  }

  // Fase 26: valutakursen ved hver månedsslutt (de siste 12), til grafen per land.
  function recordFx(state) {
    if (!state.fxHistory) state.fxHistory = {};
    Config.markets.forEach(function (m) {
      if (!m.fxVolatility) return;
      state.fxHistory[m.id] = (state.fxHistory[m.id] || []).concat([Math.round(fx(state, m.id) * 1000) / 1000]).slice(-12);
    });
  }

  // Fase 26: tallene for ett land – selskapene, nivå, resultat forrige måned og summen per måned (siste 12).
  function marketStats(state, id) {
    var subs = state.subsidiaries.filter(function (s) { return s.market === id; });
    var history = [];
    subs.forEach(function (s) {
      var hst = s.profitHistory || [];
      for (var i = 0; i < hst.length; i++) {
        var j = 12 - hst.length + i;
        history[j] = (history[j] || 0) + hst[i];
      }
    });
    history = history.filter(function (v) { return v !== undefined; });
    return {
      subs: subs, count: subs.length,
      levels: subs.reduce(function (t, s) { return t + s.level; }, 0),
      profit: subs.reduce(function (t, s) { return t + s.lastMonthProfit; }, 0),
      history: history,
      fx: (state.fxHistory && state.fxHistory[id]) || []
    };
  }

  // Fase 26: kartmodus – farge for et land. Gir { level: good|warn|bad|none, t: 0–1 (styrke), text }.
  var MAP_MODES = [
    { id: 'none', label: 'Ingen farge' },
    { id: 'profit', label: 'Resultat' },
    { id: 'count', label: 'Selskaper' },
    { id: 'fit', label: 'Passer for bransjen' },
    { id: 'risk', label: 'Risiko' },
    { id: 'tax', label: 'Skatt' }
  ];
  function mapValue(state, id, mode, sectorId) {
    var m = market(id), st;
    if (mode === 'profit') {
      st = marketStats(state, id);
      if (!st.count) return { level: 'none', t: 0, text: 'Ingen selskaper' };
      var max = Math.max.apply(null, Config.markets.map(function (x) { return Math.abs(marketStats(state, x.id).profit); }).concat([1]));
      return { level: st.profit >= 0 ? 'good' : 'bad', t: Math.min(1, 0.3 + 0.7 * Math.abs(st.profit) / max), text: (st.profit >= 0 ? '+' : '−') + Math.abs(Math.round(st.profit)) + ' kr forrige måned' };
    }
    if (mode === 'count') {
      st = marketStats(state, id);
      if (!st.count) return { level: 'none', t: 0, text: 'Ingen selskaper' };
      var most = Math.max.apply(null, Config.markets.map(function (x) { return marketStats(state, x.id).count; }));
      return { level: 'good', t: Math.min(1, 0.3 + 0.7 * st.count / Math.max(1, most)), text: st.count + (st.count === 1 ? ' selskap' : ' selskaper') };
    }
    if (mode === 'fit') {
      var c = culture(m, sectorId);
      return { level: c >= 1.15 ? 'good' : c >= 0.95 ? 'warn' : 'bad', t: Math.min(1, 0.35 + Math.abs(c - 1) * 2), text: 'Passer ' + Math.round(c * 100) + ' %' };
    }
    if (mode === 'risk') {
      var r = m.risk;
      if (!r) return { level: m.fxVolatility > 0.004 ? 'warn' : 'good', t: 0.5, text: m.fxVolatility > 0.004 ? 'Valutaen svinger mye' : 'Lav risiko' };
      var high = r.crisis >= 0.02 || r.unrest >= 0.03;
      return { level: high ? 'bad' : 'warn', t: high ? 0.9 : 0.6, text: high ? 'Høy risiko for krise og uro' : 'Noe risiko for krise og uro' };
    }
    if (mode === 'tax') {
      return { level: m.tax <= 0.2 ? 'good' : m.tax <= 0.28 ? 'warn' : 'bad', t: 0.4 + Math.min(0.6, Math.abs(m.tax - 0.24) * 4), text: 'Skatt ' + Math.round(m.tax * 100) + ' %' };
    }
    return { level: 'none', t: 0, text: '' };
  }

  // Fase 26: navn på kartet som ikke kolliderer. items = [{ id, x, y, r, text, size, prio }] i kartkoordinater.
  // Prøver over, til høyre, til venstre og under prikken; navn uten plass skjules (de vises ved peker).
  // Gir { id: { x, y, anchor } | null }.
  function layoutLabels(items, bounds) {
    var placed = [], out = {};
    var sorted = items.slice().sort(function (a, b) { return (b.prio || 0) - (a.prio || 0); });
    // Prikkene selv er også opptatt
    items.forEach(function (it) { placed.push({ x: it.x - it.r, y: it.y - it.r, w: it.r * 2, h: it.r * 2 }); });
    function hits(b) {
      if (bounds && (b.x < bounds.x || b.y < bounds.y || b.x + b.w > bounds.x + bounds.w || b.y + b.h > bounds.y + bounds.h)) return true;
      return placed.some(function (p) { return b.x < p.x + p.w && b.x + b.w > p.x && b.y < p.y + p.h && b.y + b.h > p.y; });
    }
    sorted.forEach(function (it) {
      var w = it.text.length * it.size * 0.56, hgt = it.size, gap = it.size * 0.35;
      var tries = [
        { x: it.x, y: it.y - it.r - gap, anchor: 'middle', box: { x: it.x - w / 2, y: it.y - it.r - gap - hgt, w: w, h: hgt } },
        { x: it.x + it.r + gap, y: it.y + hgt * 0.35, anchor: 'start', box: { x: it.x + it.r + gap, y: it.y - hgt * 0.65, w: w, h: hgt } },
        { x: it.x - it.r - gap, y: it.y + hgt * 0.35, anchor: 'end', box: { x: it.x - it.r - gap - w, y: it.y - hgt * 0.65, w: w, h: hgt } },
        { x: it.x, y: it.y + it.r + gap + hgt * 0.8, anchor: 'middle', box: { x: it.x - w / 2, y: it.y + it.r + gap, w: w, h: hgt } }
      ];
      var ok = tries.find(function (t) { return !hits(t.box); });
      out[it.id] = ok ? { x: ok.x, y: ok.y, anchor: ok.anchor } : null;
      if (ok) placed.push(ok.box);
    });
    return out;
  }

  // Fase 22: valutakrise og politisk uro i de nye regionene. Sjekkes hver måned med egen tilfeldighet.
  function risks(state) {
    var c = Config.marketRisk;
    Config.markets.forEach(function (m, i) {
      if (!m.risk) return;
      var n = Investments.dayNoise(state.day, 1700 + i);
      var mine = state.subsidiaries.filter(function (s) { return s.market === m.id; }).length;
      if (n() < m.risk.crisis) {
        var drop = c.crisisDrop[0] + n() * (c.crisisDrop[1] - c.crisisDrop[0]);
        state.fx[m.id] = Math.max(m.fxFloor || 0.6, fx(state, m.id) * (1 - drop));
        News.add(state, 'Valutakrise i ' + name(m) + ': ' + m.currency + ' faller ' + Math.round(drop * 100) + ' %', { icon: '💱', tag: 'Verden', tone: 'bad', market: m.id });
        if (mine) Engine.log(state, 'bad', '💱 Valutakrise i ' + name(m) + '! ' + m.currency + ' falt ' + Math.round(drop * 100) +
          ' % mot kronen, og alt du tjener der er verdt mindre.');
      }
      if (n() < m.risk.unrest && !state.marketModifiers[m.id]) {
        state.marketModifiers[m.id] = { mult: c.unrestMult, days: c.unrestDays, label: 'Politisk uro' };
        News.add(state, 'Politisk uro i ' + name(m) + ': demonstrasjoner i ' + m.city, { icon: '🪧', tag: 'Verden', tone: 'bad', market: m.id });
        if (mine) Engine.log(state, 'bad', '🪧 Politisk uro i ' + name(m) + '. Selskapene dine der får ' + Math.round((1 - c.unrestMult) * 100) +
          ' % mindre omsetning i ' + c.unrestDays + ' dager.');
      }
    });
  }

  function name(m) { return m.name; }

  // Fase 24: hvor godt en sektor passer i et land. De nye sektorene har tallene sine i Config.sectors[x].culture.
  function culture(m, sectorId) {
    if (m.culture[sectorId] !== undefined) return m.culture[sectorId];
    var s = Config.sectors[sectorId];
    return (s && s.culture && s.culture[m.id]) || 1;
  }

  // Fase 24: byene i et land – hovedbyen først, så de i Config.cities.
  function cities(id) {
    var m = market(id);
    return [{ name: m.city, lon: m.lon, lat: m.lat }].concat(Config.cities[id] || []);
  }

  var CONTINENTS = MapData.continents;
  var COUNTRIES = MapData.countries || {};
  var VIEWS = MapData.views;

  var MAP = { width: 1000, height: 420, top: 85, bottom: -60 };

  // ViewBox (SVG-koordinater) for et utsnitt av kartet.
  function viewBox(name) {
    var v = VIEWS[name] || VIEWS.verden;
    var a = project(v.w, v.n), b = project(v.e, v.s);
    return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
  }

  // Hvor navnet står i forhold til prikken [dx, dy, tekstjustering], så navnene i Europa ikke kolliderer.
  var LABELS = {
    norge: [-14, -10, 'end'], sverige: [14, -10, 'start'], danmark: [14, 8, 'start'],
    tyskland: [14, 26, 'start'], uk: [-14, 10, 'end']
  };

  function project(lon, lat) {
    return {
      x: (lon + 180) / 360 * MAP.width,
      y: (MAP.top - lat) / (MAP.top - MAP.bottom) * MAP.height
    };
  }

  // ---------- Zoom og panorering (ren matematikk, brukes av kartet i ui-group.js) ----------
  var MIN_WIDTH = 90;   // mest innzoomet: 90 av 1000 enheter i bredden

  // Holder utsnittet innenfor kartet, med samme forhold mellom bredde og høyde.
  function clampView(v) {
    var ratio = v.h / v.w;
    var w = Math.max(MIN_WIDTH, Math.min(MAP.width, v.w));
    var h = w * ratio;
    if (h > MAP.height) { h = MAP.height; w = h / ratio; }
    return {
      x: Math.max(0, Math.min(MAP.width - w, v.x)),
      y: Math.max(0, Math.min(MAP.height - h, v.y)),
      w: w, h: h
    };
  }

  // Zoomer rundt et punkt (cx, cy i kartkoordinater). factor < 1 zoomer inn.
  function zoomView(v, factor, cx, cy) {
    if (cx === undefined) { cx = v.x + v.w / 2; cy = v.y + v.h / 2; }
    var w = v.w * factor, h = v.h * factor;
    if (w < MIN_WIDTH) { h = h * MIN_WIDTH / w; w = MIN_WIDTH; }
    return clampView({ x: cx - (cx - v.x) * (w / v.w), y: cy - (cy - v.y) * (h / v.h), w: w, h: h });
  }

  function panView(v, dx, dy) {
    return clampView({ x: v.x + dx, y: v.y + dy, w: v.w, h: v.h });
  }

  return { market: market, fx: fx, tick: tick, risks: risks, name: name, culture: culture, cities: cities, CONTINENTS: CONTINENTS, COUNTRIES: COUNTRIES,
    recordFx: recordFx, marketStats: marketStats, mapValue: mapValue, MAP_MODES: MAP_MODES, layoutLabels: layoutLabels, MAP: MAP, LABELS: LABELS, project: project, viewBox: viewBox,
    clampView: clampView, zoomView: zoomView, panView: panView, MIN_WIDTH: MIN_WIDTH };
})();
