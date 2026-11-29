// Ren spillogikk. Ingen DOM her – bare tilstand inn, tilstand ut.
var Engine = (function () {
  var WEEKDAYS = ['mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag', 'søndag'];

  function newGame() {
    var b = Config.business;
    return {
      day: 1,
      money: Config.startMoney,
      gameOver: false,
      business: {
        name: b.name,
        price: b.startPrice,
        production: b.startProduction,
        stock: 0
      },
      today: null,
      month: { revenue: 0, cost: 0 },
      totals: { revenue: 0, cost: 0, sold: 0 },
      history: [Config.startMoney],
      log: [{ day: 1, type: 'info', text: 'Du åpner ' + b.name.toLowerCase() + ' med ' + formatMoney(Config.startMoney) + ' i kassa.' }]
    };
  }

  function weekday(day) {
    return WEEKDAYS[(day - 1) % 7];
  }

  function isWeekend(day) {
    var i = (day - 1) % 7;
    return i === 5 || i === 6;
  }

  // Hvor mange kunder som vil kjøpe til en gitt pris (uten tilfeldig støy).
  function expectedDemand(price, day) {
    var b = Config.business;
    var d = b.baseDemand * Math.pow(b.referencePrice / Math.max(price, 1), b.elasticity);
    if (isWeekend(day)) d *= Config.weekendBoost;
    return d;
  }

  function addLog(state, type, text) {
    state.log.unshift({ day: state.day, type: type, text: text });
    if (state.log.length > Config.logLength) state.log.length = Config.logLength;
  }

  // Simulerer én dag.
  function tick(state, rand) {
    if (state.gameOver) return state;
    rand = rand || Math.random;
    var b = Config.business;
    var biz = state.business;

    // 1. Produksjon – begrenset av kapasitet og hva du har råd til.
    var affordable = Math.floor(Math.max(state.money, 0) / b.unitCost);
    var produced = Math.min(biz.production, b.capacity, affordable);
    var cost = produced * b.unitCost;
    state.money -= cost;
    biz.stock += produced;

    // 2. Salg
    var noise = 1 + (rand() * 2 - 1) * Config.demandNoise;
    var demand = Math.round(expectedDemand(biz.price, state.day) * noise);
    var sold = Math.min(biz.stock, demand);
    var revenue = sold * biz.price;
    state.money += revenue;
    biz.stock -= sold;

    // 3. Svinn – kaffe holder seg ikke.
    var wasted = Math.ceil(biz.stock * b.spoilRate);
    biz.stock -= wasted;

    state.today = {
      day: state.day,
      produced: produced,
      wantedProduction: biz.production,
      demand: demand,
      sold: sold,
      lostCustomers: demand - sold,
      wasted: wasted,
      revenue: revenue,
      cost: cost,
      rent: 0
    };

    state.month.revenue += revenue;
    state.month.cost += cost;
    state.totals.revenue += revenue;
    state.totals.cost += cost;
    state.totals.sold += sold;

    if (produced < Math.min(biz.production, b.capacity)) {
      addLog(state, 'warn', 'Du hadde bare råd til å lage ' + produced + ' ' + b.unit + '.');
    }

    // 4. Månedsslutt: husleie og månedsrapport.
    if (state.day % Config.monthLength === 0) {
      state.money -= b.rent;
      state.today.rent = b.rent;
      state.month.cost += b.rent;
      state.totals.cost += b.rent;
      var result = state.month.revenue - state.month.cost;
      addLog(state, 'info', 'Husleie betalt: ' + formatMoney(b.rent) + '.');
      addLog(state, result >= 0 ? 'good' : 'bad',
        'Måned ' + (state.day / Config.monthLength) + ': ' + (result >= 0 ? 'overskudd ' : 'underskudd ') + formatMoney(Math.abs(result)) + '.');
      state.month = { revenue: 0, cost: 0 };

      if (state.money < 0) {
        state.gameOver = true;
        addLog(state, 'bad', 'Konkurs! Du klarte ikke å betale regningene.');
      }
    }

    state.history.push(state.money);
    if (state.history.length > Config.historyLength) state.history.shift();

    if (!state.gameOver) state.day += 1;
    return state;
  }

  function setPrice(state, price) {
    state.business.price = clamp(Math.round(price), 1, 500);
  }

  function setProduction(state, amount) {
    state.business.production = clamp(Math.round(amount), 0, Config.business.capacity);
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function formatMoney(n) {
    var s = Math.round(n).toLocaleString('nb-NO');
    return s + ' kr';
  }

  return {
    newGame: newGame,
    tick: tick,
    setPrice: setPrice,
    setProduction: setProduction,
    expectedDemand: expectedDemand,
    weekday: weekday,
    isWeekend: isWeekend,
    formatMoney: formatMoney
  };
})();
