// Testløp for en ekte lagring: node tests/savecheck.js <lagring.json> [dager]
// Laster en eksportert lagring (UISettings.exportSave), spiller videre (standard 360 dager) og ser etter feil:
// krasj, NaN, tid per dag, varsler som står nesten hele tiden, og at de nye delene (fly, franchise, klubb,
// patenter, daglig leder) gir fornuftige tall. Lagringen endres ikke, og ingenting skrives til prosjektet.
// Lagringer er spillernes egne data: legg dem aldri i prosjektet.
var fs = require('fs');
var T = require('./run');

var file = process.argv[2], days = Number(process.argv[3] || 360);
if (!file) { console.log('Bruk: node tests/savecheck.js <lagring.json> [dager]'); process.exit(1); }
var w = T.world();
var s = w.Save.importText(fs.readFileSync(file, 'utf8'));
if (!s) { console.log('Filen er ikke en gyldig lagring.'); process.exit(1); }
s = w.Engine.ensureFields(s);
var E = w.Engine, f = function (n) { return E.formatMoney(Math.round(n || 0)); };
var problems = [];

function line(label) {
  console.log('\n== ' + label + ': dag ' + s.day + ' (' + E.dateText(s.day) + ')' + (s.gameOver ? ' – spillet er slutt (' + s.gameOver.kind + ')' : ''));
  console.log('  ' + s.business.name + ' (' + s.industry + ') · kasse ' + f(s.money) + ' · gjeld ' + f(E.debt(s)) + ' · verdi ' + f(E.valuation(s)) +
    ' · privat ' + f(s.personalWealth) + ' · resultat forrige måned ' + f(s.lastMonthProfit));
  console.log('  ' + s.subsidiaries.length + ' datterselskaper · ' + s.business.outlets + ' utsalg · ' + s.employees.length + ' ansatte · omdømme ' +
    Math.round(s.reputation) + ' · pris ' + s.business.price + ' · kunder ' + Math.round(E.expectedDemand(s)) + ' / kapasitet ' + Math.round(E.capacity(s)));
  var a = s.airline;
  if (a) {
    // Fase 102: tallene nå (med sesongen) ved siden av forrige måned
    var fig = w.Airline.figures(s), rn = w.Airline.routesNow(s), losing = Object.keys(rn).filter(function (k) { return rn[k].losing; }).length;
    console.log('  Fly: ' + a.planes.length + ' fly, ' + a.routes.length + ' ruter · nå ' + f(fig.profitMonth) + '/mnd før skatt (belegg ' + Math.round(fig.load * 100) + ' %)' +
      (a.last ? ' · forrige måned ' + f(a.last.profit) + ' (belegg ' + Math.round(a.last.load * 100) + ' %)' : '') + (losing ? ' · ' + losing + ' taper ved alle priser' : ''));
  }
  if (s.franchise && s.franchise.list.length) console.log('  Franchise: ' + s.franchise.list.length + ' av ' + w.Franchise.limit(s) + ', royalty ' + f(s.franchise.lastRoyalty));
  if (s.club && s.club.members) console.log('  Klubb: ' + Math.round(s.club.members) + ' medlemmer, ' + w.Club.monthlyVisits(s) + ' besøk i måneden');
  if (s.patents && s.patents.length) {
    var lic = 0, ex = 0, better = 0;
    s.patents.forEach(function (p) { var c = w.Patents.compare(s, p); lic += c.license; if (c.can) { ex += c.exclusive; if (c.best !== p.mode) better++; } });
    console.log('  Patenter: ' + s.patents.length + ' · lisens i alt ' + f(lic) + '/mnd · eksklusivt i alt ≈ ' + f(ex) + '/mnd · ' + better + ' står på det dårligste valget');
  }
  var m = w.Manager.trialStatus(s);
  if (m) console.log('  Daglig leder: ' + m.now);
}

line('Lastet');
var alertDays = {}, lessons = [], t0 = Date.now(), done = 0;
var log0 = E.log;
E.log = function (st, type, text) { if (/👔/.test(text)) lessons.push(st.day + ': ' + text); return log0.apply(null, arguments); };
for (; done < days && !s.gameOver; done++) {
  try { E.tick(s, w.rand); } catch (e) { problems.push('Krasj dag ' + s.day + ': ' + e.stack.split('\n').slice(0, 4).join(' / ')); break; }
  w.Advisor.alerts(s).forEach(function (x) { alertDays[x.id] = (alertDays[x.id] || 0) + 1; });
}
E.log = log0;
var ms = (Date.now() - t0) / Math.max(1, done);
try { T.noNaN(s); } catch (e) { problems.push('NaN: ' + e.message); }
if (ms > 5) problems.push('Treg: ' + ms.toFixed(2) + ' ms per dag (budsjettet er 5)');
Object.keys(alertDays).forEach(function (id) {
  if (done >= 60 && alertDays[id] > done * 0.8) problems.push('Varselet «' + id + '» sto ' + alertDays[id] + ' av ' + done + ' dager – er terskelen for lav?');
});
if (s.business.manager && done >= 60 && !lessons.length && !(s.business.manager.pricing && s.business.manager.pricing.rest > s.day)) {
  problems.push('Daglig leder har ikke lært noe om prisen på ' + done + ' dager.');
}
line('Etter ' + done + ' dager (' + ms.toFixed(2) + ' ms per dag)');
console.log('\nVarsler (dager): ' + (Object.keys(alertDays).map(function (k) { return k + ' ' + alertDays[k]; }).join(', ') || 'ingen'));
if (lessons.length) console.log('Daglig leder (første ' + Math.min(5, lessons.length) + ' av ' + lessons.length + '):\n  ' + lessons.slice(0, 5).join('\n  '));
console.log(problems.length ? '\nFUNN:\n- ' + problems.join('\n- ') : '\nIngen funn.');
process.exitCode = problems.length ? 1 : 0;
