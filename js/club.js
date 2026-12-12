// Fase 32: kundeklubben. Bygger på lojalitetsprogrammet fra fase 22 (Marketing, id «lojalitet»).
// Medlemmene er stamkunder: de handler jevnt, uavhengig av sesong, tilfeldig støy og konkurrenter,
// men melder seg ut når hyllene er tomme eller prisen blir for høy.
// state.club = { members, cap, joined, left, best }
var Club = (function () {
  function cfg() { return Config.club; }

  function ensure(state) {
    if (!state.club) state.club = { members: 0, cap: 0, joined: 0, left: 0, best: 0 };
    var cl = state.club;
    if (!cl.days) cl.days = [];   // fase 78: [inn, ut, ut på grunn av tomme hyller] per dag
    if (!cl.hist) cl.hist = [];   // fase 78: medlemmer ved dagens slutt
    return cl;
  }
  // Fase 78: inn og ut siste 30 dager, og tomme hyller nylig.
  function recent(state, n) {
    var cl = state.club, d = cl && cl.days ? cl.days.slice(-(n || cfg().days)) : [];
    var r = { joined: 0, left: 0, empty: 0, days: d.length };
    d.forEach(function (x) { r.joined += x[0]; r.left += x[1]; r.empty += x[2] || 0; });
    r.net = r.joined - r.left;
    return r;
  }
  function emptyLoss(state) { return recent(state, cfg().alertDays).empty; }
  // Besøk fra stamkundene i en måned (hele tall).
  function monthlyVisits(state) { return Math.round(demand(state) * Config.monthLength); }
  function members(state) { return state.club ? state.club.members : 0; }
  function on(state) { var x = (state.programs || {}).lojalitet; return !!(x && x.on); }

  // Kunder fra klubben i dag (legges til de vanlige kundene i Engine.expectedDemand).
  function demand(state) { return members(state) * cfg().visitRate; }

  // Hvor mange medlemmer det er plass til: følger hvor mange vanlige kunder du har.
  function capFor(state) { return Math.round(Engine.walkInDemand(state) * cfg().capPerCustomer); }

  // Hver dag etter salget. t = dagens tall fra Engine.tick.
  function tick(state, t) {
    var cl = ensure(state), c = cfg();
    if (!cl.members && !on(state)) return;
    var before = cl.members, out = 0, join78 = cl.joined;
    if (on(state)) {
      cl.cap = capFor(state);
      var room = cl.cap > 0 ? Math.max(0, 1 - cl.members / cl.cap) : 0;
      var join = (t.sold || 0) * c.joinRate * Marketing.programLevel(state, 'lojalitet') * room;
      cl.members += join;
      cl.joined += join;
      out = cl.members * c.churn;
    } else {
      out = cl.members * c.offDecay;
    }
    var empty = 0;
    if (t.demand > 0 && t.lostCustomers > 0) { empty = cl.members * (t.lostCustomers / t.demand) * c.emptyChurn; out += empty; }
    var b = Engine.industry(state);
    if (state.business.price > b.referencePrice * Products.priceFactor(state) * c.expensive) out += cl.members * c.priceChurn;
    out = Math.min(cl.members, out);
    empty = Math.min(empty, out);
    cl.members -= out;
    cl.left += out;
    // Fase 78: dagens tall til historikken
    cl.days.push([round2(cl.joined - join78), round2(out), round2(empty)]);
    if (cl.days.length > c.days) cl.days.shift();
    cl.hist.push(Math.round(cl.members));
    if (cl.hist.length > c.hist) cl.hist.shift();
    if (cl.members < 0.5 && !on(state)) cl.members = 0;
    cl.best = Math.max(cl.best, cl.members);
    if (before < 1000 && cl.members >= 1000) {
      Timeline.add(state, '💳', 'Kundeklubben til ' + state.business.name + ' fikk tusen medlemmer.', { key: 'club-1000' });
    }
    var lostNow = before >= 20 && t.demand > 0 && t.lostCustomers / t.demand > 0.25;
    if (lostNow && !cl.warned) {
      cl.warned = true;
      Engine.log(state, 'warn', '💳 Medlemmene i kundeklubben ' + Engine.shortage(state).went + ' og begynner å melde seg ut.');
    } else if (!lostNow && t.lostCustomers === 0) cl.warned = false;
  }

  function round2(x) { return Math.round(x * 100) / 100; }

  return { ensure: ensure, members: members, on: on, demand: demand, capFor: capFor, tick: tick, recent: recent, emptyLoss: emptyLoss, monthlyVisits: monthlyVisits };
})();
