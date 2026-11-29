// En simuleringsbot som spiller fornuftig: den regner på hva som lønner seg før den gjør noe.
// Brukes av tests/balance.js. Kjøres inne i en «verden» fra T.world(), så alle globale objekter finnes.
//
//   var Bot = require('./bot');
//   Bot.day(w, state)     – gjør dagens valg (før Engine.tick)
//   Bot.decide(w, state)  – svarer på valg som venter (etter Engine.tick)

// Forventet bruttofortjeneste per dag: solgt (begrenset av kunder og kapasitet) x margin.
function dayValue(w, s) {
  var E = w.Engine;
  var sold = Math.min(E.expectedDemand(s), E.capacity(s), supplyLimit(w, s));
  return sold * (s.business.price - E.unitCost(s));
}

// Hvor mye råvarer lageret kan slippe gjennom per dag: det må romme leveringstiden + sikkerhetsdagene.
function supplyLimit(w, s) {
  var sup = w.Supply.supplier(s, s.supply.supplierId);
  return w.Supply.capacity(s) / (sup.leadDays + w.Config.supply.safetyDays + 1);
}

// Prøv noe midlertidig, mål verdien, og sett alt tilbake.
function tryWith(w, s, change, undo) {
  change();
  var v = dayValue(w, s);
  undo();
  return v;
}

// Fordel timene: nok til papirarbeid, resten der de gir mest.
function planHours(w, s) {
  var E = w.Engine, C = w.Config;
  s.hours.admin = 0; s.hours.sales = 0; s.hours.production = 0;
  var avail = C.hoursPerDay - C.group.manualHours * w.Group.manualCount(s);
  var eff = Math.max(0.1, w.Personal.efficiency(s));
  var adminGap = E.adminNeeded(s) - w.Staff.hours(s, 'admin');
  // Litt ekstra hvis det har hopet seg opp
  if (s.adminBacklog > 0) adminGap += 1;
  E.setHours(s, 'admin', Math.min(avail, Math.max(0, Math.ceil(adminGap / eff))));
  var rest = avail - s.hours.admin;
  var best = 0, bestV = -1;
  for (var p = 0; p <= rest; p++) {
    s.hours.production = p; s.hours.sales = rest - p;
    var v = dayValue(w, s);
    if (v > bestV + 0.01) { bestV = v; best = p; }
  }
  s.hours.production = best; s.hours.sales = rest - best;
}

// Pris: lokal søk rundt dagens pris en gang i uka.
function tunePrice(w, s) {
  var price = s.business.price, best = price, bestV = dayValue(w, s);
  [0.9, 0.95, 1.05, 1.1].forEach(function (f) {
    var p = Math.max(1, Math.round(price * f));
    var v = tryWith(w, s, function () { s.business.price = p; }, function () { s.business.price = price; });
    if (v > bestV * 1.01) { bestV = v; best = p; }
  });
  if (best !== price) w.Engine.setPrice(s, best);
}

function monthlyFixed(w, s) {
  return w.Engine.monthlyRent(s) + w.Staff.monthlySalaries(s) + w.Supply.monthlyStorageCost(s) + w.Engine.groupOverhead(s);
}

// Ansett bare når den ekstra fortjenesten klart overstiger lønna.
function considerHiring(w, s) {
  var C = w.Config;
  if (!s.candidates.length || s.money < monthlyFixed(w, s) + 20000) return;
  // Papirarbeid først: mangler det mye, ansett den flinkeste søkeren til administrasjon.
  var adminGap = w.Engine.adminNeeded(s) - w.Staff.hours(s, 'admin');
  if (adminGap > C.hoursPerDay * 0.4 || (s.adminBacklog > C.adminBacklogThreshold && adminGap > 2)) {
    var a = s.candidates.slice().sort(function (x, y) { return y.skill - x.skill; })[0];
    if (w.Staff.hire(s, a.id)) { w.Staff.setRole(s, a.id, 'admin'); return; }
  }
  var base = dayValue(w, s) * 30;
  var best = null, bestGain = 0;
  s.candidates.forEach(function (c) {
    ['production', 'sales', 'admin'].forEach(function (role) {
      var fake = { id: -1, role: role, skill: c.skill, motivation: C.staff.startMotivation, sickDays: 0 };
      s.employees.push(fake);
      planHours(w, s);
      var v = dayValue(w, s) * 30;
      s.employees.pop();
      var gain = v - base - c.salary;
      if (gain > c.salary * 0.3 && gain > bestGain) { bestGain = gain; best = { c: c, role: role }; }
    });
  });
  planHours(w, s);
  if (best && w.Staff.hire(s, best.c.id)) w.Staff.setRole(s, best.c.id, best.role);
}

// Gi lønnsøkning til dem som er mye under markedslønn, og gjør en leder av en ansatt når det er mange.
function careForStaff(w, s) {
  s.employees.forEach(function (e) {
    if (e.motivation < 45 && e.salary < w.Staff.marketSalary(e.skill)) w.Staff.giveRaise(s, e.id);
  });
  var others = s.employees.filter(function (e) { return e.role !== 'leader'; });
  if (others.length >= 9 && w.Staff.leaders(s).length < Math.floor(others.length / 9)) {
    var pick = others.slice().sort(function (a, b) { return a.skill - b.skill; })[0];
    w.Staff.setRole(s, pick.id, 'leader');
  }
}

function considerCampaign(w, s) {
  if (s.money < monthlyFixed(w, s) * 1.5) return;
  var base = dayValue(w, s);
  w.Config.marketing.channels.forEach(function (ch) {
    if (!w.Marketing.canStart(s, ch.id)) return;
    var v = tryWith(w, s, function () { s.campaigns.push({ channelId: ch.id, daysLeft: ch.days }); }, function () { s.campaigns.pop(); });
    // Kampanjen bygger også merkevare, så litt under break-even er greit.
    if ((v - base) * ch.days > w.Marketing.cost(s, ch.id) * 0.8) w.Marketing.start(s, ch.id);
  });
}

function considerGrowth(w, s) {
  var E = w.Engine, b = E.industry(s);
  var reserve = monthlyFixed(w, s);
  // Større lokale når produksjonen er flaskehalsen
  var next = E.nextPremises(s);
  if (next && s.money > next.cost + reserve && E.capacity(s) < E.expectedDemand(s) * 0.95) {
    var prem = s.business.premises;
    var v = tryWith(w, s, function () { s.business.premises = prem + 1; }, function () { s.business.premises = prem; });
    var extraRent = b.rent * (next.rentMult - E.premises(s).rentMult);
    if ((v - dayValue(w, s)) * 30 > extraRent * 1.5) E.upgradePremises(s);
  }
  // Nytt utsalgssted når det gir mer enn husleia og pengene rekker
  if (s.business.outlets < w.Config.growth.maxOutlets && s.money > b.outletCost + reserve) {
    var o = s.business.outlets;
    var gain = tryWith(w, s, function () { s.business.outlets = o + 1; }, function () { s.business.outlets = o; }) - dayValue(w, s);
    if (gain * 30 > b.outletRent * 2) E.openOutlet(s);
  }
  // Produktutvikling: start det billigste som er igjen når det er god råd
  if (!w.Products.busy(s)) {
    var options = w.Products.list(s).filter(function (p) { return !w.Products.has(s, p.id); }).map(function (p) { return { id: p.id, cost: p.cost }; });
    options.push({ id: 'quality', cost: w.Products.qualityCost(s) });
    options = options.filter(function (o) { return !w.Products.problem(s, o.id) && s.money > o.cost * 2 + reserve; })
      .sort(function (a, b) { return a.cost - b.cost; });
    if (options.length) w.Products.start(s, options[0].id);
  }
  // Større lager når lageret er flaskehalsen
  var nextStore = w.Supply.nextStorageLevel(s);
  if (nextStore) {
    var lvl = s.supply.storageLevel;
    var gainS = tryWith(w, s, function () { s.supply.storageLevel = lvl + 1; }, function () { s.supply.storageLevel = lvl; }) - dayValue(w, s);
    if (gainS * 30 > (nextStore.monthly - w.Supply.monthlyStorageCost(s)) * 1.5) w.Supply.upgradeStorage(s);
  }
}

function managePayments(w, s) {
  var E = w.Engine;
  s.bills.filter(function (b) { return b.overdue; }).forEach(function (b) { E.payBill(s, b.id); });
  var out = E.upcoming(s, 30).reduce(function (sum, it) { return sum + (it.amount < 0 ? -it.amount : 0); }, 0);
  var overdue = s.bills.filter(function (b) { return b.overdue; }).reduce(function (sum, b) { return sum + b.amount; }, 0);
  if (s.money < out * 0.6 || overdue > 0) {
    var amounts = w.Config.loan.options.slice().sort(function (a, b) { return a - b; });
    var need = Math.max(out - s.money, overdue - s.money + 10000);
    var amount = amounts.find(function (a) { return a >= need; }) || amounts[amounts.length - 1];
    var took = ['grunder', 'bank', 'invest'].some(function (t) { return E.takeLoan(s, amount, t); });
    // Får du ikke lån: kutt den dyreste ansatte før lønna blir umulig å betale.
    if (!took && overdue > s.money && s.employees.length) {
      var dear = s.employees.slice().sort(function (a, b) { return b.salary - a.salary; })[0];
      w.Staff.fire(s, dear.id);
    }
    s.bills.filter(function (b) { return b.overdue; }).forEach(function (b) { E.payBill(s, b.id); });
  }
}

// Konsern: start selskaper som lønner seg, ansett direktører og utvid det som går bra.
function manageGroup(w, s) {
  var G = w.Group, E = w.Engine;
  var reserve = monthlyFixed(w, s) * 3 + 50000;
  s.subsidiaries.forEach(function (sub) {
    if (sub.management !== 'director' && s.directorCandidates.length) {
      var d = s.directorCandidates.slice().sort(function (a, b) { return b.skill - a.skill; })[0];
      G.hireDirector(s, d.id, sub.id);
    }
  });
  if (s.day > 120 && s.directorCandidates.length && s.subsidiaries.length < 60) {
    var dir = s.directorCandidates[0];
    var best = null;
    Object.keys(w.Config.sectors).forEach(function (sec) {
      w.Config.markets.forEach(function (m) {
        {
          var cost = G.setupCost(sec, m.id);
          if (s.money < cost + reserve) return;
          var fake = { sector: sec, market: m.id, level: 1, management: 'director', director: dir, reputation: 50, boostDays: 0 };
          var e = G.expected(s, fake);
          var monthly = (e.revenue - e.cost) * w.Config.monthLength;
          var score = monthly / cost;
          if (monthly > 0 && (!best || score > best.score)) best = { sec: sec, m: m.id, score: score };
        }
      });
    });
    if (best && best.score > 0.04) G.establish(s, best.sec, best.m);
  }
  s.subsidiaries.slice().sort(function (a, b) { return b.lastMonthProfit - a.lastMonthProfit; }).forEach(function (sub) {
    if (sub.lastMonthProfit > 0 && sub.level < w.Config.group.maxLevel && s.money > G.upgradeCost(sub) + reserve &&
        sub.lastMonthProfit * 24 > G.upgradeCost(sub)) G.upgrade(s, sub.id);
  });
  if (w.Stock.canIpo(s)) w.Stock.ipo(s, 0.25);
  w.Projects.list().forEach(function (p) { if (s.money > p.cost * 3 + reserve) w.Projects.build(s, p.id); });
}

function manageLife(w, s) {
  var P = w.Personal, pr = s.person;
  if (s.lastMonthProfit > 20000) P.setSalary(s, Math.min(w.Config.person.salaryMax, s.lastMonthProfit * 0.1));
  else P.setSalary(s, 0);
  if (pr.stress > 80 || pr.health < 45) P.vacation(s);
  ['hytte', 'leilighet', 'villa'].forEach(function (id) {
    var x = w.Config.possessions.find(function (q) { return q.id === id; });
    if (s.personalWealth > x.price * 3) P.buy(s, id);
  });
  P.adultChildren(s).forEach(function (ch) { if (!ch.trainee) P.setTrainee(s, ch.id, true); });
  if (s.personalWealth > 2e6) w.Investments.deposit(s, s.personalWealth / 2);
  if (s.personalWealth > 2e7) w.Investments.buyProperty(s);
  if (P.age(s) >= 65 && P.adultChildren(s).length) P.retire(s);
}

function day(w, s) {
  var E = w.Engine;
  if (s.day === 1) { E.setAutoProduction(s, true); s.supply.auto = true; }
  managePayments(w, s);
  if (s.day % 7 === 1) tunePrice(w, s);
  planHours(w, s);
  if (s.day % 7 === 3) { considerHiring(w, s); careForStaff(w, s); }
  if (s.day % 10 === 5) considerCampaign(w, s);
  if (s.day % 15 === 7) considerGrowth(w, s);
  if (s.day % 10 === 2) manageGroup(w, s);
  if (s.day % 30 === 15) manageLife(w, s);
}

// Valg: det trygge alternativet, men si ja til kjærlighet og la barna ta over.
function decide(w, s) {
  while (s.decisions.length && !s.gameOver) {
    var d = s.decisions[0], c;
    if (d.type === 'partner') c = 'yes';
    else if (d.type === 'succession') c = (d.choices.find(function (x) { return x.id.indexOf('child:') === 0; }) || d.choices[0]).id;
    else if (d.type === 'headhunt') c = 'match';
    else if (d.type === 'lawsuit') c = 'settle';
    else if (d.type === 'big-customer') c = 'yes';
    else c = d.choices[d.choices.length - 1].id;
    w.Engine.resolveDecision(s, d.id, c);
  }
}

module.exports = { day: day, decide: decide, dayValue: dayValue };
