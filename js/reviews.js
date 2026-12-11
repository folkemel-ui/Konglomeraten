// Fase 84: anmeldelser med stemme. Teksten bygges av det som faktisk skjer i bedriften – bransjen, produktene
// (særlig nye), prisen (og om den nettopp er satt opp), tomme hyller, kvaliteten, papirarbeidet, sesongen og
// kundeklubben – i stedet for tre faste setninger. Malene som er brukt nylig (state.satisfaction.recent) velges ikke
// igjen, så samme tekst sjelden kommer to ganger på rad. Ren logikk; tilfeldigheten kommer fra Satisfaction (dayNoise).
var Reviews = (function () {
  // Ord per bransje: ting kundene snakker om, ting som kan være utsolgt, og hvordan en enhet heter.
  var WORDS = {
    kaffebar: { things: ['kaffen', 'cappuccinoen', 'latten', 'filterkaffen', 'cortadoen'], bare: 'kaffe', place: 'kaffebaren', unit: 'en kopp',
      out: 'Tomt for kaffebønner', outLate: 'Ingen kaffe igjen klokka to', worse: 'Kaffen var lunken og bitter.', food: true,
      winter: 'Perfekt sted en kald vinterdag.', summer: 'Iskaffen reddet dagen. Fint uteområde også.' },
    bakeri: { things: ['kanelbollene', 'brødet', 'skolebollene', 'croissantene', 'grovbrødet'], bare: 'bakst', place: 'bakeriet', unit: 'et brød',
      out: 'Utsolgt for boller', outLate: 'Hyllene var tomme før lunsj', worse: 'Brødet var tørt allerede på ettermiddagen.', food: true,
      winter: 'Ingenting slår ferske boller når det snør ute.', summer: 'Kjøpte med brød til hytta. Folk der var misunnelige.' },
    matbil: { things: ['tacoen', 'burgeren', 'fiskesuppa', 'wrapen'], bare: 'mat', place: 'matbilen', unit: 'en porsjon',
      out: 'Tomt for mat', outLate: 'De stengte luka før klokka var sju', worse: 'Maten var lunken og pappaktig.', food: true,
      winter: 'Stod i kulda og ventet, men det var verdt det.', summer: 'Beste lunsj i parken denne sommeren.' },
    verksted: { things: ['reparasjonen', 'servicen', 'dekkskiftet', 'jobben'], bare: 'service', place: 'verkstedet', unit: 'en reparasjon',
      out: 'Ingen ledige timer på to uker', outLate: 'Ble sendt hjem uten time', worse: 'Måtte tilbake to ganger for samme feil.',
      winter: 'Fikk vinterdekkene på samme dag. Gull verdt.', summer: 'Bilen gikk som en klokke hele ferien etterpå.' },
    klesmerke: { things: ['genseren', 'jakka', 'buksa', 'skjorta'], bare: 'klær', place: 'butikken', unit: 'et plagg',
      out: 'Utsolgt i min størrelse', outLate: 'Halve kolleksjonen var utsolgt', worse: 'Sømmen gikk opp etter første vask.',
      winter: 'Jakka holder varmen. Endelig noe som tåler norsk vinter.', summer: 'Lett og luftig. Perfekt til sommeren.' },
    app: { things: ['appen', 'oppdateringen', 'kundestøtten', 'den nye versjonen'], bare: 'programvare', place: 'appen', unit: 'en lisens',
      out: 'Venteliste på lisenser. Seriøst?', outLate: 'Fikk «prøv igjen senere» i tre dager', worse: 'Krasjer hver gang jeg lagrer.',
      winter: 'Brukte den hele juleferien. Ingen krasj.', summer: 'Funker like bra på hytta som på kontoret.' }
  };
  function words(state) { return WORDS[state.industry] || WORDS.kaffebar; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function lower(s) { return s.charAt(0).toLowerCase() + s.slice(1); }

  // Malene: id, tekst med {felt}, og eventuelt når den passer (f = fakta).
  var T = {
    price_bad: [
      { id: 'pb1', t: 'Liker {thing}, men {price}? Det får være grenser.' },
      { id: 'pb2', t: '{price} for {unit}. Jeg tok bilde av kvitteringen.' },
      { id: 'pb3', t: 'Har de satt opp prisen igjen? {price} nå. Jeg går et annet sted.', when: function (f) { return f.raised; } },
      { id: 'pb4', t: 'Var {prev} sist. Nå {price}. Hmm.', when: function (f) { return f.raised; } },
      { id: 'pb5', t: 'Jeg har ikke råd til å være stamkunde til {price}.' },
      { id: 'pb6', t: 'Prisen har løpt fra kvaliteten.' },
      { id: 'pb7', t: 'Hyggelige folk. Men {price} for {unit} er drøyt, uansett hvor hyggelige de er.' }
    ],
    price_ok: [   // fornøyd, men merker prisen
      { id: 'po1', t: 'Dyrt, men verdt det.' },
      { id: 'po2', t: '{price} svir litt, men jeg kommer igjen.' },
      { id: 'po3', t: 'Prisen har gått opp til {price}. Fortsatt bra, men nå forventer jeg mer.', when: function (f) { return f.raised; } }
    ],
    price_good: [
      { id: 'pg1', t: '{price} for {unit}! Hvordan går det rundt?' },
      { id: 'pg2', t: 'Billigst i byen, og langt fra dårligst.' },
      { id: 'pg3', t: 'Studentbudsjett-godkjent. {price} er mer enn rimelig.' },
      { id: 'pg4', t: 'Mye for pengene. {Thing} til {price}, så jeg kommer tilbake.' }
    ],
    new_price: [   // nytt produkt, men for dyrt
      { id: 'np1', t: '{New} er nytt! Men {price}?' },
      { id: 'np2', t: 'Gledet meg til {new}. Så jeg prisen. {price}.' },
      { id: 'np3', t: 'Fint med {new}, men det forklarer ikke {price}.' }
    ],
    shelves: [
      { id: 'sh1', t: '{Out}. Igjen.' },
      { id: 'sh2', t: '{OutLate}. Tredje gang denne måneden.' },
      { id: 'sh3', t: 'Liker {place}, men de må lære seg å telle. {Out}.' },
      { id: 'sh4', t: 'Køen var lang, og da det var min tur var det ingenting igjen.' },
      { id: 'sh5', t: 'Hva hjelper god {thingBare} når det aldri er noe igjen?', when: function (f) { return f.food; } }
    ],
    quality_bad: [
      { id: 'qb1', t: '{Worse}' },
      { id: 'qb2', t: '{Worse} Har de byttet leverandør?' },
      { id: 'qb3', t: 'Merker at de sparer på noe. Ikke som i fjor.' },
      { id: 'qb4', t: 'Litt slurvete denne gangen. {Thing} var ikke som før.' }
    ],
    quality_good: [
      { id: 'qg1', t: '{Thing} var rett og slett perfekt.' },
      { id: 'qg5', t: 'Har ikke fått noe dårlig her ennå. Og jeg har prøvd mye.', when: function (f) { return f.food; } },
      { id: 'qg2', t: 'Samme høye nivå hver gang. Det er sjeldent.' },
      { id: 'qg3', t: 'Man merker at de bryr seg om råvarene.', when: function (f) { return f.food; } },
      { id: 'qg4', t: 'Gjort skikkelig, ikke bare raskt.', when: function (f) { return !f.food; } }
    ],
    new: [
      { id: 'nw1', t: '{New} er nytt her, og det var verdt turen.' },
      { id: 'nw2', t: 'Prøvde {new}. Positivt overrasket!' },
      { id: 'nw3', t: 'Endelig {new}! Har ventet på dette.' }
    ],
    products: [
      { id: 'pr1', t: 'Alltid noe nytt å prøve. Sist: {product}.' },
      { id: 'pr2', t: 'Kom for {thingBare}, ble for {product}.' }
    ],
    admin: [
      { id: 'ad1', t: 'Fikk aldri fakturaen, og ingen svarer på e-post.' },
      { id: 'ad2', t: 'Bestilte på nett og hørte ingenting på en uke.' },
      { id: 'ad3', t: 'Hyggelige folk, men papirarbeidet er et kaos.' }
    ],
    good: [
      { id: 'go1', t: 'Hyggelig betjening, anbefales.', when: function (f) { return !f.digital; } },
      { id: 'go2', t: 'Har blitt mitt faste sted.', when: function (f) { return !f.digital; } },
      { id: 'go8', t: 'Endelig noe som bare virker.', when: function (f) { return f.digital; } },
      { id: 'go9', t: 'Bruker den hver dag. Ville savnet den.', when: function (f) { return f.digital; } },
      { id: 'go10', t: 'Anbefalt av en kollega. Hun hadde rett.' },
      { id: 'go11', t: 'Fem minutter fra jobb, og verdt omveien uansett.', when: function (f) { return !f.digital; } },
      { id: 'go12', t: 'Satte opp hele teamet med den. Ingen har klaget.', when: function (f) { return f.digital; } },
      { id: 'go13', t: 'Rask, enkel og uten tull. Fem stjerner fra meg.', when: function (f) { return f.digital; } },
      { id: 'go14', t: 'Kommer hit hver lørdag. Det er blitt en tradisjon.', when: function (f) { return !f.digital; } },
      { id: 'go15', t: 'Sa til naboen at hun måtte prøve. Nå går vi sammen.', when: function (f) { return !f.digital; } },
      { id: 'go16', t: 'Lite å klage på. {Thing} holdt mål.' },
      { id: 'go3', t: 'Medlem i kundeklubben, og angrer ikke.', when: function (f) { return f.club; } },
      { id: 'go4', t: '{Season}', when: function (f) { return !!f.season; } },
      { id: 'go5', t: 'Like bra i den nye avdelingen som i hovedbutikken.', when: function (f) { return f.outlets > 1 && !f.digital; } },
      { id: 'go6', t: '{Thing} gjorde dagen min. Takk!' },
      { id: 'go7', t: 'Tok med svigermor. Hun klaget ikke. Det sier alt.', when: function (f) { return !f.digital; } }
    ],
    mid: [
      { id: 'mi1', t: 'Helt greit. Ikke mer, ikke mindre.' },
      { id: 'mi2', t: 'Ingenting galt med {thing}, men stedet trenger litt liv.', when: function (f) { return !f.digital; } },
      { id: 'mi6', t: 'Gjør det den skal. Litt kjedelig.', when: function (f) { return f.digital; } },
      { id: 'mi7', t: 'Tre stjerner. Hadde gitt fire hvis det gikk litt fortere.' },
      { id: 'mi3', t: 'Gjør jobben.' },
      { id: 'mi4', t: 'Middels. Har vært bedre.' },
      { id: 'mi5', t: 'Ok {thingBare}, men ikke noe å skrive hjem om.' }
    ],
    bad: [
      { id: 'ba1', t: 'Ikke noe særlig.' },
      { id: 'ba2', t: 'Skuffende. Forventet mer etter alt skrytet.' },
      { id: 'ba3', t: 'Lang ventetid og sur betjening.', when: function (f) { return !f.digital; } },
      { id: 'ba5', t: 'Avinstallert.', when: function (f) { return f.digital; } },
      { id: 'ba4', t: 'Kommer ikke tilbake.' }
    ]
  };

  // Fakta til malene.
  function facts(state, s, r) {
    var wd = words(state), price = state.business.price, day = state.day;
    var done = state.research && state.research.done || {};
    var list = (Config.products[state.industry] || []).filter(function (p) { return done[p.id]; });
    var fresh = list.filter(function (p) { return day - done[p.id] <= 45; }).sort(function (a, b) { return done[b.id] - done[a.id]; })[0];
    var any = list.length ? list[Math.floor(r() * list.length)] : null;
    var thing = wd.things[Math.floor(r() * wd.things.length)];
    var month = Engine.calendar(day).month;
    var prev = s.priceSeen || null;
    return {
      thing: thing, bare: wd.bare, unit: wd.unit, place: wd.place, out: wd.out, outLate: wd.outLate, worse: wd.worse, food: !!wd.food,
      price: Engine.num(price) + ' kr', prev: prev ? Engine.num(prev) + ' kr' : '', raised: !!prev && price >= prev * 1.04 && price - prev >= 1,
      newItem: fresh ? lower(fresh.label) : null, product: any ? lower(any.label) : null,
      season: month === 12 || month <= 2 ? wd.winter : month >= 6 && month <= 8 ? wd.summer : null,
      club: !!(state.programs && state.programs.lojalitet && state.programs.lojalitet.on),
      outlets: state.business.outlets || 1, digital: state.industry === 'app'
    };
  }
  function fill(t, f) {
    var bare = f.bare || f.thing;
    var map = { thing: f.thing, Thing: cap(f.thing), thingBare: bare, unit: f.unit, place: f.place, price: f.price, prev: f.prev,
      new: f.newItem || '', New: cap(f.newItem || ''), product: f.product || '', Out: f.out, OutLate: f.outLate, Worse: f.worse,
      Season: f.season || '' };
    return t.replace(/\{(\w+)\}/g, function (m, k) { return map[k] !== undefined ? map[k] : m; });
  }

  // Hvilket emne anmeldelsen handler om. p = delene fra Satisfaction.parts (negative trekker ned).
  function topics(p, stars, f) {
    var out = [];
    // Den største grunnen til misnøye teller dobbelt; en prisøkning siden sist teller alltid.
    var worst = ['price', 'shelves', 'quality', 'admin'].reduce(function (a, x) { return p[x] < p[a] ? x : a; }, 'price');
    var name = { price: 'price_bad', shelves: 'shelves', quality: 'quality_bad', admin: 'admin' };
    if (stars <= 3 && p[worst] < -3) out.push(name[worst], name[worst]);
    if (stars <= 3 && f.raised) out.push('price_bad', 'price_bad');
    if (stars <= 2) {
      if (f.newItem && p.price < -3) out.push('new_price');
      if (p.price < -3) out.push('price_bad');
      if (p.shelves < -3) out.push('shelves');
      if (p.quality < -3) out.push('quality_bad');
      if (p.admin < 0) out.push('admin');
      out.push('bad');
    } else if (stars === 3) {
      if (f.newItem && p.price < -3) out.push('new_price');
      if (p.price < -6) out.push('price_bad');
      if (p.shelves < -6) out.push('shelves');
      if (p.admin < 0) out.push('admin');
      if (f.newItem) out.push('new');
      out.push('mid');
    } else {
      if (f.newItem) out.push('new', 'new');
      if (p.price < -3 || f.raised) out.push('price_ok', 'price_ok');
      if (p.price > 2) out.push('price_good');
      if (p.quality > 2) out.push('quality_good');
      if (p.products > 0 && f.product) out.push('products');
      out.push('good', 'good');
    }
    return out;
  }

  // Skriv en anmeldelse. Gir { text, topic, id } og husker malen i s.recent.
  function write(state, s, p, stars, r) {
    var k = Config.satisfaction, f = facts(state, s, r);
    var recent = s.recent || [];
    var tops = topics(p, stars, f);
    var options = [];
    // Første emne som har en mal som ikke er brukt nylig; et tilfeldig av de mulige emnene først.
    var start = Math.floor(r() * tops.length);
    for (var i = 0; i < tops.length && !options.length; i++) {
      var topic = tops[(start + i) % tops.length];
      options = (T[topic] || []).filter(function (m) { return (!m.when || m.when(f)) && recent.indexOf(m.id) < 0; })
        .map(function (m) { return { m: m, topic: topic }; });
    }
    var pick;
    if (options.length) pick = options[Math.floor(r() * options.length)];
    else {
      // Alt er brukt nylig: ta den som ble brukt for lengst siden.
      tops.concat([stars >= 4 ? 'good' : stars <= 2 ? 'bad' : 'mid']).forEach(function (topic) {
        (T[topic] || []).forEach(function (m) {
          if (m.when && !m.when(f)) return;
          var age = recent.indexOf(m.id);
          if (!pick || age > pick.age) pick = { m: m, topic: topic, age: age };
        });
      });
    }
    s.recent = [pick.m.id].concat(recent).slice(0, k.reviewMemory || 8);
    s.priceSeen = state.business.price;
    return { text: fill(pick.m.t, f), topic: pick.topic, id: pick.m.id };
  }

  function count() { return Object.keys(T).reduce(function (a, x) { return a + T[x].length; }, 0); }

  return { write: write, facts: facts, topics: topics, fill: fill, count: count, WORDS: WORDS, TEMPLATES: T };
})();
