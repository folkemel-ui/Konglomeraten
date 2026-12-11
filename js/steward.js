// Fase 94: forvalteren. Tar seg av fondene og den faste sparingen etter en profil (Config.investments.steward),
// mot et lite honorar, og gir én kort rapport i måneden i stedet for mange små valg. Ren logikk.
// state.steward = { invest: { on, profile, since, fees, reports: [{ day, saved, moved, fee, value, change }] } }
//   Fase 95 legger til forsikring og veldedighet ved siden av invest.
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
    var saved = Math.min(saveAmount(state, p.id), Math.floor(state.personalWealth));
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

  return { ensure: ensure, profiles: profiles, profile: profile, active: active, start: start, startProblem: startProblem, stop: stop,
    monthly: monthly, rebalance: rebalance, saveAmount: saveAmount, feeMonth: feeMonth, reportText: reportText, lastReport: lastReport, mix: mix };
})();
