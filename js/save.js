// Lagring i nettleseren, med flere lagringsplasser og eksport/import.
// Øk VERSION bare hvis gamle lagringer ikke kan oppgraderes med Engine.ensureFields.
var Save = (function () {
  var VERSION = 2;
  var SLOTS = 3;
  var LEGACY_KEY = 'konglomerat-save';     // fra før lagringsplassene kom
  var ACTIVE_KEY = 'konglomerat-active-slot';

  function key(slot) { return 'konglomerat-save-' + slot; }

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function remove(k) { try { localStorage.removeItem(k); } catch (e) { /* ignorer */ } }

  // Flytt et gammelt spill til plass 1 første gang.
  (function migrate() {
    var legacy = get(LEGACY_KEY);
    if (legacy && !get(key(1))) set(key(1), legacy);
    if (legacy) remove(LEGACY_KEY);
  })();

  function activeSlot() {
    var n = Number(get(ACTIVE_KEY));
    return n >= 1 && n <= SLOTS ? n : 1;
  }

  function setActive(slot) { set(ACTIVE_KEY, String(slot)); }

  // Fase 31: desimaltall lagres med høyst fire desimaler (omdømme, kurser og kroner hadde 15–17 sifre).
  function round4(key, v) {
    return typeof v === 'number' && v % 1 !== 0 && isFinite(v) ? Math.round(v * 1e4) / 1e4 : v;
  }

  function wrap(state) {
    return JSON.stringify({ version: VERSION, savedAt: Date.now(), state: state }, round4);
  }

  function parse(raw) {
    try {
      var data = JSON.parse(raw);
      if (!data || data.version !== VERSION || !data.state || !data.state.business) return null;
      return data;
    } catch (e) {
      return null;
    }
  }

  function save(state, slot) { return set(key(slot || activeSlot()), wrap(state)); }

  function load(slot) {
    var data = parse(get(key(slot || activeSlot())));
    return data ? data.state : null;
  }

  function clear(slot) { remove(key(slot || activeSlot())); }

  // Kort oppsummering av hver plass, til innstillingsmenyen.
  function listSlots() {
    var out = [];
    for (var i = 1; i <= SLOTS; i++) {
      var data = parse(get(key(i)));
      out.push(data ? {
        slot: i, savedAt: data.savedAt || null, company: data.state.business.name,
        person: data.state.person ? data.state.person.name : '', day: data.state.day,
        money: data.state.money, gameOver: !!data.state.gameOver
      } : { slot: i, empty: true });
    }
    return out;
  }

  // Fase 54: første tomme plass (null hvis alle er i bruk) – forslaget når en lagring hentes inn.
  function firstFree() {
    for (var i = 1; i <= SLOTS; i++) if (!parse(get(key(i)))) return i;
    return null;
  }

  // Eksport: tekst som kan lagres som fil. Import: gir tilbake state, eller null hvis filen ikke er gyldig.
  function exportText(state) { return wrap(state); }
  function importText(text) {
    var data = parse(text);
    return data ? data.state : null;
  }

  // ---------- Lagringskode / lagringslenke ----------
  // Hele spillet pakkes i en kode (komprimert når nettleseren kan det), så det kan flyttes til en annen
  // enhet uten server. Loggen kortes ned for å holde koden kort. Kodene starter med «K1.» (gzip) eller «K0.».

  var CODE_LOG = 30;

  // Kopi av spillet uten det som bare er historikk det går an å miste.
  function compact(state) {
    var copy = JSON.parse(JSON.stringify(state));
    copy.log = (copy.log || []).slice(0, CODE_LOG);
    return copy;
  }

  function toBase64Url(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(text) {
    var b = text.replace(/-/g, '+').replace(/_/g, '/');
    while (b.length % 4) b += '=';
    var bin = atob(b), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function streamBytes(bytes, transform) {
    var stream = new Blob([bytes]).stream().pipeThrough(transform);
    return new Response(stream).arrayBuffer().then(function (buf) { return new Uint8Array(buf); });
  }

  // Gir et løfte (Promise) med koden.
  function toCode(state) {
    var json = JSON.stringify({ version: VERSION, state: compact(state) }, round4);
    var bytes = new TextEncoder().encode(json);
    if (typeof CompressionStream === 'undefined') return Promise.resolve('K0.' + toBase64Url(bytes));
    return streamBytes(bytes, new CompressionStream('gzip')).then(function (z) { return 'K1.' + toBase64Url(z); });
  }

  // Gir et løfte med state, eller null hvis koden ikke er gyldig.
  function fromCode(code) {
    try {
      code = String(code || '').trim();
      var m = /(?:#spill=)?(K[01])\.([A-Za-z0-9_-]+)/.exec(code);
      if (!m) return Promise.resolve(null);
      var bytes = fromBase64Url(m[2]);
      var done = function (raw) {
        var data = parse(new TextDecoder().decode(raw));
        return data ? data.state : null;
      };
      if (m[1] === 'K0') return Promise.resolve(done(bytes));
      if (typeof DecompressionStream === 'undefined') return Promise.resolve(null);
      return streamBytes(bytes, new DecompressionStream('gzip')).then(done, function () { return null; });
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  // Dynastitavlen: dine beste avsluttede spill, på tvers av lagringsplassene.
  var HALL_KEY = 'konglomerat-hall';
  function hall() {
    try { var list = JSON.parse(get(HALL_KEY) || '[]'); return Array.isArray(list) ? list : []; } catch (e) { return []; }
  }
  // Legger til et avsluttet spill. Returnerer plassen (1 = best), eller null hvis det ikke kom på tavla.
  function addToHall(row) {
    var r = Score.addTo(hall(), row);
    set(HALL_KEY, JSON.stringify(r.list));
    return r.rank;
  }
  function clearHall() { remove(HALL_KEY); }

  return {
    hall: hall, addToHall: addToHall, clearHall: clearHall, compact: compact, toCode: toCode, fromCode: fromCode,
    VERSION: VERSION, SLOTS: SLOTS, save: save, load: load, clear: clear,
    activeSlot: activeSlot, setActive: setActive, listSlots: listSlots, firstFree: firstFree,
    exportText: exportText, importText: importText, wrap: wrap
  };
})();
