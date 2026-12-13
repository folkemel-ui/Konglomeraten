// Tilfeldige hendelser og midlertidige effekter (modifikatorer).
// En hendelse kan gi en effekt med en gang, eller be spilleren om et valg (en «beslutning»).
var Events = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };

  function isCafe(state) { return state.industry === 'kaffebar'; }
  function isClothes(state) { return state.industry === 'klesmerke'; }
  function texts(state) { return Engine.industry(state).texts || {}; }

  function addModifier(state, label, opts) {
    state.modifiers.push({
      id: state.nextId++, label: label, daysLeft: opts.days,
      demandMult: opts.demandMult || 1, costMult: opts.costMult || 1, good: !!opts.good
    });
  }

  function month(state) { return Engine.calendar(state.day).month; }
  function isWinter(state) { var m = month(state); return m <= 2 || m >= 9; }
  function isSummer(state) { var m = month(state); return m >= 5 && m <= 7; }

  // Størrelse på bøter og forlik: følger omsetningen, men minst et grunnbeløp.
  function scaled(state, min, shareOfMonth) {
    // Fase 121: salget i hjemmebedriften (Engine.homeSales), ikke all omsetning med datterselskaper og flyselskap.
    var last = state.monthHistory[state.monthHistory.length - 1];
    var monthly = Math.max(Engine.homeSales(state.month), Engine.homeSales(last));
    return Math.max(min, Math.round(monthly * shareOfMonth / 1000) * 1000);
  }

  // ---------- Hendelser som henger sammen over tid ----------
  // En hendelse kan legge en oppfølging i state.pendingEvents, som kjøres en bestemt dag.

  function schedule(state, id, inDays, data) {
    state.pendingEvents.push({ id: id, day: state.day + inDays, data: data || {} });
  }

  function hasPending(state, id) {
    return state.pendingEvents.some(function (p) { return p.id === id; }) ||
      state.decisions.some(function (d) { return d.type === id; });
  }

  var FOLLOWUPS = {
    // Rettssaken avgjøres
    'court-verdict': function (state, data, rand) {
      var chance = 0.45 + (Engine.adminOk(state) ? 0.15 : 0) + (state.reputation - 50) / 200;
      if (rand() < chance) {
        Marketing.changeReputation(state, 4);
        Insurance.damage(state, 'liability', 'Advokat (rettssak)', data.lawyer, 14);
        Engine.log(state, 'good', '⚖️ Du vant rettssaken! Advokaten koster ' + fmt(data.lawyer) + ', men omdømmet ditt styrket seg.');
      } else {
        var total = data.claim * 2 + data.lawyer;
        Insurance.damage(state, 'liability', 'Erstatning og saksomkostninger', total, 14);
        Marketing.changeReputation(state, -10);
        Engine.log(state, 'bad', '⚖️ Du tapte rettssaken. Erstatning og saksomkostninger: ' + fmt(total) + '. Avisene skrev om saken.');
      }
    },
    // Storkunden vurderer samarbeidet
    'big-customer-review': function (state, data) {
      var ok = state.reputation >= 50 && Engine.adminOk(state) && Supply.daysLeft(state) >= 1;
      if (ok) {
        addModifier(state, 'Storkunde (fornyet)', { days: 90, demandMult: 1 + data.boost, good: true });
        Marketing.changeReputation(state, 3);
        Engine.log(state, 'good', '🤝 ' + data.name + ' er fornøyd og fornyer avtalen i 90 dager til!');
      } else {
        Marketing.changeReputation(state, -5);
        Engine.log(state, 'bad', '🤝 ' + data.name + ' er misfornøyd med leveransene og avslutter samarbeidet. Ryktet sprer seg.');
      }
    },
    // Skatteetaten kommer tilbake
    'audit-followup': function (state) {
      if (Engine.adminOk(state)) {
        Engine.log(state, 'good', 'Skatteetaten kom tilbake for å sjekke. Nå var papirene i orden.');
      } else {
        var fine = scaled(state, 15000, 0.1);
        Engine.addBill(state, 'other', 'Tilleggsbot fra Skatteetaten', fine, state.day + 14);
        Marketing.changeReputation(state, -5);
        Engine.log(state, 'bad', 'Skatteetaten kom tilbake, og papirene var fortsatt i rot. Tilleggsbot: ' + fmt(fine) + '.');
      }
    }
  };

  function runPending(state, rand) {
    var due = state.pendingEvents.filter(function (p) { return p.day <= state.day; });
    if (!due.length) return;
    state.pendingEvents = state.pendingEvents.filter(function (p) { return p.day > state.day; });
    due.forEach(function (p) { if (FOLLOWUPS[p.id]) FOLLOWUPS[p.id](state, p.data, rand); });
  }

  function randomEmployee(state, rand) {
    return state.employees[Math.floor(rand() * state.employees.length)];
  }

  // Vær som påvirker kundene i 7 dager (tekst og effekt fra bransjens texts.winter / texts.summer).
  function weatherEvent(state, w) {
    if (!w) return;   // utløst fra utviklerpanelet i en bransje uten dette været
    var pct = Math.round((w.mult - 1) * 100);
    addModifier(state, w.label, { days: 7, demandMult: w.mult, good: w.mult > 1 });
    Engine.log(state, w.mult > 1 ? 'good' : 'bad', w.text + ' (' + (pct > 0 ? '+' : '−') + Math.abs(pct) + ' % kunder i 7 dager)');
  }

  // weight = hvor ofte; when = betingelse; run = hva som skjer.
  var EVENTS = [
    {
      id: 'weather', weight: 2,
      when: function (state) { return isWinter(state) && !!texts(state).winter; },
      run: function (state) { weatherEvent(state, texts(state).winter); }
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
        Engine.log(state, 'bad', texts(state).rawPrices + ' har steget kraftig. (+20 % varekostnad i 30 dager)');
      }
    },
    {
      id: 'repair', weight: 1.2,
      run: function (state) {
        var amount = Insurance.repairCost(state);   // fase 120: større bedrift, dyrere reparasjon
        Insurance.damage(state, 'property', texts(state).repairBill, amount, 7);   // fase 30: forsikring
        Engine.log(state, 'bad', texts(state).repairLog +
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
          schedule(state, 'audit-followup', 60);
          Engine.log(state, 'bad', 'Skatteetaten var på kontroll og fant rot i papirene. Bot på ' + fmt(5000) + '. De kommer tilbake om 60 dager.');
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
        var storm = Insurance.stormCost(state);
        Insurance.damage(state, 'property', 'Stormskader', storm, 14);
        addModifier(state, 'Etter stormen', { days: 5, demandMult: 0.7 });
        Engine.log(state, 'bad', 'En kraftig storm skadet lokalet. Reparasjon ' + fmt(storm) + ', og færre kunder i 5 dager.', 'crisis');
      }
    },
    {
      id: 'financial-crisis', weight: 0.25, minDay: 120,
      when: function (state) { return !state.modifiers.some(function (m) { return m.label === 'Finanskrise'; }); },
      run: function (state) {
        addModifier(state, 'Finanskrise', { days: 60, demandMult: 0.75 });
        Engine.log(state, 'bad', 'Finanskrise! Folk holder på pengene. (−25 % kunder i 60 dager)', 'crisis');
      }
    },
    {
      id: 'pandemic', weight: 0.12, minDay: 200,
      when: function (state) { return !state.modifiers.some(function (m) { return m.label === 'Pandemi'; }); },
      run: function (state) {
        addModifier(state, 'Pandemi', { days: 30, demandMult: 0.6 });
        Engine.log(state, 'bad', 'Et virus sprer seg, og folk holder seg hjemme. (−40 % kunder i 30 dager)', 'crisis');
      }
    },

    {
      id: 'port-strike', weight: 0.8,
      when: function (state) { return state.supply.orders.length > 0; },
      run: function (state) {
        Supply.delayAll(state, 5);
        Engine.log(state, 'bad', 'Streik blant sjåførene! Alle leveranser på vei til deg blir 5 dager forsinket.', 'crisis');
      }
    },
    {
      id: 'supplier-bankrupt', weight: 0.4, minDay: 60,
      // Leverandører du eier selv, går ikke konkurs.
      when: function (state) { return Supply.list(state).some(function (s) { return !Supply.owns(state, s.id); }); },
      run: function (state, rand) {
        var list = Supply.list(state).filter(function (s) { return !Supply.owns(state, s.id); });
        var s = list[Math.floor(rand() * list.length)];
        Supply.makeUnavailable(state, s.id, 45);
        Engine.log(state, 'bad', s.name + ' tar ikke imot bestillinger på 45 dager.' +
          (state.supply.supplierId === s.id ? ' Velg en annen leverandør.' : ''));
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

    // ---- Bransje og sesong ----
    {
      id: 'heatwave', weight: 1.2,
      when: function (state) { return isSummer(state) && !!texts(state).summer; },
      run: function (state) { weatherEvent(state, texts(state).summer); }
    },
    {
      id: 'barista-champion', weight: 0.6,
      when: function (state) { return isCafe(state) && state.employees.some(function (e) { return e.skill >= 4; }); },
      run: function (state) {
        var e = state.employees.filter(function (x) { return x.skill >= 4; })[0];
        addModifier(state, 'Baristamester', { days: 30, demandMult: 1.15, good: true });
        Marketing.changeReputation(state, 6);
        if (e) e.motivation = Math.min(100, e.motivation + 15);
        Engine.log(state, 'good', (e ? e.name : 'Baristaen din') + ' vant NM i barista! (+15 % kunder i 30 dager og bedre omdømme)');
      }
    },
    {
      id: 'viral-design', weight: 0.8,
      when: function (state) { return !!texts(state).viral; },
      run: function (state) {
        var v = texts(state).viral || { label: 'Viral omtale', text: 'Bedriften din gikk viralt på sosiale medier!' };
        addModifier(state, v.label, { days: 14, demandMult: 1.5, good: true });
        state.brand = Math.min(100, state.brand + 5);
        Engine.log(state, 'good', v.text + ' (+50 % kunder i 14 dager)');
      }
    },
    {
      id: 'counterfeit', weight: 0.6, minDay: 90,
      when: function (state) { return isClothes(state) && state.brand >= 20 && !hasPending(state, 'counterfeit'); },
      run: function (state) {
        var cost = scaled(state, 20000, 0.15);
        Engine.addDecision(state, 'counterfeit', {
          title: 'Kopivarer',
          text: 'Noen selger billige kopier av klærne dine på nett. Kundene blir forvirret.',
          choices: [
            { id: 'sue', label: 'Gå til sak (' + fmt(cost) + ')', hint: 'Stopper kopiene, sannsynligvis' },
            { id: 'ignore', label: 'La det være', hint: '−15 % kunder i 30 dager' }
          ],
          data: { cost: cost }
        });
      },
      resolve: function (state, choice, data, rand) {
        if (choice === 'sue') {
          Engine.addBill(state, 'other', 'Advokat (kopivarer)', data.cost, state.day + 14);
          if (rand() < 0.75) {
            state.brand = Math.min(100, state.brand + 5);
            Engine.log(state, 'good', 'Kopiene er tatt ned, og saken ga merkevaren din god omtale.');
          } else {
            addModifier(state, 'Kopivarer', { days: 30, demandMult: 0.85 });
            Engine.log(state, 'bad', 'Kopistene holder til i utlandet og kan ikke stoppes. (−15 % kunder i 30 dager)');
          }
        } else {
          addModifier(state, 'Kopivarer', { days: 30, demandMult: 0.85 });
          Engine.log(state, 'info', 'Du lot kopiene være. (−15 % kunder i 30 dager)');
        }
      }
    },

    // ---- Hendelser der du må velge ----
    {
      id: 'lawsuit', weight: 0.5, minDay: 60,
      when: function (state) { return !hasPending(state, 'lawsuit') && !hasPending(state, 'court-verdict'); },
      run: function (state) {
        var claim = scaled(state, 15000, 0.15);
        var settle = Math.round(claim * 0.6 / 1000) * 1000;
        var lawyer = Math.round(claim * 0.3 / 1000) * 1000;
        Engine.addDecision(state, 'lawsuit', {
          title: 'Du blir saksøkt',
          text: texts(state).complaint +
            ' og krever ' + fmt(claim) + ' i erstatning.',
          choices: [
            { id: 'settle', label: 'Inngå forlik (' + fmt(settle) + ')', hint: 'Saken er over med en gang' },
            { id: 'fight', label: 'Gå til retten', hint: 'Dom om 30–60 dager. Vinner du, styrkes omdømmet. Taper du, blir det dyrt. Orden i papirene og godt omdømme hjelper.' }
          ],
          data: { claim: claim, settle: settle, lawyer: lawyer }
        });
      },
      resolve: function (state, choice, data, rand) {
        if (choice === 'settle') {
          Insurance.damage(state, 'liability', 'Forlik', data.settle, 14);
          Engine.log(state, 'info', 'Du inngikk forlik. Saken er ute av verden.');
        } else {
          var days = 30 + Math.floor(rand() * 31);
          schedule(state, 'court-verdict', days, data);
          Engine.log(state, 'info', '⚖️ Saken går til retten. Dom ventes om ' + days + ' dager.');
        }
      }
    },
    {
      id: 'big-customer', weight: 0.6, minDay: 90,
      when: function (state) { return state.reputation >= 45 && !hasPending(state, 'big-customer') && !hasPending(state, 'big-customer-review'); },
      run: function (state, rand) {
        var names = texts(state).bigClients;
        var name = names[Math.floor(rand() * names.length)];
        Engine.addDecision(state, 'big-customer', {
          title: 'Storkunde',
          text: name + ' vil kjøpe fast fra deg (+40 % kunder i 60 dager) hvis du gir 15 % rabatt i perioden. ' +
            'Er de fornøyde etterpå, fortsetter de. Da må leveransene og papirene være i orden.',
          choices: [
            { id: 'yes', label: 'Ta oppdraget', hint: 'Mer salg, lavere margin. Sørg for nok råvarer!' },
            { id: 'no', label: 'Nei takk' }
          ],
          data: { name: name, boost: 0.4 }
        });
      },
      resolve: function (state, choice, data) {
        if (choice !== 'yes') { Engine.log(state, 'info', 'Du takket nei til ' + data.name + '.'); return; }
        // Rabatten regnes som høyere varekostnad: 15 % av prisen på hver enhet.
        var extra = 0.15 * state.business.price / Math.max(1, Supply.unitCost(state));
        addModifier(state, 'Storkunde: ' + data.name, { days: 60, demandMult: 1 + data.boost, costMult: 1 + extra, good: true });
        schedule(state, 'big-customer-review', 60, data);
        Engine.log(state, 'good', '🤝 Avtale med ' + data.name + '! Mer å gjøre de neste 60 dagene.');
      }
    },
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
            { id: 'ignore', label: 'Ignorer det', hint: 'Kan gå over av seg selv, eller eksplodere' }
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
          Engine.log(state, 'bad', 'Saken eksploderte i lokalavisen. Omdømmet fikk en kraftig smell.', 'crisis');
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
            { id: 'accept', label: 'Betal ' + fmt(8000), hint: '−25 % varekostnad i 60 dager · ' + dealEstimate(state, 0.25, 60, 8000) },
            { id: 'decline', label: 'Nei takk' }
          ],
          data: {}
        });
      },
      resolve: function (state, choice) {
        if (choice !== 'accept') return;
        if (state.money < 8000) { Engine.log(state, 'warn', 'Du hadde ikke lenger råd til avtalen.'); return; }
        state.money -= 8000;
        Engine.addCost(state, 8000, 'annet');
        addModifier(state, 'Leverandøravtale', { days: 60, costMult: 0.75, good: true });
        Engine.log(state, 'good', 'Leverandøravtalen er signert. (−25 % varekostnad i 60 dager)');
      }
    },
    {
      id: 'new-machine', weight: 0.7, minDay: 30,
      when: function (state) { return !state.upgrades.machine && state.money >= 15000; },
      run: function (state) {
        var what = texts(state).machine;
        Engine.addDecision(state, 'new-machine', {
          title: 'Ny teknologi',
          text: 'Du kan kjøpe ' + what + ' for ' + fmt(15000) + '. Da går produksjonen 25 % raskere for alltid.',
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
        Engine.log(state, 'good', 'Investeringen er på plass: ' + (texts(state).machine || 'ny maskin').replace(/^(en|et) (ny|nytt) /, '') + '. Produksjonen går 25 % raskere.');
      }
    }
  ];

  // Fase 51: hva en rabatt på varekostnaden gir, med produksjonen du har nå (dager × daglig bruk × enhetspris × rabatt).
  function dealSaving(state, cut, days) {
    return Math.round(Supply.dailyUse(state) * Supply.unitCost(state) * cut * days / 100) * 100;
  }
  function dealEstimate(state, cut, days, cost) {
    var save = dealSaving(state, cut, days);
    return 'sparer ca. ' + fmt(save) + (save > cost ? ' (' + fmt(save - cost) + ' mer enn du betaler)' : ', mindre enn du betaler');
  }

  function byId(id) { return EVENTS.find(function (e) { return e.id === id; }); }

  // Fase 62: hvor mange ganger i året en hendelse ventes, ut fra sjansen per dag, pausen mellom hendelser og vekten
  // blant hendelsene som kan skje nå (minDay ses bort fra – det gjelder bare starten).
  function perYear(state, id) {
    var c = Config.events, e = byId(id);
    if (!e) return 0;
    var possible = EVENTS.filter(function (x) { return x === e || !x.when || x.when(state); });
    var total = possible.reduce(function (s, x) { return s + x.weight; }, 0);
    var perYearAll = 360 / (Math.max(0, c.minDaysBetween - 1) + 1 / c.chancePerDay);
    return total > 0 ? perYearAll * e.weight / total : 0;
  }

  function tick(state, rand) {
    state.modifiers.forEach(function (m) { m.daysLeft -= 1; });
    state.modifiers = state.modifiers.filter(function (m) { return m.daysLeft > 0; });
    runPending(state, rand);

    // Faste dager i kalenderen
    var special = Engine.calendarDay(state);
    if (special && special !== Engine.calendarDay(state, state.day - 1)) {
      Engine.log(state, special.mult >= 1 ? 'good' : 'info', '📅 ' + special.label + (special.mult >= 1
        ? ': flere kunder enn vanlig (+' + Math.round((special.mult - 1) * 100) + ' %). Har du nok på lager?'
        : ': roligere dager (−' + Math.round((1 - special.mult) * 100) + ' % kunder).'));
    }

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
    if (decision.type === 'football-coach') return Football.resolveCoach(state, choiceId);   // fase 33
    if (decision.type === 'rival-counter') return Rivals.resolveCounter(state, choiceId, decision.data);   // fase 98
    if (decision.type === 'rival-knight') return Rivals.resolveKnight(state, choiceId, decision.data);
    if (decision.type === 'city-delay' || decision.type === 'city-overrun') return NewCity.resolve(state, decision.type, choiceId, decision.data);   // fase 104
    var ev = byId(decision.type);
    if (ev && ev.resolve) ev.resolve(state, choiceId, decision.data, rand);
  }

  // Brukes til testing: utløs en bestemt hendelse.
  function trigger(state, id, rand) {
    var ev = byId(id);
    if (ev) ev.run(state, rand || Math.random);
  }

  return { tick: tick, demandMult: demandMult, costMult: costMult, dealSaving: dealSaving, resolve: resolve, trigger: trigger, EVENTS: EVENTS,
    addModifier: addModifier, schedule: schedule, FOLLOWUPS: FOLLOWUPS, perYear: perYear, scaled: scaled };
})();
// Fase 144: faktorene modulen melder inn (Engine.addFactor)
Engine.addFactor('demand', 'events', Events.demandMult, { order: 80, label: 'Hendelser' });
Engine.addFactor('homeCost', 'events', Events.costMult, { order: 10, label: 'Hendelser' });
