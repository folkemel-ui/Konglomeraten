// Forsyningskjede: leverandører, bestillinger, råvarelager og forsinkelser.
// Én enhet råvare blir til én solgt enhet (en kopp, et plagg).
var Supply = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };

  function list(state) { return Engine.industry(state).suppliers; }

  function supplier(state, id) {
    return list(state).find(function (s) { return s.id === id; });
  }

  function isAvailable(state, id) {
    var until = state.supply.unavailable[id];
    return !until || state.day >= until;
  }

  function price(state, id) {
    return Math.round(supplier(state, id).price * Events.costMult(state) * Projects.unitCostFactor(state));
  }

  // Kostnad per enhet hos valgt leverandør (brukes til å vise fortjeneste per salg).
  function unitCost(state) {
    return price(state, state.supply.supplierId);
  }

  function storageLevel(state) {
    return Config.supply.storageLevels[state.supply.storageLevel];
  }

  function capacity(state) {
    return Math.round(Engine.industry(state).storageBase * storageLevel(state).mult);
  }

  function inTransit(state) {
    return state.supply.orders.reduce(function (s, o) { return s + o.qty; }, 0);
  }

  function freeSpace(state) {
    return Math.max(0, capacity(state) - state.supply.rawStock - inTransit(state));
  }

  // Hvor mye du regner med å bruke per dag.
  function dailyUse(state) {
    return Math.max(1, Math.min(state.business.production, Engine.capacity(state)));
  }

  function daysLeft(state) {
    return Math.floor(state.supply.rawStock / dailyUse(state));
  }

  function creditRoom(state) {
    return Math.max(0, Engine.industry(state).supplierCreditLimit - Engine.supplierDebt(state));
  }

  // Returnerer en feilmelding, eller null hvis bestillingen er mulig.
  function orderProblem(state, id, qty) {
    var s = supplier(state, id);
    if (!s) return 'Ukjent leverandør';
    if (!isAvailable(state, id)) return s.name + ' tar ikke imot bestillinger nå';
    if (qty < s.minOrder) return 'Minste bestilling er ' + s.minOrder;
    if (qty > freeSpace(state)) return 'Ikke plass på lageret (ledig: ' + freeSpace(state) + ')';
    var cost = qty * price(state, id);
    var onCredit = s.creditDays > 0 && cost <= creditRoom(state);
    if (!onCredit && state.money < cost) return 'Ikke nok penger (' + fmt(cost) + ')';
    return null;
  }

  function order(state, id, qty, auto, rand) {
    rand = rand || Math.random;
    qty = Math.round(qty);
    if (orderProblem(state, id, qty)) return false;
    var s = supplier(state, id);
    var unit = price(state, id);
    var cost = qty * unit;
    var eta = state.day + s.leadDays;
    var arrival = eta;
    if (rand() > s.reliability) {
      var c = Config.supply;
      arrival += c.delayMin + Math.floor(rand() * (c.delayMax - c.delayMin + 1));
    }
    if (s.creditDays > 0 && cost <= creditRoom(state)) {
      Engine.addBill(state, 'supplier', s.name, cost, eta + s.creditDays);
    } else {
      state.money -= cost;
    }
    state.month.cost += cost;
    state.totals.cost += cost;
    state.supply.orderedTotal += cost;
    state.supply.orders.push({ id: state.nextId++, supplierId: id, qty: qty, unitPrice: unit, eta: eta, arrival: arrival, delayed: false });
    Engine.log(state, 'info', (auto ? 'Automatisk bestilling: ' : 'Du bestilte ') + qty + ' ' + Engine.industry(state).unit +
      ' ' + Engine.industry(state).rawLabel + ' fra ' + s.name + ' for ' + fmt(cost) + '. Ventet om ' + s.leadDays + ' d.');
    return true;
  }

  // Forslag til hvor mye som bør bestilles fra en leverandør.
  function suggestedQty(state, id) {
    var s = supplier(state, id);
    var want = Math.max(s.minOrder, Math.ceil(dailyUse(state) * Math.max(Config.supply.autoCoverDays, s.leadDays + Config.supply.safetyDays)));
    return Math.min(want, freeSpace(state));
  }

  // Morgen: leveranser kommer fram.
  function deliver(state) {
    var sp = state.supply;
    sp.orders = sp.orders.filter(function (o) {
      var s = supplier(state, o.supplierId);
      if (o.arrival <= state.day) {
        sp.rawStock += o.qty;
        Engine.log(state, o.delayed ? 'warn' : 'info', 'Leveranse fra ' + s.name + ' kom fram: ' + o.qty + ' ' + Engine.industry(state).unit + '.');
        return false;
      }
      if (!o.delayed && o.eta <= state.day) {
        o.delayed = true;
        Engine.log(state, 'warn', 'Leveransen fra ' + s.name + ' er forsinket! Ny ventet dag: ' + o.arrival + '.');
      }
      return true;
    });
  }

  // Kveld: bestill mer automatisk hvis lageret er i ferd med å gå tomt.
  function autoOrder(state, rand) {
    var sp = state.supply;
    if (!sp.auto) return;
    var s = supplier(state, sp.supplierId);
    // Hvis valgt leverandør ikke leverer, bruk den raskeste som gjør det.
    if (!isAvailable(state, s.id)) {
      var alt = list(state).filter(function (x) { return isAvailable(state, x.id); })
        .sort(function (a, b) { return a.leadDays - b.leadDays; })[0];
      if (!alt) return;
      s = alt;
    }
    var use = dailyUse(state);
    var reorderPoint = use * (s.leadDays + Config.supply.safetyDays);
    if (sp.rawStock + inTransit(state) > reorderPoint) { sp.autoWarned = false; return; }
    var qty = Math.max(s.minOrder, Math.ceil(use * Math.max(sp.coverDays, s.leadDays + Config.supply.safetyDays)));
    qty = Math.min(qty, freeSpace(state));
    var problem = orderProblem(state, s.id, qty);
    if (problem) {
      if (!sp.autoWarned) Engine.log(state, 'warn', 'Automatisk bestilling feilet: ' + problem + '.');
      sp.autoWarned = true;
      return;
    }
    sp.autoWarned = false;
    order(state, s.id, qty, true, rand);
  }

  // Bruker råvarer i produksjonen. Returnerer hvor mange enheter som faktisk kan lages.
  function consume(state, wanted) {
    var used = Math.min(wanted, state.supply.rawStock);
    state.supply.rawStock -= used;
    return used;
  }

  function setSupplier(state, id) {
    if (supplier(state, id)) state.supply.supplierId = id;
  }

  function setAuto(state, on) { state.supply.auto = !!on; }

  function setCoverDays(state, days) {
    state.supply.coverDays = Math.max(3, Math.min(60, Math.round(days)));
  }

  function nextStorageLevel(state) {
    return Config.supply.storageLevels[state.supply.storageLevel + 1] || null;
  }

  function upgradeStorage(state) {
    var next = nextStorageLevel(state);
    if (!next) return false;
    state.supply.storageLevel += 1;
    Engine.log(state, 'info', 'Du har flyttet inn i «' + next.label + '». Lageret rommer nå ' + capacity(state) + ' ' +
      Engine.industry(state).unit + ' (' + fmt(next.monthly) + ' i måneden).');
    return true;
  }

  function monthlyStorageCost(state) { return storageLevel(state).monthly; }

  // Hendelser
  function delayAll(state, days) {
    state.supply.orders.forEach(function (o) { o.arrival += days; });
  }

  function makeUnavailable(state, id, days) {
    state.supply.unavailable[id] = state.day + days;
  }

  return {
    list: list, supplier: supplier, isAvailable: isAvailable, price: price, unitCost: unitCost,
    capacity: capacity, inTransit: inTransit, freeSpace: freeSpace, dailyUse: dailyUse, daysLeft: daysLeft,
    orderProblem: orderProblem, order: order, suggestedQty: suggestedQty, deliver: deliver, autoOrder: autoOrder, consume: consume,
    setSupplier: setSupplier, setAuto: setAuto, setCoverDays: setCoverDays,
    storageLevel: storageLevel, nextStorageLevel: nextStorageLevel, upgradeStorage: upgradeStorage,
    monthlyStorageCost: monthlyStorageCost, delayAll: delayAll, makeUnavailable: makeUnavailable
  };
})();
