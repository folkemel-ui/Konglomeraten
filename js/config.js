// Alle tall for balansering av spillet ligger her.
// Endre verdiene her i stedet for å lete i logikken.
var Config = {
  startMoney: 10000,

  // Den ene bedriften i fase 0. Bransjevalg kommer i fase 1.
  business: {
    name: 'Kaffebaren',
    product: 'kaffe',
    unit: 'kopper',
    unitCost: 15,        // kr per kopp (bønner, melk, beger)
    startPrice: 45,      // kr per kopp
    referencePrice: 45,  // prisen der etterspørselen er "normal"
    baseDemand: 30,      // kunder per dag ved referansepris
    elasticity: 1.6,     // hvor mye kundene reagerer på pris (høyere = mer prisfølsomme)
    capacity: 80,        // maks kopper du rekker å lage per dag
    startProduction: 30, // kopper per dag ved start
    spoilRate: 0.6,      // andel av usolgt lager som må kastes hver kveld
    rent: 6000           // husleie, betales hver 30. dag
  },

  // Etterspørselen varierer litt fra dag til dag, og er høyere i helgen.
  demandNoise: 0.2,      // ±20 %
  weekendBoost: 1.3,

  monthLength: 30,
  historyLength: 120,    // antall dager pengegrafen husker
  logLength: 60,

  // Millisekunder per spilldag for hver hastighet.
  speeds: { 1: 1000, 2: 500, 5: 200 }
};
