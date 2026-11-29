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

  return { market: market, fx: fx, tick: tick, CONTINENTS: CONTINENTS, MAP: MAP, LABELS: LABELS, project: project, viewBox: viewBox };
})();
