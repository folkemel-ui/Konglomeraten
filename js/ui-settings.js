// Innstillinger (lagringsplasser, eksport/import, lyd, hastighet, tema, start på nytt),
// pluss lydeffekter og beskjeder til skjermlesere.
// Valgene lagres i nettleseren, uavhengig av hvilket spill som er aktivt.
var UISettings = (function () {
  var KEY = 'konglomerat-settings';
  var settings = { sound: false, music: false, fxVolume: 0.7, musicVolume: 0.7, musicPause: false, musicHidden: true, defaultSpeed: 1, theme: 'system', reportMode: 'dialog', animations: true, dangerPause: 5,
    textSize: 'normal', contrast: false, cvd: false };   // fase 130: tilgjengelighet
  var handlers, H;
  var lastLogTop = null;
  var lastDecisionId = null;
  var lastDay = null, lastSaleSound = 0, musicStarted = false;

  function $(id) { return document.getElementById(id); }

  function load() {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY) || '{}');
      Object.keys(settings).forEach(function (k) { if (saved[k] !== undefined) settings[k] = saved[k]; });
      // Fase 19: «Pause med månedsrapport» av/på ble til tre valg.
      if (saved.reportMode === undefined && saved.monthlyReport === false) settings.reportMode = 'off';
      // Fase 142: ett volum ble til to (effekter og musikk).
      if (saved.fxVolume === undefined && typeof saved.volume === 'number') settings.fxVolume = settings.musicVolume = saved.volume;
    } catch (e) { /* bruk standardvalg */ }
  }

  function store() {
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* ignorer */ }
  }

  function applyTheme() {
    if (settings.theme === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', settings.theme);
    document.querySelectorAll('[data-theme-choice]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.themeChoice === settings.theme ? 'true' : 'false');
    });
    applyAccess();
  }

  // Fase 130: tekststørrelse, høy kontrast og farger for fargeblinde (attributter på <html>, CSS gjør resten).
  var TEXT_SIZES = ['normal', 'large', 'xl'];
  function applyAccess() {
    var root = document.documentElement;
    if (TEXT_SIZES.indexOf(settings.textSize) < 0) settings.textSize = 'normal';
    if (settings.textSize === 'normal') root.removeAttribute('data-text'); else root.setAttribute('data-text', settings.textSize);
    if (settings.contrast) root.setAttribute('data-contrast', 'high'); else root.removeAttribute('data-contrast');
    if (settings.cvd) root.setAttribute('data-cvd', 'on'); else root.removeAttribute('data-cvd');
    document.querySelectorAll('[data-text-choice]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.textChoice === settings.textSize ? 'true' : 'false');
    });
  }
  function redraw() {
    var state = handlers && handlers.currentState();
    if (state) UI.render(state);   // grafene tegnes med nye farger og ny skrift
  }

  function init(hd) {
    handlers = hd;
    H = UI.helpers;
    load();
    applyTheme();
    applyAnimations();
    initInstall();
    $('speed-select').value = String(settings.defaultSpeed);

    $('open-settings').addEventListener('click', open);
    $('systems-list').addEventListener('change', function (e) {
      var id = e.target.dataset && e.target.dataset.system;
      if (!id) return;
      var want = e.target.checked;
      renderSystems();   // bryteren står som før til valget er gjort (spørsmålet kan avbrytes)
      handlers.setSystem(id, want, renderSystems);
    });
    $('close-settings').addEventListener('click', close);
    $('settings').addEventListener('click', function (e) { if (e.target.id === 'settings') close(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('settings').classList.contains('hidden')) close();
    });

    $('slots').addEventListener('click', function (e) {
      var b = e.target.closest('[data-slot-action]');
      if (!b) return;
      var slot = Number(b.dataset.slot);
      if (b.dataset.slotAction === 'switch') { handlers.switchSlot(slot); close(); }
      if (b.dataset.slotAction === 'new') { handlers.startInSlot(slot); close(); }   // fase 54: plassen blir aktiv ved «Start bedriften»
      if (b.dataset.slotAction === 'delete') {
        UIKit.ask('Slette spillet på plass ' + slot + '? Det kan ikke angres.', { title: 'Slette lagringen', ok: 'Slett', danger: true }, function () {
          handlers.deleteSlot(slot);
          if (slot === Save.activeSlot()) close(); else renderSlots();
        });
      }
    });

    $('export-save').addEventListener('click', exportSave);
    $('import-file').addEventListener('change', importSave);
    $('copy-save-link').addEventListener('click', copySaveLink);
    $('load-save-code').addEventListener('click', loadSaveCode);
    initStartLoad();
    $('default-speed').addEventListener('change', function () {
      settings.defaultSpeed = Number($('default-speed').value);
      store();
    });
    $('report-setting').addEventListener('change', function () { setReportMode($('report-setting').value); });
    $('danger-setting').addEventListener('change', function () {   // fase 55
      settings.dangerPause = Number($('danger-setting').value);
      store();
    });
    $('report-toggle').addEventListener('change', function () { setReportMode($('report-toggle').value); });
    $('anim-toggle').addEventListener('change', function () {
      settings.animations = $('anim-toggle').checked;
      store();
      applyAnimations();
    });
    $('sound-toggle').addEventListener('change', function () {
      settings.sound = $('sound-toggle').checked;
      store();
      updateVolume();
      if (settings.sound) beep('good');
    });
    // Fase 24: musikk og volum
    UISound.setVolume(settings.fxVolume, settings.musicVolume);
    $('music-toggle').addEventListener('change', function () {
      settings.music = $('music-toggle').checked;
      store();
      updateVolume();
      var state = handlers.currentState();
      if (state) UISound.mood(state);
      UISound.setMusic(settings.music);
      musicStarted = settings.music;
    });
    // Fase 142: volum for effekter og musikk hver for seg
    $('fx-volume').addEventListener('input', function () {
      settings.fxVolume = Number($('fx-volume').value) / 100;
      UISound.setVolume(settings.fxVolume, settings.musicVolume);
    });
    $('fx-volume').addEventListener('change', function () {
      store();
      if (settings.sound) UISound.play('preview');   // fase 143: en kort akkord, lang nok til å høre volumet
    });
    $('music-volume').addEventListener('input', function () {
      settings.musicVolume = Number($('music-volume').value) / 100;
      UISound.setVolume(settings.fxVolume, settings.musicVolume);
    });
    $('music-volume').addEventListener('change', store);
    // Fase 143: demp musikken på pause og når fanen er skjult
    $('music-pause').addEventListener('change', function () { settings.musicPause = $('music-pause').checked; store(); hush(); });
    $('music-hidden').addEventListener('change', function () { settings.musicHidden = $('music-hidden').checked; store(); hush(); });
    document.addEventListener('visibilitychange', hush);
    // Nettleseren lar ikke musikk starte av seg selv: den starter ved første klikk eller tastetrykk.
    var startMusic = function () {
      if (settings.music && !musicStarted) { UISound.setMusic(true); musicStarted = true; }
    };
    document.addEventListener('pointerdown', startMusic);
    document.addEventListener('keydown', startMusic);
    $('theme-choice').addEventListener('click', function (e) {
      var b = e.target.closest('[data-theme-choice]');
      if (!b) return;
      settings.theme = b.dataset.themeChoice;
      store();
      applyTheme();
      redraw();
    });
    $('text-choice').addEventListener('click', function (e) {   // fase 130
      var b = e.target.closest('[data-text-choice]');
      if (!b) return;
      settings.textSize = b.dataset.textChoice;
      store(); applyAccess(); redraw();
    });
    $('contrast-toggle').addEventListener('change', function () {
      settings.contrast = $('contrast-toggle').checked;
      store(); applyAccess(); redraw();
    });
    $('cvd-toggle').addEventListener('change', function () {
      settings.cvd = $('cvd-toggle').checked;
      store(); applyAccess(); redraw();
    });
    $('open-dev').addEventListener('click', function () {
      close();
      if (window.UIDev) UIDev.toggle(true);   // fase 129: spør først i et spill som ikke er merket
    });
    $('restart-intro').addEventListener('click', function () {   // fase 129
      close();
      UI.restartIntro();
    });
    $('restart-game').addEventListener('click', function () {
      UIKit.ask('Starte på nytt? Spillet på den aktive plassen blir slettet.', { title: 'Nytt spill', ok: 'Start på nytt', danger: true }, function () {
        close();
        handlers.newGame();
      });
    });
  }

  function open() {
    $('default-speed').value = String(settings.defaultSpeed);
    $('sound-toggle').checked = settings.sound;
    $('music-toggle').checked = settings.music;
    $('fx-volume').value = String(Math.round(settings.fxVolume * 100));
    $('music-volume').value = String(Math.round(settings.musicVolume * 100));
    $('music-pause').checked = !!settings.musicPause;
    $('music-hidden').checked = settings.musicHidden !== false;
    updateVolume();
    $('report-setting').value = settings.reportMode;
    $('danger-setting').value = String(dangerPause());
    $('anim-toggle').checked = settings.animations !== false;
    $('contrast-toggle').checked = !!settings.contrast;
    $('cvd-toggle').checked = !!settings.cvd;
    applyAccess();
    var st129 = handlers.currentState();
    $('restart-intro').disabled = !st129 || !!st129.gameOver;
    $('import-status').textContent = '';
    renderSlots();
    renderSystems();
    $('settings').classList.remove('hidden');
    $('close-settings').focus();
  }

  // Fase 90: systemene i spillet som er i gang. Et system i bruk spør før det skrus av (handlers.setSystem).
  function renderSystems() {
    var box = $('systems-list');
    if (!box) return;
    var state = handlers.currentState();
    if (!state) { box.innerHTML = ''; box.appendChild(H.h('p', { class: 'muted small', text: 'Start et spill først.' })); return; }
    UIKit.systemRows(box, function (id) { return Focus.on(state, id); }, function (id) { return Focus.inUse(state, id); }, 'sys');
  }

  function close() {
    $('settings').classList.add('hidden');
    $('open-settings').focus();
  }

  function renderSlots() {
    var h = H.h;
    var box = $('slots');
    box.innerHTML = '';
    var active = Save.activeSlot();
    Save.listSlots().forEach(function (s) {
      var isActive = s.slot === active;
      var info = s.empty
        ? 'Tom'
        : s.company + ' · ' + s.person + ' · år ' + (Math.floor((s.day - 1) / Config.person.daysPerYear) + 1) + ' · ' + H.short(s.money) +
          (s.gameOver ? ' · avsluttet' : '');
      var buttons = [];
      if (!isActive) buttons.push(h('button', { class: 'small', 'data-slot-action': s.empty ? 'new' : 'switch', 'data-slot': s.slot, text: s.empty ? 'Start nytt spill her' : 'Bytt til' }));
      if (!s.empty) buttons.push(h('button', { class: 'small secondary', 'data-slot-action': 'delete', 'data-slot': s.slot, text: 'Slett' }));
      box.appendChild(h('div', { class: 'slot' + (isActive ? ' active' : '') }, [
        h('div', null, [
          h('strong', { text: 'Plass ' + s.slot + (isActive ? ' (aktiv)' : '') }),
          h('div', { class: 'muted small', text: info + (s.savedAt ? ' · lagret ' + new Date(s.savedAt).toLocaleString('nb-NO', { dateStyle: 'short', timeStyle: 'short' }) : '') })
        ]),
        h('div', { class: 'actions' }, buttons)
      ]));
    });
    renderImportSlots();
  }

  // Fase 54: hvilken plass en lagring hentes inn til. Forslaget er første tomme plass, ellers den aktive.
  function renderImportSlots() {
    var sel = $('import-slot');
    if (!sel) return;
    var active = Save.activeSlot(), free = Save.firstFree();
    sel.innerHTML = '';
    Save.listSlots().forEach(function (s) {
      var o = document.createElement('option');
      o.value = String(s.slot);
      o.textContent = 'Plass ' + s.slot + ' – ' + (s.empty ? 'tom' : s.company + (s.slot === active ? ' (aktiv)' : ''));
      sel.appendChild(o);
    });
    sel.value = String(free || active);
  }

  // Henter inn til plassen som er valgt. Spør bare når plassen har et spill fra før.
  function importTo(state, status, done) {
    var slot = Number($('import-slot').value) || Save.activeSlot();
    var info = Save.listSlots().filter(function (s) { return s.slot === slot; })[0];
    var go = function () {
      handlers.importState(state, slot);
      status.textContent = state.business.name + ' er hentet inn på plass ' + slot + '.';
      renderSlots();
      if (done) done();
    };
    if (info && info.empty) { go(); return; }
    UIKit.ask('Erstatte ' + (info ? info.company : 'spillet') + ' på plass ' + slot + ' med ' + state.business.name + '? Det kan ikke angres.',
      { title: 'Hente inn lagringen', ok: 'Erstatt', danger: true }, go);
  }

  // Fase 54/142: hvert volum er grått når lyden det styrer, er av.
  function updateVolume() {
    $('music-hint').hidden = !settings.music;   // fase 129: forklaringen bare når musikken er på
    [['fx-volume', settings.sound, 'Slå på lydeffekter først'], ['music-volume', settings.music, 'Slå på musikk først'],
      ['music-pause', settings.music, 'Slå på musikk først'], ['music-hidden', settings.music, 'Slå på musikk først']].forEach(function (v) {
      var el = $(v[0]), off = !v[1];
      el.disabled = off;
      var row = el.closest('.setting-row');
      if (row) row.classList.toggle('disabled', off);
      el.title = off ? v[2] : '';
    });
  }

  function exportSave() {
    var text = handlers.exportState();
    var state = handlers.currentState();
    if (!text || !state) { $('import-status').textContent = 'Det er ikke noe spill å laste ned.'; return; }
    var blob = new Blob([text], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var safe = state.business.name.toLowerCase().replace(/[^a-z0-9æøå]+/g, '-');
    a.href = url;
    a.download = 'konglomerat-' + safe + '-dag' + state.day + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    $('import-status').textContent = 'Lagringen er lastet ned.';
  }

  // Lagringslenke: hele spillet i adressen, så det kan åpnes på en annen enhet.
  function saveLink(code) {
    return location.href.split('#')[0] + '#spill=' + code;
  }

  // Fase 54: lenken står i et eget felt (bare når den ikke kunne kopieres), ikke i feltet du limer inn i.
  function copySaveLink() {
    var state = handlers.currentState();
    var status = $('link-status'), out = $('save-link-out');
    out.hidden = true;
    if (!state) { status.textContent = 'Det er ikke noe spill å flytte.'; return; }
    status.textContent = 'Lager lenken …';
    Save.toCode(state).then(function (code) {
      var link = saveLink(code);
      var done = function () { status.textContent = '✓ Kopiert (' + Math.round(link.length / 1000) + ' 000 tegn). Åpne lenken på den andre enheten.'; };
      var manual = function (text) {
        out.value = link;
        out.hidden = false;
        out.focus();
        out.select();
        status.textContent = text;
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(done, function () { manual('Kunne ikke kopiere automatisk. Lenken er markert i feltet over, så kopier den selv.'); });
      } else {
        manual('Lenken står i feltet over. Kopier den selv.');
      }
    });
  }

  var EMPTY_CODE = 'Lim inn en lagringslenke først.';
  function loadSaveCode() {
    var status = $('code-status');
    var code = $('save-code').value.trim();
    if (!code) { status.textContent = EMPTY_CODE; $('save-code').focus(); return; }   // fase 54
    Save.fromCode(code).then(function (state) {
      if (!state) { status.textContent = 'Fant ingen gyldig lagring i koden.'; return; }
      importTo(state, status, function () { $('save-code').value = ''; });
    });
  }

  // Fase 51: hent inn fra startskjermen. Det finnes ikke noe spill å erstatte, så det spørres ikke.
  function initStartLoad() {
    var status = $('start-load-status');
    if (!status) return;
    var take = function (state, bad) {
      if (!state) { status.textContent = bad; return; }
      status.textContent = '';
      handlers.importState(state);
    };
    $('start-load-file').addEventListener('change', function () {
      var input = this, file = input.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () { input.value = ''; take(Save.importText(String(reader.result)), 'Filen er ikke en gyldig lagring fra Konglomerat.'); };
      reader.readAsText(file);
    });
    $('start-load-go').addEventListener('click', function () {
      var code = $('start-load-code').value.trim();
      if (!code) { status.textContent = EMPTY_CODE; $('start-load-code').focus(); return; }
      Save.fromCode(code).then(function (state) { take(state, 'Fant ingen gyldig lagring i koden.'); });
    });
  }

  function importSave() {
    var file = $('import-file').files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var state = Save.importText(String(reader.result));
      $('import-file').value = '';
      if (!state) {
        $('import-status').textContent = 'Filen er ikke en gyldig lagring fra Konglomerat.';
        return;
      }
      importTo(state, $('import-status'));
    };
    reader.readAsText(file);
  }

  // ---------- Lyd ----------

  // Fase 143: lyd og musikk av eller på samlet (valget på startskjermen). Kalles fra et klikk, så musikken kan starte.
  function soundOn() { return !!(settings.sound || settings.music); }
  function setSoundAll(on) {
    on = !!on;
    if (settings.sound === on && settings.music === on) return;
    settings.sound = settings.music = on;
    store();
    UISound.setMusic(on);
    musicStarted = on;
  }
  // Fase 143: hvor høyt musikken spilles nå: stille når fanen er skjult, svakere på pause (begge kan slås av).
  var pausedNow = false;
  function hushLevel(paused, hidden) {
    if (hidden && settings.musicHidden !== false) return 0;
    if (paused && settings.musicPause) return 0.3;
    return 1;
  }
  function hush() { UISound.setHush(hushLevel(pausedNow, document.hidden)); }

  // Fase 142: alle lydeffekter går gjennom grensen: høyst én per sekund, og den viktigste vinner.
  var gate = UISound.limiter(1000), gateTimer = null;
  function beep(kind) {
    if (!settings.sound) return;
    gate.offer(kind);
    if (gateTimer) return;
    gateTimer = setTimeout(function flush() {
      gateTimer = null;
      var k = gate.flush(performance.now());
      if (k) UISound.play(k);
      var wait = gate.wait(performance.now());
      if (wait !== null) gateTimer = setTimeout(flush, wait);
    }, Math.max(0, gate.wait(performance.now()) || 0));
  }

  // Fase 140: lyden står på logglinja (Engine.log(…, lyd)): achievement, crisis, record … Ellers good/bad etter typen.
  // Teksten (ikoner, kriseord) betyr ingenting for lyden.
  function soundFor(entry, monthEnd) {
    if (!entry) return null;
    if (entry.sound) return entry.sound;
    if ((entry.type === 'good' || entry.type === 'bad') && !monthEnd) return entry.type;
    return null;
  }

  // Kalles etter hver tegning: spiller lyd og gir skjermlesere beskjed om viktige nye hendelser.
  function onRender(state, speed) {
    UISound.mood(state);
    if (speed !== undefined && (speed === 0) !== pausedNow) { pausedNow = speed === 0; hush(); }
    // Fase 24: lyd for månedsslutt (eller rekord) og et lite «kling» for salg, høyst hvert 6. sekund.
    var newDay = lastDay !== null && state.day !== lastDay;
    var monthEnd = newDay && Math.floor((state.day - 1) / Config.monthLength) !== Math.floor((lastDay - 1) / Config.monthLength);
    lastDay = state.day;
    if (monthEnd) {
      var last = state.monthHistory[state.monthHistory.length - 1];
      if (last && last.records && last.records.length) beep('record');
      else if (!(speed >= 10)) beep('month');   // fase 142: stille fra 10x, da kommer månedene for tett
    } else if (newDay && state.today && state.today.revenue > 0 && Date.now() - lastSaleSound > 6000) {
      lastSaleSound = Date.now();
      beep('sale');
    }
    if (lastLogTop === null) { lastLogTop = state.log[0]; return; }
    var fresh = [];
    for (var i = 0; i < state.log.length && state.log[i] !== lastLogTop; i++) fresh.push(state.log[i]);
    if (fresh.length === state.log.length) fresh = []; // nytt eller byttet spill
    lastLogTop = state.log[0];
    var important = fresh.filter(function (l) { return l.sound || l.type === 'good' || l.type === 'bad'; });
    if (important.length) {
      var top = important.find(function (l) { return l.sound; }) || important[0];   // en linje med egen lyd går foran
      $('sr-live').textContent = top.text;
      var kind = soundFor(top, monthEnd);
      if (kind) beep(kind);
    }
    var d = state.decisions[0];
    if (d && d.id !== lastDecisionId) beep('ping');
    lastDecisionId = d ? d.id : null;
  }

  function defaultSpeed() { return settings.defaultSpeed; }
  // Fase 55: stopp spillet når en forfalt regning har så mange dager igjen før konkurs (0 = av).
  function dangerPause() { return settings.dangerPause === undefined ? 5 : settings.dangerPause; }

  function applyAnimations() { document.body.classList.toggle('no-anim', settings.animations === false); }

  // Animasjoner er på hvis innstillingen tillater det og systemet ikke ber om redusert bevegelse.
  function animations() {
    if (settings.animations === false) return false;
    try { return !window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return true; }
  }

  // Månedsrapporten: 'dialog' (pause), 'toast' (lite varsel med «Åpne») eller 'off'. Årsrapporten vises alltid.
  function reportMode() { return settings.reportMode; }
  function monthlyReport() { return settings.reportMode === 'dialog'; }
  function setReportMode(mode) {
    settings.reportMode = ['dialog', 'toast', 'off'].indexOf(mode) >= 0 ? mode : 'dialog';
    store();
    $('report-setting').value = settings.reportMode;
    $('report-toggle').value = settings.reportMode;
  }

  // ---------- Installer som app (PWA) ----------
  var installPrompt = null;
  function standalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  function updateInstall() {
    var btn = $('install-app'), status = $('install-status');
    if (!btn || !status) return;
    btn.hidden = !installPrompt;
    // Fase 54: åpen bare når nettleseren tilbyr installering; i app-versjonen trengs den ikke.
    var box = $('install-box');
    if (box) { box.open = !!installPrompt; box.hidden = standalone(); }
    if (standalone()) status.textContent = 'Du spiller i app-versjonen. Spillet virker også uten nett.';
    else if (installPrompt) status.textContent = '';
    else if (location.protocol === 'file:') status.textContent = 'Installering virker når spillet åpnes fra nettsiden (https://folkemel-ui.github.io/Konglomeraten/), ikke fra en fil.';
    else if (/iPhone|iPad|iPod/.test(navigator.userAgent)) status.textContent = 'På iPhone og iPad: trykk på Del-knappen i Safari og velg «Legg til på Hjem-skjerm».';
    // Firefox har ikke installeringsknappen (beforeinstallprompt), men Firefox for Windows (fra versjon 143) har egne nettapper.
    else if (/Firefox\//.test(navigator.userAgent) && /Windows/.test(navigator.userAgent)) status.textContent = 'I Firefox for Windows (versjon 143 eller nyere): trykk på app-ikonet til høyre i adressefeltet, så får spillet eget vindu og en plass på oppgavelinjen. Ser du ikke ikonet, kan du installere med Edge eller Chrome.';
    else if (/Firefox\//.test(navigator.userAgent)) status.textContent = 'Firefox kan bare installere nettsider som app på Windows. Bruk Chrome eller Edge for å installere spillet, eller lagre siden som bokmerke.';
    else status.textContent = 'Nettleseren tilbyr ikke installering akkurat nå. I Chrome og Edge finner du «Installer Konglomerat» i menyen (⋮) eller i adressefeltet.';
  }
  function initInstall() {
    // Service worker gjør spillet installerbart og lar det virke uten nett (ikke fra file://).
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* installering er bare et tillegg */ });
    }
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      installPrompt = e;
      updateInstall();
    });
    window.addEventListener('appinstalled', function () {
      installPrompt = null;
      updateInstall();
      UI.toast('Konglomerat er installert som app', 'good');
    });
    $('install-app').addEventListener('click', function () {
      if (!installPrompt) return;
      var p = installPrompt;
      installPrompt = null;
      p.prompt();
      if (p.userChoice) p.userChoice.then(updateInstall, updateInstall);
      updateInstall();
    });
    updateInstall();
  }

  return { init: init, exportSave: exportSave, onRender: onRender, beep: beep, soundFor: soundFor, soundOn: soundOn, setSoundAll: setSoundAll, hushLevel: hushLevel, defaultSpeed: defaultSpeed, dangerPause: dangerPause, monthlyReport: monthlyReport, reportMode: reportMode, setReportMode: setReportMode, animations: animations, applyAnimations: applyAnimations };
})();
