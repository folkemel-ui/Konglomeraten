// Alle tall for balansering av spillet ligger her.
// Endre verdiene her i stedet for å lete i logikken.
var Config = {
  startMoney: 10000,

  // Bransjer spilleren kan starte i. Flere kommer senere (app-utvikling, matbil, verksted).
  industries: {
    kaffebar: {
      label: 'Kaffebar',
      defaultName: 'Kaffebaren',
      description: 'Jevn strøm av kunder som betaler med en gang. Lav margin, og kaffe som ikke selges må kastes.',
      pros: ['Kundene betaler kontant', 'Mange kunder i helgen'],
      cons: ['Usolgt kaffe kastes', 'Høy husleie'],
      product: 'kaffe',
      unit: 'kopper',
      unitCost: 15,          // kr per kopp, betales kontant med en gang
      startPrice: 45,
      referencePrice: 45,    // prisen der etterspørselen er "normal"
      baseDemand: 25,        // kunder per dag ved referansepris og 4 timer salg
      elasticity: 1.6,       // høyere = kundene er mer prisfølsomme
      unitsPerHour: 12,      // hvor mye du lager per time i produksjon
      startProduction: 30,
      spoilRate: 0.6,        // andel av usolgt lager som kastes hver kveld
      rent: 7000,
      weekendBoost: 1.3,
      creditShare: 0,        // andel av salget som betales senere (faktura)
      creditDays: 0,
      supplierCreditDays: 0, // 0 = råvarer betales kontant
      supplierCreditLimit: 0,
      adminNeeded: 2,        // timer papirarbeid per dag
      startHours: { production: 3, sales: 5, admin: 2 }
    },
    klesmerke: {
      label: 'Klesmerke',
      defaultName: 'Sømfabrikken',
      description: 'Høy fortjeneste per plagg og ingenting blir dårlig. Men butikkene betaler først etter 30 dager, og stoffet kjøpes på kreditt.',
      pros: ['Høy margin', 'Lageret holder seg', 'Stoff på 14 dagers kreditt'],
      cons: ['Butikker betaler etter 30 dager', 'Få, men dyre salg', 'Mye papirarbeid'],
      product: 'klær',
      unit: 'plagg',
      unitCost: 120,
      startPrice: 349,
      referencePrice: 349,
      baseDemand: 3.5,
      elasticity: 1.3,
      unitsPerHour: 1.5,
      startProduction: 4,
      spoilRate: 0,
      rent: 3500,
      weekendBoost: 1.1,
      creditShare: 0.6,
      creditDays: 30,
      supplierCreditDays: 14,
      supplierCreditLimit: 25000,
      adminNeeded: 3,
      startHours: { production: 3, sales: 4, admin: 3 }
    }
  },

  // Garasjefasen: du gjør alt selv.
  hoursPerDay: 10,
  // Salgseffekt: 0.4 + 0.3 * kvadratroten av salgstimer. 0 t = 40 %, 4 t = 100 %, 9 t = 130 %.
  salesBase: 0.4,
  salesPerSqrtHour: 0.3,

  // Papirarbeid som hoper seg opp. Over terskelen betales ikke regninger automatisk,
  // og fakturaer til kunder sendes ikke.
  adminBacklogThreshold: 3,
  adminBacklogMax: 30,

  // Regninger
  lateFeeRate: 0.05,     // purregebyr som andel av beløpet
  lateFeeMin: 100,
  graceDays: 14,         // dager en regning kan være forfalt før konkurs
  invoiceEveryDays: 7,   // leverandører og butikker faktureres ukentlig

  // Banklån
  loan: {
    options: [10000, 25000, 50000],
    maxDebt: 50000,
    annualRate: 0.09,
    months: 12
  },

  // Investor
  investor: {
    firstOfferDay: 20,
    daysBetweenOffers: 90,
    minValuation: 40000,
    profitMultiple: 12,  // selskapsverdi = 12 x forrige måneds overskudd
    shareTaken: 0.25,    // investoren tar 25 % av selskapet per runde
    minOwnership: 50     // ingen nye tilbud når du eier 50 % eller mindre
  },

  demandNoise: 0.2,
  monthLength: 30,
  historyLength: 120,
  logLength: 80,

  // Millisekunder per spilldag for hver hastighet.
  speeds: { 1: 1000, 2: 500, 5: 200 }
};
