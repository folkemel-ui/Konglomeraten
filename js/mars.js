// Fase 106: Mars som marked (Config.mars, state.mars = { opened, storms }). Åpner når kolonien (Config.mars.needs) har landet.
// Mars står ikke i Config.markets: World.market('mars') gir Config.mars, så kode som går gjennom landene på jorda er uendret.
// Støvstormer er en markedsendring (state.marketModifiers.mars) med egen tilfeldighet: Investments.dayNoise(dag, 10600).
var Mars = (function () {
  function cfg() { return Config.mars; }
  function market() { return cfg(); }
  function open(state) {
    return !!(state.space && Space.reached(state, cfg().needs) && Focus.on(state, 'space'));
  }
  function m(state) { if (!state.mars) state.mars = { opened: null, storms: 0, orders: [] }; if (!state.mars.orders) state.mars.orders = []; return state.mars; }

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
  // ---------- Fase 107: datterselskaper på Mars ----------
  // Utstyret til et nytt selskap eller en utvidelse går med neste rakett: i vinduet nå, ellers når det åpner, og så reisen.
  function arrival(state) {
    var next = Space.windowOpen(state.day) ? 0 : Space.windowIn(state.day);
    return state.day + next + cfg().travel;
  }
  function orders(state) { return (state.mars && state.mars.orders) || []; }
  function orderPlan(state, sectorId) {
    var cost = Group.setupCost(sectorId, 'mars'), arrive = arrival(state), problem = null;
    if (!open(state)) problem = 'Mars er ikke et marked ennå';
    else if (!Config.sectors[sectorId]) problem = 'Velg en bransje';
    else if (state.money < cost) problem = 'Mangler ' + Engine.formatMoney(cost - state.money);
    return { cost: cost, arrive: arrive, days: arrive - state.day, waits: !Space.windowOpen(state.day), problem: problem };
  }
  function order(state, sectorId) {
    var p = orderPlan(state, sectorId);
    if (p.problem) return false;
    state.money -= p.cost;
    m(state).orders = orders(state).concat([{ kind: 'new', sector: sectorId, day: state.day, arrive: p.arrive, cost: p.cost }]);
    var s = Config.sectors[sectorId];
    Engine.inArea('konsern', function () {
      Engine.log(state, 'info', '🚀 ' + s.label + ' på Mars er bestilt (' + Engine.formatMoney(p.cost) + '). ' +
        (p.waits ? 'Utstyret går med neste oppskytingsvindu og er framme om ' + p.days + ' dager.' : 'Utstyret er framme om ' + p.days + ' dager.'));
    });
    return true;
  }
  function upgradeProblem(state, sub) {
    return orders(state).some(function (o) { return o.kind === 'upgrade' && o.sub === sub.id; }) ? 'Utvidelsen er allerede på vei' : null;
  }
  // Kalles fra Group.upgrade for selskaper på Mars: betales nå, nivået kommer når utstyret er framme.
  function orderUpgrade(state, sub, cost) {
    if (upgradeProblem(state, sub)) return false;
    var arrive = arrival(state);
    state.money -= cost;
    m(state).orders = orders(state).concat([{ kind: 'upgrade', sub: sub.id, day: state.day, arrive: arrive, cost: cost }]);
    Engine.log(state, 'info', '🚀 ' + sub.name + ': utvidelsen til nivå ' + (sub.level + 1) + ' er betalt (' + Engine.formatMoney(cost) + ') og er framme om ' + (arrive - state.day) + ' dager.');
    return true;
  }
  function deliver(state) {
    var due = orders(state).filter(function (o) { return state.day >= o.arrive; });
    if (!due.length) return;
    m(state).orders = orders(state).filter(function (o) { return state.day < o.arrive; });
    due.forEach(function (o) {
      Engine.inArea('konsern', function () {
        if (o.kind === 'upgrade') {
          var sub = Group.find(state, o.sub);
          if (!sub) return;
          sub.level = Math.min(Config.group.maxLevel, sub.level + 1);
          sub.upgradedDay = state.day;
          Engine.log(state, 'good', '🚀 ' + sub.name + ': utstyret er framme, nivå ' + sub.level + '.');
          return;
        }
        var city = Group.nextCity(state, 'mars');
        var first = !state.subsidiaries.some(function (x) { return x.market === 'mars'; });
        var sub2 = Group.addSubsidiary(state, { name: Group.subName(state, o.sector, city), sector: o.sector, market: 'mars', city: city });
        sub2.foundedDay = state.day;
        state.stats.established += 1;
        Engine.log(state, 'good', '🔴 ' + sub2.name + ' har åpnet på Mars.' + (sub2.management === 'manual' ? ' Du leder det selv.' : ' Trenger en leder.'));
        if (first) Timeline.add(state, '🔴', 'Første selskap på Mars: ' + sub2.name + '.', { key: 'mars-first', big: true });
      });
    });
  }
  // Ulykker: hvert selskap kan få trykkfall eller brann i modulen (ingen salg i noen dager).
  function accidents(state) {
    var a = cfg().accident;
    state.subsidiaries.forEach(function (sub, i) {
      if (sub.market !== 'mars') return;
      if (sub.marsDown > 0) return;
      var r = Investments.dayNoise(state.day, 10700 + sub.id % 97);
      if (r() >= a.chance) return;
      sub.marsDown = a.days;
      Engine.inArea('konsern', function () {
        Engine.log(state, 'bad', '⚠️ ' + sub.name + ': trykkfall i modulen. Stengt i ' + a.days + ' dager.');
      });
    });
  }
  // Faktorene (brukes i Group): omsetning, frakt og faste kostnader.
  function techLevel(state) { return Frontier.techLevel(state); }
  function subFactor(state, sub) {
    if (sub.market !== 'mars') return 1;
    return sub.marsDown > 0 ? 0 : cfg().revenueMult;
  }
  function freightFactor(state) { var t = cfg().tech; return Math.max(t.min, 1 - t.freight * techLevel(state)); }
  function fixedFactor(state, sub) {
    if (sub.market !== 'mars') return 1;
    var t = cfg().tech;
    return Math.max(t.min, 1 - t.fixed * techLevel(state));
  }
  function freightRate(state, sub) { return sub.market === 'mars' ? cfg().freight * freightFactor(state) : 0; }
  function subs(state) { return state.subsidiaries.filter(function (x) { return x.market === 'mars'; }); }

  function stormNow(state) { var mm = state.marketModifiers.mars; return mm && mm.storm ? mm : null; }
  // Sjansen for minst én storm i året.
  function stormsPerYear() { return 1 - Math.pow(1 - cfg().risk.storm, 12); }

  // Hver dag (fra Engine.tick). Åpningen merkes én gang, stormene avgjøres ved månedsslutt.
  function tick(state) {
    if (!open(state)) return;
    var s = m(state);
    deliver(state);   // fase 107
    state.subsidiaries.forEach(function (x) { if (x.marsDown > 0) x.marsDown -= 1; });
    if (state.day % Config.monthLength === 0) accidents(state);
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

  // Fase 145: raden i poengsummen – nivåene i selskapene på Mars (fase 107).
  function scorePart(state, c) {
    var list = subs(state);
    if (!list.length) return null;
    var lv = list.reduce(function (s, x) { return s + x.level; }, 0);
    return { id: 'mars', label: 'Mars', detail: list.length + (list.length === 1 ? ' selskap' : ' selskaper') + ', nivå ' + lv + ' i alt', points: lv * (c.perMarsLevel || 0) };
  }

  return { scorePart: scorePart, market: market, open: open, fits: fits, transport: transport, stormNow: stormNow, stormsPerYear: stormsPerYear, tick: tick,
    arrival: arrival, orders: orders, orderPlan: orderPlan, order: order, orderUpgrade: orderUpgrade, upgradeProblem: upgradeProblem,
    subFactor: subFactor, freightRate: freightRate, freightFactor: freightFactor, fixedFactor: fixedFactor, subs: subs };
})();
// Fase 144: faktorene modulen melder inn (Engine.addFactor)
Engine.addFactor('subRevenue', 'mars', Mars.subFactor, { order: 170, label: 'Mars' });   // fase 107
