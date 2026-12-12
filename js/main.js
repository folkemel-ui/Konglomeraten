// Spill-løkken: holder styr på tid, hastighet og autolagring.
(function () {
  var state = Save.load();   // null = ingen lagring, vis startskjerm
  if (state) Engine.ensureFields(state);
  var speed = 0;             // 0 = pause
  var lastSpeed = 1;         // brukes når man trykker mellomrom
  var accumulator = 0;
  var lastTime = performance.now();
  var AUTOSAVE_EVERY = 5;    // dager
  var resumeAfterDecision = false;
  var speedAfterReport = 0;
  var catchStart = null;     // «Mens du spolte»: tilstanden da farten ble satt til 5x eller mer
  var pendingSlot = null;    // fase 54: tom plass et nytt spill skal startes på (blir aktiv først ved «Start bedriften»)
  var saveWarned = false;    // fase 54: varselet om at lagringen feilet, vises én gang til den virker igjen

  function render() {
    if (!state || state.gameOver) UI.hideCatchUp();   // oppsummeringen hører til spillet som kjører
    UI.render(state, speed);
  }

  function persist() {
    if (!state) return;
    idleSave = 0;
    var ok = Save.save(state);
    UI.setSaveStatus(ok ? 'Lagret dag ' + state.day : 'Kunne ikke lagre i denne nettleseren');
    if (!ok && !saveWarned) UI.saveFailed();
    saveWarned = !ok;
  }

  // Fase 31: autolagringen mens tiden går, venter til nettleseren har ledig tid (høyst 2 s),
  // så den aldri gir hakk midt i et bilde. Handlinger, pause og valg lagrer fortsatt med en gang.
  var idleSave = 0;
  function persistSoon() {
    if (!window.requestIdleCallback) { persist(); return; }
    if (idleSave) return;
    idleSave = requestIdleCallback(function () { if (idleSave) persist(); }, { timeout: 2000 });
  }

  function setSpeed(s) {
    var forced = !state || state.gameOver || state.decisions.length > 0;
    if (forced) s = 0;
    if (s > 0) lastSpeed = s;
    // Oppsummering når farten settes ned etter rask spoling – ikke når et valg eller slutten stopper spillet.
    if (state && s >= 5 && !catchStart) catchStart = Advisor.catchUpStart(state);
    var shown = false;
    if (state && s < 5 && catchStart && !forced) {
      var summary = Advisor.catchUp(state, catchStart);
      catchStart = null;
      if (summary) { UI.showCatchUp(summary); shown = true; }
    }
    if (s > 0 && !shown) UI.hideCatchUp();
    if (speed > 0 && s === 0) persist();
    speed = s;
    accumulator = 0;
    render();
  }

  // Kjører en handling på state, tegner på nytt og lagrer.
  // area: hvor loggen fra handlingen hører hjemme i månedsrapporten (fase 19), ellers drift.
  function act(fn, area) {
    return function () {
      if (!state) return;
      var args = arguments;
      Engine.inArea(area || 'drift', function () { fn.apply(null, args); });
      render();
      if (speed === 0) persist();
    };
  }

  // Fase 25: små handlinger kan angres samme dag. Tilstanden tas vare på før handlingen,
  // og «Angre» i varselet legger den tilbake hvis dagen ikke er over.
  var undoGroups = 0;
  function undoable(fn, area, label, many) {
    var run = act(fn, area), group = 'u' + (++undoGroups);   // fase 44: like handlinger på rad slås sammen i ett varsel
    return function () {
      if (!state || state.gameOver) return run.apply(null, arguments);
      var before = state, snap = JSON.stringify(state), day = state.day;
      var text = typeof label === 'function' ? label.apply(null, arguments) : label;
      run.apply(null, arguments);
      if (state !== before || JSON.stringify(state) === snap) return;   // ingenting skjedde
      UI.undoToast(text, function () {
        if (!state || state !== before || state.day !== day || state.gameOver) return false;
        state = Engine.ensureFields(JSON.parse(snap));
        render();
        persist();
        return true;
      }, { group: group, many: many });
    };
  }
  function staffName(id) {
    var e = state && state.employees.find(function (x) { return x.id === id; });
    var c = state && state.candidates.find(function (x) { return x.id === id; });
    return (e || c || {}).name || '';
  }

  // Handlingene i romselskapet (handlers.space, og handlers.spaceUndo for det som kan angres – fase 67).
  function spaceAction(action, id) {
    if (!state) return;
    if (action === 'found') Space.found(state);
    if (action === 'develop') Space.develop(state, id);
    if (action === 'queue') Space.enqueue(state, id);   // fase 56
    if (action === 'unqueue') Space.unqueue(state, id);
    if (action === 'retest') Space.retest(state, id);
    if (action === 'build') Space.build(state);
    if (action === 'launch') Space.launch(state, Math.random);
    if (action === 'satellite' || action === 'tourism' || action === 'base') SpaceBiz.act(state, action, id);
    if (action === 'satauto') SpaceBiz.setAuto(state, id === 'on');   // fase 124
    if (action === 'drill') Space.setDrill(state, id === 'on');
    if (action === 'probe' || action === 'mine' || action === 'solar' || action === 'city') Frontier.act(state, action, id);   // fase 38
    Achievements.check(state);
  }

  // Fase 4/63: handlingene i konsern, oppkjøp og børs (handlers.group, og handlers.groupUndo for kjøp og direktører).
  function groupAction(action, a, b) {
    if (!state) return;
    // Fase 114: blir du leder for et nytt selskap, sier spillet fra (ikke bare i loggen).
    var mineBefore = state.subsidiaries.filter(function (s) { return s.management === 'manual'; }).map(function (s) { return s.id; });
    groupActionRun(action, a, b);
    state.subsidiaries.forEach(function (s) {
      if (s.management === 'manual' && mineBefore.indexOf(s.id) < 0 && s.foundedDay === state.day) UI.toast(Group.selfLedText(state, s), 'info', { group: 'self-led' });
    });
  }
  function groupActionRun(action, a, b) {
    switch (action) {
      case 'establish': Group.establish(state, a, b); break;
      case 'upgrade': Group.upgrade(state, a); break;
      case 'sell': Group.sell(state, a); break;
      case 'manage': Group.setManagement(state, a, b); break;
      case 'hireDirector': Group.hireDirector(state, a, b); break;
      case 'buy': Group.buy(state, a, b === 'without'); break;   // fase 63: uten direktøren som følger med
      case 'region': { var rw = String(b).split(':'); Group.appointRegion(state, a, rw[0], Number(rw[1])); break; }   // fase 68
      case 'regionClose': Group.closeRegion(state, a); break;
      case 'regionAuto': { var ra = String(b).split(':'); Group.setRegionAuto(state, a, ra[0], ra[1] === 'on'); break; }
      case 'buyComp': Group.buyCompetitor(state, a, b === 'merge'); break;
      case 'ipo': Stock.ipo(state, Number(a)); break;
      case 'dividend': Stock.payDividend(state, Stock.dividendSize(state)); break;
      case 'issue': Stock.issueShares(state); break;
      case 'buyback': Stock.buyback(state); break;   // fase 32
      case 'research': GroupRD.start(state, a); break;
      case 'bulk': Group.bulk(state, a); break;   // fase 29
      case 'spinoff': Group.spinOff(state, a); break;   // fase 36
      case 'buybackSub': Group.buyBack(state, a); break;
      case 'merge': Group.merge(state, a, b); break;
      case 'patent-file': Patents.file(state, a); break;
      case 'patent-mode': Patents.setMode(state, a, b); break;
      case 'patentBest': Patents.applyBest(state); break;   // fase 99: alle på det beste valget
      case 'groupName': Group.setGroupName(state, a); break;   // fase 45
      case 'rivalBid': Rivals.bid(state, a, Number(b)); break;   // fase 98: bud på hele rivalen
      case 'rivalWithdraw': Rivals.withdraw(state); break;
      // Fase 74: flyselskapet (b = «type:avganger:pris»)
      case 'airStart': Airline.start(state); break;
      case 'airBuy': Airline.buyPlane(state, a); break;
      case 'airSell': Airline.sellPlane(state, a); break;
      case 'airRoute': { var ar = String(b).split(':'); Airline.openRoute(state, a, ar[0], Number(ar[1]), Number(ar[2])); break; }
      case 'airPriceAll': Airline.priceAll(state); break;   // fase 103
      case 'cityFound': NewCity.found(state, a, b); break;   // fase 104
      case 'marsOrder': Mars.order(state, a); break;   // fase 107
      case 'airAuto': Airline.setAutoPrice(state, b === 'on'); break;
      case 'airSet': { var as = String(b).split(':'); Airline.setRoute(state, Number(a), { type: as[0], weekly: Number(as[1]), price: Number(as[2]) }); break; }
      case 'airClose': Airline.closeRoute(state, Number(a)); break;
      case 'airLease': Airline.leasePlane(state, a); break;      // fase 75
      case 'airReturn': Airline.returnLease(state, a); break;
      case 'airHedge': Airline.hedgeFuel(state); break;
      case 'airUnhedge': Airline.unhedgeFuel(state); break;
      case 'airName': { var ci = a.indexOf(':'); Airline.namePlane(state, Number(a.slice(0, ci)), a.slice(ci + 1)); break; }   // fase 76
    }
    Achievements.check(state);
  }

  // Fase 33/57: handlingene for fotballklubben (football, og footballBuyStar/Hire/Budget som kan angres).
  function footballAction(action, a) {
    if (!state) return;
    switch (action) {
      case 'buy': Football.buy(state, a); break;
      case 'sell': Football.sell(state); break;
      case 'deposit': Football.deposit(state, a === 'all' ? 'all' : Number(a)); break;
      case 'withdraw': Football.withdraw(state, a === 'all' ? 'all' : Number(a)); break;
      case 'budget': Football.setBudget(state, Number(a)); break;
      case 'hire': Football.hireCoach(state, a); break;
      case 'fire': Football.fireCoach(state); break;
      case 'academy': Football.upgradeAcademy(state); break;
      case 'stadium': Football.buildStadium(state); break;
      case 'arena': Football.buildArena(state, Number(a)); break;              // fase 131
      case 'buyStar': Football.buyStar(state, a); break;
      case 'sellStar': Football.sellStar(state, a); break;
      case 'swapStar': Football.swapStar(state, a); break;                  // fase 133
      case 'shirt': Football.setShirt(state, a || null); break;
      case 'chair': Football.setChair(state, a || null); break;
      case 'facility': Football.buildFacility(state, a); break;            // fase 35
      case 'supporters': Football.setSupporters(state, a === 'on'); break;
      case 'naming': Football.setNaming(state, a || null); break;
      case 'school': Football.setSchool(state, a === 'on'); break;          // fase 73
    }
    Achievements.check(state);
  }
  // Fase 47: handlingene i Privat (brukes av personal og personalUndo).
  function personalAction(action, a, b) {
    if (!state) return;
    switch (action) {
      case 'salary': Personal.setSalary(state, Number(a)); break;
      case 'vacation': Personal.vacation(state); break;
      case 'donate': Personal.donate(state); break;
      case 'give': Charity.give(state, b, Number(a)); break;      // fase 30: a = beløp, b = formål
      case 'fund': Charity.fund(state, Number(a), b); break;
      case 'fcause': Charity.setCause(state, a); break;
      case 'buy': Personal.buy(state, a); break;
      case 'sell': Personal.sell(state, a); break;
      case 'trainee': Personal.setTrainee(state, Number(a), b === '1'); break;
      case 'retire': Personal.retire(state); break;
      // a = beløp (eller 'all'), b = fond
      case 'deposit': Investments.deposit(state, a === 'all' ? state.personalWealth : Number(a), b); break;
      case 'withdraw': Investments.withdraw(state, a === 'all' ? Infinity : Number(a), b); break;
      case 'buyProperty': Investments.buyProperty(state, a, b); break;   // a = boligtype, b = land
      case 'sellProperty': Investments.sellProperty(state, Number(a)); break;
      case 'renovate': Investments.renovate(state, Number(a)); break;
      case 'borrow': Investments.borrow(state, Number(a)); break;
      case 'repay': Investments.repay(state, Number(a)); break;
      case 'autoSave': Investments.setAutoSave(state, a, b); break;
      case 'stewardStart': Steward.start(state, a); break;   // fase 94
      case 'stewardStop': Steward.stop(state); break;
      case 'stewardCash': Steward.setCash(state, Number(a)); break;   // fase 120
      case 'stewardGive': Steward.setGive(state, true, Number(a), b); break;   // fase 95
      case 'stewardGiveStop': Steward.setGive(state, false); break;
      case 'reinvest': Investments.setReinvest(state, a, b === '1'); break;   // fase 18
      case 'buyPlot': Build.buyPlot(state, a, b); break;                      // a = prosjekttype, b = land
      case 'startBuild': Build.start(state, Number(a)); break;
      case 'sellPlot': Build.sellPlot(state, Number(a)); break;
      case 'sellProject': Build.sell(state, Number(a)); break;
      case 'keepProject': Build.keep(state, Number(a)); break;
      case 'buyLot': Collect.buy(state, Number(a)); break;
      case 'sellCollectible': Collect.sell(state, Number(a)); break;
      case 'cancelSale': Collect.cancelSale(state, Number(a)); break;
      case 'startup': Investments.invest(state); break;
      // Fase 72: aksjer i rivalene og stiftelsen som aktør
      case 'stakeBuy': Rivals.buyStake(state, a, Number(b)); break;   // a = rival, b = beløp
      case 'stakeSell': Rivals.sellStake(state, a); break;
      case 'prize': Charity.setPrize(state, a === 'on'); break;
      case 'fbuild': Charity.build(state, a); break;
    }
    Achievements.check(state);
  }

  UI.init({
    setSpeed: setSpeed,
    togglePause: function () { setSpeed(speed === 0 ? lastSpeed : 0); },
    setPrice: act(function (p) { Engine.setPrice(state, p); }),
    setProduction: act(function (n) { Engine.setProduction(state, n); }),
    setAutoProduction: act(function (on) { Engine.setAutoProduction(state, on); }),
    step: act(function (field, delta) {
      if (field === 'price') Engine.setPrice(state, state.business.price + delta);
      if (field === 'production') Engine.setProduction(state, state.business.production + delta);
    }),
    stepHours: act(function (key, delta) { Engine.setHours(state, key, state.hours[key] + delta); }),
    payBill: act(function (id) { Engine.payBill(state, id); }),
    payOverdue: act(function () { Engine.payOverdue(state); }),
    takeLoan: undoable(function (amount, typeId) { Engine.takeLoan(state, amount, typeId); }, 'drift', function (amount) { return 'Lånt ' + Engine.formatMoney(amount); }),   // fase 46
    repayLoan: undoable(function (id, amount) { Engine.repayLoan(state, id, amount); }, 'drift', function (id, amount) {
      return amount ? 'Betalt ned ' + Engine.formatMoney(amount) : 'Lånet er innfridd'; }),
    // Fase 72: refinansiering og obligasjoner
    refinance: undoable(function (id) { Engine.refinance(state, id); }, 'drift', 'Lånet er refinansiert'),
    issueBond: undoable(function (amount) { Engine.issueBond(state, amount); }, 'drift', function (amount) { return 'Obligasjoner for ' + Engine.formatMoney(amount); }),
    openOutlet: undoable(function (loc) { Engine.openOutlet(state, loc); }, 'drift', 'Nytt utsalgssted åpnet'),
    upgradePremises: undoable(function () { Engine.upgradePremises(state); }, 'drift', 'Flyttet til større lokaler'),
    sellFranchise: undoable(function (n) { Franchise.sell(state, n); }, 'drift', 'Franchise solgt'),
    franchiseCourse: undoable(function (id) { Franchise.course(state, id); }, 'drift', 'Kurset er bestilt'),      // fase 77
    franchiseInspect: undoable(function (id) { Franchise.inspect(state, id); }, 'drift', 'Inspeksjonen er bestilt'),
    // Fase 68: utsalgssteder, anmeldelser og franchise i utlandet
    closeOutlet: undoable(function (i) { Engine.closeOutlet(state, i); }, 'drift', 'Utsalgsstedet er lagt ned'),
    moveOutlet: undoable(function (i, loc) { Engine.moveOutlet(state, i, loc); }, 'drift', 'Utsalgsstedet er flyttet'),
    replyReview: act(function (i, how) { Satisfaction.reply(state, i, how); }),
    sellAbroad: undoable(function (m) { Franchise.sellAbroad(state, m); }, 'drift', function (m) { return 'Retten i ' + World.market(m).name + ' er solgt'; }),
    endAbroad: act(function (id) { Franchise.terminateAbroad(state, id); }, 'drift'),
    endFranchise: act(function (id) { Franchise.terminate(state, id); }, 'drift'),
    hireManager: undoable(function () { Manager.hire(state); }, 'drift', 'Daglig leder ansatt'),
    fireManager: undoable(function () { Manager.fire(state); }, 'drift', 'Daglig leder sagt opp'),
    buildProject: act(function (id) { Projects.build(state, id); }),
    space: act(spaceAction),
    // Fase 67: utvikling, ny test og bygging av raketten kan angres samme dag
    spaceUndo: undoable(spaceAction, null, function (action, id) {
      var part = id && Space.current(state) && Space.current(state).parts.find(function (p) { return p.id === id; });
      var name = part ? part.label : 'Delen';
      if (action === 'develop') return name + ': utviklingen har startet';
      if (action === 'retest') return name + ' testes på nytt';
      return 'Byggingen av raketten har startet';
    }),
    insure: act(function (id, on) { Insurance.setActive(state, id, on); }),   // fase 30
    stewardInsure: act(function (on) { Steward.setInsure(state, on); }),   // fase 95
    ownerDividend: act(function (share) { Endgame.ownerDividend(state, share); }),   // fase 109 (spør i ui-finance.js)
    // Fase 36: valutasikring og samfunnsrolle
    hedge: act(function (id, on) { if (on) World.hedge(state, id); else World.unhedge(state, id); }, 'konsern'),
    role: act(function (action, id) { if (action === 'quit') Society.quit(state, id); else Society.take(state, id); Achievements.check(state); }, 'privat'),
    investor: act(function (yes) { if (yes) Engine.acceptInvestor(state); else Engine.declineInvestor(state); }),
    hire: undoable(function (id) { Staff.hire(state, id); }, 'ansatte', function (id) { return staffName(id) + ' er ansatt'; },
      function (n) { return n + ' ansatt'; }),
    fire: undoable(function (id) { Staff.fire(state, id); }, 'ansatte', function (id) { return staffName(id) + ' er sagt opp'; },
      function (n) { return n + ' sagt opp'; }),
    raise: undoable(function (id) { Staff.giveRaise(state, id); }, 'ansatte', function (id) { return staffName(id) + ' fikk lønnsøkning'; },
      function (n) { return n + ' lønnsøkninger'; }),
    raiseAll: undoable(function () { Staff.giveRaiseAll(state); }, 'ansatte', 'Alle ansatte fikk lønnsøkning'),
    train: undoable(function (id) { Staff.train(state, id); }, 'ansatte', function (id) { return staffName(id) + ' er sendt på kurs'; },
      function (n) { return n + ' sendt på kurs'; }),
    setRole: act(function (id, role) { Staff.setRole(state, id, role); }, 'ansatte'),
    postJob: act(function () { Staff.postJob(state); }, 'ansatte'),
    startCampaign: undoable(function (id) { Marketing.start(state, id); }, 'drift', 'Kampanjen er startet'),
    setProgram: undoable(function (id, on) { Marketing.setProgram(state, id, on); }, 'drift', function (id, on) { return on ? 'Programmet er startet' : 'Programmet er stoppet'; }),
    order: undoable(function (id, qty) { Supply.order(state, id, qty, false); }, 'drift', function (id, qty) { return 'Bestilt ' + qty; },
      function (n) { return n + ' bestillinger'; }),
    setSupplier: act(function (id) { Supply.setSupplier(state, id); }),
    signContract: undoable(function (id) { Supply.signContract(state, id); }, 'drift', 'Avtalen er signert'),
    buySupplier: act(function (id) { Supply.buy(state, id); }),
    sellSupplier: act(function (id) { Supply.sell(state, id); }),
    research: undoable(function (id) { Products.start(state, id); }, 'drift', 'Utviklingen er i gang'),
    cancelContract: undoable(function () { Supply.cancelContract(state); }, 'drift', 'Avtalen er sagt opp'),
    setAuto: act(function (on) { Supply.setAuto(state, on); }),
    stepCover: act(function (delta) { Supply.setCoverDays(state, state.supply.coverDays + delta); }),
    upgradeStorage: undoable(function () { Supply.upgradeStorage(state); }, 'drift', 'Flyttet til større lager'),
    // Fase 5: privatliv og arv.
    // Fase 33: fotballklubben
    football: act(footballAction, 'privat'),
    // Fase 57: kjøp av stjerner, trenerbytte og spillerbudsjett kan angres samme dag.
    footballBuyStar: undoable(function (id) { footballAction('buyStar', id); }, 'privat', function (id) {
      var x = state.football && state.football.market.find(function (m) { return m.id === Number(id); });
      return (x ? x.name : 'Spilleren') + ' er kjøpt';
    }),
    footballHire: undoable(function (id) { footballAction('hire', id); }, 'privat', function (id) {
      var x = state.football && state.football.coaches.find(function (m) { return m.id === Number(id); });
      return (x ? x.name : 'Treneren') + ' er ansatt';
    }),
    footballBudget: undoable(function (v) { footballAction('budget', v); }, 'privat', function (v) { return 'Spillerbudsjettet er ' + Engine.formatMoney(Number(v)) + '/mnd'; },
      function () { return 'Spillerbudsjettet er endret'; }),
    personal: act(personalAction, 'privat'),
    // Fase 47: kjøp i Privat kan angres samme dag (store kjøp og gaver spør først, i visningen).
    personalUndo: undoable(personalAction, 'privat', function (action, a, b) {
      // Fase 58: innskudd og uttak i fond kan angres som boligkjøpet.
      if (action === 'deposit' || action === 'withdraw') {
        var f = Config.investments.funds.find(function (q) { return q.id === b; }), fl = f ? f.label.toLowerCase() : 'fondet';
        var amt = a === 'all' ? (action === 'deposit' ? state.personalWealth : (state.investments.funds[b] || {}).value || 0) : Number(a);
        return (action === 'deposit' ? 'Satt inn ' : 'Tatt ut ') + Engine.formatMoney(amt) + (action === 'deposit' ? ' i ' : ' fra ') + fl;
      }
      var x = action === 'buy' && Config.possessions.find(function (q) { return q.id === a; });
      return x ? 'Du kjøpte ' + x.label.toLowerCase() : ({ buyProperty: 'Boligen er kjøpt', buyPlot: 'Tomten er kjøpt', buyLot: 'Samleobjektet er kjøpt',
        startup: 'Pengene er investert', startBuild: 'Byggingen er i gang', stakeBuy: 'Aksjene er kjøpt' })[action] || 'Gjort';
    }),
    // Fase 4: én handler for konsern, oppkjøp og børs.
    group: act(groupAction, 'konsern'),
    // Fase 63: oppkjøp og direktører som kan angres samme dag (store kjøp spør først i visningen).
    groupUndo: undoable(groupAction, 'konsern', function (action, a, b) {
      if (action === 'hireDirector') { var d = state.directorCandidates.find(function (x) { return x.id === a; }); return (d ? d.name : 'Direktøren') + ' er ansatt'; }
      if (action === 'buy') { var c = state.forSale.find(function (x) { return x.id === a; }); return (c ? c.name : 'Selskapet') + ' er kjøpt'; }
      if (action === 'buyComp') { var k = state.competitors.find(function (x) { return x.id === a; }); return (k ? k.name : 'Konkurrenten') + ' er kjøpt'; }
      if (action === 'dividend') return 'Utbytte betalt (' + Engine.formatMoney(Stock.dividendSize(state)) + ')';   // fase 64
      if (action === 'airStart') return 'Flyselskapet er startet';   // fase 74
      if (action === 'patentBest') { var pn = Patents.bestPlan(state).changes.length; return pn + (pn === 1 ? ' patent er byttet' : ' patenter er byttet'); }   // fase 99
      if (action === 'airBuy') return 'Flyet er kjøpt';
      if (action === 'airLease') return 'Flyet er leid';   // fase 75
      if (action === 'airHedge') return 'Drivstoffet er sikret';
      if (action === 'airName') return 'Flyet er døpt';
      if (action === 'airRoute') return 'Ruten er åpnet';
      if (action === 'airSet') return 'Ruten er endret';
      if (action === 'airPriceAll') return 'Prisene er justert';   // fase 103
      if (action === 'cityFound') return b + ' er grunnlagt';   // fase 104
      if (action === 'marsOrder') return Config.sectors[a].label + ' på Mars er bestilt';   // fase 107
      return 'Gjort';
    }),
    decide: function (decisionId, choiceId) {
      if (!state) return;
      Engine.resolveDecision(state, decisionId, choiceId);
      Achievements.check(state);
      persist();
      // Fortsett i samme hastighet når alle valg er tatt.
      if (!state.decisions.length && resumeAfterDecision) {
        resumeAfterDecision = false;
        setSpeed(lastSpeed);
      } else {
        render();
      }
    },
    startGame: function (industryId, name, playerName, systems) {
      if (pendingSlot) { Save.setActive(pendingSlot); pendingSlot = null; }   // fase 54
      state = Engine.newGame(industryId, name, playerName);
      Focus.apply(state, systems);   // fase 90: systemene som er skrudd av fra start
      catchStart = null;
      UI.showStart(false);
      setSpeed(0);
      persist();
    },
    // Fase 96: fest, fjern og flytt tall i Oversikt (state.ui.pins).
    pins: function (action, id, dir) {
      if (!state) return false;
      var why = action === 'toggle' && !Pins.isPinned(state, id) ? Pins.problem(state, id) : null;
      if (why) { UI.toast(why + '.', 'warn'); return false; }
      var ok = action === 'move' ? Pins.move(state, id, dir) : action === 'unpin' ? Pins.unpin(state, id) : Pins.toggle(state, id);
      if (!ok) return false;
      if (action === 'toggle') {
        var f = Pins.figure(state, id), name = f ? f.label : 'Tallet';
        UI.toast(Pins.isPinned(state, id) ? name + ' er festet i Oversikt.' : name + ' er fjernet fra Oversikt.', 'info', { group: 'pins' });
      }
      persist();
      UI.render(state, speed);
      return true;
    },
    // Fase 90: skru et system av eller på. Et system i bruk spør først. done() tegner bryterne på nytt.
    setSystem: function (id, on, done) {
      if (!state) return;
      var run = function () {
        if (Focus.set(state, id, on)) {
          UI.toast((Focus.system(id).label) + (on ? ' er skrudd på.' : ' er skrudd av.'), 'info');
          persist();
          UI.render(state, speed);
        }
        if (done) done();
      };
      var q = on ? null : Focus.offQuestion(state, id);
      if (q) UIKit.ask(q, { title: 'Skru av ' + Focus.system(id).label.toLowerCase() + '?', ok: 'Skru av' }, run);
      else run();
    },
    newGame: function () {
      pendingSlot = null;
      Save.clear();
      state = null;
      catchStart = null;
      UI.hideCatchUp();
      setSpeed(0);
      UI.setSaveStatus('');
      UI.showStart(true);
    },
    // Innstillinger: bytt lagringsplass, importer og eksporter.
    switchSlot: function (slot) {
      if (state) persist();
      catchStart = null;
      setSpeed(0);
      Save.setActive(slot);
      state = Save.load();
      catchStart = null;
      UI.hideCatchUp();
      if (state) {
        Engine.ensureFields(state);
        UI.showStart(false);
        UI.setSaveStatus('Plass ' + slot + ' lastet');
        render();
      } else {
        UI.setSaveStatus('');
        UI.showStart(true);
      }
    },
    // Fase 54: «Start nytt spill her» på en tom plass. Spillet du har, blir aktivt til du trykker «Start bedriften».
    startInSlot: function (slot) {
      if (state) persist();
      setSpeed(0);
      UI.hideCatchUp();
      pendingSlot = slot;
      UI.showStart(true, { back: state ? state.business.name : null, slot: slot });
    },
    backFromStart: function () {
      if (!state) return;
      pendingSlot = null;
      UI.showStart(false);
      render();
    },
    deleteSlot: function (slot) {
      if (slot === Save.activeSlot()) { this.newGame(); return; }
      Save.clear(slot);
    },
    importState: function (imported, slot) {
      if (state && slot && slot !== Save.activeSlot()) persist();   // fase 54: spillet du har, blir liggende på sin plass
      if (slot || pendingSlot) Save.setActive(slot || pendingSlot);
      pendingSlot = null;
      catchStart = null;
      setSpeed(0);
      state = Engine.ensureFields(imported);
      catchStart = null;
      UI.hideCatchUp();
      persist();
      UI.showStart(false);
      render();
    },
    // Fortsett i samme hastighet som før månedsrapporten.
    // «Åpne» i det lille varselet: pause og vis rapporten.
    openReport: function () {
      if (!state || !state.monthHistory.length) return;
      speedAfterReport = speed;
      setSpeed(0);
      UI.showMonthReport(state);
    },
    resumeAfterReport: function () {
      var s = speedAfterReport;
      speedAfterReport = 0;
      setSpeed(s);
    },
    // Utviklerpanelet (F9). Returnerer en tekst om hva som skjedde.
    dev: function (action, arg) {
      if (!state) return 'Start et spill først.';
      setSpeed(0);
      var msg = DevTools.apply(state, action, arg);
      Achievements.check(state);
      persist();
      render();
      return msg;
    },
    exportState: function () { return state ? Save.exportText(state) : null; },
    currentState: function () { return state; }
  });

  function loop(now) {
    var dt = now - lastTime;
    lastTime = now;
    if (state && speed > 0 && !state.gameOver) {
      accumulator += dt;
      var msPerDay = Config.speeds[speed];
      var n = 0;
      // Maks 5 dager per bilde, så fanen ikke henger etter å ha vært i bakgrunnen.
      while (accumulator >= msPerDay && n < 5) {
        accumulator -= msPerDay;
        Engine.tick(state);
        n++;
        if (state.gameOver) persist();
        else if (state.day % AUTOSAVE_EVERY === 0) persistSoon();
        if (state.gameOver) { speed = 0; break; }
        // En hendelse krever et valg: pause til spilleren har svart.
        if (state.decisions.length) {
          resumeAfterDecision = true;
          speed = 0;
          persist();
          break;
        }
        // Fase 55: en forfalt regning nærmer seg konkursfristen – stopp, så den ikke går på sekunder på 20x.
        var danger = Advisor.dangerBill(state, UISettings.dangerPause());
        if (danger) {
          Advisor.markDanger(state, danger);
          speed = 0;
          persist();
          render();
          var dl = Math.max(0, Config.graceDays - (state.day - danger.dueDay));
          UI.toast('⏸ Spillet er stoppet: ' + danger.text + ' er forfalt, og du blir slått konkurs ' + (dl <= 0 ? 'i dag' : 'om ' + dl + (dl === 1 ? ' dag' : ' dager')) + '.', 'bad');
          break;
        }
        // Månedsslutt: pause og vis månedsrapporten (kan slås av i innstillingene).
        // Ved nyttår vises rapporten alltid (med årsoppsummering).
        // Fase 30: ved nyttår kommer årsrapporten som egen skjerm (med «Se desember»).
        // Fase 73: sesongrapporten for fotballklubben 30. november («Se november» viser månedsrapporten etterpå).
        var season73 = Focus.on(state, 'football') ? Football.reportDue(state) : null;   // fase 91: ikke når klubben er skrudd av
        if (season73) {
          state.ui.seasonSeen = season73.year;
          speedAfterReport = speed;
          speed = 0;
          persist();
          render();
          UIFootball.showReport(state, season73.year, { fromLoop: true });
          break;
        }
        if (Advisor.yearJustEnded(state)) {
          speedAfterReport = speed;
          speed = 0;
          persist();
          render();
          UIYear.show(state, undefined, { fromLoop: true });
          break;
        }
        if (Advisor.monthJustEnded(state) && UISettings.monthlyReport()) {
          speedAfterReport = speed;
          speed = 0;
          persist();
          render();
          UI.showMonthReport(state);
          break;
        }
        // Fase 19: eller bare et lite varsel med «Åpne», uten pause.
        if (Advisor.monthJustEnded(state) && UISettings.reportMode() === 'toast') UI.reportToast(state);
      }
      if (n >= 5) accumulator = 0;
      // Fra spill-løkken: fanene tegnes sjeldnere enn toppfeltet (se UI.render).
      if (n > 0) UI.render(state, speed, { lazy: true });
    }
    requestAnimationFrame(loop);
  }

  if (state) {
    render();
    UI.setSaveStatus('Fortsetter lagret spill');
  } else {
    UI.showStart(true);
  }
  requestAnimationFrame(loop);

  // Spørsmål og beskjeder ved oppstart. Testene for visningen (tests/ui-tests.js) kan svare på forhånd
  // med localStorage['konglomerat-test-answer'] = 'yes' | 'no', siden confirm/alert stopper testen.
  function testAnswer() {
    try { return localStorage.getItem('konglomerat-test-answer'); } catch (e) { return null; }
  }
  function ask(text) {
    var a = testAnswer();
    if (a === 'yes' || a === 'no') { window.__lastQuestion = text; return a === 'yes'; }
    return confirm(text);
  }
  function tell(text) {
    if (testAnswer()) { window.__lastQuestion = text; return; }
    alert(text);
  }

  // Åpnet fra en lagringslenke (#spill=...): spør om spillet skal hentes inn.
  if (/^#spill=/.test(location.hash)) {
    var code = location.hash;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignorer */ }
    Save.fromCode(code).then(function (imported) {
      if (!imported) { tell('Lagringslenken er ikke gyldig, eller nettleseren kan ikke lese den.'); return; }
      var where = state ? 'Det erstatter spillet på plass ' + Save.activeSlot() + ' (' + state.business.name + ').' : '';
      if (!ask('Hente inn ' + imported.business.name + ' fra lagringslenken? ' + where)) return;
      setSpeed(0);
      state = Engine.ensureFields(imported);
      catchStart = null;
      UI.hideCatchUp();
      persist();
      UI.showStart(false);
      render();
      UI.setSaveStatus('Spillet er hentet inn fra lenken');
    });
  }
})();
