// Fase 24: lyd og musikk, laget i nettleseren med Web Audio (ingen lydfiler).
// Lydeffekter: play(kind). Musikk: setMusic(true/false) og mood(state) – rolig, gode tider eller krise.
// Innstillingene (lyd, musikk, volum) eies av UISettings, som kaller hit.
var UISound = (function () {
  var ctx = null, master = null, volume = 0.7;
  var music = { on: false, timer: null, next: 0, mood: 'calm', bus: null, buses: null };

  function audio() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    if (master) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.05);
  }

  // Én tone: frekvens, start, lengde, styrke, bølgeform og valgfritt filter.
  function tone(f, t, len, peak, type, dest, cutoff) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.03, len / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    var out = g;
    if (cutoff) {
      var lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = cutoff;
      g.connect(lp);
      out = lp;
    }
    o.connect(g);
    out.connect(dest || master);
    o.start(t);
    o.stop(t + len + 0.05);
    return o;
  }

  var SOUNDS = {
    good: function (t) { [660, 880].forEach(function (f, i) { tone(f, t + i * 0.11, 0.18, 0.12); }); },
    bad: function (t) { [220, 165].forEach(function (f, i) { tone(f, t + i * 0.11, 0.2, 0.12, 'triangle'); }); },
    ping: function (t) { tone(880, t, 0.2, 0.12); },
    achievement: function (t) { [523, 659, 784].forEach(function (f, i) { tone(f, t + i * 0.11, 0.2, 0.12); }); },
    // Et lite «kling» i kassa
    sale: function (t) { tone(1568, t, 0.07, 0.035, 'triangle'); tone(2093, t + 0.06, 0.12, 0.03, 'triangle'); },
    // Månedsslutt: rolig brutt akkord
    month: function (t) { [392, 494, 587, 784].forEach(function (f, i) { tone(f, t + i * 0.09, 0.5, 0.07, 'sine', null, 2500); }); },
    // Rekord: liten fanfare
    record: function (t) {
      [[523, 0], [523, 0.12], [659, 0.24], [784, 0.4]].forEach(function (n) { tone(n[0], t + n[1], 0.22, 0.1, 'square', null, 1800); });
      tone(1047, t + 0.58, 0.6, 0.09, 'square', null, 2200);
    },
    // Krise: lav, synkende buldring
    crisis: function (t) {
      var o = tone(110, t, 0.9, 0.16, 'sawtooth', null, 400);
      o.frequency.exponentialRampToValueAtTime(55, t + 0.9);
      tone(116, t + 0.05, 0.85, 0.08, 'sawtooth', null, 300);
    }
  };

  function play(kind) {
    try {
      if (!audio()) return;
      (SOUNDS[kind] || SOUNDS.ping)(ctx.currentTime + 0.01);
    } catch (e) { /* lyd ikke tilgjengelig */ }
  }

  // ---------- Musikk ----------
  // Fase 141: komponisten (ren logikk, ingen lyd) planlegger takt for takt. Hver stemning har flere progresjoner
  // som byttes etter 2–4 runder, med en pustetakt av og til, og en melodi som vandrer i skalaen over akkordene.
  // Når stemningen skifter, spilles den gamle videre i FADE_BARS takter mens den tones ned (egen buss per stemning).
  function midiF(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  var Am = [57, 60, 64], C = [48, 52, 55], Dm = [50, 53, 57], Em = [52, 55, 59], E = [52, 56, 59], F = [53, 57, 60],
    G = [55, 59, 62], Bb = [58, 62, 65], Gd = [56, 59, 62], B7 = [47, 51, 54];
  var PROGRESSIONS = {
    calm: [[Am, F, G, E], [F, C, G, Am], [Am, Dm, Em, Am], [C, Em, F, G]],
    good: [[C, G, Am, F], [F, G, C, Am], [C, F, Dm, G], [Am, F, C, G]],
    tense: [[Am, Bb, Am, Gd], [Dm, Bb, E, Am], [Am, F, E, E], [Em, C, B7, Em]]
  };
  // Skalaene melodien går i (midi), og hvor mye den spiller.
  var SCALES = {
    calm: [64, 67, 69, 72, 74, 76, 79, 81],            // a-moll pentaton
    good: [67, 69, 72, 74, 76, 79, 81, 84],            // C-dur pentaton
    tense: [64, 65, 68, 69, 71, 72, 74, 76]            // a-moll harmonisk
  };
  var MELODY = {
    calm: { min: 1, max: 3, rest: 0.3 },
    good: { min: 2, max: 5, rest: 0.15 },
    tense: { min: 0, max: 2, rest: 0.4 }
  };
  var BAR = 2.4, SLOTS = 8, FADE_BARS = 2;   // sekunder per takt, åttendeler, takter i overgangen

  function composer(seed) {
    var sd = (seed >>> 0) || 1;
    function rand() { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }
    function rounds() { return 2 + Math.floor(rand() * 3); }   // 2–4 runder før neste progresjon
    function otherProg(mood, not) {
      var n = PROGRESSIONS[mood].length, i = Math.floor(rand() * (n - 1));
      return not === null || not === undefined ? Math.floor(rand() * n) : (i >= not ? i + 1 : i);
    }
    var c = { mood: 'calm', prog: 0, step: 0, rounds: 2, breath: false, fade: null, mel: 3, rand: rand };
    c.prog = otherProg('calm', null);

    // Én takt: akkord, bass og melodi. rest = pustetakt (bare en svak flate).
    function plan(mood, prog, step, breath) {
      var chord = PROGRESSIONS[mood][prog][step % 4], out = { mood: mood, prog: prog, step: step,
        chord: chord.map(function (m) { return midiF(m); }), bass: midiF(chord[0] - 12), notes: [], rest: !!breath };
      if (breath) return out;
      var md = MELODY[mood], scale = SCALES[mood];
      if (rand() < md.rest) return out;   // takt uten melodi
      var count = md.min + Math.floor(rand() * (md.max - md.min + 1)), slots = [];
      while (slots.length < count) {
        var sl = Math.floor(rand() * SLOTS);
        if (slots.indexOf(sl) < 0) slots.push(sl);
      }
      slots.sort(function (x, y) { return x - y; });
      slots.forEach(function (sl, i) {
        if (sl === 0) {   // på slaget: nærmeste akkordtone i skalaen
          var tones = chord.map(function (m) { var x = m; while (x < scale[0]) x += 12; return x; });
          var want = tones[Math.floor(rand() * tones.length)], best = 0;
          scale.forEach(function (m, k) { if (Math.abs(m - want) < Math.abs(scale[best] - want)) best = k; });
          c.mel = best;
        } else {          // ellers et lite steg opp eller ned
          var stepTo = [-2, -1, -1, 1, 1, 2][Math.floor(rand() * 6)];
          c.mel = Math.max(0, Math.min(scale.length - 1, c.mel + stepTo));
        }
        var next = slots[i + 1] === undefined ? SLOTS : slots[i + 1];
        out.notes.push({ at: sl * BAR / SLOTS, f: midiF(scale[c.mel]), len: Math.min(0.9, (next - sl) * BAR / SLOTS * 1.1),
          peak: 0.018 + rand() * 0.012 });
      });
      return out;
    }

    function advance() {
      c.step++;
      if (c.step % 4) return;
      if (--c.rounds > 0) return;
      c.prog = otherProg(c.mood, c.prog);
      c.rounds = rounds();
      c.step = 0;
      c.breath = rand() < 0.5;   // pust før den nye progresjonen, av og til
    }

    // Neste takt: en liste med planer (to under en overgang: den gamle stemningen som tones ned, og den nye).
    c.next = function () {
      var bars = [];
      if (c.fade) {
        bars.push(plan(c.fade.mood, c.fade.prog, c.fade.step, false));
        c.fade.step++;
        if (--c.fade.bars <= 0) c.fade = null;
      }
      var breath = c.breath;
      c.breath = false;
      bars.push(plan(c.mood, c.prog, c.step, breath));
      if (!breath) advance();
      return bars;
    };
    // Ny stemning. instant: bytt uten overgang (musikken er av). Gir true når stemningen skiftet.
    c.setMood = function (m, instant) {
      if (m === c.mood || !PROGRESSIONS[m]) return false;
      c.fade = instant ? null : { mood: c.mood, prog: c.prog, step: c.step, bars: FADE_BARS };
      c.mood = m;
      c.prog = otherProg(m, null);
      c.step = 0;
      c.rounds = rounds();
      c.breath = false;
      return true;
    };
    return c;
  }

  var comp = composer(Date.now() % 100000);

  function busFor(mood) {
    if (!music.buses) music.buses = {};
    if (!music.buses[mood]) {
      var g = ctx.createGain();
      g.gain.value = mood === comp.mood ? 1 : 0.0001;
      g.connect(music.bus);
      music.buses[mood] = g;
    }
    return music.buses[mood];
  }

  function scheduleBar(t) {
    comp.next().forEach(function (p) {
      var bus = busFor(p.mood), pad = p.rest ? 0.45 : 1;
      p.chord.forEach(function (f) {
        tone(f, t, BAR * 1.05, 0.035 * pad, 'triangle', bus, 900);
        tone(f * 1.005, t, BAR * 1.05, 0.02 * pad, 'sine', bus, 1200);   // litt svevende
      });
      if (!p.rest) tone(p.bass, t, BAR * 0.9, 0.06, 'sine', bus, 300);
      p.notes.forEach(function (n) { tone(n.f, t + n.at, n.len, n.peak, 'sine', bus, 2400); });
    });
  }

  // Overgang: den gamle stemningen tones ned over et par takter, den nye opp.
  function crossfade(from, to) {
    if (!ctx || !music.bus) return;
    var now = ctx.currentTime, old = busFor(from), nw = busFor(to);
    old.gain.cancelScheduledValues(now);
    old.gain.setTargetAtTime(0.0001, now + 0.2, BAR * FADE_BARS / 4);
    nw.gain.cancelScheduledValues(now);
    nw.gain.setValueAtTime(Math.max(0.0001, nw.gain.value), now);
    nw.gain.exponentialRampToValueAtTime(1, now + BAR * 1.5);
  }

  function loop() {
    if (!music.on || !ctx) return;
    while (music.next < ctx.currentTime + 1.2) {
      scheduleBar(music.next);
      music.next += BAR;
    }
  }

  function setMusic(on) {
    music.on = !!on;
    try {
      if (music.on) {
        if (!audio()) return;
        if (!music.bus) {
          music.bus = ctx.createGain();
          music.bus.connect(master);
        }
        music.bus.gain.cancelScheduledValues(ctx.currentTime);
        music.bus.gain.setTargetAtTime(1, ctx.currentTime, 0.5);
        music.next = Math.max(music.next, ctx.currentTime + 0.1);
        if (!music.timer) music.timer = setInterval(loop, 400);
        loop();
      } else {
        if (music.timer) { clearInterval(music.timer); music.timer = null; }
        if (music.bus) music.bus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3);
      }
    } catch (e) { /* lyd ikke tilgjengelig */ }
  }

  // Stemningen følger spillet: krise når kassa er tom eller noe går galt, gode tider etter en god måned.
  function moodFor(state) {
    if (state.gameOver) return 'calm';
    var crisis = state.money < 0 || state.bills.some(function (b) { return b.dueDay < state.day; }) ||
      state.modifiers.some(function (m) { return m.demandMult < 0.85; });
    if (crisis) return 'tense';
    if (state.lastMonthProfit > 0 && state.monthHistory.length > 1) return 'good';
    return 'calm';
  }

  function mood(state) {
    var m = moodFor(state), from = comp.mood;
    music.mood = m;
    if (comp.setMood(m, !music.on || !music.bus)) {
      try { if (music.on) crossfade(from, m); } catch (e) { /* lyd ikke tilgjengelig */ }
    }
  }

  function musicOn() { return music.on; }

  return { play: play, setVolume: setVolume, setMusic: setMusic, mood: mood, moodFor: moodFor, musicOn: musicOn,
    composer: composer, PROGRESSIONS: PROGRESSIONS, FADE_BARS: FADE_BARS };
})();
