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

  // Grove konturer av kontinentene (lengdegrad, breddegrad). Stilisert, ikke nøyaktig.
  var CONTINENTS = [
    [[-168, 65], [-140, 70], [-95, 72], [-80, 63], [-60, 55], [-55, 48], [-67, 44], [-75, 35], [-81, 25], [-97, 26], [-97, 18],
      [-87, 15], [-78, 8], [-85, 10], [-105, 20], [-117, 32], [-124, 40], [-124, 48], [-135, 58], [-150, 60], [-165, 55]],
    [[-55, 60], [-45, 60], [-20, 70], [-20, 80], [-60, 82], [-70, 76]],
    [[-78, 8], [-60, 10], [-50, 0], [-35, -7], [-40, -22], [-48, -28], [-58, -38], [-65, -55], [-72, -50], [-75, -40],
      [-71, -18], [-81, -5], [-78, 2]],
    [[-10, 36], [-9, 43], [-2, 44], [-5, 48], [2, 51], [8, 54], [10, 58], [5, 62], [12, 66], [20, 70], [30, 71], [40, 67],
      [60, 70], [80, 73], [110, 76], [140, 72], [180, 68], [170, 60], [160, 55], [142, 50], [135, 43], [128, 35], [121, 30],
      [122, 22], [108, 18], [105, 10], [100, 13], [100, 3], [95, 15], [90, 22], [80, 15], [77, 8], [72, 20], [66, 25],
      [57, 26], [52, 25], [56, 18], [45, 13], [43, 15], [35, 30], [35, 36], [28, 41], [22, 37], [15, 38], [12, 44],
      [8, 44], [3, 43], [-5, 36]],
    [[-5, 50], [1, 51], [2, 53], [-2, 57], [-5, 58], [-6, 55], [-3, 54], [-5, 52]],
    [[130, 31], [135, 34], [140, 36], [142, 40], [141, 45], [139, 42], [136, 36], [131, 34]],
    [[-17, 21], [-10, 30], [-5, 36], [10, 37], [20, 32], [32, 31], [35, 28], [43, 12], [51, 12], [40, -2], [40, -15],
      [33, -25], [27, -34], [18, -34], [12, -18], [13, -5], [9, 4], [-8, 5], [-17, 14]],
    [[114, -22], [122, -18], [131, -12], [137, -12], [142, -11], [146, -19], [153, -26], [150, -37], [140, -38],
      [131, -31], [115, -34]]
  ];

  var MAP = { width: 1000, height: 420, top: 85, bottom: -60 };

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

  return { market: market, fx: fx, tick: tick, CONTINENTS: CONTINENTS, MAP: MAP, LABELS: LABELS, project: project };
})();
