// Private investeringer med den private formuen: aksjefond, utleieboliger og oppstartsselskaper.
// Ren logikk. state.investments = { fund, fundPaid, properties: [{ id, value, boughtDay }], startups: [{ id, name, amount, resolveDay }] }.
var Investments = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.investments; }
  function inv(state) { return state.investments; }

  var STARTUPS = ['Fjordbyte', 'Solsnø', 'Nordlab', 'Grønnstrøm', 'Havbruk AI', 'Lynpost', 'Bølge Bio', 'Tindra', 'Skyfri', 'Mosekraft'];

  // ---------- Aksjefond ----------
  function deposit(state, amount) {
    amount = Math.min(Math.round(amount), Math.floor(state.personalWealth));
    if (amount <= 0) return false;
    state.personalWealth -= amount;
    inv(state).fund += amount;
    inv(state).fundPaid += amount;
    Engine.log(state, 'info', '📈 Du satte ' + fmt(amount) + ' i aksjefond.');
    return true;
  }

  function withdraw(state, amount) {
    var i = inv(state);
    amount = Math.min(amount, i.fund);
    if (i.fund - amount < 1) amount = i.fund;   // ta ut alt, også øreavrunding
    if (amount < 1) return false;
    i.fundPaid = i.fund > 0 ? i.fundPaid * (1 - amount / i.fund) : 0;
    i.fund -= amount;
    state.personalWealth += amount;
    Engine.log(state, 'info', '📈 Du tok ut ' + fmt(amount) + ' fra aksjefondet.');
    return true;
  }

  // ---------- Utleieboliger ----------
  function propertyPrice(state) {
    // Boligprisene stiger over tid
    return Math.round(cfg().property.price * Math.pow(1 + cfg().property.appreciation, state.day / 360) / 10000) * 10000;
  }

  function buyProperty(state) {
    var price = propertyPrice(state);
    if (state.personalWealth < price || inv(state).properties.length >= cfg().property.max) return false;
    state.personalWealth -= price;
    inv(state).properties.push({ id: state.nextId++, value: price, boughtDay: state.day });
    Engine.log(state, 'info', '🏘️ Du kjøpte en utleiebolig for ' + fmt(price) + '.');
    return true;
  }

  function sellProperty(state, id) {
    var i = inv(state);
    var p = i.properties.find(function (x) { return x.id === id; }) || i.properties[0];
    if (!p) return false;
    var got = Math.round(p.value * cfg().property.sellShare);
    state.personalWealth += got;
    i.properties = i.properties.filter(function (x) { return x !== p; });
    Engine.log(state, 'info', '🏘️ Du solgte en utleiebolig for ' + fmt(got) + ' (etter megler og omkostninger).');
    return true;
  }

  // ---------- Oppstartsselskaper ----------
  function invest(state, rand) {
    rand = rand || Math.random;
    var c = cfg().startup;
    if (state.personalWealth < c.ticket || inv(state).startups.length >= c.max) return false;
    state.personalWealth -= c.ticket;
    var years = c.minYears + rand() * (c.maxYears - c.minYears);
    var name = STARTUPS[Math.floor(rand() * STARTUPS.length)];
    inv(state).startups.push({ id: state.nextId++, name: name, amount: c.ticket, resolveDay: state.day + Math.round(years * 360) });
    Engine.log(state, 'info', '🚀 Du investerte ' + fmt(c.ticket) + ' i oppstartsselskapet ' + name + '. Svaret kommer om noen år.');
    return true;
  }

  function resolveStartup(state, s, rand) {
    var r = rand(), acc = 0, mult = 0;
    for (var k = 0; k < cfg().startup.outcomes.length; k++) {
      acc += cfg().startup.outcomes[k].p;
      if (r < acc) { mult = cfg().startup.outcomes[k].mult; break; }
    }
    var got = Math.round(s.amount * mult);
    state.personalWealth += got;
    if (mult === 0) Engine.log(state, 'bad', '🚀 ' + s.name + ' gikk konkurs. Investeringen på ' + fmt(s.amount) + ' er tapt.');
    else if (mult < 3) Engine.log(state, 'good', '🚀 ' + s.name + ' ble kjøpt opp. Du fikk ' + fmt(got) + ' tilbake.');
    else Engine.log(state, 'good', '🦄 ' + s.name + ' ble en suksess! Investeringen ga ' + fmt(got) + ' (' + mult + ' ganger pengene).');
  }

  // ---------- Månedlig utvikling ----------
  function normal(rand) {
    // Omtrent normalfordelt (sum av uniforme)
    return (rand() + rand() + rand() + rand() - 2) * Math.sqrt(3);
  }

  function monthly(state, rand) {
    var i = inv(state), c = cfg();
    if (i.fund > 0) {
      var r = c.fund.annualReturn / 12 + normal(rand) * c.fund.annualVolatility / Math.sqrt(12);
      i.fund = Math.max(0, i.fund * (1 + r));
    }
    var rent = 0;
    i.properties.forEach(function (p) {
      p.value *= 1 + c.property.appreciation / 12 + normal(rand) * c.property.volatility / Math.sqrt(12);
      rent += p.value * c.property.rentYield / 12;
    });
    state.personalWealth += rent;
    var due = i.startups.filter(function (s) { return s.resolveDay <= state.day; });
    i.startups = i.startups.filter(function (s) { return s.resolveDay > state.day; });
    due.forEach(function (s) { resolveStartup(state, s, rand); });
  }

  function value(state) {
    var i = inv(state);
    if (!i) return 0;
    return i.fund + i.properties.reduce(function (s, p) { return s + p.value; }, 0) +
      i.startups.reduce(function (s, x) { return s + x.amount; }, 0);
  }

  function monthlyRent(state) {
    return inv(state).properties.reduce(function (s, p) { return s + p.value * cfg().property.rentYield / 12; }, 0);
  }

  return {
    deposit: deposit, withdraw: withdraw, propertyPrice: propertyPrice, buyProperty: buyProperty, sellProperty: sellProperty,
    invest: invest, monthly: monthly, value: value, monthlyRent: monthlyRent
  };
})();
