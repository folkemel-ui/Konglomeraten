// Private investeringer med den private formuen: fond og trygge plasseringer, boliger og oppstartsselskaper.
// Ren logikk. state.investments = {
//   funds:      { fondId: { value, paid } }                 (Config.investments.funds)
//   properties: [{ id, type, market, value, paid, fx, boughtDay, level, renovating, loan, lastEmpty, lastDamage }]
//               paid = kjøpspris + oppussing (for gevinsten siden kjøpet)
//   startups:   [{ id, name, amount, resolveDay }]
//   autoSave:   { share, target }                            fast sparing: andel av lønna etter skatt
//   paidIn:     netto penger du har satt inn (avkastning = nettoverdi − paidIn)
//   yearStart:  { year, gain }                               avkastning ved årets start
//   history:    [{ fund, safe, property, startup, debt, idx }] én rad per måned, til porteføljegrafen (idx = kursene)
//   fundIndex:  { fondId: kurs }                             starter på 1 og følger avkastningen, også når du ikke eier fondet
//   startupLog: [{ name, amount, mult, day }]                oppstartsselskaper som har gitt svar (nyeste sist)
//   lastFx, lastRevenue                                      for fond som følger valuta og konsernet
// }
var Investments = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.investments; }
  function inv(state) { return state.investments; }

  var STARTUPS = ['Fjordbyte', 'Solsnø', 'Nordlab', 'Grønnstrøm', 'Havbruk AI', 'Lynpost', 'Bølge Bio', 'Tindra', 'Skyfri', 'Mosekraft'];

  function newState() {
    var funds = {}, index = {};
    cfg().funds.forEach(function (f) { funds[f.id] = { value: 0, paid: 0 }; index[f.id] = 1; });
    return { funds: funds, properties: [], startups: [], autoSave: { share: 0, target: 'indeks' }, paidIn: 0,
      yearStart: null, history: [], lastFx: null, lastRevenue: null, fundIndex: index, startupLog: [] };
  }

  // Gamle lagringer: ett aksjefond (fund/fundPaid) og boliger uten type. Kalles fra Engine.ensureFields.
  function migrate(state) {
    if (!state.investments) { state.investments = newState(); return; }
    var i = state.investments, fresh = newState();
    Object.keys(fresh).forEach(function (k) { if (i[k] === undefined) i[k] = fresh[k]; });
    cfg().funds.forEach(function (f) {
      if (!i.funds[f.id]) i.funds[f.id] = { value: 0, paid: 0 };
      if (i.fundIndex[f.id] === undefined) i.fundIndex[f.id] = 1;
    });
    i.startups.forEach(function (x) { if (x.day === undefined) x.day = Math.max(1, x.resolveDay - 2.5 * 360); });
    if (i.fund !== undefined) {
      i.funds.indeks.value += i.fund || 0;
      i.funds.indeks.paid += i.fundPaid || 0;
      i.paidIn = (i.fundPaid || 0) + i.properties.reduce(function (s, p) { return s + p.value; }, 0) +
        i.startups.reduce(function (s, x) { return s + x.amount; }, 0);
      delete i.fund;
      delete i.fundPaid;
    }
    i.properties.forEach(function (p) {
      if (!p.type) p.type = 'leilighet';
      if (!p.market) p.market = 'norge';
      if (p.fx === undefined) p.fx = 1;
      if (p.level === undefined) p.level = 0;
      if (p.renovating === undefined) p.renovating = 0;
      if (p.loan === undefined) p.loan = 0;
      if (p.paid === undefined) p.paid = p.value;
    });
  }

  // ---------- Fond og trygge plasseringer ----------
  function fundDef(id) { return cfg().funds.find(function (f) { return f.id === id; }); }

  function deposit(state, amount, id, quiet) {
    id = id || 'indeks';
    var f = inv(state).funds[id];
    amount = Math.min(Math.round(amount), Math.floor(state.personalWealth));
    if (!f || amount <= 0) return false;
    state.personalWealth -= amount;
    f.value += amount;
    f.paid += amount;
    inv(state).paidIn += amount;
    if (!quiet) Engine.log(state, 'info', fundDef(id).icon + ' Du satte ' + fmt(amount) + ' i ' + fundDef(id).label.toLowerCase() + '.');
    return true;
  }

  function withdraw(state, amount, id) {
    id = id || 'indeks';
    var f = inv(state).funds[id];
    if (!f) return false;
    amount = Math.min(amount, f.value);
    if (f.value - amount < 1) amount = f.value;   // ta ut alt, også øreavrunding
    if (amount < 1) return false;
    f.paid = f.value > 0 ? f.paid * (1 - amount / f.value) : 0;
    f.value -= amount;
    state.personalWealth += amount;
    inv(state).paidIn -= amount;
    Engine.log(state, 'info', fundDef(id).icon + ' Du tok ut ' + fmt(amount) + ' fra ' + fundDef(id).label.toLowerCase() + '.');
    return true;
  }

  function fundTotal(state, kind) {
    var i = inv(state);
    return cfg().funds.reduce(function (s, f) { return s + (!kind || f.kind === kind ? i.funds[f.id].value : 0); }, 0);
  }

  // ---------- Boliger ----------
  function typeDef(id) { return cfg().propertyTypes.find(function (t) { return t.id === id; }) || cfg().propertyTypes[0]; }

  function propertyPrice(state, typeId, marketId) {
    var t = typeDef(typeId || 'leilighet'), m = World.market(marketId || 'norge');
    // Boligprisene stiger over tid, og følger kostnadsnivået og valutaen i landet.
    var raw = t.price * m.costLevel * World.fx(state, m.id) * Math.pow(1 + t.appreciation, state.day / 360);
    return Math.round(raw / 10000) * 10000;
  }

  function buyProperty(state, typeId, marketId) {
    typeId = typeId || 'leilighet';
    marketId = marketId || 'norge';
    var price = propertyPrice(state, typeId, marketId);
    if (state.personalWealth < price || inv(state).properties.length >= cfg().property.max) return false;
    state.personalWealth -= price;
    inv(state).paidIn += price;
    inv(state).properties.push({ id: state.nextId++, type: typeId, market: marketId, value: price, paid: price, fx: World.fx(state, marketId),
      boughtDay: state.day, level: 0, renovating: 0, loan: 0 });
    Engine.log(state, 'info', typeDef(typeId).icon + ' Du kjøpte ' + typeDef(typeId).label.toLowerCase() + ' i ' + World.market(marketId).name +
      ' for ' + fmt(price) + '.');
    return true;
  }

  function findProperty(state, id) {
    var i = inv(state);
    return i.properties.find(function (x) { return x.id === id; }) || null;
  }

  function sellProperty(state, id) {
    var i = inv(state);
    var p = findProperty(state, id) || i.properties[0];
    if (!p) return false;
    var got = Math.round(p.value * cfg().property.sellShare) - p.loan;   // lånet betales først
    state.personalWealth += got;
    i.paidIn -= got;
    i.properties = i.properties.filter(function (x) { return x !== p; });
    Engine.log(state, 'info', typeDef(p.type).icon + ' Du solgte ' + typeDef(p.type).label.toLowerCase() + ' i ' + World.market(p.market).name +
      ' og fikk ' + fmt(got) + (p.loan ? ' etter at lånet på ' + fmt(p.loan) + ' er betalt' : '') + ' (etter megler og omkostninger).');
    return true;
  }

  function renovationCost(p) { return Math.round(p.value * cfg().renovation.share / 10000) * 10000; }

  // Hvorfor oppussing ikke går, eller null.
  function renovationProblem(state, p) {
    if (!p) return 'Ukjent bolig.';
    if (p.renovating > 0) return 'Pusses opp nå.';
    if (p.level >= cfg().renovation.maxLevel) return 'Allerede pusset opp så langt det går.';
    if (state.personalWealth < renovationCost(p)) return 'Krever ' + fmt(renovationCost(p)) + ' i privat formue.';
    return null;
  }

  function renovate(state, id) {
    var p = findProperty(state, id);
    if (renovationProblem(state, p)) return false;
    var cost = renovationCost(p);
    state.personalWealth -= cost;
    inv(state).paidIn += cost;
    p.renovating = cfg().renovation.months;
    p.paid += cost;
    Engine.log(state, 'info', '🔨 Oppussing av ' + typeDef(p.type).label.toLowerCase() + ' i ' + World.market(p.market).name + ' for ' + fmt(cost) +
      '. Ingen leie de neste ' + p.renovating + ' månedene.');
    return true;
  }

  function maxLoan(p) { return Math.max(0, Math.floor(p.value * cfg().mortgage.maxShare / 10000) * 10000 - p.loan); }

  // Boliglån med boligen som sikkerhet: pengene går til den private formuen.
  function borrow(state, id, amount) {
    var p = findProperty(state, id);
    if (!p) return false;
    amount = Math.min(Math.round(amount || maxLoan(p)), maxLoan(p));
    if (amount <= 0) return false;
    p.loan += amount;
    state.personalWealth += amount;
    inv(state).paidIn -= amount;
    Engine.log(state, 'info', '🏦 Du tok opp ' + fmt(amount) + ' i boliglån med ' + typeDef(p.type).label.toLowerCase() + ' i ' +
      World.market(p.market).name + ' som sikkerhet.');
    return true;
  }

  function repay(state, id) {
    var p = findProperty(state, id);
    if (!p || p.loan <= 0) return false;
    var amount = Math.min(p.loan, Math.floor(state.personalWealth));
    if (amount <= 0) return false;
    p.loan -= amount;
    state.personalWealth -= amount;
    inv(state).paidIn += amount;
    Engine.log(state, 'info', '🏦 Du betalte ned ' + fmt(amount) + ' på boliglånet.' + (p.loan > 0 ? ' Igjen: ' + fmt(p.loan) + '.' : ''));
    return true;
  }

  function propertyYield(p) { return typeDef(p.type).rentYield + p.level * cfg().renovation.yieldGain; }
  function propertyRent(p) { return p.renovating > 0 ? 0 : p.value * propertyYield(p) / 12; }
  function totalLoan(state) { return inv(state).properties.reduce(function (s, p) { return s + p.loan; }, 0); }
  function propertyValue(state) { return inv(state).properties.reduce(function (s, p) { return s + p.value; }, 0); }

  // ---------- Oppstartsselskaper ----------
  function invest(state, rand) {
    rand = rand || Math.random;
    var c = cfg().startup;
    if (state.personalWealth < c.ticket || inv(state).startups.length >= c.max) return false;
    state.personalWealth -= c.ticket;
    inv(state).paidIn += c.ticket;
    var years = c.minYears + rand() * (c.maxYears - c.minYears);
    var name = STARTUPS[Math.floor(rand() * STARTUPS.length)];
    inv(state).startups.push({ id: state.nextId++, name: name, amount: c.ticket, day: state.day, resolveDay: state.day + Math.round(years * 360) });
    Engine.log(state, 'info', '🚀 Du investerte ' + fmt(c.ticket) + ' i oppstartsselskapet ' + name + '. Svaret kommer om noen år.');
    return true;
  }

  function resolveStartup(state, s, rand) {
    var r = rand(), acc = 0, mult = 0;
    for (var k = 0; k < cfg().startup.outcomes.length; k++) {
      acc += cfg().startup.outcomes[k].p;
      if (r < acc) { mult = cfg().startup.outcomes[k].mult; break; }
    }
    var got = Math.round(s.amount * mult);
    state.personalWealth += got;
    inv(state).paidIn -= got;
    var logList = inv(state).startupLog;
    logList.push({ name: s.name, amount: s.amount, mult: mult, day: state.day });
    if (logList.length > 12) logList.splice(0, logList.length - 12);
    if (mult === 0) Engine.log(state, 'bad', '🚀 ' + s.name + ' gikk konkurs. Investeringen på ' + fmt(s.amount) + ' er tapt.');
    else if (mult < 3) Engine.log(state, 'good', '🚀 ' + s.name + ' ble kjøpt opp. Du fikk ' + fmt(got) + ' tilbake.');
    else Engine.log(state, 'good', '🦄 ' + s.name + ' ble en suksess! Investeringen ga ' + fmt(got) + ' (' + mult + ' ganger pengene).');
  }

  // ---------- Fast sparing ----------
  function setAutoSave(state, share, target) {
    var a = inv(state).autoSave;
    a.share = Math.max(0, Math.min(cfg().autoSaveMax, Math.round(Number(share) * 20) / 20));
    if (target && fundDef(target)) a.target = target;
    return true;
  }

  function autoSaveAmount(state) {
    var a = inv(state).autoSave;
    if (!a.share) return 0;
    return Math.round(state.person.salary * (1 - Config.person.incomeTax) * a.share);
  }

  // ---------- Hver måned ----------
  function normal(rand) {
    // Omtrent normalfordelt (sum av uniforme)
    return (rand() + rand() + rand() + rand() - 2) * Math.sqrt(3);
  }

  // Liten tallgenerator (mulberry32) med frø fra dagen og fondet: samme tall hver gang for samme dag.
  function dayNoise(day, n) {
    var a = (day * 2654435761 + n * 40503) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function inCrisis(state) {
    return state.modifiers.some(function (m) { return m.label === 'Finanskrise' || m.label === 'Pandemi'; });
  }

  // Snittet av valutaene ute (mot kronen).
  function fxIndex(state) {
    var ms = Config.markets.filter(function (m) { return m.id !== 'norge'; });
    return ms.reduce(function (s, m) { return s + World.fx(state, m.id); }, 0) / ms.length;
  }

  function groupRevenue(state) {
    var h = state.monthHistory;
    return h.length ? h[h.length - 1].revenue : null;
  }

  // Månedens avkastning for ett fond (andel, f.eks. 0.01 = +1 %).
  function fundReturn(state, f, rand, ctx) {
    var r = f.annualReturn / 12 + normal(rand) * f.annualVolatility / Math.sqrt(12);
    if (ctx.crisis) r += f.crisis;
    if (f.follows === 'group' && ctx.groupChange !== null) {
      var g = cfg().groupFollowMax;
      r += Math.max(-g, Math.min(g, ctx.groupChange * cfg().groupFollow));
    }
    if (f.follows === 'fx' && ctx.fxChange !== null) r += ctx.fxChange * cfg().fxFollow;
    return r;
  }

  function monthly(state, rand) {
    rand = rand || Math.random;
    var i = inv(state), c = cfg();
    var crisis = inCrisis(state);
    var fxNow = fxIndex(state), revNow = groupRevenue(state);
    var ctx = {
      crisis: crisis,
      fxChange: i.lastFx ? fxNow / i.lastFx - 1 : null,
      groupChange: i.lastRevenue && revNow !== null ? revNow / i.lastRevenue - 1 : null
    };
    i.lastFx = fxNow;
    i.lastRevenue = revNow;
    // Kursen regnes ut for alle fondene (til grafene), også de du ikke eier. Fond du ikke eier får støy
    // fra dagen og fondet, så den vanlige rekka med tilfeldige tall er den samme som før (faste frø i testene).
    c.funds.forEach(function (f, n) {
      var x = i.funds[f.id];
      var r = Math.max(-0.95, fundReturn(state, f, x.value > 0 ? rand : dayNoise(state.day, n), ctx));
      i.fundIndex[f.id] *= 1 + r;
      if (x.value > 0) x.value = Math.max(0, x.value * (1 + r));
    });

    // Boliger: verdien, valutaen, leie, tomme måneder og skader.
    var rent = 0, empty = 0, damage = 0, interest = 0, done = [];
    i.properties.forEach(function (p) {
      var t = typeDef(p.type);
      var fx = World.fx(state, p.market);
      p.value *= (1 + t.appreciation / 12 + normal(rand) * t.volatility / Math.sqrt(12)) * (p.fx ? fx / p.fx : 1);
      p.fx = fx;
      p.lastEmpty = false;
      p.lastDamage = 0;
      if (p.renovating > 0) {
        p.renovating -= 1;
        if (p.renovating === 0) {
          p.level += 1;
          p.value *= 1 + c.renovation.valueGain;
          done.push(p);
        }
      } else if (rand() < t.vacancy * (crisis ? c.crisisVacancy : 1)) {
        empty += 1;
        p.lastEmpty = true;
      } else {
        rent += propertyRent(p);
      }
      if (rand() < c.damageChance) {
        var share = c.damageShare[0] + rand() * (c.damageShare[1] - c.damageShare[0]);
        p.lastDamage = Math.round(p.value * share / 1000) * 1000;
        damage += p.lastDamage;
      }
      if (p.loan > 0) {
        var due = p.loan * c.mortgage.annualRate / 12;
        // Har du ikke penger til renta, legges den til lånet.
        if (state.personalWealth >= due) { state.personalWealth -= due; interest += due; i.paidIn += due; }
        else p.loan += due;
      }
    });
    state.personalWealth += rent;
    i.paidIn -= rent;
    if (damage) {
      state.personalWealth -= damage;
      i.paidIn += damage;
    }
    if (empty || damage) {
      Engine.log(state, 'bad', '🏚️ Boligene: ' + [empty ? empty + (empty === 1 ? ' sto tom' : ' sto tomme') + ' denne måneden' : '',
        damage ? 'skader for ' + fmt(damage) + ' (vannskade og slitasje)' : ''].filter(Boolean).join(', ') + '.');
    }
    done.forEach(function (p) {
      Engine.log(state, 'good', '🔨 Oppussingen av ' + typeDef(p.type).label.toLowerCase() + ' i ' + World.market(p.market).name +
        ' er ferdig. Verdien steg, og leia blir høyere.');
    });

    var dueStartups = i.startups.filter(function (s) { return s.resolveDay <= state.day; });
    i.startups = i.startups.filter(function (s) { return s.resolveDay > state.day; });
    dueStartups.forEach(function (s) { resolveStartup(state, s, rand); });

    // Fast sparing fra lønna
    var save = Math.min(autoSaveAmount(state), Math.floor(state.personalWealth));
    if (save > 0) deposit(state, save, i.autoSave.target, true);

    record(state);
  }

  // Én rad per måned til grafen, og avkastningen ved årets start.
  function record(state) {
    var i = inv(state), c = cfg();
    i.history.push({
      fund: Math.round(fundTotal(state, 'fund')), safe: Math.round(fundTotal(state, 'safe')),
      property: Math.round(propertyValue(state)), startup: i.startups.reduce(function (s, x) { return s + x.amount; }, 0),
      debt: Math.round(totalLoan(state)),
      idx: Object.keys(i.fundIndex).reduce(function (o, k) { o[k] = Math.round(i.fundIndex[k] * 10000) / 10000; return o; }, {})
    });
    if (i.history.length > c.historyLength) i.history.splice(0, i.history.length - c.historyLength);
    // Ved årsskiftet (siste dag i desember) lagres gevinsten så langt, som startpunkt for neste år.
    // Uten startpunkt (nytt spill eller gammel lagring) regnes alt fra start som i år.
    if (!i.yearStart) i.yearStart = { year: Engine.calendar(state.day).year, gain: 0 };
    var next = Engine.calendar(state.day + 1).year;
    if (next !== i.yearStart.year) i.yearStart = { year: next, gain: gain(state) };
  }

  // ---------- Tall ----------
  // Nettoverdi: alt du eier minus boliglånene.
  function value(state) {
    var i = inv(state);
    if (!i) return 0;
    return fundTotal(state) + propertyValue(state) + i.startups.reduce(function (s, x) { return s + x.amount; }, 0) - totalLoan(state);
  }

  function gain(state) { return value(state) - inv(state).paidIn; }

  function gainThisYear(state) {
    var i = inv(state);
    var year = Engine.calendar(state.day).year;
    return gain(state) - (i.yearStart && i.yearStart.year === year ? i.yearStart.gain : 0);
  }

  function monthlyRent(state) {
    return inv(state).properties.reduce(function (s, p) { return s + propertyRent(p); }, 0);
  }

  // Risiko 0–1: vektet svingning i det du eier (oppstart regnes som svært risikabelt, lån øker risikoen).
  function risk(state) {
    var i = inv(state), total = 0, w = 0;
    cfg().funds.forEach(function (f) { var v = i.funds[f.id].value; total += v; w += v * f.annualVolatility; });
    i.properties.forEach(function (p) { total += p.value; w += p.value * typeDef(p.type).volatility * 2; });
    i.startups.forEach(function (s) { total += s.amount; w += s.amount * 0.8; });
    if (!total) return 0;
    var r = w / total / 0.3;                          // 30 % svingning = full skala
    var net = total - totalLoan(state);
    if (net > 0) r *= total / net;                    // belåning forsterker svingningene
    return Math.max(0, Math.min(1, r));
  }

  // Kursen for ett fond de siste n månedene (til minigrafen).
  function fundSeries(state, id, n) {
    return inv(state).history.slice(-(n || 12)).map(function (r) { return r.idx ? r.idx[id] : null; })
      .filter(function (v) { return v !== null && v !== undefined; });
  }

  // Hvor langt et oppstartsselskap har kommet (0–1) mot svaret.
  function startupProgress(state, s) {
    var len = s.resolveDay - s.day;
    return len > 0 ? Math.max(0, Math.min(1, (state.day - s.day) / len)) : 1;
  }

  // Fordelingen av det du eier (brutto), til fordelingsstolpen.
  function allocation(state) {
    var i = inv(state);
    return [
      { id: 'fund', label: 'Fond', value: fundTotal(state, 'fund') },
      { id: 'safe', label: 'Trygt', value: fundTotal(state, 'safe') },
      { id: 'property', label: 'Boliger', value: propertyValue(state) },
      { id: 'startup', label: 'Oppstart', value: i.startups.reduce(function (s, x) { return s + x.amount; }, 0) }
    ];
  }

  function riskLabel(r) { return r < 0.2 ? 'Lav' : r < 0.45 ? 'Middels' : r < 0.7 ? 'Høy' : 'Svært høy'; }

  // Ved arv: arvingen får sin andel (keep) av alt.
  function split(state, keep) {
    var i = inv(state);
    Object.keys(i.funds).forEach(function (id) { i.funds[id].value *= keep; i.funds[id].paid *= keep; });
    i.properties = i.properties.slice(0, Math.round(i.properties.length * keep));
    i.paidIn *= keep;
    i.yearStart = null;
  }

  return {
    newState: newState, migrate: migrate, fundDef: fundDef, typeDef: typeDef,
    deposit: deposit, withdraw: withdraw, fundTotal: fundTotal,
    propertyPrice: propertyPrice, buyProperty: buyProperty, sellProperty: sellProperty,
    renovationCost: renovationCost, renovationProblem: renovationProblem, renovate: renovate,
    maxLoan: maxLoan, borrow: borrow, repay: repay, propertyYield: propertyYield, propertyRent: propertyRent,
    totalLoan: totalLoan, propertyValue: propertyValue,
    invest: invest, setAutoSave: setAutoSave, autoSaveAmount: autoSaveAmount, inCrisis: inCrisis,
    monthly: monthly, value: value, gain: gain, gainThisYear: gainThisYear, monthlyRent: monthlyRent,
    risk: risk, riskLabel: riskLabel, split: split, fundSeries: fundSeries, startupProgress: startupProgress, allocation: allocation
  };
})();
