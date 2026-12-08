// Fase 32: kundeklubben. Bygger på lojalitetsprogrammet fra fase 22 (Marketing, id «lojalitet»).
// Medlemmene er stamkunder: de handler jevnt, uavhengig av sesong, tilfeldig støy og konkurrenter,
// men melder seg ut når hyllene er tomme eller prisen blir for høy.
// state.club = { members, cap, joined, left, best }
var Club = (function () {
  function cfg() { return Config.club; }

  function ensure(state) {
    if (!state.club) state.club = { members: 0, cap: 0, joined: 0, left: 0, best: 0 };
    return state.club;
  }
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
    var before = cl.members, out = 0;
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
    if (t.demand > 0 && t.lostCustomers > 0) out += cl.members * (t.lostCustomers / t.demand) * c.emptyChurn;
    var b = Engine.industry(state);
    if (state.business.price > b.referencePrice * Products.priceFactor(state) * c.expensive) out += cl.members * c.priceChurn;
    out = Math.min(cl.members, out);
    cl.members -= out;
    cl.left += out;
    if (cl.members < 0.5 && !on(state)) cl.members = 0;
    cl.best = Math.max(cl.best, cl.members);
    if (before < 1000 && cl.members >= 1000) {
      Timeline.add(state, '💳', 'Kundeklubben til ' + state.business.name + ' fikk tusen medlemmer.', { key: 'club-1000' });
    }
    var lostNow = before >= 20 && t.demand > 0 && t.lostCustomers / t.demand > 0.25;
    if (lostNow && !cl.warned) {
      cl.warned = true;
      Engine.log(state, 'warn', '💳 Medlemmene i kundeklubben går tomhendte hjem og begynner å melde seg ut. Lag mer!');
    } else if (!lostNow && t.lostCustomers === 0) cl.warned = false;
  }

  return { ensure: ensure, members: members, on: on, demand: demand, capFor: capFor, tick: tick };
})();
