// Fase 127: privatøkonomien – alle penger inn og ut av privat formue, fordelt på kilde og bruk.
// Bruk Wallet.add (inn) og Wallet.spend (ut) i stedet for `state.personalWealth +=`/`-=`.
// state.wallet = { month: { in, out }, last: { in, out, day }, history: [{ day, cash, worth, in, out }] }
var Wallet = (function () {
  'use strict';

  // Kategoriene, i den rekkefølgen de vises.
  var IN = [
    ['lonn', 'Lønn', '💼'],
    ['utbytte', 'Utbytte fra konsernet', '📈'],
    ['rivaler', 'Aksjer i rivaler', '🏆'],
    ['leie', 'Leie fra boliger', '🏠'],
    ['fond', 'Fondsutbytte', '💹'],
    ['honorar', 'Styrehonorar', '🤝'],
    ['fotball', 'Fotballklubben', '⚽'],
    ['salg', 'Salg', '🏷️'],
    ['uttak', 'Uttak fra fond', '🏦'],
    ['lan', 'Boliglån', '🏦'],
    ['annet', 'Annet', '💰']
  ];
  var OUT = [
    ['eiendeler', 'Eiendeler og vedlikehold', '🛥️'],
    ['familie', 'Familie og fritid', '👪'],
    ['gaver', 'Gaver og stiftelse', '🎁'],
    ['investeringer', 'Investeringer', '💹'],
    ['bolig', 'Boliglån og skader', '🏦'],
    ['fotball', 'Fotballklubben', '⚽'],
    ['samfunn', 'Valgkamp', '🤝'],
    ['annet', 'Annet', '💰']
  ];
  var HISTORY = 120;   // måneder i grafen

  function empty() { return { in: {}, out: {} }; }

  function ensure(state) {
    if (!state.wallet || typeof state.wallet !== 'object') state.wallet = {};
    var w = state.wallet;
    if (!w.month || !w.month.in) w.month = empty();
    if (!Array.isArray(w.history)) w.history = [];
    if (w.last === undefined) w.last = null;
    return w;
  }

  function note(state, side, cat, amount) {
    if (!(amount > 0)) return;
    var m = ensure(state).month[side];
    m[cat] = (m[cat] || 0) + amount;
  }

  // Penger inn til privat formue.
  function add(state, amount, cat) {
    amount = Number(amount) || 0;
    if (!amount) return 0;
    state.personalWealth += amount;
    if (amount > 0) note(state, 'in', cat || 'annet', amount);
    else note(state, 'out', cat || 'annet', -amount);
    return amount;
  }
  // Penger ut av privat formue.
  function spend(state, amount, cat) {
    amount = Number(amount) || 0;
    if (!amount) return 0;
    state.personalWealth -= amount;
    if (amount > 0) note(state, 'out', cat || 'annet', amount);
    else note(state, 'in', cat || 'annet', -amount);
    return amount;
  }

  function sum(o) { return Object.keys(o || {}).reduce(function (s, k) { return s + o[k]; }, 0); }

  // Ved månedsslutt (eget steg sist i Engine.SYSTEMS): måneden lagres, og formuen legges i grafen.
  function monthEnd(state) {
    var w = ensure(state);
    w.last = { in: w.month.in, out: w.month.out, day: state.day };
    w.history.push({ day: state.day, cash: Math.round(state.personalWealth), worth: Math.round(Personal.netWorth(state)),
      in: Math.round(sum(w.month.in)), out: Math.round(sum(w.month.out)) });
    if (w.history.length > HISTORY) w.history.splice(0, w.history.length - HISTORY);
    w.month = empty();
  }

  function rows(list, o) {
    return list.filter(function (c) { return (o[c[0]] || 0) >= 1; }).map(function (c) {
      return { id: c[0], label: c[1], icon: c[2], amount: Math.round(o[c[0]]) };
    }).sort(function (a, b) { return b.amount - a.amount; });
  }

  // Til visningen: forrige måned (eller måneden så langt før første månedsslutt).
  // { period: 'last' | 'now', ins, outs, totalIn, totalOut, net }
  function summary(state, period) {
    var w = ensure(state);
    var use = period || (w.last ? 'last' : 'now');
    var src = use === 'last' && w.last ? w.last : w.month;
    var ins = rows(IN, src.in), outs = rows(OUT, src.out);
    var totalIn = ins.reduce(function (s, r) { return s + r.amount; }, 0), totalOut = outs.reduce(function (s, r) { return s + r.amount; }, 0);
    return { period: use, ins: ins, outs: outs, totalIn: totalIn, totalOut: totalOut, net: totalIn - totalOut };
  }

  function history(state) { return ensure(state).history; }

  function label(side, id) {
    var c = (side === 'in' ? IN : OUT).find(function (x) { return x[0] === id; });
    return c ? c[1] : id;
  }

  return { IN: IN, OUT: OUT, ensure: ensure, add: add, spend: spend, monthEnd: monthEnd, summary: summary, history: history, label: label };
})();
