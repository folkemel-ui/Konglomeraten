// Tomter og utbygging (fase 18): kjøp en tomt, bygg, og selg eller behold boligene.
// Ren logikk. state.investments.projects = [{ id, kind, market, stage, plotPaid, buildCost, paid, monthsLeft, delays, waiting }]
//   stage:   'tomt' (kjøpt, ikke startet) | 'bygger' | 'ferdig'
//   paid:    alt du har betalt (tomt + bygging + overskridelser)
//   waiting: overskridelse som ikke er betalt (byggingen står stille til du har pengene)
var Build = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.investments; }
  function list(state) { return state.investments.projects; }
  function kindDef(id) { return cfg().projects.find(function (k) { return k.id === id; }) || cfg().projects[0]; }
  function find(state, id) { return list(state).find(function (p) { return p.id === id; }) || null; }

  // Det ferdige prosjektet er verdt så mye i dag (følger boligprisene, valutaen og syklusen).
  function finishedValue(state, kindId, market) {
    var k = kindDef(kindId);
    return k.units * Investments.propertyPrice(state, k.type, market);
  }
  function plotPrice(state, kindId, market) { return Math.round(finishedValue(state, kindId, market) * cfg().plotShare / 10000) * 10000; }
  function buildPrice(state, kindId, market) { return Math.round(finishedValue(state, kindId, market) * cfg().buildShare / 10000) * 10000; }

  function name(p) { return kindDef(p.kind).label + ' i ' + World.market(p.market).name; }

  // Hvorfor noe ikke går, eller null.
  function problem(state, action, arg) {
    var w = state.personalWealth;
    if (action === 'buy') {
      if (list(state).length >= cfg().maxProjects) return 'Du kan ha ' + cfg().maxProjects + ' prosjekter om gangen.';
      var price = plotPrice(state, arg.kind, arg.market);
      if (w < price) return 'Krever ' + fmt(price) + ' i privat formue.';
      return null;
    }
    var p = find(state, arg);
    if (!p) return 'Ukjent prosjekt.';
    if (action === 'start') {
      if (p.stage !== 'tomt') return 'Byggingen er alt i gang.';
      var cost = buildPrice(state, p.kind, p.market);
      if (w < cost) return 'Krever ' + fmt(cost) + ' i privat formue.';
      return null;
    }
    if (action === 'sellPlot') return p.stage === 'tomt' ? null : 'Tomta er alt bygget på.';
    if (action === 'sell') return p.stage === 'ferdig' ? null : 'Prosjektet er ikke ferdig.';
    if (action === 'keep') {
      if (p.stage !== 'ferdig') return 'Prosjektet er ikke ferdig.';
      var room = cfg().property.max - state.investments.properties.length;
      if (room < kindDef(p.kind).units) return 'Det er bare plass til ' + Math.max(0, room) + ' boliger til (grensen er ' + cfg().property.max + ').';
      return null;
    }
    return 'Ukjent handling.';
  }

  function pay(state, amount) {
    Wallet.spend(state, amount, 'investeringer');
    state.investments.paidIn += amount;
  }

  function buyPlot(state, kindId, market) {
    if (problem(state, 'buy', { kind: kindId, market: market })) return false;
    var price = plotPrice(state, kindId, market);
    pay(state, price);
    var p = { id: state.nextId++, kind: kindId, market: market, stage: 'tomt', plotPaid: price, buildCost: 0, paid: price,
      monthsLeft: 0, delays: 0, waiting: 0, boughtDay: state.day };
    list(state).push(p);
    Engine.log(state, 'info', '🏗️ Du kjøpte en tomt for ' + kindDef(kindId).label.toLowerCase() + ' i ' + World.market(market).name + ' for ' + fmt(price) + '.');
    return true;
  }

  function start(state, id) {
    if (problem(state, 'start', id)) return false;
    var p = find(state, id), cost = buildPrice(state, p.kind, p.market);
    pay(state, cost);
    p.buildCost = cost;
    p.paid += cost;
    p.stage = 'bygger';
    p.monthsLeft = kindDef(p.kind).months;
    Engine.log(state, 'info', '🏗️ Byggingen av ' + name(p).toLowerCase() + ' har startet (' + p.monthsLeft + ' måneder, ' + fmt(cost) + ').');
    return true;
  }

  function remove(state, p) { state.investments.projects = list(state).filter(function (x) { return x !== p; }); }

  function sellPlot(state, id) {
    if (problem(state, 'sellPlot', id)) return false;
    var p = find(state, id), got = Math.round(plotPrice(state, p.kind, p.market) * cfg().plotSellShare);
    Wallet.add(state, got, 'salg');
    state.investments.paidIn -= got;
    remove(state, p);
    Engine.log(state, 'info', '🏗️ Du solgte tomta i ' + World.market(p.market).name + ' for ' + fmt(got) + '.');
    return true;
  }

  function sell(state, id) {
    if (problem(state, 'sell', id)) return false;
    var p = find(state, id), got = Math.round(finishedValue(state, p.kind, p.market) * cfg().property.sellShare);
    Wallet.add(state, got, 'salg');
    state.investments.paidIn -= got;
    remove(state, p);
    var profit = got - p.paid;
    Engine.log(state, profit >= 0 ? 'good' : 'bad', '🏗️ ' + name(p) + ' er solgt for ' + fmt(got) + '. ' +
      (profit >= 0 ? 'Fortjeneste ' + fmt(profit) : 'Tap ' + fmt(-profit)) + ' etter ' + fmt(p.paid) + ' i kostnader.');
    return true;
  }

  // Behold: blir vanlige boliger du kan leie ut. Verdien deles likt, kostnaden også (for gevinsten siden kjøpet).
  function keep(state, id) {
    if (problem(state, 'keep', id)) return false;
    var p = find(state, id), k = kindDef(p.kind);
    var each = Investments.propertyPrice(state, k.type, p.market);
    for (var n = 0; n < k.units; n++) {
      state.investments.properties.push({ id: state.nextId++, type: k.type, market: p.market, value: each, paid: Math.round(p.paid / k.units),
        fx: World.fx(state, p.market), boughtDay: state.day, level: 0, renovating: 0, loan: 0 });
    }
    remove(state, p);
    Engine.log(state, 'good', '🔑 ' + name(p) + ' er ferdig og leies ut: ' + k.units + (k.units === 1 ? ' bolig' : ' boliger') + ' verdt ' + fmt(each * k.units) + '.');
    return true;
  }

  // Verdien i porteføljen: tomta til dagens pris, byggingen til det du har betalt, det ferdige til markedsverdi.
  function projectWorth(state, p) {
    if (p.stage === 'ferdig') return finishedValue(state, p.kind, p.market);
    if (p.stage === 'tomt') return plotPrice(state, p.kind, p.market);
    return p.paid;
  }
  function value(state) { return list(state).reduce(function (s, p) { return s + projectWorth(state, p); }, 0); }

  // Hver måned: byggingen går framover, men kan bli forsinket og dyrere. Mangler du penger, står den stille.
  function monthly(state) {
    var c = cfg();
    list(state).forEach(function (p) {
      if (p.stage !== 'bygger') return;
      if (p.waiting > 0) {
        if (state.personalWealth < p.waiting) return;   // står fortsatt stille
        pay(state, p.waiting);
        p.paid += p.waiting;
        p.waiting = 0;
        Engine.log(state, 'info', '🏗️ Overskridelsen er betalt, og byggingen av ' + name(p).toLowerCase() + ' er i gang igjen.');
        return;
      }
      var n = Investments.dayNoise(state.day, 300 + p.id % 97);
      if (n() < c.delayChance) {
        p.delays += 1;
        var over = Math.round(p.buildCost * c.overrunShare / 1000) * 1000;
        if (state.personalWealth >= over) {
          pay(state, over);
          p.paid += over;
          Engine.log(state, 'bad', '🏗️ ' + name(p) + ' er forsinket én måned, og det kostet ' + fmt(over) + ' ekstra.');
        } else {
          p.waiting = over;
          Engine.log(state, 'bad', '🏗️ ' + name(p) + ' trenger ' + fmt(over) + ' ekstra. Byggingen står stille til du har pengene.');
        }
        return;
      }
      p.monthsLeft -= 1;
      if (p.monthsLeft <= 0) {
        p.stage = 'ferdig';
        Engine.log(state, 'good', '🏗️ ' + name(p) + ' er ferdig! Verdt ca. ' + fmt(finishedValue(state, p.kind, p.market)) +
          '. Velg om du vil selge eller leie ut.');
      }
    });
  }

  return {
    kindDef: kindDef, find: find, name: name, finishedValue: finishedValue, plotPrice: plotPrice, buildPrice: buildPrice, problem: problem,
    buyPlot: buyPlot, start: start, sellPlot: sellPlot, sell: sell, keep: keep, projectWorth: projectWorth, value: value, monthly: monthly
  };
})();
