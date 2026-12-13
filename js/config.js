// Alle tall for balansering av spillet ligger her.
// Endre verdiene her i stedet for å lete i logikken.
var Config = {
  startMoney: 10000,

  // Bransjer spilleren kan starte i.
  industries: {
    kaffebar: {
      label: 'Kaffebar', icon: '☕',
      defaultName: 'Kaffebaren',
      tagline: 'Mange kunder, lav margin',
      difficulty: 'lett', recommended: true,   // fase 51: vises på startskjermen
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
        { id: 'brenner', name: 'Lokalt kaffebrenneri', quality: 1.1, price: 18, leadDays: 1, reliability: 0.97, minOrder: 50, creditDays: 0, home: 'sverige', sectors: ['bakeri', 'kaffebar', 'hotell'], markets: ['sverige', 'norge', 'danmark'] },
        { id: 'grossist', name: 'Storkjøkken-grossisten', quality: 1, price: 15, leadDays: 3, reliability: 0.9, minOrder: 100, creditDays: 0 },
        { id: 'import', name: 'Direkteimport fra Brasil', quality: 0.92, price: 10, leadDays: 12, reliability: 0.7, minOrder: 400, creditDays: 0 }
      ],
      // Konkurrentenes navn i denne bransjen.
      competitorNames: { lavpris: 'KaffeKupp', premium: 'Bønne & Børst', holding: 'Nordlys Holding' },
      // Sesong: kunder per måned (januar–desember). Snittet er 1.
      season: [1.12, 1.1, 1.04, 0.98, 0.96, 0.9, 0.82, 0.86, 1, 1.04, 1.06, 1.12],
      outletLabel: 'kaffebar',
      outletCost: 90000,     // å åpne én kaffebar til
      outletRent: 7000,      // husleie per måned for hver ekstra kaffebar
      unitSingular: 'kopp',
      // Tekster til hendelsene (js/events.js). winter/summer/viral = null betyr at hendelsen ikke skjer i bransjen.
      texts: {
        rawPrices: 'Kaffeprisene', repairBill: 'Reparasjon av vannlekkasje', repairLog: 'Et vannrør sprakk bak disken.',
        complaint: 'En kunde sier hun brente seg på en for varm kaffe',
        bigClients: ['Kontorgiganten AS', 'Sykehuset', 'Universitetet'],
        machine: 'en ny espressomaskin med dobbel bryggegruppe',
        winter: { label: 'Kaldt og regnfullt', mult: 1.3, text: 'En kald og regnfull uke. Alle vil ha varm kaffe!' },
        summer: { label: 'Hetebølge', mult: 0.8, text: 'Hetebølge! Ingen vil ha varm kaffe.' },
        viral: null
      }
    },
    klesmerke: {
      label: 'Klesmerke', icon: '👕',
      defaultName: 'Sømfabrikken',
      tagline: 'Høy margin, treg betaling',
      difficulty: 'middels',   // fase 51: vises på startskjermen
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
        { id: 'veveri', name: 'Norsk veveri', quality: 1.12, price: 150, leadDays: 2, reliability: 0.97, minOrder: 10, creditDays: 14 },
        { id: 'europa', name: 'Europeisk stoffgrossist', quality: 1, price: 120, leadDays: 5, reliability: 0.9, minOrder: 20, creditDays: 14 },
        { id: 'asia', name: 'Fabrikk i Asia', quality: 0.88, price: 80, leadDays: 25, reliability: 0.7, minOrder: 150, creditDays: 0 }
      ],
      competitorNames: { lavpris: 'Kjappmote', premium: 'Atelier Fjell', holding: 'Konfeksjonsgruppen' },
      season: [0.82, 0.8, 0.98, 1.06, 1.04, 0.96, 0.9, 0.96, 1.08, 1.02, 1.12, 1.26],
      outletLabel: 'butikk',
      outletCost: 120000,
      outletRent: 6000,
      unitSingular: 'plagg',
      texts: {
        rawPrices: 'Stoffprisene', repairBill: 'Reparasjon av symaskin', repairLog: 'Symaskinen gikk i stykker.',
        complaint: 'En kunde sier fargen i et plagg ga henne utslett',
        bigClients: ['Hotellkjeden Fjord', 'Bergen Sportsklubb', 'Flyselskapet Nord'],
        machine: 'en industrisymaskin',
        winter: { label: 'Kuldesjokk', mult: 1.3, text: 'Plutselig kulde, og folk trenger varmere klær!' },
        summer: null,
        viral: { label: 'Viralt plagg', text: 'Et av plaggene dine gikk viralt på sosiale medier!' }
      }
    },

    // Fase 14: tre nye startbransjer.
    app: {
      label: 'App-utvikling', icon: '📱',
      defaultName: 'Kodeloftet',
      tagline: 'Nesten ingen varekostnad',
      difficulty: 'krevende',   // fase 51: vises på startskjermen
      description: 'Du lager en app som bedrifter betaler lisens for. Nesten ingenting koster noe per salg, men kundene er bedrifter som betaler etter 30 dager og ikke handler i helgene.',
      pros: ['Svært høy margin', 'Ingenting blir dårlig', 'Lav husleie'],
      cons: ['Bedrifter betaler etter 30 dager', 'Stille i helgene', 'Få kunder i starten'],
      product: 'lisenser',
      unit: 'lisenser',
      unitSingular: 'lisens',
      shortage: { label: 'Nok kapasitet', went: 'får ikke lisens', why: 'det ikke var kapasitet' },   // fase 117: ordene når kundene ikke får det de kom for (ellers «tomme hyller»)
      unitCost: 60,          // servere og kundestøtte per lisens
      startPrice: 399,
      referencePrice: 399,
      baseDemand: 2.6,
      elasticity: 1.4,
      unitsPerHour: 1,       // lisenser som kan settes opp per time utvikling
      startProduction: 3,
      spoilRate: 0,
      rent: 3000,
      weekendBoost: 0.6,
      creditShare: 0.6,
      creditDays: 30,
      supplierCreditDays: 30, // skyleverandøren sender regning hver måned
      supplierCreditLimit: 20000,
      adminNeeded: 2,
      startHours: { production: 4, sales: 4, admin: 2 },
      rawLabel: 'serverkapasitet',
      storageBase: 100,
      startRawStock: 30,
      defaultSupplier: 'global',
      suppliers: [
        { id: 'datasenter', name: 'Norsk datasenter', quality: 1.1, price: 75, leadDays: 1, reliability: 0.98, minOrder: 10, creditDays: 30 },
        { id: 'global', name: 'Global skyleverandør', quality: 1, price: 60, leadDays: 2, reliability: 0.95, minOrder: 20, creditDays: 30 },
        { id: 'billig', name: 'Billig vertstjeneste', quality: 0.85, price: 35, leadDays: 7, reliability: 0.75, minOrder: 60, creditDays: 0 }
      ],
      competitorNames: { lavpris: 'Appkokeriet', premium: 'Fjordkode Studio', holding: 'TechNord Kapital' },
      season: [1.06, 1.04, 1.04, 1.0, 1.0, 0.94, 0.78, 0.94, 1.08, 1.06, 1.04, 1.02],
      outletLabel: 'salgskontor', outletNew: 'Nytt salgskontor',
      outletCost: 100000,
      outletRent: 8000,
      texts: {
        rawPrices: 'Serverprisene', repairBill: 'Ny server etter krasj', repairLog: 'En server krasjet og må byttes.',
        complaint: 'En kunde sier en feil i appen slettet regnskapet deres',
        bigClients: ['Kommunen', 'Bankgruppen Vest', 'Sykehuset'],
        machine: 'kraftigere utviklermaskiner og automatisk testing',
        winter: null,
        summer: null,
        viral: { label: 'Viral app', text: 'En kjent gründer anbefalte appen din på LinkedIn!' }
      }
    },
    matbil: {
      label: 'Matbil', icon: '🚚',
      defaultName: 'Gatekjøkkenet',
      tagline: 'Billig start, sommerjobb',
      difficulty: 'middels',   // fase 51: vises på startskjermen
      description: 'Billig å starte og lav leie, og kundene betaler med en gang. Men det er kø om sommeren og stille om vinteren, og maten som ikke selges må kastes.',
      pros: ['Svært lav leie', 'Kundene betaler kontant', 'Fullt om sommeren og i helgene'],
      cons: ['Stille om vinteren', 'Usolgt mat kastes', 'Været betyr mye'],
      product: 'mat',
      unit: 'porsjoner',
      unitSingular: 'porsjon',
      unitCost: 35,
      startPrice: 129,
      referencePrice: 129,
      baseDemand: 8.5,
      elasticity: 1.6,
      unitsPerHour: 6,
      startProduction: 14,
      spoilRate: 0.8,
      rent: 2500,            // standplass og parkering
      weekendBoost: 1.5,
      creditShare: 0,
      creditDays: 0,
      supplierCreditDays: 0,
      supplierCreditLimit: 0,
      adminNeeded: 1.5,
      startHours: { production: 4, sales: 4, admin: 2 },
      rawLabel: 'råvarer',
      storageBase: 150,
      startRawStock: 60,
      defaultSupplier: 'grossist',
      suppliers: [
        { id: 'bonde', name: 'Lokal bonde', quality: 1.12, price: 42, leadDays: 1, reliability: 0.95, minOrder: 20, creditDays: 0 },
        { id: 'grossist', name: 'Restaurantgrossisten', quality: 1, price: 35, leadDays: 2, reliability: 0.92, minOrder: 40, creditDays: 0 },
        { id: 'frys', name: 'Frysevarer på pall', quality: 0.88, price: 22, leadDays: 8, reliability: 0.8, minOrder: 200, creditDays: 0 }
      ],
      competitorNames: { lavpris: 'Kebabkongen', premium: 'Gourmetvogna', holding: 'Gatemat Gruppen' },
      season: [0.67, 0.69, 0.85, 1.01, 1.17, 1.35, 1.43, 1.35, 1.09, 0.91, 0.77, 0.71],
      outletLabel: 'matbil',
      outletCost: 70000,
      outletRent: 2500,
      texts: {
        rawPrices: 'Matvareprisene', repairBill: 'Reparasjon av frityrgryta', repairLog: 'Frityrgryta tok kvelden midt i lunsjrushet.',
        complaint: 'En kunde sier hun ble matforgiftet av en burger',
        bigClients: ['Byggeplassen på Bjørvika', 'Musikkfestivalen', 'Fotballklubben'],
        machine: 'en ny matbil med dobbelt kjøkken',
        winter: { label: 'Iskaldt', mult: 0.75, text: 'Iskaldt og glatt. Få orker å stå i kø ute.' },
        summer: { label: 'Sol og varme', mult: 1.3, text: 'Strålende sommervær og lange køer ved matbilen!' },
        viral: { label: 'Viral matbil', text: 'En matblogger kalte burgeren din «byens beste»!' }
      }
    },
    verksted: {
      label: 'Bilverksted', icon: '🔧',
      defaultName: 'Mekkeriet',
      tagline: 'Få, men gode jobber',
      difficulty: 'krevende',   // fase 51: vises på startskjermen
      description: 'Få kunder, men hver reparasjon gir godt betalt, og det er travelt i dekksesongen. Bildelene er dyre, og firmabiler betales etter 14 dager.',
      pros: ['God fortjeneste per jobb', 'Faste kunder vår og høst', 'Deler på 30 dagers kreditt'],
      cons: ['Få kunder per dag', 'Dyre deler', 'Stille i helgene'],
      product: 'reparasjoner',
      unit: 'reparasjoner',
      unitSingular: 'reparasjon',
      shortage: { label: 'Ledige timer', went: 'får ikke time', why: 'verkstedet var fullt' },   // fase 117: ordene når kundene ikke får det de kom for (ellers «tomme hyller»)
      unitCost: 190,         // bildeler per reparasjon
      startPrice: 590,
      referencePrice: 590,
      baseDemand: 2.3,
      elasticity: 1.6,
      unitsPerHour: 1,
      startProduction: 2,
      spoilRate: 0,
      rent: 6000,
      weekendBoost: 0.6,
      creditShare: 0.2,
      creditDays: 14,
      supplierCreditDays: 30,
      supplierCreditLimit: 30000,
      adminNeeded: 2,
      startHours: { production: 3, sales: 5, admin: 2 },
      rawLabel: 'bildeler',
      storageBase: 60,
      startRawStock: 20,
      defaultSupplier: 'grossist',
      suppliers: [
        { id: 'original', name: 'Originaldeler fra forhandler', quality: 1.1, price: 230, leadDays: 2, reliability: 0.97, minOrder: 5, creditDays: 30 },
        { id: 'grossist', name: 'Delegrossisten', quality: 1, price: 190, leadDays: 3, reliability: 0.92, minOrder: 10, creditDays: 30 },
        { id: 'brukt', name: 'Bruktdeler fra bilopphugger', quality: 0.85, price: 110, leadDays: 5, reliability: 0.8, minOrder: 20, creditDays: 0 }
      ],
      competitorNames: { lavpris: 'Kjapp-Fiks', premium: 'Mesterverkstedet', holding: 'Bilhuset Holding' },
      season: [0.9, 0.88, 1.0, 1.18, 1.05, 0.95, 0.82, 0.9, 1.0, 1.15, 1.12, 1.05],
      outletLabel: 'verksted', outletNew: 'Nytt verksted',
      outletCost: 150000,
      outletRent: 6000,
      texts: {
        rawPrices: 'Delprisene', repairBill: 'Ny billøfter', repairLog: 'Billøfteren ga opp.',
        complaint: 'En kunde sier bremsene sviktet etter at du hadde skiftet dem',
        bigClients: ['Taxisentralen', 'Budbilfirmaet', 'Kommunens bilpark'],
        machine: 'et nytt diagnoseverktøy',
        winter: { label: 'Glatte veier', mult: 1.3, text: 'Glatte veier og mange bulker. Verkstedet har nok å gjøre!' },
        summer: null,
        viral: null
      }
    },
    // Fase 22: bakeriet. Egen regel: det som ikke selges, selges billig på slutten av dagen (leftover) i stedet for å kastes.
    bakeri: {
      label: 'Bakeri', icon: '🥐',
      defaultName: 'Steinovnen',
      tagline: 'Ferskt hver morgen, fullt før jul',
      difficulty: 'middels',   // fase 51: vises på startskjermen
      description: 'Ferskt brød hver morgen, travle lørdager og kø før jul. Det som ikke blir solgt, selges billig på slutten av dagen. Litt får du igjen, resten kastes.',
      pros: ['Kundene betaler kontant', 'Rester selges billig i stedet for å kastes', 'Fullt i desember og i helgene'],
      cons: ['Mye svinn hvis du baker for mye', 'Stille om sommeren'],
      product: 'brød',
      unit: 'brød',
      unitSingular: 'brød',
      unitCost: 18,
      startPrice: 59,
      referencePrice: 59,
      baseDemand: 17,
      elasticity: 1.6,
      unitsPerHour: 10,
      startProduction: 22,
      spoilRate: 0.7,
      leftover: { share: 0.5, price: 0.4 },   // halvparten av svinnet selges for 40 % av prisen
      rent: 6000,
      weekendBoost: 1.35,
      creditShare: 0,
      creditDays: 0,
      supplierCreditDays: 0,
      supplierCreditLimit: 0,
      adminNeeded: 2,
      startHours: { production: 3, sales: 5, admin: 2 },
      rawLabel: 'mel og smør',
      storageBase: 400,
      startRawStock: 150,
      defaultSupplier: 'grossist',
      suppliers: [
        { id: 'molle', name: 'Lokal mølle', quality: 1.1, price: 21, leadDays: 1, reliability: 0.96, minOrder: 40, creditDays: 0 },
        { id: 'grossist', name: 'Bakerigrossisten', quality: 1, price: 18, leadDays: 2, reliability: 0.92, minOrder: 80, creditDays: 0 },
        { id: 'import', name: 'Importmel på pall', quality: 0.9, price: 12, leadDays: 10, reliability: 0.75, minOrder: 300, creditDays: 0 }
      ],
      competitorNames: { lavpris: 'Brødkassa', premium: 'Surdeigsmesteren', holding: 'Bakehuset Gruppen' },
      season: [0.92, 0.9, 0.95, 1.05, 0.98, 0.95, 0.88, 0.92, 1.0, 1.02, 1.08, 1.35],
      outletLabel: 'bakeri', outletNew: 'Nytt bakeri',
      outletCost: 100000,
      outletRent: 6000,
      texts: {
        rawPrices: 'Melprisene', repairBill: 'Reparasjon av steinovnen', repairLog: 'Steinovnen sprakk midt i morgenbakingen.',
        complaint: 'En kunde sier hun fant en skrue i brødet',
        bigClients: ['Hotellet ved torget', 'Barnehagene i bydelen', 'Kantinen på rådhuset'],
        machine: 'en ny steinovn med dobbel kapasitet',
        winter: { label: 'Julestemning', mult: 1.25, text: 'Snø og julestemning, og alle vil ha kanelboller!' },
        summer: { label: 'Fellesferie', mult: 0.8, text: 'Fellesferie, og halve byen er på hytta.' },
        viral: { label: 'Viral kanelbolle', text: 'En kjent influenser kalte kanelbollen din «landets beste»!' }
      }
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
    ],
    // Kvalitet: råvarene på lager har en snittkvalitet som ganges med etterspørselen (1 = vanlig).
    // Fast avtale: leveranse hver uke til avtalt pris, i en periode.
    contract: { days: 90, everyDays: 7, discount: 0.1, reliabilityBonus: 0.05, cancelShare: 0.25 },
    // Fase 23: kjøp leverandøren. Prisen = enhetspris x bransjens normale salg per dag x priceDays.
    // Egen leverandør: råvarene til kostpris (discount), leverer alltid (reliability), kan ikke stenges,
    // og tjener penger på andre kunder (profitPerMonth av kjøpesummen). Selges for sellShare.
    buyout: { priceDays: 1100, discount: 0.22, reliability: 0.99, profitPerMonth: 0.008, valueShare: 0.8, sellShare: 0.7, showShare: 0.5 }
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
    takeoverChancePerMonth: 0.35,
    // Rivaler med personlighet: hver konkurrent har en leder som svarer på det du gjør.
    // rivalry (0–100) stiger når du kutter prisen, kjører kampanjer og tar markedet, og synker sakte ellers.
    leaderNames: ['Vera Holm', 'Rune Aas', 'Siri Kvam', 'Johan Brekke', 'Mette Lund', 'Pål Rygg', 'Anja Fjell', 'Henrik Moe', 'Liv Sand', 'Tor Hagen'],
    leaderFaces: ['👩‍💼', '👨‍💼', '🧔', '👩‍🦰', '👨‍🦳', '👩‍🦳', '🧑‍💼', '👱‍♀️'],
    personalities: {
      aggressiv: { label: 'Aggressiv', text: 'Svarer på priskutt med priskrig', priceWar: 30, counterCampaign: false, copies: false },
      stolt: { label: 'Stolt', text: 'Svarer på kampanjene dine med egne kampanjer', priceWar: 0, counterCampaign: true, copies: false },
      forsiktig: { label: 'Forsiktig', text: 'Unngår priskrig og tar få sjanser', priceWar: 0, counterCampaign: false, copies: false },
      lur: { label: 'Lur', text: 'Kopierer produktene dine og venter på sjansen', priceWar: 12, counterCampaign: false, copies: true }
    },
    // Hvilke personligheter hver type konkurrent kan få
    strategyPersonalities: { lavpris: ['aggressiv', 'lur'], premium: ['stolt', 'forsiktig'], holding: ['lur', 'aggressiv'] },
    priceCutReaction: 0.05,   // et priskutt på minst 5 % blir lagt merke til
    rivalryDecay: 0.05,       // per dag
    rivalryTakeover: 80       // rivaler med så høy rivalisering kan også prøve å kjøpe deg
  },

  // Dine egne timer per dag.
  hoursPerDay: 10,
  // Salgseffekt: 0.4 + 0.2 * timer^0.85. 0 t = 40 %, 4 t = 105 %, 12 t = 210 %, 20 t = 300 %.
  salesBase: 0.4,
  salesPerHour: 0.2,
  salesExponent: 0.85,

  // Ansatte
  staff: {
    idleDays: 14,           // fase 101: varselet «for mange ansatte» krever overskudd hver dag så lenge (kundetallet svinger fra dag til dag)
    hoursPerEmployee: 7.5,  // arbeidstimer per dag; effekt = timer x ferdighet/3 x motivasjonsfaktor
    baseSalary: 6000,       // markedslønn per måned = baseSalary + salaryPerSkill x ferdighet
    salaryPerSkill: 2500,
    hiringCost: 2000,       // koster det å lyse ut stillingen på nytt
    candidateCount: 3,
    candidateRefreshDays: 14,
    adminPerEmployee: 0.5,  // ekstra papirarbeid (timer/dag) per ansatt
    raise: 0.1,             // lønnsøkning gir +10 %
    startMotivation: 70,
    headhuntChancePerDay: 0.004, // ganget med (1 - lojalitet/100) for ansatte med ferdighet 3+
    // Personalleder: tar seg av opptil leaderSpan ansatte. De gir halvparten så mye papirarbeid og er mer motivert.
    leaderSpan: 8,
    leaderAdminCut: 0.5,
    leaderMotivation: 10,
    // Opplæring: koster trainingCostPerSkill x ny ferdighet, og den ansatte er borte i trainingDays dager.
    trainingCostPerSkill: 4000,
    trainingDays: 10
  },

  // Markedsføring og omdømme
  marketing: {
    channels: [
      { id: 'plakater', label: 'Plakater og flyers', cost: 1500, days: 14, demand: 0.15, brand: 1, reputation: 0 },
      { id: 'sosiale', label: 'Sosiale medier', cost: 5000, days: 30, demand: 0.3, brand: 4, reputation: 1 },
      { id: 'avis', label: 'Annonse i lokalavisen', cost: 9000, days: 30, demand: 0.45, brand: 6, reputation: 0 },
      { id: 'sponsing', label: 'Sponse idrettslaget', cost: 7000, days: 60, demand: 0.1, brand: 3, reputation: 12 }
    ],
    // Fase 22: faste programmer som bygger seg opp over tid (level 0–1) og koster hver måned.
    // build = hvor fort de bygges opp per dag (andel av det som mangler), decay = hvor fort de faller når du stopper.
    // monthly ganges med (1 + 0,5 per ekstra utsalgssted). revenueShare = andel av salget i stedet for fast pris.
    programs: [
      { id: 'folgere', label: 'Fast i sosiale medier', icon: '📱', monthly: 6000, demand: 0.2, build: 0.012, decay: 0.02,
        text: 'Daglige innlegg og en egen følgerskare. Tar et par måneder å bygge opp, og forsvinner sakte når du slutter.' },
      { id: 'hovedsponsor', label: 'Hovedsponsor for byens lag', icon: '🏟️', monthly: 15000, demand: 0.06, reputation: 0.05, build: 0.008, decay: 0.01,
        text: 'Navnet ditt på drakta. Omdømmet stiger måned for måned så lenge avtalen varer.' },
      // Fase 32: lojalitetsprogrammet er kundeklubben. Kundene kommer fra medlemmene (Config.club), ikke fra demand.
      { id: 'lojalitet', label: 'Kundeklubb', icon: '💳', revenueShare: 0.03, demand: 0, protection: 0.6, build: 0.01, decay: 0.03,
        text: 'Medlemskort og medlemspriser. Stamkundene kommer jevnt uansett sesong og konkurrenter, men går hvis de ikke får det de kom for.' }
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

  // Faste dager i kalenderen (måned 0 = januar). Ganges med kundene de dagene.
  calendarDays: [
    { label: '17. mai', month: 4, from: 17, to: 17, mult: 1.5, industries: ['kaffebar'] },
    { label: '17. mai', month: 4, from: 17, to: 17, mult: 2, industries: ['matbil'] },
    { label: 'Black Friday', month: 10, from: 24, to: 27, mult: 1.8, industries: ['klesmerke'] },
    { label: 'Black Friday', month: 10, from: 24, to: 27, mult: 1.4, industries: ['app'] },
    { label: 'Dekkskift', month: 3, from: 10, to: 30, mult: 1.3, industries: ['verksted'] },
    { label: 'Dekkskift', month: 9, from: 15, to: 30, mult: 1.3, industries: ['verksted'] },
    { label: 'Julehandel', month: 11, from: 10, to: 23, mult: 1.25, industries: ['kaffebar', 'klesmerke', 'matbil', 'bakeri'] },
    { label: 'Romjul', month: 11, from: 27, to: 30, mult: 0.7 },
    { label: 'Fellesferie', month: 6, from: 1, to: 21, mult: 0.85, industries: ['klesmerke'] },
    { label: 'Fellesferie', month: 6, from: 1, to: 21, mult: 0.7, industries: ['app', 'verksted'] }
  ],

  // Papirarbeid som hoper seg opp. Over terskelen betales ikke regninger automatisk,
  // og fakturaer til kunder sendes ikke.
  adminBacklogThreshold: 3,
  adminBacklogMax: 30,
  adminLatePayDays: 7,   // med etterslep betales regninger automatisk først når de er så mange dager forfalt

  // Regninger
  lateFeeRate: 0.05,     // purregebyr som andel av beløpet
  lateFeeMin: 100,
  graceDays: 14,         // dager en regning kan være forfalt før konkurs
  partialPayShare: 0.25,  // delbetaling på minst så stor del av en forfalt regning gir ny frist
  invoiceEveryDays: 7,   // leverandører og butikker faktureres ukentlig

  // Banklån
  loan: {
    options: [10000, 25000, 50000, 250000, 1000000],
    maxDebt: 50000,        // minste lånegrense
    maxDebtShare: 0.3,     // større selskaper kan låne opp til 30 % av selskapsverdien
    annualRate: 0.09,
    months: 12,
    // Fase 72: bytt et dyrt lån mot renta du får nå. Gebyret er en andel av restgjelden (minst minFee);
    // renta må være minst minGain lavere.
    refinance: { fee: 0.01, minFee: 2000, minGain: 0.005 }
  },
  // Fase 72: obligasjoner – lån fra markedet. Bare renter hver måned, hele beløpet tilbake til slutt.
  // Renta = rate × kredittvurderingen (Credit.rateFactor). Egen grense: maxShare av verdien banken ser (Engine.creditValue).
  bonds: { minValue: 50000000, rate: 0.055, months: 60, fee: 0.015, maxShare: 0.25, sizes: [0.05, 0.1, 0.25],
    warnMonths: 12, urgentMonths: 3 },   // retting: varsel når kassa ikke ser ut til å rekke ved forfall

  // Låntyper. Alle lån teller mot samme lånegrense (loan.maxDebt / maxDebtShare).
  loanTypes: [
    { id: 'bank', label: 'Banklån', annualRate: 0.09, months: 12,
      text: 'Vanlig lån, nedbetales på ett år.' },
    { id: 'grunder', label: 'Gründerlån', annualRate: 0.05, months: 36, maxTotal: 100000, untilDay: 360,
      text: 'Lav rente og tre år å betale på. Bare det første året, og høyst 100 000 kr.' },
    { id: 'invest', label: 'Investeringslån', annualRate: 0.07, months: 60, minValuation: 1000000,
      text: 'Til store investeringer: fem år å betale på. Krever at selskapet er verdt minst 1 million.' }
  ],

  // Fase 30: kredittvurdering. Poeng 0–100 (Credit.calc) gir en karakter, og karakteren ganges med renta på nye lån.
  credit: {
    base: 50,
    debtMax: 15, debtMin: -25, debtSlope: 40,     // ingen gjeld +15, fullt lånetak −25
    marginWeight: 100, marginMax: 20,             // 10 % margin = +10
    latePenalty: 6, maxLatePenalty: 30, lateMemoryDays: 360, cleanMax: 10,
    sizeMax: 12, insuredBonus: 3,
    grades: [
      { id: 'AAA', min: 90, rate: 0.7, text: 'Bankene står i kø' },
      { id: 'AA', min: 80, rate: 0.8, text: 'Svært god' },
      { id: 'A', min: 70, rate: 0.9, text: 'God' },
      { id: 'BBB', min: 60, rate: 1, text: 'Grei' },
      { id: 'BB', min: 50, rate: 1.15, text: 'Usikker' },
      { id: 'B', min: 40, rate: 1.3, text: 'Svak' },
      { id: 'CCC', min: 30, rate: 1.5, text: 'Risikabel' },
      { id: 'C', min: 0, rate: 1.8, text: 'Nær mislighold' }
    ]
  },

  // Fase 30: forsikring for hjemmebedriften. Premie = base + rate × omsetningen i måneden.
  // cover = andelen av skaden forsikringen betaler (etter egenandelen).
  insurance: {
    deductible: 2000,
    types: [
      { id: 'property', icon: '🔥', label: 'Brann og skade', base: 300, rate: 0.008, cover: 0.85,
        text: 'Dekker brann, storm og reparasjoner i lokalet.' },
      { id: 'theft', icon: '🔓', label: 'Innbrudd og tyveri', base: 200, rate: 0.004, cover: 0.9,
        text: 'Dekker innbrudd, knuste vinduer og stjålne varer.' },
      { id: 'liability', icon: '⚖️', label: 'Ansvar og rettssaker', base: 300, rate: 0.006, cover: 0.75,
        text: 'Dekker forlik, erstatning og advokat når noen saksøker deg.' }
    ],
    fire: { chance: 0.0012, minDay: 90, min: 15000, share: 0.4, days: 7, demandMult: 0.5 },
    theft: { chance: 0.0016, minDay: 45, min: 3000, share: 0.1 },
    repairCost: 4000, stormCost: 8000,   // fase 62: fra hendelsene (repair, storm), så forsikringskortet kan vise dem
    repairShare: 0.02, stormShare: 0.04   // fase 120: minst repairCost/stormCost, ellers en andel av salget i måneden (Insurance.repairCost)
  },

  // Fase 30: veldedighet og stiftelser. leader/company = hvor mye av omdømmet som går til deg og selskapet.
  charity: {
    minGift: 10000, shares: [0.01, 0.05, 0.1], maxGain: 12, cooldownDays: 30, newsFrom: 1000000,
    legacyWeight: 1.5,     // gitt bort teller 1,5 ganger i poengsummen
    causes: [
      { id: 'lokal', icon: '🏘️', label: 'Lokalsamfunnet', leader: 0.5, company: 1, stress: 0,
        text: 'Idrettslag, korps og bydelsfest. Kundene merker det.', thanks: 'Nabolaget heier på bedriften.' },
      { id: 'utdanning', icon: '🎓', label: 'Utdanning', leader: 1, company: 0.5, stress: 0,
        text: 'Stipender og skoler. Gir deg navn som leder.', thanks: 'Stipendet bærer navnet ditt.' },
      { id: 'helse', icon: '🏥', label: 'Helse og forskning', leader: 0.8, company: 0.3, stress: 1,
        text: 'Sykehus og forskning. Gir også ro i sjelen.', thanks: 'Det føles godt å hjelpe.' },
      { id: 'klima', icon: '🌱', label: 'Klima og natur', leader: 0.7, company: 0.7, stress: 0,
        text: 'Skog, hav og fornybar energi. Litt for alle.', thanks: 'Avisene skriver pent om deg.' }
    ],
    foundation: { minStart: 1000000, payout: 0.05, growth: 0.06, effect: 0.25 },
    // Fase 72: stiftelsen som aktør. Prisen deles ut i desember (share av kapitalen, minst min), byggene betales av kapitalen.
    prize: { minCapital: 5000000, share: 0.01, min: 100000, leader: 3, company: 1.5 },
    buildings: [
      { id: 'park', label: 'Bypark', named: 'parken', icon: '🌳', cost: 10000000, days: 120, leader: 4, company: 4, cause: 'klima',
        text: 'En park midt i byen, åpen for alle.' },
      { id: 'bibliotek', label: 'Bibliotek', named: 'biblioteket', icon: '📚', cost: 25000000, days: 240, leader: 7, company: 3, cause: 'utdanning',
        text: 'Et nytt hovedbibliotek med lesesaler og verksteder for barn.' },
      { id: 'sykehus', label: 'Sykehus', named: 'sykehuset', icon: '🏥', cost: 200000000, days: 540, leader: 14, company: 6, cause: 'helse',
        text: 'Et nytt sykehus med navnet ditt over inngangen.' }
    ]
  },

  // Skatt og rente
  tax: {
    homeRate: 0.22        // skatt på overskuddet i hjemmebedriften (underskudd kan trekkes fra senere)
  },
  cashInterestRate: 0.02, // årlig rente på penger i kassa, betales ved månedsslutt

  // Fase 117: automatisk produksjon. margin = sikkerhetsmargin over forventede kunder i dag, lookAhead = dager den ser
  // framover når lageret holder seg (spoilRate 0), aheadMargin = margin for dagene framover (kundetallet svinger ±20 %
  // fra dag til dag, demandNoise, så et lager bygd med bare 5 % ekstra blir tomt midt i uka).
  production: { margin: 1.05, lookAhead: 7, aheadMargin: 1.15 },

  // Hjemmebedriften kan vokse: flere utsalgssteder og større lokale.
  growth: {
    outletDemand: 0.8,     // hvert nytt utsalgssted gir +80 % av de opprinnelige kundene
    outletAdmin: 0.5,      // ekstra papirarbeid per utsalgssted (timer/dag)
    maxOutlets: 20,
    // maxHours: så mange produksjonstimer lokalet har plass til. Timer ut over det gir bare overflowShare.
    premises: [
      { label: 'Lite lokale', productivity: 1, rentMult: 1, cost: 0, maxHours: 30 },
      { label: 'Større lokale', productivity: 1.25, rentMult: 1.4, cost: 60000, maxHours: 70 },
      { label: 'Eget produksjonslokale', productivity: 1.6, rentMult: 2, cost: 250000, maxHours: 160 }
    ],
    moveShare: 0.5,           // fase 68: å flytte et utsalgssted koster halvparten av et nytt på det nye stedet
    salesHoursPerOutlet: 30,  // salgstimer hvert utsalgssted har plass til
    overflowShare: 0.2,
    // Fase 22: beliggenhet for nye utsalgssteder. demand/rent/cost ganges med outletDemand, outletRent og outletCost.
    // weekend ganges med kundene i helgen, december med kundene i desember.
    locations: [
      { id: 'nabolag', label: 'Nabolag', where: 'i nabolaget', icon: '🏘️', demand: 1, rent: 1, cost: 1, weekend: 1, december: 1, text: 'Vanlig beliggenhet blant boligene.' },
      { id: 'sentrum', label: 'Sentrum', where: 'i sentrum', icon: '🏙️', demand: 1.45, rent: 1.9, cost: 1.3, weekend: 0.8, december: 1.1, text: 'Mange folk på hverdager, men dyr husleie og rolig i helgene.' },
      { id: 'kjopesenter', label: 'Kjøpesenter', where: 'på kjøpesenteret', icon: '🛍️', demand: 1.15, rent: 1.5, cost: 1.2, weekend: 1.35, december: 1.35, text: 'Fullt i helgene og i julehandelen.' },
      { id: 'forstad', label: 'Forstad', where: 'i forstaden', icon: '🌳', demand: 0.7, rent: 0.5, cost: 0.75, weekend: 1.1, december: 1, text: 'Billig husleie, men færre kunder.' }
    ]
  },

  // Fase 33: fotballklubb (js/football.js). Kjøpes privat og har sin egen konto.
  football: {
    // Tre klubber i 4. divisjon. sponsor: byens lag – billigere for den som har vært hovedsponsor.
    clubs: [
      { id: 'sentrum', rival: 'Elvebakken SK', name: 'Sentrum IL', price: 2500000, fans: 1500, stadium: 2, strength: 27, account: 150000, sponsor: true,
        text: 'Byens lag. Trofaste supportere og en gammel tribune.' },
      { id: 'fjellstad', rival: 'Sentrum IL', name: 'Fjellstad FK', price: 1500000, fans: 800, stadium: 0, strength: 22, account: 50000,
        text: 'Lite bygdelag med grusbane og stort hjerte. Billig, men svakt.' },
      { id: 'elvebakken', rival: 'Sentrum IL', name: 'Elvebakken SK', price: 4000000, fans: 2500, stadium: 4, strength: 33, account: 300000,
        text: 'Ambisiøst lag som nettopp rykket ned. Sterkest og dyrest.' }
    ],
    sponsorDiscount: 0.3,     // opptil 30 % rabatt på byens lag etter et år som hovedsponsor
    sponsorDays: 360,
    sponsorFans: 0.3,         // og opptil 30 % flere supportere som tar godt imot deg
    // Divisjonene fra 4. divisjon (0) til Eliteserien (4). opp = styrken til motstanderne.
    // fanCap (fase 35): over dette taket krymper supporterbasen mot taket hver måned.
    divisions: [
      { label: '4. divisjon', opp: [14, 34], ticket: 60, tv: 0, fanCap: 8000, travel: 3000, shirtFee: 5000, prize: 100000, value: 2000000 },
      { label: '3. divisjon', opp: [24, 44], ticket: 90, tv: 25000, fanCap: 20000, travel: 8000, shirtFee: 15000, prize: 300000, value: 6000000 },
      { label: '2. divisjon', opp: [34, 54], ticket: 130, tv: 120000, fanCap: 45000, travel: 20000, shirtFee: 50000, prize: 1000000, value: 20000000 },
      { label: '1. divisjon', opp: [44, 64], ticket: 180, tv: 600000, fanCap: 100000, travel: 50000, shirtFee: 200000, prize: 4000000, value: 80000000 },
      { label: 'Eliteserien', opp: [54, 80], ticket: 250, tv: 3000000, fanCap: 220000, travel: 100000, shirtFee: 800000, prize: 15000000, value: 300000000 }
    ],
    teams: 14, up: 2, down: 2,          // 14 lag, 26 serierunder, to opp og to ned
    seasonStart: 91,                    // første seriekamp: første søndag fra 1. april (dag i året)
    seasonEnd: 330,                     // sesongoppgjør 30. november
    // Lagstyrke fra spillerbudsjettet: base + perDouble × log2(1 + budsjett / unit)
    strength: { base: 10, perDouble: 9, unit: 15000, adjust: 0.08, max: 99 },
    budget: { start: 40000, min: 10000, max: 5000000, step: 10000 },
    goals: 1.3, homeEdge: 1.12, spread: 22,
    fans: { perPoint: 0.003, promotion: 0.15, relegation: -0.1, trophy: 0.2, merch: 10, interest: [0.35, 1] },
    // Stadion: kapasitet = seats × growth^nivå, 25 utbygginger. Fase 131: growth 1.17 (før 1.15), så fullt utbygd er ca. 30 000 plasser (før 19 700).
    stadium: { seats: 600, growth: 1.17, levels: 25, cost: 150000, costGrowth: 1.22, days: 10, daysPer: 2, upkeep: 2 },
    // Fase 131: nytt stadion når det gamle er fullt utbygd. Tre størrelser; dyrere billetter (ticket), konserter som et stadion på trinn eventLevel,
    // navnerett som er naming × vanlig pris, vedlikehold per plass (upkeep) og høyere klubbverdi (value: andel ekstra stadionverdi).
    arena: {
      sizes: [
        { seats: 40000, cost: 400000000, days: 540 },
        { seats: 50000, cost: 650000000, days: 630 },
        { seats: 60000, cost: 1000000000, days: 720 }
      ],
      ticket: 1.25, eventLevel: 30, naming: 3, upkeep: 3, value: 0.5
    },
    // Trener: styrke +skill × perSkill. Lønn = salary × skill^1.6 × (1 + divisjon)
    coach: { perSkill: 1.5, salary: 12000, severance: 3, refreshDays: 120, losingStreak: 5, poachChance: 0.08,
      styles: [
        { id: 'balansert', label: 'Balansert', att: 0, def: 0, text: 'Trygg i alle ledd.' },
        { id: 'offensiv', label: 'Offensiv', att: 4, def: -3, text: 'Mange mål, begge veier.' },
        { id: 'defensiv', label: 'Defensiv', att: -3, def: 4, text: 'Tett bakover, få sjanser.' },
        { id: 'ungdom', label: 'Ungdomstrener', att: 0, def: 0, youth: 1.5, text: 'Får mer ut av akademiet.' }
      ],
      names: ['Ola Brekke', 'Kari Lunde', 'Per Aasen', 'Lise Holm', 'Arne Vik', 'Trude Moen', 'Geir Strand', 'Marit Dahl', 'Rune Berg', 'Hege Nilsen', 'Terje Sand', 'Siri Lie'] },
    // Ungdomsakademi: 5 nivåer. Talentsjanse per sesong = nivå × talentChance.
    academy: { cost: [400000, 900000, 2000000, 4500000, 10000000], monthly: 15000, perLevel: 0.8, talentChance: 0.18 },
    // Overgangsvindu i januar og juli. Stjerner: boost (lagstyrke), pris og lønn.
    transfers: { months: [0, 6], offers: 3, maxStars: 5, boost: [2, 8], pricePerBoost: 120000, wagePerBoost: 6000, sellShare: 0.8 },
    cup: { start: 120, every: 28, rounds: 6, prize: [20000, 50000, 120000, 300000, 800000, 2000000],
      names: ['1. runde', '2. runde', '3. runde', 'Kvartfinale', 'Semifinale', 'Finale'] },
    // Fase 132: gruppespillet starter tidligere (start 220, før 250), så sluttspillet rekker å bli ferdig før sesongslutt.
    // Minst advance poeng i gruppa gir sluttspill: én kamp per runde (finalen på nøytral bane), straffer ved uavgjort.
    europe: { qualify: 3, start: 220, every: 14, matches: 6, opp: [64, 88], perMatch: 2000000, perWin: 1000000, groupWin: 10000000,
      knockout: { advance: 10, every: 7, names: ['Kvartfinale', 'Semifinale', 'Finale'], opp: [[70, 88], [74, 92], [78, 96]],
        prize: [5000000, 10000000, 25000000], winner: 40000000 } },
    // Fase 132: etter flere seriegull på rad i Eliteserien ruster de andre lagene seg (perTitle styrke per gull etter det første, høyst max).
    // Et år uten gull tar streaken ned med ett. Gjelder også Europa.
    dominance: { perTitle: 3, max: 15 },
    chairTraits: ['sosial', 'ambisios'], chairBonus: 2,
    prestigeMax: 5,
    // Fase 35: alder, skader, anlegg, derby, sesongkort, supporterklubb, navnerett og verdikjeden.
    // Stjernene blir eldre hvert år: unge vokser (+1 med sjanse grow), fra decline faller de (−1), og de legger opp mellom retire[0] og retire[1].
    ages: { buy: [21, 31], youth: [17, 19], young: 24, grow: 0.5, decline: 30, retire: [33, 36] },
    // Skader per kamp (chance), røde kort (red, én ukes karantene), dager borte. Spillere i troppen uten navn: −squad lagstyrke hver, høyst squadMax.
    injuries: { chance: 0.07, red: 0.025, days: [7, 49], ban: 7, squad: 1.5, squadMax: 4 },
    facilities: {
      training: { label: 'Treningsanlegg', icon: '🏋️', cost: [300000, 800000, 2000000, 5000000, 12000000], monthly: 10000, days: 30, daysPer: 12,
        strength: 1.2, adjust: 0.15, grow: 0.08, text: 'Bedre form og raskere utvikling: laget når målet fortere, og unge stjerner vokser oftere.' },
      medical: { label: 'Medisinsk senter', icon: '🩺', cost: [250000, 1000000, 4000000], monthly: 8000, days: 25, daysPer: 12,
        chance: 0.22, heal: 0.18, text: 'Færre skader, og de som skader seg, kommer raskere tilbake.' }
    },
    derby: { ticket: 1.5, rep: 1, fans: 0.03 },
    // Sesongkort: selges ved sesongstart for alle hjemmekampene i serien, med rabatt. Andel av supporterne (base + andel medlemmer × members).
    seasonTickets: { discount: 0.8, base: 0.1, members: 0.5, maxShare: 0.7 },
    // Supporterklubb: medlemmer betaler kontingent, kjøper flere drakter og sesongkort, og gjør flere til supportere.
    supporters: { start: 60000, monthly: 12000, fee: 25, share: 0.3, join: 0.01, leave: 0.03, merch: 1, fans: 0.02 },
    naming: { feeMult: 1.5, exposure: 0.6 },
    // Fase 73: konserter og arrangementer på stadion utenom sesongen (desember–mars, månedene 0-basert).
    // Inntekt per måned = kapasitet × perSeat × (1 + perLevel × trinn) × fyllingsgrad (fill), så store stadioner tjener mer per sete.
    events: { months: [11, 0, 1, 2], perSeat: 40, perLevel: 0.1, fill: [0.5, 0.9] },
    // Fase 73: fotballskole for barn. Koster start + monthly (× 1 + divisjon × divMult) fra klubbkontoen, og regnes som gave til lokalsamfunnet.
    // Effekten vokser over rampMonths: omdømme til hjemmebedriften (rep per måned) og flere supportere (fans per måned).
    school: { start: 50000, monthly: 15000, divMult: 0.5, rampMonths: 12, rep: 0.12, leader: 0.04, fans: 0.004, kids: [40, 400], cause: 'lokal' },
    reports: 12,                        // fase 73: sesongrapporter som tas vare på
    // Verdikjeden: medieselskap i konsernet gir bedre TV-avtale, klesmerke selger flere drakter (full effekt ved chainFull nivåer).
    group: { tv: 0.3, merch: 0.5, homeIndustry: 0.5 },
    towns: ['Nordvik', 'Sørbøen', 'Østmark', 'Vestby', 'Furulund', 'Haugli', 'Bakkeby', 'Strandheim', 'Lia', 'Myra', 'Engen', 'Fossen', 'Bjerke', 'Kleiva',
      'Ødegård', 'Tangen', 'Solberg', 'Nesset', 'Brattvoll', 'Granli', 'Viken', 'Dalen', 'Holmen', 'Sandnes', 'Ås', 'Lund', 'Røa', 'Skog'],
    suffixes: ['IL', 'FK', 'SK', 'BK', 'IF'],
    firstNames: ['Jonas', 'Emil', 'Sander', 'Mats', 'Kristian', 'Ole', 'Henrik', 'Tobias', 'Marius', 'Even', 'Sindre', 'Aksel'],
    lastNames: ['Hansen', 'Johansen', 'Olsen', 'Larsen', 'Berg', 'Haugen', 'Bakken', 'Solheim', 'Eide', 'Lien', 'Strøm', 'Myhre']
  },

  // Fase 32: kundeklubben (programmet «lojalitet»). Medlemmene er stamkunder som kommer jevnt.
  club: {
    joinRate: 0.03,          // andel av dagens kunder som melder seg inn (ganget med programmets nivå og ledig plass)
    capPerCustomer: 3.5,     // plass til 3,5 medlemmer per vanlig kunde om dagen
    visitRate: 0.06,         // hvert medlem handler 6 % av dagene (ca. to ganger i måneden)
    churn: 0.002,            // medlemmer som slutter hver dag uansett
    emptyChurn: 0.15,        // ved tomme hyller: andel tapte kunder × dette slutter
    expensive: 1.3,          // pris over 1,3 × normalpris: medlemmene går
    priceChurn: 0.01,
    offDecay: 0.03,          // uten programmet slutter 3 % om dagen
    // Fase 78: historikk og varsel. days = dager med inn/ut, hist = dager i minigrafen,
    // varsel når medlemmer som har gått på grunn av tomme hyller de siste alertDays dagene er minst alertMin.
    // alertShare: varselet krever også at minst så stor del av medlemmene har gått (ett tapt medlem i en stor klubb er ikke krise).
    // Fase 101: prøvd med 7–30 dager og 5–20 %. Det endret lite i en lagring fra år 50 (126–133 av 360 dager), fordi tapet var
    // jevnt og ekte (431 medlemmer i året mot rundt 150 i klubben). Varselet står derfor som før: det sier fra om noe som koster.
    days: 30, hist: 60, alertDays: 3, alertMin: 0.5, alertShare: 0.02
  },

  // Fase 32: franchise – andre driver konseptet ditt mot en engangssum og en andel av omsetningen.
  franchise: {
    minOutlets: 3, minReputation: 55, minBrand: 15,
    perOutlet: 2, max: 24,      // høyst 2 franchiser per eget utsalgssted, og 24 i alt
    feeShare: 0.5,              // engangssum = halvparten av det et nytt utsalgssted koster
    royalty: 0.06,              // 6 % av franchisetakernes omsetning hver måned
    demand: 1.6,                // én franchise selger som 1,6 ganger grunnetterspørselen ved referansepris
    homeLoss: 0.015,            // hver franchise tar 1,5 % av kundene dine (høyst 25 %)
    admin: 0.2,                 // papirarbeid per franchise (timer/dag)
    brand: 0.4,                 // merkevare per måned per franchise (ganget med kvaliteten)
    badBelow: 0.8,              // franchisetakere under denne kvaliteten kan skade omdømmet
    badChance: 1.2,             // sjanse per måned = (badBelow − kvalitet) × badChance
    badReputation: 3,
    buyoutShare: 0.5,           // si opp avtalen: betal halve engangssummen tilbake
    // Fase 77: søkere. Hver runde har applicants søkere; hintet er kvaliteten ± hintNoise. Svake søkere byr mer
    // (bud = engangssum × (1 + bidSlope × (1 − kvalitet)), rundet), så det høyeste budet er ofte det dårligste valget.
    applicants: 3, hintNoise: 0.08, bidSlope: 0.8,
    hints: [
      { min: 1.05, text: 'Erfaren fra bransjen', detail: 'har drevet lignende steder i mange år' },
      { min: 0.85, text: 'Solid og ryddig', detail: 'god økonomi, men lite erfaring fra bransjen' },
      { min: 0, text: 'Ny, men ivrig', detail: 'ingen erfaring, men lover å jobbe hardt' }
    ],
    // Fase 77: hjelp til svake franchisetakere. Kurs: koster courseShare av engangssummen, +courseStep kvalitet per måned
    // i courseMonths måneder (høyst courseMax). Inspeksjon: koster inspectShare, gir inspectCut lavere sjanse for dårlig omtale i inspectMonths måneder.
    courseShare: 0.15, courseStep: 0.04, courseMonths: 5, courseMax: 1.0,
    inspectShare: 0.05, inspectCut: 0.6, inspectMonths: 3,
    // Fase 68: retten til et helt land. fee = ganger den vanlige engangssummen (og landets størrelse og prisnivå),
    // scale = landet selger som så mange vanlige franchiser, royalty av omsetningen. Kvaliteten er mer usikker.
    abroad: { minFranchises: 3, minReputation: 60, minBrand: 25, fee: 6, scale: 5, royalty: 0.04, qualityMin: 0.45, qualitySpan: 0.8,
      badBelow: 0.8, badChance: 1, badReputation: 2, buyoutShare: 0.5 },
    towns: ['Bergen', 'Trondheim', 'Stavanger', 'Kristiansand', 'Tromsø', 'Drammen', 'Fredrikstad', 'Ålesund', 'Bodø', 'Tønsberg',
      'Hamar', 'Lillehammer', 'Molde', 'Haugesund', 'Arendal', 'Gjøvik', 'Larvik', 'Sandefjord', 'Harstad', 'Kongsberg',
      'Halden', 'Moss', 'Skien', 'Steinkjer', 'Narvik', 'Alta', 'Førde', 'Mo i Rana']
  },

  // Investor
  investor: {
    firstOfferDay: 20,
    daysBetweenOffers: 90,
    minValuation: 40000,
    profitMultiple: 12,  // selskapsverdi = 12 x snittoverskuddet per måned
    profitMonths: 12,    // fase 69: snittet over så mange måneder
    cashShare: 1,        // fase 69: så mye av netto kassa (kassa − gjeld) som legges til verdien
    shareTaken: 0.25,    // investoren tar 25 % av selskapet per runde
    minOwnership: 50     // ingen nye tilbud når du eier 50 % eller mindre
  },

  // ---------- Fase 4: konsern, verden og børs ----------

  // Markeder. lon/lat brukes til verdenskartet.
  // size = hvor mye mer omsetning enn Norge, costLevel = kostnadsnivå, competition = andel som går til lokale aktører,
  // setupMult = hvor dyrt det er å etablere seg, culture = hvor godt hver bransje passer i landet.
  markets: [
    { id: 'norge', name: 'Norge', city: 'Oslo', lon: 10.7, lat: 59.9, currency: 'NOK', size: 1.0, costLevel: 1.0, tax: 0.22, competition: 0.15, setupMult: 1.0, fxVolatility: 0,
      culture: { kaffebar: 1.2, klesmerke: 1.0, app: 1.0, matbil: 0.9, verksted: 1.0, bakeri: 1.0, hotell: 1.1 } },
    { id: 'sverige', name: 'Sverige', city: 'Stockholm', lon: 18.1, lat: 59.3, currency: 'SEK', size: 1.2, costLevel: 0.95, tax: 0.206, competition: 0.2, setupMult: 1.0, fxVolatility: 0.003,
      culture: { kaffebar: 1.3, klesmerke: 1.2, app: 1.2, matbil: 0.9, verksted: 1.0, bakeri: 1.1, hotell: 0.9 } },
    { id: 'danmark', name: 'Danmark', city: 'København', lon: 12.6, lat: 55.7, currency: 'DKK', size: 0.9, costLevel: 1.0, tax: 0.22, competition: 0.2, setupMult: 1.0, fxVolatility: 0.002,
      culture: { kaffebar: 1.0, klesmerke: 1.2, app: 1.0, matbil: 1.0, verksted: 0.9, bakeri: 1.4, hotell: 1.0 } },
    { id: 'tyskland', name: 'Tyskland', city: 'Berlin', lon: 13.4, lat: 52.5, currency: 'EUR', size: 1.8, costLevel: 0.9, tax: 0.3, competition: 0.3, setupMult: 1.3, fxVolatility: 0.003,
      culture: { kaffebar: 1.0, klesmerke: 1.0, app: 1.1, matbil: 1.1, verksted: 1.4, bakeri: 1.3, hotell: 1.0 } },
    { id: 'uk', name: 'Storbritannia', city: 'London', lon: -0.1, lat: 51.5, currency: 'GBP', size: 1.7, costLevel: 1.1, tax: 0.25, competition: 0.35, setupMult: 1.4, fxVolatility: 0.004,
      culture: { kaffebar: 0.9, klesmerke: 1.3, app: 1.2, matbil: 1.0, verksted: 0.9, bakeri: 0.9, hotell: 1.2 } },
    { id: 'usa', name: 'USA', city: 'New York', lon: -74.0, lat: 40.7, currency: 'USD', size: 2.2, costLevel: 1.15, tax: 0.21, competition: 0.4, setupMult: 1.8, fxVolatility: 0.004,
      culture: { kaffebar: 1.1, klesmerke: 1.1, app: 1.3, matbil: 1.3, verksted: 1.0, bakeri: 0.8, hotell: 1.1 } },
    { id: 'japan', name: 'Japan', city: 'Tokyo', lon: 139.7, lat: 35.7, currency: 'JPY', size: 2.0, costLevel: 1.1, tax: 0.31, competition: 0.35, setupMult: 1.7, fxVolatility: 0.005,
      culture: { kaffebar: 0.9, klesmerke: 1.3, app: 1.3, matbil: 0.8, verksted: 1.2, bakeri: 1.1, hotell: 1.2 } },
    { id: 'brasil', name: 'Brasil', city: 'São Paulo', lon: -46.6, lat: -23.5, currency: 'BRL', size: 1.4, costLevel: 0.6, tax: 0.34, competition: 0.25, setupMult: 0.9, fxVolatility: 0.008,
      culture: { kaffebar: 1.4, klesmerke: 1.0, app: 0.9, matbil: 1.3, verksted: 0.9, bakeri: 0.9, hotell: 1.0 } },
    { id: 'australia', name: 'Australia', city: 'Sydney', lon: 151.2, lat: -33.9, currency: 'AUD', size: 1.3, costLevel: 1.05, tax: 0.3, competition: 0.25, setupMult: 1.5, fxVolatility: 0.004,
      culture: { kaffebar: 1.4, klesmerke: 1.0, app: 1.0, matbil: 1.1, verksted: 1.0, bakeri: 0.9, hotell: 1.3 } },
    // Fase 22: nye regioner med egne risikoer. risk = sjanse per måned for valutakrise (crisis) og politisk uro (unrest).
    // fxFloor = hvor lavt valutaen kan falle. Valutaen svinger med egen tilfeldighet (World.tick).
    { id: 'emiratene', name: 'Emiratene', fullName: 'De forente arabiske emirater', city: 'Dubai', region: 'Midtøsten', lon: 55.3, lat: 25.2, currency: 'AED', size: 1.1, costLevel: 1.05, tax: 0.09, competition: 0.2, setupMult: 1.4, fxVolatility: 0.001,
      risk: { crisis: 0, unrest: 0.015 }, fxFloor: 0.6,
      culture: { kaffebar: 1.1, klesmerke: 1.3, app: 1.1, matbil: 0.8, verksted: 1.1, bakeri: 0.9, hotell: 1.6 } },
    { id: 'nigeria', name: 'Nigeria', city: 'Lagos', region: 'Afrika', lon: 3.4, lat: 6.5, currency: 'NGN', size: 1.0, costLevel: 0.65, tax: 0.3, competition: 0.25, setupMult: 0.8, fxVolatility: 0.012,
      risk: { crisis: 0.025, unrest: 0.035 }, fxFloor: 0.35,
      culture: { kaffebar: 0.7, klesmerke: 1.2, app: 1.2, matbil: 1.2, verksted: 1.0, bakeri: 1.1, hotell: 0.9 } },
    { id: 'sorafrika', name: 'Sør-Afrika', city: 'Johannesburg', region: 'Afrika', lon: 28.0, lat: -26.2, currency: 'ZAR', size: 1.0, costLevel: 0.6, tax: 0.27, competition: 0.2, setupMult: 0.8, fxVolatility: 0.008,
      risk: { crisis: 0.012, unrest: 0.025 }, fxFloor: 0.45,
      culture: { kaffebar: 1.0, klesmerke: 1.0, app: 1.0, matbil: 1.2, verksted: 1.2, bakeri: 1.0, hotell: 1.3 } },
    { id: 'argentina', name: 'Argentina', city: 'Buenos Aires', region: 'Sør-Amerika', lon: -58.4, lat: -34.6, currency: 'ARS', size: 1.0, costLevel: 0.6, tax: 0.35, competition: 0.2, setupMult: 0.75, fxVolatility: 0.014,
      risk: { crisis: 0.03, unrest: 0.02 }, fxFloor: 0.35,
      culture: { kaffebar: 1.3, klesmerke: 1.1, app: 1.0, matbil: 1.0, verksted: 0.9, bakeri: 1.4, hotell: 1.0 } }
  ],
  // Fase 24: flere byer per land (datterselskapene fordeles på dem, og de vises på kartet).
  cities: {
    norge: [{ name: 'Bergen', lon: 5.3, lat: 60.4 }, { name: 'Trondheim', lon: 10.4, lat: 63.4 }, { name: 'Stavanger', lon: 5.7, lat: 58.97 }, { name: 'Tromsø', lon: 18.96, lat: 69.65 }],
    sverige: [{ name: 'Göteborg', lon: 11.97, lat: 57.7 }, { name: 'Malmö', lon: 13.0, lat: 55.6 }],
    danmark: [{ name: 'Aarhus', lon: 10.2, lat: 56.15 }],
    tyskland: [{ name: 'Hamburg', lon: 10.0, lat: 53.55 }, { name: 'München', lon: 11.58, lat: 48.14 }, { name: 'Köln', lon: 6.96, lat: 50.94 }],
    uk: [{ name: 'Manchester', lon: -2.24, lat: 53.48 }, { name: 'Edinburgh', lon: -3.19, lat: 55.95 }],
    usa: [{ name: 'Los Angeles', lon: -118.24, lat: 34.05 }, { name: 'Chicago', lon: -87.63, lat: 41.88 }, { name: 'Miami', lon: -80.19, lat: 25.76 }, { name: 'Seattle', lon: -122.33, lat: 47.6 }],
    japan: [{ name: 'Osaka', lon: 135.5, lat: 34.69 }, { name: 'Sapporo', lon: 141.35, lat: 43.06 }],
    brasil: [{ name: 'Rio de Janeiro', lon: -43.2, lat: -22.9 }, { name: 'Brasília', lon: -47.88, lat: -15.79 }],
    australia: [{ name: 'Melbourne', lon: 144.96, lat: -37.81 }, { name: 'Perth', lon: 115.86, lat: -31.95 }],
    emiratene: [{ name: 'Abu Dhabi', lon: 54.37, lat: 24.45 }],
    nigeria: [{ name: 'Abuja', lon: 7.4, lat: 9.06 }],
    sorafrika: [{ name: 'Cape Town', lon: 18.42, lat: -33.92 }, { name: 'Durban', lon: 31.03, lat: -29.86 }],
    argentina: [{ name: 'Córdoba', lon: -64.18, lat: -31.42 }]
  },
  // Fase 22: hva som skjer i en valutakrise og ved politisk uro.
  marketRisk: { crisisDrop: [0.25, 0.4], unrestMult: 0.6, unrestDays: 60 },

  // Bransjer for datterselskaper (forenklet: tall per nivå).
  // revenue = omsetning per dag, varCost = andel av omsetningen som går til varer,
  // fixed = faste kostnader per måned, setup = kostnad for å starte, volatility = hvor mye det svinger.
  sectors: {
    kaffebar: { icon: '☕', label: 'Kaffebar', revenue: 2000, varCost: 0.35, fixed: 26000, setup: 60000, volatility: 0.15, employees: 6 },
    klesmerke: { icon: '👕', label: 'Klesmerke', revenue: 2600, varCost: 0.4, fixed: 32000, setup: 80000, volatility: 0.2, employees: 8 },
    app: { icon: '📱', label: 'App-utvikling', revenue: 3800, varCost: 0.2, fixed: 95000, setup: 120000, volatility: 0.35, employees: 10 },
    matbil: { icon: '🚚', label: 'Matbil', revenue: 1400, varCost: 0.35, fixed: 16000, setup: 40000, volatility: 0.2, employees: 3 },
    verksted: { icon: '🔧', label: 'Verksted', revenue: 3000, varCost: 0.45, fixed: 34000, setup: 90000, volatility: 0.12, employees: 8 },
    bakeri: { icon: '🥐', label: 'Bakeri', revenue: 2100, varCost: 0.38, fixed: 26000, setup: 70000, volatility: 0.12, employees: 7 },
    hotell: { icon: '🏨', label: 'Hotell', revenue: 9000, varCost: 0.3, fixed: 150000, setup: 450000, volatility: 0.2, employees: 40 },
    // Fase 24: seks nye sektorer med hvert sitt særpreg (trait, se Group). culture = hvor godt sektoren passer i landet (ellers 1).
    rederi: { icon: '🚢', label: 'Rederi', revenue: 18000, varCost: 0.45, fixed: 220000, setup: 700000, volatility: 0.3, employees: 30, trait: 'cyclic',
      note: 'Følger konjunkturene: tjener godt i oppgangstider og dårlig i nedgang.',
      culture: { norge: 1.3, danmark: 1.2, japan: 1.1, emiratene: 1.3, nigeria: 1.1 } },
    energi: { icon: '⚡', label: 'Energi', revenue: 16000, varCost: 0.35, fixed: 250000, setup: 900000, volatility: 0.06, employees: 25, trait: 'utility',
      note: 'Dyrt å starte, men svinger nesten ikke. Gir billigere strøm til hele konsernet.',
      culture: { norge: 1.3, emiratene: 1.4, nigeria: 1.2, australia: 1.1, tyskland: 0.9 } },
    media: { icon: '📰', label: 'Media', revenue: 5800, varCost: 0.3, fixed: 90000, setup: 150000, volatility: 0.25, employees: 15, trait: 'media',
      note: 'Mediehuset gir konsernet bedre omdømme hver måned.',
      culture: { uk: 1.3, usa: 1.3, sverige: 1.1, nigeria: 1.2, brasil: 1.1 } },
    bank: { icon: '🏦', label: 'Bank', revenue: 9000, varCost: 0.25, fixed: 160000, setup: 600000, volatility: 0.15, employees: 20, trait: 'bank',
      note: 'Egen bank gir billigere nye lån.',
      culture: { uk: 1.3, usa: 1.2, emiratene: 1.3, japan: 1.1, argentina: 0.8 } },
    eiendom: { icon: '🏗️', label: 'Eiendomsutvikling', revenue: 7000, varCost: 0.5, fixed: 80000, setup: 400000, volatility: 0.2, employees: 12, trait: 'property',
      note: 'Bygningene stiger i verdi: selskapsverdien øker litt hver måned (opptil det dobbelte).',
      culture: { emiratene: 1.4, uk: 1.2, australia: 1.2, usa: 1.1 } },
    dagligvare: { icon: '🛒', label: 'Dagligvare', revenue: 7500, varCost: 0.62, fixed: 70000, setup: 200000, volatility: 0.05, employees: 35, trait: 'staple',
      note: 'Lav margin, men folk må handle mat: kriser og uro biter nesten ikke.',
      culture: { norge: 1.1, tyskland: 1.2, sorafrika: 1.2, brasil: 1.1, japan: 0.9 } }
  },

  group: {
    maxLevel: 20,
    upgradeCostFactor: 0.8,   // utvidelse koster setup x landets faktor x nivå^upgradeCostExp x denne
    upgradeCostExp: 1.4,
    // Fase 108: flaggskip – trinn over nivå 20. Prisen er utvidelsen til nivå 20 ganger cost[trinn], og hvert trinn gir
    // bare bonus mer omsetning. value = så stor del av det trinnene kostet, teller i selskapets verdi.
    flagship: { steps: 5, cost: [4, 8, 16, 32, 64], bonus: 0.03, value: 0.25 },
    levelEmployeeExp: 2,      // ansatte = sektorens ansatte x nivå^denne
    manualHours: 2,           // timer per dag det koster å lede et datterselskap selv
    adminPerSubsidiary: 0.5,  // ekstra papirarbeid i hovedkontoret per datterselskap
    unmanagedFactor: 0.6,     // resultat uten leder
    manualFactor: 1.0,        // resultat når du leder selv
    saleFactor: 0.85,
    // Fase 36: spin-off (børsnotering av et datterselskap) og fusjon av to i samme land og sektor.
    spinOff: { minLevel: 5, share: 0.3, premium: 1.25, fee: 0.04, buyBack: 1.15 },
    merger: { fee: 0.05, reputation: 'avg' },         // du får 85 % av verdien når du selger et datterselskap
    bigBuyShare: 0.3,         // fase 63: oppkjøp over 30 % av kassa spør først
    holdingTakeover: { minValue: 50000000, premium: 2 },
    // Fase 68: regionkontor. En regiondirektør tar de små avgjørelsene for landene i regionen: ansetter direktører der det
    // mangler, og utvider selskaper som betaler seg innen paybackMonths (høyst expandShare av kassa i måneden).
    // salary = ganger direktørens lønn, bonus = mer omsetning per stjerne for selskapene i regionen.
    regionOffice: { minSubs: 3, salary: 1.5, bonus: 0.01, expandShare: 0.1, paybackMonths: 24, maxExpand: 3 },
    regions: [
      { id: 'norden', label: 'Norden', icon: '❄️', markets: ['norge', 'sverige', 'danmark', 'mars'] },   // retting: Mars styres fra hjemregionen (ellers tok ingen regiondirektør selskapene der)
      { id: 'europa', label: 'Europa', icon: '🏰', markets: ['tyskland', 'uk'] },
      { id: 'amerika', label: 'Amerika', icon: '🌎', markets: ['usa', 'brasil', 'argentina'] },
      { id: 'asia', label: 'Asia og Oseania', icon: '🌏', markets: ['japan', 'australia'] },
      { id: 'afrika', label: 'Afrika og Midtøsten', icon: '🌍', markets: ['emiratene', 'nigeria', 'sorafrika'] }
    ],   // fase 63: oppkjøperen kan kjøpes når konsernet er verdt 50 mill., til dobbel pris
    forSaleCount: 4,
    forSaleRefreshDays: 45,
    directorCount: 3,
    directorRefreshDays: 30,
    directorBaseSalary: 12000,
    directorSalaryPerSkill: 5000,
    overheadBase: 4000,       // konsernadministrasjon per måned = overheadBase x (antall datterselskaper - overheadFree)^overheadExp
    overheadFree: 2,          // de to første datterselskapene er gratis å administrere
    overheadExp: 1.3,
    // Fase 24: særpreg for de nye sektorene.
    cyclic: { opp: 1.25, topp: 1.1, ned: 0.75, bunn: 0.9 },   // rederiet følger markedssyklusen (Investments.marketPhase)
    stapleCrisis: 0.25,        // dagligvare merker bare en fjerdedel av kriser og uro
    propertyGrowth: 0.015,     // eiendom: +1,5 % verdi per måned, opptil +100 %
    propertyMax: 1,
    // Fase 24: verdikjeden. Datterselskaper i «from» leverer til selskapene i «to» ('*' = alle).
    // Full effekt når sektoren har chainFull nivåer til sammen i konsernet. Hjemmebedriften får effekten
    // på råvarene hvis bransjen står i «to» (kind 'cost').
    // kind: cost = lavere varekostnad, fixed = lavere faste kostnader, revenue = mer omsetning,
    //       reputation = omdømme hver måned, loan = lavere rente på nye lån.
    chainFull: 10,
    chains: [
      { id: 'bakst', from: 'bakeri', to: ['kaffebar', 'hotell', 'dagligvare'], kind: 'cost', cut: 0.1, text: 'Bakeriene leverer brød og bakst' },
      { id: 'innkjop', from: 'dagligvare', to: ['matbil', 'kaffebar', 'hotell', 'bakeri'], kind: 'cost', cut: 0.08, text: 'Dagligvarekjeden kjøper inn råvarer i stort' },
      { id: 'frakt', from: 'rederi', to: ['klesmerke', 'dagligvare', 'verksted'], kind: 'cost', cut: 0.1, text: 'Rederiet frakter varene' },
      { id: 'service', from: 'verksted', to: ['matbil', 'rederi'], kind: 'cost', cut: 0.06, text: 'Verkstedene holder biler og skip i gang' },
      { id: 'digital', from: 'app', to: ['bank', 'media', 'dagligvare'], kind: 'cost', cut: 0.05, text: 'App-selskapet lager de digitale løsningene' },
      { id: 'strom', from: 'energi', to: '*', kind: 'fixed', cut: 0.06, text: 'Eget kraftselskap gir billigere strøm' },
      { id: 'gjester', from: 'hotell', to: ['kaffebar', 'bakeri', 'matbil'], kind: 'revenue', bonus: 0.05, text: 'Hotellgjestene blir kunder' },
      { id: 'omtale', from: 'media', to: '*', kind: 'reputation', amount: 2, text: 'Mediehuset gir god omtale' },
      { id: 'kreditt', from: 'bank', to: '*', kind: 'loan', cut: 0.25, text: 'Egen bank gir billigere lån' }
    ]
  },

  // Fase 21: felles forskning for alle datterselskapene i samme bransje. Ett prosjekt om gangen.
  // Kostnad = bransjens setup x costShare x costGrowth^nivå x (sum av nivåene i bransjen)^levelExp.
  groupRD: {
    maxLevel: 5,
    step: 0.08,          // +8 % omsetning per nivå for datterselskapene i bransjen
    costShare: 0.45,
    costGrowth: 1.5,
    levelExp: 0.85,
    baseDays: 40,
    daysPerLevel: 15,
    homeSynergy: 0.03,   // datterselskap i samme bransje som hjemmebedriften: +3 % per produkt du har utviklet hjemme
    homeBoost: 0.02      // og hjemmebedriften får +2 % kunder per nivå i sin egen bransje
  },

  // Fase 21: rangering mot de største (oppdiktede) konsernene. Verdien vokser med growth per år, med svingninger.
  rivals: {
    volatility: 0.12,
    // Fase 97: growth er veksten for et lite konsern. Over sizeRef trekkes sizeDrag fra per tidobling av verdien,
    // så de store vokser saktere og krymper over et visst nivå (likevekt = sizeRef × 10^(growth / sizeDrag)).
    // cycle = utslag per år i markedssyklusen (sin, som fondene), ganget med beta: 0,8 ved 1 mrd., +0,1 per tidobling, høyst 1.
    // crisis = ekstra endring per måned under finanskrise og pandemi (også ganget med beta). floor = laveste verdi, andel av startverdien.
    // Fase 98: bud på hele konsernet. premiums = påslag over verdien (knappene), days = dager til styret svarer,
    // cooldown = dager før et nytt bud på samme konsern etter nei, minShare = konsernet ditt må være verdt minst
    // så stor del av rivalen. accept = sjansen for ja (base + perPremium × påslag + seat med styreplass + stake × andelen du eier,
    // + phase etter markedet). Ellers: counter (andel motbud, +counterAdd i påslag), knight (andel hvit ridder, byr knightAdd mer,
    // du kan by overbid over den), resten nei. yield = utbytte i året fra datterkonsernet, flagships = datterselskaper du får med.
    takeover: { premiums: [0.2, 0.35, 0.5], days: 20, cooldown: 180, minShare: 0.25,
      accept: { base: 0.15, perPremium: 1.2, seat: 0.15, stake: 0.5, min: 0.05, max: 0.95, phase: { bunn: 0.1, ned: 0.05, opp: -0.05, topp: -0.1 } },
      counter: 0.45, counterAdd: 0.15, knight: 0.3, knightAdd: 0.15, overbid: 0.05, knightLift: 0.1,
      yield: 0.03, flagships: 6, level: { min: 8, max: 20 } },
    sizeRef: 1e8, sizeDrag: 0.018, cycle: 0.14, beta: { at1e9: 0.8, perDecade: 0.1, min: 0.4, max: 1 }, crisis: -0.015, floor: 0.15,
    // Fase 72: aksjer i rivalene, kjøpt med privat formue. spread = kurtasje begge veier, yield = utbytte i året (månedlig),
    // maxShare = mest du kan eie, seat = andelen som gir styreplass (avis og tidslinje). amounts = kjøpsknappene.
    stakes: { min: 10000, spread: 0.01, yield: 0.02, maxShare: 0.49, seat: 0.1, amounts: [100000, 1000000, 10000000, 100000000] },
    list: [
      { id: 'tinde', name: 'Tindegruppen', owner: 'Ruth Tinde', icon: '⛰️', value: 5e6, growth: 0.12, home: 'norge', sectors: ['kaffebar', 'matbil'], markets: ['norge', 'sverige'] },
      { id: 'kyst', name: 'Kystlinjen AS', owner: 'Even Strøm', icon: '🌊', value: 15e6, growth: 0.11, home: 'norge', sectors: ['rederi', 'dagligvare'], markets: ['norge', 'danmark'] },
      { id: 'brenner', name: 'Brenner & Co', owner: 'Ada Brenner', icon: '🔥', value: 40e6, growth: 0.1 },
      { id: 'granitt', name: 'Granitt Kapital', owner: 'Johan Berg', icon: '🪨', value: 9e7, growth: 0.09, home: 'norge', sectors: ['bank', 'eiendom'], markets: ['norge', 'sverige', 'uk'] },
      { id: 'havorn', name: 'Havørn Holding', owner: 'Liv Havørn', icon: '🦅', value: 2e8, growth: 0.09, home: 'danmark', sectors: ['rederi', 'dagligvare', 'bakeri'], markets: ['danmark', 'tyskland', 'uk'] },
      { id: 'vestkyst', name: 'Vestkyst Konsern', owner: 'Mats Vik', icon: '⚓', value: 4.5e8, growth: 0.08, home: 'norge', sectors: ['rederi', 'energi'], markets: ['norge', 'uk', 'usa', 'nigeria'] },
      { id: 'solberg', name: 'Solberg-familien', owner: 'Agnes Solberg', icon: '☀️', value: 1e9, growth: 0.08, home: 'norge', sectors: ['eiendom', 'hotell', 'dagligvare'], markets: ['norge', 'sverige', 'danmark', 'tyskland'] },
      { id: 'aurora', name: 'Aurora Industrier', owner: 'Nils Aurdal', icon: '🌌', value: 2.5e9, growth: 0.07, home: 'sverige', sectors: ['energi', 'app', 'media'], markets: ['sverige', 'tyskland', 'usa', 'japan'] },
      { id: 'isbre', name: 'Isbre Industri', owner: 'Tove Isaksen', icon: '🧊', value: 6e9, growth: 0.07, home: 'norge', sectors: ['energi', 'rederi', 'bank'], markets: ['norge', 'uk', 'usa', 'brasil', 'australia'] },
      { id: 'midnatt', name: 'Midnattsol Group', owner: 'Kai Lunde', icon: '🌅', value: 1.5e10, growth: 0.06, home: 'uk', sectors: ['media', 'app', 'hotell'], markets: ['uk', 'usa', 'emiratene', 'australia'] },
      { id: 'polar', name: 'Polarstjerne Invest', owner: 'Sara Nordli', icon: '⭐', value: 3.5e10, growth: 0.06, home: 'usa', sectors: ['bank', 'eiendom', 'app'], markets: ['usa', 'uk', 'japan', 'emiratene', 'brasil'] },
      { id: 'nordhav', name: 'Nordhav Holding', owner: 'Erik Havdal', icon: '🚢', value: 8e10, growth: 0.05, home: 'norge', sectors: ['rederi', 'energi', 'dagligvare'], markets: ['norge', 'usa', 'brasil', 'nigeria', 'sorafrika', 'japan'] },
      { id: 'fjellvik', name: 'Fjellvik-gruppen', owner: 'Ingrid Fjellvik', icon: '🏔️', value: 1.8e11, growth: 0.05, home: 'tyskland', sectors: ['energi', 'bank', 'media', 'eiendom'], markets: ['tyskland', 'usa', 'japan', 'argentina', 'australia', 'emiratene'] },
      { id: 'nordlys', name: 'Nordlys Global', owner: 'Henrik Lys', icon: '🌠', value: 4e11, growth: 0.04, home: 'usa', sectors: ['app', 'media', 'bank', 'energi'], markets: ['usa', 'japan', 'uk', 'tyskland', 'brasil', 'australia', 'emiratene'] }
    ]
  },

  // Produktutvikling: nye produkter tar tid å utvikle og gir flere kunder (demand) og/eller
  // høyere normalpris (price ganges med referanseprisen). Ett prosjekt om gangen.
  products: {
    kaffebar: [
      { id: 'bakst', icon: '🥐', label: 'Bakst i disken', cost: 30000, days: 20, demand: 0.08, price: 0, text: 'Boller og croissanter som frister med kaffen.' },
      { id: 'blanding', icon: '🫘', label: 'Egen kaffeblanding', cost: 80000, days: 30, demand: 0.05, price: 0.1, text: 'Din egen brente blanding, og kundene betaler litt mer.' },
      { id: 'app', icon: '📲', label: 'Bestilling i app', cost: 200000, days: 45, demand: 0.15, price: 0, text: 'Bestill og hent uten kø.' },
      { id: 'abonnement', icon: '🔁', label: 'Kaffeabonnement', cost: 500000, days: 60, demand: 0.12, price: 0.05, text: 'Faste kunder som kommer hver dag.' },
      { id: 'butikk', icon: '🛒', label: 'Egen serie i dagligvare', cost: 2000000, days: 90, demand: 0.25, price: 0.05, text: 'Kaffen din i hyllene gjør merkevaren kjent overalt.' }
    ],
    klesmerke: [
      { id: 'basis', icon: '👚', label: 'Basiskolleksjon', cost: 40000, days: 25, demand: 0.1, price: 0, text: 'Enkle plagg folk kjøper igjen og igjen.' },
      { id: 'sport', icon: '🏃', label: 'Sportslinje', cost: 120000, days: 40, demand: 0.12, price: 0, text: 'Nye kunder som trener.' },
      { id: 'baerekraft', icon: '♻️', label: 'Bærekraftig kolleksjon', cost: 250000, days: 50, demand: 0.05, price: 0.15, text: 'Resirkulerte stoffer. Kundene betaler mer for god samvittighet.' },
      { id: 'nettbutikk', icon: '🛍️', label: 'Nettbutikk', cost: 600000, days: 60, demand: 0.25, price: 0, text: 'Selg til hele landet.' },
      { id: 'designer', icon: '✨', label: 'Samarbeid med kjent designer', cost: 2500000, days: 90, demand: 0.15, price: 0.2, text: 'En kolleksjon alle snakker om.' }
    ],
    app: [
      { id: 'mobil', icon: '📱', label: 'Mobilversjon', cost: 40000, days: 25, demand: 0.1, price: 0, text: 'Kundene kan bruke appen overalt.' },
      { id: 'integrasjon', icon: '🔌', label: 'Kobling til regnskapet', cost: 100000, days: 40, demand: 0.08, price: 0.1, text: 'Sparer kundene for mye arbeid, så de betaler gjerne mer.' },
      { id: 'ai', icon: '🤖', label: 'KI-assistent', cost: 250000, days: 50, demand: 0.12, price: 0.1, text: 'Appen gjør jobben for kundene.' },
      { id: 'enterprise', icon: '🏢', label: 'Bedriftsversjon', cost: 700000, days: 60, demand: 0.1, price: 0.25, text: 'Store kunder med store budsjetter.' },
      { id: 'plattform', icon: '🌐', label: 'Plattform for andres apper', cost: 2500000, days: 90, demand: 0.25, price: 0.05, text: 'Andre bygger på appen din, og alle vil være med.' }
    ],
    matbil: [
      { id: 'vegetar', icon: '🥗', label: 'Vegetarmeny', cost: 20000, days: 15, demand: 0.08, price: 0, text: 'Flere kan spise hos deg.' },
      { id: 'festival', icon: '🎪', label: 'Festivalavtaler', cost: 60000, days: 30, demand: 0.1, price: 0, text: 'Fast plass på sommerens festivaler.' },
      { id: 'app', icon: '📲', label: 'Forhåndsbestilling i app', cost: 150000, days: 40, demand: 0.12, price: 0, text: 'Bestill og hent uten kø.' },
      { id: 'catering', icon: '🍱', label: 'Catering til bedrifter', cost: 400000, days: 60, demand: 0.12, price: 0.08, text: 'Lunsj til kontorer, også om vinteren.' },
      { id: 'kokk', icon: '📺', label: 'Kjent TV-kokk på menyen', cost: 2000000, days: 90, demand: 0.2, price: 0.12, text: 'Alle vil smake retten fra TV.' }
    ],
    bakeri: [
      { id: 'kaffe', icon: '☕', label: 'Kaffe til bollen', cost: 30000, days: 20, demand: 0.08, price: 0, text: 'Med en kopp kaffe til blir folk sittende.' },
      { id: 'surdeig', icon: '🍞', label: 'Surdeigsbrød', cost: 90000, days: 30, demand: 0.05, price: 0.12, text: 'Langtidshevet og dyrt, og kundene elsker det.' },
      { id: 'kaker', icon: '🎂', label: 'Bestilling av kaker', cost: 180000, days: 40, demand: 0.12, price: 0.03, text: 'Bursdager, bryllup og konfirmasjoner.' },
      { id: 'kafe', icon: '🪑', label: 'Kafé med sitteplasser', cost: 500000, days: 60, demand: 0.15, price: 0.05, text: 'Et sted å sitte, så folk blir lenger.' },
      { id: 'butikk', icon: '🛒', label: 'Brødet ditt i dagligvare', cost: 2000000, days: 90, demand: 0.25, price: 0.03, text: 'Bakeriet ditt i hyllene over hele byen.' }
    ],
    verksted: [
      { id: 'dekk', icon: '🛞', label: 'Dekkhotell', cost: 40000, days: 20, demand: 0.1, price: 0, text: 'Kundene kommer tilbake to ganger i året.' },
      { id: 'elbil', icon: '🔋', label: 'Elbil-service', cost: 150000, days: 45, demand: 0.15, price: 0, text: 'Halvparten av bilene er elektriske nå.' },
      { id: 'henting', icon: '🚗', label: 'Henting og levering', cost: 120000, days: 30, demand: 0.06, price: 0.08, text: 'Vi henter bilen, så kunden slipper å ta fri.' },
      { id: 'lakk', icon: '🎨', label: 'Eget lakkeri', cost: 500000, days: 60, demand: 0.1, price: 0.1, text: 'Større og bedre betalte jobber.' },
      { id: 'kjede', icon: '🏁', label: 'Avtale med bilforhandlere', cost: 2000000, days: 90, demand: 0.25, price: 0.05, text: 'All service for de store merkene i byen.' }
    ],
    // Kvalitetsforbedring kan gjøres flere ganger: +qualityStep kunder per nivå, kostnaden ganges med qualityCostGrowth.
    qualityStep: 0.04, qualityMaxLevel: 5, qualityBaseCost: 50000, qualityCostGrowth: 2.5, qualityDays: 20
  },

  // Private investeringer (med den private formuen).
  investments: {
    // Fase 16: fond og trygge plasseringer. crisis = ekstra endring per måned under finanskrise eller pandemi.
    //   follows: 'group' = bransjefondet følger omsetningen i konsernet, 'fx' = følger valutaene ute.
    funds: [
      { id: 'rente', icon: '🏦', label: 'Rentefond', kind: 'safe', annualReturn: 0.035, annualVolatility: 0.015, crisis: 0, dividend: 0.03, followsRate: 0.8,
        text: 'Trygt og jevnt, men lav avkastning.' },
      { id: 'indeks', icon: '📈', label: 'Indeksfond', kind: 'fund', annualReturn: 0.07, annualVolatility: 0.16, crisis: -0.05, dividend: 0.025,
        text: 'Hele børsen. God avkastning over tid, men kan falle mye enkelte år.' },
      { id: 'bransje', icon: '🏭', label: 'Bransjefond', kind: 'fund', annualReturn: 0.08, annualVolatility: 0.2, crisis: -0.07, follows: 'group',
        text: 'Bransjene konsernet ditt er i. Går det godt for konsernet, går det godt her også, og motsatt.' },
      { id: 'fremvoksende', icon: '🌏', label: 'Fremvoksende markeder', kind: 'fund', annualReturn: 0.1, annualVolatility: 0.26, crisis: -0.08, follows: 'fx',
        text: 'Høy vekst, store svingninger, og verdien følger valutaene ute.' },
      { id: 'gull', icon: '🥇', label: 'Gull', kind: 'safe', annualReturn: 0.02, annualVolatility: 0.12, crisis: 0.05,
        text: 'Gir lite i vanlige tider, men stiger når det er krise.' },
      { id: 'obligasjon', icon: '📜', label: 'Statsobligasjoner', kind: 'safe', annualReturn: 0.03, annualVolatility: 0.03, crisis: 0.015, rateDuration: 4,
        text: 'Staten betaler renter. Stiger litt når folk flykter fra aksjer.' }
    ],
    groupFollow: 0.5,        // bransjefondet: andel av konsernets endring i omsetning (maks ±groupFollowMax per måned)
    groupFollowMax: 0.05,
    fxFollow: 1.5,           // fremvoksende markeder: hvor mye valutaendringen slår inn
    // Fase 16: boliger. Prisen ganges med kostnadsnivået i landet, og verdien følger valutaen.
    propertyTypes: [
      { id: 'leilighet', icon: '🏢', label: 'Leilighet', price: 3000000, rentYield: 0.045, appreciation: 0.03, volatility: 0.05, vacancy: 0.04,
        text: 'Trygg leie og jevn prisvekst.' },
      { id: 'feriebolig', icon: '🏖️', label: 'Feriebolig', price: 2000000, rentYield: 0.035, appreciation: 0.045, volatility: 0.07, vacancy: 0.18,
        text: 'Leies ut til turister: står ofte tom, men stiger mest i verdi.' },
      { id: 'naering', icon: '🏬', label: 'Næringsbygg', price: 12000000, rentYield: 0.065, appreciation: 0.015, volatility: 0.08, vacancy: 0.08,
        text: 'Høy leie fra bedrifter, men står tomt oftere når tidene er dårlige.' }
    ],
    propertyMarkets: ['norge', 'sverige', 'danmark', 'tyskland', 'uk', 'usa', 'japan', 'brasil', 'australia'],
    damageChance: 0.02,      // per bolig per måned: vannskade e.l.
    damageShare: [0.02, 0.06], // kostnad som andel av verdien
    crisisVacancy: 2,        // tomme måneder er så mye vanligere under krise
    renovation: { share: 0.1, months: 2, valueGain: 0.15, yieldGain: 0.005, maxLevel: 2 },
    mortgage: { maxShare: 0.6, annualRate: 0.05 },
    autoSaveMax: 0.5,        // fast sparing: høyst halve lønna
    // Fase 94: forvalteren tar seg av fondene og den faste sparingen etter en profil (js/steward.js).
    //   weights = andelen i hvert fond, save = andel av lønna etter skatt som spares, feeYear = honorar av fondene i året.
    //   Fondene flyttes tilbake til profilen når en andel er mer enn band fra målet.
    steward: {
      feeYear: 0.006,
      band: 0.05,
      reports: 12,
      // Fase 95: insure = forsikringen tegnes når den i snitt dekker minst denne andelen av premien (0 = alle, 1,6 = bare de som lønner seg godt).
      giveBudgets: [10000, 25000, 50000, 100000, 250000, 1000000, 5000000, 25000000, 100000000],   // fase 120: opp til 100 mill.
      // Fase 120: forvalteren kan også sette inn en andel av ledige penger på privatkontoen hver måned (0 = av), over en
      // buffer på cashReserve måneder med lønn etter skatt (minst cashReserveMin).
      cashShares: [0, 0.01, 0.03, 0.05], cashReserve: 12, cashReserveMin: 1000000,
      idleAdvice: 10000000,   // retting: råd i Privat når mer enn dette står ledig over bufferen, og mer enn det som står i fond
      profiles: [
        { id: 'forsiktig', icon: '🛡️', label: 'Forsiktig', text: 'Mest rentefond og obligasjoner. Lite svingning, lav avkastning.', save: 0.1, insure: 0,
          weights: { rente: 0.45, obligasjon: 0.3, indeks: 0.2, gull: 0.05 } },
        { id: 'balansert', icon: '⚖️', label: 'Balansert', text: 'Halvparten aksjefond, resten trygt. Passer de fleste.', save: 0.2, insure: 0.9,
          weights: { rente: 0.2, obligasjon: 0.15, indeks: 0.4, bransje: 0.1, fremvoksende: 0.1, gull: 0.05 } },
        { id: 'offensiv', icon: '🚀', label: 'Offensiv', text: 'Nesten bare aksjefond. Store svingninger, høyest avkastning over tid.', save: 0.3, insure: 1.6,
          weights: { rente: 0.05, indeks: 0.45, bransje: 0.2, fremvoksende: 0.3 } }
      ]
    },
    // Fase 18: markedet går i sykluser (en sinuskurve med tilfeldig lengde). Ekstra avkastning i året = amp x sin(fase).
    //   Renta ligger etter: høyest når oppgangen er på topp. Boliglånsrenta = renta + margin.
    cycle: { minMonths: 72, maxMonths: 120, equity: 0.14, property: 0.05, collectibles: 0.06,
      baseRate: 0.045, rateAmp: 0.025, mortgageMargin: 0.01 },
    dividendMonth: 11,       // utbytte betales ved slutten av desember
    // Fase 18: tomter og utbygging. Verdien regnes av boligprisen i landet når prosjektet er ferdig.
    projects: [
      { id: 'boligprosjekt', icon: '🏗️', label: 'Boligprosjekt', type: 'leilighet', units: 4, months: 6,
        text: 'Fire leiligheter. Kortere byggetid, mindre risiko.' },
      { id: 'naeringsprosjekt', icon: '🏗️', label: 'Næringsprosjekt', type: 'naering', units: 1, months: 9,
        text: 'Ett næringsbygg. Lengre byggetid, men høy leie hvis du beholder det.' }
    ],
    plotShare: 0.2,          // tomta koster 20 % av det ferdige
    buildShare: 0.55,        // byggingen koster 55 % – resten (ca. 25 %) er fortjenesten
    plotSellShare: 0.9,      // selger du tomta før du bygger, får du 90 %
    delayChance: 0.12,       // per måned: forsinkelse på én måned og en overskridelse
    overrunShare: 0.04,      // av byggekostnaden per forsinkelse
    maxProjects: 4,
    // Fase 18: samleobjekter fra auksjon. Anslaget er åpent; den virkelige verdien ser du først når du har kjøpt.
    collectibles: [
      { id: 'maleri', icon: '🖼️', label: 'Maleri', min: 500000, max: 5000000, appreciation: 0.05, volatility: 0.15,
        relief: 0.02, prestige: 1, sellMonths: 3, fee: 0.15,
        text: 'Svinger mest, men et godt kjøp kan bli verdt mye. Gir prestisje.' },
      { id: 'vin', icon: '🍷', label: 'Vin', min: 150000, max: 1000000, appreciation: 0.06, volatility: 0.08,
        relief: 0.03, prestige: 0, sellMonths: 1, fee: 0.1,
        text: 'Jevn vekst og lett å selge. Litt hygge gir mindre stress.' },
      { id: 'veteranbil', icon: '🚗', label: 'Veteranbil', min: 400000, max: 3000000, appreciation: 0.04, volatility: 0.12,
        relief: 0.05, prestige: 0, sellMonths: 2, fee: 0.1,
        text: 'Søndagsturer gir mest ro. Vokser litt saktere.' },
      { id: 'klokke', icon: '⌚', label: 'Klokke', min: 100000, max: 1000000, appreciation: 0.05, volatility: 0.1,
        relief: 0.01, prestige: 0, sellMonths: 1, fee: 0.12,
        text: 'Rimeligst å starte med, og lett å selge.' }
    ],
    lotsPerMonth: 3,
    lotQuality: [0.75, 1.35],  // virkelig verdi = pris x et tall mellom disse
    maxCollectibles: 12,
    collectReliefMax: 0.15,    // mindre stress per dag, høyst
    historyLength: 120,      // måneder i porteføljegrafen
    property: { price: 3000000, rentYield: 0.04, appreciation: 0.03, volatility: 0.05, sellShare: 0.95, max: 20 },
    // Oppstartsselskaper: sjansen for hvert utfall (mult = hvor mange ganger pengene du får igjen).
    startup: { ticket: 1000000, minYears: 1, maxYears: 4, max: 10,
      outcomes: [{ p: 0.55, mult: 0 }, { p: 0.3, mult: 2 }, { p: 0.12, mult: 5 }, { p: 0.03, mult: 25 }] }
  },

  // Poengsum for et dynasti (Score.calc). Sluttmåten ganges med summen.
  score: {
    krPerPoint: 50000,        // 50 000 kr i familiens formue = 1 poeng
    perAchievement: 100,
    perGeneration: 500,       // for hver generasjon etter den første
    perYear: 20,
    perSpaceVersion: 250,     // for hver vellykket versjon i romselskapet
    perMarsLevel: 25,         // fase 107: per nivå i selskapene på Mars (et selskap på nivå 10 = en romversjon)
    // Fase 30: veldedighet regnes via Charity.legacy (kroner) delt på krPerPoint
    endMultiplier: { bankrupt: 0.75, fired: 0.9, retired: 1.1 },
    hallSize: 20              // så mange dynastier dynastitavlen husker
  },

  // Megaprosjekter: store engangskjøp med varig effekt, for når konsernet har mye penger.
  megaprojects: [
    { id: 'hovedkontor', icon: '🏛️', label: 'Nytt hovedkontor', cost: 25000000, days: 60,
      text: 'Selskapet blir verdt 10 % mer. Bedre omdømme for selskapet og for deg som leder.' },
    { id: 'logistikk', icon: '🏭', label: 'Eget logistikksenter', cost: 40000000, days: 75,
      text: 'Råvarene hjemme blir 20 % billigere, og varekostnaden i datterselskapene 5 % lavere.' },
    { id: 'mediehus', icon: '📺', label: 'Eget mediehus', cost: 60000000, days: 75,
      text: 'Kampanjer koster halvparten, og merkevaren holder seg dobbelt så lenge.' },
    { id: 'forskning', icon: '🔬', label: 'Forskningssenter', cost: 75000000, days: 90,
      text: 'Alle datterselskapene får 10 % mer omsetning.' },
    { id: 'stiftelse', icon: '🤝', label: 'Familiestiftelse', cost: 100000000, days: 30,
      text: 'Når du gir stafettpinnen videre, får arvingen hele formuen i stedet for å dele med søsknene.' },
    // Fase 22: flere megaprosjekter
    { id: 'akademi', icon: '🎓', label: 'Bedriftsakademi', cost: 30000000, days: 45,
      text: 'Direktørene dine får kurs og nettverk: alle datterselskaper med direktør gir 6 % mer.' },
    { id: 'datasenter', icon: '🖥️', label: 'Eget datasenter', cost: 50000000, days: 75,
      text: 'Fakturaer, lønn og regnskap går av seg selv: 40 % mindre papirarbeid i hovedkontoret.' },
    { id: 'havn', icon: '🚢', label: 'Egen containerhavn', cost: 120000000, days: 120,
      text: 'Varene går rett ut i verden: datterselskapene utenfor Norge får 8 % mer omsetning.' },
    { id: 'skyskraper', icon: '🏙️', label: 'Landemerke i sentrum', cost: 250000000, days: 150,
      text: 'Et tårn med navnet ditt på toppen. Selskapet blir verdt 15 % mer, og leietakerne betaler deg 1,5 mill. i måneden.' }
  ],

  // Fase 106: Mars som marked. Åpner når kolonien (romversjon v8) har landet. Står ikke i Config.markets (det er landene på
  // jorda): World.market('mars') gir dette. Ingen valuta (kroner), ingen skatt utenom en avgift til kolonien, ingen lokal
  // konkurranse, men alt må fraktes med egne raketter i oppskytingsvinduene (Config.space.mars).
  // Fase 109: når kassa er mye større enn det spillet bruker. idleYears = kassa over så mange års resultat gir rådet.
  // Utbytte til eieren (når konsernet ikke er på børs): reserveYears års resultat blir igjen, resten kan tas ut i shares, med skatt.
  endgame: { idleYears: 8, minCash: 1e9, reserveYears: 2, dividendTax: 0.35, dividendShares: [0.1, 0.25, 0.5] },
  mars: {
    id: 'mars', name: 'Mars', fullName: 'Kolonien på Mars', city: 'Kolonien', region: 'Rommet', currency: 'NOK',
    size: 0.4, costLevel: 2.5, tax: 0.1, competition: 0, setupMult: 6, fxVolatility: 0,
    needs: 'v8',                  // versjonen som må ha landet
    risk: { storm: 0.05 },        // sjanse per måned for en støvstorm
    storm: { mult: 0.5, days: 30 },
    freight: 0.2,                 // frakten tar så stor del av omsetningen
    // Fase 107: datterselskaper på Mars.
    revenueMult: 5,               // kolonistene betaler mye: omsetningen ganges med dette (marked 0,4 × 5 = 2 × Norge)
    travel: 150,                  // dager fra oppskyting til utstyret er på Mars
    accident: { chance: 0.02, days: 20 },   // per selskap og måned: trykkfall eller brann i modulen, ingen salg så mange dager
    tech: { freight: 0.15, fixed: 0.1, min: 0.4 },   // per nivå i romteknologien (Frontier.techLevel): mindre frakt og faste kostnader
    // Hva kolonistene trenger: bolig, strøm, mat og kommunikasjon. Turistene vil ha hotell; kaffe og klær er dyrt å frakte.
    culture: { kaffebar: 0.6, klesmerke: 0.4, app: 1.3, matbil: 0.3, verksted: 1.4, bakeri: 0.8, hotell: 1.2,
      rederi: 0.5, energi: 1.6, media: 1.0, bank: 0.7, eiendom: 1.5, dagligvare: 1.3 },
    why: { energi: 'Solkraft og atomkraft er livsviktig', eiendom: 'Alle trenger et trykksatt hjem', verksted: 'Alt som går i stykker, må fikses der',
      dagligvare: 'Mat fra drivhusene', app: 'Lang forsinkelse til jorda, egne tjenester trengs', hotell: 'Romturistene vil overnatte',
      media: 'Hjemlengsel og nyheter fra jorda', bakeri: 'Brød fra drivhusmel', bank: 'Lite å låne ut til ennå', kaffebar: 'Kaffebønner er dyre å frakte',
      rederi: 'Ingen hav å seile på', klesmerke: 'Romdrakt er det eneste moteplagget', matbil: 'Ingen gater å kjøre i' }
  },

  // Fase 104: en ny by bygd fra bunnen, etter megaprosjektene. Hver etappe betales når den starter (kostnaden ganges
  // med stedets cost). risk = sjansen for at en etappe får en forsinkelse eller en budsjettsprekk (valg underveis).
  newCity: {
    sites: [
      { id: 'fjord', market: 'norge', icon: '🏔️', label: 'Ved en fjord i Nord-Norge', lon: 15.4, lat: 68.8, cost: 1.1, risk: 0.45,
        text: 'Vakkert og trygt, men vinteren gjør byggingen tung.' },
      { id: 'orken', market: 'emiratene', icon: '🏜️', label: 'I ørkenen utenfor Dubai', lon: 55.7, lat: 24.8, cost: 1.25, risk: 0.25,
        text: 'Dyrt å få vann og kjøling fram, men byggingen går fort.' },
      { id: 'kyst', market: 'brasil', icon: '🏖️', label: 'På kysten nord for Rio', lon: -41.9, lat: -22.4, cost: 0.85, risk: 0.5,
        text: 'Billig land og arbeidskraft, men regntid og byråkrati.' },
      { id: 'prerie', market: 'usa', icon: '🌾', label: 'På prærien i Texas', lon: -98.5, lat: 31.2, cost: 1, risk: 0.3,
        text: 'Flatt og enkelt å bygge, med plass til å vokse.' },
      { id: 'bukt', market: 'australia', icon: '🌊', label: 'Ved en bukt i Queensland', lon: 149.2, lat: -21.1, cost: 1.05, risk: 0.35,
        text: 'Varmt og populært, men stormene kan komme brått.' }
    ],
    stages: [
      { id: 'plan', icon: '📐', label: 'Planer og tomt', cost: 800000000, days: 180 },
      { id: 'infra', icon: '🛣️', label: 'Veier, vann og strøm', cost: 3000000000, days: 360 },
      { id: 'homes', icon: '🏘️', label: 'Boliger', cost: 4000000000, days: 360 },
      { id: 'center', icon: '🏙️', label: 'Sentrum og næringsliv', cost: 5000000000, days: 360 },
      { id: 'services', icon: '🏥', label: 'Skoler, sykehus og bane', cost: 4000000000, days: 300 }
    ],
    delayShare: 0.55,           // av hendelsene: forsinkelse (resten er budsjettsprekk)
    delay: [0.2, 0.45],         // forsinkelsen som del av etappens dager
    rush: 0.5,                  // å ta igjen forsinkelsen koster etappens pris × forsinkelsen × rush
    overrun: [0.15, 0.4],       // budsjettsprekken som del av etappens pris
    cutQuality: 0.08,           // «Kutt i standarden» gjør byen så mye dårligere (byen gir mindre i fase 105)
    minQuality: 0.6,
    pauseDays: 180,             // «Vent og forhandle»: så mye lenger, og halve sprekken
    unfinishedValue: 0.6,       // en uferdig by er verdt så stor del av det den har kostet
    // Fase 105: den ferdige byen. Alt ganges med standarden (quality) og størrelsen (size, 1 når den står ferdig).
    live: {
      rentYear: 0.05,           // leie i året som del av det byen kostet
      boost: 0.08,              // datterselskapene i landet får så mye mer omsetning
      prestige: 4,              // som de dyreste eiendelene (kunst 4, villa 3)
      growth: 0.03,             // byen vokser så mye hvert år (på dagen den sto ferdig)
      maxSize: 1.6,
      people: 40000             // innbyggere når byen står ferdig
    },
    names: ['vik', 'stad', 'havn', 'dal', 'by', 'strand']
  },

  // Daglig leder for hjemmebedriften (fase 14): jobber selv (hours), fordeler timene sine dit de gir mest,
  // prøver seg fram med prisen (trial, fase 80; priceSteps brukes bare når prisen er langt unna), og slår på automatisk produksjon og innkjøp.
  manager: {
    salaryBase: 25000,        // lønn per måned (en vanlig ansatt koster 6–19 000)
    salaryPerOutlet: 3000,    // + dette per utsalgssted ut over det første
    hours: 10,
    efficiency: 1,
    priceEvery: 7,
    priceSteps: [0.9, 0.95, 1.05, 1.1],
    // Fase 80: lederen prøver seg fram. En uke med dagens pris (måling), en uke med en ny pris (test), så beholdes den som
    // tjente mest per dag (minst keepGain bedre). Etter to forsøk på rad som ikke lønte seg, hviler prisen i restDays dager.
    // Er prisen langt unna (regnestykket ser en pris i farSteps × dagens som gir minst farGain mer), hopper lederen dit først.
    // maxPrice = det høyeste prisen kan være (som Engine.setPrice).
    trial: { step: 0.05, keepGain: 0.01, restDays: 30, memory: 6, farGain: 0.25, farSteps: [0.4, 0.55, 0.7, 0.85, 1.2, 1.5, 2], maxPrice: 5000 },
    names: ['Kari Nordby', 'Sander Lie', 'Maja Eide', 'Omar Haugen', 'Tuva Berge', 'Even Dahl', 'Nora Vik', 'Jonas Rød']
  },

  // Romselskap (fase 14): et langt mål for pengene sent i spillet. Hver versjon har deler som utvikles
  // (cost, days), en rakett som bygges, og en oppskyting som kan mislykkes. Delene får en kvalitet
  // (qualityMin–qualityMax) når de er ferdige; sjansen for å lykkes = minQ x minWeight + snittQ x (1 − minWeight) − risk.
  // income = inntekt per måned etter vellykket oppskyting, value = selskapet blir verdt så mye mer, rep = omdømme.
  space: {
    foundCost: 50000000,
    monthlyBase: 1000000,        // drift av romselskapet per måned
    monthlyPerVersion: 500000,   // + dette for hver ferdig versjon
    parallel: 2,                 // så mange deler kan utvikles samtidig
    qualityMin: 0.55, qualityMax: 1.0,
    researchBonus: 0.08,         // forskningssenteret gir bedre deler
    retestShare: 0.3,            // test på nytt: 30 % av prisen og 40 % av tiden
    retestDaysShare: 0.4,
    retestGain: 0.5,             // halve veien opp til 100 % kvalitet
    minWeight: 0.4,
    chanceMin: 0.2, chanceMax: 0.97,
    failRep: -5,
    failLearning: 0.1,           // den svakeste delen blir så mye bedre etter et mislykket forsøk
    // Fase 124: øvelser (mannskap og testferder) senker risikoen ved ferden med step per måned, høyst max av den.
    // Koster costShare av byggeprisen til raketten i måneden. Nullstilles når versjonen er skutt opp.
    drill: { step: 0.1, max: 0.5, costShare: 0.01 },
    versions: [
      { id: 'v1', icon: '🚀', label: 'Testrakett', the: 'testraketten', risk: 0, income: 0, value: 0.03, rep: 5,
        text: 'En liten rakett som skal vise at teknologien virker.',
        parts: [
          { id: 'motor', icon: '🔥', label: 'Rakettmotor', cost: 8000000, days: 50 },
          { id: 'tank', icon: '🛢️', label: 'Drivstofftank', cost: 4000000, days: 35 },
          { id: 'skrog', icon: '🧱', label: 'Skrog', cost: 5000000, days: 40 },
          { id: 'styring', icon: '🧭', label: 'Styring og elektronikk', cost: 6000000, days: 45 }
        ],
        build: { cost: 15000000, days: 45 } },
      { id: 'v2', icon: '🛰️', label: 'Bærerakett', the: 'bæreraketten', risk: 0.05, income: 6000000, value: 0.05, rep: 5,
        text: 'Sender satellitter i bane for kunder og gir faste inntekter hver måned.',
        parts: [
          { id: 'motor', icon: '🔥', label: 'Kraftigere motor', cost: 25000000, days: 70 },
          { id: 'tank', icon: '🛢️', label: 'Større tanker', cost: 12000000, days: 50 },
          { id: 'skrog', icon: '🧱', label: 'Lett skrog i kompositt', cost: 15000000, days: 55 },
          { id: 'styring', icon: '🧭', label: 'Navigasjon i bane', cost: 18000000, days: 60 },
          { id: 'nyttelast', icon: '📦', label: 'Satellittholder', cost: 10000000, days: 45 }
        ],
        build: { cost: 40000000, days: 60 } },
      { id: 'v3', icon: '♻️', label: 'Gjenbrukbar rakett', the: 'den gjenbrukbare raketten', risk: 0.08, income: 12000000, value: 0.05, rep: 8,
        text: 'Raketten lander og kan brukes igjen. Oppskytingene blir billige, og flere kunder kommer.',
        parts: [
          { id: 'landing', icon: '🦿', label: 'Landingsben', cost: 30000000, days: 80 },
          { id: 'motor', icon: '🔥', label: 'Motor som kan startes igjen', cost: 60000000, days: 100 },
          { id: 'styring', icon: '🧭', label: 'Presisjonslanding', cost: 45000000, days: 90 },
          { id: 'varme', icon: '🛡️', label: 'Varmeskjold', cost: 35000000, days: 80 }
        ],
        build: { cost: 80000000, days: 75 } },
      { id: 'v4', icon: '🌌', label: 'Romstasjon', the: 'romstasjonen', risk: 0.1, income: 25000000, value: 0.07, rep: 10,
        text: 'Egen stasjon i bane: forskning, film og romturister betaler godt.',
        parts: [
          { id: 'moduler', icon: '🧩', label: 'Boligmoduler', cost: 150000000, days: 120 },
          { id: 'livsstotte', icon: '🫁', label: 'Livsstøtte', cost: 100000000, days: 110 },
          { id: 'dokking', icon: '🔗', label: 'Dokkingport', cost: 80000000, days: 100 },
          { id: 'sol', icon: '☀️', label: 'Solcellepaneler', cost: 50000000, days: 90 }
        ],
        build: { cost: 200000000, days: 90 } },
      { id: 'v5', icon: '🌕', label: 'Måneferd', the: 'måneraketten', risk: 0.12, income: 15000000, value: 0.1, rep: 15,
        text: 'Mennesker på månen, med ditt navn på siden av raketten.',
        parts: [
          { id: 'lander', icon: '🛬', label: 'Månelander', cost: 300000000, days: 150 },
          { id: 'kapsel', icon: '🧑‍🚀', label: 'Mannskapskapsel', cost: 200000000, days: 140 },
          { id: 'varme', icon: '🛡️', label: 'Varmeskjold for hjemreisen', cost: 150000000, days: 120 },
          { id: 'motor', icon: '🔥', label: 'Supertung motor', cost: 400000000, days: 180 }
        ],
        build: { cost: 500000000, days: 120 } },
      // Fase 38: Mars. window = kan bare skytes opp i oppskytingsvinduet, travel = dager før ferden kommer fram
      // (inntekt og verdi gjelder først da). tech = romteknologi tilbake til konsernet (Frontier).
      { id: 'v6', icon: '🤖', label: 'Marsrobot', the: 'marsraketten', risk: 0.12, income: 20000000, value: 0.08, rep: 10,
        window: true, travel: 200, tech: 2,
        text: 'En robot kjører rundt på Mars og sender hjem bilder og prøver.',
        parts: [
          { id: 'rover', icon: '🚙', label: 'Marsbil', cost: 250000000, days: 140 },
          { id: 'landing', icon: '🪂', label: 'Landing med fallskjerm', cost: 200000000, days: 130 },
          { id: 'styring', icon: '🧭', label: 'Selvstyring på lang avstand', cost: 220000000, days: 140 },
          { id: 'motor', icon: '🔥', label: 'Motor for lang reise', cost: 450000000, days: 170 }
        ],
        build: { cost: 600000000, days: 120 } },
      { id: 'v7', icon: '👩‍🚀', label: 'Mannskap til Mars', the: 'marsskipet', risk: 0.15, income: 40000000, value: 0.1, rep: 20,
        window: true, travel: 210, tech: 2,
        text: 'De første menneskene på Mars. Hele verden følger med.',
        parts: [
          { id: 'kapsel', icon: '🛏️', label: 'Boligskip for lang reise', cost: 500000000, days: 170 },
          { id: 'livsstotte', icon: '🫁', label: 'Livsstøtte i to år', cost: 400000000, days: 160 },
          { id: 'skjerming', icon: '☢️', label: 'Strålingsskjold', cost: 350000000, days: 150 },
          { id: 'lander', icon: '🛬', label: 'Marslander', cost: 500000000, days: 170 },
          { id: 'motor', icon: '🔥', label: 'Supertung motor', cost: 600000000, days: 190 }
        ],
        build: { cost: 1000000000, days: 140 } },
      { id: 'v8', icon: '🏙️', label: 'Koloni på Mars', the: 'kolonien', risk: 0.15, income: 100000000, value: 0.15, rep: 25,
        window: true, travel: 220, tech: 3,
        text: 'Folk bor fast på Mars, dyrker mat i drivhus og lager drivstoff av lufta.',
        parts: [
          { id: 'habitat', icon: '🏠', label: 'Boliger på Mars', cost: 800000000, days: 190 },
          { id: 'drivhus', icon: '🌱', label: 'Drivhus', cost: 500000000, days: 170 },
          { id: 'fabrikk', icon: '🏭', label: 'Drivstoffabrikk', cost: 700000000, days: 180 },
          { id: 'motor', icon: '🔥', label: 'Fraktskip', cost: 900000000, days: 200 }
        ],
        build: { cost: 1500000000, days: 150 } }
    ],
    // Fase 38: oppskytingsvindu til Mars hvert annet år (dag 541–630, 1261–1350 osv.)
    mars: { every: 720, offset: 540, open: 90 },
    // Fase 22: virksomheter etter rakettene (js/spacebiz.js). needs = versjonen som må være skutt opp.
    ventures: {
      satellites: { needs: 'v2', cost: 15000000, income: 900000, network: 0.03, max: 24, lossChance: 0.01 },
      tourism: { needs: 'v4', accidentChance: 0.02, pauseMonths: 3, accidentRep: -10,
        levels: [
          { label: 'Romturisme', icon: '🧑‍🚀', cost: 150000000, income: 8000000, text: 'Turister betaler for en tur rundt jorda.' },
          { label: 'Romhotell', icon: '🏨', cost: 300000000, income: 18000000, text: 'En uke i bane med utsikt over hele jorda.' },
          { label: 'Luksushotell i bane', icon: '✨', cost: 600000000, income: 35000000, text: 'De rikeste i verden står i kø.' }
        ] },
      moonbase: { needs: 'v5', income: 60000000, value: 0.15,
        stages: [
          { label: 'Landingsplass', icon: '🛬', cost: 400000000, days: 120 },
          { label: 'Boligmoduler', icon: '🏠', cost: 600000000, days: 150 },
          { label: 'Gruvedrift', icon: '⛏️', cost: 800000000, days: 180 }
        ] }
    },
    // Fase 38: videre ut i rommet (js/frontier.js).
    frontier: {
      // Satellittene får en oppgave og hjelper hver sin sektor (per satellitt, med tak).
      roles: {
        kom: { icon: '📡', label: 'Kommunikasjon', sectors: ['app', 'media'], per: 0.004, max: 0.06, text: 'Raskere nett for app og media.' },
        obs: { icon: '🌍', label: 'Jordobservasjon', sectors: ['dagligvare', 'eiendom'], per: 0.004, max: 0.06, text: 'Avlinger og tomter sett fra rommet.' },
        nav: { icon: '🧭', label: 'Navigasjon', sectors: ['rederi', 'matbil'], per: 0.004, max: 0.06, text: 'Kortere ruter for skip og biler.' }
      },
      asteroids: { needs: 'v3',
        probe: { cost: 60000000, days: 90, find: 0.6, max: 2 },
        ship: { cost: 250000000, days: 240, max: 2, loss: 0.08 },
        size: [40, 300],          // tonn metall i en asteroide
        yield: [0.5, 1.3],        // hvor mye av det som kommer hjem
        unitPrice: 3000000,       // kr per tonn når prisen er normal
        impact: 0.0015,           // prisen faller så mye per tonn du selger
        recover: 0.08,            // og henter inn så mye av avstanden hver måned
        minPrice: 0.3,
        names: ['Bjørnstjerne', 'Ymer', 'Kvasir', 'Mjølner', 'Gjallar', 'Idunn', 'Brage', 'Skade', 'Tyr', 'Ullr', 'Vidar', 'Embla'] },
      solar: { needs: 'v4', cost: 300000000, days: 120, max: 5, income: 6000000,
        sectors: ['energi'], costCut: 0.05 },      // energiselskapene: 5 % lavere varekostnad per kraftverk
      city: { extras: [
          { id: 'lab', icon: '🔬', label: 'Forskningslab', cost: 500000000, days: 150, quality: 0.05, tech: 2,
            text: 'Bedre deler til rakettene og mer romteknologi til konsernet.' },
          { id: 'helium', icon: '⚛️', label: 'Helium-3-gruve', cost: 1200000000, days: 200, income: 90000000,
            text: 'Drivstoff til fremtidens fusjonskraft.' },
          { id: 'turist', icon: '🎡', label: 'Turistsenter', cost: 700000000, days: 160, income: 40000000,
            text: 'Hotell med utsikt mot jorda.' }
        ],
        value: 0.1, rep: 10 },
      // Romteknologi tilbake til konsernet: poeng fra oppskytinger, Mars og laben.
      tech: { per: 3, maxLevel: 4, step: 0.02,
        areas: [
          { id: 'materialer', icon: '🧱', label: 'Materialer', sectors: ['verksted', 'eiendom', 'klesmerke'] },
          { id: 'energi', icon: '⚡', label: 'Energi', sectors: ['energi', 'rederi'] },
          { id: 'medisin', icon: '💊', label: 'Medisin', sectors: [], licenseBoost: 2 }
        ],
        patentFee: 20000000, patentIncome: 1500000 }
    }
  },

  // Direktørpersonligheter. factor = hvor mye bedre selskapet går, volatility = hvor mye resultatene svinger.
  personalities: {
    forsiktig: { label: 'Forsiktig', text: 'Jevne resultater, lite risiko.', factor: -0.05, volatility: 0.5 },
    aggressiv: { label: 'Aggressiv', text: 'Presser på for vekst, men tar sjanser.', factor: 0.12, volatility: 1.6 },
    visjonaer: { label: 'Visjonær', text: 'Av og til et stort gjennombrudd.', factor: 0.03, volatility: 1.2 },
    gradig: { label: 'Grådig', text: 'Dyktig, men kan forsyne seg selv.', factor: 0.1, volatility: 1.0 },
    lojal: { label: 'Lojal', text: 'Følger dine føringer og jobber hardt.', factor: 0.04, volatility: 0.8 }
  },

  // Børsnotering
  stock: {
    minValuation: 2000000,
    minSubsidiaries: 2,
    shareOptions: [0.2, 0.3, 0.4],
    ipoDiscount: 0.95,        // du får 95 % av verdien (resten går til banker og meglere)
    startPrice: 100,
    quarterDays: 90,
    expectedGrowth: 0.05,     // aksjonærene forventer 5 % vekst per kvartal
    pressureLimit: 3,         // så mange bomskudd på rad før styret reagerer
    adminHours: 2,            // ekstra papirarbeid som børsnotert
    dailyVolatility: 0.012,
    issueShare: 0.1,          // emisjon: nye aksjer tilsvarende 10 %
    // Fase 32: tilbakekjøp av egne aksjer
    buybackShare: 0.05,       // kjøper 5 % av alle aksjene om gangen
    buybackPremium: 0.03,     // betaler 3 % over kursen
    buybackBump: 0.02,        // kursen stiger 2 % med en gang
    freeFloat: 10             // minst 10 % av aksjene må være på børsen
  },

  // ---------- Fase 5: personlig liv og arv ----------

  person: {
    startAge: 25,
    daysPerYear: 360,
    defaultName: 'Alex Berg',
    salaryStep: 10000,        // toppsjeflønn justeres i steg på 10 000 kr/mnd
    salaryMax: 1000000,
    incomeTax: 0.4,           // skatt på lønnen din
    // Stress per dag: (arbeidsmengde − stressFrom) x workStress. Fulle dager gir litt stress, fritid gir ro.
    stressFrom: 0.8,
    workStress: 2,
    crisisStress: 0.3,        // per krise (forfalt regning, aksjonærpress, rot i papirene)
    naturalRecovery: 0.2,
    burnoutDays: 14,
    vacationDays: 7,
    vacationCost: 30000,      // betales av din private formue
    vacationRelief: 3,        // mindre stress per feriedag
    retireAge: 55,            // du kan pensjonere deg fra denne alderen
    deathStartAge: 68,        // risikoen for å dø øker fra denne alderen
    adultAge: 18,
    traineeSalary: 20000,     // lønn til et barn som læres opp i bedriften (betales av selskapet)
    maxChildren: 4,
    donationShare: 0.1        // en donasjon gir bort 10 % av formuen din
  },

  // Ting du kan kjøpe for din private formue.
  // relief = mindre stress per dag, prestige = endring i omdømmet ditt, upkeep = kostnad per måned som andel av prisen.
  // Barnas personlighet: påvirker opplæring, arv og hendelser i oppveksten.
  childTraits: {
    ambisios: { label: 'Ambisiøs', text: 'Lærer fort, og vil gjerne bevise noe', trainGrowth: 0.12, successorRep: 0 },
    kreativ: { label: 'Kreativ', text: 'Full av ideer til nye produkter', trainGrowth: 0.08, successorRep: 0 },
    lat: { label: 'Avslappet', text: 'Tar det med ro og lærer saktere', trainGrowth: 0.04, successorRep: -5 },
    sosial: { label: 'Sosial', text: 'Kjenner alle, og folk liker hen', trainGrowth: 0.08, successorRep: 10 }
  },
  lifeEventChance: 0.12,   // sjanse per måned for en hendelse i privatlivet

  possessions: [
    { id: 'leilighet', icon: '🏢', label: 'Leilighet i byen', price: 2000000, upkeep: 0.002, relief: 0.1, prestige: 1 },
    { id: 'sportsbil', icon: '🏎️', label: 'Sportsbil', price: 1500000, upkeep: 0.004, relief: 0.1, prestige: -1 },
    { id: 'hytte', icon: '🏔️', label: 'Hytte på fjellet', price: 3000000, upkeep: 0.002, relief: 0.35, prestige: 1 },
    { id: 'villa', icon: '🏡', label: 'Villa med sjøutsikt', price: 12000000, upkeep: 0.002, relief: 0.2, prestige: 3 },
    // Fase 22: perk = en varig fordel. kunst: selskapets omdømme, yacht: nettverk (billigere oppkjøp), privatfly: mindre reisetid.
    { id: 'kunst', icon: '🖼️', label: 'Kunstsamling', price: 20000000, upkeep: 0.0005, relief: 0.05, prestige: 4, appreciation: 0.04,
      perk: { reputation: 5 }, effect: 'Utstillinger i ditt navn: selskapets omdømme holder seg 5 høyere' },
    { id: 'yacht', icon: '🛥️', label: 'Yacht', price: 40000000, upkeep: 0.004, relief: 0.4, prestige: -2,
      perk: { acquisitions: 0.1 }, effect: 'Forretningsmiddager om bord: oppkjøp blir 10 % billigere' },
    { id: 'privatfly', icon: '✈️', label: 'Privatfly', price: 150000000, upkeep: 0.003, relief: 0.2, prestige: -3,
      perk: { travel: 0.4 }, effect: 'Mindre reisetid: datterselskaper du leder selv tar 40 % færre timer' },
    { id: 'oy', icon: '🏝️', label: 'Privat øy', price: 500000000, upkeep: 0.001, relief: 0.6, prestige: -2 }
  ],

  demandNoise: 0.2,
  monthLength: 30,
  historyLength: 120,
  logLength: 200,   // fase 31: loggen var halve lagringen med 300 linjer

  // Millisekunder per spilldag for hver hastighet.
  // Fase 24: avisen. phase = overskrift når markedssyklusen skifter. filler = småsaker hver måned
  // ({rival}, {country}, {sector}, {product}, {business} fylles inn).
  news: {
    name: 'Kapitalposten',
    max: 80,
    // Fase 85: lokalavisens stemme. nouns = hva avisen kaller bedriften, streets = gata hovedbutikken ligger i
    // (fast per bedrift, business.street). voice = overskrifter per hendelse; samme mal brukes ikke to ganger på rad.
    // {biz} = bedriftens navn, {local} = «Kaffebaren i Storgata», {where} = «i sentrum» osv.
    nouns: { kaffebar: 'Kaffebaren', bakeri: 'Bakeriet', matbil: 'Matbilen', verksted: 'Verkstedet', klesmerke: 'Klesbutikken', app: 'Appselskapet' },
    streets: ['Storgata', 'Kirkegata', 'Torggata', 'Strandgata', 'Sjøgata', 'Jernbanegata', 'Dronningens gate', 'Prinsens gate', 'Bakkegata', 'Øvre gate'],
    creditGap: 90,   // dager mellom nyheter om kredittvurderingen (unntatt under B; AAA kommer fra tidslinjen)
    recordGap: 120,   // dager mellom nyheter om rekordmåneder
    voice: {
      outlet_first: ['{local} åpner nytt utsalg {where}', '{biz} vokser: nå også {where}', 'Fra {street} til resten av byen: {biz} åpner {where}'],
      outlet_again: ['{local} utvider – igjen', '{biz} åpner enda et sted, denne gangen {where}', 'Nummer {n} for {biz}: åpner {where}', 'Ingen stopp for {biz}: nytt utsalg {where}'],
      competitor: ['Ny konkurrent for {local}: {c} åpner i byen', 'Kamp om kundene: {c} utfordrer {biz}', '{c} vil ta kundene fra {biz}', '{c} åpner med {biz} i sikte'],
      comp_bankrupt: ['{c} er konkurs', 'Slutt for {c}: {biz} står igjen', 'Lysene er slukket hos {c}'],
      credit_up: ['Bankene har mer tro på {biz}: nå {g}', '{biz} oppgradert til {g}', 'Bedre karakter for {biz}: {g}'],
      credit_down: ['{biz} nedgradert til {g}', 'Bankene strammer inn mot {biz}: ned til {g}', 'Svakere karakter for {biz}: {g}'],
      rank_pass: ['{biz} forbi {r} på lista over de største', 'Nå er {biz} større enn {r}', 'Klatring for {biz}: passerer {r}'],
      rank_top: ['{biz} er størst av alle', 'Ingen er større enn {biz} nå', 'Fra {street} til toppen: {biz} er størst'],
      unrest: ['Politisk uro i {country}: demonstrasjoner i {city}', 'Demonstranter fyller gatene i {city}', 'Uroen i {country} skremmer investorene'],
      fx: ['Valutakrise i {country}: {cur} faller {pct} %', 'Krise i {country}: {cur} stuper {pct} %', 'Ras for {cur}: ned {pct} % på kort tid'],
      fire: ['Brann hos {biz}', 'Brannvesenet rykket ut til {local}', 'Brann i {street}: {biz} rammet'],
      first_profit: ['{biz} går med overskudd for første gang', 'Endelig pluss for {local}', 'Første overskudd i {street}'],
      best_profit: ['Rekordmåned for {biz}: {amount} i overskudd', 'Aldri før har {biz} tjent mer: {amount}', '{local} slår rekord med {amount} på en måned'],
      'tl:ach:first-hire': ['{local} ansetter', 'Ikke lenger enmannsbedrift: {biz} har fått sin første ansatte'],
      'tl:ach:millionaire': ['Første million i kassa for {biz}', '{local} har tjent sin første million'],
      'tl:ach:first-product': ['Nytt hos {biz}', '{local} lanserer noe nytt'],
      'tl:ach:own-chain': ['{biz} er blitt en kjede', 'Fem utsalg: {local} har blitt en kjede'],
      'tl:ach:market-leader': ['{biz} er størst i byen', 'Over halvparten av kundene går til {biz}'],
      'tl:ach:first-subsidiary': ['{biz} blir konsern', 'Fra {street} til konsern: {biz} kjøper og bygger'],
      'tl:ach:first-abroad': ['{biz} går utenlands', 'Fra {street} til utlandet'],
      'tl:ach:first-acquisition': ['{biz} kjøper sitt første selskap', 'Oppkjøp: {biz} handler'],
      'tl:ach:ipo': ['{biz} på børs', 'Ringte i bjella: {biz} er børsnotert'],
      'tl:ach:employees-1000': ['Tusen ansatte i {biz}', '{biz} har nå tusen på lønningslista'],
      'tl:first-profit': ['{biz} går med overskudd for første gang', 'Endelig pluss for {local}', 'Første overskudd i {street}'],
      'tl:credit-aaa': ['Toppkarakter til {biz}: AAA', 'Bankene gir {biz} AAA, den beste karakteren'],
      'tl:rank-10': ['{biz} blant de ti største', 'Topp ti: {biz} er der nå'],
      'tl:club-1000': ['Tusen i kundeklubben til {biz}', 'Kundeklubben til {local} passerer tusen'],
      'tl:franchise-1': ['{biz} selger sin første franchise', 'Snart nær deg? {biz} selger franchise']
    },
    phase: {
      opp: 'Optimismen er tilbake: børsene stiger over hele verden',
      topp: 'Ekspertene advarer: «Prisene er for høye, renta må opp»',
      ned: 'Nedgangstider: bedriftene holder igjen og børsene faller',
      bunn: 'Bunnen kan være nådd, og investorene leter etter kupp'
    },
    filler: [
      { icon: '☕', tag: 'Forbruker', text: 'Undersøkelse: nordmenn bruker mer penger på {product} enn noen gang' },
      { icon: '📉', tag: 'Forbruker', text: 'Folk i {country} sparer mer, og butikkene merker det' },
      { icon: '🏢', tag: 'Rivaler', text: '{rival} kjøper opp et mindre selskap innen {sector}' },
      { icon: '🏢', tag: 'Rivaler', text: '{rival} henter ny toppsjef fra utlandet' },
      { icon: '🗳️', tag: 'Politikk', text: 'Valg i {country}: næringslivet venter på nye skatteregler' },
      { icon: '🌍', tag: 'Verden', text: 'Rekordmange turister i {country} i år' },
      { icon: '🚢', tag: 'Verden', text: 'Fraktprisene stiger etter trengsel i havnene' },
      { icon: '⚡', tag: 'Økonomi', text: 'Strømprisen faller: gode tider for bedrifter med store bygg' },
      { icon: '💻', tag: 'Teknologi', text: 'Ny teknologi gjør {sector} billigere å drive' },
      { icon: '🧑‍🎓', tag: 'Arbeidsliv', text: 'Mangel på folk innen {sector}: lønningene stiger' },
      { icon: '🏦', tag: 'Økonomi', text: 'Sentralbanken holder renta uendret' },
      { icon: '📊', tag: 'Børs', text: 'Analytikere: «{sector} er neste års vinner»' },
      { icon: '🌧️', tag: 'Vær', text: 'Uvær i {country} stenger veier og butikker i flere dager' },
      { icon: '🎓', tag: 'Gründer', text: 'Rekordmange unge vil starte egen bedrift, og mange nevner {business} som forbilde' },
      { icon: '🔎', tag: 'Granskning', text: 'Konkurransetilsynet ser nærmere på store konsern innen {sector}' },
      { icon: '🤝', tag: 'Rivaler', text: '{rival} og en utenlandsk partner bygger ny fabrikk i {country}' }
    ]
  },

  speeds: { 1: 2500, 2: 1250, 5: 500, 10: 250, 20: 125 },

  // Kalender: et spillår har 12 måneder à 30 dager (samme som monthLength og person.daysPerYear).
  // Fase 19: kostnadene i månedsrapporten (Engine.addCost). Rekkefølgen er rekkefølgen i stolpen.
  // Fase 36: patenter. Gebyr og lisens per måned som andel av produktets kostnad (eller bransjens oppstartskostnad × nivå).
  patents: { years: 10, minFee: 50000, productFee: 0.5, productIncome: 0.04, rdFee: 0.3, rdIncome: 0.015, exclusive: 0.03 },
  // Fase 36: kundetilfredshet. start = nøytralt nivå (ingen effekt). Delene i poeng; speed = hvor fort tallet følger målet.
  // Prisen måles mot en rimelig pris (referansepris × produkter × omdømme); opptil priceFree over den er greit.
  // Etterspørselen straffer allerede høye priser, så tilfredsheten tar bare toppen.
  satisfaction: { start: 70, speed: 0.03, priceFree: 0.5, priceHigh: 30, priceMax: 25, priceLow: 30, priceBonus: 8, shelves: 60, shelvesMax: 40,
    qualityLevel: 3, product: 2, productsMax: 10, admin: 10, reputation: 0.0015, demand: 0.001, keep: 8, starRep: 0.3,
    reviewMemory: 8,   // fase 84: så mange av de siste malene brukes ikke igjen
    // Fase 68: svar på dårlige anmeldelser (høyst 3 stjerner, innen replyDays dager). sat = tilfredshet nå, rep = omdømme,
    // cost = ganger referanseprisen (kompensasjonen).
    replyDays: 14,
    replies: {
      sorry: { label: 'Be om unnskyldning', sat: 1.5, rep: 0.3, cost: 0 },
      compensate: { label: 'Gi kompensasjon', sat: 4, rep: 1, cost: 40 },
      ignore: { label: 'Ignorer', sat: 0, rep: -0.3, cost: 0 }
    } },
  // Fase 36: samfunnsrolle. hours = timer per dag, influence = innflytelse som kreves, influence_gain per måned, fee = honorar per måned (privat).
  society: {
    roles: [
      { id: 'naering', icon: '🤝', label: 'Leder i næringsforeningen', short: 'leder i næringsforeningen', hours: 0.5, stress: 0.03, influence: 0, influence_gain: 1,
        prestige: 0.3, perk: { reputation: 2 }, text: 'Møter og middager med næringslivet i byen. Gir selskapet bedre omdømme.' },
      { id: 'styreverv', icon: '💼', label: 'Styreverv i et børsselskap', short: 'styremedlem i et børsselskap', hours: 0.5, stress: 0.04, rep: 55, influence: 3,
        influence_gain: 1, fee: 25000, prestige: 0.5, perk: { acquisitions: 0.05 }, text: 'Styrehonorar og et nettverk som gir 5 % billigere oppkjøp.' },
      { id: 'bystyre', icon: '🏛️', label: 'Bystyret', short: 'medlem av bystyret', hours: 1, stress: 0.06, rep: 50, influence: 6, influence_gain: 2,
        prestige: 1, repGain: 0.3, perk: { reputation: 2 }, campaign: { cost: 200000, days: 60, base: 0.55 },
        text: 'Lokalpolitikk. Gir innflytelse og omdømme, men tar tid. Krever valgkamp.' },
      { id: 'storting', icon: '🗳️', label: 'Stortinget', short: 'stortingsrepresentant', hours: 3, stress: 0.12, rep: 60, needs: 'bystyre', influence: 24,
        influence_gain: 3, fee: 80000, prestige: 2.5, repGain: 0.5, perk: { reputation: 3 }, campaign: { cost: 2000000, days: 90, base: 0.4 },
        text: 'Nasjonal politikk. Stor prestisje, men mange timer borte fra bedriften.' }
    ],
    scandal: 0.008, scandalRep: 5, scandalInfluence: 2
  },
  // Fase 36: valutasikring – låser kursen i ett år mot en premie av forventet omsetning i landet.
  hedge: { premium: 0.012, days: 360 },
  // Fase 74: flyselskapet (js/airline.js). Startes med penger fra kassa når konsernet er i minst minCountries land (hjemlandet medregnet).
  // Knutepunktet er hjemlandet (hub). Kostnad per flyging (én vei): drivstoff fuelPerKm × km × drivstoffpris, mannskap crewPerHour × timer,
  // landingsavgift landing × seter × costLevel i landet. Belegg = passasjerer / seter. Tynne marginer: ca. 70–80 % belegg trengs for å gå i pluss.
  airline: {
    minCountries: 3, hub: 'norge', startCost: 50000000, overhead: 1000000, valueShare: 0.7, tax: 0.22,
    weekHours: 90, turnaround: 1, minWeekly: 1, maxWeekly: 28, weeklyStep: 1,
    types: [
      { id: 'regional', label: 'Regionalfly', icon: '🛩️', seats: 80, range: 2500, speed: 650, price: 40000000, fuelPerKm: 35, crewPerHour: 16250, landing: 450, maintenance: 400000 },
      { id: 'medium', label: 'Mellomdistansefly', icon: '✈️', seats: 180, range: 6000, speed: 820, price: 120000000, fuelPerKm: 80, crewPerHour: 34000, landing: 450, maintenance: 900000 },
      { id: 'long', label: 'Langdistansefly', icon: '🛫', seats: 300, range: 14000, speed: 900, price: 300000000, fuelPerKm: 120, crewPerHour: 59400, landing: 450, maintenance: 2000000 }
    ],
    // Billettpris som folk regner som vanlig (fare.base + fare.perKm × km). Høyere pris gir færre passasjerer (elasticity).
    fare: { base: 600, perKm: 0.9, elasticity: 3, min: 0.5, max: 2 },
    // Passasjerer per uke (begge veier) = base × √(størrelse hjemme × størrelse der) × turisme × forretningsreiser / (1 + km / decayKm).
    demand: { base: 640, decayKm: 8000, perSub: 0.15, maxBusiness: 2 },   // fase 75: høyere, lokale flyselskap tar en del
    tourism: { brasil: 1.3, australia: 1.2, emiratene: 1.4, sorafrika: 1.2, japan: 1.1, usa: 1.2, uk: 1.1, argentina: 1.1 },
    fuel: { start: 1, min: 0.6, max: 1.6, pull: 0.01, swing: 0.03 },
    prestige: { perRoute: 0.15, max: 1.5 },
    history: 24,
    // Fase 75: leie (månedsleie = pris × rate × (1 + growth × måneder leid)), oppsigelse koster returnMonths måneders leie.
    lease: { rate: 0.008, growth: 0.02, returnMonths: 2 },
    // Fase 75: alder. Vedlikehold +maintPerYear per år, og sjansen per dag for å stå på bakken (down × (1 + perYear × år)) i days dager.
    // Verdien faller depreciation per år, men aldri under minValue av prisen.
    age: { maintPerYear: 0.06, down: 0.002, perYear: 0.25, days: [3, 10], depreciation: 0.04, minValue: 0.3 },
    // Fase 75: sesong (januar–desember): sommer og jul er topper, vinteren er lav.
    season: [0.75, 0.75, 0.9, 1, 1.05, 1.25, 1.4, 1.3, 1.05, 0.95, 0.85, 1.2],
    // Fase 75: lokale flyselskap tar m.competition av passasjerene. Lavprisselskapet dukker opp på den mest lønnsomme ruten
    // (chance per måned når marginen er over minMargin og belegget over minLoad), priser seg til price × vanlig pris og tar
    // share (0.15 + slope × (din pris / deres pris − 1), mellom min og max). Det kan trekke seg ut (leave) når du matcher prisen (match).
    lcc: { name: 'SkyBudget', chance: 0.25, minMargin: 0.12, minLoad: 0.85, maxRoutes: 3, price: 0.7, base: 0.15, slope: 0.35, min: 0.1, max: 0.6,
      leave: 0.08, match: 1.1, minMonths: 6 },
    // Fase 75: sikring av drivstoffprisen (som valutasikringen): låst pris i days dager mot premium av ventet drivstoffkostnad i perioden.
    fuelHedge: { days: 360, premium: 0.03 },
    // Fase 75: koblinger i konsernet. Styrken følger verdikjeden (Group.chainStrength, nivåer i bransjen).
    links: { routeRevenue: 0.03, routeCost: 0.02, hotel: 0.1, workshop: 0.2, bank: 0.2, media: 0.06 },
    // Fase 76: navn på flyene (forslag når familien ikke strekker til) og kontinentene til milepælen «ruter til alle kontinenter».
    // Bare kontinenter med et land innen rekkevidde for det største flyet teller.
    planeNames: ['Nordkapp', 'Lofoten', 'Hardanger', 'Jotunheimen', 'Geiranger', 'Senja', 'Røros', 'Trollheimen', 'Rondane', 'Helgeland', 'Varanger', 'Dovre'],
    nameMax: 24,
    priceAdviceMin: 10000,   // fase 118: rådet om «Juster alle priser» kommer når det gir minst så mye i måneden
    paxMilestone: 1e6,
    continents: [
      { id: 'europa', label: 'Europa', markets: ['sverige', 'danmark', 'tyskland', 'uk'] },
      { id: 'nordamerika', label: 'Nord-Amerika', markets: ['usa'] },
      { id: 'soramerika', label: 'Sør-Amerika', markets: ['brasil', 'argentina'] },
      { id: 'asia', label: 'Asia', markets: ['japan', 'emiratene'] },
      { id: 'afrika', label: 'Afrika', markets: ['nigeria', 'sorafrika'] },
      { id: 'oseania', label: 'Oseania', markets: ['australia'] }
    ]
  },

  costCategories: [
    { id: 'lonn', label: 'Lønn', color: 'accent' },
    { id: 'varer', label: 'Varer', color: 'good' },
    { id: 'husleie', label: 'Husleie', color: 'demand' },
    { id: 'markedsforing', label: 'Markedsføring', color: 'warn' },
    { id: 'utvikling', label: 'Utvikling', color: 'mix' },
    { id: 'investering', label: 'Investeringer', color: 'invest' },   // fase 70: ikke med i driftsresultatet
    { id: 'renter', label: 'Renter og gebyr', color: 'bad' },
    { id: 'skatt', label: 'Skatt', color: 'muted' },
    { id: 'forsikring', label: 'Forsikring', color: 'insure' },
    { id: 'konsern', label: 'Konsern', color: 'sub' },
    { id: 'annet', label: 'Annet', color: 'other' }
  ],
  // Fase 111: inntektene per kategori (Engine.addIncome), vist i månedsrapporten. Fargene er de samme klassene som kostnadene.
  incomeCategories: [
    { id: 'salg', label: 'Salg', color: 'good' },
    { id: 'datterselskaper', label: 'Datterselskaper', color: 'sub' },
    { id: 'leie', label: 'Leie', color: 'demand' },
    { id: 'leverandorer', label: 'Leverandører', color: 'mix' },
    { id: 'royalty', label: 'Royalty', color: 'warn' },
    { id: 'franchise', label: 'Franchise', color: 'accent' },
    { id: 'patenter', label: 'Patenter', color: 'insure' },
    { id: 'romfart', label: 'Romfart', color: 'invest' },
    { id: 'renter', label: 'Renter', color: 'muted' },
    { id: 'annet', label: 'Annet', color: 'other' }
  ],
  // Logg-områdene i månedsrapporten
  logAreas: [
    { id: 'drift', label: 'Drift', icon: '🏪' },
    { id: 'ansatte', label: 'Ansatte', icon: '👥' },
    { id: 'konsern', label: 'Konsern', icon: '🌍' },
    { id: 'privat', label: 'Privat', icon: '🏠' }
  ],
  monthNames: ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember']
};
