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
    if (state.day % Config.monthLength === 0) risks(state);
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

  return { market: market, fx: fx, tick: tick, risks: risks, name: name, culture: culture, cities: cities, CONTINENTS: CONTINENTS, MAP: MAP, LABELS: LABELS, project: project, viewBox: viewBox,
    clampView: clampView, zoomView: zoomView, panView: panView, MIN_WIDTH: MIN_WIDTH };
})();
