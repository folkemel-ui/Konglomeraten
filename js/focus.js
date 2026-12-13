// Fase 90: fokusmodus – hvilke systemer spilleren vil bruke (state.ui.systems). Ren logikk.
// Et system som ikke står i lista, er på. Et system som er av, finnes fortsatt i spillet; fase 91 skjuler det.
var Focus = (function () {
  var SYSTEMS = [
    { id: 'football', icon: '⚽', label: 'Fotballklubben', text: 'Kjøp en klubb, bygg laget og spill om opprykk.' },
    { id: 'space', icon: '🚀', label: 'Romselskapet', text: 'Bygg raketter, fra testrakett til Mars.' },
    { id: 'franchise', icon: '🤝', label: 'Franchise', text: 'La andre drive konseptet ditt mot en andel av omsetningen.' },
    { id: 'society', icon: '🏛️', label: 'Samfunnsroller', text: 'Verv, næringsforening og politikk.' },
    { id: 'investments', icon: '📈', label: 'Investeringer', text: 'Fond, boliger, tomter, oppstartsselskaper og samleobjekter.' }
  ];

  // Fase 91: elementene (id) som hører til et system. Råd og varsler som peker hit, vises ikke når systemet er av.
  var TARGETS = {
    'football-card': 'football', 'football-team-card': 'football',
    space: 'space', 'ov-space-card': 'space',
    'space-card': 'space', 'franchise-card': 'franchise',
    society: 'society', 'society-card': 'society',
    investments: 'investments', portfolio: 'investments', 'investments-card': 'investments', 'portfolio-card': 'investments',
    'steward-cash': 'investments'
  };

  function list() { return SYSTEMS; }
  // Sann når elementet hører til et system som er skrudd av.
  function hides(state, target) { var id = target && TARGETS[target]; return !!id && !on(state, id); }
  // Fase 91: prestasjoner fra avskrudde systemer telles ikke som mangler (de du alt har, står).
  function achievements(state) {
    return Achievements.LIST.filter(function (a) { return !a.system || on(state, a.system) || (state.achievements && state.achievements[a.id]); });
  }
  function system(id) { return SYSTEMS.find(function (s) { return s.id === id; }) || null; }

  function ensure(state) {
    if (!state.ui) state.ui = {};
    if (!state.ui.systems || typeof state.ui.systems !== 'object') state.ui.systems = {};
    return state.ui.systems;
  }
  function on(state, id) {
    var s = state && state.ui && state.ui.systems;
    return !s || s[id] !== false;
  }
  // Setter et system av eller på. Gir true når noe ble endret.
  function set(state, id, value) {
    if (!system(id)) return false;
    var s = ensure(state);
    var was = on(state, id);
    if (value) delete s[id]; else s[id] = false;
    return was !== !!value;
  }
  // Valget fra startskjermen: { football: false, … } (bare de som er av, trengs).
  function apply(state, choice) {
    ensure(state);
    Object.keys(choice || {}).forEach(function (id) { set(state, id, choice[id] !== false); });
    return state.ui.systems;
  }
  function offCount(state) { return SYSTEMS.filter(function (x) { return !on(state, x.id); }).length; }

  // Er systemet i bruk? Gir en kort tekst om hva du har (til spørsmålet før det skrus av), eller null.
  function inUse(state, id) {
    var fmt = function (n) { return Engine.formatMoney(n); };
    if (id === 'football') {
      var c = state.football;
      return c ? 'Du eier ' + (c.name || 'en fotballklubb') + '.' : null;
    }
    if (id === 'space') {
      var sp = state.space;
      if (!sp || !sp.founded) return null;
      var n = sp.version || 0;
      return n ? 'Romselskapet har skutt opp ' + n + (n === 1 ? ' rakett' : ' raketter') + '.' : 'Du har startet romselskapet.';
    }
    if (id === 'franchise') {
      var fr = state.franchise, k = fr ? fr.list.length + (fr.abroad || []).length : 0;
      return k ? 'Du har ' + k + (k === 1 ? ' franchisetaker' : ' franchisetakere') + '.' : null;
    }
    if (id === 'society') {
      var roles = (state.person && state.person.roles) || [];
      return roles.length ? 'Du har ' + roles.length + (roles.length === 1 ? ' verv' : ' verv') + '.' : null;
    }
    if (id === 'investments') {
      var v = state.investments && typeof Investments !== 'undefined' ? Investments.value(state) : 0;
      return v > 0 ? 'Investeringene dine er verdt ' + fmt(v) + '.' : null;
    }
    return null;
  }
  // Spørsmålet før et system i bruk skrus av (null når det ikke er i bruk).
  function offQuestion(state, id) {
    var what = inUse(state, id), x = system(id);
    if (!what || !x) return null;
    return what + ' Det du eier, beholder du, og det går videre som før. Du kan skru ' + x.label.toLowerCase() + ' på igjen når som helst.';
  }

  return { list: list, system: system, hides: hides, achievements: achievements, TARGETS: TARGETS, ensure: ensure, on: on, set: set, apply: apply, offCount: offCount, inUse: inUse, offQuestion: offQuestion };
})();
