// Fase 92: søk og hurtigmeny (Ctrl+K). Finner kort, handlinger og selskaper og hopper dit med UI.goTo.
// Kortene hentes fra overskriftene i index.html; handlingene står i ACTIONS med ord folk kan tenkt seg å skrive.
var UISearch = (function () {
  var K = UIKit, $ = K.$, h = K.h;
  var handlers = null, results = [], sel = 0, returnFocus = null;
  var MAX = 8;

  // label: det som står i lista. words: andre ord som skal treffe. focus: elementet (id) som vises. system: fase 90.
  var ACTIONS = [
    { label: 'Ta opp lån', words: 'lån låne banklån penger kassekreditt finansiering', tab: 'finans', focus: 'loan-buttons' },
    { label: 'Betal ned lån', words: 'nedbetal innfri avdrag gjeld', tab: 'finans', focus: 'loans' },
    { label: 'Utsted obligasjon', words: 'obligasjon lån gjeld', tab: 'finans', focus: 'bonds' },
    { label: 'Hent inn en investor', words: 'investor eierandel kapital aksjer', tab: 'finans', focus: 'investor' },
    { label: 'Forsikring', words: 'forsikre brann innbrudd skade rettssak', tab: 'finans', focus: 'insurance' },
    { label: 'Kredittvurdering', words: 'kreditt rating karakter rente', tab: 'finans', focus: 'credit-summary' },
    { label: 'Sikre valutakursen', words: 'valuta sikring kurs', tab: 'finans', focus: 'hedge-card' },
    { label: 'Betal regningene', words: 'regning regninger forfalt betale kontantstrøm', tab: 'drift', focus: 'cashflow' },
    { label: 'Sett prisen', words: 'pris priser', tab: 'drift', focus: 'price' },
    { label: 'Fordel timene', words: 'timer tid produksjon papirarbeid', tab: 'drift', focus: 'production' },
    { label: 'Åpne nytt utsalgssted', words: 'utsalgssted butikk filial vekst utvid', tab: 'drift', focus: 'growth' },
    { label: 'Bestill varer', words: 'bestill bestilling råvarer lager innkjøp', tab: 'marked', focus: 'orders' },
    { label: 'Bytt leverandør', words: 'leverandør leverandører kontrakt', tab: 'marked', focus: 'suppliers' },
    { label: 'Start en kampanje', words: 'kampanje markedsføring reklame annonse', tab: 'marked', focus: 'channels' },
    { label: 'Faste programmer', words: 'program kundeklubb lojalitet markedsføring', tab: 'marked', focus: 'programs' },
    { label: 'Utvikle nye produkter', words: 'produkt produkter forskning utvikling lansering', tab: 'marked', focus: 'products' },
    { label: 'Ansett folk', words: 'ansett ansette rekrutter jobb kandidat søker', tab: 'ansatte', focus: 'candidates' },
    { label: 'Lønn og kurs', words: 'ansatte lønn lønnsøkning kurs motivasjon si opp', tab: 'ansatte', focus: 'employees' },
    { label: 'Ansett direktør', words: 'direktør direktører leder sjef', tab: 'konsern', focus: 'directors' },
    { label: 'Kjøp et selskap', words: 'oppkjøp kjøp selskap til salgs kjøpe', tab: 'konsern', focus: 'for-sale' },
    { label: 'Datterselskapene', words: 'datterselskap selskaper konsern utvid', tab: 'konsern', focus: 'subsidiaries' },
    { label: 'Børsen', words: 'børs aksje aksjer notering utbytte emisjon tilbakekjøp', tab: 'konsern', focus: 'stock-panel' },
    { label: 'Verdenskartet', words: 'kart land marked utland eksport', tab: 'konsern', focus: 'world-map' },
    { label: 'Familien', words: 'familie barn partner arving', tab: 'privat', focus: 'family' },
    { label: 'Helse og stress', words: 'helse stress ferie fritid', tab: 'privat', focus: 'person' },
    { label: 'Kjøp eiendeler', words: 'kjøp hus villa bil yacht eiendel', tab: 'privat', focus: 'possessions' },
    { label: 'Invester pengene', words: 'fond bolig sparing invester investering aksjer', tab: 'privat', focus: 'investments', system: 'investments' },
    { label: 'Gi til veldedighet', words: 'gave gi veldedighet stiftelse donasjon', tab: 'privat', focus: 'charity-summary' },
    { label: 'Prestasjoner', words: 'prestasjon trofé mål', tab: 'logg', focus: 'achievements' },
    { label: 'Tidslinjen', words: 'historie tidslinje milepæl', tab: 'logg', focus: 'timeline' },
    { label: 'Innstillinger', words: 'innstilling lyd musikk tema mørk lys hastighet systemer fokus', run: function () { $('open-settings').click(); } },
    { label: 'Lagre og eksporter', words: 'lagre lagring eksport import sikkerhetskopi plass', run: function () { $('open-settings').click(); K.showPane('settings-save'); } },
    { label: 'Hurtigtaster', words: 'tast taster hjelp tastatur', run: function () { if (!$('shortcuts')) $('open-shortcuts').click(); } }
  ];

  function norm(s) { return String(s || '').toLowerCase().replace(/[«»…:,.()]/g, ' ').replace(/\s+/g, ' ').trim(); }

  // Poeng for et treff: hele frasen først i navnet > ord i navnet som begynner slik > andre ord > inni navnet. 0 = ikke treff.
  function score(item, q) {
    var label = norm(item.label), tokens = q.split(' '), words = (label + ' ' + norm(item.words)).split(' ');
    var total = 0;
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i], best = 0;
      if (label.indexOf(t) === 0) best = 100;
      else if (label.split(' ').some(function (w) { return w.indexOf(t) === 0; })) best = 70;
      else if (words.some(function (w) { return w.indexOf(t) === 0; })) best = 45;
      else if (t.length >= 3 && label.indexOf(t) > 0) best = 25;
      if (!best) return 0;
      total += best;
    }
    if (label === q) total += 50;
    return total + (item.kind === 'action' ? 3 : 0);
  }

  function visibleTarget(state, item) {
    if (!item.focus) return true;
    var n = $(item.focus);
    if (!n) return false;
    if (Focus.hides(state, item.focus)) return false;
    var card = n.closest('.card') || n;
    return !gone(card);
  }
  // Kort rett under #layout skjules av fanene (hidden); de er ikke borte. Kort inni en kolonne er borte når de er skjult (Franchise før den låses opp).
  function gone(card) {
    return card.hasAttribute('data-gone') || card.hasAttribute('data-system-off') || (card.hidden && !(card.parentElement && card.parentElement.id === 'layout'));
  }
  function usable(state, item) {
    if (item.system && !Focus.on(state, item.system)) return false;
    if (item.tab && !UI.isUnlocked(state, item.tab)) return false;
    return visibleTarget(state, item);
  }

  // Alt som kan søkes i nå: handlingene, kortene (fra overskriftene) og selskapene.
  function index(state) {
    var list = [];
    ACTIONS.forEach(function (a) {
      if (usable(state, a)) list.push({ kind: 'action', label: a.label, words: a.words, tab: a.tab, focus: a.focus, run: a.run });
    });
    var seen = {};
    list.forEach(function (a) { seen[norm(a.label)] = 1; });   // et kort med samme navn som en handling, står bare én gang
    document.querySelectorAll('#layout section.card[data-tab]').forEach(function (sec, i) {
      if (sec.dataset.tab === 'oversikt') return;   // Oversikt er sammendrag av de andre kortene
      var title = cardTitle(sec);
      if (!title || seen[norm(title)]) return;
      // En handling som peker inn i kortet, tar kortets navn som ekstra ord (så det ikke står to ganger).
      var inside = list.filter(function (a) { var n = a.focus && $(a.focus); return n && sec.contains(n); });
      if (inside.length) { inside.forEach(function (a) { a.words = (a.words || '') + ' ' + title; }); seen[norm(title)] = 1; return; }
      if (!sec.id) sec.id = 'card-' + sec.dataset.tab + '-' + i;
      var item = { kind: 'card', label: title, words: sec.dataset.sub || '', tab: sec.dataset.tab, focus: sec.id, icon: sec.dataset.icon || sec.dataset.tab };
      if (!usable(state, item)) return;
      seen[norm(title)] = 1;
      list.push(item);
    });
    if (UI.isUnlocked(state, 'konsern') && window.UIGroup) {
      (state.subsidiaries || []).forEach(function (s) {
        var m = World.market(s.market), sec = Config.sectors[s.sector];
        list.push({ kind: 'company', label: s.name, words: (sec ? sec.label : '') + ' ' + (m ? m.name : '') + ' ' + (s.city || '') + ' selskap',
          note: [sec && sec.label, s.city || (m && m.name)].filter(Boolean).join(', '), id: s.id });
      });
    }
    return list;
  }

  // Teksten i kortets h2, uten «i»-knappen og andre knapper.
  function cardTitle(sec) {
    var h2 = sec.querySelector('h2');
    if (!h2) return '';
    var c = h2.cloneNode(true);
    c.querySelectorAll('button, .info, svg, .badge, .tag, .pill').forEach(function (n) { n.remove(); });
    return c.textContent.replace(/\s+/g, ' ').trim();
  }

  var KIND = { action: 'Handling', card: 'Kort', company: 'Selskap' };
  var TAB_LABEL = { oversikt: 'Oversikt', drift: 'Drift', marked: 'Marked', ansatte: 'Ansatte', konsern: 'Konsern', finans: 'Finans', privat: 'Privat', logg: 'Logg' };

  // Ren søkefunksjon (brukes også av testene): de beste treffene for teksten.
  function find(state, text) {
    var q = norm(text), list = index(state);
    if (!q) return list.filter(function (x) { return x.kind === 'action'; }).slice(0, MAX);
    return list.map(function (x) { return { x: x, s: score(x, q) }; })
      .filter(function (r) { return r.s > 0; })
      .sort(function (a, b) { return b.s - a.s || a.x.label.length - b.x.label.length; })
      .slice(0, MAX).map(function (r) { return r.x; });
  }

  function state() { return handlers && handlers.currentState(); }
  function isOpen() { return !$('search').classList.contains('hidden'); }

  function open() {
    var s = state();
    if (!s || document.body.classList.contains('on-start') || K.asking()) return;
    returnFocus = $('search').contains(document.activeElement) ? $('open-search') : document.activeElement;
    $('search').classList.remove('hidden');
    var input = $('search-input');
    input.value = '';
    update();
    input.focus();
  }
  function close() {
    if (!isOpen()) return;
    $('search').classList.add('hidden');
    if (returnFocus && returnFocus.focus && document.contains(returnFocus) && returnFocus !== document.body) returnFocus.focus({ preventScroll: true });
    else if ($('search').contains(document.activeElement)) document.activeElement.blur();
  }
  function toggle() { if (isOpen()) close(); else open(); }

  function update() {
    var s = state();
    results = s ? find(s, $('search-input').value) : [];
    sel = 0;
    draw();
  }
  function draw() {
    var box = $('search-results'), input = $('search-input');
    box.innerHTML = '';
    if (!results.length) {
      box.appendChild(h('li', { class: 'search-empty muted', text: 'Ingen treff. Prøv «lån», «forsikring» eller navnet på et selskap.' }));
      input.removeAttribute('aria-activedescendant');
      return;
    }
    results.forEach(function (r, i) {
      var where = r.kind === 'company' ? r.note : r.tab ? TAB_LABEL[r.tab] : '';
      var li = h('li', { class: 'search-item' + (i === sel ? ' active' : ''), id: 'search-opt-' + i, role: 'option', 'aria-selected': String(i === sel), 'data-i': i }, [
        h('span', { class: 'search-kind ' + r.kind, text: KIND[r.kind] }),
        h('span', { class: 'search-label', text: r.label }),
        where ? h('span', { class: 'search-where muted small', text: where }) : null
      ]);
      box.appendChild(li);
    });
    input.setAttribute('aria-activedescendant', 'search-opt-' + sel);
  }
  function move(d) {
    if (!results.length) return;
    sel = (sel + d + results.length) % results.length;
    draw();
    var a = $('search-opt-' + sel);
    if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' });
  }
  function choose(i) {
    var r = results[i === undefined ? sel : i];
    if (!r) return;
    close();
    if (r.run) r.run();
    else if (r.kind === 'company') UIGroup.showCompany(r.id);
    else UI.goTo(r.tab, r.focus);
  }

  function init(hd) {
    handlers = hd;
    $('open-search').addEventListener('click', open);
    $('search').addEventListener('click', function (e) { if (e.target.id === 'search') close(); });
    $('search-input').addEventListener('input', update);
    // Søket ligger øverst: tastene tas på window før andre vinduer (valg, feiring, rapporter) får dem.
    window.addEventListener('keydown', function (e) {
      if (!isOpen()) return;
      var handled = true;
      if (e.key === 'ArrowDown') move(1);
      else if (e.key === 'ArrowUp') move(-1);
      else if (e.key === 'Enter') choose();
      else if (e.key === 'Escape') close();
      else if (e.key === 'Tab') move(e.shiftKey ? -1 : 1);   // fokus blir i søket
      else handled = false;
      if (handled) { e.preventDefault(); e.stopPropagation(); }
      else if (!(e.ctrlKey || e.metaKey)) e.stopPropagation();   // vanlige taster skriver i feltet, ikke hurtigtaster
    }, true);
    $('search-results').addEventListener('click', function (e) {
      var li = e.target.closest('[data-i]');
      if (li) choose(Number(li.dataset.i));
    });
    $('search-results').addEventListener('mousemove', function (e) {
      var li = e.target.closest('[data-i]');
      if (li && Number(li.dataset.i) !== sel) { sel = Number(li.dataset.i); draw(); }
    });
    // Ctrl+K (Cmd+K på Mac) virker også mens du skriver i et felt.
    window.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); e.stopPropagation(); toggle(); }
    }, true);
  }

  return { init: init, open: open, close: close, find: find, index: index, score: score, isOpen: isOpen, ACTIONS: ACTIONS };
})();
