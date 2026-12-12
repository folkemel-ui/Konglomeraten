// Fase 106: Mars som marked (Config.mars, state.mars = { opened, storms }). Åpner når kolonien (Config.mars.needs) har landet.
// Mars står ikke i Config.markets: World.market('mars') gir Config.mars, så kode som går gjennom landene på jorda er uendret.
// Støvstormer er en markedsendring (state.marketModifiers.mars) med egen tilfeldighet: Investments.dayNoise(dag, 10600).
var Mars = (function () {
  function cfg() { return Config.mars; }
  function market() { return cfg(); }
  function open(state) {
    return !!(state.space && Space.reached(state, cfg().needs) && Focus.on(state, 'space'));
  }
  function m(state) { if (!state.mars) state.mars = { opened: null, storms: 0 }; return state.mars; }

  // Bransjene etter hvor godt de passer på Mars (World.culture), med en kort grunn.
  function fits() {
    return Object.keys(Config.sectors).map(function (id) {
      var s = Config.sectors[id];
      return { id: id, label: s.label, icon: s.icon, fit: World.culture(cfg(), id), why: cfg().why[id] || '' };
    }).sort(function (a, b) { return b.fit - a.fit; });
  }
  // Frakten: egne raketter i hvert oppskytingsvindu.
  function transport(state) {
    var w = Config.space.mars;
    return { share: cfg().freight, every: w.every, open: Space.windowOpen(state.day), next: Space.windowIn(state.day), left: Space.windowLeft(state.day),
      months: Math.round(w.every / Config.monthLength) };
  }
  function stormNow(state) { var mm = state.marketModifiers.mars; return mm && mm.storm ? mm : null; }
  // Sjansen for minst én storm i året.
  function stormsPerYear() { return 1 - Math.pow(1 - cfg().risk.storm, 12); }

  // Hver dag (fra Engine.tick). Åpningen merkes én gang, stormene avgjøres ved månedsslutt.
  function tick(state) {
    if (!open(state)) return;
    var s = m(state);
    if (!s.opened) {
      s.opened = state.day;
      Engine.inArea('konsern', function () {
        Engine.log(state, 'good', '🔴 Mars er et marked: kolonien trenger strøm, boliger og mat, og alt fraktes med dine egne raketter.');
      });
      Timeline.add(state, '🔴', 'Mars ble et marked for konsernet.', { key: 'mars-market' });
      return;
    }
    if (state.day % Config.monthLength !== 0 || stormNow(state)) return;
    var r = Investments.dayNoise(state.day, 10600);
    if (r() >= cfg().risk.storm) return;
    var st = cfg().storm;
    state.marketModifiers.mars = { mult: st.mult, days: st.days, label: 'Støvstorm', storm: true };
    s.storms += 1;
    var mine = state.subsidiaries.filter(function (x) { return x.market === 'mars'; }).length;
    Engine.inArea('konsern', function () {
      Engine.log(state, 'warn', '🌪️ Støvstorm på Mars: solcellene dekkes av støv' + (mine ? ', og selskapene der selger halvparten i ' + st.days + ' dager.' : '.'));
    });
    News.add(state, 'Støvstorm over kolonien på Mars', { icon: '🌪️', tag: 'Rommet', tone: 'bad', market: 'mars' });
  }

  return { market: market, open: open, fits: fits, transport: transport, stormNow: stormNow, stormsPerYear: stormsPerYear, tick: tick };
})();
