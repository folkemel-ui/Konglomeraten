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
    Engine.log(state, 'info', 'Kampanje startet: ' + ch.label + ' (' + Engine.formatMoney(price) + ', ' + ch.days + ' dager).');
    return true;
  }

  function changeReputation(state, delta) {
    state.reputation = Math.max(0, Math.min(100, state.reputation + delta));
  }

  // Samlet ekstra etterspørsel fra kampanjer og merkevare (0.3 = +30 %).
  function demandBonus(state) {
    var campaigns = state.campaigns.reduce(function (s, c) { return s + channel(c.channelId).demand; }, 0);
    return campaigns + state.brand * Config.marketing.brandDemand;
  }

  function reputationMultiplier(state) {
    return 0.6 + 0.8 * state.reputation / 100;
  }

  // t = dagens tall fra Engine.tick (kunder, tapte kunder osv.)
  function tick(state, t) {
    state.campaigns.forEach(function (c) { c.daysLeft -= 1; });
    state.campaigns = state.campaigns.filter(function (c) {
      if (c.daysLeft <= 0) {
        Engine.log(state, 'info', 'Kampanjen «' + channel(c.channelId).label + '» er ferdig.');
        return false;
      }
      return true;
    });
    state.brand = Math.max(0, state.brand - Config.marketing.brandDecayPerDay * Projects.brandDecayFactor(state));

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
    tick: tick
  };
})();
