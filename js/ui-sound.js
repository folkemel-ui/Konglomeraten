// Fase 24: lyd og musikk, laget i nettleseren med Web Audio (ingen lydfiler).
// Lydeffekter: play(kind). Musikk: setMusic(true/false) og mood(state) – rolig, gode tider eller krise.
// Innstillingene (lyd, musikk, volum) eies av UISettings, som kaller hit.
var UISound = (function () {
  var ctx = null, master = null, volume = 0.7;
  var music = { on: false, timer: null, next: 0, step: 0, mood: 'calm', bus: null };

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
  // Fire takter per runde; akkordene velges etter stemningen. Hver takt: en myk flate, bass og noen få toner over.
  var PROGRESSIONS = {
    calm: [[220, 262, 330], [175, 220, 262], [196, 247, 294], [165, 208, 247]],      // Am F G E
    good: [[262, 330, 392], [196, 247, 294], [220, 262, 330], [175, 220, 262]],      // C G Am F
    tense: [[220, 262, 330], [233, 294, 349], [220, 262, 330], [208, 247, 311]]      // Am Bb Am G#dim
  };
  var BAR = 2.4;   // sekunder per takt

  function scheduleBar(t) {
    var chord = PROGRESSIONS[music.mood][music.step % 4];
    var bus = music.bus;
    chord.forEach(function (f) {
      tone(f, t, BAR * 1.05, 0.035, 'triangle', bus, 900);
      tone(f * 1.005, t, BAR * 1.05, 0.02, 'sine', bus, 1200);   // litt svevende
    });
    tone(chord[0] / 2, t, BAR * 0.9, 0.06, 'sine', bus, 300);   // bass
    // Noen toner over akkorden – flere i gode tider, færre i kriser.
    var notes = music.mood === 'good' ? [0, 0.6, 1.2, 1.8] : music.mood === 'tense' ? [0.9] : [0.6, 1.8];
    notes.forEach(function (at, i) {
      var f = chord[(music.step + i) % 3] * 2;
      tone(f, t + at, 0.5, 0.025, 'sine', bus, 2400);
    });
    music.step++;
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

  function mood(state) { music.mood = moodFor(state); }

  function musicOn() { return music.on; }

  return { play: play, setVolume: setVolume, setMusic: setMusic, mood: mood, moodFor: moodFor, musicOn: musicOn };
})();
