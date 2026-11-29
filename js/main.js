// Spill-løkken: holder styr på tid, hastighet og autolagring.
(function () {
  var state = Save.load() || Engine.newGame();
  var speed = 0;          // 0 = pause
  var lastSpeed = 1;      // brukes når man trykker mellomrom
  var accumulator = 0;
  var lastTime = performance.now();
  var AUTOSAVE_EVERY = 5; // dager

  function render() { UI.render(state, speed); }

  function persist() {
    if (Save.save(state)) {
      UI.setSaveStatus('Lagret dag ' + state.day);
    } else {
      UI.setSaveStatus('Kunne ikke lagre i denne nettleseren');
    }
  }

  function setSpeed(s) {
    if (state.gameOver) s = 0;
    if (s > 0) lastSpeed = s;
    if (speed > 0 && s === 0) persist();
    speed = s;
    accumulator = 0;
    render();
  }

  UI.init({
    setSpeed: setSpeed,
    togglePause: function () { setSpeed(speed === 0 ? lastSpeed : 0); },
    setPrice: function (p) { Engine.setPrice(state, p); render(); },
    setProduction: function (n) { Engine.setProduction(state, n); render(); },
    step: function (field, delta) {
      if (field === 'price') Engine.setPrice(state, state.business.price + delta);
      if (field === 'production') Engine.setProduction(state, state.business.production + delta);
      render();
    },
    newGame: function () {
      Save.clear();
      state = Engine.newGame();
      setSpeed(0);
      persist();
    }
  });

  function loop(now) {
    var dt = now - lastTime;
    lastTime = now;
    if (speed > 0 && !state.gameOver) {
      accumulator += dt;
      var msPerDay = Config.speeds[speed];
      var ticked = false;
      // Maks 5 dager per bilde, så fanen ikke henger etter å ha vært i bakgrunnen.
      var n = 0;
      while (accumulator >= msPerDay && n < 5) {
        accumulator -= msPerDay;
        Engine.tick(state);
        ticked = true;
        n++;
        if (state.day % AUTOSAVE_EVERY === 0 || state.gameOver) persist();
        if (state.gameOver) { speed = 0; break; }
      }
      if (n >= 5) accumulator = 0;
      if (ticked) render();
    }
    requestAnimationFrame(loop);
  }

  render();
  UI.setSaveStatus(state.day > 1 ? 'Fortsetter lagret spill' : '');
  requestAnimationFrame(loop);
})();
