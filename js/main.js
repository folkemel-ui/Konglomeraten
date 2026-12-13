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
      if (text === null) return run.apply(null, arguments);   // fase 147: handlingen kan ikke angres denne gangen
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

  // ---------- Fase 147: handlingene per system ----------
  // handlers.act(system, handling, a, b, opts) slår opp handlingen i ACTIONS[system][handling]:
  //   run(state, a, b)        gjør handlingen
  //   undo                    tekst eller function (a, b) → tekst: handlingen kan angres samme dag (null = ikke denne gangen)
  //   many                    function (antall) → tekst når like handlinger på rad slås sammen i ett varsel
  //   ask(state, a, b, info)  → { text, title, ok, danger } eller null: spør med UIKit.ask først
  //   big(state, a, b, info)  → { price, what } eller null: store kjøp spør med UIKit.bigBuy
  // opts = { info: knappens dataset (navn og beløp slik knappen viser dem), done: kjøres etter handlingen }.
  // Knappene i fotball og Privat har data-act="system:handling" (+ data-arg/data-arg2), se UIKit.actOf.
  var SYSTEM_AREA = { space: 'drift', group: 'konsern', football: 'privat', personal: 'privat' };
  function fmtK(n) { return UIKit.fmt(n); }
  function partName(id) {
    var v = Space.current(state), part = id && v && v.parts.find(function (p) { return p.id === id; });
    return part ? part.label : 'Delen';
  }
  function frontier(action) { return { run: function (s, id) { Frontier.act(s, action, id); } }; }
  function spaceBiz(action) { return { run: function (s, id) { SpaceBiz.act(s, action, id); } }; }
  function bigFromInfo(s, a, b, i) { return i && i.price ? { price: Number(i.price) || 0, what: i.what || 'dette' } : null; }

  var ACTIONS = {
    space: {
      found: { run: function (s) { Space.found(s); } },
      develop: { run: function (s, id) { Space.develop(s, id); }, undo: function (id) { return partName(id) + ': utviklingen har startet'; } },
      queue: { run: function (s, id) { Space.enqueue(s, id); } },   // fase 56
      unqueue: { run: function (s, id) { Space.unqueue(s, id); } },
      retest: { run: function (s, id) { Space.retest(s, id); }, undo: function (id) { return partName(id) + ' testes på nytt'; } },
      build: { run: function (s) { Space.build(s); }, undo: 'Byggingen av raketten har startet' },   // fase 67
      launch: { run: function (s) { Space.launch(s, Math.random); } },
      satellite: spaceBiz('satellite'), tourism: spaceBiz('tourism'), base: spaceBiz('base'),
      satauto: { run: function (s, on) { SpaceBiz.setAuto(s, on === 'on'); } },   // fase 124
      drill: { run: function (s, on) { Space.setDrill(s, on === 'on'); } },
      probe: frontier('probe'), mine: frontier('mine'), solar: frontier('solar'), city: frontier('city')   // fase 38
    },

    // Fase 4/63: konsern, oppkjøp, børs, patenter, flyselskapet, ny by og Mars
    group: {
      establish: { run: function (s, a, b) { Group.establish(s, a, b); } },
      upgrade: { run: function (s, a) { Group.upgrade(s, a); } },
      sell: { run: function (s, a) { Group.sell(s, a); } },
      manage: { run: function (s, a, b) { Group.setManagement(s, a, b); } },
      hireDirector: { run: function (s, a, b) { Group.hireDirector(s, a, b); },
        undo: function (a) { var d = state.directorCandidates.find(function (x) { return x.id === a; }); return (d ? d.name : 'Direktøren') + ' er ansatt'; } },
      buy: { run: function (s, a, b) { Group.buy(s, a, b === 'without'); },   // fase 63: uten direktøren som følger med
        undo: function (a) { var c = state.forSale.find(function (x) { return x.id === a; }); return (c ? c.name : 'Selskapet') + ' er kjøpt'; } },
      region: { run: function (s, a, b) { var rw = String(b).split(':'); Group.appointRegion(s, a, rw[0], Number(rw[1])); } },   // fase 68
      regionClose: { run: function (s, a) { Group.closeRegion(s, a); } },
      regionAuto: { run: function (s, a, b) { var ra = String(b).split(':'); Group.setRegionAuto(s, a, ra[0], ra[1] === 'on'); } },
      // Fusjon med en konkurrent spør alltid og kan ikke angres; et vanlig kjøp kan.
      buyComp: { run: function (s, a, b) { Group.buyCompetitor(s, a, b === 'merge'); },
        undo: function (a, b) { if (b === 'merge') return null; var k = state.competitors.find(function (x) { return x.id === a; }); return (k ? k.name : 'Konkurrenten') + ' er kjøpt'; } },
      ipo: { run: function (s, a) { Stock.ipo(s, Number(a)); } },
      dividend: { run: function (s) { Stock.payDividend(s, Stock.dividendSize(s)); },
        undo: function () { return 'Utbytte betalt (' + Engine.formatMoney(Stock.dividendSize(state)) + ')'; } },   // fase 64
      issue: { run: function (s) { Stock.issueShares(s); } },
      buyback: { run: function (s) { Stock.buyback(s); } },   // fase 32
      research: { run: function (s, a) { GroupRD.start(s, a); } },
      bulk: { run: function (s, a) { Group.bulk(s, a); } },   // fase 29
      spinoff: { run: function (s, a) { Group.spinOff(s, a); } },   // fase 36
      buybackSub: { run: function (s, a) { Group.buyBack(s, a); } },
      merge: { run: function (s, a, b) { Group.merge(s, a, b); } },
      'patent-file': { run: function (s, a) { Patents.file(s, a); } },
      'patent-mode': { run: function (s, a, b) { Patents.setMode(s, a, b); } },
      patentBest: { run: function (s) { Patents.applyBest(s); },   // fase 99: alle på det beste valget
        undo: function () { var pn = Patents.bestPlan(state).changes.length; return pn + (pn === 1 ? ' patent er byttet' : ' patenter er byttet'); } },
      groupName: { run: function (s, a) { Group.setGroupName(s, a); } },   // fase 45
      rivalBid: { run: function (s, a, b) { Rivals.bid(s, a, Number(b)); } },   // fase 98
      rivalWithdraw: { run: function (s) { Rivals.withdraw(s); } },
      // Fase 74–76: flyselskapet (b = «type:avganger:pris»)
      airStart: { run: function (s) { Airline.start(s); }, undo: 'Flyselskapet er startet' },
      airBuy: { run: function (s, a) { Airline.buyPlane(s, a); }, undo: 'Flyet er kjøpt' },
      airSell: { run: function (s, a) { Airline.sellPlane(s, a); } },
      airRoute: { run: function (s, a, b) { var ar = String(b).split(':'); Airline.openRoute(s, a, ar[0], Number(ar[1]), Number(ar[2])); }, undo: 'Ruten er åpnet' },
      airPriceAll: { run: function (s) { Airline.priceAll(s); }, undo: 'Prisene er justert' },   // fase 103
      airAuto: { run: function (s, a, b) { Airline.setAutoPrice(s, b === 'on'); } },
      airSet: { run: function (s, a, b) { var as = String(b).split(':'); Airline.setRoute(s, Number(a), { type: as[0], weekly: Number(as[1]), price: Number(as[2]) }); }, undo: 'Ruten er endret' },
      airClose: { run: function (s, a) { Airline.closeRoute(s, Number(a)); } },
      airLease: { run: function (s, a) { Airline.leasePlane(s, a); }, undo: 'Flyet er leid' },   // fase 75
      airReturn: { run: function (s, a) { Airline.returnLease(s, a); } },
      airHedge: { run: function (s) { Airline.hedgeFuel(s); }, undo: 'Drivstoffet er sikret' },
      airUnhedge: { run: function (s) { Airline.unhedgeFuel(s); } },
      airName: { run: function (s, a) { var ci = a.indexOf(':'); Airline.namePlane(s, Number(a.slice(0, ci)), a.slice(ci + 1)); }, undo: 'Flyet er døpt' },   // fase 76
      cityFound: { run: function (s, a, b) { NewCity.found(s, a, b); }, undo: function (a, b) { return b + ' er grunnlagt'; } },   // fase 104
      marsOrder: { run: function (s, a) { Mars.order(s, a); }, undo: function (a) { return Config.sectors[a].label + ' på Mars er bestilt'; } }   // fase 107
    },

    // Fase 33/57/131/133: fotballklubben
    football: {
      buy: { run: function (s, a) { Football.buy(s, a); },
        ask: function (s, a, b, i) { return { title: 'Kjøp fotballklubb', ok: 'Kjøp', text: 'Kjøpe ' + (i.name || 'klubben') + (i.value ? ' for ' + i.value : '') +
          '?\nDe fleste klubber taper penger. Underskudd på klubbkontoen dekkes fra din private formue.' }; } },
      sell: { run: function (s) { Football.sell(s); },
        ask: function (s, a, b, i) { return { title: 'Selg klubben', ok: 'Selg', danger: true, text: 'Selge ' + (i.name || 'klubben') + (i.value ? ' for ' + i.value : '') + '? Pengene på klubbkontoen tar du med deg.' }; } },
      deposit: { run: function (s, a) { Football.deposit(s, a === 'all' ? 'all' : Number(a)); } },
      withdraw: { run: function (s, a) { Football.withdraw(s, a === 'all' ? 'all' : Number(a)); } },
      budget: { run: function (s, a) { Football.setBudget(s, Number(a)); },
        undo: function (v) { return 'Spillerbudsjettet er ' + Engine.formatMoney(Number(v)) + '/mnd'; }, many: function () { return 'Spillerbudsjettet er endret'; } },
      hire: { run: function (s, a) { Football.hireCoach(s, a); },
        undo: function (id) { var x = state.football && state.football.coaches.find(function (m) { return m.id === Number(id); }); return (x ? x.name : 'Treneren') + ' er ansatt'; } },
      fire: { run: function (s) { Football.fireCoach(s); },
        ask: function (s, a, b, i) { return { title: 'Spark treneren', ok: 'Spark', danger: true, text: 'Sparke ' + (i.name || 'treneren') + '?' + (i.value ? ' Sluttpakken er ' + i.value + '.' : '') }; } },
      academy: { run: function (s) { Football.upgradeAcademy(s); } },
      stadium: { run: function (s) { Football.buildStadium(s); } },
      arena: { run: function (s, a) { Football.buildArena(s, Number(a)); },   // fase 131
        ask: function (s, a, b, i) { return { title: 'Nytt stadion', ok: 'Bygg', text: 'Bygge ' + (i.name || 'nytt stadion') + ' med ' + (i.seats || a) + ' plasser' + (i.value ? ' for ' + i.value : '') +
          '?' + (i.days ? ' Det tar ' + i.days + ' dager.' : '') + ' Kampene spilles på det gamle stadionet til det nye står ferdig.' }; } },
      buyStar: { run: function (s, a) { Football.buyStar(s, a); },   // fase 57: kan angres
        undo: function (id) { var x = state.football && state.football.market.find(function (m) { return m.id === Number(id); }); return (x ? x.name : 'Spilleren') + ' er kjøpt'; } },
      sellStar: { run: function (s, a) { Football.sellStar(s, a); },
        ask: function (s, a, b, i) { return { title: 'Selg spilleren', ok: 'Selg', danger: true, text: 'Selge ' + (i.name || 'spilleren') + (i.value ? ' for ' + i.value : '') + '?' +
          (i.boost ? ' Lagstyrken går ned med ' + i.boost + ', og pengene går til klubbkontoen.' : ' Pengene går til klubbkontoen.') }; } },
      swapStar: { run: function (s, a) { Football.swapStar(s, a); },   // fase 133
        ask: function (s, a, b, i) { return { title: 'Bytt spiller', ok: 'Bytt', text: i.out ? 'Selge ' + i.out + ' for ' + i.sale + ' og kjøpe ' + i.name + ' for ' + i.price + '?' : 'Bytte spiller?' }; } },
      shirt: { run: function (s, a) { Football.setShirt(s, a || null); } },
      chair: { run: function (s, a) { Football.setChair(s, a || null); } },
      facility: { run: function (s, a) { Football.buildFacility(s, a); } },   // fase 35
      supporters: { run: function (s, a) { Football.setSupporters(s, a === 'on'); } },
      naming: { run: function (s, a) { Football.setNaming(s, a || null); } },
      school: { run: function (s, a) { Football.setSchool(s, a === 'on'); } }   // fase 73
    },

    // Fase 5/47/58: Privat (store kjøp spør med bigBuy og kan angres; salg og gaver spør)
    personal: {
      salary: { run: function (s, a) { Personal.setSalary(s, Number(a)); } },
      vacation: { run: function (s) { Personal.vacation(s); } },
      donate: { run: function (s) { Personal.donate(s); } },
      give: { run: function (s, a, b) { Charity.give(s, b, Number(a)); } },   // a = beløp, b = formål (spør i ui-personal.js, med virkningen)
      fund: { run: function (s, a, b) { Charity.fund(s, Number(a), b); },
        ask: function (s, a) {
          var f = Charity.foundation(s);
          return f ? { title: 'Stiftelsen', ok: 'Gi', text: 'Gi ' + fmtK(Number(a)) + ' til ' + f.name + '? Pengene er gitt bort for godt.' }
            : { title: 'Ny stiftelse', ok: 'Opprett', text: 'Opprette ' + Charity.foundationName(s) + ' med ' + fmtK(Number(a)) + '?\nPengene er gitt bort for godt. Stiftelsen deler ut ' +
              Math.round(Config.charity.foundation.payout * 100) + ' % i året, også etter deg.' };
        } },
      fcause: { run: function (s, a) { Charity.setCause(s, a); } },
      buy: { run: function (s, a) { Personal.buy(s, a); },
        undo: function (a) { var x = Config.possessions.find(function (q) { return q.id === a; }); return x ? 'Du kjøpte ' + x.label.toLowerCase() : 'Gjort'; },
        big: function (s, a) { var x = Config.possessions.find(function (q) { return q.id === a; }); return x ? { price: x.price, what: x.label.toLowerCase() } : null; } },
      sell: { run: function (s, a) { Personal.sell(s, a); },
        ask: function (s, a, b, i) { var x = Config.possessions.find(function (q) { return q.id === a; }); return { ok: 'Selg', text: 'Selge ' + (i.name || (x ? x.label.toLowerCase() : 'dette')) + '?' }; } },
      trainee: { run: function (s, a, b) { Personal.setTrainee(s, Number(a), b === '1'); } },
      retire: { run: function (s) { Personal.retire(s); },
        ask: function () { return { title: 'Gå av', ok: 'Gå av', danger: true, text: 'Vil du gi fra deg ledelsen av selskapet?' }; } },
      // a = beløp (eller 'all'), b = fond. Fase 58: kan angres
      deposit: { run: function (s, a, b) { Investments.deposit(s, a === 'all' ? s.personalWealth : Number(a), b); }, undo: function (a, b) { return fundText('deposit', a, b); } },
      withdraw: { run: function (s, a, b) { Investments.withdraw(s, a === 'all' ? Infinity : Number(a), b); }, undo: function (a, b) { return fundText('withdraw', a, b); } },
      buyProperty: { run: function (s, a, b) { Investments.buyProperty(s, a, b); }, undo: 'Boligen er kjøpt', big: bigFromInfo },   // a = boligtype, b = land
      sellProperty: { run: function (s, a) { Investments.sellProperty(s, Number(a)); },
        ask: function (s, a, b, i) { return { ok: 'Selg', text: 'Selge ' + (i.name || 'boligen') + '?' }; } },
      renovate: { run: function (s, a) { Investments.renovate(s, Number(a)); } },
      borrow: { run: function (s, a) { Investments.borrow(s, Number(a)); } },
      repay: { run: function (s, a) { Investments.repay(s, Number(a)); } },
      autoSave: { run: function (s, a, b) { Investments.setAutoSave(s, a, b); } },
      stewardStart: { run: function (s, a) { Steward.start(s, a); } },   // fase 94
      stewardStop: { run: function (s) { Steward.stop(s); } },
      stewardCash: { run: function (s, a) { Steward.setCash(s, Number(a)); } },   // fase 120
      stewardGive: { run: function (s, a, b) { Steward.setGive(s, true, Number(a), b); } },   // fase 95
      stewardGiveStop: { run: function (s) { Steward.setGive(s, false); } },
      reinvest: { run: function (s, a, b) { Investments.setReinvest(s, a, b === '1'); } },   // fase 18
      buyPlot: { run: function (s, a, b) { Build.buyPlot(s, a, b); }, undo: 'Tomten er kjøpt', big: bigFromInfo },   // a = prosjekttype, b = land
      startBuild: { run: function (s, a) { Build.start(s, Number(a)); }, undo: 'Byggingen er i gang', big: bigFromInfo },
      sellPlot: { run: function (s, a) { Build.sellPlot(s, Number(a)); }, ask: confirmFromInfo },
      sellProject: { run: function (s, a) { Build.sell(s, Number(a)); }, ask: confirmFromInfo },
      keepProject: { run: function (s, a) { Build.keep(s, Number(a)); } },
      buyLot: { run: function (s, a) { Collect.buy(s, Number(a)); }, undo: 'Samleobjektet er kjøpt', big: bigFromInfo },
      sellCollectible: { run: function (s, a) { Collect.sell(s, Number(a)); }, ask: confirmFromInfo },
      cancelSale: { run: function (s, a) { Collect.cancelSale(s, Number(a)); } },
      startup: { run: function (s) { Investments.invest(s); }, undo: 'Pengene er investert', big: bigFromInfo },
      // Fase 72: aksjer i rivalene og stiftelsen som aktør
      stakeBuy: { run: function (s, a, b) { Rivals.buyStake(s, a, Number(b)); }, undo: 'Aksjene er kjøpt',   // a = rival, b = beløp
        big: function (s, a, b) { var r = Rivals.rival(a), p = Rivals.buyPlan(s, a, Number(b)); return r ? { price: Number(b), what: 'aksjer i ' + r.name + ' (' + pctText(p.share) + ')' } : null; } },
      stakeSell: { run: function (s, a) { Rivals.sellStake(s, a); },
        ask: function (s, a, b, i) { var r = Rivals.rival(a); return { title: 'Selg aksjer', ok: 'Selg', text: 'Selge alle aksjene i ' + (i.name || (r ? r.name : 'rivalen')) + (i.value ? ' for ca. ' + i.value : '') + '?' }; } },
      prize: { run: function (s, a) { Charity.setPrize(s, a === 'on'); } },
      fbuild: { run: function (s, a) { Charity.build(s, a); },
        ask: function (s, a) { var bd = Charity.building(a); return bd ? { title: bd.label, ok: 'Bygg', text: 'La stiftelsen bygge ' + Charity.buildingName(s, bd) + ' for ' + fmtK(bd.cost) +
          '? Pengene tas fra kapitalen, og bygget står ferdig om ' + Math.round(bd.days / 30) + ' måneder.' } : null; } }
    }
  };
  function confirmFromInfo(s, a, b, i) { return { ok: 'Selg', text: i.confirm || 'Selge?' }; }
  function pctText(x) { var v = (x || 0) * 100; return (v < 1 ? String(Math.round(v * 10) / 10).replace('.', ',') : String(Math.round(v))) + ' %'; }   // som pctOf i ui-personal.js
  // Fase 58: teksten i angre-varselet for innskudd og uttak i fond.
  function fundText(action, a, b) {
    var f = Config.investments.funds.find(function (q) { return q.id === b; }), fl = f ? f.label.toLowerCase() : 'fondet';
    var amt = a === 'all' ? (action === 'deposit' ? state.personalWealth : (state.investments.funds[b] || {}).value || 0) : Number(a);
    return (action === 'deposit' ? 'Satt inn ' : 'Tatt ut ') + Engine.formatMoney(amt) + (action === 'deposit' ? ' i ' : ' fra ') + fl;
  }
  // Rundt hver handling i et system (fase 114: blir du leder for et nytt selskap, sier spillet fra).
  var AROUND = {
    group: function (run) {
      var mineBefore = state.subsidiaries.filter(function (s) { return s.management === 'manual'; }).map(function (s) { return s.id; });
      run();
      state.subsidiaries.forEach(function (s) {
        if (s.management === 'manual' && mineBefore.indexOf(s.id) < 0 && s.foundedDay === state.day) UI.toast(Group.selfLedText(state, s), 'info', { group: 'self-led' });
      });
    }
  };
  var actRunners = {};
  function runnerFor(system, action, x) {
    var key = system + ':' + action;
    if (actRunners[key]) return actRunners[key];
    var fn = function (a, b) {
      if (!state) return;
      var go = function () { x.run(state, a, b); };
      if (AROUND[system]) AROUND[system](go); else go();
      Achievements.check(state);
    };
    return (actRunners[key] = x.undo ? undoable(fn, SYSTEM_AREA[system], x.undo, x.many) : act(fn, SYSTEM_AREA[system]));
  }
  function systemAct(system, action, a, b, opts) {
    var x = ACTIONS[system] && ACTIONS[system][action];
    if (!x) { if (typeof console !== 'undefined') console.warn('Ukjent handling: ' + system + ':' + action); return false; }
    if (!state) return false;
    opts = opts || {};
    var info = opts.info || {};
    var go = function () { runnerFor(system, action, x)(a, b); if (opts.done) opts.done(); };
    var q = x.ask ? x.ask(state, a, b, info) : null;
    if (q) { UIKit.ask(q.text, q, go); return true; }
    var big = x.big ? x.big(state, a, b, info) : null;
    if (big) { UIKit.bigBuy(state, big.price, big.what, go); return true; }
    go();
    return true;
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
    act: systemAct,   // fase 147: handlers.act(system, handling, a, b, { info, done })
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
