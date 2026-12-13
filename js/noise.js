// Fase 146: tilfeldighetene i et register. Moduler som trenger tilfeldige tall uten å endre hovedstrømmen rand(),
// bruker Investments.dayNoise(dag, frø). Frøene står her med navn, så koden skriver navnet i stedet for tallet:
//   Noise.day(dag, 'navn', ekstra)  =  Investments.dayNoise(dag, base + ekstra)
// base og span: frøene base … base + span − 1 hører til navnet (ekstra må være mindre enn span).
// Tallene er de samme som før registeret, så alle spill gir samme tall. Ikke endre en base: da endres spillene.
// Nye tilfeldigheter får et ledig område (testen i tests/noise146.test.js sjekker at områdene ikke overlapper).
var Noise = (function () {
  'use strict';

  var SEEDS = {
    // Investeringer
    fundIdle:        { base: 0, span: 6, text: 'Kursen til fond du ikke eier (ekstra = fondets nummer)' },
    marketStart:     { base: 5, span: 1, text: 'Hvor markedssyklusen starter (dagen + 7)' },
    marketPeriod:    { base: 50, span: 1, text: 'Lengden på en ny markedssyklus' },
    buildDelay:      { base: 300, span: 97, text: 'Forsinkelser i utbyggingen (ekstra = prosjekt-id % 97)' },
    insuranceDamage: { base: 301, span: 1, text: 'Brann og innbrudd' },
    collectHold:     { base: 500, span: 97, text: 'Samleobjekter: verdien endrer seg (ekstra = id % 97)' },
    collectSale:     { base: 700, span: 97, text: 'Samleobjekter: budet ved salg (ekstra = id % 97)' },
    collectLots:     { base: 900, span: 1, text: 'Månedens auksjon (dagen er månedens første dag)' },
    // Rivaler og verden
    rivalGrowth:     { base: 1300, span: 100, text: 'Rivalenes vekst (dagen er måneden, ekstra = rivalens plass i lista)' },
    fxRisk:          { base: 1600, span: 100, text: 'Valutakursen i land med risiko (ekstra = landets plass i lista)' },
    marketRisk:      { base: 1700, span: 100, text: 'Valutakrise og uro (ekstra = landets plass i lista)' },
    // Romfart
    satellites:      { base: 1900, span: 1, text: 'Satellittene' },
    frontier:        { base: 1950, span: 1, text: 'Asteroider, solkraft og månebyen' },
    // Avisen
    newsMonth:       { base: 2400, span: 1, text: 'Månedens avissaker (dagen er måneden)' },
    newsVoice:       { base: 2500, span: 997, text: 'Ordlyden i overskriftene (ekstra = en hash av sakstypen, 0–996)' },
    // Franchise
    franchiseApplicants: { base: 3200, span: 100, text: 'Søkerne (ekstra = antall solgt)' },
    franchiseHome:   { base: 3300, span: 1, text: 'Dårlig omtale hjemme ved månedsslutt' },
    franchiseAbroadSale: { base: 3400, span: 100, text: 'Salg i utlandet (ekstra = antall land fra før)' },
    franchiseAbroad: { base: 3500, span: 1, text: 'Dårlig omtale i utlandet ved månedsslutt' },
    // Fotball
    football:        { base: 5000, span: 100, text: 'Fotball (ekstra: 1 sesong, 2 cup, 3 Europa, 4 akademi, 5 og 6 trener, 6 sluttspill, 7 overganger)' },
    footballLeague:  { base: 5100, span: 100, text: 'Seriekampene (ekstra = runden)' },
    footballInjury:  { base: 5200, span: 1, text: 'Skader og røde kort' },
    footballMatch:   { base: 5300, span: 1, text: 'Kampreferatet' },
    footballEvents:  { base: 5400, span: 1, text: 'Konserter på stadion' },
    // Kunder, samfunn, fly
    reviews:         { base: 7000, span: 1, text: 'Anmeldelsene' },
    election:        { base: 7100, span: 1, text: 'Valg til bystyret og Stortinget' },
    scandal:         { base: 7200, span: 1, text: 'Habilitetssak i samfunnsvervene' },
    prize:           { base: 7200, span: 1, text: 'Vinneren av stiftelsens pris (samme frø som scandal, se SHARED)' },
    airFuel:         { base: 7400, span: 1, text: 'Drivstoffprisen' },
    airGround:       { base: 7450, span: 1, text: 'Fly på bakken for reparasjon' },
    airLowCost:      { base: 7500, span: 1, text: 'Lavprisselskapet' },
    // Oppkjøp av rivaler
    rivalAnswer:     { base: 9800, span: 100, text: 'Styrets svar på budet (ekstra = rivalens plass i lista)' },
    rivalCities:     { base: 9900, span: 1, text: 'Byene til selskapene du får med en rival' },
    // Ny by og Mars
    newCity:         { base: 10400, span: 100, text: 'Hendelsene i den nye byen (ekstra = etappen)' },
    marsStorm:       { base: 10600, span: 1, text: 'Støvstormer på Mars' },
    marsPressure:    { base: 10700, span: 97, text: 'Trykkfall i selskaper på Mars (ekstra = id % 97)' },
    // Visningen
    aurora:          { base: 13600, span: 1, text: 'Nordlyset i rombildet' }
  };

  // Overlapp som fantes før registeret. De beholdes, så spillene gir samme tall som før; nye frø skal ikke overlappe.
  var SHARED = [
    ['fundIdle', 'marketStart', 'Fond nr. 5 og syklusstarten, men syklusen bruker dagen + 7 og bare ved første oppstart'],
    ['buildDelay', 'insuranceDamage', 'Prosjekt-id % 97 = 1 gir samme frø som brann og innbrudd samme dag'],
    ['scandal', 'prize', 'Habilitetssaken og prisen deler frø (prisen deles ut i desember)'],
    ['newsVoice', 'franchiseApplicants', 'Hashen av sakstypen kan treffe franchisefrøene'],
    ['newsVoice', 'franchiseHome', 'Som over'],
    ['newsVoice', 'franchiseAbroadSale', 'Som over']
  ];

  function seed(name, extra) {
    var s = SEEDS[name];
    if (!s) throw new Error('Ukjent frø: ' + name);
    return s.base + (extra || 0);
  }
  // Tilfeldige tall for en dag og et navn: samme dag og samme navn gir samme rekke.
  function day(d, name, extra) { return Investments.dayNoise(d, seed(name, extra)); }

  return { SEEDS: SEEDS, SHARED: SHARED, seed: seed, day: day };
})();
