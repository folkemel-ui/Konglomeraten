// Fase 37: romfarten tegnet på nytt (UISpace). Ett stort bilde for hele romprogrammet:
// bakken nederst (romsenter, byggeplass og raketten), banen i midten (jordkrumning, satellitter og romstasjon)
// og månen øverst (månebasen). Bare visning – leser state.space og skriver ingenting.
// Himmelen følger klokka hos spilleren (døgn) og måneden i spillet (årstid). Oppskytingen spilles av som animasjon.
var UISpace = (function () {
  var NS = 'http://www.w3.org/2000/svg';
  var W = 360, H = 560, GROUND = 512, PAD_X = 214;
  var uid = 0;

  function svg(tag, attrs, text) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k]); });
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function add(parent, tag, attrs, text) { return parent.appendChild(svg(tag, attrs, text)); }
  function rect(parent, x, y, w, h, cls, extra) {
    var a = { x: r1(x), y: r1(y), width: r1(Math.max(0, w)), height: r1(Math.max(0, h)), class: cls };
    Object.keys(extra || {}).forEach(function (k) { a[k] = extra[k]; });
    return add(parent, 'rect', a);
  }
  function r1(n) { return Math.round(n * 10) / 10; }
  function animOn() { return !window.UISettings || UISettings.animations(); }

  // ---------- Tid på døgnet og årstid ----------
  // Døgnet følger klokka hos spilleren, årstiden måneden i spillet. opts.hour kan overstyre (testene).
  function sky(state, opts) {
    var hour = opts && opts.hour !== undefined ? opts.hour : new Date().getHours();
    var month = Engine.calendar(state.day).month;
    var time = hour >= 7 && hour < 18 ? 'day' : (hour >= 18 && hour < 21) || (hour >= 5 && hour < 7) ? 'dusk' : 'night';
    var season = month === 11 || month <= 1 ? 'winter' : month <= 4 ? 'spring' : month <= 7 ? 'summer' : 'autumn';
    if (month === 10) season = 'winter';
    return { time: time, season: season, aurora: time === 'night' && season === 'winter' };
  }

  // ---------- Rakettene: én form per versjon ----------
  // Lagene fra bunnen og opp. part = delen i Config.space (null = fast struktur). kind styrer utseendet.
  var LAYOUTS = {
    v1: { w: 24, nose: 26, fins: 'small', layers: [
      { part: 'motor', kind: 'motor', h: 18 }, { part: 'tank', kind: 'tank', h: 40 }, { part: 'skrog', kind: 'skrog', h: 30 }, { part: 'styring', kind: 'styring', h: 18 }] },
    v2: { w: 30, nose: 0, fins: 'small', layers: [
      { part: 'motor', kind: 'motor', h: 22 }, { part: 'tank', kind: 'tank', h: 62 }, { part: 'skrog', kind: 'skrog', h: 42 },
      { part: 'styring', kind: 'styring', h: 18 }, { part: 'nyttelast', kind: 'fairing', h: 50, w: 36 }] },
    v3: { w: 30, nose: 26, fins: 'grid', layers: [
      { part: 'motor', kind: 'motor', h: 22 }, { part: 'landing', kind: 'legs', h: 10 }, { part: null, kind: 'body', h: 70 },
      { part: 'varme', kind: 'heat', h: 12 }, { part: 'styring', kind: 'styring', h: 24 }] },
    v4: { w: 32, nose: 0, fins: 'small', layers: [
      { part: 'motor', kind: 'motor', h: 24 }, { part: null, kind: 'body', h: 66 }, { part: 'livsstotte', kind: 'life', h: 20 },
      { part: 'moduler', kind: 'modules', h: 54, w: 28 }, { part: 'sol', kind: 'solar', h: 26, w: 22 }, { part: 'dokking', kind: 'dock', h: 14, w: 18 }] },
    v5: { w: 40, nose: 0, fins: 'big', layers: [
      { part: 'motor', kind: 'motor5', h: 28 }, { part: null, kind: 'body', h: 96 }, { part: 'lander', kind: 'lander', h: 28, w: 34 },
      { part: 'varme', kind: 'heat', h: 8, w: 30 }, { part: 'kapsel', kind: 'capsule', h: 30, w: 30 }] },
    // Fase 38: Mars – robot, mannskap og koloni
    v6: { w: 30, nose: 22, fins: 'small', layers: [
      { part: 'motor', kind: 'motor', h: 22 }, { part: null, kind: 'body', h: 56 }, { part: 'styring', kind: 'styring', h: 18 },
      { part: 'landing', kind: 'chute', h: 12 }, { part: 'rover', kind: 'rover', h: 24, w: 34 }] },
    v7: { w: 38, nose: 0, fins: 'big', layers: [
      { part: 'motor', kind: 'motor5', h: 28 }, { part: null, kind: 'body', h: 80 }, { part: 'skjerming', kind: 'shield', h: 14 },
      { part: 'livsstotte', kind: 'life', h: 18 }, { part: 'kapsel', kind: 'habitat', h: 36, w: 32 }, { part: 'lander', kind: 'lander', h: 24, w: 30 }] },
    v8: { w: 42, nose: 20, fins: 'big', layers: [
      { part: 'motor', kind: 'motor5', h: 30 }, { part: null, kind: 'body', h: 88 }, { part: 'fabrikk', kind: 'factory', h: 22 },
      { part: 'drivhus', kind: 'greenhouse', h: 22, w: 36 }, { part: 'habitat', kind: 'habitat', h: 32, w: 34 }] }
  };
  function layout(vid) { return LAYOUTS[vid] || LAYOUTS.v1; }
  function rocketHeight(vid) {
    var L = layout(vid);
    return L.layers.reduce(function (s, l) { return s + l.h; }, 0) + L.nose;
  }

  // Tegner én rakett med bunnen i (cx, base). info(partId) → { st, fill, q, retest }.
  function drawRocket(parent, vid, cx, base, info, opts) {
    opts = opts || {};
    var L = layout(vid), g = add(parent, 'g', { class: 'rk rk-' + vid });
    var y = base, clipBox = add(g, 'g', { class: 'rk-body' }), top = base;
    var defs = opts.defs;
    L.layers.forEach(function (layer) {
      var w = layer.w || L.w, x = cx - w / 2;
      y -= layer.h;
      var st = layer.part ? info(layer.part) : { st: opts.structure || 'done', fill: 1, q: 1 };
      var seg = add(clipBox, 'g', { class: 'rk-seg ' + st.st + ' k-' + layer.kind + qClass(st) });
      if (layer.part && opts.clickable) {
        seg.setAttribute('data-space-part', layer.part);
        seg.setAttribute('tabindex', '0');
        seg.setAttribute('role', 'button');
      }
      drawLayer(seg, layer.kind, x, y, w, layer.h, st, vid);
      // Delvis ferdig: fyll nedenfra (klipp)
      if (st.st === 'working' || st.st === 'retest') {
        var id = 'rkc' + (++uid);
        var cp = add(defs, 'clipPath', { id: id });
        rect(cp, x - 30, y + layer.h * (1 - st.fill), w + 60, layer.h * st.fill + 30, '');
        var f = add(seg, 'g', { 'clip-path': 'url(#' + id + ')', class: 'rk-progress' });
        rect(f, x, y, w, layer.h, 'rk-wip');
      }
      // Kvalitet: lapper og rust på svake deler, blank stripe på gode, og ⚠ når delen bør testes på nytt
      if (st.st === 'done' && layer.part && !opts.plain) {
        if (st.q >= 0.85) rect(seg, x + w * 0.16, y + 2, w * 0.12, layer.h - 4, 'rk-shine');
        if (st.q < 0.7) {
          rect(seg, x + w * 0.55, y + layer.h * 0.25, w * 0.22, layer.h * 0.22, 'rk-patch');
          add(seg, 'circle', { cx: r1(x + w * 0.25), cy: r1(y + layer.h * 0.7), r: 1.6, class: 'rk-rust' });
          add(seg, 'circle', { cx: r1(x + w * 0.7), cy: r1(y + layer.h * 0.8), r: 1.2, class: 'rk-rust' });
        }
        if (st.warn) add(seg, 'text', { x: r1(x + w + 8), y: r1(y + layer.h / 2 + 4), class: 'rk-warn' }, '⚠');
      }
      if (layer.part && opts.titles) add(seg, 'title', {}, opts.titles(layer.part));
      top = y;
    });
    // Nesekjegle og finner
    if (L.nose) {
      var tw = L.layers[L.layers.length - 1].w || L.w;
      add(g, 'path', { d: 'M' + r1(cx - tw / 2) + ' ' + r1(top) + 'Q' + cx + ' ' + r1(top - L.nose * 1.6) + ' ' + r1(cx + tw / 2) + ' ' + r1(top) + 'z',
        class: 'rk-nose' + (opts.noseDone === false ? ' none' : '') });
      top -= L.nose;
    }
    var fw = L.fins === 'big' ? 16 : 11, fh = L.fins === 'big' ? 40 : 26, bx = cx - L.w / 2, ex = cx + L.w / 2;
    if (L.fins === 'grid') {   // gitterfinner høyt oppe på den gjenbrukbare raketten
      var gy = top + L.nose + 6;
      rect(g, bx - 9, gy, 8, 8, 'rk-gridfin'); rect(g, ex + 1, gy, 8, 8, 'rk-gridfin');
    }
    add(g, 'path', { d: 'M' + r1(bx + 1) + ' ' + r1(base - 6) + 'l-' + fw + ' 8v-' + fh + 'z', class: 'rk-fin' });
    add(g, 'path', { d: 'M' + r1(ex - 1) + ' ' + r1(base - 6) + 'l' + fw + ' 8v-' + fh + 'z', class: 'rk-fin' });
    if (opts.flame) add(g, 'path', { d: 'M' + r1(cx - L.w * 0.3) + ' ' + r1(base + 6) + 'q' + r1(L.w * 0.3) + ' 34 ' + r1(L.w * 0.6) + ' 0z', class: 'flame ' + opts.flame });
    return { g: g, top: top };
  }
  function qClass(st) { return st.st === 'done' && st.q !== undefined ? (st.q >= 0.85 ? ' q-high' : st.q < 0.7 ? ' q-low' : ' q-mid') : ''; }

  // Utseendet for hver del (punkt 2)
  function drawLayer(g, kind, x, y, w, h, st, vid) {
    var cx = x + w / 2;
    switch (kind) {
      case 'motor':
      case 'motor5':
        rect(g, x, y, w, h, 'rk-outline');
        var bells = kind === 'motor5' ? 3 : 1;
        for (var i = 0; i < bells; i++) {
          var bw = bells === 1 ? w * 0.6 : w * 0.3, bxx = bells === 1 ? cx : x + w * (0.2 + 0.3 * i);
          add(g, 'path', { d: 'M' + r1(bxx - bw * 0.3) + ' ' + r1(y + h) + 'L' + r1(bxx - bw / 2) + ' ' + r1(y + h + 9) + 'H' + r1(bxx + bw / 2) + 'L' + r1(bxx + bw * 0.3) + ' ' + r1(y + h) + 'z', class: 'rk-nozzle' });
        }
        add(g, 'line', { x1: r1(x + 3), y1: r1(y + h * 0.5), x2: r1(x + w - 3), y2: r1(y + h * 0.5), class: 'rk-line' });
        break;
      case 'tank':
        rect(g, x, y, w, h, 'rk-outline');
        rect(g, x, y + h * 0.22, w, h * 0.12, 'rk-stripe');
        rect(g, x, y + h * 0.66, w, h * 0.12, 'rk-stripe');
        break;
      case 'skrog':
      case 'body':
        rect(g, x, y, w, h, 'rk-outline');
        for (var j = 1; j < 3; j++) add(g, 'line', { x1: r1(x + w * j / 3), y1: r1(y + 3), x2: r1(x + w * j / 3), y2: r1(y + h - 3), class: 'rk-line' });
        if (kind === 'body' && (vid === 'v5' || vid === 'v7')) { rect(g, x, y + h * 0.48, w, 4, 'rk-stripe'); }
        if (kind === 'body' && (vid === 'v6' || vid === 'v8')) { rect(g, x, y + h * 0.3, w, 3, 'rk-mars'); rect(g, x, y + h * 0.7, w, 3, 'rk-mars'); }
        break;
      case 'styring':
        rect(g, x, y, w, h, 'rk-outline');
        add(g, 'circle', { cx: r1(cx), cy: r1(y + h / 2), r: r1(Math.min(4, h / 4)), class: 'rk-window' });
        add(g, 'line', { x1: r1(x + 3), y1: r1(y), x2: r1(x - 3), y2: r1(y - 9), class: 'rk-antenna' });
        add(g, 'line', { x1: r1(x + w - 3), y1: r1(y), x2: r1(x + w + 3), y2: r1(y - 9), class: 'rk-antenna' });
        add(g, 'circle', { cx: r1(x - 3), cy: r1(y - 9), r: 1.3, class: 'rk-antenna-tip' });
        add(g, 'circle', { cx: r1(x + w + 3), cy: r1(y - 9), r: 1.3, class: 'rk-antenna-tip' });
        break;
      case 'fairing':   // nyttelasten under en bulet kappe
        add(g, 'path', { d: 'M' + r1(x + 3) + ' ' + r1(y + h) + 'V' + r1(y + h * 0.45) + 'Q' + r1(cx) + ' ' + r1(y - h * 0.35) + ' ' + r1(x + w - 3) + ' ' + r1(y + h * 0.45) + 'V' + r1(y + h) + 'z', class: 'rk-outline' });
        add(g, 'line', { x1: r1(cx), y1: r1(y + 2), x2: r1(cx), y2: r1(y + h), class: 'rk-line' });
        rect(g, cx - 5, y + h * 0.55, 10, 10, 'rk-cargo');
        break;
      case 'legs':     // landingsben foldet langs siden
        rect(g, x, y, w, h, 'rk-outline');
        add(g, 'path', { d: 'M' + r1(x) + ' ' + r1(y) + 'L' + r1(x - 12) + ' ' + r1(y + h + 22) + 'M' + r1(x + w) + ' ' + r1(y) + 'L' + r1(x + w + 12) + ' ' + r1(y + h + 22), class: 'rk-leg' });
        add(g, 'path', { d: 'M' + r1(x - 15) + ' ' + r1(y + h + 22) + 'h6M' + r1(x + w + 9) + ' ' + r1(y + h + 22) + 'h6', class: 'rk-leg' });
        break;
      case 'heat':     // mørkt varmeskjold
        add(g, 'path', { d: 'M' + r1(x - 2) + ' ' + r1(y + h) + 'Q' + r1(cx) + ' ' + r1(y + h + 5) + ' ' + r1(x + w + 2) + ' ' + r1(y + h) + 'V' + r1(y) + 'H' + r1(x - 2) + 'z', class: 'rk-heat' });
        break;
      case 'life':
        rect(g, x, y, w, h, 'rk-outline');
        [0.25, 0.5, 0.75].forEach(function (f) { add(g, 'circle', { cx: r1(x + w * f), cy: r1(y + h / 2), r: r1(h * 0.28), class: 'rk-sphere' }); });
        break;
      case 'modules':
        for (var m = 0; m < 3; m++) {
          var mh = h / 3;
          rect(g, x, y + m * mh, w, mh - 2, 'rk-outline', { rx: 3 });
          add(g, 'circle', { cx: r1(cx), cy: r1(y + m * mh + mh / 2 - 1), r: 2.2, class: 'rk-window' });
        }
        break;
      case 'solar':
        rect(g, x, y, w, h, 'rk-outline');
        rect(g, x - 22, y + 3, 20, h - 6, 'rk-panel');
        rect(g, x + w + 2, y + 3, 20, h - 6, 'rk-panel');
        add(g, 'path', { d: 'M' + r1(x - 12) + ' ' + r1(y + 3) + 'v' + r1(h - 6) + 'M' + r1(x + w + 12) + ' ' + r1(y + 3) + 'v' + r1(h - 6), class: 'rk-panel-line' });
        break;
      case 'dock':
        rect(g, x, y, w, h, 'rk-outline', { rx: 2 });
        add(g, 'ellipse', { cx: r1(cx), cy: r1(y + 2), rx: r1(w / 2 + 3), ry: 3, class: 'rk-ring' });
        break;
      case 'lander':
        add(g, 'path', { d: 'M' + r1(x + 2) + ' ' + r1(y + h) + 'L' + r1(x + 6) + ' ' + r1(y) + 'H' + r1(x + w - 6) + 'L' + r1(x + w - 2) + ' ' + r1(y + h) + 'z', class: 'rk-outline' });
        rect(g, x + w * 0.25, y + h * 0.3, w * 0.5, h * 0.4, 'rk-foil');
        add(g, 'path', { d: 'M' + r1(x + 6) + ' ' + r1(y + h * 0.6) + 'l-8 ' + r1(h * 0.4) + 'M' + r1(x + w - 6) + ' ' + r1(y + h * 0.6) + 'l8 ' + r1(h * 0.4), class: 'rk-leg' });
        break;
      case 'capsule':
        add(g, 'path', { d: 'M' + r1(x) + ' ' + r1(y + h) + 'L' + r1(cx - 4) + ' ' + r1(y) + 'H' + r1(cx + 4) + 'L' + r1(x + w) + ' ' + r1(y + h) + 'z', class: 'rk-outline' });
        add(g, 'circle', { cx: r1(cx), cy: r1(y + h * 0.58), r: 3, class: 'rk-window' });
        add(g, 'line', { x1: r1(cx), y1: r1(y), x2: r1(cx), y2: r1(y - 12), class: 'rk-antenna' });
        break;
      // Fase 38: delene til Mars
      case 'chute':    // fallskjermboks med snorer
        rect(g, x, y, w, h, 'rk-outline');
        add(g, 'path', { d: 'M' + r1(cx - 8) + ' ' + r1(y + h - 2) + 'Q' + r1(cx) + ' ' + r1(y - 2) + ' ' + r1(cx + 8) + ' ' + r1(y + h - 2) + 'z', class: 'rk-chute' });
        break;
      case 'rover':    // marsbilen under en kappe, med hjul
        add(g, 'path', { d: 'M' + r1(x + 2) + ' ' + r1(y + h) + 'V' + r1(y + h * 0.4) + 'Q' + r1(cx) + ' ' + r1(y - h * 0.3) + ' ' + r1(x + w - 2) + ' ' + r1(y + h * 0.4) + 'V' + r1(y + h) + 'z', class: 'rk-outline' });
        rect(g, cx - 9, y + h * 0.42, 18, 6, 'rk-rover', { rx: 1 });
        [-6, 0, 6].forEach(function (d) { add(g, 'circle', { cx: r1(cx + d), cy: r1(y + h * 0.42 + 8), r: 2, class: 'rk-wheel' }); });
        add(g, 'line', { x1: r1(cx + 6), y1: r1(y + h * 0.42), x2: r1(cx + 6), y2: r1(y + h * 0.42 - 5), class: 'rk-antenna' });
        break;
      case 'shield':   // strålingsskjold med varselstriper
        rect(g, x, y, w, h, 'rk-outline');
        for (var sx = 0; sx < w; sx += 8) add(g, 'path', { d: 'M' + r1(x + sx) + ' ' + r1(y + h) + 'l4 -' + r1(h) + 'h4l-4 ' + r1(h) + 'z', class: 'rk-hazard' });
        break;
      case 'habitat':  // boligmodul med vinduer i to etasjer
        rect(g, x, y, w, h, 'rk-outline', { rx: 4 });
        [0.3, 0.7].forEach(function (fy) {
          [0.25, 0.5, 0.75].forEach(function (fx) { rect(g, x + w * fx - 2, y + h * fy - 2, 4, 4, 'rk-window'); });
        });
        break;
      case 'factory':  // drivstoffabrikk: rør og tanker
        rect(g, x, y, w, h, 'rk-outline');
        add(g, 'circle', { cx: r1(x + w * 0.28), cy: r1(y + h / 2), r: r1(h * 0.3), class: 'rk-sphere' });
        add(g, 'path', { d: 'M' + r1(x + w * 0.45) + ' ' + r1(y + h * 0.3) + 'H' + r1(x + w * 0.85) + 'M' + r1(x + w * 0.45) + ' ' + r1(y + h * 0.7) + 'H' + r1(x + w * 0.85), class: 'rk-pipe' });
        break;
      case 'greenhouse':   // drivhus av glass med planter
        add(g, 'path', { d: 'M' + r1(x) + ' ' + r1(y + h) + 'V' + r1(y + h * 0.4) + 'Q' + r1(cx) + ' ' + r1(y - h * 0.2) + ' ' + r1(x + w) + ' ' + r1(y + h * 0.4) + 'V' + r1(y + h) + 'z', class: 'rk-glass' });
        [0.25, 0.5, 0.75].forEach(function (fx) { add(g, 'path', { d: 'M' + r1(x + w * fx) + ' ' + r1(y + h - 2) + 'v-6m0 3l-3 -2m3 0l3 -2', class: 'rk-plant' }); });
        break;
      default:
        rect(g, x, y, w, h, 'rk-outline');
    }
  }

  // Status for delene i versjonen som utvikles nå.
  function partInfo(state, v) {
    var s = state.space;
    return function (id) {
      var part = v.parts.find(function (p) { return p.id === id; });
      var st = Space.partStatus(state, id), p = s.parts[id];
      var out = { st: st, fill: 0, q: p && p.q };
      if (st === 'done') out.fill = 1;
      if (st === 'working' || st === 'retest') {
        var total = st === 'retest' ? Space.retestDays(part) : part.days;
        out.fill = Math.max(0.04, 1 - p.daysLeft / total);
      }
      out.warn = st === 'done' && !s.rocket && p.q < 0.8;   // verdt å teste på nytt
      return out;
    };
  }
  function partTitle(state, v) {
    return function (id) {
      var part = v.parts.find(function (p) { return p.id === id; }), st = Space.partStatus(state, id), p = state.space.parts[id];
      return part.label + ': ' + (st === 'done' ? 'ferdig, kvalitet ' + Math.round(p.q * 100) + ' %' + (p.q < 0.8 && !state.space.rocket ? ' – bør testes på nytt' : '') :
        st === 'none' ? 'ikke startet' : st === 'retest' ? 'testes på nytt' : 'under utvikling') + '. Trykk for å se delen.';
    };
  }

  // ---------- Hele bildet ----------
  function scene(state, opts) {
    opts = opts || {};
    var s = state.space, v = Space.current(state), ver = s.version, sk = sky(state, opts);
    var root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'space-svg program sky-' + sk.time + ' season-' + sk.season, role: 'img' });
    var defs = add(root, 'defs', {});
    // Punkt 13: bakgrunnen følger høyden. Jo lenger programmet har kommet, jo lenger ned går det svarte rommet.
    var gid = 'spg' + (++uid);
    var gr = add(defs, 'linearGradient', { id: gid, x1: '0', y1: '0', x2: '0', y2: '1' });
    var edge = Math.max(0.3, 0.5 - ver * 0.04);
    add(gr, 'stop', { offset: '0', class: 'g-space' });
    add(gr, 'stop', { offset: r1(edge * 100) + '%', class: 'g-space' });
    add(gr, 'stop', { offset: r1((edge + 0.2) * 100) + '%', class: 'g-high' });
    add(gr, 'stop', { offset: '100%', class: 'g-low' });
    rect(root, 0, 0, W, H, 'bg', { fill: 'url(#' + gid + ')', rx: 10 });

    // Stjerner som tindrer (punkt 12) – flere jo mørkere det er
    var stars = add(root, 'g', { class: 'stars' });
    var nStars = sk.time === 'night' ? 70 : 42;
    for (var i = 0; i < nStars; i++) {
      var sy = (i * 53 + 11) % (sk.time === 'night' ? 420 : 280);
      add(stars, 'circle', { cx: (i * 97 + 23) % W, cy: sy, r: i % 7 === 0 ? 1.4 : 0.7, class: 'star' + (i % 3 === 0 ? ' tw' : ''),
        style: i % 3 === 0 ? 'animation-delay:' + ((i * 0.37) % 3).toFixed(2) + 's' : null });
    }

    drawMoon(root, state);
    drawMars(root, state);       // fase 38
    drawAsteroids(root, state);  // fase 38
    drawOrbit(root, state, defs);
    drawSolar(root, state);      // fase 38
    drawGround(root, state, sk);

    // Raketten og byggeplassen
    var label;
    if (v) {
      var info = partInfo(state, v), building = s.rocket && s.rocket.daysLeft > 0, ready = s.rocket && s.rocket.ready;
      drawSite(root, state, v, info, sk);
      drawRocket(root, v.id, PAD_X, GROUND - 6, info, {
        defs: defs, clickable: true, titles: partTitle(state, v), structure: building || ready ? 'done' : 'none',
        noseDone: !!(building || ready || Space.allPartsDone(state)), flame: ready ? 'idle' : null
      });
      var doneN = v.parts.filter(function (p) { return Space.partStatus(state, p.id) === 'done'; }).length;
      if (ready && Space.problem(state, 'launch')) label = s.voyage ? 'Venter på at ferden er fram' : 'Venter på vinduet: ' + Space.windowIn(state.day) + ' d';
      else label = building ? 'Raketten bygges: ' + Math.round((1 - s.rocket.daysLeft / v.build.days) * 100) + ' %' :
        ready ? 'Klar til oppskyting · ' + Math.round(Space.chance(state) * 100) + ' % sjanse' :
        doneN + ' av ' + v.parts.length + ' deler ferdige';
      var tt = add(root, 'text', { x: 10, y: GROUND - 150, class: 'rk-title' }, v.icon + ' ' + v.label);
      add(root, 'text', { x: 10, y: GROUND - 134, class: 'rk-status ' + (ready ? 'good' : building ? 'warn' : '') }, label);
      void tt;
    } else {
      label = s.voyage ? 'Siste ferd er på vei til Mars' : 'Alle rakettene er skutt opp';
      add(root, 'text', { x: 10, y: GROUND - 134, class: 'rk-status good' }, (s.voyage ? '🔴 ' : '🌕 ') + label);
    }
    var last = s.launches[s.launches.length - 1];
    if (last) add(root, 'text', { x: 10, y: GROUND - 118, class: 'rk-status ' + (last.success ? 'good' : 'bad') },
      'Sist: ' + (last.success ? 'vellykket' : 'mislykket') + ' (' + Engine.dateText(last.day) + ')');
    root.setAttribute('aria-label', 'Romprogrammet: ' + (v ? v.label + ', ' + label : label) + '.');
    return root;
  }

  // Månen øverst, med basen trinn for trinn (punkt 10)
  function drawMoon(root, state) {
    var x = SpaceBiz.state(state), stage = x.base.stage, building = x.base.daysLeft > 0;
    var landed = Space.reached(state, 'v5');
    var mx = 278, my = 84, r = 46;
    var g = add(root, 'g', { class: 'moon-g' + (landed ? ' reached' : '') });
    add(g, 'circle', { cx: mx, cy: my, r: r, class: 'moon' });
    [[-16, -10, 7], [12, 8, 9], [-6, 20, 5], [20, -18, 4]].forEach(function (c) { add(g, 'circle', { cx: mx + c[0], cy: my + c[1], r: c[2], class: 'crater' }); });
    if (!landed) return;
    // Flagget fra måneferden
    add(g, 'path', { d: 'M' + (mx - 30) + ' ' + (my - 34) + 'v-16h10v6h-10', class: 'flag' });
    var top = my - r, stages = Config.space.ventures.moonbase.stages;
    var title = 'Månebasen: ' + (stage ? stages.slice(0, stage).map(function (t) { return t.label.toLowerCase(); }).join(', ') : 'ikke bygget ennå') +
      (building ? ' – ' + stages[stage].label.toLowerCase() + ' bygges' : '');
    add(g, 'title', {}, title);
    // Basen tegnes litt større enn målestokken, så den synes på toppen av månen
    g = add(g, 'g', { class: 'base', transform: 'translate(' + mx + ' ' + top + ') scale(1.6) translate(' + (-mx) + ' ' + (-top) + ')' });
    function site(i) { return stage > i ? 'built' : building && stage === i ? 'wip' : null; }
    var pads = site(0), homes = site(1), mine = site(2);
    if (pads) {   // landingsplass med lys
      add(g, 'ellipse', { cx: mx + 4, cy: top + 6, rx: 14, ry: 3.5, class: 'pad-moon ' + pads });
      [-10, 0, 10].forEach(function (d) { add(g, 'circle', { cx: mx + 4 + d, cy: top + 6, r: 1, class: 'base-light' + (pads === 'built' ? ' on' : '') }); });
    }
    if (homes) {  // kupler med lys i vinduene
      [[-16, 9], [-4, 7]].forEach(function (d) {
        add(g, 'path', { d: 'M' + (mx + d[0] - d[1]) + ' ' + (top + 12) + 'a' + d[1] + ' ' + d[1] + ' 0 0 1 ' + (d[1] * 2) + ' 0z', class: 'dome ' + homes });
        if (homes === 'built') rect(g, mx + d[0] - 1.5, top + 8, 3, 2.5, 'window-lit');
      });
    }
    if (mine) {   // gruve med tårn og transportbånd
      add(g, 'path', { d: 'M' + (mx + 22) + ' ' + (top + 16) + 'l4 -16l4 16M' + (mx + 23) + ' ' + (top + 8) + 'h6', class: 'mine ' + mine });
      add(g, 'line', { x1: mx + 30, y1: top + 14, x2: mx + 40, y2: top + 20, class: 'mine ' + mine });
    }
    // Fase 38: månebyen – lab, helium-3-gruve og turistsenter, og navnet når byen er ferdig
    if (!SpaceBiz.baseDone(state)) return;
    var city = Frontier.state(state).city;
    function cs(id) { return city.built[id] ? 'built' : city.building && city.building.id === id ? 'wip' : null; }
    var lab = cs('lab'), he = cs('helium'), tur = cs('turist');
    if (lab) {
      add(g, 'path', { d: 'M' + (mx - 30) + ' ' + (top + 14) + 'a6 6 0 0 1 12 0z', class: 'dome lab ' + lab });
      if (lab === 'built') add(g, 'circle', { cx: mx - 24, cy: top + 11, r: 1.2, class: 'window-lit' });
    }
    if (he) add(g, 'path', { d: 'M' + (mx + 34) + ' ' + (top + 18) + 'v-10h6v10M' + (mx + 37) + ' ' + (top + 8) + 'v-4', class: 'helium ' + he });
    if (tur) {
      add(g, 'circle', { cx: mx + 10, cy: top + 3, r: 6, class: 'wheel ' + tur });
      add(g, 'path', { d: 'M' + (mx + 10) + ' ' + (top - 3) + 'v12M' + (mx + 4) + ' ' + (top + 3) + 'h12', class: 'wheel ' + tur });
    }
    var tg = g.parentNode;
    if (city.name) add(tg, 'text', { x: mx, y: my + r + 14, 'text-anchor': 'middle', class: 'city-name' }, '🏙️ ' + city.name);
  }

  // Fase 38: Mars øverst til venstre, med ferden på vei og basen etter hvert
  function drawMars(root, state) {
    var vers = Space.versions(), idx = vers.findIndex(function (v) { return v.window; });
    if (idx < 0 || state.space.version < idx) return;   // vises når marsprogrammet har begynt
    var mx = 58, my = 62, r = 22, s = state.space;
    var g = add(root, 'g', { class: 'mars-g' + (Space.reached(state, 'v6') ? ' reached' : '') });
    add(g, 'circle', { cx: mx, cy: my, r: r, class: 'mars' });
    add(g, 'path', { d: 'M' + (mx - 18) + ' ' + (my - 4) + 'q10 -6 22 2t14 -2', class: 'mars-band' });
    add(g, 'circle', { cx: mx + 7, cy: my + 9, r: 4, class: 'mars-crater' });
    var top = my - r;
    if (Space.reached(state, 'v6')) {   // marsbilen og sporene
      add(g, 'path', { d: 'M' + (mx - 14) + ' ' + (top + 9) + 'q6 -3 12 0', class: 'rover-track' });
      rect(g, mx - 3, top + 2, 6, 3, 'rk-rover');
    }
    if (Space.reached(state, 'v7')) add(g, 'path', { d: 'M' + (mx + 6) + ' ' + (top + 6) + 'a4 4 0 0 1 8 0z', class: 'dome' });
    if (Space.reached(state, 'v8')) {
      [[-12, 5], [-4, 6]].forEach(function (d) { add(g, 'path', { d: 'M' + (mx + d[0] - d[1]) + ' ' + (top + 10) + 'a' + d[1] + ' ' + d[1] + ' 0 0 1 ' + (d[1] * 2) + ' 0z', class: 'dome mars-dome' }); });
      rect(g, mx - 13, top + 6, 2, 2, 'window-lit');
      rect(g, mx - 5, top + 5, 2, 2, 'window-lit');
    }
    var title = 'Mars' + (Space.reached(state, 'v8') ? ': kolonien' : Space.reached(state, 'v7') ? ': mannskap på overflaten' : Space.reached(state, 'v6') ? ': marsroboten kjører rundt' : '');
    // Ferden på vei: en stiplet bane fra jorda og et lite skip
    if (s.voyage) {
      var v = Space.versionById(s.voyage.id), p = 1 - s.voyage.daysLeft / (v.travel || 1);
      var x0 = 250, y0 = 262, x1 = mx + r, y1 = my + r * 0.6;   // fra banen rundt jorda
      add(root, 'path', { d: 'M' + x0 + ' ' + y0 + 'Q' + 150 + ' ' + 120 + ' ' + r1(x1) + ' ' + r1(y1), class: 'voyage-path' });
      var t = p, qx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * 150 + t * t * x1, qy = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * 120 + t * t * y1;
      var ship = add(root, 'g', { class: 'voyage-ship' });
      add(ship, 'circle', { cx: r1(qx), cy: r1(qy), r: 3 });
      add(ship, 'title', {}, v.label + ' på vei til Mars: ' + s.voyage.daysLeft + ' dager igjen');
      title += ' – ' + v.label.toLowerCase() + ' er på vei';
    }
    add(g, 'title', {}, title);
  }

  // Fase 38: asteroidene (oppe i midten), med funn som lyser og gruveskip på vei
  function drawAsteroids(root, state) {
    if (!Frontier.unlocked(state, 'asteroids')) return;
    var a = Frontier.state(state).asteroids;
    var g = add(root, 'g', { class: 'asteroids' });
    for (var i = 0; i < 9; i++) {
      var ax = 120 + i * 13 + (i % 3) * 3, ay = 22 + (i * 7) % 18;
      add(g, 'circle', { cx: ax, cy: ay, r: i % 3 === 0 ? 2.6 : 1.6, class: 'rock' });
    }
    a.targets.slice(0, 4).forEach(function (t, k) { add(g, 'circle', { cx: 128 + k * 26, cy: 34, r: 3.4, class: 'rock found' }); });
    a.ships.forEach(function (sh, k) {
      var p = 1 - sh.daysLeft / Config.space.frontier.asteroids.ship.days;
      var y = p < 0.5 ? 250 - p * 2 * 200 : 50 + (p - 0.5) * 2 * 200;   // ut og hjem igjen
      add(g, 'path', { d: 'M' + (180 + k * 20) + ' ' + r1(y) + 'l4 7h-8z', class: 'miner' });
    });
    a.probes.forEach(function (pr, k) { add(g, 'circle', { cx: 230 + k * 10, cy: 60 + (pr.daysLeft % 40), r: 1.4, class: 'probe' }); });
    add(g, 'title', {}, 'Asteroidene: ' + a.targets.length + ' funnet, ' + a.ships.length + ' gruveskip og ' + a.probes.length + ' sonder ute');
  }

  // Fase 38: solkraftverk i bane, med en svak stråle ned mot jorda
  function drawSolar(root, state) {
    if (!Frontier.unlocked(state, 'solar')) return;
    var f = Frontier.state(state).solar, n = f.plants + (f.daysLeft > 0 ? 1 : 0);
    if (!n) return;
    var g = add(root, 'g', { class: 'solar-plants' });
    for (var i = 0; i < n; i++) {
      var wip = i >= f.plants, x = 196 + i * 30, y = 236 - (i % 2) * 10;
      if (!wip) add(g, 'line', { x1: x + 11, y1: y + 6, x2: x + 5, y2: y + 46, class: 'beam' });   // strømmen sendes ned mot jorda
      rect(g, x, y, 22, 6, 'plant' + (wip ? ' wip' : ''));
      add(g, 'line', { x1: x + 7, y1: y, x2: x + 7, y2: y + 6, class: 'rk-panel-line' });
      add(g, 'line', { x1: x + 15, y1: y, x2: x + 15, y2: y + 6, class: 'rk-panel-line' });
    }
    add(g, 'title', {}, f.plants + ' solkraftverk i bane' + (f.daysLeft > 0 ? ', ett til bygges' : ''));
  }

  // Banen: jordkrumning, satellitter med nettverk og romstasjonen (punkt 8 og 9)
  function drawOrbit(root, state) {
    var ver = state.space.version, x = SpaceBiz.state(state);
    var cx = W / 2, cy = 1120, R = 850;   // jorda er en stor sirkel under bildet
    if (ver >= 1) {   // fra bæreraketten ser vi jordkrumningen
      add(root, 'path', { d: 'M-10 ' + r1(cy - Math.sqrt(R * R - (cx + 10) * (cx + 10))) + 'A' + R + ' ' + R + ' 0 0 1 ' + (W + 10) + ' ' + r1(cy - Math.sqrt(R * R - (cx + 10) * (cx + 10))), class: 'limb' });
    }
    var n = x.sats;
    if (n > 0) {
      var orbitR = R + 46, pts = [];
      for (var i = 0; i < n; i++) {
        var px = 16 + (W - 32) * (n === 1 ? 0.5 : i / (n - 1));
        pts.push({ x: px, y: cy - Math.sqrt(orbitR * orbitR - (px - cx) * (px - cx)) - (i % 2 ? 10 : 0) });
      }
      var net = add(root, 'g', { class: 'sat-net' });
      for (var j = 1; j < pts.length; j++) add(net, 'line', { x1: r1(pts[j - 1].x), y1: r1(pts[j - 1].y), x2: r1(pts[j].x), y2: r1(pts[j].y) });
      var sg = add(root, 'g', { class: 'sats' });
      var roleOf = [], rs = x.roles || {};
      ['kom', 'obs', 'nav'].forEach(function (id) { for (var q = 0; q < (rs[id] || 0); q++) roleOf.push(id); });
      pts.forEach(function (p, k) {
        add(sg, 'rect', { x: r1(p.x - 1.6), y: r1(p.y - 1.6), width: 3.2, height: 3.2, class: 'sat role-' + (roleOf[k] || 'kom') });
        add(sg, 'line', { x1: r1(p.x - 5), y1: r1(p.y), x2: r1(p.x + 5), y2: r1(p.y), class: 'sat-wing' });
        if (k % 4 === 0) add(sg, 'circle', { cx: r1(p.x), cy: r1(p.y), r: 1, class: 'sat-blink', style: 'animation-delay:' + (k * 0.3).toFixed(1) + 's' });
      });
      add(sg, 'title', {}, n + (n === 1 ? ' satellitt' : ' satellitter') + ' i bane (' + ['kom', 'obs', 'nav'].map(function (id) {
        return Config.space.frontier.roles[id].label.toLowerCase() + ' ' + (rs[id] || 0); }).join(', ') + ')');
    }
    if (ver >= 4) {   // romstasjonen (v4 er skutt opp), og hotellet som vokser modul for modul
      var tl = x.tourism, sx = 96, sy = 196, mods = 2 + tl;
      var st = add(root, 'g', { class: 'station' });
      var len = mods * 14;
      rect(st, sx - len / 2, sy - 1, len, 2, 'truss');
      for (var m = 0; m < mods; m++) {
        var hotel = m >= 2;
        rect(st, sx - len / 2 + m * 14 + 1, sy - 5, 12, 10, 'module' + (hotel ? ' hotel' : ''), { rx: 2 });
        if (hotel) rect(st, sx - len / 2 + m * 14 + 5, sy - 1.5, 4, 3, 'window-lit');
      }
      [-1, 1].forEach(function (d) {
        rect(st, sx + d * (len / 2 + 4) + (d < 0 ? -26 : 0), sy - 9, 26, 7, 'solar');
        rect(st, sx + d * (len / 2 + 4) + (d < 0 ? -26 : 0), sy + 2, 26, 7, 'solar');
      });
      add(st, 'title', {}, 'Romstasjonen' + (tl ? ' med ' + Config.space.ventures.tourism.levels[tl - 1].label.toLowerCase() : ''));
    }
  }

  // Bakken: himmel etter døgn og årstid, nordlys, romsenter (punkt 12 og 14)
  function drawGround(root, state, sk) {
    var ver = state.space.version;
    if (sk.aurora) {
      var au = add(root, 'g', { class: 'aurora' });
      add(au, 'path', { d: 'M0 360 C60 320 120 380 180 340 S300 310 360 350 V380 C300 350 240 390 180 372 S60 360 0 392z', class: 'a1' });
      add(au, 'path', { d: 'M0 330 C80 300 140 350 220 318 S320 300 360 320 V340 C320 330 260 350 210 342 S80 330 0 352z', class: 'a2' });
    }
    rect(root, 0, GROUND, W, H - GROUND, 'ground', { rx: 0 });
    if (sk.season === 'winter') rect(root, 0, GROUND, W, 4, 'snow');
    // Romsenteret: hangar, kontrolltårn og skilt – større for hver versjon
    var c = add(root, 'g', { class: 'center' });
    rect(c, 10, GROUND - 26, 46, 26, 'hangar');
    add(c, 'path', { d: 'M10 ' + (GROUND - 26) + 'Q33 ' + (GROUND - 44) + ' 56 ' + (GROUND - 26) + 'z', class: 'hangar' });
    rect(c, 24, GROUND - 14, 18, 14, 'door');
    rect(c, 66, GROUND - 58, 6, 58, 'tower-c');
    rect(c, 61, GROUND - 70, 16, 12, 'tower-c', { rx: 2 });
    rect(c, 63, GROUND - 67, 12, 4, 'window-lit' + (sk.time === 'day' ? ' dim' : ''));
    if (ver >= 1) {   // radar
      add(c, 'path', { d: 'M92 ' + (GROUND - 22) + 'a12 12 0 0 1 18 -12z', class: 'dish' });
      add(c, 'line', { x1: 100, y1: GROUND - 20, x2: 100, y2: GROUND, class: 'dish-pole' });
    }
    if (ver >= 2) rect(c, 118, GROUND - 40, 28, 40, 'hangar big');
    if (ver >= 3) add(c, 'path', { d: 'M150 ' + GROUND + 'a14 14 0 0 1 28 0z', class: 'dome-c' });
    if (ver >= 4) { rect(c, 10, GROUND - 60, 30, 32, 'hangar big'); rect(c, 16, GROUND - 54, 18, 3, 'window-lit' + (sk.time === 'day' ? ' dim' : '')); }
    // Skiltet med navnet
    rect(c, 8, GROUND + 8, 120, 16, 'sign', { rx: 3 });
    var nm = Space.name(state);
    add(c, 'text', { x: 68, y: GROUND + 20, 'text-anchor': 'middle', class: 'sign-text' }, nm.length > 24 ? nm.slice(0, 23) + '…' : nm);
    // Startrampe
    rect(root, PAD_X - 34, GROUND - 6, 68, 6, 'pad');
  }

  // Byggeplassen: tårn og kran som løfter neste del, blinkende lys om natta, folk på stillaset (punkt 4)
  function drawSite(root, state, v, info, sk) {
    var s = state.space, rh = rocketHeight(v.id), tx = PAD_X + 40, top = GROUND - 6 - rh - 20;
    var g = add(root, 'g', { class: 'site' + (sk.time === 'night' ? ' night' : '') });
    // Tårnet med kryssavstivning
    rect(g, tx, top, 14, GROUND - top, 'tower');
    for (var y = top + 6; y < GROUND - 6; y += 14) add(g, 'path', { d: 'M' + tx + ' ' + y + 'l14 12M' + (tx + 14) + ' ' + y + 'l-14 12', class: 'tower-x' });
    // Varsellys på toppen
    add(g, 'circle', { cx: tx + 7, cy: top - 3, r: 2.2, class: 'warn-light' });
    var working = v.parts.filter(function (p) { var st = info(p.id).st; return st === 'working' || st === 'retest'; });
    var building = s.rocket && s.rocket.daysLeft > 0;
    // Kranen: armen går ut over raketten, og kroken løfter neste del
    if (working.length || building) {
      var jy = top - 14;
      add(g, 'line', { x1: tx + 7, y1: top, x2: tx + 7, y2: jy, class: 'crane' });
      add(g, 'line', { x1: tx + 30, y1: jy, x2: PAD_X - 34, y2: jy, class: 'crane' });
      var hookX = PAD_X - 8, cargoY = jy + 26;
      var hook = add(g, 'g', { class: 'hook' });
      add(hook, 'line', { x1: hookX, y1: jy, x2: hookX, y2: cargoY, class: 'cable' });
      rect(hook, hookX - 7, cargoY, 14, 9, 'cargo-box');
      if (working[0]) add(hook, 'title', {}, 'Kranen løfter: ' + working[0].label.toLowerCase());
      // Folk på stillaset: én per del i arbeid, to når raketten bygges
      var people = building ? 3 : working.length;
      for (var p = 0; p < people; p++) {
        var py = GROUND - 30 - p * 34, px = tx - 6;
        add(g, 'line', { x1: tx - 12, y1: py + 8, x2: tx, y2: py + 8, class: 'scaffold' });
        add(g, 'circle', { cx: px, cy: py - 2, r: 1.8, class: 'worker' });
        add(g, 'line', { x1: px, y1: py, x2: px, y2: py + 7, class: 'worker-body' });
      }
    }
  }

  // ---------- Liste over delene ved siden av bildet (punkt 16) ----------
  // Fase 56: den eneste lista over delene – status og (med opts.partAction) knappen på samme rad.
  function legend(state, opts) {
    var v = Space.current(state), h = UIKit.h;
    if (!v) return null;
    opts = opts || {};
    var info = partInfo(state, v), queue = Space.queue(state);
    return h('ul', { class: 'space-legend' }, v.parts.map(function (p) {
      var st = info(p.id), q = st.q !== undefined ? Math.round(st.q * 100) : null;
      var qi = queue.indexOf(p.id);
      var text = st.st === 'done' ? 'Kvalitet ' + q + ' %' + (st.warn ? ' ⚠' : '') : st.st === 'none' ? (qi >= 0 ? 'I kø (nr. ' + (qi + 1) + ')' : 'Ikke startet · ' + p.days + ' d') :
        (st.st === 'retest' ? 'Testes på nytt ' : 'Utvikles ') + Math.round(st.fill * 100) + ' %' + (state.space.parts[p.id] ? ' · ' + state.space.parts[p.id].daysLeft + ' d igjen' : '');
      var act = opts.partAction ? opts.partAction(p) : null;
      return h('li', { class: 'sl-' + st.st + (st.warn ? ' warn' : '') + (qi >= 0 ? ' sl-queued' : ''), id: 'space-part-' + p.id }, [
        h('button', { type: 'button', class: 'linklike', 'data-space-part': p.id }, [h('span', { 'aria-hidden': 'true', text: p.icon + ' ' }), h('span', { text: p.label })]),
        h('span', { class: 'muted small sl-status', text: text }),
        act
      ]);
    }));
  }

  // ---------- Oppskytingen som animasjon (punkt 5) ----------
  var seen = { state: null, n: 0 };
  function launchOverlay(state, l) {
    var v = Config.space.versions.find(function (x) { return x.id === l.version; });
    var root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'space-svg launch-overlay ' + (l.success ? 'ok' : 'fail'), 'aria-hidden': 'true' });
    var defs = add(root, 'defs', {});
    var all = function () { return { st: 'done', fill: 1, q: 1 }; };
    var smoke = add(root, 'g', { class: 'smoke' });
    [-30, -14, 0, 16, 30].forEach(function (d, i) { add(smoke, 'circle', { cx: PAD_X + d, cy: GROUND - 6, r: 10 + (i % 2) * 4, style: 'animation-delay:' + (1.6 + i * 0.08).toFixed(2) + 's' }); });
    var mover = add(root, 'g', { class: 'mover' });
    drawRocket(mover, l.version, PAD_X, GROUND - 6, all, { defs: defs, plain: true, flame: 'go' });
    if (!l.success) {
      var bang = add(root, 'g', { class: 'bang' });
      add(bang, 'circle', { cx: PAD_X, cy: GROUND - 160, r: 30, class: 'burst' });
      add(bang, 'circle', { cx: PAD_X, cy: GROUND - 160, r: 18, class: 'burst-core' });
    }
    var cd = add(root, 'g', { class: 'countdown' });
    ['3', '2', '1'].forEach(function (t, i) { add(cd, 'text', { x: W / 2, y: 260, 'text-anchor': 'middle', style: 'animation-delay:' + (i * 0.5) + 's' }, t); });
    add(root, 'text', { x: W / 2, y: 120, 'text-anchor': 'middle', class: 'launch-result' }, l.success ? (v ? v.icon + ' ' : '') + 'Vellykket!' : '💥 Mislykket');
    return root;
  }

  // Bygger bildet i boksen. Ny oppskyting siden sist: spill av animasjonen over bildet.
  function render(box, state, opts) {
    var pic = box.querySelector('.space-pic');
    if (!pic) {
      pic = document.createElement('div');
      pic.className = 'space-pic';
      box.appendChild(pic);
    }
    var keep = pic.querySelector('.launch-overlay');
    if (!keep) pic.classList.remove('launching');
    pic.innerHTML = '';
    pic.appendChild(scene(state, opts));
    if (keep) pic.appendChild(keep);
    var old = box.querySelector('.space-legend');
    if (old) old.remove();
    var lg = legend(state, opts);
    if (lg) box.appendChild(lg);
    // Animasjonen: bare for nye oppskytinger i dette spillet (ikke når siden lastes)
    var n = state.space.launches.length;
    if (seen.state !== state) { seen.state = state; seen.n = n; return; }
    if (n > seen.n) {
      var l = state.space.launches[n - 1];
      seen.n = n;
      if (!animOn() || l.day < state.day - 1) return;
      var ov = launchOverlay(state, l);
      pic.appendChild(ov);
      pic.classList.add('launching');   // raketten i bildet under skjules mens animasjonen går
      if (window.UISettings && UISettings.beep) UISettings.beep(l.success ? 'achievement' : 'crisis');
      setTimeout(function () {
        var holder = ov.parentNode;
        if (holder) { holder.removeChild(ov); holder.classList.remove('launching'); }
      }, 5200);
    }
  }

  // ---------- Små bilder: feiringsskjermen og Oversikt (punkt 6 og 17) ----------
  // Én rakett for en versjon, ferdig bygget, mot himmel og stjerner. Brukes på feiringsskjermen.
  function rocketPicture(vid, opts) {
    opts = opts || {};
    var rh = rocketHeight(vid), Hh = rh + 70, Ww = 150;
    var root = svg('svg', { viewBox: '0 0 ' + Ww + ' ' + Hh, class: 'space-svg rocket-pic' + (opts.small ? ' small' : ''), role: 'img' });
    var defs = add(root, 'defs', {});
    rect(root, 0, 0, Ww, Hh, 'pic-bg', { rx: 10 });
    for (var i = 0; i < 14; i++) add(root, 'circle', { cx: (i * 41 + 9) % Ww, cy: (i * 29 + 7) % (Hh - 40), r: i % 4 ? 0.7 : 1.2, class: 'star tw', style: 'animation-delay:' + (i * 0.4 % 3).toFixed(1) + 's' });
    rect(root, 0, Hh - 18, Ww, 18, 'ground');
    var all = function () { return { st: 'done', fill: 1, q: 1 }; };
    drawRocket(root, vid, Ww / 2, Hh - 22, all, { defs: defs, plain: true, flame: opts.flame || null });
    var v = Config.space.versions.find(function (x) { return x.id === vid; });
    root.setAttribute('aria-label', v ? v.label : 'Rakett');
    return root;
  }
  // Versjonen som et øyeblikk i tidslinjen gjelder (for feiringsskjermen), eller null.
  function versionFor(e) {
    var v = Config.space.versions.find(function (x) {
      return e.text === x.label + ' ble skutt opp.' || e.text === x.label + ' ble skutt opp mot Mars.' || e.text === x.label + ': fram på Mars.';
    });
    return v ? v.id : null;
  }
  // Raketten i Oversikt: når den er klar på rampa eller snart ferdig bygget.
  function overviewNote(state) {
    if (!Space.founded(state)) return null;
    var s = state.space, v = Space.current(state);
    // Fase 38: en Mars-ferd på vei, eller en rakett som venter på vinduet
    if (s.voyage && s.voyage.daysLeft <= 14) {
      var vv = Space.versionById(s.voyage.id);
      return { vid: vv.id, ready: false, text: vv.label + ' er fram på Mars om ' + s.voyage.daysLeft + (s.voyage.daysLeft === 1 ? ' dag' : ' dager') };
    }
    if (!v) return null;
    if (s.rocket && s.rocket.ready && v.window && !Space.windowOpen(state.day)) {
      var wi = Space.windowIn(state.day);
      return wi <= 14 ? { vid: v.id, ready: false, text: 'Vinduet til Mars åpner om ' + wi + (wi === 1 ? ' dag' : ' dager') } : null;
    }
    if (s.rocket && s.rocket.ready) return { vid: v.id, ready: true, text: v.label + ' står klar på rampa · ' + Math.round(Space.chance(state) * 100) + ' % sjanse' };
    if (s.rocket && s.rocket.daysLeft > 0 && s.rocket.daysLeft <= 14) return { vid: v.id, ready: false, text: v.label + ' er ferdig bygget om ' + s.rocket.daysLeft + (s.rocket.daysLeft === 1 ? ' dag' : ' dager') };
    return null;
  }

  return { scene: scene, render: render, legend: legend, rocketPicture: rocketPicture, versionFor: versionFor, overviewNote: overviewNote,
    sky: sky, rocketHeight: rocketHeight, LAYOUTS: LAYOUTS };
})();
