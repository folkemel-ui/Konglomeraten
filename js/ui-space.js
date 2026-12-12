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
    var now = new Date(), hour = opts && opts.hour !== undefined ? opts.hour : now.getHours() + now.getMinutes() / 60;
    var month = Engine.calendar(state.day).month;
    var time = hour >= 7 && hour < 18 ? 'day' : (hour >= 18 && hour < 21) || (hour >= 5 && hour < 7) ? 'dusk' : 'night';
    var season = month === 11 || month <= 1 ? 'winter' : month <= 4 ? 'spring' : month <= 7 ? 'summer' : 'autumn';
    if (month === 10) season = 'winter';
    var level = time === 'night' ? auroraLevel(state.day, month) : 0;
    if (opts && opts.aurora !== undefined) level = time === 'night' ? opts.aurora : 0;
    var sun = sunAt(hour);
    return { time: time, season: season, aurora: level > 0, auroraLevel: level, red: level >= 3, hour: hour, sun: sun,
      sunSide: sun ? (sun.x < PAD_X ? 'left' : 'right') : null };
  }
  // Fase 137: sola står opp i øst (til høyre, over havet) og går ned i vest. I skumringen (5–7 og 18–21) ligger den lav og rød
  // langs horisonten; om dagen (7–18) går den i en bue over himmelen.
  function sunAt(hour) {
    if (hour < 5 || hour > 21) return null;
    var x, y, low = hour < 7 || hour > 18;
    if (hour < 7) { var a = (hour - 5) / 2; x = 335 - 35 * a; y = 318 - 28 * a; }
    else if (hour > 18) { var b = (hour - 18) / 3; x = 60 - 35 * b; y = 290 + 28 * b; }
    else { var t = (hour - 7) / 11; x = 300 - 240 * t; y = 290 - Math.sin(Math.PI * t) * 190; }
    return { x: r1(x), y: r1(y), low: low, t: (hour - 5) / 16 };
  }
  // Fase 137: månefasen etter spilldagen (0 = ny, 0,5 = full), med en omløpstid på 29,5 dager.
  function moonPhase(day) { return (((day + 14) % 29.53) + 29.53) % 29.53 / 29.53; }
  function phaseName(p) {
    return p < 0.03 || p > 0.97 ? 'nymåne' : p < 0.22 ? 'voksende månesigd' : p < 0.28 ? 'halvmåne (voksende)' : p < 0.47 ? 'voksende måne' :
      p < 0.53 ? 'fullmåne' : p < 0.72 ? 'minkende måne' : p < 0.78 ? 'halvmåne (minkende)' : 'minkende månesigd';
  }
  // Banen gjennom døgnet: månen står opp i øst og går mot vest, forskjøvet med fasen (fullmånen står høyest ved midnatt).
  // Den holder seg i den øverste delen av himmelen, så månebasen alltid synes.
  function moonAt(hour, phase) {
    var t = (((hour - 12 - (phase - 0.5) * 24) % 24) + 24) % 24 / 24;   // 0 = lavt i øst, 0,5 = høyest (fullmånen ved midnatt), 1 = lavt i vest
    return { x: r1(305 - 110 * t), y: r1(118 - Math.sin(Math.PI * t) * 45), t: t };
  }
  // Fase 136: nordlyset varierer fra natt til natt (egen tilfeldighet, endrer ikke spillet).
  // 0 = ingen, 1 = svakt, 2 = sterkt, 3 = kraftig med rødt (sjeldent). Vinter (nov.–feb.) oftest,
  // sent på høsten (oktober) og tidlig på våren (mars) sjeldnere og svakere. Sommerhalvåret: lyse netter, ikke nordlys.
  function auroraLevel(day, month) {
    var deep = month === 11 || month <= 1 || month === 10, edge = month === 9 || month === 2;
    if (!deep && !edge) return 0;
    var r = Investments.dayNoise(day, 13600)();
    if (deep) return r < 0.25 ? 0 : r < 0.6 ? 1 : r < 0.94 ? 2 : 3;
    return r < 0.55 ? 0 : r < 0.88 ? 1 : 2;
  }

  // ---------- Rakettene: én form per versjon ----------
  // Fase 60: slanke raketter (12–20 ganger så høye som brede) med trinn, smal overgang (inter), sideraketter (boosters),
  // motorklokker (engines) og lasten inne i en nesekappe (fairing med cargo). Lagene står fra bunnen og opp.
  // part = delen i Config.space (null = fast struktur). kind styrer utseendet. name: navnet nedover siden.
  // fairing: cargo er delene inni (vises i et utsnitt mens raketten bygges, lukket når den er ferdig). straight: rett lasterom.
  // hs: varmeskjoldside (mørk) på romskipene til Mars. nose: høyde, noseKind: ogive | tower (rømningstårn) | ship.
  var LAYOUTS = {
    v1: { w: 10, nose: 24, fins: 'small', layers: [
      { part: 'motor', kind: 'motor', engines: 1, h: 12 }, { part: 'tank', kind: 'tank', h: 50, name: true }, { part: 'skrog', kind: 'skrog', h: 40 },
      { part: 'styring', kind: 'styring', h: 18 }] },
    v2: { w: 12, nose: 0, layers: [
      { part: 'motor', kind: 'motor', engines: 3, h: 14 }, { part: 'tank', kind: 'tank', h: 78, name: true }, { part: 'skrog', kind: 'skrog', h: 30 },
      { part: null, kind: 'inter', h: 6, w: 10 }, { part: 'styring', kind: 'styring', h: 22 },
      { part: 'nyttelast', kind: 'fairing', h: 44, w: 15, sat: true, cargo: [] }] },
    v3: { w: 12, nose: 0, layers: [
      { part: 'motor', kind: 'motor', engines: 9, h: 14 }, { part: 'varme', kind: 'heat', h: 8 }, { part: 'landing', kind: 'legs', h: 28 },
      { part: null, kind: 'body', h: 80, name: true }, { part: 'styring', kind: 'gridband', h: 14 }, { part: null, kind: 'inter', h: 6, w: 10 },
      { part: null, kind: 'body', h: 40 }, { part: null, kind: 'fairing', h: 36, w: 14, cargo: [] }] },
    v4: { w: 13, nose: 0, layers: [
      { part: null, kind: 'motor', engines: 9, h: 14 }, { part: null, kind: 'body', h: 96, name: true }, { part: null, kind: 'inter', h: 6, w: 11 },
      { part: null, kind: 'body', h: 34 },
      { part: null, kind: 'fairing', h: 70, w: 16, cargo: [
        { part: 'livsstotte', kind: 'life', h: 3 }, { part: 'moduler', kind: 'modules', h: 6 }, { part: 'sol', kind: 'solar', h: 3 }, { part: 'dokking', kind: 'dock', h: 2 }] }] },
    v5: { w: 15, nose: 22, noseKind: 'tower', boosters: { n: 2, h: 90, w: 7 }, layers: [
      { part: 'motor', kind: 'motor', engines: 5, h: 16 }, { part: null, kind: 'body', h: 120, name: true }, { part: null, kind: 'inter', h: 6, w: 13 },
      { part: null, kind: 'body', h: 46 },
      { part: null, kind: 'fairing', h: 34, w: 17, flat: true, cargo: [{ part: 'lander', kind: 'lander', h: 1 }] },
      { part: 'varme', kind: 'heat', h: 6, w: 13 }, { part: 'kapsel', kind: 'capsule', h: 22, w: 13 }] },
    // Fase 38: Mars – robot, mannskap og koloni. Fase 60: store tanker, solid strålingsskjold og et skip på toppen.
    v6: { w: 12, nose: 0, layers: [
      { part: 'motor', kind: 'motor', engines: 3, h: 14 }, { part: null, kind: 'body', h: 110, name: true }, { part: null, kind: 'inter', h: 6, w: 10 },
      { part: 'styring', kind: 'styring', h: 24 },
      { part: null, kind: 'fairing', h: 56, w: 15, cargo: [{ part: 'landing', kind: 'chute', h: 1 }, { part: 'rover', kind: 'rover', h: 2 }] }] },
    v7: { w: 17, nose: 26, noseKind: 'ship', boosters: { n: 4, h: 100, w: 7 }, layers: [
      { part: 'motor', kind: 'motor', engines: 7, h: 16 }, { part: null, kind: 'body', h: 160, name: true }, { part: null, kind: 'inter', h: 6, w: 15 },
      { part: null, kind: 'fairing', h: 30, straight: true, hs: true, cargo: [{ part: 'lander', kind: 'lander', h: 1 }] },
      { part: 'livsstotte', kind: 'life', h: 18, hs: true }, { part: 'skjerming', kind: 'shield', h: 10 }, { part: 'kapsel', kind: 'habitat', h: 36, hs: true }] },
    v8: { w: 19, nose: 28, noseKind: 'ship', boosters: { n: 4, h: 110, w: 8 }, layers: [
      { part: 'motor', kind: 'motor', engines: 9, h: 18 }, { part: null, kind: 'body', h: 170, name: true }, { part: null, kind: 'inter', h: 6, w: 17 },
      { part: null, kind: 'tank', h: 40, hs: true },
      { part: null, kind: 'fairing', h: 80, straight: true, hs: true, cargo: [
        { part: 'fabrikk', kind: 'factory', h: 1 }, { part: 'drivhus', kind: 'greenhouse', h: 1 }, { part: 'habitat', kind: 'habitat', h: 1.2 }] }] }
  };
  function layout(vid) { return LAYOUTS[vid] || LAYOUTS.v1; }
  function rocketHeight(vid) {
    var L = layout(vid);
    return L.layers.reduce(function (s, l) { return s + l.h; }, 0) + L.nose;
  }
  // Delene som finnes i en rakett (også lasten i nesekappa).
  function layoutParts(vid) {
    var out = [];
    layout(vid).layers.forEach(function (l) { if (l.part) out.push(l.part); (l.cargo || []).forEach(function (c) { out.push(c.part); }); });
    return out;
  }

  // Volum: en svak gradient fra side til side, lagt over hver del (én per tegning).
  function shade(defs) {
    if (!defs) return null;
    if (defs.__shade) return defs.__shade;
    var id = 'rks' + (++uid), gr = add(defs, 'linearGradient', { id: id, x1: '0', y1: '0', x2: '1', y2: '0' });
    add(gr, 'stop', { offset: '0', class: 'rk-g-hi' });
    add(gr, 'stop', { offset: '0.35', class: 'rk-g-mid' });
    add(gr, 'stop', { offset: '1', class: 'rk-g-lo' });
    defs.__shade = 'url(#' + id + ')';
    return defs.__shade;
  }

  // Ett segment (en del eller fast struktur) med status, klikk, framdrift og kvalitet.
  function segment(parent, layer, x, y, w, h, info, opts, vid) {
    var st = layer.part ? info(layer.part) : { st: opts.structure || 'done', fill: 1, q: 1 };
    var seg = add(parent, 'g', { class: 'rk-seg ' + st.st + ' k-' + layer.kind + qClass(st) + (layer.stowed ? ' rk-stowed' : '') });
    if (layer.part && opts.clickable) {
      seg.setAttribute('data-space-part', layer.part);
      seg.setAttribute('tabindex', '0');
      seg.setAttribute('role', 'button');
    }
    drawLayer(seg, layer, x, y, w, h, st, vid, opts);
    if (layer.hs) rect(seg, x, y, w * 0.38, h, 'rk-heatside');   // varmeskjoldsiden på romskipet
    if (!layer.noShade && opts.defs) rect(seg, x, y, w, h, 'rk-shade', { fill: shade(opts.defs) });
    // Delvis ferdig: fyll nedenfra (klipp)
    if ((st.st === 'working' || st.st === 'retest') && opts.defs) {
      var id = 'rkc' + (++uid);
      var cp = add(opts.defs, 'clipPath', { id: id });
      rect(cp, x - 30, y + h * (1 - st.fill), w + 60, h * st.fill + 30, '');
      var f = add(seg, 'g', { 'clip-path': 'url(#' + id + ')', class: 'rk-progress' });
      rect(f, x, y, w, h, 'rk-wip');
    }
    // Kvalitet: lapper og rust på svake deler, blank stripe på gode, og ⚠ når delen bør testes på nytt
    if (st.st === 'done' && layer.part && !opts.plain) {
      if (st.q >= 0.85) rect(seg, x + w * 0.16, y + 2, Math.max(1.2, w * 0.12), Math.max(1, h - 4), 'rk-shine');
      if (st.q < 0.7) {
        rect(seg, x + w * 0.52, y + h * 0.25, w * 0.3, h * 0.22, 'rk-patch');
        add(seg, 'circle', { cx: r1(x + w * 0.25), cy: r1(y + h * 0.7), r: 1.2, class: 'rk-rust' });
        add(seg, 'circle', { cx: r1(x + w * 0.7), cy: r1(y + h * 0.8), r: 1, class: 'rk-rust' });
      }
      // ⚠ til venstre for raketten (tårnet står tett inntil på høyre side)
      if (st.warn) add(seg, 'text', { x: r1(x - (opts.side || 6)), y: r1(y + h / 2 + 4), 'text-anchor': 'end', class: 'rk-warn' }, '⚠');
    }
    if (layer.part && opts.titles) add(seg, 'title', {}, opts.titles(layer.part));
    return { seg: seg, st: st };
  }

  // Tegner én rakett med bunnen i (cx, base). info(partId) → { st, fill, q, warn }.
  // opts: defs, clickable, titles, structure, noseDone, flame, plain (bilde uten status), closed (lasten er pakket inn), name.
  function drawRocket(parent, vid, cx, base, info, opts) {
    opts = opts || {};
    var L = layout(vid), g = add(parent, 'g', { class: 'rk rk-' + vid });
    var structSt = { st: opts.structure || 'done', fill: 1, q: 1 };
    var cut = !opts.plain && !opts.closed;
    opts.side = (L.boosters ? L.boosters.w * (L.boosters.n > 2 ? 2 : 1) + 4 : 0) + 6;
    // Sideraketter først (bak hovedraketten): to på hver side når det er fire.
    if (L.boosters) drawBoosters(add(g, 'g', { class: 'rk-boosters' }), L, cx, base, structSt, opts);
    // Fase 61: første trinn (til og med overgangen) og resten i hver sin gruppe, så trinnet kan falle av ved oppskyting.
    var body = add(g, 'g', { class: 'rk-body' }), y = base, top = base;
    var interAt = L.layers.findIndex(function (l) { return l.kind === 'inter'; });
    var st1 = add(body, 'g', { class: 'rk-st1' }), st2 = interAt >= 0 ? add(body, 'g', { class: 'rk-st2' }) : st1;
    L.layers.forEach(function (layer, i) {
      var w = layer.w || L.w, x = cx - w / 2, part = interAt >= 0 && i > interAt ? st2 : st1;
      y -= layer.h;
      if (layer.kind === 'fairing') drawFairing(part, layer, x, y, w, layer.h, info, opts, vid, cut, i === L.layers.length - 1);
      else {
        var s = segment(part, layer, x, y, w, layer.h, info, opts, vid);
        if (layer.name) drawName(s.seg, cx, y, w, layer.h, opts, s.st);
      }
      top = y;
    });
    // Nesekjegle: spiss (ogive), rømningstårn over kapselen, eller romskip med varmeskjoldside
    if (L.nose) {
      var tw = L.layers[L.layers.length - 1].w || L.w, none = opts.noseDone === false, cls = 'rk-nose' + (none ? ' none' : '');
      var nt = top - L.nose;
      if (L.noseKind === 'tower') {
        add(g, 'path', { d: 'M' + r1(cx - 0.8) + ' ' + r1(top) + 'V' + r1(nt + 8) + 'H' + r1(cx + 0.8) + 'V' + r1(top) + 'z', class: 'rk-tower' + (none ? ' none' : '') });
        add(g, 'path', { d: 'M' + r1(cx - 2.4) + ' ' + r1(nt + 9) + 'L' + r1(cx) + ' ' + r1(nt) + 'L' + r1(cx + 2.4) + ' ' + r1(nt + 9) + 'z', class: cls });
      } else {
        var ogive = 'M' + r1(cx - tw / 2) + ' ' + r1(top) + 'C' + r1(cx - tw / 2) + ' ' + r1(top - L.nose * 0.55) + ' ' + r1(cx - tw * 0.12) + ' ' + r1(nt) + ' ' + r1(cx) + ' ' + r1(nt) +
          'C' + r1(cx + tw * 0.12) + ' ' + r1(nt) + ' ' + r1(cx + tw / 2) + ' ' + r1(top - L.nose * 0.55) + ' ' + r1(cx + tw / 2) + ' ' + r1(top) + 'z';
        add(g, 'path', { d: ogive, class: cls + (L.noseKind === 'ship' ? ' ship' : '') });
        if (!none && L.noseKind === 'ship') add(g, 'path', { d: 'M' + r1(cx - tw / 2) + ' ' + r1(top) + 'C' + r1(cx - tw / 2) + ' ' + r1(top - L.nose * 0.55) + ' ' + r1(cx - tw * 0.12) + ' ' + r1(nt) +
          ' ' + r1(cx) + ' ' + r1(nt) + 'L' + r1(cx - tw / 2 + tw * 0.38) + ' ' + r1(top) + 'z', class: 'rk-heatside' });
        if (!none && opts.defs) add(g, 'path', { d: ogive, class: 'rk-shade', fill: shade(opts.defs) });
      }
      top = nt;
    }
    // Finner bare på testraketten. Gitterfinnene (v3) står på sitt eget lag (gridband).
    if (L.fins === 'small') {
      var bx = cx - L.w / 2, ex = cx + L.w / 2, fs = 'rk-fin' + (info('motor').st === 'none' && info('tank').st === 'none' ? ' none' : '');
      add(g, 'path', { d: 'M' + r1(bx) + ' ' + r1(base - 1) + 'h-6v-7l6 -12z', class: fs });
      add(g, 'path', { d: 'M' + r1(ex) + ' ' + r1(base - 1) + 'h6v-7l-6 -12z', class: fs });
    }
    if (opts.flame) {
      var fw = L.w + (L.boosters ? L.boosters.w * (L.boosters.n > 2 ? 4 : 2) : 0);
      var fl = opts.flame === 'idle' ? 8 + fw * 0.25 : 26 + fw;   // på rampa: bare en liten flamme under motorene
      if (opts.flame === 'idle') fw = Math.min(fw, L.w * 1.4);
      // Fase 61: ved oppskyting en stor flamme med lys kjerne, som følger første trinn
      var big = opts.flame === 'launch', fg = big ? add(st1, 'g', { class: 'rk-flame' }) : g;
      if (big) fl = 60 + fw * 2.2;
      add(fg, 'path', { d: 'M' + r1(cx - fw * 0.5) + ' ' + r1(base) + 'q' + r1(fw * 0.5) + ' ' + r1(fl) + ' ' + r1(fw) + ' 0z', class: 'flame ' + (big ? 'go launch' : opts.flame) });
      if (big) add(fg, 'path', { d: 'M' + r1(cx - fw * 0.3) + ' ' + r1(base) + 'q' + r1(fw * 0.3) + ' ' + r1(fl * 0.55) + ' ' + r1(fw * 0.6) + ' 0z', class: 'flame-core' });
    }
    return { g: g, top: top, interY: interAt >= 0 ? base - L.layers.slice(0, interAt + 1).reduce(function (s, l) { return s + l.h; }, 0) : null };
  }

  // Sideraketter ved første trinn: to, eller fire (de ytre litt bak).
  function drawBoosters(g, L, cx, base, st, opts) {
    var b = L.boosters, list = [];
    if (b.n > 2) list.push({ d: L.w / 2 + b.w * 1.5 - 1, back: true });
    list.push({ d: L.w / 2 + b.w / 2 + 0.3, back: false });
    list.forEach(function (p) {
      [-1, 1].forEach(function (side) {
        var bx = cx + side * p.d - b.w / 2, by = base - b.h;
        var bg = add(g, 'g', { class: 'rk-seg rk-booster ' + st.st + (p.back ? ' back' : '') + (side < 0 ? ' left' : ' right') });
        rect(bg, bx, by + 4, b.w, b.h - 9, 'rk-outline');
        add(bg, 'path', { d: 'M' + r1(bx) + ' ' + r1(by + 4.5) + 'Q' + r1(bx + b.w / 2) + ' ' + r1(by - b.w * 0.9) + ' ' + r1(bx + b.w) + ' ' + r1(by + 4.5) + 'z', class: 'rk-outline' });
        rect(bg, bx, by + b.h * 0.45, b.w, 2, 'rk-insul');
        rect(bg, bx - 0.3, base - 5.6, b.w + 0.6, 1.4, 'rk-skirt');
        bell(bg, bx + b.w / 2, base - 4.4, b.w * 0.86, 4.4);
        if (opts.defs) rect(bg, bx, by + 4, b.w, b.h - 9, 'rk-shade', { fill: shade(opts.defs) });
      });
    });
  }

  // Motorklokke: smal i toppen, nesten like bred som plassen i bunnen, mørk med metallskinn.
  function bell(g, cx, y, w, h) {
    add(g, 'path', { d: 'M' + r1(cx - w * 0.22) + ' ' + r1(y) + 'C' + r1(cx - w * 0.26) + ' ' + r1(y + h * 0.5) + ' ' + r1(cx - w * 0.5) + ' ' + r1(y + h * 0.7) + ' ' + r1(cx - w * 0.5) + ' ' + r1(y + h) +
      'H' + r1(cx + w * 0.5) + 'C' + r1(cx + w * 0.5) + ' ' + r1(y + h * 0.7) + ' ' + r1(cx + w * 0.26) + ' ' + r1(y + h * 0.5) + ' ' + r1(cx + w * 0.22) + ' ' + r1(y) + 'z', class: 'rk-nozzle rk-bell' });
    add(g, 'path', { d: 'M' + r1(cx - w * 0.14) + ' ' + r1(y + h * 0.2) + 'Q' + r1(cx - w * 0.26) + ' ' + r1(y + h * 0.7) + ' ' + r1(cx - w * 0.36) + ' ' + r1(y + h * 0.95), class: 'rk-bell-hi' });
  }

  // Fase 138: navnet i store bokstaver, eller forkortet når det ikke får plass: forbokstavene og «AS» til slutt
  // («Rom AS» → «RAS», «Nordisk Romfart ASA» → «NRASA»), ellers forbokstavene, ellers de første bokstavene.
  function shortName(name, max) {
    var t = String(name || '').toUpperCase().trim();
    if (t.length <= max) return t;
    var words = t.split(/[\s-]+/).filter(Boolean), last = words[words.length - 1];
    var legal = /^(AS|ASA|SA|AB|INC|LTD)$/.test(last) && words.length > 1 ? last : '';
    var initials = (legal ? words.slice(0, -1) : words).map(function (w) { return w.charAt(0); }).join('');
    if (legal && (initials + legal).length <= max) return initials + legal;
    if (initials.length > 1 && initials.length <= max) return initials;
    return (initials.length > 1 ? initials : t.replace(/\s+/g, '')).slice(0, Math.max(1, max));
  }

  // Navnet (eller et merke i bildene) nedover siden på første trinn.
  function drawName(seg, cx, y, w, h, opts, st) {
    if (st.st === 'none' || h < 40) return;
    var fs = r1(Math.min(7.5, w * 0.6)), my = y + h / 2;
    if (opts.name) {
      var max = Math.floor((h - 12) / (fs * 0.66)), t = shortName(opts.name, max);
      var tx = r1(cx + fs * 0.36);
      add(seg, 'text', { x: tx, y: r1(my), 'text-anchor': 'middle', transform: 'rotate(-90 ' + tx + ' ' + r1(my) + ')', class: 'rk-name', 'font-size': fs }, t);
    } else {
      add(seg, 'circle', { cx: r1(cx), cy: r1(y + h * 0.4), r: r1(w * 0.3), class: 'rk-logo' });
      add(seg, 'path', { d: 'M' + r1(cx - w * 0.16) + ' ' + r1(y + h * 0.4 + w * 0.1) + 'L' + r1(cx) + ' ' + r1(y + h * 0.4 - w * 0.16) + 'L' + r1(cx + w * 0.16) + ' ' + r1(y + h * 0.4 + w * 0.1), class: 'rk-logo-mark' });
    }
  }

  // Nesekappa: glatt og lukket når raketten er ferdig, et utsnitt med lasten inni mens den bygges.
  function drawFairing(parent, layer, x, y, w, h, info, opts, vid, cut, isTop) {
    var cx = x + w / 2, cargo = layer.cargo || [];
    var rounded = isTop && !layer.straight && !layer.flat;
    var d = rounded ? 'M' + r1(x) + ' ' + r1(y + h) + 'V' + r1(y + h * 0.42) + 'C' + r1(x) + ' ' + r1(y + h * 0.12) + ' ' + r1(cx - w * 0.2) + ' ' + r1(y) + ' ' + r1(cx) + ' ' + r1(y) +
      'C' + r1(cx + w * 0.2) + ' ' + r1(y) + ' ' + r1(x + w) + ' ' + r1(y + h * 0.12) + ' ' + r1(x + w) + ' ' + r1(y + h * 0.42) + 'V' + r1(y + h) + 'z'
      : 'M' + r1(x) + ' ' + r1(y + h) + 'V' + r1(y + (layer.flat ? 3 : 0)) + (layer.flat ? 'Q' + r1(cx) + ' ' + r1(y - 2) + ' ' + r1(x + w) + ' ' + r1(y + 3) : 'H' + r1(x + w)) + 'V' + r1(y + h) + 'z';
    var shell = { part: layer.part, kind: 'fairing', h: h, noShade: true };
    var s = segment(parent, shell, x, y, w, h, info, opts, vid), seg = s.seg;
    seg.insertBefore(svg('path', { d: d, class: 'rk-outline rk-fairing' }), seg.firstChild);
    var areaTop = y + (rounded ? h * 0.3 : 3), areaH = y + h - 2 - areaTop, open = cut && (cargo.length > 0 || !!layer.sat);
    var after = seg.firstChild.nextSibling;
    function put(tag, a) { return seg.insertBefore(svg(tag, a), after); }
    if (open) {   // utsnittet: et vindu i kappa der lasten står
      put('rect', { x: r1(x + 1.5), y: r1(areaTop), width: r1(w - 3), height: r1(areaH), rx: 1.5, class: 'rk-cutbg' });
      put('path', { d: 'M' + r1(x + 1.5) + ' ' + r1(areaTop) + 'h' + r1(w - 3), class: 'rk-cutline' });
      if (layer.sat) {   // satellitten i v2
        put('rect', { x: r1(cx - w * 0.2), y: r1(areaTop + areaH * 0.35), width: r1(w * 0.4), height: r1(areaH * 0.4), class: 'rk-cargo' });
        put('rect', { x: r1(cx - w * 0.4), y: r1(areaTop + areaH * 0.48), width: r1(w * 0.8), height: 1.6, class: 'rk-panel' });
      }
    } else {
      if (layer.hs) put('rect', { x: r1(x), y: r1(y), width: r1(w * 0.38), height: r1(h), class: 'rk-heatside' });
      if (opts.defs) put('path', { d: d, class: 'rk-shade', fill: shade(opts.defs) });
      if (cargo.length && !layer.straight) put('path', { d: 'M' + r1(cx) + ' ' + r1(y + (rounded ? 1 : 0)) + 'V' + r1(y + h), class: 'rk-seam' });   // skjøten der kappa deles
    }
    // Lasten: hver del er sitt eget segment (klikkbart), stablet i utsnittet. Lukket kappe: skjult inni.
    var total = cargo.reduce(function (t, c) { return t + c.h; }, 0), yy = areaTop + areaH;
    cargo.forEach(function (c) {
      var ch = areaH * c.h / total;
      yy -= ch;
      segment(parent, { part: c.part, kind: c.kind, h: ch, stowed: !open, cargoItem: true, noShade: true }, x + 2, yy + 0.5, w - 4, ch - 1, info, opts, vid);
    });
  }
  function qClass(st) { return st.st === 'done' && st.q !== undefined ? (st.q >= 0.85 ? ' q-high' : st.q < 0.7 ? ' q-low' : ' q-mid') : ''; }

  // Utseendet for hver del
  function drawLayer(g, layer, x, y, w, h, st, vid, opts) {
    var cx = x + w / 2, kind = layer.kind, inside = !!layer.cargoItem;
    switch (kind) {
      case 'motor': {   // skjørtekant over motorene, og klokkene nesten like brede som kroppen
        rect(g, x, y, w, h * 0.5, 'rk-outline');
        rect(g, x - 0.5, y + h * 0.36, w + 1, h * 0.16, 'rk-skirt');
        var n = layer.engines || 1, row = Math.min(3, n), bw = (w * 1.02) / row, by = y + h * 0.5;
        if (n > 3) for (var k = 0; k < row - 1; k++) bell(g, x + bw * (k + 1), by, bw * 0.8, h * 0.44);   // bakre rad, litt kortere
        for (var i = 0; i < row; i++) bell(g, x + bw * (i + 0.5) - w * 0.01, by, bw * 0.98, h * 0.5);
        break;
      }
      case 'tank':
      case 'body':
      case 'skrog':
        rect(g, x, y, w, h, 'rk-outline');
        if (kind === 'skrog') {   // klinkerader på skroget
          for (var j = 1; j < 4; j++) add(g, 'line', { x1: r1(x + 1), y1: r1(y + h * j / 4), x2: r1(x + w - 1), y2: r1(y + h * j / 4), class: 'rk-line' });
        } else {   // isolasjonsfelter på tankene
          var bands = Math.max(1, Math.round(h / 45));
          for (var b = 0; b < bands; b++) rect(g, x, y + h * (b + 0.5) / bands - 1.5, w, 3, 'rk-insul');
          rect(g, x, y, w, 1.4, 'rk-ring-band');
        }
        break;
      case 'inter':   // smal overgang mellom trinnene
        add(g, 'path', { d: 'M' + r1(x - 1) + ' ' + r1(y + h) + 'L' + r1(x) + ' ' + r1(y) + 'H' + r1(x + w) + 'L' + r1(x + w + 1) + ' ' + r1(y + h) + 'z', class: 'rk-inter' });
        break;
      case 'styring':   // elektronikk: et bånd med et lite vindu
        rect(g, x, y, w, h, 'rk-outline');
        rect(g, x, y + h * 0.55, w, 1.6, 'rk-ring-band');
        add(g, 'circle', { cx: r1(cx), cy: r1(y + h * 0.3), r: r1(Math.min(2, w * 0.17)), class: 'rk-window' });
        break;
      case 'gridband':  // v3: gitterfinner høyt oppe, foldet inntil
        rect(g, x, y, w, h, 'rk-outline');
        [x - 4, x + w].forEach(function (gx) {
          rect(g, gx, y + 3, 4, 6, 'rk-gridfin');
          add(g, 'path', { d: 'M' + r1(gx) + ' ' + r1(y + 6) + 'h4M' + r1(gx + 2) + ' ' + r1(y + 3) + 'v6', class: 'rk-gridfin' });
        });
        break;
      case 'legs':      // v3: landingsbena foldet inntil skroget
        rect(g, x, y, w, h, 'rk-outline');
        add(g, 'path', { d: 'M' + r1(x - 0.8) + ' ' + r1(y + h) + 'V' + r1(y + 2) + 'M' + r1(x + w + 0.8) + ' ' + r1(y + h) + 'V' + r1(y + 2), class: 'rk-leg' });
        add(g, 'path', { d: 'M' + r1(x - 0.8) + ' ' + r1(y + h - 3) + 'h2M' + r1(x + w + 0.8) + ' ' + r1(y + h - 3) + 'h-2', class: 'rk-leg thin' });
        break;
      case 'heat':      // mørkt varmeskjold
        rect(g, x, y, w, h, 'rk-heat');
        break;
      case 'capsule':   // mannskapskapsel: kjegle med vindu
        add(g, 'path', { d: 'M' + r1(x) + ' ' + r1(y + h) + 'L' + r1(cx - w * 0.22) + ' ' + r1(y) + 'H' + r1(cx + w * 0.22) + 'L' + r1(x + w) + ' ' + r1(y + h) + 'z', class: 'rk-outline' });
        rect(g, cx - 1.6, y + h * 0.45, 3.2, 3, 'rk-window');
        break;
      case 'life':      // tanker for livsstøtte
        if (!inside) rect(g, x, y, w, h, 'rk-outline');
        [0.28, 0.72].forEach(function (f) { add(g, 'circle', { cx: r1(x + w * f), cy: r1(y + h / 2), r: r1(Math.max(0.8, Math.min(h * 0.36, w * 0.2))), class: 'rk-sphere' }); });
        break;
      case 'modules':   // boligmodulene stablet
        for (var m = 0; m < 3; m++) {
          var mh = h / 3;
          rect(g, x + 1, y + m * mh + 0.4, w - 2, mh - 0.8, 'rk-outline', { rx: 1.5 });
          add(g, 'circle', { cx: r1(cx), cy: r1(y + m * mh + mh / 2), r: 1, class: 'rk-window' });
        }
        break;
      case 'solar':     // solpanelene foldet sammen
        for (var sp = 0; sp < 3; sp++) rect(g, x + 1, y + sp * h / 3 + 0.3, w - 2, h / 3 - 0.6, 'rk-panel');
        break;
      case 'dock':
        rect(g, cx - w * 0.3, y, w * 0.6, h, 'rk-outline', { rx: 1 });
        add(g, 'ellipse', { cx: r1(cx), cy: r1(y + 1), rx: r1(w * 0.34), ry: 1.2, class: 'rk-ring' });
        break;
      case 'lander':    // landeren med bena foldet, gullfolie
        add(g, 'path', { d: 'M' + r1(x + 1) + ' ' + r1(y + h) + 'L' + r1(x + w * 0.2) + ' ' + r1(y + h * 0.2) + 'H' + r1(x + w * 0.8) + 'L' + r1(x + w - 1) + ' ' + r1(y + h) + 'z', class: 'rk-outline' });
        rect(g, x + w * 0.3, y + h * 0.35, w * 0.4, h * 0.35, 'rk-foil');
        add(g, 'path', { d: 'M' + r1(x + w * 0.25) + ' ' + r1(y + h * 0.6) + 'l-1.5 ' + r1(h * 0.38) + 'M' + r1(x + w * 0.75) + ' ' + r1(y + h * 0.6) + 'l1.5 ' + r1(h * 0.38), class: 'rk-leg thin' });
        break;
      case 'chute':     // fallskjermen pakket
        add(g, 'path', { d: 'M' + r1(x + 1) + ' ' + r1(y + h) + 'Q' + r1(cx) + ' ' + r1(y - h * 0.2) + ' ' + r1(x + w - 1) + ' ' + r1(y + h) + 'z', class: 'rk-chute' });
        break;
      case 'rover':     // marsbilen med hjul
        rect(g, x + w * 0.12, y + h * 0.25, w * 0.76, h * 0.42, 'rk-rover', { rx: 1 });
        [0.25, 0.5, 0.75].forEach(function (f) { add(g, 'circle', { cx: r1(x + w * f), cy: r1(y + h * 0.78), r: r1(Math.min(1.8, w * 0.1)), class: 'rk-wheel' }); });
        add(g, 'line', { x1: r1(x + w * 0.72), y1: r1(y + h * 0.25), x2: r1(x + w * 0.72), y2: r1(y + h * 0.05), class: 'rk-antenna' });
        break;
      case 'shield':    // strålingsskjold: et solid, tykt bånd
        rect(g, x - 0.6, y, w + 1.2, h, 'rk-shield');
        add(g, 'path', { d: 'M' + r1(x - 0.6) + ' ' + r1(y + 1) + 'h' + r1(w + 1.2) + 'M' + r1(x - 0.6) + ' ' + r1(y + h - 1) + 'h' + r1(w + 1.2), class: 'rk-shield-rim' });
        break;
      case 'habitat':   // boligskip eller boligmodul: vinduer i to etasjer
        rect(g, x + (inside ? 0.5 : 0), y + (inside ? 0.5 : 0), w - (inside ? 1 : 0), h - (inside ? 1 : 0), 'rk-outline', inside ? { rx: 2 } : null);
        [0.32, 0.68].forEach(function (fy) {
          (inside ? [0.3, 0.7] : [0.55, 0.8]).forEach(function (fx) { rect(g, x + w * fx - 0.9, y + h * fy - 0.9, 1.8, 1.8, 'rk-window'); });
        });
        break;
      case 'factory':   // drivstoffabrikk: tank og rør
        rect(g, x + 0.5, y + 0.5, w - 1, h - 1, 'rk-outline', { rx: 1 });
        add(g, 'circle', { cx: r1(x + w * 0.3), cy: r1(y + h / 2), r: r1(Math.min(h * 0.32, w * 0.2)), class: 'rk-sphere' });
        add(g, 'path', { d: 'M' + r1(x + w * 0.5) + ' ' + r1(y + h * 0.35) + 'H' + r1(x + w * 0.88) + 'M' + r1(x + w * 0.5) + ' ' + r1(y + h * 0.65) + 'H' + r1(x + w * 0.88), class: 'rk-pipe' });
        break;
      case 'greenhouse':   // drivhus av glass med planter
        add(g, 'path', { d: 'M' + r1(x + 0.5) + ' ' + r1(y + h) + 'V' + r1(y + h * 0.4) + 'Q' + r1(cx) + ' ' + r1(y - h * 0.1) + ' ' + r1(x + w - 0.5) + ' ' + r1(y + h * 0.4) + 'V' + r1(y + h) + 'z', class: 'rk-glass' });
        [0.3, 0.5, 0.7].forEach(function (fx) { add(g, 'path', { d: 'M' + r1(x + w * fx) + ' ' + r1(y + h - 1) + 'v-' + r1(h * 0.35), class: 'rk-plant' }); });
        break;
      case 'fairing':
        break;   // tegnes av drawFairing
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
      return part.label + ': ' + (st === 'done' ? 'ferdig, kvalitet ' + Math.round(p.q * 100) + ' %' + (p.q < 0.8 && !state.space.rocket ? ', bør testes på nytt' : '') :
        st === 'none' ? 'ikke startet' : st === 'retest' ? 'testes på nytt' : 'under utvikling') + '. Trykk for å se delen.';
    };
  }

  // ---------- Hele bildet ----------
  function scene(state, opts) {
    opts = opts || {};
    var s = state.space, v = Space.current(state), ver = s.version, sk = sky(state, opts);
    var root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'space-svg program sky-' + sk.time + ' season-' + sk.season +
      (sk.time === 'day' ? '' : ' land-' + sk.time) + (sk.aurora ? ' has-aurora' + (sk.auroraLevel >= 2 ? ' au-strong' : '') : '') +
      (sk.sun ? ' sun-' + sk.sunSide + (sk.sun.low ? ' sun-low' : '') : ''), role: 'img' });   // fase 136: bakken mørk om kvelden og natta; fase 137: solsiden
    var defs = add(root, 'defs', {});
    // Fase 138: utsnittet følger raketten. Bakken, himmelen og raketten (near) forstørres for de små rakettene;
    // månen, Mars, asteroidene og teksten står fast i rammen.
    var z = zoomFor(v ? v.id : null), near = function (cls) { return add(root, 'g', { class: 'near' + (cls ? ' ' + cls : ''), transform: z.t }); };
    if (z.s < 1) root.classList.add('zoomed');
    var sky0 = near('sky-g');
    // Punkt 13: bakgrunnen følger høyden. Jo lenger programmet har kommet, jo lenger ned går det svarte rommet.
    var gid = 'spg' + (++uid);
    var gr = add(defs, 'linearGradient', { id: gid, x1: '0', y1: '0', x2: '0', y2: '1' });
    var edge = Math.max(0.3, 0.5 - ver * 0.04);
    add(gr, 'stop', { offset: '0', class: 'g-space' });
    add(gr, 'stop', { offset: r1(edge * 100) + '%', class: 'g-space' });
    add(gr, 'stop', { offset: r1((edge + 0.2) * 100) + '%', class: 'g-high' });
    add(gr, 'stop', { offset: '100%', class: 'g-low' });
    rect(sky0, 0, 0, W, H, 'bg', { fill: 'url(#' + gid + ')', rx: z.s < 1 ? 0 : 10 });

    // Stjerner som tindrer (punkt 12) – flere jo mørkere det er
    // Fase 61: om dagen bare i det svarte rommet øverst, og de toner ut mot den lyse himmelen.
    var stars = add(sky0, 'g', { class: 'stars' });
    var limit = sk.time === 'night' ? 420 : sk.time === 'dusk' ? Math.round((edge + 0.12) * H) : Math.round(edge * H);
    var nStars = sk.time === 'night' ? 70 : Math.round(70 * limit / 420);
    for (var i = 0; i < nStars; i++) {
      var sy = (i * 53 + 11) % limit, fade = sy > limit * 0.6 ? ' faint' : '';
      // Fase 139: stjernene bak et sterkt nordlys dempes (og tindrer ikke)
      var behind = sk.auroraLevel >= 2 && sy > 250 && sy < 395, tw = i % 3 === 0 && !fade && !behind;
      add(stars, 'circle', { cx: (i * 97 + 23) % W, cy: sy, r: i % 7 === 0 ? 1.4 : 0.7, class: 'star' + fade + (tw ? ' tw' : '') + (behind ? ' behind-au' : ''),
        style: tw ? 'animation-delay:' + ((i * 0.37) % 3).toFixed(2) + 's' : null });
    }

    drawSun(root, sk, defs, z);  // fase 137 (fase 138: horisonten følger utsnittet)
    drawMoon(root, state, sk, defs);
    drawMars(root, state);       // fase 38
    drawAsteroids(root, state);  // fase 38
    var low = near('ground-g');
    drawOrbit(low, state, defs);
    drawSolar(low, state);       // fase 38
    drawAurora(low, sk, defs);   // fase 136: bak skylaget, så skyene står som silhuett; fase 139: gardiner med stråler
    drawHaze(low, state, sk);    // fase 61: skillet mellom bakken og rommet
    drawGround(low, state, sk);

    // Raketten og byggeplassen
    var label;
    if (v) {
      var info = partInfo(state, v), building = s.rocket && s.rocket.daysLeft > 0, ready = s.rocket && s.rocket.ready;
      drawSite(low, state, v, info, sk);
      drawRocket(low, v.id, PAD_X, GROUND - 6, info, {
        defs: defs, clickable: true, titles: partTitle(state, v), structure: building || ready ? 'done' : 'none',
        noseDone: !!(building || ready || Space.allPartsDone(state)),
        closed: !!(building || ready), name: Space.name(state)
      });
      if (ready) drawVapor(low, v);                             // fase 61: kald damp i stedet for flamme på rampa
      if (sk.time === 'night') drawFloodlights(low, v, defs);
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
  // Den lyse delen av månen: halvsirkel på den lyse siden og terminatoren som en halv ellipse.
  function moonLit(mx, my, r, p) {
    var rx = r1(Math.abs(Math.cos(2 * Math.PI * p)) * r), top = mx + ' ' + r1(my - r), bot = mx + ' ' + r1(my + r);
    if (p < 0.02 || p > 0.98) return 'M' + top + 'A0.5 ' + r + ' 0 0 1 ' + bot + 'A0.5 ' + r + ' 0 0 1 ' + top + 'z';   // nymåne: bare en strek
    if (p < 0.5) return 'M' + top + 'A' + r + ' ' + r + ' 0 0 1 ' + bot + 'A' + rx + ' ' + r + ' 0 0 ' + (p < 0.25 ? 0 : 1) + ' ' + top + 'z';
    return 'M' + top + 'A' + r + ' ' + r + ' 0 0 0 ' + bot + 'A' + rx + ' ' + r + ' 0 0 ' + (p < 0.75 ? 0 : 1) + ' ' + top + 'z';
  }

  // Fase 138: forstørrelsen for en rakett. s = hvor stor del av bildet (i bakkens mål) som vises, 0,78–1.
  // Raketten med tårn og kran skal fylle rundt 72 % av høyden over bakken. xa = venstre kant i bakkens mål (hallen og vanntårnet med).
  function zoomFor(vid) {
    if (!vid) return { s: 1, xa: 0, t: null };
    var s = Math.min(1, Math.max(0.78, (rocketHeight(vid) + 80) / (GROUND * 0.72)));
    if (s > 0.98) return { s: 1, xa: 0, t: null };
    s = Math.round(s * 1000) / 1000;
    var xa = Math.max(0, 296 - W * s);
    return { s: s, xa: xa, t: 'translate(' + r1(-xa / s) + ' ' + r1(H * (1 - 1 / s)) + ') scale(' + r1(1 / s * 1000) / 1000 + ')' };
  }
  // Et punkt i bakkens mål → rammen (samme som transformasjonen over).
  function toFrame(z, x, y) { return { x: (x - z.xa) / z.s, y: H - (H - y) / z.s }; }

  // Fase 137: sola med glød; lav og rød ved horisonten (skumring), bak skylaget.
  // Fase 138: høyden følges med utsnittet. Lav sol står ved den forstørrede horisonten, buen går opp til toppen av rammen.
  function drawSun(root, sk, defs, z) {
    if (!sk.sun) return;
    var s = sk.sun;
    if (z && z.s < 1) {
      var base = toFrame(z, 0, 290).y;
      s = { x: s.x, y: r1(s.low ? toFrame(z, 0, s.y).y : base - (290 - s.y) / 190 * (base - 60)), low: s.low, t: s.t };
    }
    var g = add(root, 'g', { class: 'sun-g' + (s.low ? ' low' : '') });
    var gid = 'sps' + (++uid), gr = add(defs, 'radialGradient', { id: gid });
    add(gr, 'stop', { offset: '0', class: 'sun-glow-in' });
    add(gr, 'stop', { offset: '1', class: 'sun-glow-out' });
    add(g, 'circle', { cx: s.x, cy: s.y, r: s.low ? 30 : 24, class: 'sun-glow', fill: 'url(#' + gid + ')' });
    add(g, 'circle', { cx: s.x, cy: s.y, r: s.low ? 10 : 8, class: 'sun' });
    add(g, 'title', {}, s.low ? (s.t < 0.5 ? 'Sola står opp' : 'Sola går ned') : 'Sola');
  }

  function drawMoon(root, state, sk, defs) {
    var x = SpaceBiz.state(state), stage = x.base.stage, building = x.base.daysLeft > 0;
    var landed = Space.reached(state, 'v5');
    sk = sk || sky(state);
    var ph = moonPhase(state.day), pos = moonAt(sk.hour, ph);
    var mx = pos.x, my = pos.y, r = 32;   // fase 61: mindre måne; fase 137: fase og bane
    var g = add(root, 'g', { class: 'moon-g' + (landed ? ' reached' : '') });
    // Mørk skive (den delen sola ikke lyser på), så den lyse delen etter fasen
    add(g, 'circle', { cx: mx, cy: my, r: r, class: 'moon-dark' });
    var lit = moonLit(mx, my, r, ph), cid = 'spm' + (++uid);
    if (defs) add(add(defs, 'clipPath', { id: cid }), 'path', { d: lit });
    add(g, 'path', { d: lit, class: 'moon', 'data-phase': Math.round(ph * 100) / 100 });
    var cr = add(g, 'g', { 'clip-path': defs ? 'url(#' + cid + ')' : null });
    [[-11, -7, 5], [8, 6, 6], [-4, 14, 3.5], [14, -12, 3]].forEach(function (c) { add(cr, 'circle', { cx: mx + c[0], cy: my + c[1], r: c[2], class: 'crater' }); });
    add(g, 'title', {}, 'Månen: ' + phaseName(ph));
    if (!landed) return;
    // Flagget fra måneferden
    add(g, 'path', { d: 'M' + (mx - 20) + ' ' + (my - 24) + 'v-12h8v5h-8', class: 'flag' });
    var top = my - r, stages = Config.space.ventures.moonbase.stages;
    var title = 'Månebasen: ' + (stage ? stages.slice(0, stage).map(function (t) { return t.label.toLowerCase(); }).join(', ') : 'ikke bygget ennå') +
      (building ? ' – ' + stages[stage].label.toLowerCase() + ' bygges' : '');
    add(g, 'title', {}, title);
    // Basen tegnes litt større enn målestokken, så den synes på toppen av månen
    g = add(g, 'g', { class: 'base', transform: 'translate(' + mx + ' ' + (top + 10) + ') scale(0.78) translate(' + (-mx) + ' ' + (-top) + ')' });   // fase 61: litt ned på den mindre månen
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

  // Fase 38: Mars øverst til venstre. Fase 61: i riktig skala – en liten rød prikk med navn, og hvor langt du har kommet.
  function drawMars(root, state) {
    var vers = Space.versions(), idx = vers.findIndex(function (v) { return v.window; });
    if (idx < 0 || state.space.version < idx) return;   // vises når marsprogrammet har begynt
    var mx = 46, my = 46, s = state.space;
    var stage = Space.reached(state, 'v8') ? 'kolonien' : Space.reached(state, 'v7') ? 'mannskap' : Space.reached(state, 'v6') ? 'robot' : '';
    var g = add(root, 'g', { class: 'mars-g' + (stage ? ' reached' : '') });
    if (stage) add(g, 'circle', { cx: mx, cy: my, r: 6, class: 'mars-glow' });
    add(g, 'circle', { cx: mx, cy: my, r: 3.2, class: 'mars' });
    if (stage === 'kolonien') add(g, 'circle', { cx: mx + 1.2, cy: my - 1, r: 0.8, class: 'window-lit' });
    add(g, 'text', { x: mx + 9, y: my + 3.5, class: 'planet-name' }, 'Mars' + (stage ? ' · ' + stage : ''));
    var title = 'Mars' + (stage === 'kolonien' ? ': kolonien' : stage === 'mannskap' ? ': mannskap på overflaten' : stage === 'robot' ? ': marsroboten kjører rundt' : '');
    // Ferden på vei: en stiplet bane fra jorda og et lite skip
    if (s.voyage) {
      var v = Space.versionById(s.voyage.id), p = 1 - s.voyage.daysLeft / (v.travel || 1);
      var x0 = 250, y0 = 262, x1 = mx + 3, y1 = my + 3, qx0 = 150, qy0 = 130;   // fra banen rundt jorda
      add(root, 'path', { d: 'M' + x0 + ' ' + y0 + 'Q' + qx0 + ' ' + qy0 + ' ' + r1(x1) + ' ' + r1(y1), class: 'voyage-path' });
      var t = p, qx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * qx0 + t * t * x1, qy = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * qy0 + t * t * y1;
      var ship = add(root, 'g', { class: 'voyage-ship' });
      add(ship, 'circle', { cx: r1(qx), cy: r1(qy), r: 2.4 });
      add(ship, 'title', {}, v.label + ' på vei til Mars: ' + s.voyage.daysLeft + ' dager igjen');
      title += ' – ' + Space.lowerName(v) + ' er på vei';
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
      var wip = i >= f.plants, x = 14 + (i % 5) * 30, y = 236 - (i % 2) * 10;
      if (!wip) add(g, 'line', { x1: x + 11, y1: y + 6, x2: x + 5, y2: y + 46, class: 'beam' });   // strømmen sendes ned mot jorda
      rect(g, x, y, 22, 6, 'plant' + (wip ? ' wip' : ''));
      add(g, 'line', { x1: x + 7, y1: y, x2: x + 7, y2: y + 6, class: 'rk-panel-line' });
      add(g, 'line', { x1: x + 15, y1: y, x2: x + 15, y2: y + 6, class: 'rk-panel-line' });
    }
    add(g, 'title', {}, f.plants + ' solkraftverk i bane' + (f.daysLeft > 0 ? ', ett til bygges' : ''));
  }

  // Banen: jordkrumning, satellitter og romstasjonen (punkt 8 og 9).
  // Fase 61: satellittene er små lysprikker uten linjer, og stasjonen er mindre og høyere opp.
  function drawOrbit(root, state) {
    var ver = state.space.version, x = SpaceBiz.state(state);
    var cx = W / 2, cy = 1120, R = 850;   // jorda er en stor sirkel under bildet
    if (ver >= 1) {   // fra bæreraketten ser vi jordkrumningen
      add(root, 'path', { d: 'M-10 ' + r1(cy - Math.sqrt(R * R - (cx + 10) * (cx + 10))) + 'A' + R + ' ' + R + ' 0 0 1 ' + (W + 10) + ' ' + r1(cy - Math.sqrt(R * R - (cx + 10) * (cx + 10))), class: 'limb' });
    }
    var n = x.sats;
    if (n > 0) {
      var orbitR = R + 60, sg = add(root, 'g', { class: 'sats' });
      var roleOf = [], rs = x.roles || {};
      ['kom', 'obs', 'nav'].forEach(function (id) { for (var q = 0; q < (rs[id] || 0); q++) roleOf.push(id); });
      for (var i = 0; i < n; i++) {
        var px = 12 + (W - 24) * (n === 1 ? 0.5 : ((i * 0.618) % 1));   // spredt, ikke på rekke
        var py = cy - Math.sqrt(orbitR * orbitR - (px - cx) * (px - cx)) - (i % 3) * 9;
        add(sg, 'circle', { cx: r1(px), cy: r1(py), r: 1.1, class: 'sat role-' + (roleOf[i] || 'kom') + (i % 4 === 0 ? ' sat-blink' : ''),
          style: i % 4 === 0 ? 'animation-delay:' + (i * 0.3).toFixed(1) + 's' : null });
      }
      add(sg, 'title', {}, n + (n === 1 ? ' satellitt' : ' satellitter') + ' i bane (' + ['kom', 'obs', 'nav'].map(function (id) {
        return Config.space.frontier.roles[id].label.toLowerCase() + ' ' + (rs[id] || 0); }).join(', ') + ')');
    }
    if (ver >= 4) drawStation(root, x.tourism);   // romstasjonen (v4 er skutt opp)
  }

  // Romstasjonen: lang bjelke, solpaneler i par, kjøleplater, moduler i kors og et dokket romskip.
  // Turismen: et turistskip ved stasjonen, så en oppblåsbar hotellmodul, og til slutt en hotellring.
  function drawStation(root, tl) {
    // Fase 138: tegnet mindre enn månen (rundt 45 px bred mot månens 64)
    var sx = 104, sy = 150, st = add(root, 'g', { class: 'station', transform: 'translate(' + sx + ' ' + sy + ') scale(0.45) translate(' + (-sx) + ' ' + (-sy) + ')' });
    if (tl >= 3) {   // hotellringen bak stasjonen
      add(st, 'ellipse', { cx: sx, cy: sy + 6, rx: 24, ry: 6, class: 'ring' });
      [-1, 1].forEach(function (d) { add(st, 'line', { x1: sx + d * 4, y1: sy + 6, x2: sx + d * 22, y2: sy + 6, class: 'spoke' }); });
      [-16, -6, 6, 16].forEach(function (d) { rect(st, sx + d - 1, sy + 6 + (Math.abs(d) > 10 ? 3.4 : 5.2), 2, 1.2, 'window-lit'); });
    }
    rect(st, sx - 50, sy - 0.8, 100, 1.6, 'truss');
    [-46, -37, 37, 46].forEach(function (d) {   // solpanelene i par, over og under bjelken
      [-1, 1].forEach(function (v) {
        var y0 = v < 0 ? sy - 19 : sy + 2;
        rect(st, sx + d - 3.5, y0, 7, 17, 'solar');
        add(st, 'line', { x1: sx + d, y1: y0, x2: sx + d, y2: y0 + 17, class: 'rk-panel-line' });
      });
    });
    [-22, -16, 16, 22].forEach(function (d) { rect(st, sx + d - 2, sy - 11, 4, 10, 'radiator'); });   // kjøleplatene
    // Modulene i kors: tre på tvers under bjelken, én opp og én ned, med en knute i midten
    [-12, 0, 12].forEach(function (d) { rect(st, sx + d - 5.5, sy + 1, 11, 5, 'module', { rx: 1.5 }); });
    rect(st, sx - 2.5, sy - 9, 5, 9, 'module', { rx: 1.5 });
    rect(st, sx - 2.5, sy + 6, 5, 8, 'module', { rx: 1.5 });
    add(st, 'circle', { cx: sx, cy: sy + 3.5, r: 3.2, class: 'module node' });
    // Dokket romskip nederst (kapsel med varmeskjold)
    add(st, 'path', { d: 'M' + (sx - 2.5) + ' ' + (sy + 14) + 'h5l2 6h-9z', class: 'dock-ship' });
    rect(st, sx - 4.5, sy + 20, 9, 1.4, 'rk-heat');
    if (tl >= 1) add(st, 'path', { d: 'M' + (sx - 2) + ' ' + (sy - 9) + 'h4l1.6 -5h-7.2z', class: 'dock-ship tourist' });   // turistskipet øverst
    if (tl >= 2) {   // oppblåsbar hotellmodul på enden
      add(st, 'ellipse', { cx: sx + 24, cy: sy + 3.5, rx: 6.5, ry: 4.2, class: 'module hotel' });
      rect(st, sx + 22, sy + 2.5, 4, 2, 'window-lit');
    }
    var lv = Config.space.ventures.tourism.levels;
    add(st, 'title', {}, 'Romstasjonen' + (tl ? ' med ' + lv[Math.min(tl, lv.length) - 1].label.toLowerCase() : ''));
  }

  // Fase 61: skillet mellom bakken og rommet – dis langs horisonten og et skylag over byggeplassen.
  function drawHaze(root, state, sk) {
    var g = add(root, 'g', { class: 'haze-g' });
    rect(g, 0, 296, W, 22, 'haze h1');
    rect(g, 0, 312, W, 30, 'haze h2');
    for (var i = 0; i < 10; i++) {
      add(g, 'ellipse', { cx: (i * 41 + (i % 2) * 14) % (W + 20) - 6, cy: 330 + (i % 3) * 5, rx: 22 + (i % 4) * 7, ry: 4 + (i % 3) * 1.6, class: 'cloud' });
    }
  }

  // Fase 136: nordlyset over horisonten, med styrke (lvl-1..3) og rødt i toppen de sjeldne nettene.
  // Fase 139: gardiner – en skarp, lys nedre kant som blekner oppover (grønt, med rød-lilla topp), loddrette stråler
  // med ulik høyde og styrke, litt uskarpt. Strålene blinker hver for seg, gardinen bølger, og av og til blusser det opp (CSS).
  var CURTAINS = [
    { cls: 'a1', base: 356, amp: 14, f: 50, ph: 0.6, amp2: 6, f2: 23, h: 78 },
    { cls: 'a2', base: 322, amp: 10, f: 62, ph: 2.1, amp2: 4, f2: 19, h: 58 },
    { cls: 'a3', base: 292, amp: 8, f: 70, ph: 4.0, amp2: 3, f2: 29, h: 46 }
  ];
  function curtainY(c, x) { return c.base + c.amp * Math.sin(x / c.f + c.ph) + c.amp2 * Math.sin(x / c.f2); }
  function drawAurora(root, sk, defs) {
    if (!sk.aurora) return;
    var lvl = sk.auroraLevel, au = add(root, 'g', { class: 'aurora lvl-' + lvl + (sk.red ? ' red' : '') });
    var id = 'spa' + (++uid), blur = id + 'b', soft = id + 's';
    if (defs) {
      var gr = add(defs, 'linearGradient', { id: id, x1: '0', y1: '0', x2: '0', y2: '1', class: 'au-grad' + (sk.red ? ' red' : '') });   // toppen → den nedre kanten
      [['0', 'au-top'], ['0.35', 'au-mid'], ['0.82', 'au-low'], ['1', 'au-edge']].forEach(function (s) { add(gr, 'stop', { offset: s[0], class: s[1] }); });
      add(add(defs, 'filter', { id: blur, x: '-20%', y: '-20%', width: '140%', height: '140%' }), 'feGaussianBlur', { stdDeviation: '1.1' });
      add(add(defs, 'filter', { id: soft, x: '-10%', y: '-30%', width: '120%', height: '160%' }), 'feGaussianBlur', { stdDeviation: '2.2' });
    }
    var fill = defs ? 'url(#' + id + ')' : null, n = lvl >= 3 ? 60 : lvl >= 2 ? 45 : 30, made = 0;
    CURTAINS.slice(0, lvl >= 2 ? 3 : 2).forEach(function (c, ci) {
      var g = add(au, 'g', { class: 'curtain ' + c.cls });
      // Selve gardinen: nedre kant langs kurven, toppen h over
      var lowPts = [], topPts = [];
      for (var x = -10; x <= W + 10; x += 10) {
        var y = curtainY(c, x);
        lowPts.push(r1(x) + ' ' + r1(y));
        topPts.unshift(r1(x) + ' ' + r1(y - c.h * (0.75 + 0.25 * Math.sin(x / 37 + ci))));
      }
      add(g, 'path', { d: 'M' + lowPts.join('L') + 'L' + topPts.join('L') + 'z', class: 'au-band', fill: fill, filter: defs ? 'url(#' + soft + ')' : null });
      // Strålene: tynne og loddrette, fordelt langs kurven (fast mønster, ikke tilfeldig)
      var rays = add(g, 'g', { class: 'au-rays', filter: defs ? 'url(#' + blur + ')' : null });
      var share = Math.round(n * (lvl < 2 ? (ci === 0 ? 0.6 : 0.4) : ci === 0 ? 0.45 : ci === 1 ? 0.33 : 0.22));
      for (var k = 0; k < share; k++) {
        var rx = r1(((k * 61 + ci * 17) % 97) / 97 * (W + 10) - 5), ry = curtainY(c, rx);
        var hgt = c.h * (0.55 + ((k * 37 + ci * 11) % 50) / 100), w = 1 + ((k * 13) % 3) * 0.6;
        add(rays, 'rect', { x: r1(rx - w / 2), y: r1(ry - hgt), width: r1(w), height: r1(hgt), class: 'au-ray s' + (k % 3), fill: fill,
          style: 'animation-delay:-' + ((k * 0.73 + ci) % 5).toFixed(2) + 's;animation-duration:' + (2.4 + (k % 5) * 0.55).toFixed(2) + 's' });
        made++;
      }
    });
    au.setAttribute('data-rays', made);
    add(au, 'title', {}, sk.red ? 'Kraftig nordlys i natt, med rødt i toppen' : lvl >= 2 ? 'Sterkt nordlys i natt' : 'Svakt nordlys i natt');
  }

  // Bakken: himmel etter døgn og årstid, nordlys, romsenter (punkt 12 og 14)
  function drawGround(root, state, sk) {
    var ver = state.space.version;
    rect(root, 0, GROUND, W, H - GROUND, 'ground', { rx: 0 });
    if (sk.season === 'winter') rect(root, 0, GROUND, W, 4, 'snow');
    if (sk.aurora) {   // fase 136: svakt skjær av nordlyset på bakken og snøen
      rect(root, 0, GROUND, W, sk.season === 'winter' ? 8 : 4, 'aurora-glow lvl-' + sk.auroraLevel + (sk.red ? ' red' : ''));
    }
    // Fase 61: en stripe med hav i øst (der rakettene skytes ut over)
    var sea = add(root, 'g', { class: 'sea-g' });
    rect(sea, 324, GROUND - 1, W - 324, 9, 'sea');
    add(sea, 'path', { d: 'M324 ' + (GROUND - 1) + 'H' + W, class: 'sea-line' });
    add(sea, 'path', { d: 'M332 ' + (GROUND + 3) + 'h6M346 ' + (GROUND + 5) + 'h8', class: 'wave' });
    if (sk.aurora) add(sea, 'path', { d: 'M326 ' + (GROUND + 1.5) + 'h30M330 ' + (GROUND + 4) + 'h22M336 ' + (GROUND + 6.5) + 'h14', class: 'aurora-sea lvl-' + sk.auroraLevel + (sk.red ? ' red' : '') });   // fase 136: refleks
    // Romsenteret (fase 61): stor monteringshall med høye dører og flagg, lavt kontrollbygg med lysende skjermer,
    // radar og flere bygg etter hvert. Hallen vokser for hver versjon.
    var c = add(root, 'g', { class: 'center' }), lit = sk.time === 'day' ? ' dim' : '';
    var hv = Math.min(104, 62 + ver * 6), vt = GROUND - hv;
    rect(c, 8, vt, 52, hv, 'vab');
    rect(c, 8, vt, 52, 3, 'vab-roof');
    rect(c, 27, vt + 10, 16, hv - 10, 'vab-door');
    for (var dy = vt + 18; dy < GROUND - 2; dy += 8) add(c, 'line', { x1: 27, y1: dy, x2: 43, y2: dy, class: 'vab-door-line' });
    // Flagget på veggen: et merke i selskapets farger
    rect(c, 11, vt + 8, 13, 8, 'vab-flag');
    rect(c, 11, vt + 10.7, 13, 2.6, 'vab-flag-stripe');
    rect(c, 46, vt + 8, 11, 3, 'window-lit' + lit);
    if (sk.time !== 'day') for (var wy = vt + 18; wy < GROUND - 8; wy += 10) rect(c, 48, wy, 6, 2.5, 'window-lit night-win');   // fase 136: lys i vinduene
    add(c, 'title', {}, 'Monteringshallen: her settes rakettene sammen');
    // Kontrollbygget: lavt, med skjermer som lyser
    var kx = 66;
    rect(c, kx, GROUND - 15, 46, 15, 'control');
    rect(c, kx - 1, GROUND - 16, 48, 2, 'vab-roof');
    for (var k = 0; k < 6; k++) rect(c, kx + 4 + k * 7, GROUND - 11, 5, 3.4, 'screen' + (k % 3 === 1 ? ' blink' : ''), { style: 'animation-delay:' + (k * 0.4).toFixed(1) + 's' });
    if (sk.time !== 'day') add(c, 'path', { d: 'M' + (kx + 2) + ' ' + GROUND + 'h42l6 6h-54z', class: 'window-spill' });   // fase 136: lyset fra vinduene på bakken
    add(c, 'line', { x1: kx + 38, y1: GROUND - 16, x2: kx + 38, y2: GROUND - 28, class: 'dish-pole' });
    add(c, 'title', {}, 'Kontrollsenteret');
    if (ver >= 1) {   // radar
      add(c, 'path', { d: 'M118 ' + (GROUND - 22) + 'a12 12 0 0 1 18 -12z', class: 'dish' });
      add(c, 'line', { x1: 126, y1: GROUND - 20, x2: 126, y2: GROUND, class: 'dish-pole' });
    }
    if (ver >= 2) {
      rect(c, 140, GROUND - 24, 26, 24, 'hangar big');
      add(c, 'path', { d: 'M140 ' + (GROUND - 24) + 'Q153 ' + (GROUND - 34) + ' 166 ' + (GROUND - 24) + 'z', class: 'hangar big' });
    }
    if (ver >= 3) add(c, 'path', { d: 'M100 ' + (GROUND - 15) + 'a8 8 0 0 1 16 0z', class: 'dome-c' });
    // Skiltet med navnet
    rect(c, 8, GROUND + 8, 120, 16, 'sign', { rx: 3 });
    var nm = Space.name(state);
    add(c, 'text', { x: 68, y: GROUND + 20, 'text-anchor': 'middle', class: 'sign-text' }, nm.length > 24 ? nm.slice(0, 23) + '…' : nm);
    // Startrampa med flammegrøft under, som leder flammen ut mot øst
    add(root, 'path', { d: 'M' + (PAD_X - 10) + ' ' + GROUND + 'V' + (GROUND + 6) + 'H' + (PAD_X + 30) + 'L' + (PAD_X + 36) + ' ' + GROUND + 'z', class: 'trench' });
    add(root, 'path', { d: 'M' + (PAD_X - 8) + ' ' + GROUND + 'Q' + (PAD_X - 5) + ' ' + (GROUND + 5) + ' ' + (PAD_X + 6) + ' ' + (GROUND + 5.5), class: 'deflector' });
    rect(root, PAD_X - 34, GROUND - 6, 22, 6, 'pad');
    rect(root, PAD_X + 12, GROUND - 6, 22, 6, 'pad');
    rect(root, PAD_X - 12, GROUND - 6, 24, 2, 'pad');
  }

  // Fase 61: halve bredden på raketten (med sideraketter), og bredden i en gitt høyde over rampa.
  function halfWidth(vid) {
    var L = layout(vid), m = L.w / 2;
    L.layers.forEach(function (l) { if (l.w) m = Math.max(m, l.w / 2); });
    if (L.boosters) m = Math.max(m, L.w / 2 + (L.boosters.n > 2 ? L.boosters.w * 2 - 1 : L.boosters.w + 0.3));
    return m;
  }
  function widthAt(vid, up) {
    var L = layout(vid), y = 0, w = L.w;
    L.layers.some(function (l) { w = l.w || L.w; y += l.h; return y >= up; });
    return w;
  }

  // Byggeplassen: tårnet tett inntil raketten, med mannskapsbro, slanger, lynavleder og varsellys;
  // vanntårn og drivstofftanker ved rampa, kran og folk på stillaset mens den bygges, kald damp når den er klar (fase 61).
  function drawSite(root, state, v, info, sk) {
    var s = state.space, rh = rocketHeight(v.id), base = GROUND - 6, rTop = base - rh;
    var tx = r1(PAD_X + halfWidth(v.id) + 2), TW = 12, top = rTop - 16;
    var g = add(root, 'g', { class: 'site' + (sk.time === 'night' ? ' night' : '') });
    // Vanntårnet (til lyddempingen) og drivstofftankene som kuler
    var wx = tx + TW + 24, wg = add(g, 'g', { class: 'water-tower' });
    add(wg, 'path', { d: 'M' + (wx - 6) + ' ' + GROUND + 'L' + (wx - 3) + ' ' + (GROUND - 50) + 'M' + (wx + 6) + ' ' + GROUND + 'L' + (wx + 3) + ' ' + (GROUND - 50) +
      'M' + (wx - 5) + ' ' + (GROUND - 20) + 'H' + (wx + 5) + 'M' + (wx - 4) + ' ' + (GROUND - 36) + 'H' + (wx + 4), class: 'wt-legs' });
    rect(wg, wx - 8, GROUND - 62, 16, 12, 'wt-tank', { rx: 3 });
    add(wg, 'path', { d: 'M' + (wx - 8) + ' ' + (GROUND - 62) + 'Q' + wx + ' ' + (GROUND - 70) + ' ' + (wx + 8) + ' ' + (GROUND - 62) + 'z', class: 'wt-tank' });
    add(wg, 'line', { x1: wx, y1: GROUND - 67, x2: wx, y2: GROUND - 84, class: 'rod' });
    add(wg, 'title', {}, 'Vanntårnet: vann over rampa demper lyden ved oppskyting');
    var fx = wx + 22, fg = add(g, 'g', { class: 'fuel-tanks' });
    [0, 15].forEach(function (d, k) {
      var r = k ? 5.5 : 6.5, cy = GROUND - 4 - r;
      add(fg, 'path', { d: 'M' + (fx + d - r * 0.6) + ' ' + GROUND + 'V' + r1(cy) + 'M' + (fx + d + r * 0.6) + ' ' + GROUND + 'V' + r1(cy), class: 'wt-legs' });
      add(fg, 'circle', { cx: fx + d, cy: r1(cy), r: r, class: 'fuel-sphere' + (k ? ' lox' : '') });
    });
    add(fg, 'path', { d: 'M' + (fx - 6) + ' ' + (GROUND - 2) + 'H' + r1(tx + TW), class: 'fuel-pipe' });
    add(fg, 'title', {}, 'Drivstofftankene ved rampa');
    // Tårnet med kryssavstivning, tett inntil raketten
    rect(g, tx, top, TW, GROUND - top, 'tower');
    for (var y = top + 6; y < GROUND - 6; y += 12) add(g, 'path', { d: 'M' + tx + ' ' + r1(y) + 'l' + TW + ' 10M' + r1(tx + TW) + ' ' + r1(y) + 'l-' + TW + ' 10', class: 'tower-x' });
    // Lynavleder og varsellys på toppen
    add(g, 'line', { x1: tx + TW / 2, y1: top, x2: tx + TW / 2, y2: top - 18, class: 'rod' });
    add(g, 'path', { d: 'M' + r1(tx + TW / 2) + ' ' + (top - 18) + 'L' + wx + ' ' + (GROUND - 84), class: 'rod-wire' });
    add(g, 'circle', { cx: tx + TW / 2, cy: top - 2, r: 2, class: 'warn-light' });
    // Armene inn til raketten: mannskapsbroa øverst og to slanger lenger ned
    var arms = add(g, 'g', { class: 'arms' });
    var ay = rTop + Math.min(rh * 0.16, 40), aEdge = PAD_X + widthAt(v.id, base - ay) / 2;
    rect(arms, aEdge, ay - 1.5, tx - aEdge, 3, 'arm');
    rect(arms, aEdge, ay - 5, 5, 7, 'arm-room', { rx: 1 });
    [0.45, 0.72].forEach(function (f) {
      var hy = rTop + rh * f, edge = PAD_X + widthAt(v.id, base - hy) / 2;
      if (edge > tx - 1) return;
      add(arms, 'path', { d: 'M' + r1(tx) + ' ' + r1(hy - 3) + 'Q' + r1((tx + edge) / 2) + ' ' + r1(hy + 5) + ' ' + r1(edge) + ' ' + r1(hy), class: 'hose' });
    });
    add(arms, 'title', {}, 'Tårnet med mannskapsbro og slanger inn til raketten');
    var working = v.parts.filter(function (p) { var st = info(p.id).st; return st === 'working' || st === 'retest'; });
    var building = s.rocket && s.rocket.daysLeft > 0;
    // Kranen: armen går ut over raketten, og kroken løfter neste del
    if (working.length || building) {
      var jy = top - 14;
      add(g, 'line', { x1: tx + TW / 2, y1: top, x2: tx + TW / 2, y2: jy, class: 'crane' });
      var hookX = PAD_X - halfWidth(v.id) - 10, cargoY = jy + 26;
      add(g, 'line', { x1: tx + 24, y1: jy, x2: hookX - 8, y2: jy, class: 'crane' });
      var hook = add(g, 'g', { class: 'hook' });
      add(hook, 'line', { x1: hookX, y1: jy, x2: hookX, y2: cargoY, class: 'cable' });
      rect(hook, hookX - 7, cargoY, 14, 9, 'cargo-box');
      if (working[0]) add(hook, 'title', {}, 'Kranen løfter: ' + working[0].label.toLowerCase());
      // Folk på stillaset ved tårnet: én per del i arbeid, tre når raketten bygges
      var people = building ? 3 : working.length;
      for (var p = 0; p < people; p++) {
        var py = GROUND - 30 - p * 34, px = tx + TW + 5;
        add(g, 'line', { x1: tx + TW, y1: py + 8, x2: tx + TW + 10, y2: py + 8, class: 'scaffold' });
        add(g, 'circle', { cx: px, cy: py - 2, r: 1.8, class: 'worker' });
        add(g, 'line', { x1: px, y1: py, x2: px, y2: py + 7, class: 'worker-body' });
      }
    }
  }

  // Kald damp fra tankene når raketten står klar (fase 61), tegnet over raketten.
  function drawVapor(root, v) {
    var rh = rocketHeight(v.id), base = GROUND - 6, g = add(root, 'g', { class: 'vapor' });
    var spots = [[0.3, -1], [0.3, 1], [0.55, -1], [0.62, 1], [0.04, -1], [0.04, 1]];
    spots.forEach(function (sp, i) {
      var y = base - rh * sp[0], x = PAD_X + sp[1] * (widthAt(v.id, rh * sp[0]) / 2 + 2);
      add(g, 'circle', { cx: r1(x), cy: r1(y), r: i >= 4 ? 6 : 3.5, class: 'puff' + (sp[1] > 0 ? ' east' : ' west'), style: 'animation-delay:' + (i * 0.45).toFixed(2) + 's' });
    });
    add(g, 'title', {}, 'Kald damp fra drivstofftankene: raketten er fylt og klar');
  }

  // Flomlys fra rampa som lyser opp raketten nedenfra om natta (fase 61).
  function drawFloodlights(root, v, defs) {
    var rh = rocketHeight(v.id), base = GROUND - 6, hw = halfWidth(v.id), g = add(root, 'g', { class: 'floodlights' });
    var gid = 'spf' + (++uid), gr = add(defs, 'linearGradient', { id: gid, x1: '0', y1: '1', x2: '0', y2: '0' });
    add(gr, 'stop', { offset: '0', class: 'fl-hi' });
    add(gr, 'stop', { offset: '1', class: 'fl-lo' });
    [-1, 1].forEach(function (d) {
      var lx = PAD_X + d * (hw + 16), reach = base - rh * 0.95;
      add(g, 'path', { d: 'M' + r1(lx) + ' ' + (GROUND - 4) + 'L' + r1(PAD_X - d * hw * 0.4) + ' ' + r1(reach) + 'L' + r1(PAD_X + d * (hw + 10)) + ' ' + r1(reach + 10) + 'z', class: 'beam-cone', fill: 'url(#' + gid + ')' });
      rect(g, lx - 3, GROUND - 5, 6, 3, 'lamp', { rx: 1 });
    });
  }

  // ---------- Liste over delene ved siden av bildet (punkt 16) ----------
  // Fase 56: den eneste lista over delene – status og (med opts.partAction) knappen på samme rad.
  // Fase 67: «12 % · 44 d igjen» – samme tall som dagene (prosenten rundes ned).
  function progressText(state, id) {
    var pr = Space.partProgress(state, id);
    return pr ? pr.pct + ' % · ' + pr.daysLeft + ' d igjen' : '';
  }

  function legend(state, opts) {
    var v = Space.current(state), h = UIKit.h;
    if (!v) return null;
    opts = opts || {};
    var info = partInfo(state, v), queue = Space.queue(state);
    return h('ul', { class: 'space-legend' }, v.parts.map(function (p) {
      var st = info(p.id), q = st.q !== undefined ? Math.round(st.q * 100) : null;
      var qi = queue.indexOf(p.id);
      var text = st.st === 'done' ? 'Kvalitet ' + q + ' %' + (st.warn ? ' ⚠' : '') : st.st === 'none' ? (qi >= 0 ? 'I kø (nr. ' + (qi + 1) + ')' : 'Ikke startet · ' + p.days + ' d') :
        (st.st === 'retest' ? 'Testes på nytt ' : 'Utvikles ') + progressText(state, p.id);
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
  // Fase 61: stor flamme med lys kjerne, røyk og damp som sprer seg langs bakken, raketten går sakte og så raskere,
  // bøyer av mot øst (høyre), og sidarakettene og første trinn faller av.
  function launchOverlay(state, l) {
    var v = Config.space.versions.find(function (x) { return x.id === l.version; });
    var root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'space-svg launch-overlay ' + (l.success ? 'ok' : 'fail'), 'aria-hidden': 'true' });
    var defs = add(root, 'defs', {});
    var all = function () { return { st: 'done', fill: 1, q: 1 }; };
    var z = zoomFor(l.version), lay = z.t ? add(root, 'g', { transform: z.t }) : root;   // fase 138: samme utsnitt som bildet under
    // Lyset fra flammen på bakken
    add(lay, 'ellipse', { cx: PAD_X, cy: GROUND, rx: 90, ry: 14, class: 'launch-glow' });
    var mover = add(lay, 'g', { class: 'mover', style: 'transform-origin:' + PAD_X + 'px ' + (GROUND - 6) + 'px' });
    var rk = drawRocket(mover, l.version, PAD_X, GROUND - 6, all, { defs: defs, plain: true, flame: 'launch' });
    if (rk.interY !== null) {   // andre trinn tenner når første trinn faller av
      var w2 = layout(l.version).w * 0.7;
      add(mover, 'path', { d: 'M' + r1(PAD_X - w2 / 2) + ' ' + r1(rk.interY) + 'q' + r1(w2 / 2) + ' ' + r1(30 + w2 * 2) + ' ' + r1(w2) + ' 0z', class: 'flame go stage2-flame' });
      root.classList.add('staged');
    }
    // Røyk og damp som ruller ut langs bakken til begge sider, og en sky fra flammegrøfta mot øst
    var smoke = add(lay, 'g', { class: 'smoke' });
    for (var i = 0; i < 12; i++) {
      var side = i % 2 ? 'east' : 'west', k = Math.floor(i / 2);
      add(smoke, 'ellipse', { cx: PAD_X + (side === 'east' ? 6 : -6), cy: GROUND - 4 - (k % 3) * 3, rx: 12 + k * 2, ry: 8 + (k % 3) * 2,
        class: 'puff ' + side + ' p' + (k % 3), style: 'animation-delay:' + (1.4 + k * 0.12).toFixed(2) + 's' });
    }
    [0, 1, 2].forEach(function (k) {
      add(smoke, 'circle', { cx: PAD_X + 34 + k * 6, cy: GROUND - 2, r: 10 + k * 3, class: 'steam', style: 'animation-delay:' + (1.7 + k * 0.2).toFixed(2) + 's' });
    });
    if (!l.success) {
      var bang = add(lay, 'g', { class: 'bang' });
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
    // Fase 67: delene og rakettraden i én kolonne (ved siden av bildet på PC, under det ellers)
    var old = box.querySelector('.space-side');
    if (old) old.remove();
    var side = document.createElement('div');
    side.className = 'space-side';
    var lg = legend(state, opts);
    if (lg) side.appendChild(lg);
    if (opts && opts.after) { opts.after.classList.add('space-after'); side.appendChild(opts.after); }
    if (side.children.length) box.appendChild(side);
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
      }, 5600);
    }
  }

  // ---------- Små bilder: feiringsskjermen og Oversikt (punkt 6 og 17) ----------
  // Én rakett for en versjon, ferdig bygget, mot himmel og stjerner. Brukes på feiringsskjermen.
  function rocketPicture(vid, opts) {
    opts = opts || {};
    var rh = rocketHeight(vid), Hh = rh + 60, Ww = 110;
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
    sky: sky, auroraLevel: auroraLevel, zoomFor: zoomFor, shortName: shortName, sunAt: sunAt, moonPhase: moonPhase, moonAt: moonAt, phaseName: phaseName, rocketHeight: rocketHeight, layoutParts: layoutParts, LAYOUTS: LAYOUTS, launchOverlay: launchOverlay };
})();
