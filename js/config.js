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
      startHours: { production: 3, sales: 5, admin: 2 },
      // Forsyningskjede: råvarer (kaffebønner, melk, beger) per kopp.
      rawLabel: 'kaffebønner og melk',
      storageBase: 600,      // hvor mange kopper råvarer bakrommet rommer
      startRawStock: 200,
      defaultSupplier: 'grossist',
      suppliers: [
        { id: 'brenner', name: 'Lokalt kaffebrenneri', price: 18, leadDays: 1, reliability: 0.97, minOrder: 50, creditDays: 0 },
        { id: 'grossist', name: 'Storkjøkken-grossisten', price: 15, leadDays: 3, reliability: 0.9, minOrder: 100, creditDays: 0 },
        { id: 'import', name: 'Direkteimport fra Brasil', price: 10, leadDays: 12, reliability: 0.7, minOrder: 400, creditDays: 0 }
      ],
      // Konkurrentenes navn i denne bransjen.
      competitorNames: { lavpris: 'KaffeKupp', premium: 'Bønne & Børst', holding: 'Nordlys Holding' }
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
      startHours: { production: 3, sales: 4, admin: 3 },
      rawLabel: 'stoff',
      storageBase: 120,
      startRawStock: 40,
      defaultSupplier: 'europa',
      suppliers: [
        { id: 'veveri', name: 'Norsk veveri', price: 150, leadDays: 2, reliability: 0.97, minOrder: 10, creditDays: 14 },
        { id: 'europa', name: 'Europeisk stoffgrossist', price: 120, leadDays: 5, reliability: 0.9, minOrder: 20, creditDays: 14 },
        { id: 'asia', name: 'Fabrikk i Asia', price: 80, leadDays: 25, reliability: 0.7, minOrder: 150, creditDays: 0 }
      ],
      competitorNames: { lavpris: 'Kjappmote', premium: 'Atelier Fjell', holding: 'Konfeksjonsgruppen' }
    }
  },

  // Forsyningskjede
  supply: {
    autoCoverDays: 10,     // automatisk bestilling: bestill nok til så mange dager
    safetyDays: 3,         // bestill når lageret bare rekker leveringstid + så mange dager
    delayMin: 2,           // forsinkelse i dager når en leveranse ikke kommer i tide
    delayMax: 8,
    storageLevels: [
      { label: 'Bakrommet', mult: 1, monthly: 0 },
      { label: 'Leid lagerbod', mult: 2.5, monthly: 1500 },
      { label: 'Eget lager', mult: 6, monthly: 4000 }
    ]
  },

  // AI-konkurrenter
  competitors: {
    // Hvor mye en konkurrent av størrelse 1 tar av kundene dine ved samme pris og omdømme.
    stealPerSize: 0.05,
    brandProtection: 50,   // merkevare 50 halverer hvor mange kunder konkurrentene tar
    maxSteal: 0.4,
    priceSensitivity: 1.2,
    fixedCostShare: 0.75,  // faste kostnader som andel av normal fortjeneste – lav pris gir underskudd
    growth: 1.03,          // størrelse per måned med overskudd
    decline: 0.92,         // størrelse per måned med underskudd
    maxSize: 3,
    maxCount: 3,
    entryDays: { premium: 1, lavpris: 45, holding: 150 }, // når hver type dukker opp første gang
    reentryDays: 90,       // tid før en ny konkurrent kan etablere seg etter at en har gått konkurs
    strategies: {
      lavpris: { label: 'Lavpris', priceFactor: 0.8, reputation: 40, size: 1.5, cash: 60000 },
      premium: { label: 'Premium', priceFactor: 1.35, reputation: 72, size: 1, cash: 120000 },
      holding: { label: 'Oppkjøper', priceFactor: 1.0, reputation: 55, size: 1.2, cash: 400000 }
    },
    takeoverPremium: 1.2,  // oppkjøperen byr 20 % over verdien av selskapet
    takeoverChancePerMonth: 0.35
  },

  // Dine egne timer per dag.
  hoursPerDay: 10,
  // Salgseffekt: 0.4 + 0.2 * timer^0.85. 0 t = 40 %, 4 t = 105 %, 12 t = 210 %, 20 t = 300 %.
  salesBase: 0.4,
  salesPerHour: 0.2,
  salesExponent: 0.85,

  // Ansatte
  staff: {
    hoursPerEmployee: 7.5,  // arbeidstimer per dag; effekt = timer x ferdighet/3 x motivasjonsfaktor
    baseSalary: 6000,       // markedslønn per måned = baseSalary + salaryPerSkill x ferdighet
    salaryPerSkill: 2500,
    hiringCost: 2000,       // koster det å lyse ut stillingen på nytt
    candidateCount: 3,
    candidateRefreshDays: 14,
    adminPerEmployee: 0.5,  // ekstra papirarbeid (timer/dag) per ansatt
    raise: 0.1,             // lønnsøkning gir +10 %
    startMotivation: 70,
    headhuntChancePerDay: 0.004 // ganget med (1 - lojalitet/100) for ansatte med ferdighet 3+
  },

  // Markedsføring og omdømme
  marketing: {
    channels: [
      { id: 'plakater', label: 'Plakater og flyers', cost: 1500, days: 14, demand: 0.15, brand: 1, reputation: 0 },
      { id: 'sosiale', label: 'Sosiale medier', cost: 5000, days: 30, demand: 0.3, brand: 4, reputation: 1 },
      { id: 'avis', label: 'Annonse i lokalavisen', cost: 9000, days: 30, demand: 0.45, brand: 6, reputation: 0 },
      { id: 'sponsing', label: 'Sponse idrettslaget', cost: 7000, days: 60, demand: 0.1, brand: 3, reputation: 12 }
    ],
    brandDemand: 0.006,     // merkevare 50 = +30 % kunder
    brandDecayPerDay: 0.05,
    startReputation: 50     // omdømme 50 = normalt, 100 = +40 % kunder, 0 = −40 %
  },

  // Tilfeldige hendelser
  events: {
    chancePerDay: 0.07,
    minDaysBetween: 5,
    firstDay: 10
  },

  // Papirarbeid som hoper seg opp. Over terskelen betales ikke regninger automatisk,
  // og fakturaer til kunder sendes ikke.
  adminBacklogThreshold: 3,
  adminBacklogMax: 30,
  adminLatePayDays: 7,   // med etterslep betales regninger automatisk først når de er så mange dager forfalt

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
