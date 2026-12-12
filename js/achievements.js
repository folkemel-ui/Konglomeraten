// Prestasjoner og milepæler.
var Achievements = (function () {
  var LIST = [
    { id: 'first-sale', title: 'Første salg', text: 'Selg din første vare.', check: function (s) { return s.totals.sold >= 1; } },
    { id: 'first-month', title: 'Overlevde første måned', text: 'Kom gjennom de første 30 dagene.', check: function (s) { return s.day > 30; } },
    { id: 'profit-10k', title: 'Det lønner seg', text: 'Få 10 000 kr i overskudd på en måned.', check: function (s) { return s.lastMonthProfit >= 10000; } },
    { id: 'cash-100k', title: 'Sekssifret', text: 'Ha 100 000 kr i kassa.', check: function (s) { return s.money >= 100000; } },
    { id: 'first-hire', title: 'Ut av garasjen', text: 'Ansett din første medarbeider.', check: function (s) { return s.employees.length >= 1; } },
    { id: 'team-5', title: 'Et ekte team', text: 'Ha 5 ansatte samtidig.', check: function (s) { return s.employees.length >= 5; } },
    { id: 'first-campaign', title: 'Synlig', text: 'Kjør din første markedsføringskampanje.', check: function (s) { return s.stats.campaigns >= 1; } },
    { id: 'reputation-80', title: 'Byens favoritt', text: 'Nå et omdømme på 80.', check: function (s) { return s.reputation >= 80; } },
    { id: 'sold-1000', title: 'Tusen solgt', text: 'Selg 1 000 enheter totalt.', check: function (s) { return s.totals.sold >= 1000; } },
    { id: 'sold-10000', title: 'Ti tusen solgt', text: 'Selg 10 000 enheter totalt.', check: function (s) { return s.totals.sold >= 10000; } },
    { id: 'debt-free', title: 'Gjeldfri', text: 'Betal ned et banklån helt.', check: function (s) { return s.stats.loansTaken > 0 && s.loans.length === 0; } },
    { id: 'investor', title: 'Investert i', text: 'Få en investor med på laget.', check: function (s) { return s.ownership < 100; } },
    { id: 'own-supplier', title: 'Hele kjeden', text: 'Kjøp en av leverandørene dine.', check: function (s) { return Object.keys(s.supply.owned || {}).length >= 1; } },
    { id: 'own-warehouse', title: 'Lagersjef', text: 'Flytt inn i eget lager.', check: function (s) { return s.supply.storageLevel >= 2; } },
    { id: 'competitor-beaten', title: 'Siste mann på banen', text: 'Se en konkurrent gå konkurs.', check: function (s) { return s.stats.competitorsBeaten >= 1; } },
    { id: 'market-leader', title: 'Markedsleder', text: 'Ha over halvparten av markedet.', check: function (s) { return s.competitors.length >= 2 && Competitors.marketShare(s) > 0.5; } },
    { id: 'first-subsidiary', title: 'Konsern', text: 'Start eller kjøp ditt første datterselskap.', check: function (s) { return s.subsidiaries.length >= 1; } },
    { id: 'first-abroad', title: 'Første utenlandskontor', text: 'Etabler deg i et annet land.', check: function (s) { return s.subsidiaries.some(function (x) { return x.market !== 'norge'; }); } },
    { id: 'first-acquisition', title: 'Oppkjøper', text: 'Kjøp opp et annet selskap.', check: function (s) { return s.stats.acquisitions >= 1; } },
    { id: 'conglomerate', title: 'Ekte konglomerat', text: 'Ha selskaper i 3 ulike bransjer.', check: function (s) {
      var set = {}; set[s.industry] = 1; s.subsidiaries.forEach(function (x) { set[x.sector] = 1; }); return Object.keys(set).length >= 3; } },
    { id: 'five-markets', title: 'Verdensomspennende', text: 'Vær til stede i 5 land.', check: function (s) {
      var set = { norge: 1 }; s.subsidiaries.forEach(function (x) { set[x.market] = 1; }); return Object.keys(set).length >= 5; } },
    { id: 'ipo', title: 'Ringte i bjella', text: 'Børsnoter selskapet.', check: function (s) { return s.stock.listed; } },
    { id: 'employees-1000', title: 'Tusen ansatte', text: 'Ha 1 000 ansatte i konsernet.', check: function (s) { return Group.employeeCount(s) >= 1000; } },
    { id: 'employees-100000', title: '100 000 ansatte', text: 'Ha 100 000 ansatte i konsernet.', check: function (s) { return Group.employeeCount(s) >= 100000; } },
    { id: 'villa', title: 'Drømmehuset', text: 'Kjøp en villa.', check: function (s) { return !!s.person.possessions.villa; } },
    { id: 'yacht', title: 'Kaptein', text: 'Kjøp en yacht.', check: function (s) { return !!s.person.possessions.yacht; } },
    { id: 'own-chain', title: 'Egen kjede', text: 'Ha 5 utsalgssteder hjemme.', check: function (s) { return s.business.outlets >= 5; } },
    { id: 'first-product', title: 'Lansering', text: 'Lanser ditt første nye produkt.', check: function (s) { return Object.keys(s.research.done).length >= 1; } },
    { id: 'all-products', title: 'Innovatør', text: 'Lanser alle produktene i bransjen din.', check: function (s) { return Products.list(s).every(function (p) { return Products.has(s, p.id); }); } },
    { id: 'megaproject', title: 'Byggherre', text: 'Fullfør et megaprosjekt.', check: function (s) { return Object.keys(s.megaprojects || {}).length >= 1; } },
    { id: 'space-founded', system: 'space', title: 'Romalderen', text: 'Grunnlegg et romselskap.', check: function (s) { return Space.founded(s); } },
    { id: 'space-launch', system: 'space', title: 'Løftet av', text: 'Skyt opp din første rakett med hell.', check: function (s) { return Space.founded(s) && s.space.version >= 1; } },
    { id: 'space-moon', system: 'space', title: 'Ett lite steg', text: 'Fullfør måneferden.', check: function (s) { return Space.founded(s) && Space.reached(s, 'v5'); } },
    { id: 'space-sats', system: 'space', title: 'Eget nettverk', text: 'Ha 10 satellitter i bane.', check: function (s) { return Space.founded(s) && SpaceBiz.state(s).sats >= 10; } },
    { id: 'space-base', system: 'space', title: 'Månebyen', text: 'Bygg ferdig månebasen.', check: function (s) { return Space.founded(s) && SpaceBiz.baseDone(s); } },
    // Fase 33: fotballklubben
    { id: 'football-owner', system: 'football', title: 'Eier', text: 'Kjøp en fotballklubb.', check: function (s) { return !!(s.footballStats && s.footballStats.bought); } },
    { id: 'football-promoted', system: 'football', title: 'Opprykk', text: 'Rykk opp en divisjon med klubben.', check: function (s) { return !!(s.footballStats && s.footballStats.promotions); } },
    { id: 'football-cup', system: 'football', title: 'Cupmester', text: 'Vinn cupen.', check: function (s) { return !!(s.footballStats && s.footballStats.cups); } },
    { id: 'football-champion', system: 'football', title: 'Seriemester', text: 'Vinn Eliteserien.', check: function (s) { return !!(s.footballStats && s.footballStats.titles); } },
    { id: 'football-europe', system: 'football', title: 'Europa', text: 'Spill i Europa med klubben.', check: function (s) { return !!(s.footballStats && s.footballStats.europe); } },
    { id: 'family', title: 'Familiebedrift', text: 'Få ditt første barn.', check: function (s) { return s.person.children.length > 0 || s.person.generation > 1; } },
    { id: 'generation-2', title: 'Neste generasjon', text: 'Overlat selskapet til et av barna dine.', check: function (s) { return s.person.generation >= 2; } },
    { id: 'generation-3', title: 'Dynasti', text: 'Nå tredje generasjon.', check: function (s) { return s.person.generation >= 3; } },
    { id: 'philanthropist', title: 'Filantrop', text: 'Gi bort 1 000 000 kr til veldedighet.', check: function (s) { return (s.stats.donated || 0) >= 1000000; } },
    { id: 'foundation', title: 'Stifter', text: 'Opprett en stiftelse som deler ut penger hvert år.', check: function (s) { return !!(s.charity && s.charity.foundation); } },
    { id: 'giver-50m', title: 'Mesén', text: 'Gi bort 50 000 000 kr til veldedighet.', check: function (s) { return (s.stats.donated || 0) >= 50000000; } },
    { id: 'credit-aaa', title: 'Toppkarakter', text: 'Få kredittvurderingen AAA.', check: function (s) { return !!(s.credit && s.credit.grade === 'AAA'); } },
    { id: 'insured', title: 'Føre var', text: 'Ha alle forsikringene samtidig.', check: function (s) { return typeof Insurance !== 'undefined' && Insurance.activeCount(s) === Config.insurance.types.length; } },
    { id: 'rich-100m', title: 'Privat formue', text: 'Ha 100 millioner kr i privat formue.', check: function (s) { return s.personalWealth >= 100000000; } },
    { id: 'year-1', title: 'Ett år i drift', text: 'Hold bedriften i live i 360 dager.', check: function (s) { return s.day > 360; } },
    { id: 'millionaire', title: 'Første million', text: 'Ha 1 000 000 kr i kassa.', check: function (s) { return s.money >= 1000000; } }
  ];

  function check(state) {
    LIST.forEach(function (a) {
      if (!state.achievements[a.id] && a.check(state)) {
        state.achievements[a.id] = state.day;
        Engine.log(state, 'good', '🏆 Prestasjon låst opp: ' + a.title + '!', 'achievement');
      }
    });
    Timeline.check(state);   // fase 23: milepælene havner også på dynastiets tidslinje
  }

  return { LIST: LIST, check: check };
})();
