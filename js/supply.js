// Forsyningskjede: leverandører, bestillinger, råvarelager og forsinkelser.
// Én enhet råvare blir til én solgt enhet (en kopp, et plagg).
var Supply = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };

  function list(state) { return Engine.industry(state).suppliers; }

  function supplier(state, id) {
    return list(state).find(function (s) { return s.id === id; });
  }

  function isAvailable(state, id) {
    if (owns(state, id)) return true;   // din egen leverandør stenger ikke for deg
    var until = state.supply.unavailable[id];
    return !until || state.day >= until;
  }

  function price(state, id) {
    var own = owns(state, id) ? 1 - Config.supply.buyout.discount : 1;
    return Math.round(Engine.applyFactors(state, 'homeCost', supplier(state, id).price * own));   // fase 144: kriser, prosjekter og verdikjeden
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

  function order(state, id, qty, auto, rand, contract) {
    rand = rand || Math.random;
    qty = Math.round(qty);
    if (!contract && orderProblem(state, id, qty)) return false;
    var s = supplier(state, id);
    var unit = contract ? contract.unitPrice : price(state, id);
    var cost = qty * unit;
    var eta = state.day + s.leadDays;
    var arrival = eta;
    var reliability = owns(state, id) ? Math.max(s.reliability, Config.supply.buyout.reliability)
      : s.reliability + (contract ? Config.supply.contract.reliabilityBonus : 0);
    if (rand() > reliability) {
      var c = Config.supply;
      arrival += c.delayMin + Math.floor(rand() * (c.delayMax - c.delayMin + 1));
    }
    if (s.creditDays > 0 && cost <= creditRoom(state)) {
      Engine.addBill(state, 'supplier', s.name, cost, eta + s.creditDays);
    } else {
      state.money -= cost;
    }
    Engine.addCost(state, cost, 'varer');
    state.supply.orderedTotal += cost;
    state.supply.orders.push({ id: state.nextId++, supplierId: id, qty: qty, unitPrice: unit, eta: eta, arrival: arrival, delayed: false });
    if (contract) return true;   // faste leveranser logges ikke hver uke
    // Fase 85: kort – hva, hvor mye og når. Varetypen står på lagerkortet.
    Engine.log(state, 'info', (auto ? 'Autobestilt: ' : 'Bestilt: ') + Engine.num(qty) + ' ' + Engine.industry(state).unit +
      ' fra ' + s.name + ', ' + fmt(cost) + '. Kommer om ' + s.leadDays + ' d.');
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
        // Snittkvaliteten på lageret blandes med den nye leveransen.
        var q = s.quality || 1, total = sp.rawStock + o.qty;
        sp.quality = total > 0 ? (sp.rawStock * (sp.quality || 1) + o.qty * q) / total : q;
        sp.rawStock += o.qty;
        Engine.log(state, o.delayed ? 'warn' : 'info', 'Levert: ' + Engine.num(o.qty) + ' ' + Engine.industry(state).unit + ' fra ' + s.name + '.');
        return false;
      }
      if (!o.delayed && o.eta <= state.day) {
        o.delayed = true;
        var late = o.arrival - state.day;   // fase 85: dager og dato, ikke dagnummer
        Engine.log(state, 'warn', 'Forsinket: leveransen fra ' + s.name + ' kommer ' + (late <= 1 ? 'i morgen' : 'om ' + late + ' d') +
          ' (' + Engine.dateText(o.arrival).replace(/, år \d+$/, '') + ').');
      }
      return true;
    });
  }

  // Kveld: bestill mer automatisk hvis lageret er i ferd med å gå tomt.
  function autoOrder(state, rand) {
    var sp = state.supply;
    if (!sp.auto) return;
    // Med fast avtale bestilles det bare ekstra når lageret holder på å gå tomt.
    if (sp.contract && sp.rawStock + inTransit(state) > dailyUse(state) * Config.supply.safetyDays) return;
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
      if (!sp.autoWarned) Engine.log(state, 'warn', 'Autobestillingen stoppet: ' + problem.charAt(0).toLowerCase() + problem.slice(1) + '.');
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

  // ---------- Kvalitet ----------

  function quality(state) { return state.supply.quality || 1; }

  // ---------- Faste avtaler ----------
  // Avtalt mengde leveres hver uke til fast pris (rabatt), i en periode. Du betaler for hele mengden,
  // også det som ikke får plass på lageret. Oppsigelse koster en andel av det som gjenstår.

  function contractWeeklyQty(state) {
    return Math.max(1, Math.ceil(dailyUse(state) * Config.supply.contract.everyDays));
  }

  function contractUnitPrice(state, id) {
    return Math.round(price(state, id) * (1 - Config.supply.contract.discount) * 100) / 100;
  }

  // Fase 43: hva den faste avtalen sparer per uke mot vanlige bestillinger av samme mengde.
  function contractSaving(state, id, qty) {
    return Math.round((price(state, id) - contractUnitPrice(state, id)) * qty);
  }

  function contractProblem(state, id, qty) {
    var s = supplier(state, id);
    if (!s) return 'Ukjent leverandør';
    if (state.supply.contract) return 'Du har allerede en fast avtale';
    if (!isAvailable(state, id)) return s.name + ' tar ikke imot bestillinger nå';
    if (qty < 1) return 'For liten mengde';
    return null;
  }

  function signContract(state, id, qty) {
    qty = Math.round(qty || contractWeeklyQty(state));
    if (contractProblem(state, id, qty)) return false;
    var c = Config.supply.contract;
    state.supply.contract = { supplierId: id, qty: qty, unitPrice: contractUnitPrice(state, id),
      startDay: state.day, untilDay: state.day + c.days, nextDay: state.day };
    state.supply.supplierId = id;
    Engine.log(state, 'good', 'Fast avtale med ' + supplier(state, id).name + ': ' + qty + ' ' + Engine.industry(state).unit +
      ' hver uke i ' + c.days + ' dager, ' + Math.round(c.discount * 100) + ' % billigere.');
    return true;
  }

  function contractRemainingValue(state) {
    var k = state.supply.contract;
    if (!k) return 0;
    var weeks = Math.max(0, Math.ceil((k.untilDay - k.nextDay) / Config.supply.contract.everyDays));
    return weeks * k.qty * k.unitPrice;
  }

  function cancelFee(state) {
    return Math.round(contractRemainingValue(state) * Config.supply.contract.cancelShare);
  }

  function cancelContract(state) {
    var k = state.supply.contract;
    if (!k) return false;
    var fee = cancelFee(state);
    state.money -= fee;
    Engine.addCost(state, fee, 'varer');
    state.supply.contract = null;
    Engine.log(state, 'warn', 'Du sa opp avtalen med ' + supplier(state, k.supplierId).name + '. Gebyr: ' + fmt(fee) + '.');
    return true;
  }

  // Kveld: ukens faste leveranse bestilles.
  function contractTick(state, rand) {
    var k = state.supply.contract;
    if (!k) return;
    if (state.day > k.untilDay) {
      state.supply.contract = null;
      Engine.log(state, 'info', 'Avtalen med ' + supplier(state, k.supplierId).name + ' er utløpt. Du kan inngå en ny i Marked.');
      return;
    }
    if (state.day < k.nextDay) return;
    k.nextDay += Config.supply.contract.everyDays;
    if (!isAvailable(state, k.supplierId)) return;   // leverandøren er stengt denne uka
    var fits = Math.min(k.qty, freeSpace(state));
    var lost = k.qty - fits;
    var s = supplier(state, k.supplierId);
    if (fits > 0) order(state, k.supplierId, fits, true, rand, k);
    if (lost > 0) {
      var waste = Math.round(lost * k.unitPrice);
      state.money -= waste;
      Engine.addCost(state, waste, 'varer');
      Engine.log(state, 'warn', lost + ' ' + Engine.industry(state).unit + ' fra den faste avtalen fikk ikke plass på lageret. Du betalte ' +
        fmt(waste) + ' for ingenting.');
    }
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
    if (owns(state, id)) return false;
    state.supply.unavailable[id] = state.day + days;
    return true;
  }

  // ---------- Fase 23: kjøp leverandøren ----------
  // state.supply.owned = { leverandør-id: { day, paid } }

  function bcfg() { return Config.supply.buyout; }
  function owned(state) { return state.supply.owned || {}; }
  function owns(state, id) { return !!owned(state)[id]; }
  function ownedList(state) { return list(state).filter(function (s) { return owns(state, s.id); }); }

  // Kjøpesum: hva leverandøren omsetter for med bransjens normale salg i priceDays dager.
  function buyPrice(state, id) {
    var s = supplier(state, id);
    if (!s) return 0;
    var b = Engine.industry(state);
    return Math.round(s.price * b.baseDemand * bcfg().priceDays / 1000) * 1000;
  }

  function sellPrice(state, id) {
    var o = owned(state)[id];
    return o ? Math.round(o.paid * bcfg().sellShare / 1000) * 1000 : 0;
  }

  function buyProblem(state, id) {
    var s = supplier(state, id);
    if (!s) return 'Ukjent leverandør';
    if (owns(state, id)) return 'Du eier allerede ' + s.name;
    var cost = buyPrice(state, id);
    if (state.money < cost) return 'Ikke nok penger (' + fmt(cost) + ')';
    return null;
  }

  // Vises på leverandørkortet når du har råd til halve prisen, eller allerede eier den.
  function showBuy(state, id) {
    return owns(state, id) || state.money >= buyPrice(state, id) * bcfg().showShare;
  }

  function buy(state, id) {
    if (buyProblem(state, id)) return false;
    var s = supplier(state, id), cost = buyPrice(state, id);
    state.money -= cost;
    if (!state.supply.owned) state.supply.owned = {};
    state.supply.owned[id] = { day: state.day, paid: cost };
    delete state.supply.unavailable[id];
    state.stats.suppliersBought = (state.stats.suppliersBought || 0) + 1;
    Engine.log(state, 'good', '🏭 Du kjøpte ' + s.name + ' for ' + fmt(cost) + '. Råvarene blir ' +
      Math.round(bcfg().discount * 100) + ' % billigere, og leveransene kommer alltid fram.');
    Timeline.add(state, '🏭', 'Kjøpte leverandøren ' + s.name + ' for ' + fmt(cost) + '.', { key: 'supplier:' + id });
    return true;
  }

  function sell(state, id) {
    if (!owns(state, id)) return false;
    var s = supplier(state, id), got = sellPrice(state, id);
    state.money += got;
    delete state.supply.owned[id];
    Engine.log(state, 'info', 'Du solgte ' + s.name + ' for ' + fmt(got) + '.');
    return true;
  }

  // Overskudd fra leverandørenes andre kunder, per måned.
  function ownedIncome(state) {
    var o = owned(state);
    return Object.keys(o).reduce(function (sum, id) { return sum + Math.round(o[id].paid * bcfg().profitPerMonth); }, 0);
  }

  // Verdien av leverandørene du eier (teller med i selskapsverdien).
  function ownedValue(state) {
    var o = owned(state);
    return Object.keys(o).reduce(function (sum, id) { return sum + o[id].paid * bcfg().valueShare; }, 0);
  }

  return {
    list: list, supplier: supplier, isAvailable: isAvailable, price: price, unitCost: unitCost,
    capacity: capacity, inTransit: inTransit, freeSpace: freeSpace, dailyUse: dailyUse, daysLeft: daysLeft,
    orderProblem: orderProblem, order: order, suggestedQty: suggestedQty, deliver: deliver, autoOrder: autoOrder, consume: consume,
    setSupplier: setSupplier, setAuto: setAuto, setCoverDays: setCoverDays,
    storageLevel: storageLevel, nextStorageLevel: nextStorageLevel, upgradeStorage: upgradeStorage,
    monthlyStorageCost: monthlyStorageCost, delayAll: delayAll, makeUnavailable: makeUnavailable,
    quality: quality, contractWeeklyQty: contractWeeklyQty, contractUnitPrice: contractUnitPrice, contractProblem: contractProblem, contractSaving: contractSaving,
    signContract: signContract, cancelContract: cancelContract, cancelFee: cancelFee, contractTick: contractTick,
    owns: owns, ownedList: ownedList, buyPrice: buyPrice, sellPrice: sellPrice, buyProblem: buyProblem, showBuy: showBuy,
    buy: buy, sell: sell, ownedIncome: ownedIncome, ownedValue: ownedValue
  };
})();
// Fase 144: faktorene modulen melder inn (Engine.addFactor)
Engine.addFactor('demand', 'quality', Supply.quality, { order: 60, label: 'Kvaliteten på varene' });
