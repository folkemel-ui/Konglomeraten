// Personlig liv og arv: alder, stress, helse, omdømme som leder, privat formue, eiendeler, familie og etterfølger.
var Personal = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.person; }

  var FIRST = ['Ada', 'Ali', 'Amira', 'Aksel', 'Billie', 'Eli', 'Emil', 'Frida', 'Iben', 'Isak', 'Jonas', 'Kaia', 'Leo',
    'Liv', 'Mio', 'Nora', 'Noah', 'Oda', 'Oliver', 'Sam', 'Selma', 'Sigurd', 'Tiril', 'Theo', 'Vilja', 'Yasmin'];

  function pick(arr, rand) { return arr[Math.floor(rand() * arr.length)]; }

  function newPerson(name, day) {
    return {
      name: (name || '').trim() || cfg().defaultName,
      startAge: cfg().startAge, startDay: day, talent: 3,
      stress: 10, health: 100, leaderRep: 50, salary: 0,
      vacationDays: 0, burnout: false, possessions: {}, partner: null, children: [],
      generation: 1, dead: false, retireHinted: false, lastBirthday: 0
    };
  }

  function p(state) { return state.person; }

  function age(state) {
    var pr = p(state);
    return pr.startAge + (state.day - pr.startDay) / cfg().daysPerYear;
  }

  function childAge(state, c) { return (state.day - c.birthDay) / cfg().daysPerYear; }

  function adultChildren(state) {
    return p(state).children.filter(function (c) { return childAge(state, c) >= cfg().adultAge; });
  }

  function onVacation(state) { return p(state).vacationDays > 0; }

  // Hvor mye du får gjort per time: talent og stress betyr noe, og på ferie gjør du ingenting.
  function efficiency(state) {
    var pr = p(state);
    if (pr.vacationDays > 0) return 0;
    return (0.7 + 0.1 * pr.talent) * (1 - Math.max(0, pr.stress - 50) / 100);
  }

  function workload(state) {
    var used = Engine.hoursUsed(state) + Group.manualHours(state) * Group.manualCount(state);
    return used / Config.hoursPerDay;
  }

  function crises(state) {
    var n = Math.min(3, state.bills.filter(function (b) { return b.overdue; }).length);
    if (!Engine.adminOk(state)) n += 1;
    if (state.stock.listed && state.stock.pressure >= 2) n += 1;
    return n;
  }

  function possessionList(state) {
    return Config.possessions.filter(function (x) { return p(state).possessions[x.id]; });
  }

  function relief(state) {
    // Samleobjektene (fase 18) gir også litt ro.
    return possessionList(state).reduce(function (s, x) { return s + x.relief; }, 0) + Collect.relief(state);
  }

  function prestige(state) {
    return possessionList(state).reduce(function (s, x) { return s + x.prestige; }, 0) + Collect.prestige(state) + Football.prestige(state) + Society.prestige(state) + Airline.prestige(state) + NewCity.prestige(state);   // fase 74: flyselskapet, fase 105: den nye byen
  }

  // Stress per dag (positivt = mer stress). Brukes også av visningen.
  function stressChange(state) {
    var pr = p(state);
    if (pr.vacationDays > 0) return -cfg().vacationRelief;
    var d = (workload(state) - cfg().stressFrom) * cfg().workStress;
    d += crises(state) * cfg().crisisStress;
    d += Society.stress(state);   // fase 36
    d -= relief(state);
    d -= cfg().naturalRecovery;
    if (pr.partner && Engine.freeHours(state) >= 2) d -= 0.2;
    return d;
  }

  function possessionValue(state) {
    return possessionList(state).reduce(function (s, x) { return s + p(state).possessions[x.id].value; }, 0);
  }

  function netWorth(state) {
    var company = state.gameOverKind === 'sold' || state.gameOverKind === 'bankrupt' ? 0 : Engine.valuation(state) * state.ownership / 100;
    return state.personalWealth + possessionValue(state) + Investments.value(state) + company + Football.netWorth(state) + Rivals.stakesValue(state);   // fase 72: aksjer i rivalene
  }

  // Omdømmet ditt som leder påvirker selskapets omdømme og verdi.
  function repBonus(state) { return (p(state).leaderRep - 50) * 0.2 + perk(state, 'reputation'); }

  // Fase 22: varige fordeler fra eiendelene (Config.possessions[].perk). Summen av det du eier.
  function perk(state, key) {
    if (!state.person) return 0;
    return possessionList(state).reduce(function (s, x) { return s + (x.perk && x.perk[key] || 0); }, 0) + Society.perk(state, key);   // fase 36: samfunnsroller
  }
  function valuationFactor(state) { return 1 + (p(state).leaderRep - 50) / 250; }

  function changeRep(state, d) {
    p(state).leaderRep = Math.max(0, Math.min(100, p(state).leaderRep + d));
  }

  // ---------- Dag for dag ----------

  function tick(state, rand) {
    var pr = p(state);
    if (pr.dead) return;
    var c = cfg();
    // Helsa ved starten av dagen avgjør om du overlever – den skal ikke rekke å bedre seg først.
    var healthAtDawn = pr.health;

    // Lønn til deg (fra selskapet) og til barn som læres opp
    var salary = pr.salary / Config.monthLength;
    if (salary > 0 && state.money >= salary) {
      state.money -= salary;
      Engine.addCost(state, salary, 'lonn');
      Wallet.add(state, salary * (1 - c.incomeTax), 'lonn');
    }
    pr.children.forEach(function (ch) {
      if (!ch.trainee) return;
      var s = c.traineeSalary / Config.monthLength;
      state.money -= s;
      Engine.addCost(state, s, 'lonn');
    });

    // Eiendeler: vedlikehold, verdiøkning
    possessionList(state).forEach(function (x) {
      var own = pr.possessions[x.id];
      Wallet.spend(state, x.price * x.upkeep / Config.monthLength, 'eiendeler');
      if (x.appreciation) own.value *= 1 + x.appreciation / c.daysPerYear;
    });
    if (state.personalWealth < 0 && possessionList(state).length) {
      var cheapest = possessionList(state).sort(function (a, b) { return a.price - b.price; })[0];
      Engine.log(state, 'bad', 'Du hadde ikke råd til vedlikeholdet og måtte selge ' + cheapest.label.toLowerCase() + '.');
      sell(state, cheapest.id);
    }

    // Stress og ferie
    pr.stress = Math.max(0, Math.min(100, pr.stress + stressChange(state)));
    if (pr.vacationDays > 0) {
      pr.vacationDays -= 1;
      if (pr.vacationDays === 0) {
        Engine.log(state, 'info', pr.burnout ? 'Tilbake etter sykmeldingen.' : 'Tilbake fra ferie.');
        pr.burnout = false;
      }
      if (pr.partner) pr.partner.happiness = Math.min(100, pr.partner.happiness + 1);
    } else if (pr.stress >= 100) {
      pr.burnout = true;
      pr.vacationDays = c.burnoutDays;
      pr.health = Math.max(0, pr.health - 5);
      changeRep(state, -5);
      Engine.log(state, 'bad', 'Du gikk på en smell og er sykmeldt i ' + c.burnoutDays + ' dager. Ingen leder bedriften mens du er borte.');
    }

    // Helse
    var a = age(state);
    if (pr.stress > 80) pr.health -= 0.03 * (pr.stress - 80) / 20;
    if (a > 60) pr.health -= (a - 60) * 0.0015;
    if (pr.stress < 40 && a < 60) pr.health += 0.03;
    pr.health = Math.max(0, Math.min(100, pr.health));
    if (pr.health < 30 && !pr.healthWarned) {
      pr.healthWarned = true;
      Engine.log(state, 'bad', '⚠️ Helsa di er dårlig (' + Math.round(pr.health) + '/100). Mindre stress og ferie hjelper. Ellers kan det gå galt.');
    } else if (pr.health > 50) {
      pr.healthWarned = false;
    }

    // Omdømme som leder glir mot 50 + prestisje
    pr.leaderRep += (50 + prestige(state) * 2 - pr.leaderRep) * 0.002;

    // Familie
    if (pr.partner) {
      var free = Engine.freeHours(state);
      if (pr.vacationDays === 0) pr.partner.happiness += free >= 2 ? 0.1 : -0.15;
      pr.partner.happiness = Math.max(0, Math.min(100, pr.partner.happiness));
    }
    if (state.day % Config.monthLength === 0) monthly(state, rand);

    // Bursdager
    var whole = Math.floor(a);
    if (whole > pr.lastBirthday) {
      pr.lastBirthday = whole;
      if (whole % 10 === 0) Engine.log(state, 'info', '🎂 Du fyller ' + whole + ' år!');
      if (whole >= c.retireAge && !pr.retireHinted) {
        pr.retireHinted = true;
        Engine.log(state, 'info', 'Du kan nå pensjonere deg og overlate selskapet til en etterfølger (se «Privatliv»).');
      }
      pr.children.forEach(function (ch) {
        if (Math.floor(childAge(state, ch)) === c.adultAge) {
          Engine.log(state, 'good', ch.name + ' er blitt voksen og kan læres opp i bedriften.');
        }
      });
    }

    // Død
    var risk = 0;
    if (a >= c.deathStartAge) risk = Math.pow(a - c.deathStartAge, 2) * 0.000005 * (2 - pr.health / 100);
    if (pr.health <= 0 || healthAtDawn <= 0) risk = 1;
    if (rand() < risk) die(state);
  }

  function monthly(state, rand) {
    var pr = p(state);
    var a = age(state);
    if (!pr.partner && a >= 22 && a <= 50 && rand() < 0.07 && !pending(state, 'partner')) {
      var name = pick(FIRST, rand);
      Engine.addDecision(state, 'partner', {
        title: 'Kjærlighet?',
        text: 'Du har møtt ' + name + ' på et seminar, og dere har det fint sammen. Men et forhold krever tid.',
        choices: [
          { id: 'yes', label: 'Satse på forholdet', hint: 'Mindre stress når du har fritid, men ' + name + ' blir lei seg hvis du jobber hele tiden' },
          { id: 'no', label: 'Fokusere på jobben' }
        ],
        data: { name: name }
      });
    }
    if (pr.partner) {
      if (pr.partner.happiness < 15 && rand() < 0.3) divorce(state);
      else if (a >= 24 && a <= 45 && pr.children.length < cfg().maxChildren && rand() < 0.05) {
        var child = {
          id: state.nextId++, name: pick(FIRST, rand) + ' ' + surname(pr.name), birthDay: state.day,
          talent: Math.max(1, Math.min(5, Math.round(1 + rand() * 2 + rand() * 2))), trainee: false,
          interest: pick(Object.keys(Config.sectors), rand),
          trait: pick(Object.keys(Config.childTraits), rand)
        };
        pr.children.push(child);
        Engine.log(state, 'good', '👶 Du og ' + pr.partner.name + ' har fått et barn: ' + child.name.split(' ')[0] + '!');
        Timeline.add(state, '👶', child.name + ' ble født.');
      }
    }
    // Barn i lære blir flinkere (raskere for de ambisiøse)
    pr.children.forEach(function (ch) {
      if (ch.trainee) ch.talent = Math.min(5, ch.talent + traitOf(ch).trainGrowth);
    });
    Investments.monthly(state, rand);
    if (typeof Steward !== 'undefined') Steward.giveMonthly(state);   // fase 95: fast gave fra forvalteren
    if (rand() < Config.lifeEventChance) lifeEvent(state, rand);
  }

  function traitOf(ch) { return Config.childTraits[ch.trait] || Config.childTraits.kreativ; }

  // ---------- Hendelser i privatlivet ----------
  // when = betingelse; run = hva som skjer. Velges tilfeldig blant de som passer.

  var LIFE_EVENTS = [
    { id: 'hytte-tur', when: function (s) { return own(s, 'hytte') && p(s).partner; },
      run: function (s) {
        p(s).stress = Math.max(0, p(s).stress - 15);
        p(s).partner.happiness = Math.min(100, p(s).partner.happiness + 10);
        Engine.log(s, 'good', '🏔️ En lang helg på hytta med familien. Du kommer hjem med ny energi (−15 stress).');
      } },
    { id: 'hytte-skade', when: function (s) { return own(s, 'hytte'); },
      run: function (s) {
        var cost = Math.round(p(s).possessions.hytte.value * 0.03);
        Wallet.spend(s, cost, 'eiendeler');
        Engine.log(s, 'bad', '🏔️ Snøtyngde knuste taket på hytta. Reparasjonen kostet ' + fmt(cost) + '.');
      } },
    { id: 'fartsbot', when: function (s) { return own(s, 'sportsbil'); },
      run: function (s) {
        Wallet.spend(s, 25000, 'familie');
        changeRep(s, -3);
        Engine.log(s, 'bad', '🏎️ Du ble tatt for å kjøre for fort i sportsbilen. Bot på ' + fmt(25000) + ', og det havnet i avisen.');
      } },
    { id: 'kunst-funn', when: function (s) { return own(s, 'kunst'); },
      run: function (s, rand) {
        var own2 = p(s).possessions.kunst;
        if (rand() < 0.6) {
          own2.value *= 1.2;
          Engine.log(s, 'good', '🖼️ En av kunstnerne i samlingen din ble verdensberømt. Samlingen er verdt 20 % mer.');
        } else {
          own2.value *= 0.75;
          Engine.log(s, 'bad', '🖼️ Et av maleriene viste seg å være en forfalskning. Samlingen er verdt 25 % mindre.');
        }
      } },
    { id: 'villa-middag', when: function (s) { return own(s, 'villa'); },
      run: function (s) {
        changeRep(s, 3);
        Engine.log(s, 'good', '🏡 Middagsselskapet i villaen ble et samtaleemne i næringslivet. Omdømmet ditt som leder steg.');
      } },
    { id: 'yacht-fest', when: function (s) { return own(s, 'yacht'); },
      run: function (s, rand) {
        if (rand() < 0.5) {
          changeRep(s, 4);
          Engine.log(s, 'good', '🛥️ Du inviterte viktige kunder på yachten. Det ga nye kontakter.');
        } else {
          changeRep(s, -5);
          Engine.log(s, 'bad', '🛥️ Bilder fra en vill fest på yachten din spres på nett.');
        }
      } },
    { id: 'bryllupsdag', when: function (s) { return p(s).partner && s.day - p(s).partner.sinceDay > 360; },
      run: function (s) {
        var pr = p(s);
        if (Engine.freeHours(s) >= 2) {
          pr.partner.happiness = Math.min(100, pr.partner.happiness + 10);
          Engine.log(s, 'good', '❤️ Du og ' + pr.partner.name + ' feiret jubileum. Det var godt å ha tid til hverandre.');
        } else {
          pr.partner.happiness = Math.max(0, pr.partner.happiness - 15);
          Engine.log(s, 'bad', '💔 Du glemte jubileet med ' + pr.partner.name + ' fordi du jobbet. Det falt ikke i god jord.');
        }
      } },
    // Barn i oppveksten, etter personlighet
    { id: 'barn-grunder', when: function (s) { return teens(s, 'ambisios').length; },
      run: function (s, rand) {
        var ch = pick(teens(s, 'ambisios'), rand);
        ch.talent = Math.min(5, ch.talent + 0.5);
        Engine.log(s, 'good', '🏆 ' + first(ch) + ' vant en gründerkonkurranse på skolen. Talentet vokser!');
      } },
    { id: 'barn-ide', when: function (s) { return teens(s, 'kreativ').length; },
      run: function (s, rand) {
        var ch = pick(teens(s, 'kreativ'), rand);
        s.brand = Math.min(100, s.brand + 5);
        Engine.log(s, 'good', '💡 ' + first(ch) + ' kom med en idé til ' + s.business.name + ' som kundene elsker (+5 merkevare).');
      } },
    { id: 'barn-skulk', when: function (s) { return teens(s, 'lat').length; },
      run: function (s, rand) {
        var ch = pick(teens(s, 'lat'), rand);
        if (Engine.freeHours(s) >= 2) {
          ch.talent = Math.min(5, ch.talent + 0.3);
          Engine.log(s, 'good', '📚 ' + first(ch) + ' slet på skolen, men du hadde tid til å hjelpe. Det går bedre nå.');
        } else {
          ch.talent = Math.max(1, ch.talent - 0.3);
          p(s).stress = Math.min(100, p(s).stress + 5);
          Engine.log(s, 'bad', '📚 ' + first(ch) + ' skulker skolen, og du har ikke tid til å følge opp. Frigjør litt tid til familien.');
        }
      } },
    { id: 'barn-elevrad', when: function (s) { return teens(s, 'sosial').length; },
      run: function (s, rand) {
        var ch = pick(teens(s, 'sosial'), rand);
        ch.talent = Math.min(5, ch.talent + 0.2);
        Engine.log(s, 'good', '🎤 ' + first(ch) + ' ble leder for elevrådet. Folk liker ' + first(ch) + '.');
      } }
  ];

  function own(state, id) { return !!p(state).possessions[id]; }
  function first(ch) { return ch.name.split(' ')[0]; }
  function teens(state, trait) {
    return p(state).children.filter(function (ch) {
      var a = childAge(state, ch);
      return ch.trait === trait && a >= 10 && a < cfg().adultAge;
    });
  }

  function lifeEvent(state, rand) {
    var possible = LIFE_EVENTS.filter(function (e) { return e.when(state); });
    if (!possible.length) return;
    pick(possible, rand).run(state, rand);
  }

  function triggerLifeEvent(state, id, rand) {
    var e = LIFE_EVENTS.find(function (x) { return x.id === id; });
    if (e) e.run(state, rand || Math.random);
  }

  function surname(name) {
    var parts = name.trim().split(/\s+/);
    return parts.length > 1 ? parts[parts.length - 1] : parts[0];
  }

  function pending(state, type) {
    return state.decisions.some(function (d) { return d.type === type; });
  }

  function divorce(state) {
    var pr = p(state);
    var loss = Math.round(Math.max(0, state.personalWealth) * 0.3);
    Wallet.spend(state, loss, 'familie');
    pr.stress = Math.min(100, pr.stress + 25);
    changeRep(state, -5);
    Engine.log(state, 'bad', pr.partner.name + ' har gått fra deg. Du var aldri hjemme. Skilsmissen kostet deg ' + fmt(loss) + '.');
    Timeline.add(state, '💔', pr.name + ' og ' + pr.partner.name + ' ble skilt.');
    pr.partner = null;
  }

  function resolvePartner(state, choice, data) {
    var pr = p(state);
    if (choice === 'yes') {
      pr.partner = { name: data.name, happiness: 70, sinceDay: state.day };
      Engine.log(state, 'good', '❤️ Du og ' + data.name + ' er et par.');
      Timeline.add(state, '💍', pr.name + ' og ' + data.name + ' ble et par.');
    } else {
      Engine.log(state, 'info', 'Du valgte jobben. Kanskje en annen gang.');
    }
  }

  // ---------- Handlinger ----------

  function buy(state, id) {
    var x = Config.possessions.find(function (q) { return q.id === id; });
    var pr = p(state);
    if (!x || pr.possessions[id] || state.personalWealth < x.price) return false;
    Wallet.spend(state, x.price, 'eiendeler');
    pr.possessions[id] = { value: x.price, boughtDay: state.day };
    changeRep(state, x.prestige);
    state.stats.bought = (state.stats.bought || 0) + 1;
    Engine.log(state, 'good', 'Du kjøpte ' + x.label.toLowerCase() + ' for ' + fmt(x.price) + '.' +
      (x.prestige < 0 ? ' Noen synes det er litt vel prangende.' : ''));
    return true;
  }

  function sell(state, id) {
    var x = Config.possessions.find(function (q) { return q.id === id; });
    var own = p(state).possessions[id];
    if (!x || !own) return false;
    var value = Math.round(own.value * 0.8);
    Wallet.add(state, value, 'salg');
    delete p(state).possessions[id];
    Engine.log(state, 'info', 'Du solgte ' + x.label.toLowerCase() + ' for ' + fmt(value) + '.');
    return true;
  }

  function vacation(state) {
    var pr = p(state);
    if (pr.vacationDays > 0 || state.personalWealth < cfg().vacationCost) return false;
    Wallet.spend(state, cfg().vacationCost, 'familie');
    pr.vacationDays = cfg().vacationDays;
    Engine.log(state, 'info', '🏖️ Ferie i ' + cfg().vacationDays + ' dager. Selskapene du leder selv står uten leder så lenge.');
    return true;
  }

  function donate(state) {
    // Fase 30: gaver går via Charity (formål, stiftelse). Denne gir 10 % til lokalsamfunnet.
    var amount = Math.round(state.personalWealth * cfg().donationShare / 1000) * 1000;
    return Charity.give(state, 'lokal', amount);
  }

  function setSalary(state, value) {
    p(state).salary = Math.max(0, Math.min(cfg().salaryMax, Math.round(value / cfg().salaryStep) * cfg().salaryStep));
  }

  function setTrainee(state, childId, on) {
    var ch = p(state).children.find(function (c) { return c.id === childId; });
    if (!ch || childAge(state, ch) < cfg().adultAge) return false;
    ch.trainee = !!on;
    Engine.log(state, 'info', on ? ch.name + ' begynner som lærling i selskapet.' : ch.name + ' slutter i selskapet.');
    return true;
  }

  // ---------- Arv ----------

  function successionChoices(state, voluntary) {
    var choices = adultChildren(state).map(function (ch) {
      return {
        id: 'child:' + ch.id,
        label: 'Overlat selskapet til ' + ch.name.split(' ')[0] + ' (' + Math.floor(childAge(state, ch)) + ' år)',
        hint: 'Talent ' + '★★★★★'.slice(0, Math.round(ch.talent)) + (ch.trainee ? ' · kjenner selskapet' : '') + ' · du spiller videre som ' + ch.name.split(' ')[0]
      };
    });
    // Fase 53: valgene som avslutter spillet sier hvor mange poeng du ender på, og spør først (ends).
    var payout = Math.round(Engine.valuation(state) * state.ownership / 100 * 0.9);
    var pts = function (kind, extra) { return ' Du ender på ' + Engine.num(Score.endPreview(state, kind, extra)) + ' poeng.'; };
    choices.push({ id: 'external', label: 'Ansett en ekstern toppsjef', ends: true,
      hint: 'Familien beholder aksjene. Spillet er over.' + pts(voluntary ? 'retired' : 'died', 0) });
    choices.push({ id: 'sell', label: 'Selg selskapet', ends: true,
      hint: 'Familien får ' + fmt(payout) + '. Spillet er over.' + pts('sold', payout) });
    if (voluntary) choices.push({ id: 'continue', label: 'Jobb litt til' });
    return choices;
  }

  function retire(state) {
    if (age(state) < cfg().retireAge || pending(state, 'succession')) return false;
    Engine.addDecision(state, 'succession', {
      title: 'Tid for å gi stafettpinnen videre?',
      text: 'Du er ' + Math.floor(age(state)) + ' år. Hvem skal lede ' + state.business.name + ' videre?',
      choices: successionChoices(state, true),
      data: { voluntary: true }
    });
    return true;
  }

  function die(state) {
    var pr = p(state);
    pr.dead = true;
    recordGeneration(state, 'døde');
    if (!adultChildren(state).length) {
      Engine.endGame(state, 'died', pr.name + ' døde ' + Math.floor(age(state)) + ' år gammel, uten en voksen arving til å ta over.');
      Engine.log(state, 'bad', pr.name + ' er død.');
      return;
    }
    Engine.log(state, 'bad', pr.name + ' er død, ' + Math.floor(age(state)) + ' år gammel. Familien må velge hvem som tar over.');
    Engine.addDecision(state, 'succession', {
      title: 'Slutten på en æra',
      text: pr.name + ' er gått bort. Hvem skal lede ' + state.business.name + ' videre?',
      choices: successionChoices(state, false),
      data: { voluntary: false }
    });
  }

  function recordGeneration(state, how) {
    var pr = p(state);
    state.dynasty.push({
      name: pr.name, generation: pr.generation, fromDay: pr.startDay, toDay: state.day,
      age: Math.floor(age(state)), how: how, netWorth: Math.round(netWorth(state))
    });
    Timeline.add(state, how === 'døde' ? '🕯️' : '🌅', pr.name + ' ' + how + ', ' + Math.floor(age(state)) + ' år gammel.', { big: how === 'døde' });
  }

  function resolveSuccession(state, choice, data) {
    var pr = p(state);
    if (choice === 'continue') return;
    if (choice === 'external') {
      if (data.voluntary) recordGeneration(state, 'pensjonerte seg');
      Engine.endGame(state, data.voluntary ? 'retired' : 'died',
        'En ekstern toppsjef tar over ' + state.business.name + '. Familien beholder ' + Engine.formatPercent(state.ownership) + ' av selskapet.');
      return;
    }
    if (choice === 'sell') {
      if (data.voluntary) recordGeneration(state, 'solgte');
      var payout = Math.round(Engine.valuation(state) * state.ownership / 100 * 0.9);
      Wallet.add(state, payout, 'salg');
      Engine.endGame(state, 'sold', state.business.name + ' ble solgt for ' + fmt(payout) + ' (din andel).');
      return;
    }
    var id = Number(choice.split(':')[1]);
    var heir = pr.children.find(function (c) { return c.id === id; });
    if (!heir) return;
    if (data.voluntary) recordGeneration(state, 'pensjonerte seg');
    // Formuen deles likt mellom barna. Arvingen får også eiendelene.
    // Med en familiestiftelse holdes formuen samlet hos arvingen.
    var share = Projects.keepsWealthTogether(state) ? state.personalWealth : Math.round(state.personalWealth / pr.children.length);
    // Investeringene deles på samme måte (søsknene får sin del av fondet og boligene).
    var keep = Projects.keepsWealthTogether(state) ? 1 : 1 / pr.children.length;
    Investments.split(state, keep);
    var next = newPerson(heir.name, state.day);
    next.startAge = Math.floor(childAge(state, heir));
    next.lastBirthday = next.startAge;
    next.talent = Math.round(heir.talent);
    next.leaderRep = Math.max(0, Math.min(100, 40 + heir.talent * 4 + (heir.trainee ? 10 : 0) + traitOf(heir).successorRep));
    next.stress = 20;
    next.salary = pr.salary;
    next.possessions = pr.possessions;
    next.generation = pr.generation + 1;
    state.personalWealth = share;
    state.person = next;
    Engine.log(state, 'good', '👑 ' + heir.name + ' er ny toppsjef i ' + state.business.name + ', generasjon ' + next.generation + '!');
    Timeline.add(state, '👑', heir.name + ' tok over som generasjon ' + next.generation + '.', { big: true });
  }

  return {
    newPerson: newPerson, age: age, childAge: childAge, adultChildren: adultChildren, onVacation: onVacation,
    efficiency: efficiency, workload: workload, stressChange: stressChange, relief: relief, possessionValue: possessionValue,
    netWorth: netWorth, repBonus: repBonus, prestige: prestige, perk: perk, valuationFactor: valuationFactor, changeRep: changeRep,
    tick: tick, buy: buy, sell: sell, vacation: vacation, donate: donate, setSalary: setSalary, setTrainee: setTrainee,
    retire: retire, resolveSuccession: resolveSuccession, resolvePartner: resolvePartner,
    traitOf: traitOf, triggerLifeEvent: triggerLifeEvent, LIFE_EVENTS: LIFE_EVENTS
  };
})();
