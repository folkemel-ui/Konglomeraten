// Fase 96: festede tall. Nåla på kortene (data-pin i index.html) åpner en liste over tallene derfra;
// de festede tallene står under nøkkeltallene i Status (Oversikt), med knapper for å flytte og fjerne dem.
// Logikken (hvilke tall, rekkefølgen i state.ui.pins) ligger i pins.js.
var UIPins = (function () {
  var K = UIKit, h = K.h, short = K.short;
  var handlers = null, lastState = null, menusKey = null;

  var FORMAT = {
    money: short,
    signed: function (n) { return (n >= 0 ? '+' : '−') + short(Math.abs(n)); },
    num: function (n) { return Engine.num(Math.round(n)); },
    place: function (n) { return Math.round(n) + '.'; },
    stars: function (n) { return (Math.round(n * 10) / 10).toFixed(1).replace('.', ',') + ' av 5'; },
    pct: function (n) { return Math.round(n) + ' %'; },
    price: function (n) { return n.toFixed(2).replace('.', ',') + ' kr'; }
  };
  var TAB_NAMES = { drift: 'Drift', marked: 'Marked', ansatte: 'Ansatte', konsern: 'Konsern', finans: 'Finans', privat: 'Privat' };

  function pinIcon() {
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), use = document.createElementNS(ns, 'use');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', '#i-pushpin');
    svg.appendChild(use);
    return svg;
  }

  // Nåla i kortet: i overskriften, eller i kortets hode når overskriften har id (teksten byttes ut der).
  function decorate() {
    document.querySelectorAll('section.card[data-pin]').forEach(function (sec) {
      if (sec.querySelector('.pin-menu')) return;
      var card = sec.dataset.pin;
      var summary = h('summary', { class: 'small secondary pin-btn', title: 'Fest et tall i Oversikt', 'aria-label': 'Fest et tall i Oversikt' });
      summary.appendChild(pinIcon());
      var d = h('details', { class: 'more-menu pin-menu', 'data-pin-menu': card }, [summary, h('div', { class: 'more-menu-list', role: 'menu' })]);
      d.addEventListener('toggle', function () {
        if (!d.open) return;
        document.querySelectorAll('details.more-menu[open]').forEach(function (o) { if (o !== d) o.open = false; });
        fill(d);
      });
      var h2 = sec.querySelector('h2'), head = sec.querySelector('.card-head');
      if (h2 && !h2.id) h2.appendChild(d);
      else if (head) head.appendChild(d);
      else sec.insertBefore(d, sec.firstChild);
    });
  }

  function fill(d) {
    var list = d.querySelector('.more-menu-list'), state = lastState;
    list.innerHTML = '';
    if (!state) return;
    var card = d.dataset.pinMenu, all = card === '*';
    var items = Pins.catalog(state, all ? null : card);
    list.appendChild(h('p', { class: 'pin-menu-head muted small', text: all ? 'Fest et tall fra spillet' : 'Fest i Oversikt' }));
    if (!items.length) { list.appendChild(h('p', { class: 'muted small', text: 'Ingen tall å feste her ennå.' })); return; }
    items.forEach(function (it) {
      var why = Pins.problem(state, it.id);
      var b = h('button', { class: 'menu-item' + (it.pinned ? ' on' : ''), role: 'menuitemcheckbox', 'aria-checked': String(it.pinned),
        'data-pin-toggle': it.id, text: (it.pinned ? '✓ ' : '') + it.label + (all ? ' · ' + (TAB_NAMES[it.tab] || '') : '') });
      if (why) { b.disabled = true; b.title = why; }
      list.appendChild(b);
    });
    if (Pins.full(state)) list.appendChild(h('p', { class: 'muted small', text: 'Høyst ' + Pins.MAX + ' tall. Fjern ett for å feste flere.' }));
  }

  function init(h_) {
    handlers = h_;
    decorate();
    // Status-kortet i Oversikt: alle tallene i én liste
    var status = document.getElementById('ov-kpis');
    var sec = status && status.closest('section');
    if (sec && !sec.dataset.pin) { sec.dataset.pin = '*'; decorate(); }
    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-pin-toggle]');
      if (t) {
        e.preventDefault();
        var d = t.closest('details.pin-menu');
        handlers.pins('toggle', t.dataset.pinToggle);
        if (d) fill(d);   // menyen står åpen, så du kan feste flere
        return;
      }
      var m = e.target.closest('[data-pin-move]');
      if (m) { e.stopPropagation(); handlers.pins('move', m.dataset.pinMove, Number(m.dataset.dir)); return; }
      var r = e.target.closest('[data-pin-remove]');
      if (r) { e.stopPropagation(); handlers.pins('unpin', r.dataset.pinRemove); return; }
      var o = e.target.closest('[data-pin-open]');
      if (o) { go(o.dataset.pinOpen); return; }
      var c = e.target.closest('#ov-pins [data-pin-go]');   // et trykk på kortet går også dit
      if (c) go(c.dataset.pinGo);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var d = document.querySelector('details.pin-menu[open]');
      if (!d) return;
      d.open = false;
      d.querySelector('summary').focus();
    });
  }

  function go(id) {
    var f = lastState && Pins.figure(lastState, id);
    if (!f) return;
    if (f.sub && window.UIGroup) { UIGroup.showCompany(f.sub); return; }
    UI.goTo(f.tab, f.focus || '');
  }

  // Menyene skjules på kort uten tall å feste; nåla er fylt når et tall derfra er festet.
  function renderMenus(state) {
    var menus = document.querySelectorAll('details.pin-menu');
    var key = state.day + '|' + Pins.list(state).join(',') + '|' + (state.ui.systems ? JSON.stringify(state.ui.systems) : '');
    if (key === menusKey) return;
    menusKey = key;
    menus.forEach(function (d) {
      var card = d.dataset.pinMenu, items = Pins.catalog(state, card === '*' ? null : card);
      d.hidden = !items.length;
      d.classList.toggle('has-pinned', items.some(function (it) { return it.pinned; }));
      if (d.open) fill(d);
    });
  }

  function controls(f, i, n) {
    var btn = function (attrs, off) { var b = h('button', Object.assign({ class: 'pin-ctl', type: 'button' }, attrs)); if (off) b.disabled = true; return b; };
    return h('span', { class: 'pin-controls' }, [
      btn({ 'data-pin-move': f.id, 'data-dir': '-1', 'aria-label': 'Flytt ' + f.label + ' til venstre', title: 'Flytt til venstre', text: '‹' }, i === 0),
      btn({ 'data-pin-move': f.id, 'data-dir': '1', 'aria-label': 'Flytt ' + f.label + ' til høyre', title: 'Flytt til høyre', text: '›' }, i === n - 1),
      btn({ 'data-pin-remove': f.id, 'aria-label': 'Fjern ' + f.label + ' fra Oversikt', title: 'Fjern', text: '×' }),
      btn({ 'data-pin-open': f.id, 'aria-label': 'Gå til ' + f.label, title: 'Gå dit', text: '→' })
    ]);
  }

  // De festede tallene i Status-kortet (kalles fra UIOverview.render).
  function renderPinned(state) {
    var box = document.getElementById('ov-pins');
    if (!box) return;
    var figs = Pins.figures(state);
    box.hidden = !figs.length;
    K.kpiCards(box, figs.map(function (f, i) {
      var spark = f.spark && f.spark.length > 1 ? (f.invert ? f.spark.map(function (v) { return -v; }) : f.spark) : null;
      return { key: 'pin-' + f.id, label: f.label, raw: f.raw, format: FORMAT[f.kind] || short, cls: f.cls, note: f.note, noteCls: f.noteCls,
        spark: spark, extra: controls(f, i, figs.length) };
    }));
    Array.prototype.forEach.call(box.children, function (c, i) {
      var f = figs[i];
      if (f && c.dataset.pinGo !== f.id) c.dataset.pinGo = f.id;
    });
  }

  function render(state) {
    lastState = state;
    if (state) renderMenus(state);
  }

  return { init: init, render: render, renderPinned: renderPinned, FORMAT: FORMAT };
})();
