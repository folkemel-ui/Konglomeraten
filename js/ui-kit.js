// Felles byggeklosser for visningen: elementer, tallformat, lister, stolper og grafer.
// Ingen tilstand her – bare funksjoner som alle visningsfilene bruker.
var UIKit = (function () {
  var fmt = Engine.formatMoney;

  function $(id) { return document.getElementById(id); }

  function h(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'class') n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  // Kompakte beløp: 3,6 mill., 12 k
  function short(n) {
    var a = Math.abs(n), s = n < 0 ? '−' : '';
    if (a >= 1e9) return s + (Math.round(a / 1e8) / 10).toLocaleString('nb-NO') + ' mrd.';
    if (a >= 1e6) return s + (Math.round(a / 1e5) / 10).toLocaleString('nb-NO') + ' mill.';
    if (a >= 1e4) return s + Math.round(a / 1e3).toLocaleString('nb-NO') + ' k';
    return s + Math.round(a).toLocaleString('nb-NO') + ' kr';
  }

  // Pil og farge for endring: ▲ opp, ▼ ned, ▬ uendret. Tegnet gjør at det ikke bare er fargen som forteller.
  function trend(now, before) {
    if (before === undefined || before === null) return { sign: '', cls: '' };
    if (now > before) return { sign: '▲', cls: 'good' };
    if (now < before) return { sign: '▼', cls: 'bad' };
    return { sign: '▬', cls: 'muted' };
  }

  function round1(n) { return (Math.round(n * 10) / 10).toLocaleString('nb-NO'); }

  function pct(mult) {
    var p = Math.round((mult - 1) * 100);
    return (p > 0 ? '+' : '−') + Math.abs(p) + ' %';
  }

  function stars(n) {
    return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
  }

  function bar(value, cls, title) {
    var b = h('div', { class: 'bar ' + (cls || ''), title: title || '' }, [h('div')]);
    b.firstChild.style.width = Math.max(0, Math.min(100, value)) + '%';
    return b;
  }

  function setList(dl, rows) {
    dl.innerHTML = '';
    rows.forEach(function (r) {
      var dt = h('dt', { text: r[0] });
      var dd = h('dd', { text: String(r[1]) });
      if (r[2]) {
        dd.className = r[2];
        if (r[2].indexOf('total') >= 0) dt.className = 'total';
      }
      dl.appendChild(dt);
      dl.appendChild(dd);
    });
  }

  // ---------- Grafer ----------

  // Fargene leses fra CSS-variablene, og huskes til temaet endres.
  var colorCache = null, colorKey = null;
  function colors() {
    var key = (document.documentElement.getAttribute('data-theme') || '') +
      (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'L' : 'D');
    if (colorCache && colorKey === key) return colorCache;
    var css = getComputedStyle(document.documentElement);
    function v(n) { return css.getPropertyValue(n).trim(); }
    colorKey = key;
    colorCache = { muted: v('--muted'), border: v('--border'), accent: v('--accent'), good: v('--good'), bad: v('--bad'), text: v('--text') };
    return colorCache;
  }

  function prepCanvas(c, hgt) {
    var dpr = window.devicePixelRatio || 1;
    var w = c.clientWidth;
    if (!w) return null;
    // Nytt lerret bare når størrelsen faktisk har endret seg – ellers tømmes det gamle (mye raskere).
    var pw = Math.round(w * dpr), ph = Math.round(hgt * dpr);
    if (c.width !== pw || c.height !== ph) {
      c.width = pw;
      c.height = ph;
      c.style.height = hgt + 'px';
    }
    var ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, hgt);
    ctx.font = '11px system-ui, sans-serif';
    return { ctx: ctx, w: w, h: hgt, col: colors() };
  }

  // Y-akse med rutenett. Returnerer funksjon som gjør verdi om til y-posisjon.
  function axis(p, min, max, pad, fmtY) {
    var range = max - min || 1;
    var plotH = p.h - pad.t - pad.b;
    function y(v) { return pad.t + (1 - (v - min) / range) * plotH; }
    var ctx = p.ctx;
    ctx.fillStyle = p.col.muted;
    ctx.strokeStyle = p.col.border;
    ctx.lineWidth = 1;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (var g = 0; g <= 3; g++) {
      var v = min + range * g / 3;
      var gy = Math.round(y(v)) + 0.5;
      ctx.beginPath(); ctx.moveTo(pad.l, gy); ctx.lineTo(p.w - pad.r, gy); ctx.stroke();
      ctx.fillText(fmtY(v), pad.l - 6, gy);
    }
    if (min < 0) {
      ctx.strokeStyle = p.col.bad;
      var zy = Math.round(y(0)) + 0.5;
      ctx.beginPath(); ctx.moveTo(pad.l, zy); ctx.lineTo(p.w - pad.r, zy); ctx.stroke();
    }
    return y;
  }

  // Linjegraf. opts: height, fmtY, color, slots (antall plasser på x-aksen), minZero, label
  function lineChart(canvas, data, opts) {
    var p = prepCanvas(canvas, opts.height || 200);
    if (!p) return;
    var pad = { l: 64, r: 8, t: 12, b: 20 };
    if (!data.length) {
      p.ctx.fillStyle = p.col.muted;
      p.ctx.fillText(opts.empty || 'Ingen data ennå', pad.l, p.h / 2);
      return;
    }
    var min = Math.min.apply(null, data), max = Math.max.apply(null, data);
    if (opts.minZero) min = Math.min(0, min);
    if (opts.minMax !== undefined) max = Math.max(opts.minMax, max);
    if (min === max) { max += 1; min -= opts.minZero ? 0 : 1; }
    var y = axis(p, min, max, pad, opts.fmtY);
    var slots = Math.max(data.length, opts.slots || data.length);
    var plotW = p.w - pad.l - pad.r;
    function x(i) { return pad.l + (slots <= 1 ? 0 : i / (slots - 1) * plotW); }
    var ctx = p.ctx;
    ctx.strokeStyle = opts.color || p.col.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    data.forEach(function (v, i) { if (i === 0) ctx.moveTo(x(i), y(v)); else ctx.lineTo(x(i), y(v)); });
    ctx.stroke();
    // Prikker for hendelser (grønn = bra, rød = dårlig)
    (opts.dots || []).forEach(function (d) {
      if (d.i < 0 || d.i >= data.length) return;
      ctx.beginPath();
      ctx.arc(x(d.i), y(data[d.i]), 4, 0, Math.PI * 2);
      ctx.fillStyle = d.cls === 'bad' ? p.col.bad : p.col.good;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = p.col.text;
      ctx.stroke();
    });
    if (opts.label) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = p.col.muted;
      ctx.fillText(opts.label, pad.l, p.h);
    }
    // Hvor punktene havnet, så musepekeren kan vise verdiene.
    return { points: data.map(function (v, i) { return { x: x(i), y: y(v), i: i }; }) };
  }

  // Søylegraf for inntekt og kostnad per måned, med resultatet som linje.
  function monthChart(canvas, months) {
    var p = prepCanvas(canvas, 200);
    if (!p) return;
    var pad = { l: 64, r: 8, t: 12, b: 20 };
    var ctx = p.ctx;
    if (!months.length) {
      ctx.fillStyle = p.col.muted;
      ctx.fillText('Den første måneden er ikke ferdig ennå.', pad.l, p.h / 2);
      return;
    }
    var data = months.slice(-12);
    var max = Math.max.apply(null, data.map(function (m) { return Math.max(m.revenue, m.cost); }));
    var min = Math.min(0, Math.min.apply(null, data.map(function (m) { return m.profit; })));
    var y = axis(p, min, max, pad, short);
    var plotW = p.w - pad.l - pad.r;
    var slot = plotW / data.length;
    var bw = Math.max(3, Math.min(18, slot / 3));
    data.forEach(function (m, i) {
      var cx = pad.l + slot * i + slot / 2;
      ctx.fillStyle = p.col.good;
      ctx.fillRect(cx - bw - 1, y(m.revenue), bw, y(0) - y(m.revenue));
      ctx.fillStyle = p.col.bad;
      ctx.fillRect(cx + 1, y(m.cost), bw, y(0) - y(m.cost));
      ctx.fillStyle = p.col.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      // Månedsnavn (kort), med året under januar.
      var cal = Engine.calendar((m.month - 1) * Config.monthLength + 1);
      var name = Config.monthNames[cal.month].slice(0, 3);
      ctx.fillText(cal.month === 0 ? name + ' ' + cal.year : name, cx, p.h);
    });
    ctx.strokeStyle = p.col.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    data.forEach(function (m, i) {
      var cx = pad.l + slot * i + slot / 2;
      if (i === 0) ctx.moveTo(cx, y(m.profit)); else ctx.lineTo(cx, y(m.profit));
    });
    ctx.stroke();
    return { points: data.map(function (m, i) { return { x: pad.l + slot * i + slot / 2, y: y(m.profit), i: i }; }), months: data };
  }

  return {
    $: $, h: h, fmt: fmt, short: short, trend: trend, round1: round1, pct: pct, stars: stars, bar: bar, setList: setList,
    colors: colors, prepCanvas: prepCanvas, axis: axis, lineChart: lineChart, monthChart: monthChart
  };
})();
