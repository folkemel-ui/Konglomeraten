// Fase 30: årsrapporten – en egen skjerm ved nyttår med årets tall mot året før, resultat per måned,
// høydepunkter fra tidslinjen og prestasjoner. Kan også åpnes for tidligere år fra Statistikk i Logg.
var UIYear = (function () {
  var K = UIKit, $ = K.$, h = K.h, short = K.short, trend = K.trend;
  var HL_MAX = 8;
  var handlers = {}, open = false, resume = false, current = null, lastState = null;

  function init(hd) {
    handlers = hd;
    var box = $('year-report');
    if (!box) return;
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-year]');
      if (b && !b.disabled && lastState) { show(lastState, Number(b.dataset.year), { browse: !resume }); return; }
      if (e.target.closest('#year-continue')) close();
      if (e.target.closest('#year-month')) {
        // Desember-rapporten: lukk årsrapporten, månedsrapporten fortsetter spillet når den lukkes.
        var st = lastState;
        hide();
        resume = false;
        UI.showMonthReport(st);
      }
    });
    document.addEventListener('keydown', function (e) {
      if (open && e.key === 'Escape') { e.stopPropagation(); close(); }
    }, true);
  }

  function hide() {
    $('year-report').classList.add('hidden');
    open = false;
  }

  function close() {
    hide();
    if (resume) { resume = false; handlers.resumeAfterReport(); }
  }

  function isOpen() { return open; }

  // Endring mot året før som tekst og farge.
  function vs(now, before, money) {
    if (before === undefined || before === null) return { text: '', cls: '' };
    var t = trend(now, before);
    var d = now - before;
    var txt = money ? (d >= 0 ? '+' : '−') + short(Math.abs(d)) : (d >= 0 ? '+' : '−') + Engine.num(Math.abs(d));
    return { text: t.sign + ' ' + txt + ' mot året før', cls: t.cls };
  }

  function card(label, value, cls, note, noteCls) {
    return h('div', { class: 'kpi-card' }, [
      h('span', { class: 'kpi-label', text: label }),
      h('span', { class: 'kpi-big ' + (cls || ''), text: value }),
      note ? h('span', { class: 'kpi-trend ' + (noteCls || 'muted'), text: note }) : null
    ]);
  }

  // Resultat per måned som søyler (SVG, farger fra temaet).
  // Fase 53: søylene bruker hele høyden – nullinja står øverst når alle måneder er negative – og aksen har verdier.
  function monthBars(months, best) {
    var NS = 'http://www.w3.org/2000/svg', W = 360, H = 120, pad = 14, left = 34, top = 6;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('class', 'year-bars');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Resultat per måned. ' + months.map(function (m) { return m.label + ' ' + short(m.profit); }).join(', '));
    var profits = months.map(function (m) { return m.profit; });
    var hi = Math.max(0, Math.max.apply(null, profits)), lo = Math.min(0, Math.min.apply(null, profits));
    if (hi - lo < 1) hi = 1;
    var plot = H - pad - top;
    var scale = plot / (hi - lo);
    var zero = top + hi * scale;
    var slot = (W - left) / 12, bw = slot * 0.62;
    function el(tag, attrs, text) {
      var e = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
      if (text) e.textContent = text;
      svg.appendChild(e);
      return e;
    }
    // Aksen: øverste og nederste verdi, og null.
    var ticks = [{ v: 0, y: zero }];
    if (hi > 0 && zero - top > 10) ticks.push({ v: hi, y: top });   // ikke oppå nullen
    if (lo < 0 && top + plot - zero > 10) ticks.push({ v: lo, y: top + plot });
    ticks.forEach(function (t) {
      if (t.v !== 0) el('line', { x1: left, x2: W, y1: t.y.toFixed(1), y2: t.y.toFixed(1), class: 'year-grid' });
      el('text', { x: left - 4, y: (t.y + 3).toFixed(1), 'text-anchor': 'end', class: 'year-axis' }, t.v === 0 ? '0' : (t.v > 0 ? '+' : '−') + short(Math.abs(t.v)).replace(' kr', ''));
    });
    el('line', { x1: left, x2: W, y1: zero.toFixed(1), y2: zero.toFixed(1), class: 'year-zero' });
    months.forEach(function (m, i) {
      var hgt = Math.max(1, Math.abs(m.profit) * scale);
      var x = left + slot * i + (slot - bw) / 2;
      var r = el('rect', { x: x.toFixed(1), y: (m.profit >= 0 ? zero - hgt : zero).toFixed(1), width: bw.toFixed(1), height: hgt.toFixed(1), rx: 2,
        class: (m.profit >= 0 ? 'pos' : 'neg') + (best && m.day === best.day ? ' best' : '') });
      var t = document.createElementNS(NS, 'title');
      t.textContent = m.label + ': ' + (m.profit >= 0 ? '+' : '−') + short(Math.abs(m.profit));
      r.appendChild(t);
      el('text', { x: (left + slot * i + slot / 2).toFixed(1), y: H - 2, 'text-anchor': 'middle', class: 'year-month' }, m.label.charAt(0).toUpperCase());
    });
    return svg;
  }

  // Fase 53: samme tallformat for begge, og «minst tap» når også den beste måneden gikk med underskudd.
  function money(n) { return (n >= 0 ? '+' : '−') + K.fmt(Math.abs(n)); }
  function bestWorst(best, worst) {
    if (best.profit < 0) return 'Minst tap: ' + best.label + ' (' + money(best.profit) + '). Størst tap: ' + worst.label + ' (' + money(worst.profit) + ').';
    return 'Beste måned: ' + best.label + ' (' + money(best.profit) + '). ' + (worst.profit < 0 ? 'Størst tap: ' : 'Svakeste: ') + worst.label + ' (' + money(worst.profit) + ').';
  }

  // opts.fromLoop: spillet står på pause og fortsetter når rapporten lukkes. opts.browse: bla i tidligere år.
  function show(state, year, opts) {
    opts = opts || {};
    var r = Advisor.yearReport(state, year);
    if (!r) return false;
    lastState = state;
    current = r.year;
    if (opts.fromLoop) resume = true;
    var n = r.now, p = r.prev;
    $('year-title').textContent = 'År ' + r.year + (r.year === state.yearHistory[state.yearHistory.length - 1].year && opts.fromLoop ? ' er over' : '');
    $('year-leader').textContent = n.leader ? 'Ledet av ' + n.leader + (n.generation > 1 ? ' (generasjon ' + n.generation + ')' : '') : '';
    $('year-summary').textContent = r.summary;

    // Bla mellom årene
    var nav = $('year-nav');
    nav.innerHTML = '';
    var i = r.years.indexOf(r.year);
    var prevBtn = h('button', { class: 'small secondary', 'data-year': String(r.years[i - 1]), 'aria-label': 'Året før', text: '◀' });
    var nextBtn = h('button', { class: 'small secondary', 'data-year': String(r.years[i + 1]), 'aria-label': 'Året etter', text: '▶' });
    if (i <= 0) prevBtn.disabled = true;
    if (i >= r.years.length - 1) nextBtn.disabled = true;
    nav.appendChild(prevBtn);
    nav.appendChild(h('span', { class: 'muted small', text: 'År ' + r.year + ' av ' + r.years[r.years.length - 1] }));
    nav.appendChild(nextBtn);

    var cards = $('year-cards');
    cards.innerHTML = '';
    var c;
    c = vs(n.revenue, p && p.revenue, true); cards.appendChild(card('Omsetning', short(n.revenue), '', c.text, c.cls));
    c = vs(n.profit, p && p.profit, true); cards.appendChild(card('Resultat', (n.profit >= 0 ? '+' : '−') + short(Math.abs(n.profit)), n.profit >= 0 ? 'good' : 'bad', c.text, c.cls));
    c = vs(n.valuation, p && p.valuation, true); cards.appendChild(card('Selskapsverdi', short(n.valuation), '', c.text, c.cls));
    c = vs(n.cash, p && p.cash, true); cards.appendChild(card('Kassa', short(n.cash), n.cash < 0 ? 'bad' : '', c.text, c.cls));
    c = vs(n.employees, p && p.employees, false); cards.appendChild(card('Ansatte', Engine.num(n.employees), '', c.text, c.cls));
    c = vs(n.subsidiaries, p && p.subsidiaries, false); cards.appendChild(card('Datterselskaper', String(n.subsidiaries), '', c.text, c.cls));
    c = vs(n.personalWealth, p && p.personalWealth, true); cards.appendChild(card('Privat formue', short(n.personalWealth), '', c.text, c.cls));
    if (n.credit) {
      var gNow = Config.credit.grades.findIndex(function (g) { return g.id === n.credit; });
      var gPrev = p && p.credit ? Config.credit.grades.findIndex(function (g) { return g.id === p.credit; }) : -1;
      cards.appendChild(card('Kredittvurdering', n.credit, gNow <= 2 ? 'good' : gNow >= 5 ? 'bad' : '',
        gPrev < 0 ? '' : gPrev === gNow ? '▬ som året før' : (gNow < gPrev ? '▲ opp fra ' : '▼ ned fra ') + p.credit, gPrev < 0 || gPrev === gNow ? 'muted' : gNow < gPrev ? 'good' : 'bad'));
    }
    if (r.given) cards.appendChild(card('Gitt bort', short(r.given), 'good', n.foundation ? 'stiftelsen har ' + short(n.foundation) : ''));

    var chart = $('year-chart');
    chart.innerHTML = '';
    chart.hidden = r.months.length < 2;
    if (r.months.length >= 2) {
      chart.appendChild(h('h3', { text: 'Resultat per måned' }));
      chart.appendChild(monthBars(r.months, r.best));
      if (r.best && r.worst) chart.appendChild(h('p', { class: 'muted small', text: bestWorst(r.best, r.worst) }));
    }

    var list = $('year-highlights');
    list.innerHTML = '';
    // De store øyeblikkene først, så resten i rekkefølge – høyst HL_MAX før «Vis alle».
    var hl = r.highlights;
    if (!opts.all && hl.length > HL_MAX) {
      var big = hl.filter(function (e) { return e.big; });
      var rest = hl.filter(function (e) { return !e.big; });
      hl = big.concat(rest.slice(0, Math.max(0, HL_MAX - big.length))).slice(0, HL_MAX)
        .sort(function (x, y) { return x.day - y.day; });
    }
    hl.forEach(function (e) {
      list.appendChild(h('li', { class: e.big ? 'big' : '' }, [h('span', { class: 'ev-sign', 'aria-hidden': 'true', text: e.icon }),
        h('span', { text: e.text }), h('span', { class: 'muted small', text: UIKit.monthShort ? UIKit.monthShort(e.day) : '' })]));
    });
    // Prestasjonene samlet på én linje, så listen ikke blir for lang.
    if (r.achievements.length) {
      list.appendChild(h('li', { class: 'good' }, [h('span', { class: 'ev-sign', 'aria-hidden': 'true', text: '🏆' }),
        h('span', { text: (r.achievements.length === 1 ? 'Ny prestasjon: ' : r.achievements.length + ' nye prestasjoner: ') + r.achievements.join(', ') })]));
    }
    var seen = {};
    r.highlights.forEach(function (e) { seen[e.text] = true; });
    r.events.forEach(function (ev) {
      if (seen[ev.text]) return;
      list.appendChild(h('li', { class: ev.type }, [h('span', { class: 'ev-sign', 'aria-hidden': 'true', text: ev.type === 'good' ? '▲' : '▼' }),
        h('span', { text: ev.text })]));
    });
    if (!list.children.length) list.appendChild(h('li', { class: 'muted', text: 'Et rolig år.' }));
    if (hl.length < r.highlights.length) {
      var more = h('button', { class: 'small secondary', id: 'year-more', text: 'Vis alle (' + r.highlights.length + ')' });
      more.addEventListener('click', function () {
        var keep = resume;
        show(state, r.year, { all: true, browse: opts.browse });
        resume = keep;
      });
      list.appendChild(h('li', null, [more]));
    }

    $('year-month').hidden = !resume;
    $('year-report').classList.remove('hidden');
    open = true;
    $('year-continue').focus({ preventScroll: true });
    if (!opts.all) $('year-report').querySelector('.dialog').scrollTop = 0;
    return true;
  }

  return { init: init, show: show, bestWorst: bestWorst, isOpen: isOpen, close: close, current: function () { return current; } };
})();
