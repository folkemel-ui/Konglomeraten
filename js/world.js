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
    Config.markets.forEach(function (m) {
      if (!m.fxVolatility) return;
      var v = fx(state, m.id);
      var shock = (rand() * 2 - 1) * m.fxVolatility * 1.7;
      v = v * (1 + shock) + (1 - v) * 0.01;  // trekkes svakt tilbake mot 1
      state.fx[m.id] = Math.max(0.6, Math.min(1.4, v));
    });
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

  return { market: market, fx: fx, tick: tick, CONTINENTS: CONTINENTS, MAP: MAP, LABELS: LABELS, project: project, viewBox: viewBox,
    clampView: clampView, zoomView: zoomView, panView: panView, MIN_WIDTH: MIN_WIDTH };
})();
