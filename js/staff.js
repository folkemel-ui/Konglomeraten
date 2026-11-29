// Ansatte: kandidater, ansettelse, lønn, motivasjon, lojalitet og headhunting.
var Staff = (function () {
  var FIRST = ['Ada', 'Ali', 'Amir', 'Anne', 'Aron', 'Eli', 'Emil', 'Frida', 'Guro', 'Hassan', 'Ida', 'Ingrid', 'Jonas',
    'Kari', 'Kim', 'Lars', 'Leah', 'Linnea', 'Magnus', 'Maja', 'Mats', 'Mina', 'Nora', 'Ola', 'Omar', 'Petra', 'Sander',
    'Sara', 'Sigrid', 'Sofie', 'Tobias', 'Tuva', 'Ulrik', 'Vilde', 'Yusuf', 'Åse'];
  var LAST = ['Berg', 'Dahl', 'Eriksen', 'Hansen', 'Haugen', 'Johansen', 'Karlsen', 'Larsen', 'Lie', 'Moen', 'Nguyen',
    'Nilsen', 'Olsen', 'Pedersen', 'Solberg', 'Strand', 'Ali', 'Andersen', 'Bakken', 'Holm', 'Kristiansen', 'Lund'];

  var ROLES = { production: 'Produksjon', sales: 'Salg', admin: 'Administrasjon', leader: 'Personalleder' };
  var WORK_ROLES = ['production', 'sales', 'admin'];   // søkere kommer i disse rollene

  function pick(arr, rand) { return arr[Math.floor(rand() * arr.length)]; }

  function marketSalary(skill) {
    return Config.staff.baseSalary + Config.staff.salaryPerSkill * skill;
  }

  function makeCandidate(state, rand) {
    var roles = WORK_ROLES;
    // Ferdighet 1–5, de fleste rundt 2–3.
    var skill = Math.max(1, Math.min(5, Math.round(1 + rand() * 2 + rand() * 2)));
    var ask = Math.round(marketSalary(skill) * (0.9 + rand() * 0.25) / 100) * 100;
    return { id: state.nextId++, name: pick(FIRST, rand) + ' ' + pick(LAST, rand), role: pick(roles, rand), skill: skill, salary: ask };
  }

  function refreshCandidates(state, rand) {
    rand = rand || Math.random;
    state.candidates = [];
    for (var i = 0; i < Config.staff.candidateCount; i++) state.candidates.push(makeCandidate(state, rand));
    state.candidatesNextDay = state.day + Config.staff.candidateRefreshDays;
  }

  function motivationFactor(e) { return 0.6 + 0.4 * e.motivation / 100; }

  // Effektive timer de ansatte bidrar med i en rolle.
  function hours(state, role) {
    return state.employees.reduce(function (sum, e) {
      if (e.role !== role || e.sickDays > 0 || e.trainingDays > 0) return sum;
      return sum + Config.staff.hoursPerEmployee * e.skill / 3 * motivationFactor(e);
    }, 0);
  }

  // ---------- Personalledere ----------

  function leaders(state) { return state.employees.filter(function (e) { return e.role === 'leader'; }); }

  // Hvor mange av de andre ansatte personallederne tar seg av.
  function ledCount(state) {
    var others = state.employees.length - leaders(state).length;
    return Math.min(others, leaders(state).length * Config.staff.leaderSpan);
  }

  // Andel av de vanlige ansatte som har en leder (0–1).
  function ledShare(state) {
    var others = state.employees.length - leaders(state).length;
    return others > 0 ? ledCount(state) / others : 0;
  }

  // Papirarbeid fra de ansatte (timer per dag). Ansatte med leder gir mindre.
  function adminLoad(state) {
    var c = Config.staff;
    return c.adminPerEmployee * (state.employees.length - ledCount(state) * c.leaderAdminCut);
  }

  // ---------- Opplæring ----------

  function trainingCost(e) { return Config.staff.trainingCostPerSkill * (e.skill + 1); }

  function canTrain(state, id) {
    var e = state.employees.find(function (x) { return x.id === id; });
    return !!e && e.skill < 5 && !(e.trainingDays > 0) && state.money >= trainingCost(e);
  }

  function train(state, id) {
    if (!canTrain(state, id)) return false;
    var e = state.employees.find(function (x) { return x.id === id; });
    var cost = trainingCost(e);
    state.money -= cost;
    state.month.cost += cost;
    state.totals.cost += cost;
    e.trainingDays = Config.staff.trainingDays;
    Engine.log(state, 'info', e.name + ' er på kurs i ' + Config.staff.trainingDays + ' dager (' + Engine.formatMoney(cost) + ').');
    return true;
  }

  function giveRaiseAll(state) {
    if (!state.employees.length) return false;
    state.employees.forEach(function (e) {
      e.salary = Math.round(e.salary * (1 + Config.staff.raise) / 100) * 100;
      e.motivation = Math.min(100, e.motivation + 10);
      e.loyalty = Math.min(100, e.loyalty + 10);
    });
    Engine.log(state, 'good', 'Alle ' + state.employees.length + ' ansatte fikk ' + Math.round(Config.staff.raise * 100) +
      ' % lønnsøkning. Ny lønnssum: ' + Engine.formatMoney(monthlySalaries(state)) + ' i måneden.');
    return true;
  }

  function monthlySalaries(state) {
    return state.employees.reduce(function (s, e) { return s + e.salary; }, 0);
  }

  function hire(state, candidateId) {
    var c = state.candidates.find(function (x) { return x.id === candidateId; });
    if (!c) return false;
    state.candidates = state.candidates.filter(function (x) { return x.id !== candidateId; });
    var first = state.employees.length === 0;
    state.employees.push({
      id: c.id, name: c.name, role: c.role, skill: c.skill, salary: c.salary,
      motivation: Config.staff.startMotivation, loyalty: 20, hiredDay: state.day, sickDays: 0
    });
    Engine.log(state, 'good', 'Du ansatte ' + c.name + ' (' + ROLES[c.role].toLowerCase() + ') for ' + Engine.formatMoney(c.salary) + ' i måneden.');
    if (first) Engine.log(state, 'good', 'Garasjefasen er over – du har din første ansatte!');
    return true;
  }

  function fire(state, id) {
    var e = state.employees.find(function (x) { return x.id === id; });
    if (!e) return false;
    paySalaryUntilToday(state, e, 'Sluttlønn ' + e.name);
    state.employees = state.employees.filter(function (x) { return x.id !== id; });
    state.employees.forEach(function (o) { o.motivation = Math.max(0, o.motivation - 5); });
    Engine.log(state, 'info', e.name + ' er sagt opp. De andre ansatte ble litt urolige.');
    return true;
  }

  function setRole(state, id, role) {
    var e = state.employees.find(function (x) { return x.id === id; });
    if (e && ROLES[role]) e.role = role;
  }

  function giveRaise(state, id) {
    var e = state.employees.find(function (x) { return x.id === id; });
    if (!e) return false;
    e.salary = Math.round(e.salary * (1 + Config.staff.raise) / 100) * 100;
    e.motivation = Math.min(100, e.motivation + 10);
    e.loyalty = Math.min(100, e.loyalty + 10);
    Engine.log(state, 'info', e.name + ' fikk lønnsøkning til ' + Engine.formatMoney(e.salary) + ' i måneden.');
    return true;
  }

  function postJob(state) {
    if (state.money < Config.staff.hiringCost) return false;
    state.money -= Config.staff.hiringCost;
    state.month.cost += Config.staff.hiringCost;
    state.totals.cost += Config.staff.hiringCost;
    refreshCandidates(state);
    Engine.log(state, 'info', 'Du lyste ut en ny stilling for ' + Engine.formatMoney(Config.staff.hiringCost) + '.');
    return true;
  }

  // Lønn for dagene siden siste lønnsutbetaling (brukes ved oppsigelse).
  function paySalaryUntilToday(state, e, text) {
    var start = Math.max(e.hiredDay, state.day - ((state.day - 1) % Config.monthLength));
    var days = state.day - start + 1;
    var amount = Math.round(e.salary * days / Config.monthLength);
    if (amount > 0) Engine.addBill(state, 'salary', text, amount, state.day + 7);
  }

  // Lønn ved månedsslutt, regnet for dagene hver ansatt har jobbet denne måneden.
  function monthEndSalary(state) {
    var monthStart = state.day - Config.monthLength + 1;
    var total = state.employees.reduce(function (s, e) {
      var days = state.day - Math.max(monthStart, e.hiredDay) + 1;
      return s + Math.round(e.salary * days / Config.monthLength);
    }, 0);
    return total;
  }

  function tick(state, rand) {
    if (state.day >= state.candidatesNextDay) refreshCandidates(state, rand);

    var leadBonus = Config.staff.leaderMotivation * ledShare(state);
    state.employees.forEach(function (e) {
      if (e.sickDays > 0) e.sickDays -= 1;
      if (e.trainingDays > 0) {
        e.trainingDays -= 1;
        if (e.trainingDays === 0) {
          e.skill = Math.min(5, e.skill + 1);
          e.motivation = Math.min(100, e.motivation + 10);
          Engine.log(state, 'good', e.name + ' er ferdig med kurset og har nå ferdighet ' + e.skill + '. Markedslønnen er ' +
            Engine.formatMoney(marketSalary(e.skill)) + '.');
        }
      }
      var payGap = e.salary / marketSalary(e.skill) - 1;
      var target = 60 + Math.max(-40, Math.min(30, payGap * 150)) + (state.reputation - 50) * 0.2 + (e.role === 'leader' ? 0 : leadBonus);
      e.motivation += (target - e.motivation) * 0.05;
      e.motivation = Math.max(0, Math.min(100, e.motivation));
      e.loyalty = Math.min(100, e.loyalty + 0.15);

      if (e.skill >= 3 && !state.decisions.some(function (d) { return d.data && d.data.employeeId === e.id; })) {
        var chance = Config.staff.headhuntChancePerDay * (1 - e.loyalty / 100) * (e.skill - 2);
        if (rand() < chance) {
          var offer = Math.round(e.salary * 1.25 / 100) * 100;
          Engine.addDecision(state, 'headhunt', {
            title: 'Headhunting!',
            text: 'En konkurrent har tilbudt ' + e.name + ' ' + Engine.formatMoney(offer) + ' i måneden. ' + e.name +
              ' tjener ' + Engine.formatMoney(e.salary) + ' hos deg i dag.',
            choices: [
              { id: 'match', label: 'Match tilbudet (' + Engine.formatMoney(offer) + ')' },
              { id: 'let-go', label: 'La ' + e.name.split(' ')[0] + ' gå' }
            ],
            data: { employeeId: e.id, offer: offer }
          });
        }
      }
    });
  }

  function resolveHeadhunt(state, choice, data) {
    var e = state.employees.find(function (x) { return x.id === data.employeeId; });
    if (!e) return;
    if (choice === 'match') {
      e.salary = data.offer;
      e.loyalty = Math.min(100, e.loyalty + 25);
      e.motivation = Math.min(100, e.motivation + 10);
      Engine.log(state, 'info', e.name + ' blir hos deg med ny lønn ' + Engine.formatMoney(e.salary) + '.');
    } else {
      paySalaryUntilToday(state, e, 'Sluttlønn ' + e.name);
      state.employees = state.employees.filter(function (x) { return x.id !== e.id; });
      Engine.log(state, 'warn', e.name + ' sluttet og gikk til konkurrenten.');
    }
  }

  return {
    ROLES: ROLES,
    WORK_ROLES: WORK_ROLES,
    leaders: leaders, ledCount: ledCount, ledShare: ledShare, adminLoad: adminLoad,
    trainingCost: trainingCost, canTrain: canTrain, train: train, giveRaiseAll: giveRaiseAll,
    marketSalary: marketSalary,
    refreshCandidates: refreshCandidates,
    hours: hours,
    motivationFactor: motivationFactor,
    monthlySalaries: monthlySalaries,
    monthEndSalary: monthEndSalary,
    hire: hire,
    fire: fire,
    setRole: setRole,
    giveRaise: giveRaise,
    postJob: postJob,
    tick: tick,
    resolveHeadhunt: resolveHeadhunt
  };
})();
