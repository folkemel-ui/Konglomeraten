// Tilfeldige hendelser og midlertidige effekter (modifikatorer).
// En hendelse kan gi en effekt med en gang, eller be spilleren om et valg (en «beslutning»).
var Events = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };

  function isCafe(state) { return state.industry === 'kaffebar'; }

  function addModifier(state, label, opts) {
    state.modifiers.push({
      id: state.nextId++, label: label, daysLeft: opts.days,
      demandMult: opts.demandMult || 1, costMult: opts.costMult || 1, good: !!opts.good
    });
  }

  function randomEmployee(state, rand) {
    return state.employees[Math.floor(rand() * state.employees.length)];
  }

  // weight = hvor ofte; when = betingelse; run = hva som skjer.
  var EVENTS = [
    {
      id: 'weather', weight: 2,
      run: function (state) {
        if (isCafe(state)) {
          addModifier(state, 'Kaldt og regnfullt', { days: 7, demandMult: 1.3, good: true });
          Engine.log(state, 'good', 'En kald og regnfull uke – alle vil ha varm kaffe! (+30 % kunder i 7 dager)');
        } else {
          addModifier(state, 'Kuldesjokk', { days: 7, demandMult: 1.3, good: true });
          Engine.log(state, 'good', 'Plutselig kulde – folk trenger varmere klær! (+30 % kunder i 7 dager)');
        }
      }
    },
    {
      id: 'influencer', weight: 1.5,
      run: function (state) {
        addModifier(state, 'Influencer-omtale', { days: 10, demandMult: 1.4, good: true });
        Marketing.changeReputation(state, 5);
        Engine.log(state, 'good', 'En kjent influencer anbefalte ' + state.business.name + '! (+40 % kunder i 10 dager, bedre omdømme)');
      }
    },
    {
      id: 'festival', weight: 1,
      run: function (state) {
        addModifier(state, 'Bydelsfestival', { days: 3, demandMult: 1.6, good: true });
        Engine.log(state, 'good', 'Det er festival i nabolaget! (+60 % kunder i 3 dager)');
      }
    },
    {
      id: 'bad-review', weight: 1.5,
      run: function (state) {
        Marketing.changeReputation(state, -8);
        Engine.log(state, 'bad', 'En sur kunde skrev en slakt av ' + state.business.name + ' på nett. (omdømmet faller)');
      }
    },
    {
      id: 'material-prices', weight: 1.2,
      run: function (state) {
        addModifier(state, 'Dyrere råvarer', { days: 30, costMult: 1.2 });
        Engine.log(state, 'bad', (isCafe(state) ? 'Kaffeprisene' : 'Stoffprisene') + ' har steget kraftig. (+20 % varekostnad i 30 dager)');
      }
    },
    {
      id: 'repair', weight: 1.2,
      run: function (state) {
        var amount = 4000;
        Engine.addBill(state, 'other', isCafe(state) ? 'Reparasjon av vannlekkasje' : 'Reparasjon av symaskin', amount, state.day + 7);
        Engine.log(state, 'bad', (isCafe(state) ? 'Et vannrør sprakk bak disken.' : 'Symaskinen gikk i stykker.') +
          ' Reparasjonen koster ' + fmt(amount) + ' (betales om 7 dager).');
      }
    },
    {
      id: 'tax-audit', weight: 0.8,
      run: function (state) {
        if (Engine.adminOk(state)) {
          Engine.log(state, 'good', 'Skatteetaten var på kontroll. Alt var i orden!');
        } else {
          Engine.addBill(state, 'other', 'Bot fra Skatteetaten', 5000, state.day + 14);
          Marketing.changeReputation(state, -3);
          Engine.log(state, 'bad', 'Skatteetaten var på kontroll og fant rot i papirene. Bot på ' + fmt(5000) + '.');
        }
      }
    },
    {
      id: 'sick', weight: 1.5,
      when: function (state) { return state.employees.length > 0; },
      run: function (state, rand) {
        var e = randomEmployee(state, rand);
        e.sickDays = 5;
        Engine.log(state, 'warn', e.name + ' er syk og borte i 5 dager.');
      }
    },
    {
      id: 'award', weight: 0.6,
      when: function (state) { return state.reputation >= 65; },
      run: function (state) {
        state.money += 5000;
        Marketing.changeReputation(state, 5);
        Engine.log(state, 'good', state.business.name + ' vant prisen «Årets gründer» i kommunen! (+5 000 kr og bedre omdømme)');
      }
    },
    {
      id: 'storm', weight: 0.3, minDay: 60,
      run: function (state) {
        Engine.addBill(state, 'other', 'Stormskader', 8000, state.day + 14);
        addModifier(state, 'Etter stormen', { days: 5, demandMult: 0.7 });
        Engine.log(state, 'bad', 'En kraftig storm skadet lokalet. Reparasjon ' + fmt(8000) + ', og færre kunder i 5 dager.');
      }
    },
    {
      id: 'financial-crisis', weight: 0.25, minDay: 120,
      when: function (state) { return !state.modifiers.some(function (m) { return m.label === 'Finanskrise'; }); },
      run: function (state) {
        addModifier(state, 'Finanskrise', { days: 60, demandMult: 0.75 });
        Engine.log(state, 'bad', 'Finanskrise! Folk holder på pengene. (−25 % kunder i 60 dager)');
      }
    },
    {
      id: 'pandemic', weight: 0.12, minDay: 200,
      when: function (state) { return !state.modifiers.some(function (m) { return m.label === 'Pandemi'; }); },
      run: function (state) {
        addModifier(state, 'Pandemi', { days: 30, demandMult: 0.6 });
        Engine.log(state, 'bad', 'Et virus sprer seg, og folk holder seg hjemme. (−40 % kunder i 30 dager)');
      }
    },

    {
      id: 'port-strike', weight: 0.8,
      when: function (state) { return state.supply.orders.length > 0; },
      run: function (state) {
        Supply.delayAll(state, 5);
        Engine.log(state, 'bad', 'Streik blant sjåførene! Alle leveranser på vei til deg blir 5 dager forsinket.');
      }
    },
    {
      id: 'supplier-bankrupt', weight: 0.4, minDay: 60,
      run: function (state, rand) {
        var list = Supply.list(state);
        var s = list[Math.floor(rand() * list.length)];
        Supply.makeUnavailable(state, s.id, 45);
        Engine.log(state, 'bad', s.name + ' har store problemer og tar ikke imot bestillinger de neste 45 dagene.' +
          (state.supply.supplierId === s.id ? ' Velg en annen leverandør!' : ''));
      }
    },

    {
      id: 'fx-shock', weight: 0.7,
      when: function (state) { return state.subsidiaries.some(function (s) { return s.market !== 'norge'; }); },
      run: function (state, rand) {
        var abroad = state.subsidiaries.filter(function (s) { return s.market !== 'norge'; });
        var m = World.market(abroad[Math.floor(rand() * abroad.length)].market);
        var up = rand() < 0.4;
        state.fx[m.id] = Math.max(0.6, Math.min(1.4, World.fx(state, m.id) * (up ? 1.12 : 0.85)));
        Engine.log(state, up ? 'good' : 'bad', 'Valutauro: ' + m.currency + ' ' + (up ? 'styrket seg 12 %' : 'falt 15 %') +
          ' mot kronen. Det påvirker alt du tjener i ' + m.name + '.');
      }
    },
    {
      id: 'market-swing', weight: 0.7,
      when: function (state) { return state.subsidiaries.length > 0; },
      run: function (state, rand) {
        var sub = state.subsidiaries[Math.floor(rand() * state.subsidiaries.length)];
        var m = World.market(sub.market);
        var good = rand() < 0.5;
        state.marketModifiers[m.id] = { mult: good ? 1.25 : 0.7, days: 45, label: good ? 'Høykonjunktur' : 'Politisk uro' };
        Engine.log(state, good ? 'good' : 'bad', good
          ? 'Høykonjunktur i ' + m.name + '! Alle selskapene dine der går 25 % bedre i 45 dager.'
          : 'Politisk uro i ' + m.name + '. Selskapene dine der får 30 % mindre omsetning i 45 dager.');
      }
    },

    {
      id: 'leader-scandal', weight: 0.5,
      when: function (state) { var o = state.person.possessions; return o.yacht || o.sportsbil || o.privatfly || o.oy; },
      run: function (state) {
        Personal.changeRep(state, -8);
        Engine.log(state, 'bad', 'Avisene har bilder av deg i luksus mens ' + state.business.name + ' sliter med lønnsomheten. Omdømmet ditt som leder faller.');
      }
    },
    {
      id: 'health-scare', weight: 0.5,
      when: function (state) { return Personal.age(state) > 45 && state.person.stress > 60; },
      run: function (state) {
        state.person.health = Math.max(0, state.person.health - 15);
        Engine.log(state, 'bad', 'Legen advarer: stresset går ut over helsa di. Ta ferie eller jobb mindre!');
      }
    },
    {
      id: 'interview', weight: 0.6,
      when: function (state) { return state.day > 200; },
      run: function (state) {
        var good = state.person.leaderRep >= 50;
        Personal.changeRep(state, good ? 4 : -3);
        Engine.log(state, good ? 'good' : 'bad', good
          ? 'Du ble intervjuet i næringslivsavisen og fikk mye skryt for lederstilen din.'
          : 'Et kritisk portrettintervju i avisen fikk deg til å framstå som arrogant.');
      }
    },

    // ---- Hendelser der du må velge ----
    {
      id: 'scandal', weight: 0.8,
      when: function (state) { return state.employees.length > 0; },
      run: function (state, rand) {
        var e = randomEmployee(state, rand);
        Engine.addDecision(state, 'scandal', {
          title: 'Pinlig innlegg',
          text: e.name + ' la ut et frekt innlegg om kunder på sosiale medier, og folk har begynt å dele det. Hva gjør du?',
          choices: [
            { id: 'apologize', label: 'Beklag offentlig', hint: 'Litt dårligere omdømme' },
            { id: 'fire', label: 'Si opp ' + e.name.split(' ')[0], hint: 'Omdømmet berges, men du mister en ansatt' },
            { id: 'ignore', label: 'Ignorer det', hint: 'Kan gå over av seg selv – eller eksplodere' }
          ],
          data: { employeeId: e.id }
        });
      },
      resolve: function (state, choice, data, rand) {
        if (choice === 'apologize') {
          Marketing.changeReputation(state, -3);
          Engine.log(state, 'info', 'Du beklaget. De fleste godtok unnskyldningen.');
        } else if (choice === 'fire') {
          Staff.fire(state, data.employeeId);
        } else if (rand() < 0.5) {
          Marketing.changeReputation(state, -15);
          Engine.log(state, 'bad', 'Saken eksploderte i lokalavisen. Omdømmet fikk en kraftig smell.');
        } else {
          Engine.log(state, 'good', 'Saken døde ut av seg selv. Flaks!');
        }
      }
    },
    {
      id: 'supplier-deal', weight: 0.8,
      when: function (state) { return state.money >= 8000; },
      run: function (state) {
        Engine.addDecision(state, 'supplier-deal', {
          title: 'Tilbud fra leverandør',
          text: 'En ny leverandør tilbyr 25 % lavere priser på råvarer i 60 dager hvis du betaler ' + fmt(8000) + ' på forskudd.',
          choices: [
            { id: 'accept', label: 'Betal ' + fmt(8000), hint: '−25 % varekostnad i 60 dager' },
            { id: 'decline', label: 'Nei takk' }
          ],
          data: {}
        });
      },
      resolve: function (state, choice) {
        if (choice !== 'accept') return;
        if (state.money < 8000) { Engine.log(state, 'warn', 'Du hadde ikke lenger råd til avtalen.'); return; }
        state.money -= 8000;
        state.month.cost += 8000;
        state.totals.cost += 8000;
        addModifier(state, 'Leverandøravtale', { days: 60, costMult: 0.75, good: true });
        Engine.log(state, 'good', 'Leverandøravtalen er signert. (−25 % varekostnad i 60 dager)');
      }
    },
    {
      id: 'new-machine', weight: 0.7, minDay: 30,
      when: function (state) { return !state.upgrades.machine && state.money >= 15000; },
      run: function (state) {
        var what = isCafe(state) ? 'en ny espressomaskin med dobbel bryggegruppe' : 'en industrisymaskin';
        Engine.addDecision(state, 'new-machine', {
          title: 'Ny teknologi',
          text: 'Du kan kjøpe ' + what + ' for ' + fmt(15000) + '. Den gjør produksjonen 25 % raskere for alltid.',
          choices: [
            { id: 'buy', label: 'Kjøp for ' + fmt(15000), hint: '+25 % produksjon per time' },
            { id: 'decline', label: 'Ikke nå' }
          ],
          data: {}
        });
      },
      resolve: function (state, choice) {
        if (choice !== 'buy') return;
        if (state.money < 15000) { Engine.log(state, 'warn', 'Du hadde ikke lenger råd til maskinen.'); return; }
        state.money -= 15000;
        state.upgrades.machine = true;
        state.upgrades.productivity *= 1.25;
        Engine.log(state, 'good', 'Den nye maskinen er på plass. Produksjonen går 25 % raskere.');
      }
    }
  ];

  function byId(id) { return EVENTS.find(function (e) { return e.id === id; }); }

  function tick(state, rand) {
    state.modifiers.forEach(function (m) { m.daysLeft -= 1; });
    state.modifiers = state.modifiers.filter(function (m) { return m.daysLeft > 0; });

    var c = Config.events;
    if (state.day < c.firstDay || state.day - state.lastEventDay < c.minDaysBetween) return;
    if (rand() >= c.chancePerDay) return;

    var possible = EVENTS.filter(function (e) {
      return (!e.minDay || state.day >= e.minDay) && (!e.when || e.when(state));
    });
    var total = possible.reduce(function (s, e) { return s + e.weight; }, 0);
    var r = rand() * total;
    for (var i = 0; i < possible.length; i++) {
      r -= possible[i].weight;
      if (r <= 0) {
        possible[i].run(state, rand);
        state.lastEventDay = state.day;
        return;
      }
    }
  }

  function demandMult(state) {
    return state.modifiers.reduce(function (m, x) { return m * x.demandMult; }, 1);
  }

  function costMult(state) {
    return state.modifiers.reduce(function (m, x) { return m * x.costMult; }, 1);
  }

  function resolve(state, decision, choiceId, rand) {
    rand = rand || Math.random;
    if (decision.type === 'headhunt') return Staff.resolveHeadhunt(state, choiceId, decision.data);
    if (decision.type === 'takeover') return Competitors.resolveTakeover(state, choiceId, decision.data);
    if (decision.type === 'greedy-director') return Group.resolveGreedy(state, choiceId, decision.data);
    if (decision.type === 'shareholders') return Stock.resolveShareholders(state, choiceId, decision.data);
    if (decision.type === 'partner') return Personal.resolvePartner(state, choiceId, decision.data);
    if (decision.type === 'succession') return Personal.resolveSuccession(state, choiceId, decision.data);
    var ev = byId(decision.type);
    if (ev && ev.resolve) ev.resolve(state, choiceId, decision.data, rand);
  }

  // Brukes til testing: utløs en bestemt hendelse.
  function trigger(state, id, rand) {
    var ev = byId(id);
    if (ev) ev.run(state, rand || Math.random);
  }

  return { tick: tick, demandMult: demandMult, costMult: costMult, resolve: resolve, trigger: trigger, EVENTS: EVENTS };
})();
