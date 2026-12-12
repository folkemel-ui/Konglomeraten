// Markeder, valuta og kartdata.
var World = (function () {
  // Fase 31: oppslag i stedet for å lete i lista (bygges på nytt hvis lista endres).
  var byId = null, byIdSrc = null, byIdLen = 0;
  function market(id) {
    if (byIdSrc !== Config.markets || byIdLen !== Config.markets.length) {
      byId = {};
      Config.markets.forEach(function (m) { byId[m.id] = m; });
      byIdSrc = Config.markets; byIdLen = Config.markets.length;
    }
    return byId[id] || (id === 'mars' ? Config.mars : undefined);   // fase 106: Mars står ikke blant landene
  }

  function fmt(n) { return Engine.formatMoney(n); }
  // Fase 36: valutasikring. Et sikret land bruker den låste kursen til avtalen går ut.
  function spot(state, id) { return state.fx[id] || 1; }
  function fx(state, id) {
    var hd = state.hedges && state.hedges[id];
    if (hd && state.day < hd.until) return hd.rate;
    return state.fx[id] || 1;
  }
  function hedgeFee(state, id) {
    var k = Config.hedge, revenue = state.subsidiaries.filter(function (s) { return s.market === id; })
      .reduce(function (sum, s) { return sum + Group.expected(state, s).revenue * Config.monthLength; }, 0);
    return Math.round(revenue * 12 * k.premium / 1000) * 1000;
  }
  function hedgeProblem(state, id) {
    var m = market(id);
    if (!m || !m.fxVolatility) return 'Bruker kroner, ingen valuta å sikre';
    if (!state.subsidiaries.some(function (s) { return s.market === id; })) return 'Ingen selskaper i landet';
    if (state.hedges && state.hedges[id] && state.day < state.hedges[id].until) return 'Allerede sikret';
    if (state.money < hedgeFee(state, id)) return 'For lite penger i kassa';
    return null;
  }
  function hedge(state, id, auto) {
    if (hedgeProblem(state, id)) return false;
    var fee = hedgeFee(state, id);
    state.money -= fee;
    Engine.addCost(state, fee, 'renter');
    if (!state.hedges) state.hedges = {};
    state.hedges[id] = { rate: spot(state, id), from: state.day, until: state.day + Config.hedge.days, fee: fee, auto: auto !== false };
    Engine.log(state, 'info', '🛡️ Valutaen i ' + market(id).name + ' er sikret i ett år til kurs ' + spot(state, id).toFixed(2).replace('.', ',') + ' (' + fmt(fee) + ').');
    return true;
  }
  function unhedge(state, id) {
    if (!state.hedges || !state.hedges[id]) return false;
    state.hedges[id].auto = false;
    return true;
  }
  // Avtaler som går ut, fornyes til dagens kurs hvis du har valgt det (og har råd).
  function hedgeTick(state) {
    if (!state.hedges) return;
    Object.keys(state.hedges).forEach(function (id) {
      var hd = state.hedges[id];
      if (state.day < hd.until) return;
      var gain = hd.rate - spot(state, id);
      delete state.hedges[id];
      if (gain > 0.03) Engine.log(state, 'good', '🛡️ Valutasikringen i ' + market(id).name + ' beskyttet deg mot et kursfall på ' + Math.round(gain / hd.rate * 100) + ' %.');
      if (hd.auto && !hedge(state, id, true)) Engine.log(state, 'warn', 'Valutasikringen i ' + market(id).name + ' gikk ut og ble ikke fornyet.');
    });
  }

  // Valutakursene svinger litt hver dag (tilfeldig vandring rundt 1,0).
  function tick(state, rand) {
    Config.markets.forEach(function (m, i) {
      if (!m.fxVolatility) return;
      var v = spot(state, m.id);
      // Fase 22: de nye landene (med risk) bruker egen tilfeldighet, så hovedstrømmen rand() er den samme som før.
      var r = m.risk ? Investments.dayNoise(state.day, 1600 + i)() : rand();
      var shock = (r * 2 - 1) * m.fxVolatility * 1.7;
      v = v * (1 + shock) + (1 - v) * 0.01;  // trekkes svakt tilbake mot 1
      state.fx[m.id] = Math.max(m.fxFloor || 0.6, Math.min(1.4, v));
    });
    if (state.day % Config.monthLength === 0) { risks(state); recordFx(state); }
    hedgeTick(state);   // fase 36
  }

  // Fase 26: valutakursen ved hver månedsslutt (de siste 12), til grafen per land.
  function recordFx(state) {
    if (!state.fxHistory) state.fxHistory = {};
    Config.markets.forEach(function (m) {
      if (!m.fxVolatility) return;
      state.fxHistory[m.id] = (state.fxHistory[m.id] || []).concat([Math.round(spot(state, m.id) * 1000) / 1000]).slice(-12);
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
      flagships: subs.filter(function (s) { return s.flagship > 0; }).length,   // fase 108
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
    { id: 'tax', label: 'Skatt' },
    { id: 'routes', label: 'Flyruter' }   // fase 74
  ];
  // Fase 27: styrken på fargen i fire trinn (0.25, 0.5, 0.75, 1), så nyansene er lette å skille.
  function step(x) { return Math.max(1, Math.min(4, Math.ceil(x * 4 - 1e-9))) / 4; }

  function mapValue(state, id, mode, sectorId) {
    var m = market(id), st;
    if (mode === 'profit') {
      st = marketStats(state, id);
      if (!st.count) return { level: 'none', t: 0, text: 'Ingen selskaper' };
      var max = Math.max.apply(null, Config.markets.map(function (x) { return Math.abs(marketStats(state, x.id).profit); }).concat([1]));
      var share = Math.abs(st.profit) / max;
      if (share < 0.04) return { level: 'neutral', t: 0.5, text: 'Rundt null forrige måned' };
      return { level: st.profit >= 0 ? 'good' : 'bad', t: step(share), text: (st.profit >= 0 ? '+' : '−') + Math.abs(Math.round(st.profit)) + ' kr forrige måned' };
    }
    if (mode === 'count') {
      st = marketStats(state, id);
      if (!st.count) return { level: 'none', t: 0, text: 'Ingen selskaper' };
      var most = Math.max.apply(null, Config.markets.map(function (x) { return marketStats(state, x.id).count; }));
      return { level: 'good', t: step(st.count / Math.max(1, most)), text: st.count + (st.count === 1 ? ' selskap' : ' selskaper') };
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
    if (mode === 'routes') {   // fase 74: belegget på flyruten til landet
      var rt = state.airline && state.airline.routes.find(function (x) { return x.to === id; });
      if (id === Config.airline.hub && state.airline) return { level: 'neutral', t: 0.5, text: 'Knutepunktet' };
      if (!rt) return { level: 'none', t: 0, text: 'Ingen flyrute' };
      var wk = Airline.week(state, rt), ld = wk.load;
      return { level: ld >= 0.8 ? 'good' : ld >= 0.6 ? 'warn' : 'bad', t: Math.min(1, 0.4 + rt.weekly / 14), text: 'Belegg ' + Math.round(ld * 100) + ' % · ' + rt.weekly + ' avganger i uka' };
    }
    if (mode === 'tax') {
      return { level: m.tax <= 0.2 ? 'good' : m.tax <= 0.28 ? 'warn' : 'bad', t: 0.4 + Math.min(0.6, Math.abs(m.tax - 0.24) * 4), text: 'Skatt ' + Math.round(m.tax * 100) + ' %' };
    }
    return { level: 'none', t: 0, text: '' };
  }

  // Fase 26: navn på kartet som ikke kolliderer. items = [{ id, x, y, r, text, size, prio }] i kartkoordinater.
  // Prøver over, til høyre, til venstre og under prikken; navn uten plass skjules (de vises ved peker).
  // Fase 27: item.inside = navnet får plass inni landet (prøves først). Navn lenger unna får lead (enden av streken).
  // blocked = andre bokser som er opptatt (f.eks. nyhetsikonene). Gir { id: { x, y, anchor, inside, lead } | null }.
  function layoutLabels(items, bounds, blocked) {
    var placed = (blocked || []).slice(), out = {};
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
      // Fase 27: store land får navnet inni landet, under prikken.
      if (it.inside) tries.unshift({ x: it.x, y: it.y + it.r + gap + hgt * 0.8, anchor: 'middle', inside: true, box: { x: it.x - w / 2, y: it.y + it.r + gap, w: w, h: hgt } });
      // ... og får ingen av plassene ved prikken, prøves de samme retningene lenger unna, med en strek til prikken.
      var far = it.r + hgt * 2.2;
      tries.push(
        { x: it.x + far, y: it.y - far * 0.6, anchor: 'start', lead: { x: it.x + far - gap, y: it.y - far * 0.6 - hgt * 0.3 }, box: { x: it.x + far, y: it.y - far * 0.6 - hgt * 0.8, w: w, h: hgt } },
        { x: it.x - far, y: it.y - far * 0.6, anchor: 'end', lead: { x: it.x - far + gap, y: it.y - far * 0.6 - hgt * 0.3 }, box: { x: it.x - far - w, y: it.y - far * 0.6 - hgt * 0.8, w: w, h: hgt } },
        { x: it.x + far, y: it.y + far * 0.6 + hgt * 0.6, anchor: 'start', lead: { x: it.x + far - gap, y: it.y + far * 0.6 + hgt * 0.3 }, box: { x: it.x + far, y: it.y + far * 0.6 - hgt * 0.2, w: w, h: hgt } },
        { x: it.x - far, y: it.y + far * 0.6 + hgt * 0.6, anchor: 'end', lead: { x: it.x - far + gap, y: it.y + far * 0.6 + hgt * 0.3 }, box: { x: it.x - far - w, y: it.y + far * 0.6 - hgt * 0.2, w: w, h: hgt } }
      );
      var ok = tries.find(function (t) { return !hits(t.box); });
      out[it.id] = ok ? { x: ok.x, y: ok.y, anchor: ok.anchor, inside: !!ok.inside, lead: ok.lead || null } : null;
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
        state.fx[m.id] = Math.max(m.fxFloor || 0.6, spot(state, m.id) * (1 - drop));
        News.report(state, 'fx', { country: name(m), cur: m.currency, pct: Math.round(drop * 100) }, { icon: '💱', tag: 'Verden', tone: 'bad', market: m.id });
        if (mine) Engine.log(state, 'bad', '💱 Valutakrise i ' + name(m) + '! ' + m.currency + ' falt ' + Math.round(drop * 100) +
          ' % mot kronen, og alt du tjener der er verdt mindre.', 'crisis');
      }
      if (n() < m.risk.unrest && !state.marketModifiers[m.id]) {
        state.marketModifiers[m.id] = { mult: c.unrestMult, days: c.unrestDays, label: 'Politisk uro' };
        News.report(state, 'unrest', { country: name(m), city: m.city }, { icon: '🪧', tag: 'Verden', tone: 'bad', market: m.id });
        if (mine) Engine.log(state, 'bad', '🪧 Politisk uro i ' + name(m) + '. Selskapene dine der får ' + Math.round((1 - c.unrestMult) * 100) +
          ' % mindre omsetning i ' + c.unrestDays + ' dager.', 'crisis');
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

  var COUNTRIES = MapData.countries || {};
  var VIEWS = MapData.views;

  // Fase 27: Natural Earth-projeksjonen (Šavrič m.fl.) – runde kanter, lite forvrengt mot polene.
  function ne(lon, lat) {
    var l = lon * Math.PI / 180, p = lat * Math.PI / 180, p2 = p * p, p4 = p2 * p2;
    return {
      x: l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * p2 * (0.003971 - 0.001529 * p2))),
      y: p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))
    };
  }
  var TOP = 85, BOTTOM = -60;
  var SCALE = 1000 / (2 * ne(180, 0).x);
  var MAP = { width: 1000, height: Math.ceil((ne(0, TOP).y - ne(0, BOTTOM).y) * SCALE), top: TOP, bottom: BOTTOM };

  function project(lon, lat) {
    var q = ne(lon, Math.max(BOTTOM, Math.min(TOP, lat)));
    return { x: 500 + q.x * SCALE, y: (ne(0, TOP).y - q.y) * SCALE };
  }

  // Omrisset av kloden (havet), og gradnettet: lengdegrader hver 30. og breddegrader hver 20.
  function outline() {
    var pts = [], lat;
    for (lat = TOP; lat >= BOTTOM; lat -= 5) pts.push(project(180, lat));
    for (lat = BOTTOM; lat <= TOP; lat += 5) pts.push(project(-180, lat));
    return pts;
  }
  function graticule() {
    var lines = [], lon, lat, line;
    for (lon = -150; lon <= 150; lon += 30) {
      line = [];
      for (lat = BOTTOM; lat <= TOP; lat += 5) line.push(project(lon, lat));
      lines.push(line);
    }
    for (lat = -40; lat <= 80; lat += 20) lines.push([project(-180, lat), project(180, lat)]);
    return lines;
  }

  // Der prikken for et land står: midt i landet (Natural Earth), ellers hovedstaden.
  function anchor(id) {
    var l = MapData.labels && MapData.labels[id], m = market(id);
    return l ? project(l[0], l[1]) : project(m.lon, m.lat);
  }

  // ViewBox (SVG-koordinater) for et utsnitt av kartet, utvidet til kartets forhold mellom bredde og høyde.
  function viewBox(name) {
    var v = VIEWS[name] || VIEWS.verden;
    if (!VIEWS[name] || name === 'verden') return { x: 0, y: 0, w: MAP.width, h: MAP.height };
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (var i = 0; i <= 8; i++) for (var j = 0; j <= 8; j++) {
      var q = project(v.w + (v.e - v.w) * i / 8, v.s + (v.n - v.s) * j / 8);
      x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
    }
    var ratio = MAP.height / MAP.width, w = x1 - x0, h = y1 - y0;
    if (h / w < ratio) { var nh = w * ratio; y0 -= (nh - h) / 2; h = nh; } else { var nw = h / ratio; x0 -= (nw - w) / 2; w = nw; }
    return clampView({ x: x0, y: y0, w: w, h: h });
  }

  // Hvor navnet står i forhold til prikken [dx, dy, tekstjustering], så navnene i Europa ikke kolliderer.
  var LABELS = {
    norge: [-14, -10, 'end'], sverige: [14, -10, 'start'], danmark: [14, 8, 'start'],
    tyskland: [14, 26, 'start'], uk: [-14, 10, 'end']
  };

  // ---------- Fase 28: tidsreise og byklynger ----------

  // Antall selskaper per land akkurat nå: { sverige: 2, ... }.
  function marketCounts(state) {
    var out = {};
    state.subsidiaries.forEach(function (s) { out[s.market] = (out[s.market] || 0) + 1; });
    return out;
  }

  // Ett punkt per år: [{ year, markets, guessed }]. Året nå er levende. Gamle lagringer uten tall for året
  // gjettes ut fra når selskapene du har nå ble startet (solgte selskaper er da ikke med: guessed = true).
  function mapTimeline(state) {
    var perYear = Config.monthLength * 12, now = Math.max(1, Math.ceil(state.day / perYear)), out = [];
    for (var y = 1; y <= now; y++) {
      var snap = (state.yearHistory || []).find(function (h) { return h.year === y && h.markets; });
      var markets, guessed = false;
      if (y === now) markets = marketCounts(state);
      else if (snap) markets = snap.markets;
      else {
        guessed = true;
        markets = {};
        state.subsidiaries.forEach(function (s) {
          if ((s.foundedDay || 0) <= y * perYear) markets[s.market] = (markets[s.market] || 0) + 1;
        });
      }
      out.push({ year: y, markets: markets, guessed: guessed });
    }
    return out;
  }

  // Byene utenom hovedbyen der du har selskaper, gruppert per land, med midtpunkt (for klyngene når kartet er zoomet ut).
  // Gir [{ market, cities: [{ name, lon, lat, count }], lon, lat, count }].
  function cityGroups(state) {
    var by = {};
    state.subsidiaries.forEach(function (s) {
      var m = market(s.market);
      if (!s.city || s.city === m.city) return;
      var c = cities(s.market).find(function (x) { return x.name === s.city; });
      if (!c) return;
      var g = by[s.market] || (by[s.market] = { market: s.market, cities: [], count: 0 });
      var e = g.cities.find(function (x) { return x.name === c.name; });
      if (e) e.count++; else g.cities.push({ name: c.name, lon: c.lon, lat: c.lat, count: 1 });
      g.count++;
    });
    return Object.keys(by).map(function (id) {
      var g = by[id];
      g.lon = g.cities.reduce(function (a, c) { return a + c.lon; }, 0) / g.cities.length;
      g.lat = g.cities.reduce(function (a, c) { return a + c.lat; }, 0) / g.cities.length;
      return g;
    });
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

  return { market: market, fx: fx, tick: tick, risks: risks, name: name, culture: culture, cities: cities, COUNTRIES: COUNTRIES, WORLD: MapData.world, outline: outline, graticule: graticule, anchor: anchor,
    marketCounts: marketCounts, mapTimeline: mapTimeline, cityGroups: cityGroups,
    recordFx: recordFx, marketStats: marketStats, mapValue: mapValue, MAP_MODES: MAP_MODES, layoutLabels: layoutLabels, MAP: MAP, LABELS: LABELS, project: project, viewBox: viewBox,
    clampView: clampView, zoomView: zoomView, panView: panView, MIN_WIDTH: MIN_WIDTH,
    spot: spot, hedgeFee: hedgeFee, hedgeProblem: hedgeProblem, hedge: hedge, unhedge: unhedge };
})();
