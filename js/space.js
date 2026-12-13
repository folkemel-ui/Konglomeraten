// Romselskap (fase 14): utvikle deler til et romskip, bygg raketten og skyt den opp – versjon for versjon.
// Ren logikk. state.space = { founded, version, parts, rocket, launches }.
//   version  = antall vellykkede versjoner (indeks i Config.space.versions for den som utvikles nå)
//   parts    = { delId: { q } (ferdig) | { daysLeft, q? , retest? } (i arbeid) }
//   rocket   = null | { daysLeft } (bygges) | { ready: true }
//   launches = [{ day, version, success, chance }]
//   voyage   = null | { id, daysLeft } – fase 38: en Mars-ferd som er på vei (versjonen teller først når den er fram)
var Space = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.space; }
  function sp(state) { return state.space; }

  function name(state) { return state.business.name + ' Romfart'; }
  function founded(state) { return !!(sp(state) && sp(state).founded); }
  function versions() { return cfg().versions; }
  function finished(state) { return sp(state).version >= versions().length; }
  function current(state) { return finished(state) ? null : versions()[sp(state).version]; }
  function doneVersions(state) {
    var vy = founded(state) && sp(state).voyage;
    return versions().slice(0, founded(state) ? sp(state).version : 0).filter(function (v) { return !vy || v.id !== vy.id; });
  }
  // Er versjonen skutt opp (og kommet fram)?
  function reached(state, id) { return doneVersions(state).some(function (v) { return v.id === id; }); }

  // ---------- Fase 38: oppskytingsvindu til Mars ----------
  function windowOpen(day) {
    var m = cfg().mars, x = (day - 1) % m.every;
    return x >= m.offset && x < m.offset + m.open;
  }
  // Dager til vinduet åpner (0 når det er åpent), og dager til det lukkes.
  function windowIn(day) {
    var m = cfg().mars, x = (day - 1) % m.every;
    if (x >= m.offset && x < m.offset + m.open) return 0;
    return x < m.offset ? m.offset - x : m.every - x + m.offset;
  }
  function windowLeft(day) {
    var m = cfg().mars, x = (day - 1) % m.every;
    return windowOpen(day) ? m.offset + m.open - x : 0;
  }
  function partDef(state, id) {
    var v = current(state);
    return v ? v.parts.find(function (p) { return p.id === id; }) : null;
  }

  function newState() { return { founded: null, version: 0, parts: {}, rocket: null, launches: [], voyage: null, queue: [] }; }
  function queue(state) { if (!sp(state).queue) sp(state).queue = []; return sp(state).queue; }   // fase 56: eldre lagringer

  // ---------- Tilstand for delene ----------
  function partStatus(state, id) {
    var p = sp(state).parts[id];
    if (!p) return 'none';
    if (p.daysLeft > 0) return p.retest ? 'retest' : 'working';
    return 'done';
  }
  function activeCount(state) {
    return Object.keys(sp(state).parts).filter(function (id) { return sp(state).parts[id].daysLeft > 0; }).length;
  }
  function allPartsDone(state) {
    var v = current(state);
    return !!v && v.parts.every(function (p) { return partStatus(state, p.id) === 'done'; });
  }
  function retestCost(part) { return Math.round(part.cost * cfg().retestShare); }
  function retestDays(part) { return Math.ceil(part.days * cfg().retestDaysShare); }

  // Hvorfor noe ikke går an (tekst), eller null.
  function problem(state, action, id) {
    var c = cfg();
    if (action === 'found') {
      if (founded(state)) return 'Romselskapet finnes allerede.';
      if (state.money < c.foundCost) return 'Krever ' + fmt(c.foundCost) + ' i kassa.';
      return null;
    }
    if (!founded(state)) return 'Start romselskapet først.';
    if (finished(state)) return 'Alle versjonene er ferdige.';
    var v = current(state);
    if (action === 'develop') {
      var part = partDef(state, id);
      if (!part) return 'Ukjent del.';
      if (partStatus(state, id) !== 'none') return 'Delen er alt i arbeid eller ferdig.';
      if (activeCount(state) >= c.parallel) return 'Ingeniørene kan bare jobbe med ' + c.parallel + ' deler om gangen.';
      if (state.money < part.cost) return 'Krever ' + fmt(part.cost) + ' i kassa.';
      return null;
    }
    if (action === 'retest') {
      var pd = partDef(state, id);
      if (!pd) return 'Ukjent del.';
      if (partStatus(state, id) !== 'done') return 'Delen må være ferdig først.';
      if (sp(state).rocket) return 'Raketten er alt bygget med denne delen.';
      if (sp(state).parts[id].q >= 0.99) return 'Delen kan ikke bli bedre.';
      if (activeCount(state) >= c.parallel) return 'Ingeniørene kan bare jobbe med ' + c.parallel + ' deler om gangen.';
      if (state.money < retestCost(pd)) return 'Krever ' + fmt(retestCost(pd)) + ' i kassa.';
      return null;
    }
    if (action === 'build') {
      if (sp(state).rocket) return 'Raketten er alt bygget.';
      if (!allPartsDone(state)) return 'Alle delene må være ferdige.';
      if (state.money < v.build.cost) return 'Krever ' + fmt(v.build.cost) + ' i kassa.';
      return null;
    }
    if (action === 'launch') {
      if (!sp(state).rocket || !sp(state).rocket.ready) return 'Raketten er ikke klar.';
      if (sp(state).voyage) return 'Vent til ' + the(versionById(sp(state).voyage.id)) + ' er kommet fram (' + sp(state).voyage.daysLeft + ' dager).';
      if (v.window && !windowOpen(state.day)) return 'Mars kan bare nås i oppskytingsvinduet. Det åpner om ' + windowIn(state.day) + ' dager (' +
        Engine.dateText(state.day + windowIn(state.day)) + ').';
      return null;
    }
    return 'Ukjent handling.';
  }

  function pay(state, amount) {
    state.money -= amount;
    Engine.addInvest(state, amount);   // fase 70
  }

  // ---------- Handlinger ----------
  function found(state) {
    if (problem(state, 'found')) return false;
    pay(state, cfg().foundCost);
    state.space.founded = state.day;
    Engine.log(state, 'good', '🚀 ' + name(state) + ' er grunnlagt! Ingeniørene kan begynne på delene til ' +
      versions()[0].label.toLowerCase() + 'en.');
    return true;
  }

  // ---------- Fase 56: kø for delene ----------
  // Delen settes i kø når ingeniørene er opptatt, og starter (og betales) når en plass blir ledig.
  function queueProblem(state, id) {
    if (!founded(state) || finished(state)) return 'Ingen rakett å jobbe med.';
    if (!partDef(state, id)) return 'Ukjent del.';
    if (partStatus(state, id) !== 'none') return 'Delen er alt i arbeid eller ferdig.';
    if (queue(state).indexOf(id) >= 0) return 'Delen står alt i kø.';
    return null;
  }
  function enqueue(state, id) {
    if (queueProblem(state, id)) return false;
    queue(state).push(id);
    startQueued(state);
    return true;
  }
  function unqueue(state, id) {
    var q = queue(state), i = q.indexOf(id);
    if (i < 0) return false;
    q.splice(i, 1);
    return true;
  }
  // Starter delene i køen så langt plassene (og kassa) rekker. Gir antallet som startet.
  function startQueued(state) {
    var q = queue(state), n = 0;
    while (q.length && activeCount(state) < cfg().parallel) {
      var id = q[0];
      var part = partDef(state, id);
      if (!part || partStatus(state, id) !== 'none') { q.shift(); continue; }   // utdatert
      if (state.money < part.cost) break;   // venter på penger
      q.shift();
      if (develop(state, id)) n++;
    }
    return n;
  }

  // Fase 56: hva resten av raketten koster og tar (deler som gjenstår + byggingen), med `parallel` deler om gangen.
  function plan(state) {
    var v = current(state);
    if (!v) return null;
    var s = sp(state), cost = 0, jobs = [];
    v.parts.forEach(function (p) {
      var st = partStatus(state, p.id);
      if (st === 'none') { cost += p.cost; jobs.push(p.days); }
      else if (st !== 'done') jobs.push(s.parts[p.id].daysLeft);
    });
    // Lengste først på de ledige plassene (enkel og god nok plan).
    var slots = [];
    for (var i = 0; i < cfg().parallel; i++) slots.push(0);
    jobs.sort(function (a, b) { return b - a; }).forEach(function (d) {
      slots.sort(function (a, b) { return a - b; });
      slots[0] += d;
    });
    var partsDays = Math.max.apply(null, slots);
    var buildDays = s.rocket ? (s.rocket.ready ? 0 : s.rocket.daysLeft) : v.build.days;
    if (!s.rocket) cost += v.build.cost;
    return { cost: cost, days: partsDays + buildDays, started: v.parts.some(function (p) { return partStatus(state, p.id) !== 'none'; }) || !!s.rocket };
  }

  // Fase 67: framdriften for en del som utvikles eller testes – prosenten rundes ned, så den stemmer med dagene
  // (0 % rett etter start, aldri 100 % før delen er ferdig).
  function partProgress(state, id) {
    var p = sp(state).parts[id], part = partDef(state, id);
    if (!p || !(p.daysLeft > 0) || !part) return null;
    var total = p.retest ? retestDays(part) : part.days;
    return { daysLeft: p.daysLeft, total: total, pct: Math.max(0, Math.min(99, Math.floor((total - p.daysLeft) / total * 100))) };
  }

  function develop(state, id) {
    if (problem(state, 'develop', id)) return false;
    var part = partDef(state, id);
    pay(state, part.cost);
    state.space.parts[id] = { daysLeft: part.days };
    Engine.log(state, 'info', '🛠️ Utviklingen av ' + part.label.toLowerCase() + ' har startet (' + part.days + ' dager).');
    return true;
  }

  function retest(state, id) {
    if (problem(state, 'retest', id)) return false;
    var part = partDef(state, id);
    pay(state, retestCost(part));
    var p = state.space.parts[id];
    p.daysLeft = retestDays(part);
    p.retest = true;
    Engine.log(state, 'info', '🔧 ' + part.label + ' testes og forbedres (' + p.daysLeft + ' dager).');
    return true;
  }

  function build(state) {
    if (problem(state, 'build')) return false;
    var v = current(state);
    pay(state, v.build.cost);
    state.space.rocket = { daysLeft: v.build.days };
    Engine.log(state, 'info', '🏗️ Byggingen av ' + the(v) + ' har startet (' + v.build.days + ' dager).');
    return true;
  }

  // Sjansen for at oppskytingen lykkes, ut fra kvaliteten på delene.
  function chance(state) { return chanceParts(state).chance; }
  // Fase 124: hva sjansen består av: delene (svakeste og snitt), risikoen ved ferden og det øvelsene har tatt bort.
  function chanceParts(state) {
    var c = cfg(), v = current(state);
    if (!v) return { parts: 0, risk: 0, drill: 0, chance: 0, capped: null };
    var qs = v.parts.map(function (p) { var x = sp(state).parts[p.id]; return x && x.q !== undefined ? x.q : 0; });
    var min = Math.min.apply(null, qs);
    var avg = qs.reduce(function (a, b) { return a + b; }, 0) / qs.length;
    var parts = min * c.minWeight + avg * (1 - c.minWeight), risk = riskNow(state);
    var raw = parts - risk, ch = Math.max(c.chanceMin, Math.min(c.chanceMax, raw));
    return { parts: parts, risk: v.risk, drill: v.risk - risk, chance: ch, capped: raw > c.chanceMax ? 'max' : raw < c.chanceMin ? 'min' : null };
  }

  // ---------- Fase 124: øvelser som senker risikoen ved ferden ----------
  function drillState(state) {
    var s = sp(state);
    if (!s.drill) s.drill = { on: false, months: 0 };
    return s.drill;
  }
  function drillCut(state) { return Math.min(cfg().drill.max, drillState(state).months * cfg().drill.step); }
  function riskNow(state) { var v = current(state); return v ? v.risk * (1 - drillCut(state)) : 0; }
  function drillCost(state) {
    var v = current(state);
    return v ? Math.max(100000, Math.round(v.build.cost * cfg().drill.costShare / 100000) * 100000) : 0;
  }
  function drillProblem(state) {
    var v = current(state);
    if (!founded(state) || !v) return 'Ingen rakett å øve til.';
    if (!v.risk) return 'Denne ferden har ingen egen risiko.';
    if (drillCut(state) >= cfg().drill.max) return 'Øvelsene har tatt bort det de kan (−' + Math.round(cfg().drill.max * 100) + ' % av risikoen).';
    return null;
  }
  function setDrill(state, on) {
    var d = drillState(state);
    on = !!on;
    if (d.on === on || (on && drillProblem(state))) return false;
    d.on = on;
    Engine.log(state, 'info', on ? '🧑‍🚀 Mannskapet øver og gjør testferder. Det koster ' + fmt(drillCost(state)) + ' i måneden og tar bort ' +
      Math.round(cfg().drill.step * 100) + ' % av risikoen ved ferden hver måned.' : '🧑‍🚀 Øvelsene er stanset.');
    return true;
  }
  // Ved månedsslutt (fra tick): en måned med øvelser.
  function drillMonth(state) {
    var d = drillState(state);
    if (!d.on) return;
    if (drillProblem(state)) { d.on = false; return; }
    var cost = drillCost(state);
    Engine.addBill(state, 'other', 'Øvelser i ' + name(state), cost, state.day);
    Engine.addCost(state, cost, 'utvikling');
    d.months += 1;
    if (drillCut(state) >= cfg().drill.max) {
      d.on = false;
      Engine.log(state, 'good', '🧑‍🚀 Øvelsene er ferdige: risikoen ved ferden er halvert. Sjanse for å lykkes nå: ' + pct(chance(state)) + '.');
    }
  }

  function launch(state, rand) {
    if (problem(state, 'launch')) return null;
    rand = rand || Math.random;
    var c = cfg(), v = current(state), s = state.space;
    var ch = chance(state);
    var success = rand() < ch;
    if (success) s.drill = { on: false, months: 0 };   // fase 124: neste versjon øves fra start
    s.launches.push({ day: state.day, version: v.id, success: success, chance: Math.round(ch * 100) / 100 });
    s.rocket = null;
    if (success && v.travel) {
      // Fase 38: lang reise – versjonen teller først når den er fram.
      s.version += 1;
      s.parts = {};
      s.queue = [];
      s.voyage = { id: v.id, daysLeft: v.travel };
      Marketing.changeReputation(state, Math.round(v.rep / 2));
      Timeline.add(state, v.icon || '🚀', v.label + ' ble skutt opp mot Mars.', { key: 'launch:' + v.id, big: true });
      Engine.log(state, 'good', '🎉 ' + v.icon + ' ' + cap(the(v)) + ' er på vei mot Mars! Reisen tar ' + v.travel + ' dager.');
    } else if (success) {
      s.version += 1;
      s.parts = {};
      s.queue = [];
      Marketing.changeReputation(state, v.rep);
      Personal.changeRep(state, Math.round(v.rep / 2));
      var next = current(state);
      Timeline.add(state, v.icon || '🚀', v.label + ' ble skutt opp.', { key: 'launch:' + v.id, big: true });   // fase 37: feiringsskjerm
      Engine.log(state, 'good', '🎉 ' + v.icon + ' ' + v.label + ' ble skutt opp, og det gikk bra! ' + v.text +
        (next ? ' Neste mål: ' + lowerName(next) + '.' : ' Romselskapet har nådd alle målene.'));
    } else {
      // Ingeniørene lærer av feilen: den svakeste delen blir bedre. Raketten må bygges på nytt.
      var weakest = null;
      v.parts.forEach(function (p) { if (!weakest || s.parts[p.id].q < s.parts[weakest.id].q) weakest = p; });
      if (weakest) s.parts[weakest.id].q = Math.min(1, s.parts[weakest.id].q + c.failLearning);
      Marketing.changeReputation(state, c.failRep);
      Engine.log(state, 'bad', '💥 ' + cap(the(v)) + ' eksploderte etter oppskytingen. ' +
        (weakest ? weakest.label + ' sviktet. Ingeniørene har lært av feilen. ' : '') + 'Raketten må bygges på nytt.');
    }
    return success;
  }

  // ---------- Hver dag ----------
  function monthlyCost(state) {
    if (!founded(state)) return 0;
    return cfg().monthlyBase + cfg().monthlyPerVersion * sp(state).version;
  }
  function monthlyIncome(state) {
    return doneVersions(state).reduce(function (sum, v) { return sum + v.income; }, 0);
  }
  function valuationFactor(state) {
    return 1 + doneVersions(state).reduce(function (sum, v) { return sum + v.value; }, 0) + SpaceBiz.valueBonus(state) + Frontier.valueBonus(state);
  }

  function rollQuality(state, rand) {
    var c = cfg();
    var bonus = (Projects.has(state, 'forskning') ? c.researchBonus : 0) + Frontier.qualityBonus(state);   // fase 38: laben på månen
    return Math.min(1, c.qualityMin + rand() * (c.qualityMax - c.qualityMin) + bonus);
  }

  function tick(state, rand) {
    if (!founded(state)) return;
    rand = rand || Math.random;
    var s = state.space, v = current(state);
    if (v) {
      v.parts.forEach(function (part) {
        var p = s.parts[part.id];
        if (!p || !(p.daysLeft > 0)) return;
        p.daysLeft -= 1;
        if (p.daysLeft > 0) return;
        if (p.retest) {
          var before = p.q;
          p.q = Math.min(1, p.q + (1 - p.q) * cfg().retestGain);
          delete p.retest;
          Engine.log(state, 'good', '🔧 ' + part.label + ' er forbedret: kvalitet ' + pct(before) + ' → ' + pct(p.q) + '.');
        } else {
          p.q = rollQuality(state, rand);
          Engine.log(state, p.q >= 0.8 ? 'good' : 'info', '🧪 ' + part.label + ' er ferdig utviklet. Kvalitet ' + pct(p.q) +
            (p.q < 0.7 ? '. Vurder å teste den på nytt.' : '.'));
        }
      });
      if (queue(state).length) startQueued(state);   // fase 56: neste del i køen tar ledig plass
      if (s.rocket && s.rocket.daysLeft > 0) {
        s.rocket.daysLeft -= 1;
        if (s.rocket.daysLeft <= 0) {
          s.rocket = { ready: true };
          Engine.log(state, 'good', '🚀 ' + cap(the(v)) + ' står klar på oppskytingsrampa. Sjanse for å lykkes: ' + pct(chance(state)) + '.');
        }
      }
    }
    if (s.voyage && s.voyage.daysLeft > 0) {
      s.voyage.daysLeft -= 1;
      if (s.voyage.daysLeft <= 0) {
        var arrived = versionById(s.voyage.id);
        s.voyage = null;
        Marketing.changeReputation(state, arrived.rep - Math.round(arrived.rep / 2));
        Personal.changeRep(state, Math.round(arrived.rep / 2));
        Timeline.add(state, arrived.icon, arrived.label + ': fram på Mars.', { key: 'arrive:' + arrived.id, big: true });
        Engine.log(state, 'good', '🔴 ' + cap(the(arrived)) + ' er fram på Mars! ' + arrived.text + ' (' + fmt(arrived.income) + ' i måneden)');
      }
    }
    SpaceBiz.tick(state);   // fase 22: satellitter, romturisme og månebase
    var income = monthlyIncome(state) / Config.monthLength;
    Engine.addIncome(state, income, 'romfart');
    if (state.day % Config.monthLength === 0) {
      // Første måned betales bare for dagene selskapet har funnes.
      var days = Math.min(Config.monthLength, state.day - s.founded + 1);
      var cost = Math.round(monthlyCost(state) * days / Config.monthLength);
      Engine.addBill(state, 'other', 'Drift av ' + name(state), cost, state.day);
      Engine.addCost(state, cost, 'utvikling');
      drillMonth(state);   // fase 124
    }
  }

  function pct(q) { return Math.round(q * 100) + ' %'; }
  // Bestemt form: «bæreraketten», «den gjenbrukbare raketten».
  function the(v) { return v.the || v.label.toLowerCase() + 'en'; }
  // Fase 100: navnet midt i en setning: bare første bokstav blir liten («mannskap til Mars»).
  function lowerName(v) { var t = v.label || String(v); return t.charAt(0).toLowerCase() + t.slice(1); }
  function versionById(id) { return versions().find(function (v) { return v.id === id; }); }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  // Fase 145: raden i poengsummen. En Mars-ferd teller når den er fram (fase 38), månebasen og månebyen som én versjon til.
  function scorePart(state, c) {
    var done = founded(state) ? doneVersions(state).length : 0;
    if (!done) return null;
    var moon = SpaceBiz.baseDone(state), town = Frontier.cityDone(state);
    return { id: 'space', label: 'Romfart', detail: done + ' av ' + versions().length + ' versjoner' +
      (town ? ' · månebyen ' + state.space.frontier.city.name : moon ? ' · månebase' : ''),
      points: (done + (moon ? 1 : 0) + (town ? 1 : 0)) * (c.perSpaceVersion || 0) };
  }

  return {
    scorePart: scorePart,
    lowerName: lowerName,
    newState: newState, name: name, founded: founded, finished: finished, current: current, versions: versions,
    doneVersions: doneVersions, reached: reached, versionById: versionById, the: the,
    chanceParts: chanceParts, riskNow: riskNow, drillCut: drillCut, drillCost: drillCost, drillProblem: drillProblem, setDrill: setDrill, drillState: drillState,
    windowOpen: windowOpen, windowIn: windowIn, windowLeft: windowLeft, partStatus: partStatus, partProgress: partProgress, activeCount: activeCount, allPartsDone: allPartsDone,
    retestCost: retestCost, retestDays: retestDays, problem: problem,
    queue: queue, queueProblem: queueProblem, enqueue: enqueue, unqueue: unqueue, startQueued: startQueued, plan: plan,
    found: found, develop: develop, retest: retest, build: build, chance: chance, launch: launch,
    monthlyCost: monthlyCost, monthlyIncome: monthlyIncome, valuationFactor: valuationFactor, tick: tick
  };
})();
