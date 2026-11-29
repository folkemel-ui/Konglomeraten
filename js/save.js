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

  function wrap(state) {
    return JSON.stringify({ version: VERSION, savedAt: Date.now(), state: state });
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

  // Eksport: tekst som kan lagres som fil. Import: gir tilbake state, eller null hvis filen ikke er gyldig.
  function exportText(state) { return wrap(state); }
  function importText(text) {
    var data = parse(text);
    return data ? data.state : null;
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
    hall: hall, addToHall: addToHall, clearHall: clearHall,
    VERSION: VERSION, SLOTS: SLOTS, save: save, load: load, clear: clear,
    activeSlot: activeSlot, setActive: setActive, listSlots: listSlots,
    exportText: exportText, importText: importText
  };
})();
