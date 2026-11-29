// Lagring i nettleseren. Øk VERSION når formen på state endres,
// så ignoreres gamle lagringer i stedet for å krasje spillet.
var Save = (function () {
  var KEY = 'konglomerat-save';
  var VERSION = 2;

  function save(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ version: VERSION, state: state }));
      return true;
    } catch (e) {
      return false;
    }
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (data.version !== VERSION) return null;
      return data.state;
    } catch (e) {
      return null;
    }
  }

  function clear() {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignorer */ }
  }

  return { save: save, load: load, clear: clear, VERSION: VERSION };
})();
