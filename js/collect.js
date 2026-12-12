// Samleobjekter (fase 18): kunst, vin, veteranbiler og klokker fra auksjon.
// Ren logikk. state.investments.collection = [{ id, type, name, value, paid, boughtDay, selling }]
//   selling: måneder til auksjonen er over (0 = ikke til salgs)
// state.investments.lots = { month, list: [{ id, type, name, price, q, sold }] } – månedens auksjon.
//   q = hvor mye den er verdt i forhold til prisen. Den ser du først når du har kjøpt.
var Collect = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.investments; }
  function inv(state) { return state.investments; }
  function typeDef(id) { return cfg().collectibles.find(function (t) { return t.id === id; }) || cfg().collectibles[0]; }

  // Oppdiktede navn (ingen ekte merker eller kunstnere).
  var NAMES = {
    maleri: { a: ['Hanne Dahl', 'Olaf Brekke', 'Sigrid Holm', 'Torvald Rise', 'Ingeborg Lunde', 'Edvin Strand', 'Marit Vold'],
      b: ['Fjord i morgenlys', 'Kvinne ved vinduet', 'Vinterhavn', 'Selvportrett', 'Bjørkeskog', 'Stille aften', 'Byen sover'] },
    vin: { a: ['Bordeaux', 'Bourgogne', 'Rioja', 'Barolo', 'Champagne', 'Douro', 'Mosel'], b: ['6 flasker', '12 flasker', 'en kasse', '24 flasker'] },
    veteranbil: { a: ['Nordstjerne Coupé', 'Fjordline Roadster', 'Bergmann 300', 'Aurora Cabriolet', 'Polaris Sport', 'Viking GT'] },
    klokke: { a: ['Lindqvist', 'Valtier', 'Holmberg', 'Aster & Sønn', 'Rennard'] }
  };

  function makeName(type, n) {
    var N = NAMES[type], pick = function (arr) { return arr[Math.floor(n() * arr.length)]; };
    var year = 1890 + Math.floor(n() * 100);
    if (type === 'maleri') return '«' + pick(N.b) + '» av ' + pick(N.a) + ' (' + year + ')';
    if (type === 'vin') return pick(N.a) + ', ' + pick(N.b) + ' fra ' + (1960 + Math.floor(n() * 45));
    if (type === 'veteranbil') return pick(N.a) + ' fra ' + (1930 + Math.floor(n() * 45));
    return pick(N.a) + '-klokke fra ' + (1900 + Math.floor(n() * 80));
  }

  // Månedens auksjon. Lages én gang per måned, likt for samme dag (eget frø).
  function lots(state) {
    var i = inv(state), month = Math.floor((state.day - 1) / Config.monthLength);
    if (i.lots && i.lots.month === month) return i.lots.list;
    var n = Investments.dayNoise(month * Config.monthLength + 1, 900), c = cfg(), list = [];
    var level = i.market ? Math.max(0.6, 1 + c.cycle.collectibles * Math.sin(i.market.pos)) : 1;
    var types = c.collectibles;
    for (var k = 0; k < c.lotsPerMonth; k++) {
      var t = types[Math.floor(n() * types.length)];
      var price = Math.round((t.min + n() * n() * (t.max - t.min)) * level / 10000) * 10000;
      var q = c.lotQuality[0] + n() * (c.lotQuality[1] - c.lotQuality[0]);
      list.push({ id: month * 10 + k, type: t.id, name: makeName(t.id, n), price: price, q: Math.round(q * 100) / 100, sold: false });
    }
    i.lots = { month: month, list: list };
    return list;
  }

  // Anslaget som vises før kjøpet (bredt, så det er en gambling).
  function estimate(lot) {
    var c = cfg();
    return [Math.round(lot.price * c.lotQuality[0] / 10000) * 10000, Math.round(lot.price * c.lotQuality[1] / 10000) * 10000];
  }

  function problem(state, lotId) {
    var lot = lots(state).find(function (l) { return l.id === lotId; });
    if (!lot) return 'Finnes ikke på auksjonen lenger.';
    if (lot.sold) return 'Allerede solgt.';
    if (inv(state).collection.length >= cfg().maxCollectibles) return 'Samlingen er full (' + cfg().maxCollectibles + ').';
    if (state.personalWealth < lot.price) return 'Krever ' + fmt(lot.price) + ' i privat formue.';
    return null;
  }

  function buy(state, lotId) {
    if (problem(state, lotId)) return false;
    var lot = lots(state).find(function (l) { return l.id === lotId; });
    Wallet.spend(state, lot.price, 'investeringer');
    inv(state).paidIn += lot.price;
    lot.sold = true;
    var value = Math.round(lot.price * lot.q);
    inv(state).collection.push({ id: state.nextId++, type: lot.type, name: lot.name, value: value, paid: lot.price, boughtDay: state.day, selling: 0 });
    var verdict = lot.q >= 1.15 ? ' Ekspertene mener du gjorde et kupp. Den er verdt ' + fmt(value) + '.'
      : lot.q < 0.9 ? ' Ekspertene er skeptiske: den er nok bare verdt ' + fmt(value) + '.' : '';
    Engine.log(state, lot.q >= 1.15 ? 'good' : lot.q < 0.9 ? 'bad' : 'info', typeDef(lot.type).icon + ' Du kjøpte ' + lot.name + ' for ' + fmt(lot.price) + '.' + verdict);
    return true;
  }

  function find(state, id) { return inv(state).collection.find(function (x) { return x.id === id; }) || null; }

  // Selges på auksjon: tar noen måneder, og auksjonshuset tar en andel.
  function sell(state, id) {
    var x = find(state, id);
    if (!x || x.selling > 0) return false;
    x.selling = typeDef(x.type).sellMonths;
    Engine.log(state, 'info', typeDef(x.type).icon + ' ' + x.name + ' er sendt til auksjon. Svar om ' + x.selling + (x.selling === 1 ? ' måned.' : ' måneder.'));
    return true;
  }

  function cancelSale(state, id) {
    var x = find(state, id);
    if (!x || !(x.selling > 0)) return false;
    x.selling = 0;
    return true;
  }

  function value(state) { return inv(state).collection.reduce(function (s, x) { return s + x.value; }, 0); }

  // Samleobjektene gir litt ro (mindre stress) og noe prestisje. Personal leser disse.
  function relief(state) {
    var sum = inv(state).collection.reduce(function (s, x) { return s + typeDef(x.type).relief; }, 0);
    return Math.min(cfg().collectReliefMax, sum);
  }
  function prestige(state) {
    return Math.min(4, inv(state).collection.reduce(function (s, x) { return s + typeDef(x.type).prestige; }, 0));
  }

  function monthly(state, ctx) {
    var c = cfg(), i = inv(state);
    var done = [];
    i.collection.forEach(function (x) {
      var t = typeDef(x.type), n = Investments.dayNoise(state.day, 500 + x.id % 97);
      x.value = Math.max(1000, x.value * (1 + t.appreciation / 12 + c.cycle.collectibles * (ctx ? ctx.cycle : 0) / 12 +
        Investments.normal(n) * t.volatility / Math.sqrt(12)));
      if (x.selling > 0) {
        x.selling -= 1;
        if (x.selling === 0) done.push(x);
      }
    });
    done.forEach(function (x) {
      var t = typeDef(x.type), n = Investments.dayNoise(state.day, 700 + x.id % 97);
      var got = Math.round(x.value * (1 - t.fee) * (0.85 + n() * 0.3));   // budene kan bli høyere eller lavere enn verdien
      Wallet.add(state, got, 'salg');
      i.paidIn -= got;
      i.collection = i.collection.filter(function (y) { return y !== x; });
      var profit = got - x.paid;
      Engine.log(state, profit >= 0 ? 'good' : 'bad', t.icon + ' ' + x.name + ' ble solgt på auksjon for ' + fmt(got) +
        ' (' + (profit >= 0 ? '+' : '−') + fmt(Math.abs(profit)) + ' mot det du betalte).');
    });
  }

  return { typeDef: typeDef, lots: lots, estimate: estimate, problem: problem, buy: buy, sell: sell, cancelSale: cancelSale,
    find: find, value: value, relief: relief, prestige: prestige, monthly: monthly };
})();
