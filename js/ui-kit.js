// Felles byggeklosser for visningen: elementer, tallformat, lister, stolper og grafer.
// Ingen tilstand her – bare funksjoner som alle visningsfilene bruker.
var UIKit = (function () {
  // Beløp: fra 1 million kort («2,5 mill. kr»), ellers fullt («350 000 kr»). Kassa i toppfeltet bruker Engine.formatMoney.
  function fmt(n) { return Math.abs(n) >= 1e6 ? short(n) + ' kr' : Engine.formatMoney(n); }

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
    if (a >= 1e9) return s + Engine.num((Math.round(a / 1e8) / 10)) + ' mrd.';
    if (a >= 1e6) return s + Engine.num((Math.round(a / 1e5) / 10)) + ' mill.';
    if (a >= 1e4) return s + Engine.num(Math.round(a / 1e3)) + ' k';
    return s + Engine.num(Math.round(a)) + ' kr';
  }

  // Pil og farge for endring: ▲ opp, ▼ ned, ▬ uendret. Tegnet gjør at det ikke bare er fargen som forteller.
  function trend(now, before) {
    if (before === undefined || before === null) return { sign: '', cls: '' };
    if (now > before) return { sign: '▲', cls: 'good' };
    if (now < before) return { sign: '▼', cls: 'bad' };
    return { sign: '▬', cls: 'muted' };
  }

  // Fase 42: «▲ mot dagen før», men «som dagen før» når tallet er likt.
  function trendNote(tr, before) {
    if (!tr || !tr.sign) return '';
    return tr.cls === 'muted' ? 'som ' + before : tr.sign + ' mot ' + before;
  }

  function round1(n) { return Engine.num((Math.round(n * 10) / 10)); }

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
    var root = document.documentElement;
    var key = (root.getAttribute('data-theme') || '') + '|' + (root.getAttribute('data-contrast') || '') + '|' +
      (root.getAttribute('data-cvd') || '') + '|' + (root.getAttribute('data-text') || '') +
      (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'L' : 'D');
    if (colorCache && colorKey === key) return colorCache;
    var css = getComputedStyle(document.documentElement);
    function v(n) { return css.getPropertyValue(n).trim(); }
    colorKey = key;
    colorCache = { muted: v('--muted'), border: v('--border'), accent: v('--accent'), good: v('--good'), bad: v('--bad'), text: v('--text'),
      fs: Number(v('--fs')) || 1, cvd: root.getAttribute('data-cvd') === 'on' };   // fase 130
    return colorCache;
  }
  // Fase 130: skrift i grafene følger tekststørrelsen.
  function font(px, col) { return Math.round(px * ((col || colors()).fs || 1)) + 'px system-ui, sans-serif'; }
  // Fase 130: for fargeblinde er bra/dårlig også en form – trekant opp eller ned.
  function markDot(ctx, cx, cy, r, bad, col) {
    if (!col.cvd) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); return; }
    var s = r * 1.35, d = bad ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(cx, cy + d * s);
    ctx.lineTo(cx - s, cy - d * s * 0.7);
    ctx.lineTo(cx + s, cy - d * s * 0.7);
    ctx.closePath();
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
    ctx.font = font(11);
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
    var pad = { l: 64, r: 8, t: opts.legend ? 28 : 12, b: 20 };   // plass til forklaringen over grafen
    if (!data.length) {
      p.ctx.fillStyle = p.col.muted;
      p.ctx.fillText(opts.empty || 'Ingen data ennå', pad.l, p.h / 2);
      return;
    }
    var extra = opts.extra || [];   // flere linjer: [{ data, color, dash, offset, dots, tip }] – offset: første x-plass (fase 20)
    var all = extra.reduce(function (a2, e) { return a2.concat(e.data); }, data.slice());
    var min = Math.min.apply(null, all), max = Math.max.apply(null, all);
    if (opts.minZero) min = Math.min(0, min);
    if (opts.minMax !== undefined) max = Math.max(opts.minMax, max);
    if (opts.margin && !opts.minZero) {   // luft over og under linjen (andel av spennet, minst 2 % av verdien)
      var mg = Math.max((max - min) * opts.margin, Math.abs(max) * 0.02);
      min -= mg; max += mg;
    }
    if (min === max) { max += 1; min -= opts.minZero ? 0 : 1; }
    var y = axis(p, min, max, pad, opts.fmtY);
    var slots = Math.max(data.length, opts.slots || data.length);
    var plotW = p.w - pad.l - pad.r;
    function x(i) { return pad.l + (slots <= 1 ? 0 : i / (slots - 1) * plotW); }
    var ctx = p.ctx;
    ctx.strokeStyle = p.col[opts.color] || opts.color || p.col.accent;   // navn (good, bad …) eller en farge
    ctx.lineWidth = 2;
    ctx.beginPath();
    data.forEach(function (v, i) { if (i === 0) ctx.moveTo(x(i), y(v)); else ctx.lineTo(x(i), y(v)); });
    ctx.stroke();
    // Bare ett punkt: en prikk, så grafen ikke ser tom ut.
    function single(d, col) { if (d.length !== 1) return; ctx.beginPath(); ctx.arc(x(0), y(d[0]), 4, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); }
    single(data, ctx.strokeStyle);
    extra.forEach(function (e) {
      var off = e.offset || 0;
      ctx.strokeStyle = e.color === 'bad' ? p.col.bad : e.color === 'good' ? p.col.good : e.color === 'muted' ? p.col.muted : (e.color || p.col.muted);
      single(e.data, ctx.strokeStyle);
      ctx.setLineDash(e.dash ? [6, 4] : p.col.cvd && e.color === 'bad' ? [2, 3] : []);   // fase 130: dårlig er også prikket
      ctx.beginPath();
      e.data.forEach(function (v, i) { if (i === 0) ctx.moveTo(x(i + off), y(v)); else ctx.lineTo(x(i + off), y(v)); });
      ctx.stroke();
      ctx.setLineDash([]);
      // Små prikker på linjen (f.eks. regninger og innbetalinger)
      (e.dots || []).forEach(function (d) {
        if (d.i < 0 || d.i >= e.data.length) return;
        markDot(ctx, x(d.i + off), y(e.data[d.i]), 3, d.cls === 'bad', p.col);
        ctx.fillStyle = d.cls === 'bad' ? p.col.bad : p.col.good;
        ctx.fill();
      });
    });
    // Forklaring øverst til høyre: [{ label, color }]
    if (opts.legend) {
      ctx.font = font(12, p.col);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      var lx = p.w - pad.r - 4;
      opts.legend.slice().reverse().forEach(function (l) {
        var c = l.color === 'bad' ? p.col.bad : l.color === 'good' ? p.col.good : l.color === 'muted' ? p.col.muted : (l.color || p.col.accent);
        ctx.fillStyle = p.col.text;
        ctx.fillText(l.label, lx, 4);
        var tw = ctx.measureText(l.label).width;
        ctx.fillStyle = c;
        ctx.fillRect(lx - tw - 14, 9, 10, 3);
        lx -= tw + 26;
      });
    }
    // Prikker for hendelser (grønn = bra, rød = dårlig)
    (opts.dots || []).forEach(function (d) {
      if (d.i < 0 || d.i >= data.length) return;
      markDot(ctx, x(d.i), y(data[d.i]), 4, d.cls === 'bad', p.col);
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
    var points = data.map(function (v, i) { return { x: x(i), y: y(v), i: i }; });
    // Linjer med tip: true får også punkter; i fortsetter etter hovedlinjen (offset + plass).
    extra.forEach(function (e) {
      if (!e.tip) return;
      var off = e.offset || 0;
      e.data.forEach(function (v, i) { if (off + i >= data.length) points.push({ x: x(off + i), y: y(v), i: off + i }); });
    });
    return { points: points };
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
      if (p.col.cvd) {   // fase 130: kostnadene er skravert, så de skilles fra omsetningen uten farge
        ctx.save(); ctx.beginPath(); ctx.rect(cx + 1, y(m.cost), bw, y(0) - y(m.cost)); ctx.clip();
        ctx.strokeStyle = 'rgba(0, 0, 0, .45)'; ctx.lineWidth = 1.5;
        for (var hy = y(m.cost) - bw; hy < y(0) + bw; hy += 4) { ctx.beginPath(); ctx.moveTo(cx + 1, hy + bw); ctx.lineTo(cx + 1 + bw, hy); ctx.stroke(); }
        ctx.restore();
      }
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

  // Minigraf (SVG) for et lite kort: grønn når siste verdi er over første, ellers rød.
  function sparkline(data, label) {
    var NS = 'http://www.w3.org/2000/svg', W = 96, H = 28;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'sparkline');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('role', 'img');
    if (label) svg.setAttribute('aria-label', label);
    if (!data || data.length < 2) { svg.classList.add('empty'); return svg; }
    var min = Math.min.apply(null, data), max = Math.max.apply(null, data), range = max - min || 1;
    var pts = data.map(function (v, i) {
      return (i / (data.length - 1) * W).toFixed(1) + ',' + (H - 2 - (v - min) / range * (H - 4)).toFixed(1);
    });
    var up = data[data.length - 1] >= data[0];
    svg.classList.add(up ? 'up' : 'down');
    var area = document.createElementNS(NS, 'polygon');
    area.setAttribute('points', '0,' + H + ' ' + pts.join(' ') + ' ' + W + ',' + H);
    area.setAttribute('class', 'spark-area');
    var line = document.createElementNS(NS, 'polyline');
    line.setAttribute('points', pts.join(' '));
    line.setAttribute('class', 'spark-line');
    line.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.appendChild(area);
    svg.appendChild(line);
    return svg;
  }

  // Stablet flategraf: series = [{ data, color, label }] (nederst først). Returnerer punkter for chartTip.
  function stackChart(canvas, series, opts) {
    opts = opts || {};
    var p = prepCanvas(canvas, opts.height || 200);
    if (!p) return null;
    var pad = { l: 64, r: 8, t: 32, b: 20 };   // plass til forklaringen over grafen
    var n = series.length ? series[0].data.length : 0;
    if (n < 1) {
      p.ctx.fillStyle = p.col.muted;
      p.ctx.fillText(opts.empty || 'Ingen data ennå', pad.l, p.h / 2);
      return null;
    }
    var tops = [];
    for (var i = 0; i < n; i++) tops.push(series.reduce(function (s2, se) { return s2 + Math.max(0, se.data[i] || 0); }, 0));
    var y = axis(p, 0, Math.max(1, Math.max.apply(null, tops)), pad, opts.fmtY);
    var slots = Math.max(n, opts.slots || n), plotW = p.w - pad.l - pad.r;
    function x(k) { return pad.l + (slots <= 1 ? plotW / 2 : k / (slots - 1) * plotW); }
    var ctx = p.ctx, base = [];
    for (i = 0; i < n; i++) base.push(0);
    series.forEach(function (se) {
      var top = base.map(function (b, k) { return b + Math.max(0, se.data[k] || 0); });
      var c = se.color === 'muted' ? p.col.muted : se.color === 'good' ? p.col.good : se.color === 'accent' ? p.col.accent : se.color;
      ctx.beginPath();
      top.forEach(function (v, k) { if (k === 0) ctx.moveTo(x(k), y(v)); else ctx.lineTo(x(k), y(v)); });
      for (var k = n - 1; k >= 0; k--) ctx.lineTo(x(k), y(base[k]));
      ctx.closePath();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = c;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = c;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      top.forEach(function (v, k) { if (k === 0) ctx.moveTo(x(k), y(v)); else ctx.lineTo(x(k), y(v)); });
      ctx.stroke();
      base = top;
    });
    if (n === 1) {   // bare ett punkt: vis det som en prikk
      ctx.fillStyle = p.col.text;
      ctx.beginPath(); ctx.arc(x(0), y(tops[0]), 3, 0, Math.PI * 2); ctx.fill();
    }
    // Forklaring øverst til venstre
    ctx.font = font(12, p.col);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    var lx = pad.l;
    series.forEach(function (se) {
      var c = se.color === 'muted' ? p.col.muted : se.color === 'good' ? p.col.good : se.color === 'accent' ? p.col.accent : se.color;
      ctx.fillStyle = c;
      ctx.fillRect(lx, 4, 10, 10);
      ctx.fillStyle = p.col.text;
      ctx.fillText(se.label, lx + 14, 3);
      lx += ctx.measureText(se.label).width + 30;
    });
    return { points: tops.map(function (v, k) { return { x: x(k), y: y(v), i: k }; }) };
  }

  // ---------- Verdier i grafer ved peker eller trykk ----------
  // geomFn() gir { points: [{ x, y, i }], tip(i) → [linjer] } fra siste tegning.
  function chartTip(canvas, tipEl, dotEl, geomFn) {
    function show(e) {
      var g = canvas.__geom || geomFn();   // fase 31: grafen kan ha blitt tegnet senere (utenfor skjermen)
      if (!g || !g.points || !g.points.length) { hide(); return; }
      var rect = canvas.getBoundingClientRect();
      var mx = e.clientX - rect.left;
      var best = g.points[0];
      g.points.forEach(function (pt) { if (Math.abs(pt.x - mx) < Math.abs(best.x - mx)) best = pt; });
      tipEl.innerHTML = '';
      g.tip(best.i).forEach(function (line, n) { tipEl.appendChild(h(n === 0 ? 'strong' : 'div', { text: line })); });
      tipEl.hidden = false;
      tipEl.style.left = Math.max(4, Math.min(rect.width - tipEl.offsetWidth - 4, best.x - tipEl.offsetWidth / 2)) + 'px';
      tipEl.style.top = Math.max(0, best.y - tipEl.offsetHeight - 12) + 'px';
      if (dotEl) { dotEl.hidden = false; dotEl.style.left = (best.x - 5) + 'px'; dotEl.style.top = (best.y - 5) + 'px'; }
    }
    function hide() { tipEl.hidden = true; if (dotEl) dotEl.hidden = true; }
    canvas.addEventListener('mousemove', show);
    canvas.addEventListener('pointerdown', show);
    canvas.addEventListener('mouseleave', hide);
    return { hide: hide };
  }

  // ---------- Forklaringer («i») ----------
  // Etiketter som begynner med et av disse ordene, får et lite «i» med forklaring (se addInfo).
  var GLOSSARY = [
    ['Selskapets verdi', 'Snittoverskuddet de siste 12 månedene × 12, pluss datterselskapene og leverandørene du eier, og kassa minus gjeld. Én dårlig måned trekker bare litt ned. Brukes til rangeringen, lånegrensen, kursen og formuen din.'],
    ['Konsernverdi', 'Snittoverskuddet de siste 12 månedene × 12, pluss datterselskapene og leverandørene du eier, og kassa minus gjeld. Én dårlig måned trekker bare litt ned. Brukes til rangeringen, lånegrensen, kursen og formuen din.'],
    ['Omdømme som leder', 'Hva folk mener om deg som leder. Påvirker selskapets omdømme og verdi. Stiger med gode resultater, gaver og prestisje, faller ved skandaler.'],
    ['Omdømme', 'Hva kundene mener om bedriften (0–100). Høyt omdømme gir flere kunder og gjør det lettere å ta høyere pris.'],
    ['Merkevare', 'Hvor kjent bedriften er. Bygges av kampanjer og synker sakte. Sterk merkevare gir flere kunder og beskytter mot konkurrentene.'],
    ['Markedsandel', 'Hvor stor del av kundene i byen som handler hos deg i stedet for hos konkurrentene.'],
    ['Kvalitet', 'Råvarenes kvalitet ganges med antall kunder. Bedre leverandører og produktutvikling gir høyere kvalitet.'],
    ['Leverandørkreditt', 'Hvor mye du kan handle hos leverandørene og betale senere. Blir det fullt, må du betale med en gang.'],
    ['Stress', 'Over 75 er farlig: du jobber dårligere, og ved 100 går du på en smell. Ferie, fritid og eiendeler senker stresset.'],
    ['Helse', 'Faller med alder og høyt stress. Blir helsa 0, dør du, og uten voksen arving er spillet over.'],
    ['Press fra aksjonærene', 'Stiger når resultatene er dårligere enn aksjonærene forventer. For høyt press kan gjøre at du blir sparket.'],
    ['Skatt', 'Skatt på overskuddet. Datterselskaper betaler skatt i landet de ligger i; hjemmebedriften betaler 22 % i Norge, med fradrag for tidligere underskudd.'],
    ['Lokal konkurranse', 'Hvor mye av kundene konkurrentene i landet tar fra datterselskapene dine der.'],
    ['Kostnadsnivå', 'Hvor dyrt det er å drive i landet, sammenlignet med Norge (100 %).'],
    ['Markedsstørrelse', 'Hvor mange kunder landet har, sammenlignet med Norge.'],
    ['Purregebyr', 'Gebyr når en regning ikke blir betalt i tide. Etter 14 dager kan kreditor begjære deg konkurs.'],
    ['Familiens formue', 'Privat formue, eiendeler, investeringer og din andel av selskapet. Dette teller mest i poengsummen.'],
    ['Rivalisering', 'Hvor sint rivalen er på deg. Stiger når du kutter prisen, kjører kampanjer og tar markedet. Ved 80 kan de prøve å kjøpe deg opp.'],
    ['Motivasjon', 'Motiverte ansatte jobber mer. Lønn over markedslønn, godt omdømme og en personalleder hjelper.'],
    ['Lojalitet', 'Lojale ansatte lar seg ikke lokke bort av konkurrentene. Stiger sakte over tid og ved lønnsøkning.'],
    ['Papirarbeid', 'Regninger, fakturaer og skjemaer. Hoper det seg opp, blir regninger betalt for sent og kundene får ikke fakturaer.'],
    ['Aksjekurs', 'Prisen på én aksje. Følger resultatene og forventningene til selskapet.']
  ];

  function glossaryFor(label) {
    var t = label.trim().toLowerCase();
    for (var i = 0; i < GLOSSARY.length; i++) {
      if (t.indexOf(GLOSSARY[i][0].toLowerCase()) === 0) return GLOSSARY[i];
    }
    return null;
  }

  // Legger et «i» bak etiketter med et kjent begrep inne i root. Trygg å kalle ofte.
  function addInfo(root) {
    if (!root) return;
    root.querySelectorAll('dt, .kpi-label, .rival-meter > span, .person .bars > span').forEach(function (lab) {
      if (lab.querySelector('.info')) return;
      var g = glossaryFor(lab.textContent);
      if (!g) return;
      lab.appendChild(h('button', { class: 'info', type: 'button', 'data-info': g[0], 'aria-label': 'Hva betyr ' + g[0].toLowerCase() + '?', text: 'i' }));
    });
  }

  // Ett felles forklaringsvindu, åpnes ved klikk/trykk på et «i».
  var infoBox = null;
  function initInfo() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('.info');
      if (!b) { if (infoBox) { infoBox.remove(); infoBox = null; } return; }
      e.preventDefault();
      e.stopPropagation();
      var same = infoBox && infoBox.dataset.term === b.dataset.info;
      if (infoBox) { infoBox.remove(); infoBox = null; }
      if (same) return;
      // Fase 88: et «i» kan også bære en egen forklaring (data-note), f.eks. kortets faste forklaring.
      var g = b.dataset.note ? [b.dataset.title || '', b.dataset.note] : GLOSSARY.find(function (x) { return x[0] === b.dataset.info; });
      infoBox = h('div', { class: 'info-box' + (b.dataset.note ? ' note' : ''), role: 'tooltip', 'data-term': b.dataset.info },
        [g[0] ? h('strong', { text: g[0] }) : null, h('div', { text: g[1] })]);
      document.body.appendChild(infoBox);
      var r = b.getBoundingClientRect();
      var w = Math.min(b.dataset.note ? 360 : 300, window.innerWidth - 24);
      infoBox.style.width = w + 'px';
      infoBox.style.left = Math.max(12, Math.min(window.innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + 'px';
      var top = r.bottom + 8;
      if (top + infoBox.offsetHeight > window.innerHeight - 8) top = r.top - infoBox.offsetHeight - 8;
      infoBox.style.top = top + 'px';
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && infoBox) { infoBox.remove(); infoBox = null; } });
    window.addEventListener('scroll', function () { if (infoBox) { infoBox.remove(); infoBox = null; } }, { passive: true });
  }

  // Kopierer kolonneoverskriftene inn i hver celle (data-label), så tabellen kan vises som kort på mobil.
  function labelCells(table) {
    if (!table) return;
    var heads = Array.prototype.map.call(table.querySelectorAll('thead th'), function (th) { return th.textContent.trim(); });
    table.querySelectorAll('tbody tr').forEach(function (tr) {
      Array.prototype.forEach.call(tr.children, function (td, i) {
        if (heads[i]) td.setAttribute('data-label', heads[i]); else td.removeAttribute('data-label');
      });
    });
  }

  // Ikon foran en tittel (emoji, skjult for skjermlesere).
  // Fase 83: emoji i titler, valgkort, logg og varsler tegnes med ikonsettet (index.html, <symbol id="i-…">).
  // Emoji som ikke står her, vises som før (tekst). Nøklene er uten U+FE0F.
  var EMOJI_ICONS = {};
  [['ball', '⚽'], ['plane', '✈ 🛩 🛫 🛬'], ['konsern', '🌍 🌏 🌎 🌐'], ['crane', '🏗'], ['brick', '🧱'], ['logg', '🏆'], ['fire', '🔥'],
    ['handshake', '🤝'], ['trend', '📈 ↗'], ['trenddown', '📉 ↘'], ['alert', '⚠ 🚨'], ['rocket', '🚀 🧑‍🚀 👩‍🚀 🔴'], ['shield', '🛡'],
    ['finans', '🏦 🏛'], ['building', '🏢 🏨 🏬'], ['city', '🏙 🏘'], ['moon', '🌕'], ['sprout', '🌱 🌳 🌾'], ['tie', '👔 💼 🧑‍💼 👩‍💼 👨‍💼'],
    ['party', '🎉 🎂'], ['sun', '☀ 🌅 🏖 🏝 🏜'], ['news', '📰'], ['stadium', '🏟'], ['factory', '🏭'], ['book', '📚'], ['doc', '📜 📄'],
    ['ballot', '🗳'], ['candle', '🕯'], ['crown', '👑'], ['heartbreak', '💔'], ['wrench', '🔧 🛠 🔨'], ['medal', '🏅 🥇'],
    ['cap', '🎓 🧑‍🎓'], ['cart', '🛒'], ['compass', '🧭'], ['home', '🏠 🏡'], ['bars', '📊'], ['ansatte', '👥'],
    ['flask', '🧪 🔬'], ['coins', '💰 💵 💸'], ['calendar', '📅'], ['card', '💳'], ['dove', '🕊'], ['coffee', '☕'],
    ['shirt', '👕 👚'], ['phone', '📱 📲'], ['scales', '⚖'], ['bag', '🛍'], ['ship', '🚢 🛥 ⚓'], ['bolt', '⚡ 🔋 🔌'],
    ['mountain', '🏔 ⛰'], ['sparkle', '✨'], ['image', '🖼'], ['satellite', '🛰 📡'], ['pickaxe', '⛏'], ['burst', '💥'],
    ['pause', '⏸'], ['child', '👶 🧒'], ['bulb', '💡'], ['bell', '🔔'], ['marked', '🚚'], ['map', '🗺 📐 🛣'], ['star', '⭐ 🌟'],
    ['tv', '📺'], ['drift', '🏪'], ['medical', '🩹 🏥 🩺 💊'], ['gem', '💍 💎'], ['flow', '💱 🔁 ♻'], ['flag', '🪧 🏁'],
    ['lock', '🔒 🔓'], ['key', '🔑'], ['gift', '🎁'], ['todo', '📋'], ['megaphone', '📣'], ['mic', '🎤'], ['hourglass', '⏳'],
    ['privat', '❤'], ['box', '📦'], ['link', '🔗'], ['list', '🧾'], ['target', '🎯'], ['seal', '📃'],
    ['wave', '🌊 🌪'], ['rock', '🪨'], ['bird', '🦅'], ['snow', '🧊 ❄'], ['comet', '🌠 ☄'], ['galaxy', '🌌'], ['bread', '🥐 🍞']
  ].forEach(function (row) { row[1].split(' ').forEach(function (e) { EMOJI_ICONS[e] = row[0]; }); });
  function emojiIcon(ch) { return ch ? EMOJI_ICONS[String(ch).replace(/\uFE0F/g, '')] || null : null; }
  function svgIcon(id, cls) {
    var ns = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(ns, 'svg');
    s.setAttribute('class', 'icon ' + (cls || ''));
    s.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#i-' + id);
    s.appendChild(use);
    return s;
  }
  function icon(ch) {
    if (!ch) return null;
    var id = emojiIcon(ch);
    return id ? h('span', { class: 'emoji-icon has-svg', 'aria-hidden': 'true', 'data-icon': id }, [svgIcon(id)])
      : h('span', { class: 'emoji-icon', 'aria-hidden': 'true', text: ch });
  }
  // Ikonet i et valgkort (.vc-icon) og i varsler: ikon fra settet når emojien har et, ellers teksten.
  function iconBox(ch, cls) {
    var id = emojiIcon(ch);
    return id ? h('span', { class: cls + ' has-svg', 'aria-hidden': 'true', 'data-icon': id }, [svgIcon(id)])
      : h('span', { class: cls, 'aria-hidden': 'true', text: ch || '' });
  }
  // Tekst som starter med en emoji («👔 Tuva: …»): gir { id, rest } når emojien har et ikon, ellers null.
  var LEAD_RE = /^([^\s\wæøåÆØÅ«»"'(\[\-–−+.,:;!?0-9]+)\s+([\s\S]*)$/;
  var LEAD_KEEP = { '🏆': true };   // prestasjonene beholder pokalen i teksten
  function leadIcon(text) {
    var m = LEAD_RE.exec(String(text || ''));
    if (!m || LEAD_KEEP[m[1]]) return null;
    var id = emojiIcon(m[1]);
    return id ? { id: id, rest: m[2], emoji: m[1] } : null;
  }
  // Tekst med ikonet foran i stedet for emojien (logg og små varsler).
  function withLead(text, cls) {
    var l = leadIcon(text);
    if (!l) return null;
    return [h('span', { class: (cls || 'lead-icon') + ' has-svg', 'aria-hidden': 'true', 'data-icon': l.id }, [svgIcon(l.id)]), l.rest];
  }
  // Merke med landkode (flagg-emoji vises ikke på Windows).
  var COUNTRY_CODES = { norge: 'NO', sverige: 'SE', danmark: 'DK', tyskland: 'DE', uk: 'GB', usa: 'US', japan: 'JP', brasil: 'BR', australia: 'AU', emiratene: 'AE', nigeria: 'NG', sorafrika: 'ZA', argentina: 'AR', mars: 'MA' };   // fase 106: Mars
  function countryBadge(id) {
    return h('span', { class: 'country-code', 'aria-hidden': 'true', text: COUNTRY_CODES[id] || id.slice(0, 2).toUpperCase() });
  }
  function titled(text, ch) { return h('strong', { class: 'with-icon' }, [icon(ch), h('span', { text: text })]); }

  // Liten statuslapp på høyre side av et valgkort: «Lansert», «Bygget», «12 d igjen».
  function pill(text, tone) { return h('span', { class: 'pill ' + (tone || 'good'), text: text }); }

  // ---------- Fase 25 ----------

  // Bekreftelse i spillets stil (i stedet for confirm). opts: { ok, cancel, danger, title }.
  // Testene kan svare på forhånd med localStorage['konglomerat-test-answer'] = 'yes' | 'no'.
  var askCallback = null;
  function ask(text, opts, onYes) {
    if (typeof opts === 'function') { onYes = opts; opts = {}; }
    opts = opts || {};
    var pre = null;
    try { pre = localStorage.getItem('konglomerat-test-answer'); } catch (e) { /* ingen lagring */ }
    if (pre === 'yes' || pre === 'no') { window.__lastQuestion = text; if (pre === 'yes' && onYes) onYes(); return; }
    var box = $('confirm');
    if (!box) { if (window.confirm(text) && onYes) onYes(); return; }
    $('confirm-title').textContent = opts.title || 'Er du sikker?';
    $('confirm-text').textContent = text;
    var ok = $('confirm-ok');
    ok.textContent = opts.ok || 'Ja';
    ok.className = opts.danger ? 'danger' : 'primary';
    $('confirm-cancel').textContent = opts.cancel || 'Avbryt';
    askCallback = onYes || null;
    box.dataset.returnFocus = document.activeElement && document.activeElement.id ? document.activeElement.id : '';
    box.classList.remove('hidden');
    // Fase 52: farlige valg starter på «Avbryt», så Enter rett etter åpning ikke sletter noe.
    (opts.danger ? $('confirm-cancel') : ok).focus();
  }
  function closeAsk(yes) {
    var box = $('confirm');
    if (!box || box.classList.contains('hidden')) return;
    box.classList.add('hidden');
    var back = box.dataset.returnFocus && $(box.dataset.returnFocus);
    if (back) back.focus({ preventScroll: true });
    var cb = askCallback;
    askCallback = null;
    if (yes && cb) cb();
  }
  function initAsk() {
    var box = $('confirm');
    if (!box) return;
    $('confirm-ok').addEventListener('click', function () { closeAsk(true); });
    $('confirm-cancel').addEventListener('click', function () { closeAsk(false); });
    box.addEventListener('click', function (e) { if (e.target === box) closeAsk(false); });
    document.addEventListener('keydown', function (e) {
      if (box.classList.contains('hidden')) return;
      // Mens dialogen er åpen, går ingen hurtigtaster videre (mellomrom skal trykke knappen, ikke starte tiden).
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); closeAsk(false); }
      if (e.key === 'Tab') {
        e.preventDefault();
        var ok = $('confirm-ok'), no = $('confirm-cancel');
        (document.activeElement === ok ? no : ok).focus();
      }
    }, true);
  }
  function asking() { var b = $('confirm'); return !!b && !b.classList.contains('hidden'); }

  // Fase 90: bryterne for systemene (innstillingene og startskjermen). isOn(id) → bool, note(id) → tekst eller null.
  function systemRows(box, isOn, note, prefix) {
    box.innerHTML = '';
    Focus.list().forEach(function (x) {
      var id = prefix + '-' + x.id, on = isOn(x.id), n = note ? note(x.id) : null;
      var cb = h('input', { type: 'checkbox', id: id, 'data-system': x.id });
      cb.checked = on;
      box.appendChild(h('label', { class: 'system-row' + (on ? '' : ' off'), for: id }, [
        iconBox(x.icon, 'vc-icon'),
        h('span', { class: 'system-main' }, [h('strong', { text: x.label }), h('span', { class: 'muted small', text: n || x.text })]),
        cb
      ]));
    });
  }

  // Fase 47: kjøp for mer enn 10 % av formuen spør først. Mindre kjøp kjøres med en gang (og kan angres).
  var BIG_BUY = 0.1;
  function bigBuy(state, price, what, run) {
    var worth = Personal.netWorth(state);
    if (!(price > BIG_BUY * Math.max(0, worth))) { run(); return; }
    var share = worth > 0 ? Math.round(price / worth * 100) : null;
    ask('Kjøpe ' + what + ' for ' + Engine.formatMoney(price) + '? Det er ' + (share === null || share > 100 ? 'mer enn hele formuen din' : share + ' % av formuen din') + '.',
      { title: 'Stort kjøp', ok: 'Kjøp' }, run);
  }

  // Stolpe med farge etter nivå og en kort forklaring. opts: { warn, bad (grenser i %), invert (lavt er dårlig), note, title }.
  function levelBar(value, opts) {
    opts = opts || {};
    var v = Math.max(0, Math.min(100, value)), warnAt = opts.warn === undefined ? 50 : opts.warn, badAt = opts.bad === undefined ? 90 : opts.bad;
    var lvl = opts.invert ? (v <= 100 - badAt ? 'bad' : v <= 100 - warnAt ? 'warn' : 'good') : (v >= badAt ? 'bad' : v >= warnAt ? 'warn' : 'good');
    var wrap = h('div', { class: 'level-bar' }, [bar(v, lvl, opts.title || '')]);
    if (opts.note) wrap.appendChild(h('div', { class: 'level-note ' + lvl, text: opts.note }));
    return wrap;
  }

  // Tall som teller mot ny verdi og blinker grønt eller rødt (respekterer innstillingen for animasjoner).
  var counters = new WeakMap();
  function countTo(node, value, format, flash) {
    if (!node) return;
    var c = counters.get(node);
    var anim = !window.UISettings || UISettings.animations();
    if (!c) { c = { shown: value, to: value, raf: 0 }; counters.set(node, c); node.textContent = format(value); return; }
    if (value === c.to) { if (!c.raf) { var t = format(value); if (node.textContent !== t) node.textContent = t; } return; }
    var from = c.raf ? c.shown : c.to;
    if (flash !== false && anim && Math.abs(value - from) >= 1) {
      var up = value > from;
      node.classList.remove('flash-up', 'flash-down');
      void node.offsetWidth;
      node.classList.add(up ? 'flash-up' : 'flash-down');
    }
    c.to = value;
    if (!anim) { if (c.raf) cancelAnimationFrame(c.raf); c.raf = 0; c.shown = value; node.textContent = format(value); return; }
    c.from = from; c.start = performance.now();
    if (c.raf) return;
    var step = function (now) {
      var t = Math.min(1, (now - c.start) / 500), e = 1 - Math.pow(1 - t, 3);
      c.shown = t >= 1 ? c.to : c.from + (c.to - c.from) * e;
      node.textContent = format(c.shown);
      c.raf = t < 1 ? requestAnimationFrame(step) : 0;
    };
    c.raf = requestAnimationFrame(step);
  }

  // Nøkkeltallskort som oppdateres på stedet (fase 25), slik at tallene kan telle og blinke.
  // list = [{ key, label, value (tekst) | raw + format, cls, note, noteCls, spark (tall), title, extra }]
  function kpiCards(box, list) {
    var keep = {};
    list.forEach(function (k, i) {
      var key = k.key || k.label;
      keep[key] = true;
      var card = box.querySelector('[data-kpi="' + key + '"]');
      if (!card) {
        card = h('div', { class: 'kpi-card', 'data-kpi': key }, [
          h('span', { class: 'kpi-label' }), h('span', { class: 'kpi-big' }), h('span', { class: 'kpi-trend' }), h('span', { class: 'kpi-extra' })
        ]);
      }
      if (box.children[i] !== card) box.insertBefore(card, box.children[i] || null);
      var lab = card.children[0], big = card.children[1], note = card.children[2], extra = card.children[3];
      // Fase 31: skriv bare det som er endret (kortene oppdateres hver tegning).
      if (lab.textContent !== k.label) lab.textContent = k.label;
      var bigCls = 'kpi-big ' + (k.cls || '');
      if (big.className !== bigCls) big.className = bigCls;
      if (k.raw !== undefined && k.format) countTo(big, k.raw, k.format);
      else if (big.textContent !== String(k.value)) big.textContent = k.value;
      var noteCls = 'kpi-trend ' + (k.noteCls || 'muted');
      if (note.className !== noteCls) note.className = noteCls;
      if (note.textContent !== (k.note || '')) note.textContent = k.note || '';
      note.hidden = !k.note;
      if (k.title) { if (card.title !== k.title) card.title = k.title; } else card.removeAttribute('title');
      var sparkKey = k.spark ? k.spark.join(',') : '';
      if (card.dataset.spark !== sparkKey) {
        card.dataset.spark = sparkKey;
        var old = card.querySelector('.sparkline');
        if (old) old.remove();
        card.classList.toggle('has-spark', !!(k.spark && k.spark.length > 1));
        if (k.spark && k.spark.length > 1) card.appendChild(sparkline(k.spark, k.label + ', siste ' + k.spark.length + ' måneder'));
      }
      var extraKey = k.extra ? k.extra.outerHTML : '';
      if (extra.dataset.key !== extraKey) {
        extra.dataset.key = extraKey;
        extra.innerHTML = '';
        if (k.extra) extra.appendChild(k.extra);
      }
      extra.hidden = !k.extra;
    });
    Array.prototype.slice.call(box.children).forEach(function (c) { if (!c.dataset.kpi || !keep[c.dataset.kpi]) c.remove(); });
  }
  // Siste n måneder av et felt i monthHistory (til minigrafene)
  function history(state, field, n) {
    return state.monthHistory.slice(-(n || 12)).map(function (m) { return m[field] || 0; });
  }

  // Glidere (fase 25): mens du drar i en glider, tegnes ikke kortet den ligger i på nytt.
  var slidingNow = false;
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pointerdown', function (e) { if (e.target && e.target.type === 'range') slidingNow = true; }, true);
    // Fase 47: fyllet i stolpen følger glideren mens du drar
    window.addEventListener('input', function (e) { if (e.target && e.target.classList && e.target.classList.contains('range')) setFill(e.target); }, true);
    // Fase 41: når glideren slippes, tegnes kortet på nytt (også når tiden står), så glideren hopper til verdien som gjelder.
    var slideEnd = function () {
      if (!slidingNow) return;
      slidingNow = false;
      window.dispatchEvent(new Event('konglomerat-slide-end'));
    };
    window.addEventListener('pointerup', slideEnd, true);
    window.addEventListener('pointercancel', slideEnd, true);
  }
  function sliding() { return slidingNow; }
  function range(opts) {
    var r = h('input', { type: 'range', class: 'range', min: String(opts.min), max: String(opts.max), step: String(opts.step || 1),
      'aria-label': opts.label || '' });
    Object.keys(opts.data || {}).forEach(function (k) { r.dataset[k] = opts.data[k]; });
    r.value = String(opts.value);
    if (opts.disabled) r.disabled = true;
    setFill(r);   // fase 47: riktig fyll fra start (ikke 50 % til setRange kalles)
    return r;
  }
  function setFill(r) {
    var min = Number(r.min), max = Number(r.max), v = Number(r.value);
    r.style.setProperty('--fill', (max > min ? Math.max(0, Math.min(100, (v - min) / (max - min) * 100)) : 0) + '%');
  }
  function setRange(r, min, max, value, disabled) {
    if (!r || (slidingNow && document.activeElement === r)) return;
    r.min = String(min); r.max = String(max);
    if (document.activeElement !== r || !slidingNow) r.value = String(value);
    r.disabled = !!disabled;
    r.style.setProperty('--fill', (max > min ? (value - min) / (max - min) * 100 : 0) + '%');
  }

  // Månedsnavn til etiketter: «okt.», «des.»
  function monthShort(day) {
    var name = Config.monthNames[Engine.calendar(day).month];
    return name.length > 4 ? name.slice(0, 3) + '.' : name;
  }

  // ---------- Fase 31: grafer utenfor skjermen venter ----------
  // En graf som ligger under skjermkanten, tegnes først når den rulles fram (IntersectionObserver).
  // Til da gir den tilbake geometrien fra forrige tegning, og chartTip bruker canvas.__geom.
  var offscreen = typeof WeakMap !== 'undefined' ? new WeakMap() : null;   // canvas → false når den er utenfor
  var pending = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  var observer = null;
  function watch(canvas) {
    if (!observer && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          offscreen.set(en.target, !en.isIntersecting);
          var job = en.isIntersecting && pending.get(en.target);
          if (job) { pending.delete(en.target); job(); }
        });
      }, { rootMargin: '200px 0px' });
    }
    if (observer && !canvas.__watched) { canvas.__watched = true; observer.observe(canvas); }
  }
  function deferred(draw) {
    return function (canvas) {
      var args = arguments;
      if (!canvas || !offscreen) return draw.apply(null, args);
      watch(canvas);
      if (offscreen.get(canvas) === true && canvas.__drawn) {
        pending.set(canvas, function () { canvas.__geom = draw.apply(null, args); });
        return canvas.__geom;
      }
      pending.delete(canvas);
      canvas.__geom = draw.apply(null, args);
      canvas.__drawn = true;
      return canvas.__geom;
    };
  }
  lineChart = deferred(lineChart);
  monthChart = deferred(monthChart);
  stackChart = deferred(stackChart);

  // ---------- Fase 34: «⋯»-meny for farlige handlinger (selg, si opp, spark) ----------
  // key må være unik og stabil (f.eks. 'staff-12'): menyen holdes åpen selv om kortet tegnes på nytt mens tiden går.
  // Knappene beholder data-attributtene sine, så handlingene går via de vanlige lytterne i fanene.
  var openMenu = null;
  // Fase 147: knapper med data-act="system:handling" (og data-arg, data-arg2) går til handlers.act.
  // Spørsmål, store kjøp og angring står i tabellen i main.js; knappens dataset sendes med som info (navn og beløp slik knappen viser dem).
  function actButton(handlers, b, done) {
    var v = String(b.dataset.act || ''), i = v.indexOf(':');
    if (i < 0 || !handlers || !handlers.act) return false;
    return handlers.act(v.slice(0, i), v.slice(i + 1), b.dataset.arg, b.dataset.arg2, { info: b.dataset, done: done });
  }

  function moreMenu(key, buttons, label) {
    var items = (buttons || []).filter(Boolean);
    if (!items.length) return null;
    var list = h('div', { class: 'more-menu-list', role: 'menu' }, items.map(function (b) { b.classList.add('menu-item'); b.setAttribute('role', 'menuitem'); return b; }));
    var d = h('details', { class: 'more-menu', 'data-menu': key }, [
      h('summary', { class: 'small secondary', 'aria-label': label || 'Flere valg', title: label || 'Flere valg', text: '⋯' }), list
    ]);
    if (openMenu === key) d.open = true;
    // Klikket på «⋯» registreres med en gang (toggle kommer først etterpå), så en ny tegning rett etter holder den åpen.
    d.firstChild.addEventListener('click', function () { openMenu = d.open ? null : key; });
    d.addEventListener('toggle', function () {
      if (d.open) {
        openMenu = key;
        document.querySelectorAll('details.more-menu[open]').forEach(function (o) { if (o !== d) o.open = false; });
      } else if (openMenu === key && d.isConnected) openMenu = null;
    });
    list.addEventListener('click', function (e) { if (e.target.closest('button')) { openMenu = null; d.open = false; } });
    return d;
  }
  function initMoreMenus() {
    document.addEventListener('click', function (e) {
      if (e.target.closest('details.more-menu')) return;
      openMenu = null;
      document.querySelectorAll('details.more-menu[open]').forEach(function (o) { o.open = false; });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !openMenu) return;
      var d = document.querySelector('details.more-menu[open]');
      openMenu = null;
      if (d) { d.open = false; d.querySelector('summary').focus(); }
    });
  }
  if (typeof document !== 'undefined') initMoreMenus();

  // ---------- Fase 34: faner inne i et kort (.pane-tabs med data-pane-btn, .pane) ----------
  // Valget huskes i localStorage per kort (visningsvalg, ikke i state).
  function showPane(paneId) {
    var pane = document.getElementById(paneId);
    if (!pane) return;
    var card = pane.closest('.card, .dialog');   // fase 50: også i dialoger (innstillingene)
    card.querySelectorAll('.pane').forEach(function (p) { p.hidden = p !== pane; });
    card.querySelectorAll('[data-pane-btn]').forEach(function (b) {
      var on = b.dataset.paneBtn === paneId;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    try { localStorage.setItem('konglomerat-pane-' + card.id, paneId); } catch (e) { /* ignorer */ }
  }
  function initPanes() {
    document.querySelectorAll('.pane-tabs').forEach(function (tabs) {
      var card = tabs.closest('.card, .dialog');
      var saved = null;
      try { saved = localStorage.getItem('konglomerat-pane-' + card.id); } catch (e) { /* ignorer */ }
      var first = tabs.querySelector('[data-pane-btn]').dataset.paneBtn;
      showPane(saved && document.getElementById(saved) ? saved : first);
      tabs.addEventListener('click', function (e) {
        var b = e.target.closest('[data-pane-btn]');
        if (b) showPane(b.dataset.paneBtn);
      });
    });
  }
  // Viser fanen et element ligger i (brukes når et råd eller varsel peker inn i kortet).
  function revealPane(node) {
    var pane = node && node.closest && node.closest('.pane');
    if (pane && pane.hidden) showPane(pane.id);
  }

  // ---------- Fase 34: lange forklaringer viser første setning, resten bak «Mer» ----------
  var HINT_FOLD = 120;
  function setHint(p, text) {
    if (!p) return;
    if (p.dataset.full === text) return;   // samme tekst: behold åpen/lukket
    p.dataset.full = text;
    var m = text.length > HINT_FOLD && text.match(/^(.+?[.!?])\s+(?=[A-ZÆØÅ«(])/);
    if (!m) { p.textContent = text; return; }
    var open = p.classList.contains('hint-open');
    p.textContent = m[1] + ' ';
    var rest = h('span', { class: 'hint-rest', text: text.slice(m[0].length) + ' ' });
    if (!open) rest.hidden = true;
    var btn = h('button', { type: 'button', class: 'hint-toggle', 'aria-expanded': String(open), text: open ? 'Mindre' : 'Mer' });
    btn.addEventListener('click', function () {
      var now = rest.hidden;
      rest.hidden = !now;
      p.classList.toggle('hint-open', now);
      btn.textContent = now ? 'Mindre' : 'Mer';
      btn.setAttribute('aria-expanded', String(now));
    });
    p.appendChild(rest);
    p.appendChild(btn);
  }
  // Faste forklaringer i index.html (uten id og uten elementer inni) brettes én gang ved oppstart.
  // Fase 88: lange forklaringer flyttes til et «i» ved korttittelen (cardNote); kortet viser bare tallene og valgene.
  function cardNote(h2, text) {
    var b = h2.querySelector('.card-note');
    if (b) { b.dataset.note += ' ' + text; return b; }
    var title = h2.textContent.replace(/\s+/g, ' ').trim();
    b = h('button', { class: 'info card-note', type: 'button', 'data-info': 'note:' + title, 'data-title': title, 'data-note': text,
      'aria-label': 'Om ' + title.toLowerCase(), text: 'i' });
    h2.appendChild(b);
    return b;
  }
  function foldHints(root) {
    Array.prototype.forEach.call((root || document).querySelectorAll('.hint'), function (p) {
      if (p.id || p.dataset.full !== undefined || p.children.length) return;
      var t = p.textContent.replace(/\s+/g, ' ').trim();
      if (t.length <= HINT_FOLD) return;
      var card = p.closest('section.card'), h2 = card && card.querySelector('h2');
      if (h2 && !h2.id) { cardNote(h2, t); p.remove(); return; }
      setHint(p, t);
    });
  }

  return {
    labelCells: labelCells, pill: pill, chartTip: chartTip, icon: icon, iconBox: iconBox, emojiIcon: emojiIcon, svgIcon: svgIcon, leadIcon: leadIcon, withLead: withLead, EMOJI_ICONS: EMOJI_ICONS, countryBadge: countryBadge, titled: titled, addInfo: addInfo, initInfo: initInfo, glossaryFor: glossaryFor, GLOSSARY: GLOSSARY,
    $: $, h: h, fmt: fmt, short: short, trend: trend, trendNote: trendNote, round1: round1, pct: pct, stars: stars, bar: bar, setList: setList,
    colors: colors, prepCanvas: prepCanvas, axis: axis, lineChart: lineChart, monthChart: monthChart, sparkline: sparkline, stackChart: stackChart,
    moreMenu: moreMenu, setHint: setHint, cardNote: cardNote, initPanes: initPanes, showPane: showPane, revealPane: revealPane, foldHints: foldHints, ask: ask, initAsk: initAsk, asking: asking, systemRows: systemRows, bigBuy: bigBuy, actButton: actButton, levelBar: levelBar, countTo: countTo, monthShort: monthShort, kpiCards: kpiCards, history: history, sliding: sliding, range: range, setRange: setRange
  };
})();
