// Markedsføring, merkevare og omdømme.
var Marketing = (function () {
  function channel(id) {
    return Config.marketing.channels.find(function (c) { return c.id === id; });
  }

  function isRunning(state, id) {
    return state.campaigns.some(function (c) { return c.channelId === id; });
  }

  function canStart(state, id) {
    var ch = channel(id);
    return ch && !isRunning(state, id) && state.money >= cost(state, id);
  }

  // Pris på en kampanje (eget mediehus halverer den).
  function cost(state, id) {
    return Math.round(channel(id).cost * Projects.campaignCostFactor(state));
  }

  function start(state, id) {
    if (!canStart(state, id)) return false;
    var ch = channel(id);
    var price = cost(state, id);
    state.money -= price;
    Engine.addCost(state, price, 'markedsforing');
    state.campaigns.push({ id: state.nextId++, channelId: id, daysLeft: ch.days });
    state.brand = Math.min(100, state.brand + ch.brand);
    changeReputation(state, ch.reputation);
    state.stats.campaigns += 1;
    Engine.log(state, 'info', '«' + ch.label + '» i gang: ' + ch.days + ' dager, ' + Engine.formatMoney(price) + '.');
    return true;
  }

  function changeReputation(state, delta) {
    state.reputation = Math.max(0, Math.min(100, state.reputation + delta));
  }

  // ---------- Fase 22: faste programmer ----------
  // state.programs = { id: { on: bool, level: 0–1, since: dag } }
  function program(id) { return Config.marketing.programs.find(function (p) { return p.id === id; }); }
  function prog(state, id) { return (state.programs || {})[id] || { on: false, level: 0 }; }
  function programLevel(state, id) { return prog(state, id).level; }

  // Fast pris per måned (lojalitetsprogrammet koster i stedet en andel av salget).
  function programMonthly(state, id) {
    var p = program(id);
    if (!p.monthly) return 0;
    return Math.round(p.monthly * (1 + 0.5 * (state.business.outlets - 1)) * Projects.campaignCostFactor(state) / 100) * 100;
  }

  function programProblem(state, id) {
    var p = program(id);
    if (!p) return 'Ukjent program';
    if (prog(state, id).on) return 'Kjører allerede';
    if (p.monthly && state.money < programMonthly(state, id)) return 'Ikke nok penger';
    return null;
  }

  function setProgram(state, id, on) {
    var p = program(id);
    if (!p) return false;
    if (on && programProblem(state, id)) return false;
    var x = state.programs[id] || (state.programs[id] = { on: false, level: 0, since: 0 });
    if (!!x.on === !!on) return false;
    x.on = !!on;
    x.since = state.day;
    Engine.log(state, 'info', p.icon + ' ' + (on ? 'Du startet «' + p.label + '». Effekten bygger seg opp de neste månedene.'
      : 'Du stoppet «' + p.label + '». Effekten blir borte litt etter litt.'));
    return true;
  }

  // Hver dag: programmene bygges opp eller faller, og koster penger. revenue = dagens salg.
  function programTick(state, revenue) {
    Config.marketing.programs.forEach(function (p) {
      var x = state.programs[p.id];
      if (!x) return;
      if (x.on) {
        var c = p.revenueShare ? revenue * p.revenueShare : programMonthly(state, p.id) / Config.monthLength;
        if (c > 0) { state.money -= c; Engine.addCost(state, c, 'markedsforing'); }
        var before = x.level;
        if (p.id === 'hovedsponsor') state.stats.sponsorDays = (state.stats.sponsorDays || 0) + 1;   // fase 33: byens lag husker sponsoren
        x.level = Math.min(1, x.level + (1 - x.level) * p.build);
        if (before < 0.75 && x.level >= 0.75) Engine.log(state, 'good', p.icon + ' «' + p.label + '» er godt i gang og gir nesten full effekt.');
        if (p.reputation) changeReputation(state, p.reputation * x.level);
      } else {
        x.level = Math.max(0, x.level * (1 - p.decay));
        if (x.level < 0.005) delete state.programs[p.id];
      }
    });
  }

  // Lojale kunder går ikke så lett til konkurrentene (deler konkurrentenes «tyveri» på dette).
  function loyaltyProtection(state) {
    var p = program('lojalitet');
    return 1 + p.protection * programLevel(state, 'lojalitet');
  }

  // Samlet ekstra etterspørsel fra kampanjer og merkevare (0.3 = +30 %).
  function demandBonus(state) {
    var campaigns = state.campaigns.reduce(function (s, c) { return s + channel(c.channelId).demand; }, 0);
    var programs = Config.marketing.programs.reduce(function (s, p) { return s + p.demand * programLevel(state, p.id); }, 0);
    return campaigns + programs + state.brand * Config.marketing.brandDemand;
  }

  // Fase 43: hva mer markedsføring gir i dag. extra = ekstra etterspørsel (0.2 = +20 %).
  // Flere kunder hjelper bare så langt du har kapasitet til å lage mer (spare); resten går tomhendt.
  function estimate(state, extra, days) {
    var walk = Engine.walkInDemand(state);
    var more = walk * extra / (1 + demandBonus(state));
    var spare = Math.max(0, Engine.capacity(state) - Engine.expectedDemand(state));
    var sellable = Math.min(more, spare);
    var margin = state.business.price - Engine.unitCost(state);
    return { customers: more, spare: spare, sellable: sellable, margin: margin, days: days,
      profit: Math.round(sellable * margin * days), noRoom: spare < 1 };
  }
  function campaignEstimate(state, id) {
    var ch = channel(id), e = estimate(state, ch.demand, ch.days);
    e.cost = cost(state, id);
    return e;
  }
  // Et program ved full effekt, for én måned (det tar tid å bygge det opp).
  function programEstimate(state, id) {
    var p = program(id);
    if (!p || !p.demand) return null;
    var e = estimate(state, p.demand, Config.monthLength);
    e.cost = p.revenueShare ? null : programMonthly(state, id);
    return e;
  }

  function reputationMultiplier(state) {
    return 0.6 + 0.8 * state.reputation / 100;
  }

  // t = dagens tall fra Engine.tick (kunder, tapte kunder osv.)
  function tick(state, t) {
    state.campaigns.forEach(function (c) { c.daysLeft -= 1; });
    state.campaigns = state.campaigns.filter(function (c) {
      if (c.daysLeft <= 0) {
        Engine.log(state, 'info', '«' + channel(c.channelId).label + '» er over.');
        return false;
      }
      return true;
    });
    state.brand = Math.max(0, state.brand - Config.marketing.brandDecayPerDay * Projects.brandDecayFactor(state));
    if (state.programs) programTick(state, t.revenue || 0);
    Club.tick(state, t);   // fase 32: medlemmene i kundeklubben

    // Omdømme: kunder som går tomhendt blir sure, fornøyde kunder sprer det gode ordet.
    if (t.demand > 0) {
      var lostShare = t.lostCustomers / t.demand;
      if (lostShare > 0.25) changeReputation(state, -0.3);
      else if (lostShare === 0 && state.business.price <= Engine.industry(state).referencePrice) changeReputation(state, 0.05);
    }
    // Omdømmet glir sakte tilbake mot 50.
    // Omdømmet ditt som leder trekker selskapets omdømme opp eller ned.
    changeReputation(state, (Config.marketing.startReputation + Personal.repBonus(state) - state.reputation) * 0.003);
  }

  return {
    channel: channel,
    isRunning: isRunning,
    canStart: canStart,
    cost: cost,
    start: start,
    changeReputation: changeReputation,
    demandBonus: demandBonus,
    reputationMultiplier: reputationMultiplier,
    tick: tick,
    program: program, programLevel: programLevel, programMonthly: programMonthly, programProblem: programProblem,
    setProgram: setProgram, loyaltyProtection: loyaltyProtection,
    estimate: estimate, campaignEstimate: campaignEstimate, programEstimate: programEstimate
  };
})();
// Fase 144: faktorene modulen melder inn (Engine.addFactor)
Engine.addFactor('demand', 'marketing', function (s) { return 1 + Marketing.demandBonus(s); }, { order: 40, label: 'Markedsføring' });
Engine.addFactor('demand', 'reputation', Marketing.reputationMultiplier, { order: 50, label: 'Omdømme' });
