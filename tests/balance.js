// Balansetest: lar boten (tests/bot.js) spille mange spill og sjekker at tallene holder seg innenfor rimelige grenser.
// Kjør: node tests/balance.js   (valgfritt antall spill per bransje: node tests/balance.js 20)
// Avslutter med feilkode 1 hvis noe er utenfor grensene, så den kan brukes etter større endringer i balansen.
var T = require('./run');
var Bot = require('./bot');

var GAMES = Number(process.argv[2]) || 16;
var YEARS = [1, 2, 3, 5];

// Grenser for hver bransje: andel konkurser og median verdi (selskapsverdi x eierandel + kassa) etter år.
// Satt rundt resultatene i fase 11 (16 spill), med omtrent 3x margin hver vei. Boten spiller godt, så en
// vanlig spiller ligger trolig lavere. Juster bevisst når spillet endres – testen skal fange endringer ingen har tenkt over.
var BANDS = {
  kaffebar: { maxBankrupt: 0.2, value: { 1: [300e3, 5e6], 2: [10e6, 120e6], 3: [25e6, 250e6], 5: [80e6, 800e6] } },
  klesmerke: { maxBankrupt: 0.2, value: { 1: [1e6, 10e6], 2: [20e6, 200e6], 3: [40e6, 400e6], 5: [120e6, 1.2e9] } }
};

function median(a) { var b = a.slice().sort(function (x, y) { return x - y; }); return b.length ? b[Math.floor(b.length / 2)] : NaN; }
function short(n) {
  var a = Math.abs(n);
  return a >= 1e6 ? (n / 1e6).toFixed(1) + ' M' : a >= 1e3 ? Math.round(n / 1e3) + ' k' : String(Math.round(n));
}

function playOne(ind, seed) {
  var w = T.world({ seed: seed });
  var s = w.Engine.newGame(ind, 'Botfirma', 'Bo Bot');
  var snaps = {}, firstSub = null, konsernDay = null;
  for (var d = 1; d <= 360 * YEARS[YEARS.length - 1] && !s.gameOver; d++) {
    Bot.day(w, s);
    w.Engine.tick(s, w.rand);
    Bot.decide(w, s);
    w.Advisor.unlockTabs(s);
    if (!konsernDay && s.ui.unlocked.konsern) konsernDay = s.day;
    if (!firstSub && s.subsidiaries.length) firstSub = s.day;
    if (s.day % 360 === 0) {
      snaps[s.day / 360] = {
        value: s.money + w.Engine.valuation(s) * s.ownership / 100,
        profit: s.lastMonthProfit, employees: s.employees.length, outlets: s.business.outlets, subs: s.subsidiaries.length
      };
    }
  }
  var last = 'kassa ' + short(s.money) + ', gjeld ' + short(w.Engine.debt(s)) + ', ansatte ' + s.employees.length +
    ', datterselskaper ' + s.subsidiaries.length + ', forfalt ' + s.bills.filter(function (b) { return b.overdue; }).map(function (b) { return b.text + ' ' + short(b.amount); }).join('; ');
  return { last: last, over: s.gameOver ? s.gameOverKind : null, day: s.day, snaps: snaps, konsernDay: konsernDay, firstSub: firstSub,
    reason: s.gameOverReason };
}

var failed = [];
var start = Date.now();
Object.keys(BANDS).forEach(function (ind) {
  var games = [];
  for (var seed = 1; seed <= GAMES; seed++) games.push(playOne(ind, seed));
  var bankrupt = games.filter(function (g) { return g.over === 'bankrupt'; });
  var band = BANDS[ind];
  console.log('\n' + ind + ': ' + games.length + ' spill, ' + bankrupt.length + ' konkurs' +
    (bankrupt.length ? ' (dag ' + bankrupt.map(function (g) { return g.day; }).join(', ') + ')' : ''));
  bankrupt.forEach(function (g) { console.log('  Konkurs dag ' + g.day + ': ' + g.reason + ' | ' + g.last); });
  console.log('  Konsern låst opp (median dag): ' + median(games.map(function (g) { return g.konsernDay || Infinity; })) +
    ', første datterselskap (median dag): ' + median(games.map(function (g) { return g.firstSub || Infinity; })));
  YEARS.forEach(function (y) {
    var at = games.map(function (g) { return g.snaps[y]; }).filter(Boolean);
    if (!at.length) return;
    var v = median(at.map(function (x) { return x.value; }));
    console.log('  År ' + y + ': verdi ' + short(v) + ' (spredning ' + short(Math.min.apply(null, at.map(function (x) { return x.value; }))) + '–' +
      short(Math.max.apply(null, at.map(function (x) { return x.value; }))) + '), overskudd/mnd ' + short(median(at.map(function (x) { return x.profit; }))) +
      ', ansatte ' + median(at.map(function (x) { return x.employees; })) + ', utsalg ' + median(at.map(function (x) { return x.outlets; })) +
      ', datterselskaper ' + median(at.map(function (x) { return x.subs; })));
    var lim = band.value[y];
    if (lim && (v < lim[0] || v > lim[1])) failed.push(ind + ' år ' + y + ': median verdi ' + short(v) + ' er utenfor ' + short(lim[0]) + '–' + short(lim[1]));
  });
  if (bankrupt.length / games.length > band.maxBankrupt) {
    failed.push(ind + ': ' + bankrupt.length + ' av ' + games.length + ' gikk konkurs (grense ' + Math.round(band.maxBankrupt * 100) + ' %)');
  }
});
console.log('\nTid: ' + ((Date.now() - start) / 1000).toFixed(1) + ' s');
if (failed.length) {
  console.log('\nUTENFOR GRENSENE:\n  ' + failed.join('\n  '));
  process.exit(1);
}
console.log('OK – balansen er innenfor grensene.');
