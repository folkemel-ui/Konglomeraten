// Fase 24: lyd og musikk, laget i nettleseren med Web Audio (ingen lydfiler).
// Lydeffekter: play(kind). Musikk: setMusic(true/false) og mood(state) – rolig, gode tider eller krise.
// Innstillingene (lyd, musikk, volum) eies av UISettings, som kaller hit.
var UISound = (function () {
  // Fase 142: effekter og musikk har hver sin buss og sitt volum, gjennom en kompressor (så lyder samtidig ikke skurrer).
  // Musikken går via duck, som dempes mens en stor lyd spilles.
  var ctx = null, master = null, fxBus = null, musicGain = null, duck = null, hushGain = null, hushLevel = 1, fxVolume = 0.7, musicVolume = 0.7;
  var music = { on: false, timer: null, next: 0, mood: 'calm', bus: null, buses: null };

  function audio() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 12;
      comp.ratio.value = 6;
      comp.attack.value = 0.005;
      comp.release.value = 0.2;
      comp.connect(ctx.destination);
      master = ctx.createGain();
      master.gain.value = 1;
      master.connect(comp);
      fxBus = ctx.createGain();
      fxBus.gain.value = fxVolume;
      fxBus.connect(master);
      musicGain = ctx.createGain();
      musicGain.gain.value = musicVolume;
      musicGain.connect(master);
      hushGain = ctx.createGain();   // fase 143: pause og skjult fane
      hushGain.gain.value = hushLevel;
      hushGain.connect(musicGain);
      duck = ctx.createGain();
      duck.gain.value = 1;
      duck.connect(hushGain);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function clamp01(v) { return Math.max(0, Math.min(1, Number(v) || 0)); }
  function setVolume(fx, mus) {
    fxVolume = clamp01(fx);
    musicVolume = clamp01(mus === undefined ? fx : mus);
    if (!ctx) return;
    fxBus.gain.setTargetAtTime(fxVolume, ctx.currentTime, 0.05);
    musicGain.gain.setTargetAtTime(musicVolume, ctx.currentTime, 0.05);
  }
  function volumes() { return { fx: fxVolume, music: musicVolume, hush: hushLevel }; }
  function setHush(v) {
    hushLevel = clamp01(v);
    if (ctx && hushGain) hushGain.gain.setTargetAtTime(Math.max(0.0001, hushLevel), ctx.currentTime, 0.3);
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
    out.connect(dest || fxBus);
    o.start(t);
    o.stop(t + len + 0.05);
    return o;
  }

  // Hvit støy (folkemengde, rakettbrøl), filtrert.
  var noiseBuf = null;
  function noise(t, len, peak, type, freq, q, dest) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    var src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf;
    src.loop = true;
    f.type = type || 'lowpass';
    f.frequency.value = freq || 800;
    if (q) f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.4, len / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f);
    f.connect(g);
    g.connect(dest || fxBus);
    src.start(t);
    src.stop(t + len + 0.05);
    return { src: src, filter: f };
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
    // Fase 143: prøvelyden ved volumet – en kort, rolig akkord
    preview: function (t) {
      [523, 659, 784].forEach(function (f, i) { tone(f, t + i * 0.06, 0.7, 0.08, 'triangle', null, 2400); });
      tone(262, t, 0.8, 0.06, 'sine', null, 600);
    },
    // Fase 142: oppskyting – brøl som stiger og en tone som går opp mot himmelen
    launch: function (t) {
      var n = noise(t, 3.2, 0.22, 'lowpass', 180);
      n.filter.frequency.exponentialRampToValueAtTime(1400, t + 2.6);
      var o = tone(70, t + 0.2, 2.8, 0.1, 'sawtooth', null, 500);
      o.frequency.exponentialRampToValueAtTime(220, t + 3);
      [392, 523, 659, 784].forEach(function (f, i) { tone(f, t + 1.6 + i * 0.16, 0.9, 0.05, 'triangle', null, 2400); });
    },
    // Fotballfest: jubel fra tribunen og et lite trompetstøt
    party: function (t) {
      noise(t, 2.4, 0.12, 'bandpass', 1100, 0.7);
      noise(t + 0.3, 1.8, 0.07, 'bandpass', 2200, 0.9);
      [[392, 0.2], [392, 0.38], [523, 0.56], [392, 0.9], [523, 1.08], [659, 1.26]].forEach(function (n) { tone(n[0], t + n[1], 0.2, 0.07, 'square', null, 1600); });
      tone(784, t + 1.45, 0.7, 0.07, 'square', null, 1800);
    },
    // Feiringsskjermen: stor akkord som bygger seg opp
    celebrate: function (t) {
      [262, 330, 392, 523].forEach(function (f, i) { tone(f, t + i * 0.08, 1.6, 0.06, 'triangle', null, 2000); });
      [523, 659, 784, 1047].forEach(function (f, i) { tone(f, t + 0.45 + i * 0.1, 1.2, 0.05, 'square', null, 2400); });
      tone(131, t, 1.8, 0.09, 'sine', null, 400);
      noise(t + 0.4, 0.8, 0.03, 'highpass', 5000);   // cymbal
    },
    // Krise: lav, synkende buldring
    crisis: function (t) {
      var o = tone(110, t, 0.9, 0.16, 'sawtooth', null, 400);
      o.frequency.exponentialRampToValueAtTime(55, t + 0.9);
      tone(116, t + 0.05, 0.85, 0.08, 'sawtooth', null, 300);
    }
  };

  // Store lyder demper musikken mens de spilles (sekunder).
  var BIG = { record: 1.4, achievement: 0.8, launch: 3.4, party: 2.4, celebrate: 2.2, crisis: 1.2 };

  function play(kind) {
    try {
      if (!audio()) return;
      var t = ctx.currentTime + 0.01;
      (SOUNDS[kind] || SOUNDS.ping)(t);
      if (BIG[kind]) {
        duck.gain.cancelScheduledValues(t);
        duck.gain.setTargetAtTime(0.3, t, 0.08);
        duck.gain.setTargetAtTime(1, t + BIG[kind], 0.4);
      }
    } catch (e) { /* lyd ikke tilgjengelig */ }
  }

  // Fase 142: felles grense for lydeffekter. offer(lyd) legger fram en lyd; flush(nå) gir den viktigste som venter
  // når det har gått minst gap ms siden forrige. Lavere prioritet enn den som venter, kastes. Ren logikk (testes).
  var PRIORITY = { crisis: 6, record: 5, launch: 5, party: 5, celebrate: 5, achievement: 4, ping: 3, bad: 2, good: 2, month: 1, sale: 0 };
  function prio(kind) { return PRIORITY[kind] === undefined ? 1 : PRIORITY[kind]; }
  function limiter(gap) {
    var l = { gap: gap || 1000, last: -Infinity, pending: null };
    l.offer = function (kind) {
      if (!l.pending || prio(kind) > prio(l.pending)) l.pending = kind;
    };
    l.wait = function (now) { return l.pending ? Math.max(0, l.last + l.gap - now) : null; };
    l.flush = function (now) {
      if (!l.pending || now - l.last < l.gap) return null;
      var k = l.pending;
      l.pending = null;
      l.last = now;
      return k;
    };
    return l;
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
          music.bus.connect(duck);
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

  // Stemningen følger spillet: gode tider etter en god måned. Fase 143: krise bare ved ekte fare – negativ kassa,
  // en forfalt regning nær konkurs (DANGER_DAYS før fristen, som pausen i Advisor.dangerBill) eller en krise som
  // tar mange kunder. Én liten forfalt regning gjør ikke musikken mørk.
  var DANGER_DAYS = 5;
  function moodFor(state) {
    if (state.gameOver) return 'calm';
    var grace = (window.Config && Config.graceDays) || 14;
    var crisis = state.money < 0 ||
      state.bills.some(function (b) { return b.dueDay < state.day && grace - (state.day - b.dueDay) <= DANGER_DAYS; }) ||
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

  return { play: play, setVolume: setVolume, volumes: volumes, setHush: setHush, DANGER_DAYS: DANGER_DAYS, limiter: limiter, PRIORITY: PRIORITY, BIG: BIG, SOUNDS: SOUNDS, setMusic: setMusic, mood: mood, moodFor: moodFor, musicOn: musicOn,
    composer: composer, PROGRESSIONS: PROGRESSIONS, FADE_BARS: FADE_BARS };
})();
