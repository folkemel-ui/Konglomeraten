// Fase 36: kundetilfredshet for hjemmebedriften (state.satisfaction). Et tall fra 0 til 100 som går mot et mål
// regnet ut fra pris, tomme hyller, kvalitet, produkter og papirarbeid. Påvirker omdømmet, kundene og ukentlige anmeldelser.
// Tilfeldigheten (anmeldelsene) bruker Investments.dayNoise, så hovedstrømmen rand() endres ikke.
var Satisfaction = (function () {
  function cfg() { return Config.satisfaction; }
  function ensure(state) {
    if (!state.satisfaction) state.satisfaction = { value: cfg().start, reviews: [], parts: null };
    return state.satisfaction;
  }

  // Hva kundene synes om hver del (positive tall trekker opp).
  function parts(state, t) {
    var k = cfg(), b = Config.industries[state.industry];
    // Rimelig pris: et godt omdømme gjør at kundene godtar mer.
    var ref = b.referencePrice * Products.priceFactor(state) * (1 + Math.max(0, state.reputation - 50) / 100);
    var ratio = state.business.price / Math.max(1, ref);
    var price = ratio > 1 + k.priceFree ? -Math.min(k.priceMax, (ratio - 1 - k.priceFree) * k.priceHigh) :
      ratio < 1 ? Math.min(k.priceBonus, (1 - ratio) * k.priceLow) : 0;
    var lost = t && t.demand ? t.lostCustomers / t.demand : 0;
    var shelves = -Math.min(k.shelvesMax, lost * k.shelves);
    var quality = (Supply.quality(state) - 1) * 100 + state.research.qualityLevel * k.qualityLevel;
    var products = Math.min(k.productsMax, Object.keys(state.research.done).length * k.product);
    var admin = Engine.adminOk(state) ? 0 : -k.admin;
    return { price: price, shelves: shelves, quality: quality, products: products, admin: admin };
  }
  function target(p) {
    var v = cfg().start + p.price + p.shelves + p.quality + p.products + p.admin;
    return Math.max(0, Math.min(100, v));
  }

  function tick(state, t) {
    var s = ensure(state), k = cfg();
    var p = parts(state, t);
    // Tomme hyller måles over flere dager (glattes), så én dårlig dag ikke slår ut alt.
    s.shelves = s.parts ? s.parts.shelves + (p.shelves - s.parts.shelves) * 0.2 : p.shelves;
    p.shelves = s.shelves;
    s.parts = p;
    s.target = target(p);
    s.value += (s.target - s.value) * k.speed;
    Marketing.changeReputation(state, (s.value - k.start) * k.reputation);
    if (state.day % 7 === 3) review(state, s, p);
  }

  // Én anmeldelse i uka. Stjernene følger tilfredsheten, teksten den viktigste grunnen.
  var TEXTS = {
    price: { bad: 'Altfor dyrt for det du får.', good: 'Gode priser – jeg kommer igjen!' },
    shelves: { bad: 'Tomt i hyllene da jeg kom. Igjen.' },
    quality: { bad: 'Kvaliteten har blitt dårligere.', good: 'Kjempegod kvalitet hver gang.' },
    products: { good: 'Liker at de stadig har noe nytt.' },
    admin: { bad: 'Fikk aldri fakturaen, og ingen svarer på e-post.' }
  };
  function review(state, s, p) {
    var k = cfg(), r = Investments.dayNoise(state.day, 7000);
    var stars = Math.max(1, Math.min(5, Math.round(s.value / 20 + (r() - 0.5) * 1.6)));
    var keys = Object.keys(p).filter(function (x) { return TEXTS[x]; });
    var worst = keys.reduce(function (a, x) { return p[x] < p[a] ? x : a; }, keys[0]);
    var best = keys.reduce(function (a, x) { return p[x] > p[a] ? x : a; }, keys[0]);
    var text = stars <= 2 && p[worst] < 0 ? TEXTS[worst].bad : stars >= 4 && p[best] > 0 && TEXTS[best].good ? TEXTS[best].good :
      stars >= 4 ? 'Hyggelig sted, anbefales.' : stars <= 2 ? 'Ikke noe særlig.' : 'Helt greit.';
    var names = Config.football.firstNames;
    var who = names[Math.floor(r() * names.length)] + ' ' + String.fromCharCode(65 + Math.floor(r() * 26)) + '.';
    s.reviews.unshift({ day: state.day, stars: stars, text: text, who: who });
    if (s.reviews.length > k.keep) s.reviews.length = k.keep;
    if (stars === 5) Marketing.changeReputation(state, k.starRep);
    if (stars === 1) Marketing.changeReputation(state, -k.starRep);
  }

  // Flere eller færre kunder: 1 ved starttallet.
  function demandFactor(state) {
    var s = state.satisfaction;
    return s ? 1 + (s.value - cfg().start) * cfg().demand : 1;
  }
  function average(state) {
    var s = state.satisfaction;
    if (!s || !s.reviews.length) return null;
    return s.reviews.reduce(function (a, x) { return a + x.stars; }, 0) / s.reviews.length;
  }

  return { ensure: ensure, parts: parts, target: target, tick: tick, demandFactor: demandFactor, average: average };
})();
