// Ren spillogikk. Ingen DOM her – bare tilstand inn, tilstand ut.
var Engine = (function () {
  var WEEKDAYS = ['mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag', 'søndag'];

  function industry(state) { return Config.industries[state.industry]; }

  // ---------- Nytt spill ----------

  function newGame(industryId, companyName, playerName) {
    var b = Config.industries[industryId];
    var name = (companyName || '').trim() || b.defaultName;
    return ensureFields({
      person: Personal.newPerson(playerName, 1),
      day: 1,
      money: Config.startMoney,
      gameOver: false,
      gameOverReason: '',
      industry: industryId,
      business: { name: name, price: b.startPrice, production: b.startProduction, stock: 0 },
      hours: { production: b.startHours.production, sales: b.startHours.sales, admin: b.startHours.admin },
      adminBacklog: 0,
      bills: [],          // { id, text, amount, dueDay, overdue }
      receivables: [],    // { id, text, amount, dueDay }
      supplierOpen: 0,    // råvarer tatt på kreditt, ikke fakturert ennå
      salesOpen: 0,       // salg til butikker, ikke fakturert ennå
      loans: [],          // { id, remaining, payment, paymentsLeft, nextDueDay }
      ownership: 100,
      investorNextDay: Config.investor.firstOfferDay,
      nextId: 1,
      today: null,
      month: { revenue: 0, cost: 0, startCash: Config.startMoney, costs: {}, incomes: {} },
      lastMonthProfit: 0,
      totals: { revenue: 0, cost: 0, sold: 0 },
      history: [Config.startMoney],
      log: [{ day: 1, type: 'info', text: name + ' starter i garasjen med ' + formatMoney(Config.startMoney) + ' i kassa.' }]
    });
  }

  // Legger til felter som kom i senere faser, slik at gamle lagringer fortsatt virker.
  function ensureFields(state) {
    var defaults = {
      employees: [], candidates: [], candidatesNextDay: 0,
      campaigns: [], brand: 0, reputation: Config.marketing.startReputation,
      modifiers: [], lastEventDay: 0, decisions: [],
      upgrades: { productivity: 1, machine: false },
      achievements: {},
      stats: { campaigns: 0, loansTaken: state.loans && state.loans.length ? state.loans.length : 0 },
      gameOverKind: state.gameOver ? 'bankrupt' : '',
      // Fase 3
      supply: {
        rawStock: Config.industries[state.industry].startRawStock,
        supplierId: Config.industries[state.industry].defaultSupplier,
        auto: true, coverDays: Config.supply.autoCoverDays, storageLevel: 0,
        orders: [], unavailable: {}, orderedTotal: 0, autoWarned: false
      },
      competitors: [],
      competitorNext: JSON.parse(JSON.stringify(Config.competitors.entryDays)),
      competitorEntries: {},
      // Fase 4
      subsidiaries: [], directorCandidates: [], directorsNextDay: 0, forSale: [], forSaleNextDay: 0,
      fx: {}, fxHistory: {}, marketModifiers: {}, personalWealth: 0,
      stock: { listed: false, price: 0, shares: 0, history: [], pressure: 0 },
      // Fase 5 (gamle lagringer: du er 25 år fra i dag)
      person: Personal.newPerson(null, state.day || 1),
      dynasty: [],
      // Fase 6: historikk til grafer og nøkkeltall, og visningsvalg som lagres med spillet
      prevToday: null, prevMonthProfit: 0, monthHistory: [], shareHistory: [],
      salesDays: [],   // fase 41: salg og innkjøp de siste dagene, til kassaprognosen
      newCity: null,   // fase 104: den nye byen (NewCity)
      mars: null,   // fase 106: Mars som marked (Mars)
      ownerPaid: 0,   // fase 109: utbytte du har tatt ut til deg selv (Endgame)
      staffIdle: [],   // fase 101: ansatte for mye per rolle, de siste Config.staff.idleDays dagene
      ui: {
        // Nye spill starter med få faner. Gamle lagringer får se alt med en gang.
        unlocked: (state.day || 1) > 1
          ? { oversikt: 1, drift: 1, marked: 1, ansatte: 1, konsern: 1, finans: 1, privat: 1, logg: 1 }
          : { drift: 1, finans: 1, logg: 1 },
        newTabs: {}, dismissed: {}, hintStep: (state.day || 1) > 1 ? -1 : 0
      }
    };
    Object.keys(defaults).forEach(function (k) { if (state[k] === undefined) state[k] = defaults[k]; });
    ['competitorsBeaten', 'established', 'acquisitions'].forEach(function (k) {
      if (state.stats[k] === undefined) state.stats[k] = 0;
    });
    if (state.upgrades.marketBoost === undefined) state.upgrades.marketBoost = 0;
    if (state.business.autoProduction === undefined) state.business.autoProduction = false;
    if (state.business.manager === undefined) state.business.manager = null;
    // Fase 10: vekst hjemme, skatt, megaprosjekter
    if (state.business.outlets === undefined) state.business.outlets = 1;
    if (state.business.outletList === undefined) state.business.outletList = [];   // fase 22: beliggenhet
    if (state.regions === undefined) state.regions = {};   // fase 68: regionkontorer
    if (state.rivalStakes === undefined) state.rivalStakes = {};   // fase 72: aksjer i rivalene
    if (state.programs === undefined) state.programs = {};   // fase 22: faste markedsføringsprogrammer
    if (state.business.premises === undefined) state.business.premises = 0;
    if (state.megaprojects === undefined) state.megaprojects = {};
    if (state.megaBuilding === undefined) state.megaBuilding = {};   // fase 29: prosjekter under bygging
    if (state.space === undefined) state.space = Space.newState();
    if (state.taxLossCarry === undefined) state.taxLossCarry = 0;
    if (state.month.subNet === undefined) state.month.subNet = 0;
    if (state.month.subTax === undefined) state.month.subTax = 0;
    if (state.month.costs === undefined) state.month.costs = {};
    if (state.records === undefined) {
      // Fase 19: rekordene starter fra månedene som er lagret.
      var mh = state.monthHistory || [];
      state.records = {
        hadProfit: mh.some(function (m) { return m.profit > 0; }) || (state.day || 1) > 400,
        bestProfit: mh.reduce(function (s, m) { return Math.max(s, m.profit); }, 0),
        bestRevenue: mh.reduce(function (s, m) { return Math.max(s, m.revenue); }, 0)
      };
    }
    if (state.supply.quality === undefined) state.supply.quality = 1;
    if (state.supply.contract === undefined) state.supply.contract = null;
    if (state.supply.owned === undefined) state.supply.owned = {};   // fase 23: leverandører du eier
    if (state.pendingEvents === undefined) state.pendingEvents = [];
    if (state.yearHistory === undefined) state.yearHistory = [];
    if (state.research === undefined) state.research = { current: null, done: {}, qualityLevel: 0 };
    Investments.migrate(state);   // fase 16: flere fond, boligtyper, sparing og porteføljehistorikk
    Focus.ensure(state);   // fase 90: systemene spilleren har skrudd av (state.ui.systems)
    Steward.ensure(state);   // fase 94: forvalteren (state.steward)
    Pins.ensure(state);   // fase 96: festede tall i Oversikt (state.ui.pins)
    if (state.ui.intros === undefined) {
      // Gamle lagringer: fanene du allerede har brukt, trenger ingen innføring.
      state.ui.intros = {};
      if ((state.day || 1) > 1) ['marked', 'ansatte', 'konsern', 'privat'].forEach(function (t) {
        if (state.ui.unlocked[t]) state.ui.intros[t] = state.day;
      });
    }
    // Fase 21: felles forskning i konsernet og rangering mot rivalene
    if (state.groupRD === undefined) state.groupRD = { levels: {}, current: null };
    if (state.patents === undefined) state.patents = [];   // fase 36
    if (state.hedges === undefined) state.hedges = {};
    systemEnsure(state);   // fase 145: hvert system fyller ut sine egne felter (ensure i SYSTEMS)
    var traits = Object.keys(Config.childTraits);
    state.person.children.forEach(function (ch) { if (!ch.trait) ch.trait = traits[ch.id % traits.length]; });
    if (!state.candidates.length) Staff.refreshCandidates(state);
    // Fra fase 1–2: stoff tatt på kreditt som ikke var fakturert ennå blir en vanlig regning.
    if (state.supplierOpen > 0) {
      addBill(state, 'supplier', 'Stoffleverandør', state.supplierOpen, state.day + 14);
      state.supplierOpen = 0;
    }
    // Konkurrenter som skulle ha kommet allerede, kommer gradvis fra nå av.
    if (state.day > 1) {
      Object.keys(state.competitorNext).forEach(function (k, i) {
        state.competitorNext[k] = Math.max(state.competitorNext[k], state.day + 1 + i * 20);
      });
    }
    Timeline.ensure(state);   // fase 23: dynastiets tidslinje (gamle lagringer fylles ut med det vi vet)
    return state;
  }

  // Hva selskapet er verdt (brukes av investorer og oppkjøpere).
  // Fase 69: snittresultatet for de siste 12 månedene (forrige måned + opptil 11 før), så én dårlig måned ikke river ned verdien.
  // Månedene før forrige ligger i monthHistory; forrige måned er alltid lastMonthProfit (også ved månedsslutt, før den er lagt inn).
  // full = hele resultatet (med investeringene), som banken ser på.
  function avgProfit(state, full) {
    var n = Config.investor.profitMonths, lastEnd = state.day - state.day % Config.monthLength;
    // Fase 70: driftsresultatet (uten investeringer) når det finnes
    var sum = !full && typeof state.lastMonthOperating === 'number' ? state.lastMonthOperating : state.lastMonthProfit, count = 1, h = state.monthHistory || [];
    for (var i = h.length - 1; i >= 0 && count < n; i--) {
      var e = h[i];
      if (!(e.endDay < lastEnd) || typeof e.profit !== 'number') continue;
      sum += !full && typeof e.operating === 'number' ? e.operating : e.profit; count++;
    }
    return sum / count;
  }
  // Fase 69: kassa minus gjeld (bare når den er positiv).
  function netCash(state) { return Math.max(0, state.money - debt(state)); }
  // Verdien av driften (uten kassa): resultatet, datterselskapene og leverandørene, med faktorene fra privatliv, prosjekter og romfart.
  function operatingValue(state, full) {
    var c = Config.investor;
    // Fase 145: eiendelene (value) og faktorene (valueFactor) kommer fra systemene i SYSTEMS.
    var base = systemSum('value', state, Math.max(c.minValuation, avgProfit(state, full) * c.profitMultiple));
    return systemProduct('valueFactor', state, base);
  }
  // Retting: gjeld utover kassa trekkes fra (før talte verken den eller kassa så lenge gjelden var størst). Aldri under minsteverdien.
  function netDebt(state) { return Math.max(0, debt(state) - state.money); }
  function valuation(state) {
    return Math.max(Config.investor.minValuation, operatingValue(state) + netCash(state) * Config.investor.cashShare - netDebt(state));
  }
  // Fase 70: verdien slik banken ser den – med investeringene i resultatet. Brukes til lånegrensen og kredittvurderingen.
  function creditValue(state) { return operatingValue(state, true) + netCash(state) * Config.investor.cashShare; }

  // Timer du har til overs etter egne oppgaver og datterselskaper du leder selv.
  function freeHours(state) {
    return Config.hoursPerDay - Group.manualHours(state) * Group.manualCount(state) - hoursUsed(state) - Society.hours(state);   // fase 36: samfunnsroller
  }

  // Fase 114: hvor alle timene dine går – egne oppgaver, datterselskaper du leder, samfunnsroller og det som er fritt.
  // Delene og free summerer til Config.hoursPerDay (over = timer du har lovet bort mer enn du har).
  function hoursBudget(state) {
    var n = Group.manualCount(state), per = Group.manualHours(state);
    var parts = [
      { key: 'production', label: 'Produksjon', hours: state.hours.production },
      { key: 'sales', label: 'Salg', hours: state.hours.sales },
      { key: 'admin', label: 'Administrasjon', hours: state.hours.admin },
      { key: 'subs', label: n === 1 ? 'Leder 1 datterselskap' : 'Leder ' + n + ' datterselskaper', hours: n * per, count: n, tab: 'konsern', focus: 'subsidiaries' },
      { key: 'society', label: 'Samfunnsroller', hours: Society.hours(state), tab: 'privat', focus: 'society-card' }
    ];
    var used = parts.reduce(function (s, p) { return s + p.hours; }, 0), total = Config.hoursPerDay;
    return { total: total, parts: parts, used: used, free: Math.max(0, total - used), over: Math.max(0, used - total) };
  }

  function maxDebt(state) {
    return Math.max(Config.loan.maxDebt, Math.round(creditValue(state) * Config.loan.maxDebtShare / 1000) * 1000);
  }

  function endGame(state, kind, reason) {
    Timeline.add(state, Timeline.END_ICONS[kind] || '🏁', reason, { big: true, key: 'end' });
    state.gameOver = true;
    state.gameOverKind = kind;
    state.gameOverReason = reason;
  }

  // ---------- Hjelpefunksjoner ----------

  function weekday(day) { return WEEKDAYS[(day - 1) % 7]; }

  // Kalender: dag 1 er mandag 1. januar år 1. Et år har 12 måneder à 30 dager.
  function calendar(day) {
    var perMonth = Config.monthLength;
    var perYear = perMonth * 12;
    var d = day - 1;
    return {
      year: Math.floor(d / perYear) + 1,
      month: Math.floor((d % perYear) / perMonth),   // 0 = januar
      dayOfMonth: d % perMonth + 1,
      weekday: weekday(day)
    };
  }

  // «3. mars, år 1» – eller kort: «3. mar. år 1»
  function dateText(day, short) {
    var c = calendar(day);
    var name = Config.monthNames[c.month];
    if (short) return c.dayOfMonth + '. ' + (name.length > 4 ? name.slice(0, 3) + '.' : name) + ' år ' + c.year;
    return c.dayOfMonth + '. ' + name + ', år ' + c.year;
  }

  function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function isWeekend(day) {
    var i = (day - 1) % 7;
    return i === 5 || i === 6;
  }

  function salesMultiplier(hours) {
    return Config.salesBase + Config.salesPerHour * Math.pow(Math.max(hours, 0), Config.salesExponent);
  }

  // Dine timer + de ansattes effektive timer i en rolle.
  function totalHours(state, role) {
    return state.hours[role] * Personal.efficiency(state) + Staff.hours(state, role) + Manager.hours(state, role);
  }

  function capacity(state) {
    return Math.floor(effectiveProductionHours(state) * industry(state).unitsPerHour * state.upgrades.productivity *
      premises(state).productivity);
  }

  // Timer ut over det lokalet/utsalgsstedene har plass til, gir bare en liten del av effekten.
  function softCap(hours, cap) {
    return hours <= cap ? hours : cap + (hours - cap) * Config.growth.overflowShare;
  }

  function productionRoom(state) { return premises(state).maxHours; }
  function salesRoom(state) { return Config.growth.salesHoursPerOutlet * state.business.outlets; }
  function effectiveProductionHours(state) { return softCap(totalHours(state, 'production'), productionRoom(state)); }
  function effectiveSalesHours(state) { return softCap(totalHours(state, 'sales'), salesRoom(state)); }

  // ---------- Historikk per år (statistikksiden) ----------

  function yearSnapshot(state, partial) {
    var perYear = Config.monthLength * 12;
    var year = Math.ceil(state.day / perYear);
    var from = (year - 1) * perYear;
    var months = state.monthHistory.filter(function (m) { return (m.endDay || 0) > from && (m.endDay || 0) <= from + perYear; });
    var sum = function (k) { return months.reduce(function (s2, m) { return s2 + m[k]; }, 0); };
    var revenue = sum('revenue'), profit = sum('profit');
    if (partial) { revenue += state.month.revenue; profit += state.month.revenue - state.month.cost; }
    return {
      year: year, revenue: Math.round(revenue), profit: Math.round(profit), cash: Math.round(state.money),
      valuation: Math.round(valuation(state)), employees: Group.employeeCount(state), subsidiaries: state.subsidiaries.length,
      personalWealth: Math.round(state.personalWealth), netWorth: Math.round(Personal.netWorth(state)),
      generation: state.person.generation, leader: state.person.name, partial: !!partial,
      markets: World.marketCounts(state),   // fase 28: tidsreisen på kartet
      // Fase 30: årsrapporten
      credit: state.credit ? state.credit.grade : null, donated: Math.round((state.stats && state.stats.donated) || 0),
      foundation: state.charity && state.charity.foundation ? Math.round(state.charity.foundation.capital) : 0,
      reputation: Math.round(state.reputation), insured: state.insurance ? Math.round(state.insurance.covered) : 0
    };
  }

  function recordYear(state) {
    state.yearHistory.push(yearSnapshot(state, false));
    if (state.yearHistory.length > 200) state.yearHistory.shift();
  }

  // ---------- Sesong og faste dager ----------

  // Den faste dagen i kalenderen som gjelder i dag (Black Friday, julehandel ...), eller null.
  function calendarDay(state, day) {
    var cal = calendar(day || state.day);
    return Config.calendarDays.find(function (c) {
      return c.month === cal.month && cal.dayOfMonth >= c.from && cal.dayOfMonth <= c.to &&
        (!c.industries || c.industries.indexOf(state.industry) >= 0);
    }) || null;
  }

  function seasonFactor(state) {
    var season = industry(state).season;
    var f = season ? season[calendar(state.day).month] : 1;
    var special = calendarDay(state);
    return special ? f * special.mult : f;
  }

  // ---------- Vekst hjemme: utsalgssteder og lokale ----------

  function premises(state) { return Config.growth.premises[state.business.premises || 0]; }
  function nextPremises(state) { return Config.growth.premises[(state.business.premises || 0) + 1] || null; }

  // Husleie per måned: lokalet ditt (større lokale koster mer) + hvert ekstra utsalgssted.
  function monthlyRent(state) {
    var b = industry(state);
    var extra = outletList(state).reduce(function (s, id) { return s + location(id).rent; }, 0);
    return Math.round(b.rent * premises(state).rentMult + b.outletRent * extra);
  }

  // Fase 22: beliggenheten til hvert ekstra utsalgssted (det første er alltid i nabolaget).
  function location(id) {
    var l = Config.growth.locations;
    return l.find(function (x) { return x.id === id; }) || l[0];
  }
  function outletList(state) {
    var biz = state.business, list = biz.outletList || (biz.outletList = []);
    while (list.length < biz.outlets - 1) list.push('nabolag');
    if (list.length > biz.outlets - 1) list.length = Math.max(0, biz.outlets - 1);
    return list;
  }
  function outletCost(state, locId) { return Math.round(industry(state).outletCost * location(locId).cost / 1000) * 1000; }

  // Hvor mange kunder ett utsalgssted på denne beliggenheten gir i dag (1 = som et vanlig i nabolaget).
  function locationWeight(state, id) {
    var l = location(id), w = l.demand;
    if (isWeekend(state.day)) w *= l.weekend;
    if (calendar(state.day).month === 11) w *= l.december;
    return w;
  }

  function outletDemandFactor(state) {
    var sum = outletList(state).reduce(function (s, id) { return s + locationWeight(state, id); }, 0);
    return 1 + Config.growth.outletDemand * sum;
  }

  function openOutlet(state, locId) {
    var b = industry(state), loc = location(locId || 'nabolag'), cost = outletCost(state, loc.id);
    if (state.business.outlets >= Config.growth.maxOutlets || state.money < cost) return false;
    outletList(state);
    state.money -= cost;
    state.business.outlets += 1;
    state.business.outletList.push(loc.id);
    addLog(state, 'good', 'Åpnet ' + b.outletLabel + ' nummer ' + state.business.outlets + (loc.id === 'nabolag' ? '' : ' i ' + loc.label.toLowerCase()) +
      ' (' + formatMoney(cost) + ').');
    // Fase 85: lokalavisen skriver om det
    if (typeof News !== 'undefined') News.report(state, state.business.outlets === 2 ? 'outlet_first' : 'outlet_again',
      { n: state.business.outlets, where: loc.where || 'i ' + loc.label.toLowerCase() }, { icon: loc.icon, tag: 'Lokalt', tone: 'good' });
    return true;
  }

  // ---------- Fase 68: tall per utsalgssted ----------
  // Omsetningen forrige måned fordeles etter hvor mange kunder hvert sted gir (en vanlig uke), varekostnaden
  // i samme forhold, og husleia er stedets egen. Resultatet er før lønn og papirarbeid, som er felles.
  // Gir null før den første hele måneden.
  function avgWeight(id) {
    var l = location(id);
    return l.demand * (5 + 2 * l.weekend) / 7;
  }
  // Fase 121: salget i hjemmebedriften i en måned (en rad i monthHistory eller state.month): inntektskategorien salg
  // (fase 111). Ikke all omsetning utenom datterselskapene: flyselskap, patenter, franchise, romfart og renter er ikke
  // kunder i butikken. Måneder fra før fase 111 (uten incomes): omsetningen minus datterselskapene (og minus extra).
  function homeSales(m, extra) {
    if (!m) return 0;
    if (m.incomes) return m.incomes.salg || 0;
    return Math.max(0, m.revenue - (m.subRevenue || 0) - (extra || 0));
  }
  function outletStats(state) {
    var last = state.monthHistory && state.monthHistory[state.monthHistory.length - 1];
    var b = industry(state), list = outletList(state), od = Config.growth.outletDemand;
    var weights = [1].concat(list.map(function (id) { return od * avgWeight(id); }));
    var sum = weights.reduce(function (a, x) { return a + x; }, 0);
    var royalty = state.franchise ? state.franchise.lastRoyalty || 0 : 0;
    var revenue = last ? homeSales(last, royalty) : null;   // fase 121
    var goods = last && last.costs ? last.costs.varer || 0 : 0;
    var rows = weights.map(function (w, i) {
      var id = i === 0 ? 'hoved' : list[i - 1], l = i === 0 ? null : location(id);
      var rent = i === 0 ? Math.round(b.rent * premises(state).rentMult) : Math.round(b.outletRent * l.rent);
      var share = w / sum, rev = revenue === null ? null : Math.round(revenue * share);
      return { index: i, loc: id, label: i === 0 ? 'Hovedbutikken' : l.label, icon: i === 0 ? '🏠' : l.icon, share: share,
        revenue: rev, goods: revenue === null ? null : Math.round(goods * share), rent: rent,
        profit: revenue === null ? null : Math.round(rev - goods * share - rent) };
    });
    return { rows: rows, month: last ? last.month : null };
  }
  // Legg ned et ekstra utsalgssted (index 1 = det første ekstra). Ingen penger tilbake.
  function closeOutlet(state, index) {
    var list = outletList(state);
    if (index < 1 || index > list.length) return false;
    var l = location(list[index - 1]);
    list.splice(index - 1, 1);
    state.business.outlets -= 1;
    addLog(state, 'info', 'Du la ned ' + industry(state).outletLabel + ' nummer ' + (index + 1) + (l.id === 'nabolag' ? '' : ' (' + l.label.toLowerCase() + ')') +
      '. Husleia på ' + formatMoney(Math.round(industry(state).outletRent * l.rent)) + '/mnd forsvinner, og kundene derfra også.');
    return true;
  }
  function moveCost(state, locId) { return Math.round(outletCost(state, locId) * Config.growth.moveShare / 1000) * 1000; }
  function moveOutlet(state, index, locId) {
    var list = outletList(state), cost = moveCost(state, locId);
    if (index < 1 || index > list.length || list[index - 1] === locId || state.money < cost) return false;
    var from = location(list[index - 1]), to = location(locId);
    state.money -= cost;
    addCost(state, cost, 'annet');
    list[index - 1] = to.id;
    addLog(state, 'good', 'Du flyttet ' + industry(state).outletLabel + ' nummer ' + (index + 1) + ' fra ' + from.label.toLowerCase() + ' til ' + to.label.toLowerCase() +
      ' for ' + formatMoney(cost) + '.');
    return true;
  }

  function upgradePremises(state) {
    var next = nextPremises(state);
    if (!next || state.money < next.cost) return false;
    state.money -= next.cost;
    state.business.premises += 1;
    addLog(state, 'good', 'Du flyttet til «' + next.label + '». Produksjonen går ' + Math.round((next.productivity - 1) * 100) +
      ' % raskere, men husleia øker.');
    return true;
  }

  // Konsernadministrasjon: koster mer jo flere datterselskaper du har.
  function groupOverhead(state) {
    var n = state.subsidiaries.length - Config.group.overheadFree;
    return n > 0 ? Math.round(Config.group.overheadBase * Math.pow(n, Config.group.overheadExp)) : 0;
  }

  function unitCost(state) {
    return Supply.unitCost(state);
  }

  function adminNeeded(state) {
    return (industry(state).adminNeeded + Staff.adminLoad(state) +
      Config.growth.outletAdmin * (state.business.outlets - 1) +
      Config.group.adminPerSubsidiary * state.subsidiaries.length + (state.stock.listed ? Config.stock.adminHours : 0) +
      Franchise.adminHours(state)) * Projects.adminFactor(state);
  }

  // Forventet antall kunder i dag (uten tilfeldig støy): vanlige kunder og medlemmene i kundeklubben (fase 32).
  function expectedDemand(state) {
    return walkInDemand(state) + Club.demand(state);
  }

  // Vanlige kunder: følger pris, salg, markedsføring, sesong og konkurrenter.
  // Fase 144: grunnetterspørselen etter pris, ganget med faktorene i registeret (typen 'demand'). Modulene melder inn sine
  // egne med Engine.addFactor; rekkefølgen (order) er den samme som da de ble ganget inn her én for én.
  function walkInDemand(state) {
    var b = industry(state);
    var d = b.baseDemand * Math.pow(b.referencePrice * Products.priceFactor(state) / Math.max(state.business.price, 1), b.elasticity);
    return applyFactors(state, 'demand', d);
  }

  // ---------- Fase 144: faktorregisteret ----------
  // Typene: demand (kunder i hjemmebedriften), subRevenue og subVarCost (per datterselskap, sub sendes med),
  // homeCost (innkjøpsprisen hjemme). opts: { order, label, same } – same: lik for alle selskapene samme dag, så
  // Group.tick kan mellomlagre den (memo er et objekt fra group.js, null utenfor Group.tick).
  var FACTORS = { demand: [], subRevenue: [], subVarCost: [], homeCost: [] };
  function addFactor(type, id, fn, opts) {
    var list = FACTORS[type];
    if (!list) throw new Error('Ukjent faktortype: ' + type);
    opts = opts || {};
    var entry = { id: id, fn: fn, order: opts.order === undefined ? 1000 : opts.order, label: opts.label || id, same: !!opts.same, key: 'factor:' + id };
    var i = list.findIndex(function (x) { return x.id === id; });
    if (i >= 0) list[i] = entry; else list.push(entry);
    list.sort(function (a, b) { return a.order - b.order; });
  }
  // Ganger x med faktorene én etter én (samme rekkefølge og samme regnestykke som før registeret).
  function applyFactors(state, type, x, sub, memo) {
    var list = FACTORS[type];
    for (var i = 0; i < list.length; i++) {
      var e = list[i], v;
      if (e.same && memo) {
        v = memo[e.key];
        if (v === undefined) v = memo[e.key] = e.fn(state, sub);
      } else v = e.fn(state, sub);
      x *= v;
    }
    return x;
  }
  // Hver faktor med navn og verdi (til forklaringer, fase 154).
  function factorList(state, type, sub) {
    return (FACTORS[type] || []).map(function (e) { return { id: e.id, label: e.label, value: e.fn(state, sub) }; });
  }
  function factorIds(type) { return (FACTORS[type] || []).map(function (e) { return e.id; }); }

  // Motorens egne faktorer for kundene hjemme.
  addFactor('demand', 'sales-hours', function (s) { return salesMultiplier(effectiveSalesHours(s)); }, { order: 20, label: 'Timer i salg' });
  addFactor('demand', 'outlets', function (s) { return outletDemandFactor(s); }, { order: 30, label: 'Utsalgssteder' });
  addFactor('demand', 'season', function (s) { return seasonFactor(s); }, { order: 70, label: 'Sesong' });
  addFactor('demand', 'upgrades', function (s) { return 1 + s.upgrades.marketBoost; }, { order: 100, label: 'Oppgraderinger' });
  addFactor('demand', 'weekend', function (s) { return isWeekend(s.day) ? industry(s).weekendBoost : 1; }, { order: 1000, label: 'Helg' });

  function addDecision(state, type, d) {
    state.decisions.push({ id: state.nextId++, type: type, title: d.title, text: d.text, choices: d.choices, data: d.data || {} });
  }

  function resolveDecision(state, decisionId, choiceId) {
    var d = state.decisions.find(function (x) { return x.id === decisionId; });
    if (!d) return false;
    state.decisions = state.decisions.filter(function (x) { return x.id !== decisionId; });
    inArea(DECISION_AREAS[d.type] || 'drift', function () { Events.resolve(state, d, choiceId); });   // fase 48: privatlivet logges under Privat
    return true;
  }
  // Fase 48: hvilket område logglinjene fra et valg hører til (resten er drift).
  var DECISION_AREAS = { partner: 'privat', succession: 'privat', 'football-coach': 'privat', headhunt: 'ansatte',
    'greedy-director': 'konsern', shareholders: 'konsern', 'rival-counter': 'konsern', 'rival-knight': 'konsern', 'city-delay': 'konsern', 'city-overrun': 'konsern' };

  function adminOk(state) {
    return state.adminBacklog <= Config.adminBacklogThreshold;
  }

  function hoursUsed(state) {
    return state.hours.production + state.hours.sales + state.hours.admin;
  }

  function debt(state) {
    return state.loans.reduce(function (s, l) { return s + l.remaining; }, 0);
  }

  function supplierDebt(state) {
    return state.bills.reduce(function (s, b) { return s + (b.kind === 'supplier' ? b.amount : 0); }, 0);
  }

  // Fase 19: hvor i spillet en logglinje hører hjemme (drift, ansatte, konsern, privat). Settes rundt
  // modulene i tick og rundt handlingene i main.js med inArea; ellers 'drift'.
  var logArea = null;
  function inArea(area, fn) {
    var old = logArea;
    logArea = area;
    try { return fn(); } finally { logArea = old; }
  }

  // Fase 140: sound sier hvilken lyd linja skal ha (achievement, crisis, record …), uavhengig av teksten.
  function addLog(state, type, text, sound) {
    var entry = { day: state.day, type: type, text: text };
    if (sound) entry.sound = sound;
    if (logArea && logArea !== 'drift') entry.area = logArea;
    state.log.unshift(entry);
    if (state.log.length > Config.logLength) state.log.length = Config.logLength;
  }

  // Alle kostnader går hit (fase 19), så månedsrapporten kan vise hvor pengene gikk.
  // Kategorier: Config.costCategories.
  // Fase 111: inntekter på ett sted, som addCost. Kassa, month.revenue, totals.revenue og fordelingen per kategori
  // (Config.incomeCategories). opts.cash === false: bare regnskapet, når kassa føres et annet sted (kredittsalg,
  // datterselskaper og flyselskapet som legger inn resultatet netto).
  function addIncome(state, amount, cat, opts) {
    if (!(amount > 0)) return;
    if (!opts || opts.cash !== false) state.money += amount;
    state.month.revenue += amount;
    state.totals.revenue += amount;
    if (!state.month.incomes) state.month.incomes = {};
    var c = cat || 'annet';
    state.month.incomes[c] = (state.month.incomes[c] || 0) + amount;
  }
  function addCost(state, amount, cat) {
    state.month.cost += amount;
    state.totals.cost += amount;
    if (!state.month.costs) state.month.costs = {};
    state.month.costs[cat] = (state.month.costs[cat] || 0) + amount;
  }
  // Fase 70: store investeringer (romdeler, megaprosjekter, produktutvikling, forskning). De er kostnader i måneden
  // (og trekkes fra skatten), men ikke i driftsresultatet som brukes til selskapsverdi, rangering og børs.
  function addInvest(state, amount) {
    addCost(state, amount, 'investering');
    state.month.invest = (state.month.invest || 0) + amount;
  }
  // Driftsresultatet hittil i måneden (uten investeringene).
  function monthOperating(state) { return state.month.revenue - state.month.cost + (state.month.invest || 0); }

  function addBill(state, kind, text, amount, dueDay) {
    state.bills.push({ id: state.nextId++, kind: kind, text: text, amount: Math.round(amount), dueDay: dueDay, overdue: false });
  }

  function bankrupt(state, reason) {
    endGame(state, 'bankrupt', reason);
    addLog(state, 'bad', 'Konkurs! ' + reason);
  }

  // ---------- Én dag ----------
  // Fase 112: dagen er en fast liste med navngitte steg (SYSTEMS). Hvert steg får ctx = { state, rand, t, b, biz, ... }.
  // area: logglinjene får det området (inArea). gate: ser på nytt om spillet er slutt, og alive: hoppes over når spillet
  // var slutt ved forrige gate. Slik kjøres alt i samme rekkefølge og med de samme sjekkene som da tick var én funksjon.
  // Rekkefølgen betyr noe (testene med faste tilfeldige tall): nye steg legges inn der de hører hjemme, ikke bare til slutt.
  // Fase 113: et steg har daily, monthEnd (siste dag i måneden) og yearEnd (siste dag i året), kjørt i den rekkefølgen
  // på stegets plass i lista. focus = systemet i fokusmodusen (Focus) steget hører til; foreløpig bare et merke.

  // 1. Leveranser kommer fram, og produksjonen bruker råvarer fra lageret.
  function stepProduction(c) {
    var state = c.state, biz = c.biz, t = c.t;
    // «Lag det kundene trenger»: produksjonen følger forventede kunder (+5 %), minus det som ligger på lager.
    if (biz.autoProduction) biz.production = autoProductionTarget(state);
    var wanted = Math.min(biz.production, t.capacity);
    t.produced = Supply.consume(state, wanted);
    biz.stock += t.produced;
    var limited = t.produced < wanted;
    if (limited && !state.productionLimited) {
      addLog(state, 'warn', 'Tomt for ' + c.b.rawLabel + '! Du fikk bare laget ' + t.produced + ' ' + c.b.unit + '.');
    }
    state.productionLimited = limited;
    t.limited = limited;
  }
  // 2. Salg – noe betales med en gang, resten faktureres butikker.
  function stepSales(c) {
    var state = c.state, biz = c.biz, t = c.t;
    var noise = 1 + (c.rand() * 2 - 1) * Config.demandNoise;
    t.demand = Math.max(0, Math.round(walkInDemand(state) * noise + Club.demand(state)));   // stamkundene kommer jevnt
    t.sold = Math.min(biz.stock, t.demand);
    t.lostCustomers = t.demand - t.sold;
    biz.stock -= t.sold;
    t.revenue = t.sold * biz.price;
    t.creditSales = Math.round(t.revenue * c.b.creditShare);
    state.money += t.revenue - t.creditSales;
    state.salesOpen += t.creditSales;
  }
  // 3. Svinn
  function stepWaste(c) {
    var state = c.state, biz = c.biz, t = c.t, b = c.b;
    t.wasted = Math.ceil(biz.stock * b.spoilRate);
    biz.stock -= t.wasted;
    // Fase 22: bakeriet selger noe av det som ellers kastes, billig på slutten av dagen.
    if (b.leftover && t.wasted > 0) {
      t.leftover = Math.floor(t.wasted * b.leftover.share);
      t.leftoverRevenue = Math.round(t.leftover * biz.price * b.leftover.price);
      t.wasted -= t.leftover;
      t.revenue += t.leftoverRevenue;
      state.money += t.leftoverRevenue;
    }
  }
  // 4. Papirarbeid
  function stepAdmin(c) {
    var state = c.state;
    var wasOk = adminOk(state);
    state.adminBacklog += adminNeeded(state) - totalHours(state, 'admin');
    state.adminBacklog = Math.min(Math.max(state.adminBacklog, 0), Config.adminBacklogMax);
    if (wasOk && !adminOk(state)) {
      addLog(state, 'warn', 'Papirarbeidet hoper seg opp! Regninger betales ikke automatisk, og kundene får ikke fakturaer.');
    } else if (!wasOk && adminOk(state)) {
      addLog(state, 'good', 'Papirarbeidet er under kontroll igjen.');
    }
  }
  // 5. Ukentlig fakturering til butikker
  function stepInvoice(c) {
    var state = c.state;
    if (state.day % Config.invoiceEveryDays !== 0 || state.salesOpen <= 0) return;
    if (adminOk(state)) {
      state.receivables.push({ id: state.nextId++, text: 'Faktura til kunder', amount: state.salesOpen, dueDay: state.day + c.b.creditDays });
      state.salesOpen = 0;
    } else {
      addLog(state, 'warn', 'Du rakk ikke å sende faktura til kundene denne uka (' + formatMoney(state.salesOpen) + ' venter).');
    }
  }
  // 6. Innbetalinger fra kunder
  function stepReceivables(c) {
    var state = c.state, t = c.t;
    state.receivables = state.receivables.filter(function (r) {
      if (r.dueDay <= state.day) {
        state.money += r.amount;
        t.cashIn += r.amount;
        return false;
      }
      return true;
    });
    if (t.cashIn > 0) addLog(state, 'good', 'Kundene betalte ' + formatMoney(t.cashIn) + '.');
  }
  // 7. Nye regninger ved månedsslutt: husleie, administrasjon, leieinntekter, lager, forsikring og lønn
  function stepMonthBills(c) {
    var state = c.state;
    var rent = monthlyRent(state);
    addBill(state, 'rent', 'Husleie', rent, state.day);
    addCost(state, rent, 'husleie');
    var overhead = groupOverhead(state);
    if (overhead > 0) {
      addBill(state, 'other', 'Konsernadministrasjon', overhead, state.day);
      addCost(state, overhead, 'konsern');
    }
    addIncome(state, Projects.rentIncome(state), 'leie');   // fase 22: leietakerne i landemerket
    addIncome(state, NewCity.rentMonthly(state), 'leie');   // fase 105: leie fra den nye byen
    addIncome(state, Supply.ownedIncome(state), 'leverandorer');   // fase 23: leverandørene du eier, selger også til andre
    addIncome(state, Franchise.monthly(state), 'royalty');   // fase 32: andelen av franchisenes omsetning
    var storage = Supply.monthlyStorageCost(state);
    if (storage > 0) {
      addBill(state, 'rent', 'Lagerleie', storage, state.day);
      addCost(state, storage, 'husleie');
    }
    Steward.insureMonthly(state);   // fase 95: forvalteren holder forsikringene etter profilen
    Insurance.monthly(state);   // fase 30: forsikringspremien
    var salaries = Staff.monthEndSalary(state);
    if (salaries > 0) {
      addBill(state, 'salary', 'Lønn til ansatte', salaries, state.day);
      addCost(state, salaries, 'lonn');
    }
  }
  // Avdrag og renter på lånene
  function stepLoans(c) {
    var state = c.state;
    state.loans.forEach(function (loan) {
      if (loan.nextDueDay === state.day) {
        var r = (loan.rate !== undefined ? loan.rate : Config.loan.annualRate) / 12;
        var interest = Math.round(loan.remaining * r);
        var payment = Math.min(loan.payment, loan.remaining + interest);
        if (loan.bullet) payment = loan.paymentsLeft <= 1 ? loan.remaining + interest : interest;   // fase 72: obligasjon
        loan.remaining = Math.max(0, loan.remaining - (payment - interest));
        loan.paymentsLeft -= 1;
        loan.nextDueDay += Config.monthLength;
        if (loan.paymentsLeft <= 0) loan.remaining = 0;
        addBill(state, 'loan', (loan.label || 'Banklån') + (loan.bullet ? (loan.remaining <= 0 ? ': innfrielse og renter' : ': renter') : ': avdrag og renter'), payment, state.day);
        addCost(state, interest, 'renter');
      }
    });
    state.loans = state.loans.filter(function (l) { return l.remaining > 0; });
  }
  // 8. Betal regninger som har forfalt
  function stepPayBills(c) {
    var state = c.state, t = c.t;
    var auto = adminOk(state);
    state.bills.sort(function (a, x) { return a.dueDay - x.dueDay; });
    var tooOld = null;   // fase 110: regningen som har vært ubetalt lengst av dem som er over fristen
    state.bills = state.bills.filter(function (bill) {
      if (bill.dueDay > state.day) return true;
      // Med etterslep i papirarbeidet blir regninger betalt, men for sent.
      var late = state.day - bill.dueDay >= Config.adminLatePayDays;
      if ((auto || late) && state.money >= bill.amount) {
        state.money -= bill.amount;
        t.billsPaid += bill.amount;
        return false;
      }
      if (!bill.overdue) {
        bill.overdue = true;
        // Retting (obligasjonen): gebyret regnes av det som ikke blir betalt i dag (delbetalingen under), ikke av hele regningen.
        var payNow = Math.floor(state.money);
        var unpaidPart = (auto || late) && payNow > 0 && payNow >= bill.amount * Config.partialPayShare ? bill.amount - payNow : bill.amount;
        var fee = Math.max(Config.lateFeeMin, Math.round(unpaidPart * Config.lateFeeRate));
        bill.amount += fee;
        t.fees += fee;
        addCost(state, fee, 'renter');
        Credit.noteLate(state);   // fase 30: purringer trekker ned kredittvurderingen
        addLog(state, 'bad', bill.text + ' ble ikke betalt' + (auto ? ' (for lite penger)' : ' (papirarbeidet hoper seg opp)') +
          '. Purregebyr ' + formatMoney(fee) + '.');
      }
      // Delbetaling: har du ikke nok til hele regningen, betales det du har. Dekker det minst en firedel
      // av resten, venter kreditor på nytt (fristen starter på nytt).
      var part = Math.floor(state.money);
      if (bill.overdue && (auto || late) && part > 0 && part < bill.amount && part >= bill.amount * Config.partialPayShare) {
        state.money -= part;
        bill.amount -= part;
        t.billsPaid += part;
        bill.dueDay = state.day;
        addLog(state, 'warn', 'Du betalte ' + formatMoney(part) + ' av ' + bill.text.toLowerCase() + '. Kreditor venter ' +
          Config.graceDays + ' dager på resten (' + formatMoney(bill.amount) + ').');
      }
      if (state.day - bill.dueDay >= Config.graceDays && (!tooOld || bill.dueDay < tooOld.dueDay)) tooOld = bill;
      return true;
    });
    // Fase 110: konkurs høyst én gang per dag, med den eldste regningen som grunn.
    if (tooOld && !state.gameOver) {
      var unpaid = state.day - tooOld.dueDay;
      bankrupt(state, tooOld.text + ' har vært ubetalt i ' + unpaid + ' dager, og kreditor begjærte deg konkurs.');
    }
  }
  // 9. Regnskap
  function stepBooks(c) {
    addIncome(c.state, c.t.revenue, 'salg', { cash: false });   // fase 111: kassa får pengene ved salget og når kundene betaler
    c.state.totals.sold += c.t.sold;
  }
  function stepInvestor(c) {
    var state = c.state;
    if (state.day === state.investorNextDay && investorOffer(state)) {
      addLog(state, 'info', 'En investor vil gjerne snakke med deg. Se «Finansiering».');
    }
  }
  // 13. Dagens tall: kassaprognosen, rekorder, i dag/i går, markedsandel og kassahistorikk. Så neste dag.
  function stepDayEnd(c) {
    var state = c.state, t = c.t;
    t.ordered = state.supply.orderedTotal - c.orderedBefore;
    t.cashChange = state.money - c.startMoney;
    state.salesDays.push({ cash: Math.round(t.revenue - t.creditSales), credit: t.creditSales, ordered: Math.round(t.ordered) });
    if (state.salesDays.length > SALES_DAYS) state.salesDays.shift();
    if (!state.gameOver) Records.daily(state, t);   // fase 36
    state.prevToday = state.today;
    state.today = t;
    if (state.day % 7 === 0) {
      state.shareHistory.push(Math.round(Competitors.marketShare(state) * 1000) / 10);
      if (state.shareHistory.length > 104) state.shareHistory.shift();
    }
    state.history.push(state.money);
    if (state.history.length > Config.historyLength) state.history.shift();
    if (!state.gameOver) state.day += 1;
  }

  var SYSTEMS = [
    { id: 'supply-deliver', label: 'Leveranser kommer fram', daily: function (c) { Supply.deliver(c.state); } },
    { id: 'manager', label: 'Daglig leder: timer, pris og automatikk', daily: function (c) { Manager.tick(c.state); } },
    { id: 'production', label: 'Produksjon', daily: stepProduction },
    { id: 'sales', label: 'Salg', daily: stepSales },
    { id: 'waste', label: 'Svinn', daily: stepWaste },
    { id: 'admin', label: 'Papirarbeid', daily: stepAdmin },
    { id: 'products', label: 'Produktutvikling', daily: function (c) { Products.tick(c.state); } },
    { id: 'franchise', focus: 'franchise', label: 'Franchise', daily: function (c) { Franchise.tick(c.state); }, ensure: function (s) { Franchise.ensure(s); } },   // fase 32
    { id: 'supply-contract', label: 'Leverandøravtaler', daily: function (c) { Supply.contractTick(c.state, c.rand); },
      value: function (s) { return Supply.ownedValue(s); } },   // fase 23: leverandører du eier
    { id: 'supply-order', label: 'Automatisk bestilling', daily: function (c) { Supply.autoOrder(c.state, c.rand); } },
    { id: 'invoice', label: 'Fakturering', daily: stepInvoice },
    { id: 'receivables', label: 'Innbetalinger fra kunder', daily: stepReceivables },
    // 6b. Datterselskaper og valuta
    { id: 'world', label: 'Valuta og markeder', area: 'konsern', daily: function (c) { World.tick(c.state, c.rand); } },
    { id: 'group', label: 'Datterselskaper', area: 'konsern', daily: function (c) { Group.tick(c.state, c.rand); },
      ensure: function (s) { Group.ensureCities(s); Group.ensureNames(s); }, value: function (s) { return Group.totalAssetValue(s); } },
    { id: 'grouprd', label: 'Felles forskning', area: 'konsern', daily: function (c) { GroupRD.tick(c.state); } },
    { id: 'patents', label: 'Patenter', area: 'konsern', daily: function (c) { Patents.tick(c.state); } },   // fase 36: lisensinntekter
    { id: 'space', focus: 'space', label: 'Romselskapet', area: 'konsern', daily: function (c) { Space.tick(c.state, c.rand); },
      valueFactor: function (s) { return Space.valuationFactor(s); }, score: function (s, c) { return Space.scorePart(s, c); } },
    { id: 'airline', label: 'Flyselskapet', area: 'konsern', daily: function (c) { Airline.tick(c.state); },   // fase 74
      ensure: function (s) { Airline.ensure(s); }, value: function (s) { return Airline.assetValue(s); }, prestige: function (s) { return Airline.prestige(s); } },
    { id: 'projects', label: 'Megaprosjekter', area: 'konsern', daily: function (c) { Projects.tick(c.state); },   // fase 29
      valueFactor: function (s) { return Projects.valuationFactor(s); } },
    { id: 'newcity', label: 'Den nye byen', area: 'konsern', daily: function (c) { NewCity.tick(c.state); },   // fase 104
      value: function (s) { return NewCity.assetValue(s); }, prestige: function (s) { return NewCity.prestige(s); } },
    { id: 'mars', label: 'Mars som marked', area: 'konsern', daily: function (c) { Mars.tick(c.state); },   // fase 106
      score: function (s, c) { return Mars.scorePart(s, c); } },
    { id: 'month-bills', label: 'Regninger ved månedsslutt', monthEnd: stepMonthBills },
    { id: 'loans', label: 'Avdrag og renter', daily: stepLoans },
    { id: 'pay-bills', label: 'Betal regninger', daily: stepPayBills },
    { id: 'credit', label: 'Kredittvurdering', daily: function (c) { Credit.daily(c.state); }, ensure: function (s) { Credit.ensure(s); } },   // fase 31: én gang per dag
    { id: 'books', label: 'Regnskap', daily: stepBooks },
    // 10. Ansatte, markedsføring, hendelser og privatlivet
    { id: 'staff', label: 'Ansatte', area: 'ansatte', gate: true, alive: true, daily: function (c) { Staff.tick(c.state, c.rand); } },
    { id: 'marketing', label: 'Markedsføring', alive: true, daily: function (c) { Marketing.tick(c.state, c.t); }, ensure: function (s) { Club.ensure(s); } },   // kundeklubben
    { id: 'manager-record', label: 'Daglig leder lærer av salget', alive: true, daily: function (c) { Manager.record(c.state, c.t); } },   // fase 80
    { id: 'satisfaction', label: 'Kundetilfredshet', alive: true, daily: function (c) { Satisfaction.tick(c.state, c.t); }, ensure: function (s) { Satisfaction.ensure(s); } },   // fase 36
    { id: 'events', label: 'Hendelser', alive: true, daily: function (c) { Events.tick(c.state, c.rand); } },
    { id: 'insurance', label: 'Brann og innbrudd', alive: true, daily: function (c) { Insurance.tick(c.state); }, ensure: function (s) { Insurance.ensure(s); } },   // fase 30
    { id: 'competitors', label: 'Konkurrenter', alive: true, daily: function (c) { Competitors.tick(c.state, c.rand); }, ensure: function (s) { Competitors.ensureLeaders(s); } },
    { id: 'personal', label: 'Privatlivet', area: 'privat', alive: true, daily: function (c) { Personal.tick(c.state, c.rand); },
      valueFactor: function (s) { return Personal.valuationFactor(s); },   // lederomdømmet
      netWorth: function (s) { return Investments.value(s); }, prestige: function (s) { return Collect.prestige(s); } },   // investeringene og samlingen kjøres herfra
    { id: 'football', focus: 'football', label: 'Fotballklubben', area: 'privat', alive: true, daily: function (c) { Football.tick(c.state); },
      ensure: function (s) { Football.ensure(s); }, netWorth: function (s) { return Football.netWorth(s); }, prestige: function (s) { return Football.prestige(s); } },
    { id: 'society', focus: 'society', label: 'Samfunnsroller', area: 'privat', alive: true, daily: function (c) { Society.tick(c.state); },
      ensure: function (s) { Society.ensure(s); }, prestige: function (s) { return Society.prestige(s); } },
    { id: 'charity', label: 'Veldedighet', area: 'privat', alive: true, daily: function (c) { Charity.tick(c.state); },
      ensure: function (s) { Charity.ensure(s); }, score: function (s, c) { return Charity.scorePart(s, c); } },
    // 11. Månedsslutt (fase 71: etter alt som kan koste eller gi penger i dag), årsslutt og ny måned. Så det som leser
    // den avsluttede måneden.
    { id: 'close-month', label: 'Månedsslutt og årsslutt', gate: true, alive: true, ensure: function (s) { Records.ensure(s); },   // fase 36: rekordtavla
      monthEnd: function (c) { closeMonth(c.state); }, yearEnd: function (c) { recordYear(c.state); } },
    { id: 'new-month', label: 'Ny måned', alive: true, monthEnd: function (c) { newMonth(c.state); } },
    { id: 'investor', label: 'Investortilbud', daily: stepInvestor },
    // 12. Børsen (kvartalet), rangeringen og avisen. Så prestasjonene.
    { id: 'stock', label: 'Børsen', area: 'konsern', gate: true, alive: true, daily: function (c) { Stock.tick(c.state, c.rand); },
      ensure: function (s) { if (s.stock && s.stock.listed) Stock.ensure(s); } },
    { id: 'rivals', label: 'Rangeringen', area: 'konsern', alive: true, daily: function (c) { Rivals.tick(c.state); },
      ensure: function (s) { Rivals.ensure(s); }, value: function (s) { return Rivals.ownedValue(s); },   // fase 98: konsern du har kjøpt
      netWorth: function (s) { return Rivals.stakesValue(s); } },   // fase 72: aksjer i rivalene
    { id: 'news', label: 'Avisen', area: 'konsern', alive: true, daily: function (c) { News.tick(c.state); }, ensure: function (s) { News.ensure(s); } },
    { id: 'achievements', label: 'Prestasjoner', alive: true, daily: function (c) { Achievements.check(c.state); } },
    { id: 'wallet', label: 'Privatøkonomien', area: 'privat', alive: true, monthEnd: function (c) { Wallet.monthEnd(c.state); }, ensure: function (s) { Wallet.ensure(s); } },   // fase 127: etter børs og rivaler (utbytte)
    { id: 'day-end', label: 'Dagens tall og ny dag', daily: stepDayEnd }
  ];

  // Fase 145: systemene melder inn det de bidrar med. ensure (gamle lagringer, fra ensureFields), value (kroner i
  // operatingValue), valueFactor (ganger verdien), netWorth (Personal.netWorth), prestige (Personal.prestige) og
  // score (en rad i Score.calc: { id, label, detail, points } eller null). Summeres i rekkefølgen i lista.
  function systemSum(kind, state, x) {
    for (var i = 0; i < SYSTEMS.length; i++) { var f = SYSTEMS[i][kind]; if (f) x += f(state); }
    return x;
  }
  function systemProduct(kind, state, x) {
    for (var i = 0; i < SYSTEMS.length; i++) { var f = SYSTEMS[i][kind]; if (f) x *= f(state); }
    return x;
  }
  function systemEnsure(state) { SYSTEMS.forEach(function (s) { if (s.ensure) s.ensure(state); }); }
  function systemScore(state, c) {
    var out = [];
    SYSTEMS.forEach(function (s) { var p = s.score && s.score(state, c); if (p) out.push(p); });
    return out;
  }
  // Hva hvert system bidrar med (til forklaringer og tester).
  function systemParts(kind, state) {
    return SYSTEMS.filter(function (s) { return s[kind]; }).map(function (s) { return { id: s.id, label: s.label, value: s[kind](state) }; });
  }

  // Fase 113: steg kan skrus av (tester og målinger; lagres ikke), og tiden per steg kan måles (tests/perf.js).
  var systemOff = {}, timings = null, clock = null;
  function system(id) { return SYSTEMS.find(function (s) { return s.id === id; }) || null; }
  function setSystem(id, on) {
    if (!system(id)) return false;
    if (on) delete systemOff[id]; else systemOff[id] = true;
    return true;
  }
  function systemIsOn(id) { return !systemOff[id]; }
  // startTiming(nå): nå() gir millisekunder. stopTiming() gir { id: ms } siden start.
  function startTiming(now) { clock = now; timings = {}; }
  function stopTiming() { var out = timings || {}; timings = null; clock = null; return out; }
  function runSystem(sys, c) {
    if (sys.daily) sys.daily(c);
    if (c.monthEnd && sys.monthEnd) sys.monthEnd(c);
    if (c.yearEnd && sys.yearEnd) sys.yearEnd(c);
  }

  function tick(state, rand) {
    if (state.gameOver) return state;
    rand = rand || Math.random;
    var c = {
      state: state, rand: rand, b: industry(state), biz: state.business,
      startMoney: state.money, orderedBefore: state.supply.orderedTotal, alive: true,
      monthEnd: state.day % Config.monthLength === 0, yearEnd: state.day % (Config.monthLength * 12) === 0,
      t: {
        day: state.day, produced: 0, capacity: capacity(state), demand: 0, sold: 0, lostCustomers: 0,
        wasted: 0, revenue: 0, creditSales: 0, ordered: 0, cashIn: 0, billsPaid: 0, fees: 0, cashChange: 0
      }
    };
    for (var i = 0; i < SYSTEMS.length; i++) {
      var sys = SYSTEMS[i];
      if (sys.gate) c.alive = !state.gameOver;
      if (sys.alive && !c.alive) continue;
      if (systemOff[sys.id]) continue;
      var t0 = timings ? clock() : 0;
      if (sys.area) inArea(sys.area, function () { runSystem(sys, c); });
      else runSystem(sys, c);
      if (timings) timings[sys.id] = (timings[sys.id] || 0) + clock() - t0;
    }
    return state;
  }

  // Fase 71: månedsslutt – rente på kassa, skatt, månedens tall i historikken og en ny måned.
  // Kjøres helt til slutt i tick (etter lønn, sponsorer og markedsføring), så alt fra siste dag havner i riktig måned.
  function closeMonth(state) {
    // Rente på penger i kassa
    if (state.money > 0) {
      addIncome(state, Math.round(state.money * Config.cashInterestRate / 12), 'renter');
    }
    // Skatt på overskuddet i hjemmebedriften (datterselskapene skattes i sine land).
    // Underskudd kan trekkes fra senere.
    var homeProfit = state.month.revenue - state.month.cost - (state.month.subNet || 0) + (state.month.subTax || 0);
    if (homeProfit < 0) {
      state.taxLossCarry += -homeProfit;
    } else if (homeProfit > 0) {
      var deduct = Math.min(state.taxLossCarry, homeProfit);
      state.taxLossCarry -= deduct;
      var homeTax = Math.round((homeProfit - deduct) * Config.tax.homeRate);
      if (homeTax > 0) {
        addBill(state, 'tax', 'Skatt i Norge', homeTax, state.day + 30);
        addCost(state, homeTax, 'skatt');
      }
    }
    var profit = state.month.revenue - state.month.cost;
    var cashChange = state.money - state.month.startCash;
    var cal = calendar(state.day);
    addLog(state, profit >= 0 ? 'good' : 'bad',
      capitalize(Config.monthNames[cal.month]) + ' år ' + cal.year + ': ' + (profit >= 0 ? 'overskudd ' : 'underskudd ') + formatMoney(Math.abs(profit)) +
      ', kassa ' + (cashChange >= 0 ? 'økte ' : 'sank ') + formatMoney(Math.abs(cashChange)) + '.');
    state.prevMonthProfit = state.lastMonthProfit;
    state.lastMonthProfit = profit;
    var invest = state.month.invest || 0;   // fase 70
    state.lastMonthOperating = profit + invest;
    var costs = {};
    Object.keys(state.month.costs || {}).forEach(function (k) { costs[k] = Math.round(state.month.costs[k]); });
    var incomes = {};   // fase 111
    Object.keys(state.month.incomes || {}).forEach(function (k) { incomes[k] = Math.round(state.month.incomes[k]); });
    state.monthHistory.push({
      month: state.day / Config.monthLength, endDay: state.day,
      revenue: Math.round(state.month.revenue), cost: Math.round(state.month.cost), profit: Math.round(profit),
      cash: Math.round(state.money), cashChange: Math.round(cashChange), debt: Math.round(debt(state)),   // debt: fase 20
      // Fase 20: til statistikkgrafen måned for måned i det første året
      valuation: Math.round(valuation(state)), employees: Group.employeeCount(state), netWorth: Math.round(Personal.netWorth(state)),
      // Fase 19: kostnadene per kategori, datterselskapene for seg (kostnad inkl. skatt) og nye rekorder
      costs: costs, incomes: incomes, subRevenue: Math.round(state.month.subRevenue || 0),
      subCost: Math.round((state.month.subCost || 0) + (state.month.subTax || 0)),
      records: monthRecords(state, profit, state.month.revenue),
      invest: Math.round(invest), operating: Math.round(profit + invest)   // fase 70
    });
    Records.monthly(state, profit, state.month.revenue);   // fase 36: rekordtavla
    if (state.monthHistory.length > 36) state.monthHistory.shift();
    Credit.monthly(state);   // fase 30
    inArea('privat', function () { Charity.monthly(state); });
  }
  // Fase 113: en ny måned, etter årsslutten (recordYear) – som før, da begge lå til slutt i closeMonth.
  function newMonth(state) {
    state.month = { revenue: 0, cost: 0, startCash: state.money, subNet: 0, subTax: 0, subRevenue: 0, subCost: 0, costs: {}, incomes: {} };
  }

  // Rekorder (fase 19): første overskudd, beste resultat og høyeste omsetning noensinne.
  // Den første måneden setter bare nivået – en rekord krever noe å slå.
  function monthRecords(state, profit, revenue) {
    var r = state.records, out = [];
    if (profit > 0 && !r.hadProfit) out.push('firstProfit');
    else if (profit > r.bestProfit && r.bestProfit > 0) out.push('bestProfit');
    if (revenue > r.bestRevenue && r.bestRevenue > 0) out.push('bestRevenue');
    if (profit > 0) r.hadProfit = true;
    r.bestProfit = Math.max(r.bestProfit, Math.round(profit));
    r.bestRevenue = Math.max(r.bestRevenue, Math.round(revenue));
    return out;
  }

  // ---------- Spillerens handlinger ----------

  function setPrice(state, price) {
    state.business.price = clamp(Math.round(price), 1, 5000);
  }

  function setProduction(state, amount) {
    state.business.production = clamp(Math.round(amount), 0, 999);
  }

  // Fase 117: forventede kunder de neste n dagene (i dag først). Samme regnestykke som expectedDemand med dagen
  // flyttet (helg, sesong, høytider); dagen legges tilbake etterpå.
  function demandAhead(state, n) {
    var day = state.day, out = [];
    try {
      for (var i = 0; i < n; i++) { state.day = day + i; out.push(expectedDemand(state)); }
    } finally { state.day = day; }
    return out;
  }
  // Fase 117: kan varen lages på forhånd? Bare når lageret holder seg (spoilRate 0).
  function canStockAhead(state) { return !industry(state).spoilRate; }
  // «Lag det kundene trenger»: dagens kunder (+5 %) minus lageret. Fase 117: holder lageret seg, lages også nok til
  // at de neste dagene går opp med kapasiteten de har. Ledig kapasitet på rolige dager fyller da lageret før travle
  // dager. Får alle dagene plass innenfor kapasiteten, blir tallet det samme som før.
  function autoProductionTarget(state) {
    var m = Config.production.margin, stock = state.business.stock;
    if (!canStockAhead(state)) return clamp(Math.ceil(expectedDemand(state) * m) - stock, 0, 999);
    var d = demandAhead(state, Config.production.lookAhead), cap = capacity(state);
    return clamp(Math.ceil(aheadNeed(d, cap)) - stock, 0, 999);
  }
  // Det som må være laget i dag (lageret ikke trukket fra) for at dagene d går opp når hver dag etter i dag kan lage cap.
  // I dag med margin, dagene framover med aheadMargin.
  function aheadNeed(d, cap) {
    var p = Config.production, sum = 0, need = 0;
    for (var k = 0; k < d.length; k++) {
      sum += d[k] * (k ? p.aheadMargin : p.margin);
      need = Math.max(need, sum - k * cap);
    }
    return need;
  }
  // Fase 117: enheter per dag produksjonen må klare de neste dagene, til ansatte-regnestykket (samme marginer som
  // automatisk produksjon). Lager som holder seg: det høyeste snittet fra i dag til en dag framover, minus lageret.
  // Ellers den travleste dagen, siden de ansatte jobber like mye hver dag.
  function productionNeed(state) {
    var d = demandAhead(state, Config.production.lookAhead);
    if (!canStockAhead(state)) return Math.max.apply(null, d);
    var p = Config.production, stock = state.business.stock, sum = 0, need = 0;
    for (var k = 0; k < d.length; k++) {
      sum += d[k] * (k ? p.aheadMargin : p.margin);
      need = Math.max(need, (sum - stock) / (k + 1));
    }
    return Math.max(0, need);
  }
  // Fase 117: ordene når kundene ikke får det de kom for (hyller, lisenser, verkstedtimer).
  var SHORTAGE = { label: 'Fulle hyller', went: 'går tomhendte hjem', why: 'hyllene var tomme' };
  function shortage(state) { return industry(state).shortage || SHORTAGE; }

  function setAutoProduction(state, on) {
    state.business.autoProduction = !!on;
    if (on) state.business.production = autoProductionTarget(state);
  }

  // Setter timer for én oppgave. Kan ikke bruke mer enn timene i døgnet.
  function setHours(state, key, value) {
    state.hours[key] = clamp(Math.round(value), 0, hoursRoom(state, key));
  }
  // Fase 41: det meste en oppgave kan få, med timene du har gitt til de andre.
  function hoursRoom(state, key) {
    var others = hoursUsed(state) - state.hours[key];
    var available = Config.hoursPerDay - Group.manualHours(state) * Group.manualCount(state) - Society.hours(state);
    return Math.max(0, available - others);
  }

  // Fase 41: snittet av de siste 7 dagene (kontantsalg, kredittsalg og innkjøp av varer).
  var SALES_DAYS = 7;
  function avgSales(state) {
    var list = state.salesDays || [];
    if (list.length < SALES_DAYS) return null;   // fase 42: de første dagene (med det store første innkjøpet) gir et skjevt snitt
    var sum = { cash: 0, credit: 0, ordered: 0 };
    list.forEach(function (d) { sum.cash += d.cash; sum.credit += d.credit; sum.ordered += d.ordered; });
    return { cash: sum.cash / list.length, credit: sum.credit / list.length, ordered: sum.ordered / list.length, days: list.length };
  }
  // Forventet salg dag for dag de neste dagene: kontantsalget minus innkjøpene hver dag, og kredittsalget
  // når fakturaen betales (etter faktureringen og kredittiden). Brukes av kassaprognosen i Drift.
  function salesForecast(state, days) {
    var avg = avgSales(state), out = [];
    var lag = Config.invoiceEveryDays + (industry(state).creditDays || 0);
    for (var d = 1; d <= days; d++) {
      out.push(avg ? avg.cash - avg.ordered + (d > lag ? avg.credit : 0) : 0);
    }
    return out;
  }

  function payBill(state, id) {
    var bill = state.bills.find(function (b) { return b.id === id; });
    if (!bill || state.money < bill.amount) return false;
    state.money -= bill.amount;
    state.bills = state.bills.filter(function (b) { return b.id !== id; });
    addLog(state, 'info', 'Du betalte ' + bill.text.toLowerCase() + ' manuelt: ' + formatMoney(bill.amount) + '.');
    return true;
  }

  // Fase 34: betal alle forfalte regninger du har råd til, eldste først. Gir antallet som ble betalt.
  function payOverdue(state) {
    var due = state.bills.filter(function (b) { return b.overdue; }).sort(function (a, b) { return a.dueDay - b.dueDay; });
    var n = 0;
    due.forEach(function (b) { if (payBill(state, b.id)) n++; });
    return n;
  }

  function loanType(id) {
    return Config.loanTypes.find(function (t) { return t.id === (id || 'bank'); }) || Config.loanTypes[0];
  }

  // Hvorfor en låntype ikke er tilgjengelig nå (null = tilgjengelig).
  function loanTypeBlocked(state, typeId) {
    var t = loanType(typeId);
    if (t.untilDay && state.day > t.untilDay) return 'Bare det første året';
    if (t.minValuation && creditValue(state) < t.minValuation) return 'Selskapet må være verdt minst ' + formatMoney(t.minValuation);
    return null;
  }

  function canTakeLoan(state, amount, typeId) {
    var t = loanType(typeId);
    if (loanTypeBlocked(state, t.id)) return false;
    if (t.maxTotal) {
      var taken = state.loans.filter(function (l) { return l.type === t.id; })
        .reduce(function (sum, l) { return sum + l.principal; }, 0);
      if (taken + amount > t.maxTotal) return false;
    }
    return bankDebt(state) + amount <= maxDebt(state);   // fase 72: obligasjonene har egen grense
  }

  // ---------- Fase 72: refinansiering og obligasjoner ----------
  function annuity(amount, rate, n) {
    var r = rate / 12;
    n = Math.max(1, n);
    return Math.round(r > 0 ? amount * r / (1 - Math.pow(1 + r, -n)) : amount / n);
  }
  function bankDebt(state) { return state.loans.reduce(function (s, l) { return s + (l.bullet ? 0 : l.remaining); }, 0); }
  function bondDebt(state) { return state.loans.reduce(function (s, l) { return s + (l.bullet ? l.remaining : 0); }, 0); }
  // Retting (obligasjonen): obligasjonen som forfaller først, og om kassa rekker da med dagens takt (kassa de siste 90 dagene).
  // { loan, days, owe, perMonth, projected, short }, eller null uten obligasjoner.
  function bondDue(state) {
    var loan = state.loans.filter(function (l) { return l.bullet && l.remaining > 0; })
      .sort(function (a, b) { return (a.nextDueDay + a.paymentsLeft * 30) - (b.nextDueDay + b.paymentsLeft * 30); })[0];
    if (!loan) return null;
    var days = loan.nextDueDay + (Math.max(1, loan.paymentsLeft) - 1) * Config.monthLength - state.day;
    var owe = loan.remaining + Math.round(loan.remaining * (loan.rate !== undefined ? loan.rate : Config.loan.annualRate) / 12);
    var h = state.history || [], back = Math.min(90, h.length - 1);
    var perMonth = back >= 30 ? (h[h.length - 1] - h[h.length - 1 - back]) / back * Config.monthLength : 0;
    var projected = state.money + perMonth * Math.max(0, days) / Config.monthLength;
    return { loan: loan, days: days, owe: owe, perMonth: perMonth, projected: projected, short: Math.max(0, Math.round(owe - projected)) };
  }
  // Hva du sparer på å bytte lånet mot renta du får nå (etter gebyret), og hvorfor det ikke går.
  function refinancePlan(state, id) {
    var loan = state.loans.find(function (l) { return l.id === id; });
    if (!loan) return null;
    var k = Config.loan.refinance, oldRate = loan.rate !== undefined ? loan.rate : Config.loan.annualRate;
    var newRate = loan.bullet ? oldRate : loanRate(state, loan.type);
    var fee = Math.max(k.minFee, Math.round(loan.remaining * k.fee / 1000) * 1000);
    var newPay = annuity(loan.remaining, newRate, loan.paymentsLeft);
    var saving = Math.round((loan.payment - newPay) * loan.paymentsLeft - fee);
    var problem = loan.bullet ? 'Obligasjoner kan ikke refinansieres'
      : newRate > oldRate - k.minGain ? 'Renta du får nå (' + pct(newRate) + ') er ikke lavere enn lånets (' + pct(oldRate) + ')'
      : saving <= 0 ? 'Gebyret (' + formatMoney(fee) + ') er større enn det du sparer'
      : state.money < fee ? 'Mangler ' + formatMoney(fee - state.money) + ' til gebyret' : null;
    return { oldRate: oldRate, newRate: newRate, fee: fee, oldPayment: loan.payment, newPayment: newPay, saving: saving, problem: problem,
      grade: Credit.grade(state).id };
  }
  function pct(r) { return String(Math.round(r * 1000) / 10).replace('.', ',') + ' %'; }
  function refinance(state, id) {
    var p = refinancePlan(state, id), loan = state.loans.find(function (l) { return l.id === id; });
    if (!p || p.problem) return false;
    state.money -= p.fee;
    addCost(state, p.fee, 'renter');
    loan.rate = p.newRate;
    loan.grade = p.grade;
    loan.payment = p.newPayment;
    loan.refinanced = state.day;
    addLog(state, 'good', (loan.label || 'Banklån') + ' er refinansiert: renta gikk fra ' + pct(p.oldRate) + ' til ' + pct(p.newRate) + ' (gebyr ' +
      formatMoney(p.fee) + '). Avdraget er nå ' + formatMoney(p.newPayment) + ' i måneden, og du sparer ca. ' + formatMoney(p.saving) + '.');
    return true;
  }
  function bondLimit(state) {
    var k = Config.bonds;
    return Math.max(0, Math.round(creditValue(state) * k.maxShare / 1e6) * 1e6);
  }
  function bondRate(state) { return Math.round(Config.bonds.rate * Credit.rateFactor(state) * 10000) / 10000; }
  // Valgene: andeler av verdien banken ser, rundet til hele millioner, innenfor det som er ledig.
  function bondPlan(state, amount) {
    var k = Config.bonds, value = creditValue(state), room = bondLimit(state) - bondDebt(state);
    var rate = bondRate(state), fee = Math.round(amount * k.fee / 1000) * 1000;
    var problem = value < k.minValue ? 'Selskapet må være verdt minst ' + formatMoney(k.minValue)
      : amount > room ? 'Høyst ' + formatMoney(Math.max(0, room)) + ' til (grensen er ' + Math.round(k.maxShare * 100) + ' % av verdien)'
      : amount <= 0 ? 'Velg et beløp' : null;
    return { amount: amount, rate: rate, fee: fee, net: amount - fee, interest: Math.round(amount * rate / 12), months: k.months, room: room, problem: problem,
      grade: Credit.grade(state).id };
  }
  function bondOptions(state) {
    var value = creditValue(state), seen = {};
    return Config.bonds.sizes.map(function (s) { return Math.max(1e6, Math.round(value * s / 1e6) * 1e6); })
      .filter(function (a) { if (seen[a]) return false; seen[a] = true; return true; })
      .map(function (a) { return bondPlan(state, a); });
  }
  function issueBond(state, amount) {
    var p = bondPlan(state, amount);
    if (p.problem) return false;
    state.loans.push({ id: state.nextId++, type: 'bond', label: 'Obligasjonslån', rate: p.rate, grade: p.grade, bullet: true,
      principal: amount, remaining: amount, payment: p.interest, paymentsLeft: p.months, nextDueDay: state.day + Config.monthLength });
    state.money += p.net;
    addCost(state, p.fee, 'renter');
    state.stats.loansTaken += 1;
    addLog(state, 'info', '📜 Du solgte obligasjoner for ' + formatMoney(amount) + ' (' + pct(p.rate) + ' rente, kredittvurdering ' + p.grade + '). Du betaler ' +
      formatMoney(p.interest) + ' i renter i måneden og hele beløpet tilbake om ' + Math.round(p.months / 12) + ' år.');
    if (typeof News !== 'undefined') News.add(state, state.business.name + ' henter ' + formatMoney(amount) + ' i obligasjonsmarkedet', { icon: '📜', tag: 'Finans', tone: 'info' });
    return true;
  }

  // Fase 30: renta du får på et nytt lån nå (egen bank og kredittvurdering).
  function loanRate(state, typeId) {
    var t = loanType(typeId);
    return Math.round(t.annualRate * Group.loanRateFactor(state) * Credit.rateFactor(state) * 10000) / 10000;
  }

  function loanPayment(amount, typeId, rate) {
    var t = loanType(typeId);
    var r = (rate !== undefined ? rate : t.annualRate) / 12, n = t.months;
    return Math.round(amount * r / (1 - Math.pow(1 + r, -n)));
  }

  function takeLoan(state, amount, typeId) {
    var t = loanType(typeId);
    if (!canTakeLoan(state, amount, t.id)) return false;
    var rate = loanRate(state, t.id);   // fase 24: egen bank, fase 30: kredittvurdering
    state.loans.push({
      id: state.nextId++, type: t.id, label: t.label, rate: rate, grade: Credit.grade(state).id,
      principal: amount, remaining: amount, payment: loanPayment(amount, t.id, rate),
      paymentsLeft: t.months, nextDueDay: state.day + Config.monthLength
    });
    state.money += amount;
    state.stats.loansTaken += 1;
    addLog(state, 'info', t.label + ': banken lånte deg ' + formatMoney(amount) + '. Du betaler ' +
      formatMoney(loanPayment(amount, t.id, rate)) + ' i måneden i ' + t.months + ' måneder (' + String(Math.round(rate * 1000) / 10).replace('.', ',') +
      ' % rente, kredittvurdering ' + Credit.grade(state).id + ').');
    return true;
  }

  // Fase 46: betal ned et lån før tiden (helt eller delvis). Avdraget i måneden regnes ut på nytt for det som er igjen,
  // med samme rente og like mange måneder igjen. Gir beløpet som ble betalt.
  function repayStep(loan) { return Math.min(loan.remaining, Math.max(1000, Math.ceil(loan.principal / 4 / 1000) * 1000)); }
  function repayLoan(state, id, amount) {
    var loan = state.loans.find(function (l) { return l.id === id; });
    if (!loan) return 0;
    var pay = Math.round(Math.min(amount === undefined ? loan.remaining : amount, loan.remaining));
    if (pay <= 0 || state.money < pay) return 0;
    state.money -= pay;
    loan.remaining -= pay;
    var label = loan.label || 'Banklån';
    if (loan.remaining <= 0) {
      state.loans = state.loans.filter(function (l) { return l !== loan; });
      addLog(state, 'good', label + ' er innfridd før tiden (' + formatMoney(pay) + ').');
    } else {
      var r = (loan.rate !== undefined ? loan.rate : Config.loan.annualRate) / 12, n = Math.max(1, loan.paymentsLeft);
      loan.payment = loan.bullet ? Math.round(loan.remaining * r) : Math.round(r > 0 ? loan.remaining * r / (1 - Math.pow(1 + r, -n)) : loan.remaining / n);   // fase 72: obligasjon = bare renter
      addLog(state, 'good', 'Du betalte ned ' + formatMoney(pay) + ' på ' + label.toLowerCase() + '. Avdraget er nå ' + formatMoney(loan.payment) + ' i måneden.');
    }
    return pay;
  }

  function investorOffer(state) {
    var c = Config.investor;
    if (state.stock.listed || state.day < state.investorNextDay || state.ownership <= c.minOwnership) return null;
    var value = valuation(state);
    var amount = Math.round(value * c.shareTaken / (1 - c.shareTaken) / 1000) * 1000;
    return { amount: amount, share: c.shareTaken, valuation: value };
  }

  function acceptInvestor(state) {
    var offer = investorOffer(state);
    if (!offer) return false;
    state.money += offer.amount;
    state.ownership = state.ownership * (1 - offer.share);
    state.investorNextDay = state.day + Config.investor.daysBetweenOffers;
    addLog(state, 'info', 'Investoren gikk inn med ' + formatMoney(offer.amount) + ' for ' + Math.round(offer.share * 100) +
      ' % av selskapet. Du eier nå ' + formatPercent(state.ownership) + '.');
    return true;
  }

  function declineInvestor(state) {
    state.investorNextDay = state.day + Config.investor.daysBetweenOffers;
    addLog(state, 'info', 'Du takket nei til investoren.');
  }

  // Kjente inn- og utbetalinger de neste dagene (ikke daglig salg).
  function upcoming(state, days) {
    var b = industry(state);
    var end = state.day + days;
    var items = [];
    state.bills.forEach(function (bill) {
      items.push({ day: bill.dueDay, text: bill.text, amount: -bill.amount, overdue: bill.overdue, billId: bill.id });
    });
    state.receivables.forEach(function (r) {
      if (r.dueDay <= end) items.push({ day: r.dueDay, text: r.text, amount: r.amount });
    });
    var nextInvoice = Math.ceil(state.day / Config.invoiceEveryDays) * Config.invoiceEveryDays;
    if (state.salesOpen > 0 && nextInvoice + b.creditDays <= end) {
      items.push({ day: nextInvoice + b.creditDays, text: 'Kunder (ikke fakturert ennå)', amount: state.salesOpen });
    }
    var monthly = Staff.monthlySalaries(state);
    var storage = Supply.monthlyStorageCost(state);
    for (var d = Math.ceil(state.day / Config.monthLength) * Config.monthLength; d <= end; d += Config.monthLength) {
      items.push({ day: d, text: 'Husleie', amount: -monthlyRent(state) });
      var overheadUp = groupOverhead(state);
      if (overheadUp > 0) items.push({ day: d, text: 'Konsernadministrasjon', amount: -overheadUp });
      if (storage > 0) items.push({ day: d, text: 'Lagerleie', amount: -storage });
      if (monthly > 0) items.push({ day: d, text: 'Lønn (anslag)', amount: -monthly });
      if (Manager.has(state)) items.push({ day: d, text: 'Lønn til daglig leder', amount: -Manager.salary(state) });
      if (Space.founded(state)) items.push({ day: d, text: 'Drift av ' + Space.name(state), amount: -Space.monthlyCost(state) });
    }
    state.loans.forEach(function (loan) {
      for (var d2 = loan.nextDueDay, n = 0; d2 <= end && n < loan.paymentsLeft; d2 += Config.monthLength, n++) {
        items.push({ day: d2, text: loan.label || 'Banklån', amount: -loan.payment });
      }
    });
    items.sort(function (a, c) { return a.day - c.day; });
    return items;
  }

  // ---------- Formatering ----------

  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }

  // Fase 31: én gjenbrukt formatering. toLocaleString lager en ny hver gang og er ~17 ganger tregere.
  var NF = typeof Intl !== 'undefined' ? new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 3 }) : null;
  function num(n) { return NF ? NF.format(n) : String(n); }

  function formatMoney(n) {
    return num(Math.round(n)) + ' kr';
  }

  function formatPercent(n) {
    return num((Math.round(n * 10) / 10)) + ' %';
  }

  return {
    newGame: newGame,
    ensureFields: ensureFields,
    valuation: valuation, creditValue: creditValue, operatingValue: operatingValue, avgProfit: avgProfit, netCash: netCash, netDebt: netDebt,
    freeHours: freeHours,
    maxDebt: maxDebt,
    endGame: endGame,
    tick: tick,
    log: addLog,
    addFactor: addFactor, applyFactors: applyFactors, factorList: factorList, factorIds: factorIds,   // fase 144
    systemSum: systemSum, systemProduct: systemProduct, systemParts: systemParts, systemScore: systemScore,   // fase 145
    inArea: inArea,
    SYSTEMS: SYSTEMS, hoursBudget: hoursBudget, system: system, setSystem: setSystem, systemIsOn: systemIsOn, startTiming: startTiming, stopTiming: stopTiming, addIncome: addIncome, addCost: addCost, addInvest: addInvest, monthOperating: monthOperating,
    bankDebt: bankDebt, bondDebt: bondDebt, bondDue: bondDue,refinancePlan: refinancePlan, refinance: refinance, bondLimit: bondLimit, bondRate: bondRate,
    bondPlan: bondPlan, bondOptions: bondOptions, issueBond: issueBond,
    addBill: addBill,
    addDecision: addDecision,
    resolveDecision: resolveDecision,
    totalHours: totalHours,
    unitCost: unitCost,
    adminNeeded: adminNeeded,
    industry: industry,
    setPrice: setPrice,
    setProduction: setProduction,
    setAutoProduction: setAutoProduction,
    homeSales: homeSales, autoProductionTarget: autoProductionTarget, demandAhead: demandAhead, canStockAhead: canStockAhead, productionNeed: productionNeed, shortage: shortage,
    setHours: setHours, hoursRoom: hoursRoom,
    avgSales: avgSales, salesForecast: salesForecast,
    payBill: payBill, payOverdue: payOverdue,
    takeLoan: takeLoan,
    canTakeLoan: canTakeLoan,
    loanPayment: loanPayment, loanRate: loanRate, num: num,
    loanType: loanType,
    loanTypeBlocked: loanTypeBlocked,
    monthlyRent: monthlyRent,
    premises: premises,
    nextPremises: nextPremises,
    openOutlet: openOutlet, outletStats: outletStats, closeOutlet: closeOutlet, moveOutlet: moveOutlet, moveCost: moveCost, location: location, outletList: outletList, outletCost: outletCost, locationWeight: locationWeight,
    upgradePremises: upgradePremises,
    groupOverhead: groupOverhead,
    outletDemandFactor: outletDemandFactor,
    seasonFactor: seasonFactor,
    productionRoom: productionRoom, salesRoom: salesRoom,
    effectiveProductionHours: effectiveProductionHours, effectiveSalesHours: effectiveSalesHours,
    yearSnapshot: yearSnapshot,
    calendarDay: calendarDay,
    investorOffer: investorOffer, repayLoan: repayLoan, repayStep: repayStep,
    acceptInvestor: acceptInvestor,
    declineInvestor: declineInvestor,
    upcoming: upcoming,
    expectedDemand: expectedDemand, walkInDemand: walkInDemand,
    salesMultiplier: salesMultiplier,
    capacity: capacity,
    hoursUsed: hoursUsed,
    adminOk: adminOk,
    debt: debt,
    supplierDebt: supplierDebt,
    weekday: weekday,
    calendar: calendar,
    dateText: dateText,
    capitalize: capitalize,
    isWeekend: isWeekend,
    formatMoney: formatMoney,
    formatPercent: formatPercent
  };
})();
