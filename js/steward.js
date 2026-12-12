// Fase 94: forvalteren. Tar seg av fondene og den faste sparingen etter en profil (Config.investments.steward),
// mot et lite honorar, og gir én kort rapport i måneden i stedet for mange små valg. Ren logikk.
// state.steward = { invest: { on, profile, since, fees, reports: [{ day, saved, moved, fee, value, change }] },
//                   insure: { on, last: { day, added, dropped } },            fase 95: forsikringene etter profilen
//                   give:   { on, cause, budget, total, last: { day, amount, cause, skipped } } }   fase 95: fast gave hver måned
var Steward = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.investments.steward; }
  function profiles() { return cfg().profiles; }
  function profile(id) { return profiles().find(function (p) { return p.id === id; }) || null; }

  function ensure(state) {
    if (!state.steward) state.steward = {};
    var s = state.steward;
    if (!s.invest) s.invest = { on: false, profile: 'balansert', since: null, fees: 0, reports: [] };
    if (!s.invest.reports) s.invest.reports = [];
    if (typeof s.invest.cash !== 'number') s.invest.cash = 0;   // fase 120: andel av ledige penger hver måned
    if (!s.insure) s.insure = { on: false, last: null };
    if (!s.give) s.give = { on: false, cause: 'lokal', budget: cfg().giveBudgets[1], total: 0, last: null };
    return s;
  }
  function inv(state) { return ensure(state).invest; }
  function active(state) {
    return !!(state.steward && state.steward.invest && state.steward.invest.on) &&
      (typeof Focus === 'undefined' || Focus.on(state, 'investments'));
  }

  // Ta på forvalteren med en profil. Problemet som tekst, eller null.
  function startProblem(state, id) {
    if (!profile(id)) return 'Ukjent profil';
    var x = inv(state);
    if (x.on && x.profile === id) return 'Forvalteren følger allerede denne profilen';
    return null;
  }
  function start(state, id) {
    if (startProblem(state, id)) return false;
    var x = inv(state), was = x.on;
    x.on = true;
    x.profile = id;
    if (!was) x.since = state.day;
    Engine.inArea('privat', function () {
      Engine.log(state, 'info', '📊 ' + (was ? 'Forvalteren følger nå profilen «' : 'Forvalteren tar seg av fondene og sparingen, profil «') +
        profile(id).label + '». Første rapport kommer ved månedsslutt.');
    });
    return true;
  }
  // Du tar over igjen: fondene står som de er, og den faste sparingen er som du satte den sist.
  function stop(state) {
    var x = inv(state);
    if (!x.on) return false;
    x.on = false;
    Engine.inArea('privat', function () { Engine.log(state, 'info', '📊 Du tar over fondene selv igjen. Forvalteren har tatt ' + fmt(x.fees) + ' i honorar i alt.'); });
    return true;
  }

  function fundsValue(state) { return Investments.fundTotal(state); }
  // Hvor mye som spares i måneden med profilen (lønna etter skatt × andelen).
  function saveAmount(state, id) {
    var p = profile(id || inv(state).profile);
    return p ? Math.round((state.person.salary || 0) * (1 - Config.person.incomeTax) * p.save) : 0;
  }
  // Fase 120: bufferen på privatkontoen som forvalteren ikke rører, og det den setter inn av resten denne måneden.
  function cashReserve(state) {
    return Math.max(cfg().cashReserveMin, Math.round((state.person.salary || 0) * (1 - Config.person.incomeTax) * cfg().cashReserve));
  }
  function cashAmount(state) {
    var share = inv(state).cash || 0;
    return share > 0 ? Math.floor(Math.max(0, state.personalWealth - cashReserve(state)) * share) : 0;
  }
  function setCash(state, share) {
    share = Number(share);
    if (cfg().cashShares.indexOf(share) < 0) return false;
    var x = inv(state);
    if (x.cash === share) return false;
    x.cash = share;
    Engine.inArea('privat', function () {
      Engine.log(state, 'info', '📊 ' + (share ? 'Forvalteren setter inn ' + Math.round(share * 100) + ' % av de ledige pengene hver måned, over en buffer på ' + fmt(cashReserve(state)) + '.'
        : 'Forvalteren setter ikke inn ledige penger lenger.'));
    });
    return true;
  }
  function feeMonth(state) { return Math.round(fundsValue(state) * cfg().feeYear / 12); }

  // Flytter penger mellom fondene uten å ta dem ut (paidIn er uendret, paid følger med).
  function move(state, from, to, amount) {
    var f = state.investments.funds[from], t = state.investments.funds[to];
    if (!f || !t || amount <= 0 || f.value <= 0) return 0;
    amount = Math.min(amount, f.value);
    var paid = f.paid * amount / f.value;
    f.paid -= paid; f.value -= amount;
    t.paid += paid; t.value += amount;
    return amount;
  }

  // Fondene tilbake til profilen. Gir beløpet som ble flyttet (0 når alt er innenfor båndet).
  function rebalance(state, p) {
    var funds = state.investments.funds, total = fundsValue(state);
    if (total <= 0) return 0;
    var ids = Object.keys(funds), off = ids.some(function (id) {
      return Math.abs(funds[id].value / total - (p.weights[id] || 0)) > cfg().band;
    });
    if (!off) return 0;
    var over = [], under = [];
    ids.forEach(function (id) {
      var diff = funds[id].value - total * (p.weights[id] || 0);
      if (diff > 0.5) over.push({ id: id, amount: diff });
      else if (diff < -0.5) under.push({ id: id, amount: -diff });
    });
    var moved = 0, u = 0;
    over.forEach(function (o) {
      while (o.amount > 0.5 && u < under.length) {
        var m = move(state, o.id, under[u].id, Math.min(o.amount, under[u].amount));
        o.amount -= m; under[u].amount -= m; moved += m;
        if (under[u].amount <= 0.5) u++;
        if (!m) break;
      }
    });
    return Math.round(moved);
  }

  // Månedsslutt (fra Investments.monthly, i stedet for den vanlige faste sparingen).
  function monthly(state) {
    if (!active(state)) return false;
    var x = inv(state), p = profile(x.profile) || profile('balansert');
    var before = fundsValue(state), funds = state.investments.funds;
    // Honoraret tas fra fondene, likt fordelt (paid er uendret, så det trekker fra avkastningen).
    var fee = before > 0 ? Math.min(feeMonth(state), before) : 0;
    if (fee > 0) Object.keys(funds).forEach(function (id) { funds[id].value -= fee * funds[id].value / before; });
    // Sparingen fordeles etter profilen.
    var saved = Math.min(saveAmount(state, p.id) + cashAmount(state), Math.floor(state.personalWealth));   // fase 120: også ledige penger
    if (saved > 0) {
      var left = saved;
      Object.keys(p.weights).forEach(function (id, i, all) {
        var part = i === all.length - 1 ? left : Math.round(saved * p.weights[id]);
        if (part > 0 && Investments.deposit(state, part, id, true)) left -= part;
      });
    }
    var moved = rebalance(state, p);
    var value = fundsValue(state), last = x.reports[0];
    var report = { day: state.day, profile: p.id, saved: saved, moved: moved, fee: Math.round(fee), value: Math.round(value),
      change: last ? Math.round(value - last.value - saved) : null };
    x.fees += report.fee;
    x.reports.unshift(report);
    if (x.reports.length > cfg().reports) x.reports.length = cfg().reports;
    Engine.inArea('privat', function () { Engine.log(state, 'info', '📊 ' + reportText(report)); });
    return true;
  }

  // Rapporten i én linje (loggen, månedsrapporten og kortet).
  function reportText(r) {
    var parts = [];
    if (r.saved) parts.push('satte inn ' + fmt(r.saved));
    if (r.moved) parts.push('flyttet ' + fmt(r.moved) + ' tilbake til profilen');
    if (r.fee) parts.push('honorar ' + fmt(r.fee));
    var head = 'Forvalteren' + (parts.length ? ': ' + parts.join(', ') + '.' : ': ingen endringer.');
    var tail = ' Fondene er verdt ' + fmt(r.value) + (r.change === null ? '.' : ', ' + (r.change >= 0 ? '+' : '−') + fmt(Math.abs(r.change)) + ' i avkastning etter honorar.');
    return head + tail;
  }
  function lastReport(state) { var x = state.steward && state.steward.invest; return x && x.reports.length ? x.reports[0] : null; }

  // Hvordan fondene er fordelt nå mot profilen (til visningen).
  function mix(state, id) {
    var p = profile(id || inv(state).profile), total = fundsValue(state), funds = state.investments.funds;
    return Config.investments.funds.map(function (f) {
      return { id: f.id, icon: f.icon, label: f.label, target: p ? p.weights[f.id] || 0 : 0, now: total > 0 ? funds[f.id].value / total : 0 };
    }).filter(function (r) { return r.target > 0 || r.now > 0; });
  }

  // ---------- Fase 95: forsikringene ----------
  // En forsikring er verdt det når den i snitt dekker minst profile.insure × premien (Insurance.risk).
  function insureWanted(state, id) {
    var p = profile(inv(state).profile) || profile('balansert'), r = Insurance.risk(state, id);
    return r.premiumYear > 0 && r.covered >= r.premiumYear * p.insure;
  }
  function insurePlan(state) {
    return Config.insurance.types.map(function (t) {
      var want = insureWanted(state, t.id), has = Insurance.has(state, t.id);
      return { id: t.id, label: t.label, want: want, has: has, change: want !== has };
    });
  }
  // Tegner og sier opp etter planen. Gir { added, dropped } (navn).
  function insureCheck(state) {
    var s = Insurance.ensure(state), added = [], dropped = [];
    insurePlan(state).forEach(function (r) {
      if (!r.change) return;
      if (r.want) { s.active[r.id] = state.day; added.push(r.label); } else { delete s.active[r.id]; dropped.push(r.label); }
    });
    var x = ensure(state).insure;
    if (added.length || dropped.length) {
      x.last = { day: state.day, added: added, dropped: dropped };
      Engine.log(state, 'info', '📊 Forvalteren ' + [added.length ? 'tegnet «' + added.join('» og «') + '»' : '',
        dropped.length ? 'sa opp «' + dropped.join('» og «') + '»' : ''].filter(Boolean).join(' og ') + '.');
    }
    return { added: added, dropped: dropped };
  }
  function setInsure(state, on) {
    var x = ensure(state).insure;
    if (!!x.on === !!on) return false;
    x.on = !!on;
    if (on) insureCheck(state);
    else Engine.log(state, 'info', '📊 Du styrer forsikringene selv igjen.');
    return true;
  }
  // Ved månedsslutt, før premien (fra Engine.tick).
  function insureMonthly(state) {
    if (!(state.steward && state.steward.insure && state.steward.insure.on)) return null;
    return insureCheck(state);
  }

  // ---------- Fase 95: fast gave ----------
  function giveProblem(state, budget, causeId) {
    if (cfg().giveBudgets.indexOf(Number(budget)) < 0) return 'Ukjent beløp';
    if (!Config.charity.causes.some(function (c) { return c.id === causeId; })) return 'Ukjent formål';
    return null;
  }
  function setGive(state, on, budget, causeId) {
    var x = ensure(state).give;
    if (on) {
      budget = Number(budget || x.budget); causeId = causeId || x.cause;
      if (giveProblem(state, budget, causeId)) return false;
      var was = x.on;
      x.on = true; x.budget = budget; x.cause = causeId;
      Engine.inArea('privat', function () {
        Engine.log(state, 'info', '📊 Forvalteren gir ' + fmt(budget) + ' i måneden til ' + Charity.cause(causeId).label.toLowerCase() + (was ? ' fra nå.' : ', første gang ved månedsslutt.'));
      });
      return true;
    }
    if (!x.on) return false;
    x.on = false;
    Engine.inArea('privat', function () { Engine.log(state, 'info', '📊 Den faste gaven er stoppet. Forvalteren ga ' + fmt(x.total) + ' i alt.'); });
    return true;
  }
  // Ved månedsslutt (fra Personal, privat område). Gir beløpet som ble gitt (0 når det ikke var penger).
  function giveMonthly(state) {
    var x = state.steward && state.steward.give;
    if (!x || !x.on) return 0;
    if (state.personalWealth < x.budget) {
      x.last = { day: state.day, amount: 0, cause: x.cause, skipped: true };
      Engine.log(state, 'warn', '📊 Forvalteren hoppet over gaven denne måneden. Du har ikke ' + fmt(x.budget) + ' på konto.');
      return 0;
    }
    if (!Charity.give(state, x.cause, x.budget)) return 0;
    x.total += x.budget;
    x.last = { day: state.day, amount: x.budget, cause: x.cause, skipped: false };
    return x.budget;
  }
  function lastGift(state) { var x = state.steward && state.steward.give; return x && x.on && x.last ? x.last : null; }

  return { insureWanted: insureWanted, insurePlan: insurePlan, insureCheck: insureCheck, setInsure: setInsure, insureMonthly: insureMonthly,
    giveProblem: giveProblem, setGive: setGive, giveMonthly: giveMonthly, lastGift: lastGift,
    ensure: ensure, profiles: profiles, profile: profile, active: active, start: start, startProblem: startProblem, stop: stop,
    monthly: monthly, rebalance: rebalance, saveAmount: saveAmount, cashReserve: cashReserve, cashAmount: cashAmount, setCash: setCash, feeMonth: feeMonth, reportText: reportText, lastReport: lastReport, mix: mix };
})();
