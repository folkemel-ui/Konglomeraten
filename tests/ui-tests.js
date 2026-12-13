// Tester for visningen. Laster spillet i en ramme, bygger et rikt testspill og går gjennom
// alle faner og dialoger. Feiler hvis noe kaster en feil, eller hvis et panel står tomt.
// Resultatet vises på siden og ligger i window.uiTestResults (til automatisk avlesing).
(function () {
  var results = [];
  window.uiTestResults = { done: false, passed: 0, failed: 0, results: results };

  var KEY_PREFIX = 'konglomerat';
  // Kopien av lagringene ligger også i localStorage (under et navn testene ikke sletter), så de ikke går tapt
  // hvis siden lastes på nytt midt i en kjøring. Finnes en kopi fra før, ble forrige kjøring avbrutt: bruk den.
  var SAFE_KEY = 'ui-test-backup';
  var backup = {};
  var left = localStorage.getItem(SAFE_KEY);
  if (left) { try { backup = JSON.parse(left) || {}; } catch (e) { backup = {}; } }
  else {
    Object.keys(localStorage).forEach(function (k) { if (k.indexOf(KEY_PREFIX) === 0) backup[k] = localStorage.getItem(k); });
    localStorage.setItem(SAFE_KEY, JSON.stringify(backup));
  }

  function restore() {
    Object.keys(localStorage).forEach(function (k) { if (k.indexOf(KEY_PREFIX) === 0) localStorage.removeItem(k); });
    Object.keys(backup).forEach(function (k) { localStorage.setItem(k, backup[k]); });
    localStorage.removeItem(SAFE_KEY);
  }

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function report(name, ok, detail) {
    results.push({ name: name, ok: ok, detail: detail || '' });
    var li = document.createElement('li');
    li.className = ok ? 'ok' : 'fail';
    li.textContent = name + (ok || !detail ? '' : ' – ' + detail);
    document.getElementById('results').appendChild(li);
  }

  // Et nytt, rent spill i rammen. Returnerer vinduet i rammen.
  function loadGame(storage, hash) {
    return new Promise(function (resolve) {
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf(KEY_PREFIX) === 0) localStorage.removeItem(k); });
      Object.keys(storage || {}).forEach(function (k) { localStorage.setItem(k, storage[k]); });
      var frame = document.getElementById('game');
      frame.onload = function () {
        var w = frame.contentWindow;
        w.__errors = [];
        w.addEventListener('error', function (e) { w.__errors.push(e.message); });
        setTimeout(function () { resolve(w); }, 300);
      };
      frame.src = '../index.html?test=' + Date.now() + (hash || '');
    });
  }

  function text(w, id) { var n = w.document.getElementById(id); return n ? n.textContent.trim() : ''; }
  function visible(w, id) { var n = w.document.getElementById(id); return !!n && !n.closest('[hidden]') && !n.classList.contains('hidden'); }

  // Et spill med mye innhold: ansatte, konkurrenter, datterselskaper, børs, familie.
  function richSave(w) {
    var s = w.Engine.newGame('kaffebar', 'Testkaffe', 'Test Testesen');
    s.ui.hintStep = -1;
    var rand = function () { return 0.5; };
    w.DevTools.apply(s, 'unlock');
    for (var i = 0; i < 40; i++) {
      w.Engine.tick(s, rand);
      while (s.decisions.length) { var d = s.decisions[0]; w.Engine.resolveDecision(s, d.id, d.choices[d.choices.length - 1].id); }
    }
    s.money = 5000000;
    w.Staff.hire(s, s.candidates[0].id);
    w.Marketing.start(s, 'plakater');
    w.DevTools.apply(s, 'ipoReady', null, rand);
    w.Group.establish(s, 'app', 'usa');
    w.Group.establish(s, 'kaffebar', 'sverige');
    s.subsidiaries[s.subsidiaries.length - 1].management = 'none';   // gir et tall i Konsern-merket
    w.Stock.ipo(s, 0.3);
    w.DevTools.apply(s, 'child');
    s.personalWealth = 20000000;
    w.Personal.buy(s, 'hytte');
    // Fase 17: nok boliger til at de grupperes etter land, historikk til grafene og et ferdig oppstartsselskap
    s.personalWealth = 60000000;
    for (var b = 0; b < 7; b++) w.Investments.buyProperty(s, 'leilighet', b < 4 ? 'norge' : 'sverige');
    w.Investments.deposit(s, 1000000, 'indeks');
    w.Investments.invest(s, rand);
    s.investments.startups[0].resolveDay = s.day;
    for (var mth = 0; mth < 3; mth++) w.Investments.monthly(s, rand);
    s.personalWealth = 20000000;
    return JSON.stringify({ version: w.Save.VERSION, savedAt: Date.now(), state: s });
  }

  var TABS = {
    oversikt: ['ov-kpis', 'ov-todo', 'ov-tabs'],
    drift: ['status-strip', 'balance', 'today-cards', 'hours', 'cashflow', 'chart-summary', 'growth'],
    marked: ['supply-facts', 'suppliers', 'contract', 'products', 'competitors', 'channels'],
    ansatte: ['employees', 'candidates'],
    konsern: ['market-detail', 'subsidiaries', 'for-sale', 'stock-panel', 'megaprojects', 'space', 'ranking'],
    finans: ['loan-types', 'loan-buttons', 'investor'],
    privat: ['person', 'family', 'possessions', 'investments'],
    logg: ['log', 'log-stats', 'achievements', 'stats-table', 'dynasty-list', 'live-score']
  };

  async function run() {
    try {
      // 1. Nytt spill fra startskjermen
      var w = await loadGame();
      report('Startskjermen vises uten lagring', visible(w, 'start'));
      w.document.getElementById('start-game').click();
      await wait(100);
      report('Nytt spill starter', !visible(w, 'start') && /januar/.test(text(w, 'day')), text(w, 'day'));
      report('Nytt spill har bare tre faner', w.document.querySelectorAll('[data-tab-button]:not([hidden])').length === 3);
      report('Innføringen vises', visible(w, 'coach'));
      report('Ingen feil ved oppstart', w.__errors.length === 0, w.__errors.join(' | '));

      // 2. Et rikt spill: alle faner skal tegnes med innhold
      var save = richSave(w);
      w = await loadGame({ 'konglomerat-active-slot': '1', 'konglomerat-save-1': save });
      report('Lagret spill lastes', !visible(w, 'start') && text(w, 'money').length > 0);
      Object.keys(TABS).forEach(function (tab) {
        var btn = w.document.querySelector('[data-tab-button="' + tab + '"]');
        if (!btn || btn.hidden) { report('Fanen ' + tab + ' er synlig', false, 'mangler'); return; }
        btn.click();
        var empty = TABS[tab].filter(function (id) {
          var n = w.document.getElementById(id);
          return !n || (n.children.length === 0 && !n.textContent.trim());
        });
        report('Fanen ' + tab + ' tegnes med innhold', empty.length === 0, empty.length ? 'tomt: ' + empty.join(', ') : '');
        var shown = Array.prototype.filter.call(w.document.querySelectorAll('#layout > [data-tab]'), function (s) { return !s.hidden; });
        report('Fanen ' + tab + ' viser bare sine egne paneler', shown.every(function (s) { return s.dataset.tab === tab; }));
      });
      report('Ingen feil i fanene', w.__errors.length === 0, w.__errors.join(' | '));

      // Oversikt: «Fanene» tar deg til fanen
      w.document.querySelector('[data-tab-button="oversikt"]').click();
      var ovBtn = w.document.querySelector('#ov-tabs [data-ov-goto="konsern"]');
      if (ovBtn) ovBtn.click();
      report('Oversikten tar deg til fanen', !!ovBtn && w.document.querySelector('[data-tab-button="konsern"]').getAttribute('aria-selected') === 'true');
      report('Oversikten har ikoner for fanene', w.document.querySelectorAll('#ov-tabs svg use').length >= 7);
      // Fase 34: kartet og avisen side om side, og avisen viser tre saker før «Hele avisen»
      w.document.querySelector('[data-tab-button="oversikt"]').click();
      // Fase 49: kartet står under «Gjør nå» (fanelisten går over to rader), avisen får hele bredden
      var mapCard49 = w.document.getElementById('ov-map-card'), todoCard49 = w.document.getElementById('ov-todo').closest('.card');
      report('Fase 49: kartet står under «Gjør nå»', !mapCard49.hidden && w.document.getElementById('ov-tabs-card').classList.contains('tall') &&
        (w.innerWidth <= 720 || (Math.abs(mapCard49.getBoundingClientRect().left - todoCard49.getBoundingClientRect().left) < 2 &&
          mapCard49.getBoundingClientRect().top > todoCard49.getBoundingClientRect().top)),
        Math.round(mapCard49.getBoundingClientRect().left) + ' / ' + Math.round(todoCard49.getBoundingClientRect().left));
      report('Fase 49: avisen får hele bredden når romselskapet ikke vises', !w.document.getElementById('ov-space-card').hidden ||
        w.document.getElementById('ov-news-card').classList.contains('wide'));
      report('Avisen viser høyst tre saker under hovedsaken', w.document.querySelectorAll('#ov-news > .paper-list li').length <= 3);
      // Fase 86: avisen ser ut som en avis – avishode med navn og dato, serif i overskriftene, spalter med strek
      var mast86 = w.document.querySelector('#ov-news .paper-mast');
      var lead86 = w.document.querySelector('#ov-news .paper-lead h3');
      report('Fase 86: avisen har avishode med navn, dato og nummer', !!mast86 && mast86.querySelector('.paper-name').textContent === w.Config.news.name &&
        /år \d+/.test(mast86.querySelector('.paper-dateline').textContent) && /Nr\. /.test(mast86.textContent), mast86 ? mast86.textContent : 'mangler');
      report('Fase 86: avisnavn og overskrifter har serif', !!lead86 && /Georgia|serif/i.test(w.getComputedStyle(lead86).fontFamily) &&
        /Georgia|serif/i.test(w.getComputedStyle(mast86.querySelector('.paper-name')).fontFamily), lead86 ? w.getComputedStyle(lead86).fontFamily : '');
      var cols86 = w.document.querySelector('#ov-news > .paper-list');
      report('Fase 86: sakene står i spalter med strek mellom', !cols86 || (w.getComputedStyle(cols86).columnRuleStyle === 'solid'), cols86 ? w.getComputedStyle(cols86).columnRuleStyle : '');
      report('Fase 86: kortets egen tittel er skjult (avishodet er tittelen)', w.document.querySelector('#ov-news-card > h2').getBoundingClientRect().height <= 1);
      // Fase 34: Din tid og Vekst er faner i samme kort
      w.document.querySelector('[data-tab-button="drift"]').click();
      var growthBtn = w.document.querySelector('[data-pane-btn="growth-pane"]');
      growthBtn.click();
      report('Vekst-fanen i kortet viser vekst og skjuler timene', !w.document.getElementById('growth-pane').hidden && w.document.getElementById('hours-pane').hidden);
      w.document.querySelector('[data-pane-btn="hours-pane"]').click();
      report('Din tid-fanen i kortet viser timene', !w.document.getElementById('hours-pane').hidden);
      // Fase 34: megaprosjektene som ruter, detaljene for den valgte under
      w.document.querySelector('[data-tab-button="konsern"]').click();
      var tiles = w.document.querySelectorAll('#megaprojects .mega-tile');
      report('Megaprosjektene vises som ruter', tiles.length >= 5 && w.document.querySelectorAll('#megaprojects .mega-detail').length === 1);
      if (tiles.length > 2) {
        tiles[2].click();
        var picked = w.document.querySelector('#megaprojects .mega-tile.selected');
        report('Ruten du velger, vises under', !!picked && picked.dataset.arg === tiles[2].dataset.arg &&
          !!w.document.querySelector('#megaprojects .mega-detail [data-action="build-project"][data-arg="' + tiles[2].dataset.arg + '"]'));
      }
      // Fase 34: Logg – kortene i samme rekkefølge som undermenyen, prestasjonene som rutenett, filtrene i én rad
      w.document.querySelector('[data-tab-button="logg"]').click();
      var lchips = Array.prototype.filter.call(w.document.querySelectorAll('.subnav[data-tab="logg"] [data-subnav]'), function (c) {   // fase 48: bare underfanen som vises
        return !c.hidden && w.getComputedStyle(c).display !== 'none'; }).map(function (c) { return c.dataset.subnav; });
      var lcards = Array.prototype.filter.call(w.document.querySelectorAll('#layout > .card[data-tab="logg"]'), function (c) { return c.offsetParent; })
        .sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top; }).map(function (c) { return c.id; });
      report('Logg: undermenyen har samme rekkefølge som kortene', lchips.join() === lcards.join(), lchips.join() + ' / ' + lcards.join());
      var ach = w.document.querySelector('#achievements [data-ach]');
      if (ach) ach.click();
      report('Prestasjonene er ruter, og forklaringen vises ved trykk', !!ach && !w.document.getElementById('achievement-detail').hidden);
      var lt = w.document.querySelector('.log-tools');
      report('Loggfiltrene står i én rad', !!lt && lt.offsetHeight < 60, lt ? lt.offsetHeight + ' px' : '');
      // Fase 34: gjeld og kassa står i Finansiering-kortet
      w.document.querySelector('[data-tab-button="finans"]').click();
      report('Grafen for gjeld og kassa er i Finansiering-kortet', w.document.getElementById('debt-chart').closest('.card') === w.document.getElementById('loans').closest('.card'));

      // Fanemerket: en fane med merke (rødt tall eller prikk, fase 25) åpnes der det første som venter ligger
      w.document.querySelector('[data-tab-button="oversikt"]').click();   // Konsern var åpen fra testen over
      var withBadge = Array.prototype.find.call(w.document.querySelectorAll('[data-tab-button]:not([hidden])'), function (b) {
        var bd = b.querySelector('.badge');
        return (/^\d/.test(bd.textContent) || bd.classList.contains('dot')) && b.title && b.getAttribute('aria-selected') !== 'true';
      });
      var badgeKinds = Array.prototype.map.call(w.document.querySelectorAll('[data-tab-button] .badge'), function (bd) { return bd.className + ':' + bd.textContent; });
      report('Bare røde merker har tall', badgeKinds.every(function (k) { return !/\d/.test(k.split(':')[1]) || /\bbad\b/.test(k); }), badgeKinds.join(' '));
      if (withBadge) {
        withBadge.click();
        report('Fanemerket tar deg til det første som venter', withBadge.getAttribute('aria-selected') === 'true' &&
          !!w.document.querySelector('.flash-target'), withBadge.dataset.tabButton);
      } else report('Fanemerket tar deg til det første som venter', false, 'ingen fane med tall i testspillet');

      // 3. Tastatur: 1 = Oversikt, 2 = Drift
      w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: '1', bubbles: true }));
      report('Tast 1 viser Oversikt', w.document.querySelector('[data-tab-button="oversikt"]').getAttribute('aria-selected') === 'true');
      w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: '2', bubbles: true }));
      report('Tast 2 viser Drift', w.document.querySelector('[data-tab-button="drift"]').getAttribute('aria-selected') === 'true');
      w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: '?', bubbles: true }));
      report('Tast ? viser hurtigtastene', !!w.document.getElementById('shortcuts') && w.document.querySelectorAll('#shortcuts kbd').length >= 6);
      w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      report('Hurtigtastene lukkes med Esc', !w.document.getElementById('shortcuts'));
      // Statistikkgrafen: verdier ved peker, og to linjer for omsetning
      w.document.querySelector('[data-tab-button="logg"]').click();
      w.UILog.showSub('historie');   // fase 48: statistikken ligger under Historie
      w.document.querySelector('[data-stats="revenue"]').click();
      var sc = w.document.getElementById('stats-chart'), scr = sc.getBoundingClientRect();
      sc.dispatchEvent(new w.MouseEvent('mousemove', { clientX: scr.left + scr.width - 20, clientY: scr.top + 50, bubbles: true }));
      report('Statistikkgrafen viser verdier ved peker', visible(w, 'stats-tip') && /år \d/i.test(text(w, 'stats-tip')), text(w, 'stats-tip').slice(0, 40));
      w.UILog.showSub('hendelser');
      w.document.querySelector('[data-stats="valuation"]').click();
      w.document.querySelector('[data-tab-button="drift"]').click();

      // 4. Grafvisningene
      ['months', 'share', 'cash'].forEach(function (mode) {
        w.document.querySelector('[data-chart="' + mode + '"]').click();
        report('Grafen «' + mode + '» tegnes', text(w, 'chart-title').length > 0 && w.__errors.length === 0);
      });

      // 5. Handlinger i Drift
      var price = Number(w.document.getElementById('price').value);
      w.document.querySelector('[data-step="price"][data-delta="1"]').click();
      report('Prisknappen virker', Number(w.document.getElementById('price').value) === price + 1);
      var auto = w.document.getElementById('auto-production');
      auto.checked = true; auto.dispatchEvent(new w.Event('change', { bubbles: true }));
      report('«Lag det kundene trenger» sperrer produksjonen', w.document.getElementById('production').disabled);
      var outlets = parseInt(text(w, 'growth-intro'), 10);
      w.document.querySelector('[data-growth="outlet"]').click();
      report('Nytt utsalgssted kan åpnes', parseInt(text(w, 'growth-intro'), 10) === outlets + 1, text(w, 'growth-intro'));

      // 5b. Låntyper i Finans
      w.document.querySelector('[data-tab-button="finans"]').click();
      w.document.querySelector('[data-loan-type="invest"]').click();
      report('Låntype kan velges', /Investering|store investeringer/.test(text(w, 'loan-info')), text(w, 'loan-info'));

      // 5c. Ansatte gruppert etter rolle, med kurs og lønnsøkning til alle
      w.document.querySelector('[data-tab-button="ansatte"]').click();
      report('Ansatte vises gruppert etter rolle', w.document.querySelectorAll('#employees .role-group').length > 0);
      report('Kurs og lønnsøkning til alle finnes',
        !!w.document.querySelector('[data-raise-all]') && !!w.document.querySelector('[data-train]'));
      var trainBtn = w.document.querySelector('[data-train]:not([disabled])');
      if (trainBtn) { trainBtn.click(); }
      report('Kurs kan startes', !trainBtn || /på kurs/i.test(text(w, 'employees')), text(w, 'employees').slice(0, 80));

      // 5d. Fast avtale i Marked
      w.document.querySelector('[data-tab-button="marked"]').click();
      var sign = w.document.querySelector('#contract [data-contract]:not([disabled])');
      if (sign) sign.click();
      report('Fast avtale kan inngås', !!w.document.querySelector('#contract [data-contract="cancel"]'), text(w, 'contract').slice(0, 80));

      // 5d2. Produktutvikling (Marked er fortsatt åpen)
      var rb = w.document.querySelector('#products [data-research]:not([disabled])');
      if (rb) rb.click();
      report('Produktutvikling kan startes', !rb || /utvikler/.test(text(w, 'research-status')), text(w, 'research-status'));

      // 5d3. Investeringer i Privatliv (fase 16–17)
      w.document.querySelector('[data-tab-button="privat"]').click();
      var inv = w.document.getElementById('investments');
      var dep = inv.querySelector('[data-act="personal:deposit"]:not([disabled])');
      if (dep) dep.click();
      // Fase 58: innskudd i fond gir et varsel med «Angre»
      var undo58 = Array.prototype.filter.call(w.document.querySelectorAll('#toasts .undo-toast'), function (t) { return /Satt inn .+ i /.test(t.textContent); });
      report('Fase 58: innskudd i fond kan angres', !dep || undo58.length === 1, undo58.map(function (t) { return t.textContent; }).join(' | '));
      // Fase 147: kortet er også et Privat-kort, men klikket skal bare kjøres én gang
      report('Fase 147: ett klikk gir ett innskudd', !dep || (undo58.length === 1 && !/\d×/.test(undo58[0].textContent)), undo58.map(function (t) { return t.textContent; }).join(' | '));
      report('Investeringer vises og kan brukes', inv.querySelectorAll('.vcard').length === w.Config.investments.funds.length && w.__errors.length === 0,
        text(w, 'investments-summary'));
      report('Hvert fond har en minigraf', inv.querySelectorAll('.vcard svg.sparkline').length === w.Config.investments.funds.length);
      inv.querySelector('[data-iaction="amount-open"]:not([disabled])').click();
      var amt = inv.querySelector('.amount-input');
      var fundId = amt && amt.dataset.fund;
      var before = w.document.querySelectorAll('#investments .vcard.owned').length;
      if (amt) { amt.value = '50000'; amt.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }
      report('Eget beløp kan settes inn', !!amt && !inv.querySelector('.amount-input') &&
        w.document.querySelectorAll('#investments .vcard.owned').length >= before, fundId);
      inv.querySelector('[data-inv-tab="boliger"]').click();
      report('Boligene grupperes etter land', inv.querySelectorAll('.group-head').length === 2, inv.querySelectorAll('.group-head').length + ' grupper');
      inv.querySelector('[data-iaction="pick-type"][data-arg="feriebolig"]').click();
      inv.querySelector('[data-iaction="pick-market"][data-arg="japan"]').click();
      report('Valgt boligtype og land huskes', /feriebolig i Japan/.test(inv.querySelector('[data-act="personal:buyProperty"]').textContent));
      // Fase 58: tallene står synlig på boligkortet, lån og salg er egne knapper, og landene viser prisnivå og valuta
      var tag58 = inv.querySelector('[data-iaction="pick-market"][data-arg="japan"] .pick-chip-sub');
      report('Fase 58: landene viser prisnivå og valuta', !!tag58 && /^[+−±]\d+ % · [A-Z]{3}$/.test(tag58.textContent), tag58 ? tag58.textContent : 'mangler');
      var home58 = inv.querySelector('.vcard.property');
      report('Fase 58: boligen viser gevinst med salgskostnad og netto per måned', !!home58 &&
        /i verdi · −.+ ved salg nå/.test(home58.querySelector('.vc-gain').textContent) &&
        /^Netto ca\. .+\/mnd etter tomgang og vedlikehold.* \(.+ % i året\)$/.test(home58.querySelector('.vc-net').textContent),
        home58 ? home58.querySelector('.vc-extra').textContent : 'mangler');
      report('Fase 58: lån og salg står som egne knapper', !!home58 && !home58.querySelector('details.more-menu') &&
        !!home58.querySelector('.vc-actions > [data-act="personal:sellProperty"]') && !!home58.querySelector('.vc-actions > [data-act="personal:borrow"], .vc-actions > [data-act="personal:repay"]'));
      report('Fase 58: oppussingen sier hva den gir (eller hvorfor ikke)', !!home58 && /Pusse opp for .+: \+.+ i verdi|Oppussing: /.test(home58.querySelector('.vc-note').textContent),
        home58 ? home58.querySelector('.vc-note').textContent : '');
      // Fase 18: utbygging, samling, markedet og utbytte
      var plots = inv.querySelectorAll('[data-act="personal:buyPlot"]');
      report('Bygg selv viser prosjekttypene', plots.length === w.Config.investments.projects.length, plots.length + ' typer');
      if (plots[0]) plots[0].click();
      report('Kjøpt tomt vises med «Start bygging»', !!inv.querySelector('.vcard.project [data-act="personal:startBuild"]') && w.__errors.length === 0);
      inv.querySelector('[data-act="personal:startBuild"]').click();
      if (visible(w, 'confirm')) w.document.getElementById('confirm-ok').click();   // fase 47: store kjøp spør først
      report('Byggingen starter og viser framdrift', !!inv.querySelector('.vcard.stage-bygger .vc-extra'));
      inv.querySelector('[data-inv-tab="samling"]').click();
      var lots = inv.querySelectorAll('[data-act="personal:buyLot"]');
      report('Samling viser månedens auksjon', lots.length === w.Config.investments.lotsPerMonth, lots.length + ' objekter');
      report('Fase 58: auksjonen sier at verdien kommer etter kjøpet', Array.prototype.some.call(inv.querySelectorAll('.vc-note'), function (n) { return /Verdien ser du først etter kjøpet|privat formue/i.test(n.textContent); }));
      var lot = inv.querySelector('[data-act="personal:buyLot"]:not([disabled])');
      if (lot) lot.click();
      report('Samleobjekt kan kjøpes', inv.querySelectorAll('.vcard.collectible').length === 1 && !!inv.querySelector('[data-act="personal:sellCollectible"]'));
      report('Markedet vises i porteføljen', /Markedet:/.test(text(w, 'portfolio-market')) && /Boliglån/.test(text(w, 'portfolio-market')), text(w, 'portfolio-market'));
      inv.querySelector('[data-inv-tab="oppstart"]').click();
      report('Oppstart viser historikk', inv.querySelectorAll('.startup-log li').length === 1);
      inv.querySelector('[data-inv-tab="fond"]').click();
      var cb = inv.querySelector('[data-reinvest]');
      if (cb) { cb.checked = false; cb.dispatchEvent(new w.Event('change', { bubbles: true })); }
      var cb2 = inv.querySelector('[data-reinvest]');
      report('Utbytte kan tas ut i stedet for å reinvesteres', !!cb2 && !cb2.checked);
      if (cb2) { cb2.checked = true; cb2.dispatchEvent(new w.Event('change', { bubbles: true })); }
      report('Porteføljen viser fire tall og fordeling', w.document.querySelectorAll('#portfolio-kpis .kpi-card').length === 4 &&
        w.document.querySelectorAll('#portfolio-alloc .alloc-seg').length >= 2, text(w, 'portfolio-alloc'));
      var share = w.document.getElementById('save-share');
      share.value = '0.1';
      share.dispatchEvent(new w.Event('change', { bubbles: true }));
      report('Fast sparing kan slås på', w.document.getElementById('save-share').value === '0.1' && w.__errors.length === 0);
      share = w.document.getElementById('save-share');
      share.value = '0';
      share.dispatchEvent(new w.Event('change', { bubbles: true }));

      // 5d4. Kartet: zoom og tilbake til verden
      w.document.querySelector('[data-tab-button="konsern"]').click();
      w.UIGroup.showSub('konsern');   // kartet ligger i underfanen Konsern (valget huskes fra forrige gang)
      await wait(50);
      var mapSvg = w.document.querySelector('#world-map svg');
      var vw0 = Number(mapSvg.getAttribute('viewBox').split(' ')[2]);
      // Zoomen animeres i 400 ms, og rammen kan få få bilder i sekundet: slå av animasjonene i denne testen.
      var animOn = w.UISettings.animations;
      w.UISettings.animations = function () { return false; };
      w.document.querySelector('[data-map-zoom="in"]').click();
      await wait(500);
      var vw1 = Number(mapSvg.getAttribute('viewBox').split(' ')[2]);
      mapSvg.dispatchEvent(new w.WheelEvent('wheel', { deltaY: -100, clientX: 100, clientY: 100, bubbles: true, cancelable: true }));
      await wait(500);
      var vw2 = Number(mapSvg.getAttribute('viewBox').split(' ')[2]);
      w.document.querySelector('[data-map-view="verden"]').click();
      await wait(500);
      var vw3 = Number(mapSvg.getAttribute('viewBox').split(' ')[2]);
      w.UISettings.animations = animOn;
      report('Kartet kan zoomes og tilbakestilles', vw1 < vw0 && vw2 < vw1 && vw3 === vw0, [vw0, vw1, vw2, vw3].map(Math.round).join(' → '));
      report('Kartet har markører for landene', w.document.querySelectorAll('#world-map .marker').length === w.Config.markets.length);

      // Fase 21: felles forskning og rangering
      report('Rangeringen vises med deg i listen', /Nummer \d+ av \d+/.test(text(w, 'ranking-summary')) &&
        !!w.document.querySelector('#ranking li.you') && w.document.querySelectorAll('#ranking-all li').length === w.Rivals.total(), text(w, 'ranking-summary'));
      report('Felles forskning har en oppsummering', text(w, 'grouprd-summary').length > 0 &&
        w.document.querySelectorAll('#grouprd .channel').length === w.GroupRD.sectors(w.Save.load()).length, text(w, 'grouprd-summary'));
      var rdBtn = w.document.querySelector('#grouprd [data-action="research"]:not([disabled])');
      if (rdBtn) {
        rdBtn.click();
        await wait(50);
        report('Felles forskning kan startes', /forsker på/.test(text(w, 'grouprd-summary')), text(w, 'grouprd-summary'));
      }

      // 5d5. Valgt bransje for ny virksomhet blir stående (sprang før tilbake til kaffebar)
      var sectorSel = w.document.getElementById('establish-sector');
      if (sectorSel) {
        // Fase 56: sortert etter «passer», den beste med ★
        var fits56 = Array.prototype.map.call(sectorSel.options, function (o) { return Number((o.textContent.match(/passer (\d+) %/) || [])[1]); });
        report('Fase 56: bransjene i landskuffen er sortert etter «passer»', fits56.every(function (f, i) { return i === 0 || f <= fits56[i - 1]; }) &&
          /^★/.test(sectorSel.options[0].textContent), fits56.join(','));
        report('Fase 56: tegnforklaringen har resten bak «Mer»', !!w.document.querySelector('#map-legend details.lg-more') &&
          w.document.querySelectorAll('#map-legend > .lg-row .lg-item').length <= 7);
        sectorSel.value = 'bakeri';
        sectorSel.dispatchEvent(new w.Event('change', { bubbles: true }));
        var after = w.document.getElementById('establish-sector');
        report('Bransjevalget for ny virksomhet huskes', !!after && after.value === 'bakeri', after && after.value);
      }

      // 5e. Statusfelt og innføring i de andre fanene
      w.document.querySelector('[data-tab-button="konsern"]').click();
      var introBtn = w.document.querySelector('#status-konsern [data-intro-done]');
      report('Innføring eller råd vises i Konsern', !!introBtn || text(w, 'status-konsern').length > 0);
      if (introBtn) {
        introBtn.click();
        report('Innføringen kan lukkes', !w.document.querySelector('#status-konsern [data-intro-done="' + introBtn.dataset.introDone + '"]'));
      }
      // Fase 34: innføringen forsvinner når du går ut av fanen første gang
      var introP = w.document.querySelector('#status-privat [data-intro-done]');
      if (!introP) { w.document.querySelector('[data-tab-button="privat"]').click(); introP = w.document.querySelector('#status-privat [data-intro-done]'); }
      if (introP) {
        w.document.querySelector('[data-tab-button="finans"]').click();
        w.document.querySelector('[data-tab-button="privat"]').click();
        report('Innføringen er borte etter at du har gått ut av fanen', !w.document.querySelector('#status-privat [data-intro-done="' + introP.dataset.introDone + '"]'));
      }
      w.document.querySelector('[data-tab-button="konsern"]').click();
      report('Statuslinjen har høyst ett varsel', w.document.querySelectorAll('#status-konsern [data-alert-dismiss]').length <= 1);
      var go = w.document.querySelector('#status-konsern [data-status-tab]');
      if (go) { go.click(); report('Knappen i statusfeltet virker', w.__errors.length === 0, w.__errors.join(' | ')); }

      // 5e2. Undermeny og varselsenter
      w.document.querySelector('[data-tab-button="marked"]').click();
      var chips = w.document.querySelectorAll('.subnav[data-tab="marked"] [data-subnav]');
      report('Marked har undermeny', chips.length >= 3 && visible(w, chips[0].dataset.subnav));
      report('Undermenyen peker til kort som finnes', Array.prototype.every.call(chips, function (c) { return !!w.document.getElementById(c.dataset.subnav); }));
      report('Finans har undermeny (fase 34)', w.document.querySelectorAll('.subnav[data-tab="finans"] [data-subnav]').length >= 3);
      var bell = w.document.getElementById('alert-bell');
      if (bell) {
        bell.click();
        report('Bjellen åpner alle varsler', !!w.document.getElementById('alert-panel'));
        w.document.querySelector('.brand').click();
        report('Varselpanelet lukkes ved klikk utenfor', !w.document.getElementById('alert-panel'));
      }
      report('Toppfeltet har ingen varsellinje (fase 34: den står i fanen)', w.document.querySelectorAll('#alerts .alert-bar .alert:not(.effects)').length === 0);
      var info = Array.prototype.find.call(w.document.querySelectorAll('#layout .info'), function (b) { return b.offsetParent; });
      if (info) info.click();
      report('Forklaring («i») vises', !!info && !!w.document.querySelector('.info-box'));
      w.document.body.click();
      report('Leverandørene vises som tabell med stolper (fase 34)', w.document.querySelectorAll('#suppliers tr.supplier-row').length >= 3 &&
        w.document.querySelectorAll('#suppliers .sup-cell .bar').length >= 12 && !!w.document.querySelector('#suppliers tr.supplier-row.chosen') &&
        !!w.document.querySelector('#suppliers [data-order]'));
      var sp = function (t) { return t.replace(/\s/g, ' '); };   // tall bruker hardt mellomrom
      report('Store beløp vises kort', sp(w.UIKit.fmt(2500000)) === '2,5 mill. kr' && sp(w.UIKit.fmt(350000)) === '350 000 kr');

      // 5f. Logg: filter og søk
      w.document.querySelector('[data-tab-button="logg"]').click();
      var all = w.document.querySelectorAll('#log li').length;
      w.document.querySelector('[data-log-filter="good"]').click();
      var good = w.document.querySelectorAll('#log li').length;
      var onlyGood = Array.prototype.every.call(w.document.querySelectorAll('#log li span:last-child'), function (n) { return n.classList.contains('good'); });
      report('Loggfilteret virker', good <= all && onlyGood, good + ' av ' + all);
      w.document.querySelector('[data-log-filter="all"]').click();
      var search = w.document.getElementById('log-search');
      search.value = 'zzzqqq';
      search.dispatchEvent(new w.Event('input', { bubbles: true }));
      report('Søk uten treff viser tom liste', w.document.querySelectorAll('#log li').length === 0 && visible(w, 'log-empty'));
      search.value = '';
      search.dispatchEvent(new w.Event('input', { bubbles: true }));
      report('Søket kan tømmes', w.document.querySelectorAll('#log li').length === all);
      // Fase 20: loggen gruppert per dag, og filter for område
      report('Loggen er gruppert per dag', w.document.querySelectorAll('#log .log-day').length > 0 && !!w.document.querySelector('#log li[data-area]'));
      w.document.querySelector('[data-log-area="privat"]').click();
      var privIcons = w.document.querySelectorAll('#log li[data-area]');
      report('Loggen kan filtreres på område', Array.prototype.every.call(privIcons, function (n) { return n.dataset.area === 'privat'; }), privIcons.length + ' linjer');
      w.document.querySelector('[data-log-area="all"]').click();
      ['revenue', 'employees', 'wealth', 'valuation'].forEach(function (m) { w.document.querySelector('[data-stats="' + m + '"]').click(); });
      report('Statistikkgrafene tegnes', w.__errors.length === 0 && w.document.querySelectorAll('#stats-table tbody tr').length > 0, w.__errors.join(' | '));
      w.document.getElementById('share-dynasty').click();
      var shareImg = w.document.querySelector('#share-dialog .share-preview');
      report('Dynastikortet vises', !!shareImg && /^data:image\/png/.test(shareImg.getAttribute('src')) && w.__errors.length === 0, w.__errors.join(' | '));
      var shareDlg = w.document.getElementById('share-dialog');
      if (shareDlg) shareDlg.querySelector('.secondary').click();
      report('Dynastikortet lukkes', !w.document.getElementById('share-dialog'));
      w.document.querySelector('[data-tab-button="drift"]').click();

      // 6. Utviklerpanelet: spol fram til en månedsslutt (fase 129: spør først i et spill som ikke er merket)
      var g129 = w.Engine.newGame('kaffebar', 'Testfri', 'Ola');
      w.__lastQuestion = '';
      w.localStorage.setItem('konglomerat-test-answer', 'no');
      w.UIDev.toggle(true, g129);
      report('Fase 129: utviklerpanelet spør først om spillet skal merkes som testet', /merket som testet/.test(w.__lastQuestion || '') && !visible(w, 'dev-panel'), w.__lastQuestion);
      w.localStorage.setItem('konglomerat-test-answer', 'yes');
      w.UIDev.toggle(true, g129);
      w.localStorage.removeItem('konglomerat-test-answer');
      w.UIDev.toggle(false); w.__lastQuestion = '';
      w.UIDev.toggle(true, g129);
      report('Fase 129: andre gang åpnes panelet uten spørsmål', visible(w, 'dev-panel') && !w.__lastQuestion && g129.ui.devAsked === true, w.__lastQuestion);
      w.UIDev.toggle(false);
      w.localStorage.setItem('konglomerat-test-answer', 'yes');   // spillet under test er alt merket, men svar ja om det spør
      w.UIDev.toggle(true);
      w.localStorage.removeItem('konglomerat-test-answer');
      report('Utviklerpanelet åpnes', visible(w, 'dev-panel'));
      w.document.querySelector('[data-dev="days"][data-arg="30"]').click();
      await wait(50);
      report('Spoling fungerer', /Spolte/.test(text(w, 'dev-status')), text(w, 'dev-status'));
      w.UIDev.toggle(false);

      // 7. Månedsrapport
      w.UI.showMonthReport(w.Save.load());
      report('Månedsrapporten vises', visible(w, 'month-report') && text(w, 'report-title').length > 0);
      // Fase 19: stemning, kostnader, privatlinje, grupperte hendelser og valg for visning
      report('Rapporten har stemning i overskriften', text(w, 'report-mood').length > 0, text(w, 'report-mood'));
      report('Hvor pengene gikk vises', visible(w, 'report-costs') && w.document.querySelectorAll('#report-costs .cost-seg').length > 0,
        w.document.querySelectorAll('#report-costs .cost-seg').length + ' kategorier');
      // Fase 111: hvor inntektene kom fra (bare med mer enn én kilde)
      var s111 = w.Save.load(), mh111 = s111.monthHistory[s111.monthHistory.length - 1];
      mh111.incomes = { salg: 900000, leie: 300000 };
      w.UI.showMonthReport(s111);
      report('Fase 111: «Hvor pengene kom fra» viser salg og leie', visible(w, 'report-incomes') && w.document.querySelectorAll('#report-incomes .cost-seg').length === 2 &&
        /Salg/.test(text(w, 'report-incomes')) && /Leie/.test(text(w, 'report-incomes')), text(w, 'report-incomes'));
      mh111.incomes = { salg: 900000 };
      w.UI.showMonthReport(s111);
      report('Fase 111: med bare salg står ikke inntektsstolpen', !visible(w, 'report-incomes'));
      w.UI.showMonthReport(w.Save.load());
      // Spolingen kan stoppe på et valg før månedsslutt: da hadde ikke siste måned datterselskaper ennå.
      var lastM = w.Save.load().monthHistory.slice(-1)[0] || {};
      var hasSubs = !!(lastM.subRevenue || lastM.subCost);
      report('Konsernet vises for seg', hasSubs ? visible(w, 'report-split') && w.document.querySelectorAll('#report-split .split-col').length === 2
        : !visible(w, 'report-split'), hasSubs ? '' : 'ingen datterselskaper siste måned');
      report('Privatøkonomien har en egen linje', /Formue/.test(text(w, 'report-personal')), text(w, 'report-personal'));
      report('Hendelsene er gruppert', w.document.querySelectorAll('#report-events .event-group').length > 0 ||
        /rolig/.test(text(w, 'report-events')));
      var moreBtn = w.document.getElementById('report-more');
      if (moreBtn) { var n0 = w.document.querySelectorAll('#report-events li').length; moreBtn.click();
        report('«Vis alle» viser flere hendelser', w.document.querySelectorAll('#report-events li').length > n0); }
      var mode = w.document.getElementById('report-toggle');
      mode.value = 'toast';
      mode.dispatchEvent(new w.Event('change', { bubbles: true }));
      report('Rapporten kan bli et lite varsel', w.UISettings.reportMode() === 'toast');
      w.UI.reportToast(w.Save.load());
      var rt = w.document.querySelector('#toasts .report-toast button');
      report('Varselet har «Åpne»', !!rt);
      mode.value = 'dialog';
      mode.dispatchEvent(new w.Event('change', { bubbles: true }));
      w.document.getElementById('report-continue').click();
      report('Månedsrapporten lukkes', !visible(w, 'month-report'));
      // Fase 70: investeringene for seg og driftsresultatet uten dem
      var rs70 = w.Save.load(), m70 = rs70.monthHistory[rs70.monthHistory.length - 1];
      report('Fase 70: kortet for driftsresultat bare med investeringer', !!w.document.getElementById('report-operating') === !!(m70 && m70.invest > 0), m70 && m70.invest);
      if (m70) {
        m70.invest = 5e6; m70.operating = m70.profit + 5e6; m70.costs = Object.assign({}, m70.costs, { investering: 5e6 });
        w.UI.showMonthReport(rs70);
        report('Fase 70: driftsresultatet uten investeringene i rapporten', /Driftsresultat/.test(text(w, 'report-operating')) && /uten 5 mill\. i investeringer/.test(text(w, 'report-operating').replace(/\s/g, ' ')), text(w, 'report-operating'));
        report('Fase 70: investeringene i kostnadene, merket', /Investeringer\s*\(ikke i driftsresultatet\)/.test(text(w, 'report-costs')) && !!w.document.querySelector('#report-costs .cost-invest'), text(w, 'report-costs'));
        w.document.getElementById('report-continue').click();
      }

      // Fase 52: like hendelser slås sammen, nye faner står øverst, og rådet har knapp
      var rs = w.Save.load();
      var rEnd = rs.monthHistory.length ? rs.monthHistory[rs.monthHistory.length - 1].endDay : rs.day;
      rs.log.unshift({ day: rEnd - 2, type: 'bad', text: 'En sur kunde skrev en slakt (test 52).', area: 'drift' });
      rs.log.unshift({ day: rEnd - 1, type: 'bad', text: 'En sur kunde skrev en slakt (test 52).', area: 'drift' });
      rs.ui.unlocked.marked = rEnd - 3;
      rs.bills.push({ id: 99901, kind: 'other', text: 'Vannrør', amount: 4000, dueDay: rs.day - 1, overdue: true });
      w.UI.showMonthReport(rs);
      var twice = Array.prototype.filter.call(w.document.querySelectorAll('#report-events li'), function (li) { return /test 52/.test(li.textContent); });
      report('Fase 52: like hendelser står én gang med ×2', twice.length === 1 && /×2/.test(twice[0].textContent), twice.map(function (li) { return li.textContent; }).join(' | '));
      report('Fase 52: nye faner står øverst med lenke', visible(w, 'report-news') && !!w.document.querySelector('#report-news [data-report-tab="marked"]'), text(w, 'report-news'));
      var goAdv = w.document.getElementById('report-advice-go');
      report('Fase 52: rådet om regningen har knapp', !goAdv.hidden && /regning/i.test(text(w, 'report-advice')) &&
        w.document.getElementById('report-advice-box').classList.contains('tone-bad'), text(w, 'report-advice') + ' / ' + goAdv.textContent);
      w.document.getElementById('report-continue').click();

      // Fase 52: valgdialogen er en dialog for skjermlesere, og fokus står på første valg
      var dsv = w.Save.load();
      dsv.decisions = [{ id: 99902, title: 'Testvalg', text: 'Velg en av to.', choices: [{ id: 'a', label: 'Første' }, { id: 'b', label: 'Andre' }] }];
      w.UI.render(dsv, 0);
      var dlg = w.document.getElementById('decision');
      var dBtns = dlg.querySelectorAll('#decision-choices button');
      report('Fase 52: valgdialogen har role=dialog og fokus på første valg', dlg.getAttribute('role') === 'dialog' && dlg.getAttribute('aria-modal') === 'true' &&
        w.document.activeElement === dBtns[0], w.document.activeElement && w.document.activeElement.textContent);
      dBtns[1].focus();
      w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
      report('Fase 52: Tab går rundt i valgdialogen', w.document.activeElement === dBtns[0]);
      dsv.decisions = [];
      w.UI.render(dsv, 0);
      report('Fase 52: valgdialogen lukkes', !visible(w, 'decision') && !dlg.contains(w.document.activeElement),
        dlg.className + ' / ' + (w.document.activeElement && (w.document.activeElement.id || w.document.activeElement.tagName)) + ' / game over: ' + !!dsv.gameOver);
      w.UI.render(w.Save.load(), 0);

      // Fase 52: farlige spørsmål starter på «Avbryt»
      var dangerYes = false;
      w.UIKit.ask('Slette alt?', { danger: true, ok: 'Slett' }, function () { dangerYes = true; });
      report('Fase 52: farlig bekreftelse har fokus på Avbryt', w.document.activeElement === w.document.getElementById('confirm-cancel'));
      w.document.getElementById('confirm-cancel').click();
      w.UIKit.ask('Kjøpe?', { ok: 'Kjøp' }, function () {});
      report('Fase 52: vanlig bekreftelse har fokus på OK', w.document.activeElement === w.document.getElementById('confirm-ok'));
      w.document.getElementById('confirm-cancel').click();
      report('Fase 52: Avbryt gjør ingenting', !dangerYes);

      // 7b. Årsrapport: et eget spill spilles til nyttår
      var ys = w.Engine.newGame('kaffebar');
      for (var yd = 0; yd < 360 && !ys.gameOver; yd++) {
        w.Engine.tick(ys, Math.random);
        while (ys.decisions.length) w.Engine.resolveDecision(ys, ys.decisions[0].id, ys.decisions[0].choices[ys.decisions[0].choices.length - 1].id);
      }
      // Fase 30: årsrapporten er en egen skjerm
      w.UIYear.show(ys, undefined, { browse: true });
      report('Årsrapporten vises som egen skjerm', visible(w, 'year-report') && /År 1/.test(text(w, 'year-title')) &&
        w.document.querySelectorAll('#year-cards .year-table tbody tr').length >= 7, text(w, 'year-title'));
      report('Årsrapporten har resultat per måned', w.document.querySelectorAll('#year-chart rect').length === 12);
      report('Årsrapporten har høydepunkter', w.document.querySelectorAll('#year-highlights li').length > 0 && text(w, 'year-summary').length > 10);
      // Fase 86: årsrapporten ser trykt ut – lys side i begge temaer, tabell med kolonner, bunntekst
      var lum86 = function (el) { var m = w.getComputedStyle(el).backgroundColor.match(/\d+(\.\d+)?/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; };
      var yd86 = w.document.querySelector('#year-report .dialog');
      var head86 = w.document.querySelectorAll('#year-cards thead th');
      report('Fase 86: årsrapporten er en lys side med nøkkeltall i tabell', lum86(yd86) > 0.85 && head86.length === 4 &&
        /^År 1$/.test(head86[1].textContent) && text(w, 'year-foot').indexOf('Årsrapport år 1') >= 0, lum86(yd86).toFixed(2) + ' ' + text(w, 'year-foot'));
      report('Fase 86: overskriften i årsrapporten har serif', /Georgia|serif/i.test(w.getComputedStyle(w.document.getElementById('year-title')).fontFamily),
        w.getComputedStyle(w.document.getElementById('year-title')).fontFamily);
      // Fase 53: alle måneder negative → nullinja øverst, og aksen har verdier
      var negYs = JSON.parse(JSON.stringify(ys));
      negYs.monthHistory.forEach(function (m, i) { m.profit = -1000 * (i + 1); });
      w.UIYear.show(negYs, 1, { browse: true });
      var zl = w.document.querySelector('#year-chart .year-zero');
      report('Fase 53: nullinja står øverst når alle måneder er negative', !!zl && Number(zl.getAttribute('y1')) < 10 &&
        w.document.querySelectorAll('#year-chart .year-axis').length >= 2, zl && zl.getAttribute('y1'));
      report('Fase 53: «Minst tap» med samme tallformat', /Minst tap: .+ \(−\d[^)]* kr\)\. Størst tap: .+ \(−\d[^)]* kr\)/.test(text(w, 'year-chart')), text(w, 'year-chart').slice(-90));
      w.UIYear.show(ys, undefined, { browse: true });
      report('«Se desember» skjules når du blar', w.document.getElementById('year-month').hidden);
      w.document.getElementById('year-continue').click();
      report('Årsrapporten lukkes', !visible(w, 'year-report'));
      w.UI.showMonthReport(ys);
      report('Månedsrapporten er bare for måneden', text(w, 'report-kicker') === 'Månedsrapport');
      w.document.getElementById('report-continue').click();

      // Fase 30: kreditt, forsikring og veldedighet
      var fs = w.Save.load();
      w.Engine.ensureFields(fs);
      w.UI.showTab('finans');
      w.UIFinance.render(fs);
      report('Kredittvurderingen vises', /^[A-C]{1,3}$/.test(w.document.querySelector('#credit .credit-grade').textContent) &&
        w.document.querySelectorAll('#credit .credit-parts li').length >= 3);
      report('Tre forsikringer med bryter', w.document.querySelectorAll('#insurance [data-insure]').length === 3);
      // Fase 62: tallene som trengs for å velge
      var cRows62 = w.document.querySelectorAll('#credit .credit-parts li'), live62 = w.Credit.calc(fs);
      report('Fase 62: kreditten starter på utgangspunktet og summerer nederst', /Utgangspunkt/.test(cRows62[0].textContent) &&
        cRows62[cRows62.length - 1].classList.contains('credit-sum') && cRows62[cRows62.length - 1].querySelector('.credit-pts').textContent === String(live62.score) &&
        !!w.document.querySelector('#credit .credit-parts li:nth-child(2)') && /Forsikret/.test(text(w, 'credit')));
      report('Fase 62: kreditten viser hva karakteren betyr for renta', !!w.document.querySelector('#credit .credit-save') && /1 mill\.|vanlig rente/.test(w.document.querySelector('#credit .credit-save').textContent), w.document.querySelector('#credit .credit-save') ? w.document.querySelector('#credit .credit-save').textContent : '');
      report('Fase 62: hver forsikring viser hvor ofte og hva det koster', /brann/i.test(text(w, 'insure-risk-property')) && /innbrudd/i.test(text(w, 'insure-risk-theft')) &&
        /rettssak/i.test(text(w, 'insure-risk-liability')) && w.document.querySelectorAll('#insurance .insure-math').length === 3, text(w, 'insure-risk-property'));
      var had62 = JSON.stringify(fs.insurance.active);
      w.Config.insurance.types.forEach(function (t) { fs.insurance.active[t.id] = fs.day; });
      w.UIFinance.render(fs);
      report('Fase 62: alle tre gir kredittpoeng, og kreditten viser det med en gang', /det har du nå/i.test(text(w, 'insurance-credit')) &&
        /Alle 3 forsikringer/.test(text(w, 'credit')), text(w, 'insurance-credit'));
      fs.insurance.active = JSON.parse(had62);
      w.UIFinance.render(fs);
      report('Fase 62: og «Forsikret» står igjen med hvor mange du har', /av 3 → \+3 med alle/.test(text(w, 'credit')));
      fs.personalWealth = 5e6;
      w.UI.showTab('privat');
      w.UIPersonal.render(fs);
      report('Veldedighet: fire formål med gaveknapper', w.document.querySelectorAll('#charity-causes .vcard').length === 4 &&
        w.document.querySelectorAll('#charity-causes [data-act="personal:give"]:not([disabled])').length > 0);
      report('Stiftelse kan opprettes', !!w.document.querySelector('#charity-foundation [data-act="personal:fund"]:not([disabled])'));
      // Fase 59: samfunn og veldedighet på ett sted, med synlige effekter
      var sec59 = w.document.getElementById('society').closest('section');
      report('Fase 59: samfunnsrollene står under «Samfunn»', sec59.dataset.sub === 'engasjement' &&
        /Samfunn/.test(w.document.querySelector('[data-psub-btn="engasjement"]').textContent));
      var gives59 = Array.prototype.map.call(w.document.querySelectorAll('#charity-causes [data-act="personal:give"]'), function (b) { return b.textContent; });
      report('Fase 59: gavene er pene tall med prosent', gives59.length > 0 && gives59.every(function (t) { return /^Gi (\d+ k|\d+(,\d)? mill\.) \(\d+(,\d)? %\)$/.test(t); }), gives59.slice(0, 3).join(' | '));
      report('Fase 59: gaven sier hva den gir', /: \+[\d,]+ omdømme til deg/.test(text(w, 'charity-causes')), text(w, 'charity-causes').slice(0, 160));
      report('Fase 59: stiftelsen har eget beløp, uten doble punktum', !!w.document.querySelector('#charity-foundation #foundation-amount') && !/\.\./.test(text(w, 'charity-foundation')),
        text(w, 'charity-foundation'));
      var vote59 = w.document.querySelector('#society [data-role="bystyre"][data-do="take"]');
      report('Fase 59: valgsjansen står på knappen', !!vote59 && /Still til valg \(.+\) · ca\. \d+ % sjanse/.test(vote59.textContent), vote59 ? vote59.textContent : 'mangler');
      report('Fase 59: låste verv sier hvordan du kommer dit', /→ .*i måneden/.test(text(w, 'society')), text(w, 'society').slice(0, 300));
      fs.charity.lastDay = fs.day - 5;
      w.UIPersonal.render(fs);
      report('Fase 59: halv effekt står på kortet', visible(w, 'charity-cool') && /om 25 dager/.test(text(w, 'charity-cool')), text(w, 'charity-cool'));

      // Fase 80: daglig leder prøver seg fram med prisen
      var g80 = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
      w.Engine.ensureFields(g80);
      ['oversikt', 'drift', 'marked', 'ansatte', 'logg'].forEach(function (k) { g80.ui.unlocked[k] = 1; });
      g80.money = 1e6; w.Manager.hire(g80);
      for (var d80 = 0; d80 < 14; d80++) w.Manager.record(g80, { demand: 100, sold: d80 < 7 ? 100 : 98 });
      w.UI.showTab('drift'); w.UI.render(g80, 0);
      report('Fase 80: lederen sier hva den prøver nå', /Måler hvordan kundene svarer|Prøver \d+ kr/.test(text(w, 'mgr-trial-now')), text(w, 'mgr-trial-now'));
      report('Fase 80: lederen forteller hva den lærte', /^💡 Prøvde \d+ kr: /.test(text(w, 'mgr-lesson')), text(w, 'mgr-lesson'));
      report('Fase 80: prisene lederen husker, med kunder og fortjeneste', !!w.document.getElementById('mgr-memory') && w.document.querySelectorAll('#mgr-memory tbody tr').length === 2, '');

      // Fase 81: egen font til overskrifter og store tall, tall med fast bredde
      var cs81 = function (sel) { var el = w.document.querySelector(sel); return el ? w.getComputedStyle(el) : null; };
      var money81 = cs81('#money'), h281 = cs81('.card h2'), body81 = w.getComputedStyle(w.document.body);
      report('Fase 81: kassa og overskrifter bruker visningsfonten', !!money81 && /Bahnschrift|DIN/.test(money81.fontFamily) && !!h281 && /Bahnschrift|DIN/.test(h281.fontFamily), money81 && money81.fontFamily);
      report('Fase 81: brødteksten beholder systemfonten', /system-ui/.test(body81.fontFamily.split(',')[0]), body81.fontFamily);
      report('Fase 81: tall med fast bredde i toppfeltet og tabellene', /tabular-nums/.test(money81.fontVariantNumeric) && /tabular-nums/.test(w.getComputedStyle(w.document.querySelector('.topbar')).fontVariantNumeric) && (!w.document.querySelector('table') || /tabular-nums/.test(w.getComputedStyle(w.document.querySelector('table')).fontVariantNumeric)), '');

      // Fase 82: eget ikonsett i fanene og undermenyen
      var syms82 = w.document.querySelectorAll('symbol[id^="i-"]').length;
      var uses82 = Array.prototype.slice.call(w.document.querySelectorAll('.section-icon use, .chip-icon use, .subtabs use, .tabs use'));
      report('Fase 82: ikonsettet har minst 40 ikoner, og alle som brukes finnes', syms82 >= 40 && uses82.length > 40 && uses82.every(function (u) { return !!w.document.querySelector(u.getAttribute('href')); }), syms82 + ' ikoner, ' + uses82.length + ' i bruk');
      var emoji82 = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
      var subBtns82 = Array.prototype.slice.call(w.document.querySelectorAll('[data-sub-btn], [data-psub-btn], [data-lsub-btn]'));
      report('Fase 82: underfanene har ikon og ingen emoji', subBtns82.length === 9 && subBtns82.every(function (b) { return b.querySelector('svg.icon') && !emoji82.test(b.textContent); }), subBtns82.map(function (b) { return b.textContent; }).join(', '));
      // Fase 88: lange faste forklaringer står bak et «i» ved korttittelen, ikke som tekst på kortet
      var longHints88 = Array.prototype.filter.call(w.document.querySelectorAll('#layout section.card .hint:not([id])'), function (p) { return !p.dataset.full && p.textContent.trim().length > 120; });
      var notes88 = w.document.querySelectorAll('#layout section.card h2 > .card-note');
      report('Fase 88: lange forklaringer er flyttet til «i» ved tittelen', longHints88.length === 0 && notes88.length >= 15, longHints88.length + ' igjen, ' + notes88.length + ' «i»');
      var note88 = notes88[0];
      if (note88) note88.click();
      var box88 = w.document.querySelector('.info-box.note');
      report('Fase 88: «i» ved tittelen viser forklaringen', !!box88 && box88.textContent.length > 120 && box88.textContent.indexOf(note88.dataset.title) === 0, box88 ? box88.textContent.slice(0, 80) : 'mangler');
      w.document.body.click();
      var chips82 = Array.prototype.slice.call(w.document.querySelectorAll('.subnav [data-subnav]'));
      report('Fase 82: snarveiene i undermenyen har ikon', chips82.length > 20 && chips82.every(function (c) { return c.querySelector('.chip-icon'); }), chips82.length + '');
      var cards82 = Array.prototype.slice.call(w.document.querySelectorAll('#layout section.card[data-tab]')).filter(function (c) { return c.querySelector('h2'); });
      report('Fase 82: hvert kort har sitt eget ikon (data-icon)', cards82.every(function (c) { return c.dataset.icon && w.document.getElementById('i-' + c.dataset.icon); }), cards82.filter(function (c) { return !c.dataset.icon; }).map(function (c) { return c.querySelector('h2').textContent; }).join(', '));

      // Fase 83: ikonsettet i korttitler, valgkort, logg og varsler
      var K83 = w.UIKit, missing83 = Object.keys(K83.EMOJI_ICONS).filter(function (e) { return !w.document.getElementById('i-' + K83.EMOJI_ICONS[e]); });
      report('Fase 83: hver emoji i oversetteren har et ikon i settet', missing83.length === 0, missing83.join(' '));
      var t83 = K83.titled('Flyselskap', '✈️');
      report('Fase 83: korttitler tegner ikonet fra settet (også med U+FE0F)', !!t83.querySelector('svg use') && t83.querySelector('use').getAttribute('href') === '#i-plane' && !/✈/.test(t83.textContent), t83.outerHTML.slice(0, 120));
      report('Fase 83: emoji uten ikon vises som før', K83.icon('🦄').textContent === '🦄', '');
      var l83 = K83.leadIcon('👔 Tuva: Prøvde 50 kr'), k83 = K83.leadIcon('🏆 Prestasjon låst opp: X!'), n83 = K83.leadIcon('Ønsker du 3 kr?');
      report('Fase 83: logglinjer får ikonet foran, prestasjonene beholder pokalen, vanlig tekst røres ikke', !!l83 && l83.id === 'tie' && l83.rest === 'Tuva: Prøvde 50 kr' && !k83 && !n83, JSON.stringify([l83, k83, n83]));
      var logLines83 = w.document.querySelectorAll('#log li .lead-icon use');
      report('Fase 83: loggen viser ikoner fra settet', logLines83.length > 0 && Array.prototype.every.call(logLines83, function (u) { return !!w.document.querySelector(u.getAttribute('href')); }), logLines83.length + '');
      w.UI.toast('🤝 Test av lite varsel', 'good');
      var toast83 = w.document.querySelector('#toasts .toast.has-lead:last-child');
      report('Fase 83: små varsler har ikonet foran teksten', !!toast83 && !!toast83.querySelector('use[href="#i-handshake"]') && toast83.textContent === 'Test av lite varsel', toast83 ? toast83.textContent : 'mangler');
      var areas83 = Array.prototype.slice.call(w.document.querySelectorAll('[data-log-area]:not([data-log-area="all"])'));
      report('Fase 83: områdene i loggen har ikon, ikke emoji', areas83.length === 4 && areas83.every(function (b) { return b.querySelector('svg.icon') && /^[A-ZÆØÅ]/.test(b.textContent); }), areas83.map(function (b) { return b.textContent; }).join(', '));

      // Fase 32: franchise i Drift
      var frs = w.Save.load();
      w.Engine.ensureFields(frs);
      frs.business.outlets = 1;
      frs.franchise = { list: [], sold: 0, royalties: 0, lastRoyalty: 0 };
      w.UI.showTab('drift');
      w.UIDrift.render(frs);
      w.UI.render(frs);
      var frChip = w.document.querySelector('[data-subnav="franchise-card"]');
      report('Franchise er skjult før tre utsalgssteder', w.document.getElementById('franchise-card').hidden && (!frChip || frChip.hidden));
      frs.business.outlets = 3; frs.reputation = 70; frs.brand = 30;
      w.Franchise.sell(frs);
      w.UI.render(frs);
      report('Franchise: kort med salgsknapp og én franchisetaker', !w.document.getElementById('franchise-card').hidden &&
        !!w.document.querySelector('#franchise [data-franchise="sell"]:not([disabled])') &&
        w.document.querySelectorAll('#franchise [data-franchise="end"]').length === 1 && (!frChip || !frChip.hidden));

      // Fase 77: søkere, ukjent kvalitet, kurs og inspeksjon, og grensen i sammendraget
      report('Fase 77: tre søkere med hint og knappen «Selg (+…)»', w.document.querySelectorAll('#franchise .franchise-applicant').length === 3 &&
        /^Selg \(\+/.test((w.document.getElementById('franchise-sell-1') || {}).textContent || ''), text(w, 'franchise-applicant-1'));
      var fr77 = frs.franchise.list[0];
      report('Fase 77: kvaliteten er «Ukjent ennå» før første måned', /Ukjent ennå/.test(text(w, 'franchise-' + fr77.id)), text(w, 'franchise-' + fr77.id));
      report('Fase 77: sammendraget forklarer grensen', /1 av 6 franchiser \(2 per eget utsalgssted\)/.test(text(w, 'franchise-summary')), text(w, 'franchise-summary'));
      w.Franchise.monthly(frs); fr77.quality = 0.6; frs.money = 1e6;
      w.UI.render(frs);
      report('Fase 77: svak franchisetaker får kurs og inspeksjon', !!w.document.querySelector('#franchise-course-' + fr77.id + ':not([disabled])') &&
        !!w.document.querySelector('#franchise-inspect-' + fr77.id + ':not([disabled])') && /Svak/.test(text(w, 'franchise-' + fr77.id)), text(w, 'franchise-' + fr77.id));
      for (var k77 = 0; k77 < 5; k77++) w.Franchise.sell(frs);
      w.UI.render(frs);
      report('Fase 77: fullt – et nytt utsalgssted gir plass til to til', /plass til 2 til/.test(text(w, 'franchise-summary')) && /Åpne flere/.test(text(w, 'franchise-sell')), text(w, 'franchise-summary'));

      // Fase 32: kundeklubben i Marked
      frs.money = 1e6;
      w.Marketing.setProgram(frs, 'lojalitet', true);
      frs.club.members = 240; frs.club.cap = 400;
      w.UI.showTab('marked');
      w.UI.render(frs);
      report('Kundeklubb: medlemmene vises', /240 medlemmer/.test(w.document.getElementById('programs').textContent) &&
        /Kundeklubb/.test(w.document.getElementById('programs').textContent), w.document.getElementById('programs').textContent.slice(0, 200));

      // Fase 78: inn og ut, minigraf, besøk per måned og varsel om tomme hyller
      w.Club.ensure(frs);
      frs.club.days = []; frs.club.hist = [];
      for (var d78 = 0; d78 < 12; d78++) { frs.club.days.push([2, 0.5, 0]); frs.club.hist.push(220 + d78 * 2); }
      frs.club.days.push([0, 6, 5]); frs.club.hist.push(240);
      w.UI.render(frs);
      var tr78 = text(w, 'club-trend');
      report('Fase 78: kundeklubben viser inn og ut siste dager', /\+24 inn · −12 ut siste 13 dager/.test(tr78) && /hyllene var tomme/.test(tr78), tr78);
      report('Fase 78: minigraf over medlemmene', !!w.document.querySelector('#club-box .sparkline:not(.empty)'), '');
      var cb78 = text(w, 'club-box');
      report('Fase 78: besøk i hele tall per måned (ingen desimaler)', /ca\. \d+ besøk i måneden/.test(cb78) && !/\d,\d stamkunder/.test(cb78), cb78);
      var line78 = w.Advisor.alertLine(frs, 'marked').concat(w.Advisor.alertLine(frs, 'drift'));
      var al78 = line78.find(function (a) { return a.id === 'club-empty'; });
      report('Fase 78: varsel om tomme hyller i Marked med lenke til produksjonen', !!al78 && (al78.focus === 'production' && /Til produksjonen/.test(al78.go) || al78.focus === 'hours-row-production' && /Til timene/.test(al78.go)), al78 ? al78.text : 'mangler');

      // Fase 32: tilbakekjøp på børsen
      frs.stock = { listed: true, shares: 100000, price: 200, ipoPrice: 100, history: [200], pressure: 0, nextQuarterDay: frs.day + 30, quarterProfit: 0, lastQuarterProfit: null };
      frs.ownership = 60; frs.money = 5e7;
      w.Stock.ensure(frs);
      w.UI.showTab('konsern');
      w.UI.render(frs);
      var bbb = w.document.querySelector('[data-action="buyback"]');
      report('Tilbakekjøp: knapp ved børsen', !!bbb && !bbb.disabled && /Kjøp tilbake 5 %/.test(bbb.textContent), bbb ? bbb.textContent : 'mangler');

      // Fase 33: fotballklubben i Privat
      var fbs = w.Save.load();
      w.Engine.ensureFields(fbs);
      fbs.football = null;
      fbs.personalWealth = 5e7;
      w.UI.showTab('privat');
      w.UIPersonal.render(fbs);
      report('Fotball: tre klubber til salgs', w.document.querySelectorAll('#football-main [data-act="football:buy"]:not([disabled])').length === 3 &&
        w.document.getElementById('football-team-card').hidden);
      w.Football.buy(fbs, 'sentrum');
      w.Football.hireCoach(fbs, fbs.football.coaches[0].id);
      for (var fd = 0; fd < 120; fd++) { w.Engine.tick(fbs); fbs.decisions = []; }
      w.UIPersonal.render(fbs);
      // Fase 87: kampplakaten – klubbfarger fra navnet og stort resultat
      var kit87 = w.UIFootball.kitOf(fbs.football.name), fbb87 = w.document.querySelector('#football-board .fb-board');
      report('Fase 87: resultattavla har klubbens farger', !!fbb87 && fbb87.dataset.kit === String(kit87) && w.document.getElementById('football-card').dataset.kit === String(kit87) &&
        w.getComputedStyle(fbb87).backgroundColor !== w.getComputedStyle(w.document.getElementById('football-card')).backgroundColor, fbb87 ? fbb87.dataset.kit : 'mangler');
      report('Fase 87: samme navn gir samme drakt', w.UIFootball.kitOf('Sentrum IL') === w.UIFootball.kitOf('Sentrum IL') && kit87 >= 0 && kit87 < 8);
      report('Fase 87: resultatet er stort', parseFloat(w.getComputedStyle(fbb87.querySelector('.fb-score')).fontSize) >= (w.innerWidth <= 560 ? 36 : 50),
        w.getComputedStyle(fbb87.querySelector('.fb-score')).fontSize);
      report('Fase 87: vanlige kort er som før (ikke terminal eller plakat)', w.getComputedStyle(w.document.getElementById('football-team-card')).backgroundColor === w.getComputedStyle(w.document.querySelector('#layout > .card:not(#stock-card):not(#ov-news-card)')).backgroundColor);
      report('Fotball: tabell med 14 lag og klubbkonto', w.document.querySelectorAll('#football-main .league-table tbody tr').length === 14 &&
        w.document.querySelectorAll('#football-main .league-table tr.me').length === 1 && !!w.document.querySelector('#football-eco [data-act="football:deposit"]'),
        text(w, 'football-summary'));
      report('Fotball: laget – budsjett, trener, anlegg og salg', !w.document.getElementById('football-team-card').hidden &&
        !!w.document.querySelector('#football-team [data-fbudget]') && !!w.document.querySelector('#football-team [data-act="football:fire"]') &&
        w.document.querySelectorAll('#football-fac .mega-tile').length === 4 && !!w.document.querySelector('#football-eco [data-act="football:sell"]'));
      // Fase 35: nøkkeltall, resultattavle, kampprogram, faner i kortet, stadion, sponsorer og økonomi
      report('Fotball 35: fire nøkkeltall og resultattavle', w.document.querySelectorAll('#football-kpis .kpi-card').length === 4 &&
        !!w.document.querySelector('#football-board .fb-board .fb-score'), text(w, 'football-board'));
      report('Fotball 35: kampprogrammet', !!w.document.querySelector('#football-main .fb-fixtures li'));
      report('Fotball 35: stadion som bilde med tribunestolpe', !!w.document.querySelector('#football-fac svg.fb-stadium') &&
        w.document.querySelectorAll('#football-fac .fb-stand-bar .seg').length === 3);
      w.document.querySelector('[data-fac-pick="training"]').click();
      report('Fotball 35: ruta for treningsanlegget viser byggeknappen', !!w.document.querySelector('#football-fac .fb-fac-detail [data-act="football:facility"][data-arg="training"]'),
        text(w, 'football-fac').slice(0, 120));
      report('Fotball 35: navnerett, draktreklame og supporterklubb', !!w.document.querySelector('#football-spons [data-fnaming]') &&
        !!w.document.querySelector('#football-spons [data-fshirt]') && !!w.document.querySelector('#football-spons [data-act="football:supporters"]'));
      report('Fotball 35: inntekter og kostnader som stolper', w.document.querySelectorAll('#football-eco .fb-flow-row').length >= 3);
      w.document.querySelector('[data-pane-btn="fb-pane-fac"]').click();
      report('Fotball 35: fanene i kortet bytter innhold', !w.document.getElementById('fb-pane-fac').hidden && w.document.getElementById('fb-pane-team').hidden);
      w.document.querySelector('[data-pane-btn="fb-pane-team"]').click();
      // Kampdag: en kamp i dag vises på tavla med mål og minutter
      fbs.football.lastMatch = { day: fbs.day, kind: 'Serien', opp: 'Testby IL', home: true, gf: 2, ga: 1, res: 'V', derby: true, pens: false, crowd: 900,
        goals: [{ min: 12, mine: true, who: 'Ola' }, { min: 40, mine: false }, { min: 77, mine: true, who: 'Per' }] };
      w.UIPersonal.render(fbs);
      var brd = w.document.querySelector('#football-board .fb-board');
      report('Fotball 35: kampdag på tavla (derby)', !!brd && brd.classList.contains('derby') && /Derby/.test(brd.textContent), brd ? brd.textContent.slice(0, 80) : 'mangler');
      w.UIGroup.render(fbs);
      report('Fotball 35: klubben i verdikjeden i Konsern', w.document.querySelectorAll('#chains .fb-chain').length === 2);
      w.UI.render(fbs);   // undermenyen oppdateres av UI.render
      var fbChip = w.document.querySelector('[data-subnav="football-team-card"]');
      report('Fotball: begge kortene i undermenyen', !!w.document.querySelector('[data-subnav="football-card"]') && !!fbChip && !fbChip.hidden);
      // Fase 34: farlige handlinger ligger bak «⋯», og menyen holder seg åpen når kortet tegnes på nytt
      var fbMenu = w.document.querySelector('#football-team details.more-menu');
      report('Fotball: «Spark» ligger i «⋯»-menyen', !!fbMenu && !!fbMenu.querySelector('[data-act="football:fire"]'));
      if (fbMenu) {
        fbMenu.querySelector('summary').click();
        w.UI.render(fbs);
        var fbMenu2 = w.document.querySelector('#football-team details.more-menu');
        report('«⋯»-menyen er åpen etter ny tegning', !!fbMenu2 && fbMenu2.open);
        w.document.querySelector('.brand').click();
        report('«⋯»-menyen lukkes ved klikk utenfor', !w.document.querySelector('details.more-menu[open]'));
      }
      // Fase 34: formen som prikker
      var dots = w.document.querySelectorAll('#football-main .form-dot');
      report('Fotball: formen vises som prikker', dots.length >= 1 && dots.length <= 5 &&
        Array.prototype.every.call(dots, function (d) { return /form-[vut]/.test(d.className); }), dots.length + ' prikker');
      // Fase 57: trygge overganger og tydelige tall
      var g57 = w.Engine.newGame('kaffebar', 'Ball AS', 'Bo Ball');
      w.Engine.ensureFields(g57);
      g57.personalWealth = 5e7; g57.day = 5;
      w.Football.buy(g57, 'sentrum');
      var c57 = g57.football;
      c57.stars.push({ id: 7001, name: 'Testa Stjerne', boost: 4, wage: 20000, age: 25, retire: 33, goals: 0 });
      w.UIPersonal.render(g57);
      report('Fase 57: markedet er fylt når klubben kjøpes i vinduet', w.document.querySelectorAll('#football-team [data-act="football:buyStar"]').length === c57.market.length &&
        c57.market.length > 0 && !/Ingen spillere/.test(text(w, 'football-team')), c57.market.length + ' spillere');
      report('Fase 57: lagstyrken viser «mål», ikke «mot»', /mål \d+/.test(text(w, 'football-kpis')) && !/mot \d+/.test(text(w, 'football-kpis')), text(w, 'football-kpis'));
      report('Fase 57: lagstyrken som liten oversikt', w.document.querySelectorAll('#football-team .fb-str-parts li').length >= 3 &&
        !!w.document.querySelector('#football-team .fb-str-parts li.sum') && /nærmer seg målet uke for uke/.test(text(w, 'football-team')));
      var fx57 = w.document.querySelector('#football-main .fb-fx-str');
      report('Fase 57: kampprogrammet viser «styrke N» med farge', !!fx57 && /^styrke \d+$/.test(fx57.textContent) && /good|bad|muted/.test(fx57.className), fx57 ? fx57.textContent : 'mangler');
      var sell57 = w.document.querySelector('#football-team [data-act="football:sellStar"]');
      sell57.click();
      var conf57 = w.document.getElementById('confirm');
      report('Fase 57: salg av stjerne spør først', !conf57.classList.contains('hidden') && /Testa Stjerne/.test(text(w, 'confirm-text')), text(w, 'confirm-text'));
      w.document.getElementById('confirm-cancel').click();
      report('Fase 57: «Avbryt» lar spilleren bli', conf57.classList.contains('hidden') && c57.stars.length === 1);
      c57.account = 0;
      w.UIPersonal.render(g57);
      var buy57 = w.document.querySelector('#football-team [data-act="football:buyStar"]');
      report('Fase 57: grå kjøpsknapp sier hvorfor', buy57.disabled && /For lite på klubbkontoen/.test(buy57.title) &&
        !!w.document.querySelector('#football-team .fb-why.bad'), buy57.title);
      c57.fans = 50000; c57.account = 1e8;
      w.UIPersonal.render(g57);
      w.document.querySelector('[data-fac-pick="stadium"]').click();
      report('Fase 57: stadion viser hva neste trinn gir', /Neste trinn gir rundt .+ mer per hjemmekamp\. Med konsertene .+ betaler trinnet seg på ca\. \d+ måneder/.test(text(w, 'football-fac')), text(w, 'football-fac').slice(0, 200));
      // Fase 131: nytt stadion
      report('Fase 131: før det gamle er fullt utbygd står bare en linje om nytt stadion', /Nytt stadion: når det gamle er fullt utbygd/.test(text(w, 'fb-arena-later')) &&
        !w.document.querySelector('#football-fac [data-act="football:arena"]'), text(w, 'fb-arena'));
      var lv131 = w.Config.football.stadium.levels, st131 = c57.stadium, acc131 = c57.account;
      c57.stadium = lv131; c57.account = 5e8;
      w.UIPersonal.render(g57);
      var ab131 = w.document.querySelectorAll('#football-fac [data-act="football:arena"]');
      var b40 = w.document.getElementById('fb-arena-40000'), b60 = w.document.getElementById('fb-arena-60000');
      report('Fase 131: tre størrelser, og den du ikke har råd til er grå og sier hvorfor', ab131.length === 3 && b40 && !b40.disabled && b60 && b60.disabled &&
        /Mangler/.test(b60.title) && /Mangler/.test(text(w, 'fb-arena-size-60000')) && /betaler seg på|Gir ikke mer/.test(text(w, 'fb-arena-size-40000')), text(w, 'fb-arena').slice(0, 240));
      w.localStorage.setItem('konglomerat-test-answer', 'no');
      w.__lastQuestion = '';
      b40.click();
      w.localStorage.removeItem('konglomerat-test-answer');
      report('Fase 131: «Bygg» spør først', /40.000 plasser/.test((w.__lastQuestion || '').replace(/\s/g, ' ')) && !c57.arenaBuild, w.__lastQuestion);
      w.Football.buildArena(g57, 40000);
      w.UIPersonal.render(g57);
      report('Fase 131: mens det bygges står fremdriften', /40.000 plasser/.test(text(w, 'fb-arena-build').replace(/\s/g, ' ')) && /Kampene spilles på det gamle/.test(text(w, 'fb-arena-build')),
        text(w, 'fb-arena-build'));
      c57.arenaBuild.done = g57.day;
      w.Engine.tick(g57); g57.decisions = [];
      w.UIPersonal.render(g57);
      var tile131 = w.document.querySelector('[data-fac-pick="stadium"]');
      report('Fase 131: ferdig – ruta sier «Nytt stadion» og bildet har plassene', !!c57.arena && /Nytt stadion/.test(tile131.textContent) &&
        /nytt stadion/.test(w.document.querySelector('#football-fac svg.fb-stadium').getAttribute('aria-label')) && !w.document.querySelector('#football-fac [data-act="football:arena"]'),
        tile131.textContent);
      c57.arena = null; c57.arenaBuild = null; c57.stadium = st131; c57.account = acc131;
      w.UIPersonal.render(g57);
      // Fase 132: sluttspill i Europa, motstand etter dominans og klubbrekorder
      var eu132 = c57.season.europe, boost132 = c57.season.boost;
      c57.season.europe = { played: 6, pts: 14, results: [], ko: { round: 1, out: false, won: false, results: [] } };
      c57.season.boost = 4;
      w.Football.recordsAfterMatch(g57, 'V', 2, 0, 'Alfa', 'Serien'); w.Football.recordsAfterMatch(g57, 'V', 2, 0, 'Beta', 'Serien');
      w.Football.recordsAfterMatch(g57, 'V', 5, 0, 'Gamma IL', 'Serien');
      w.UIPersonal.render(g57);
      var main132 = text(w, 'football-main');
      report('Fase 132: Europa-linja viser sluttspillet', /videre til semifinale \(gruppa: 14 poeng\)/.test(main132), main132.slice(0, 300));
      report('Fase 132: motstanderne som har rustet seg, står i oversikten', /\+4 lagstyrke etter flere gull på rad/.test(main132));
      var rec132 = w.document.getElementById('fb-records');
      report('Fase 132: klubbrekordene står bak «Klubbrekorder»', !!rec132 && rec132.tagName === 'DETAILS' && /Lengste seiersrekke/.test(rec132.textContent) && /5–0 mot Gamma IL/.test(rec132.textContent),
        rec132 ? rec132.textContent : 'mangler');
      c57.season.europe.ko.won = true; c57.season.europe.ko.round = 3;
      w.UIPersonal.render(g57);
      report('Fase 132: vunnet Europa', /Vant Europa!/.test(text(w, 'football-main')));
      var fx132 = w.Football.fixtures; c57.season.europe = eu132; c57.season.boost = boost132; delete c57.records; c57.winRun = 0; w.Football.ensure(g57);
      w.UIPersonal.render(g57);
      // Fase 133: full tropp og bytte, draktreklame sortert, trofeene samlet
      var keep133 = { stars: c57.stars, market: c57.market, day: g57.day, account: c57.account, trophies: c57.trophies, marketMonth: c57.marketMonth };
      c57.stars = []; for (var i133 = 0; i133 < 5; i133++) c57.stars.push({ id: 9100 + i133, name: 'Spiller ' + i133, boost: 3 + i133, wage: 1000, age: 26, retire: 34, value: 400000 });
      g57.day = 1; c57.account = 1e8;
      var cal133 = w.Engine.calendar(g57.day); c57.marketMonth = cal133.year * 12 + cal133.month;
      c57.market = [{ id: 9201, name: 'Ole Lien', boost: 6, price: 800000, wage: 30000, age: 24, retire: 34 }, { id: 9202, name: 'Per Svak', boost: 2, price: 200000, wage: 5000, age: 30, retire: 34 }];
      w.UIPersonal.render(g57);
      var team133 = w.document.getElementById('football-team');
      report('Fase 133: «Full tropp» står én gang', team133.textContent.split('Full tropp').length - 1 === 1 && !!w.document.getElementById('fb-full'), text(w, 'fb-full'));
      report('Fase 133: tilbudet viser hvem det erstatter', /Bytt ut Spiller 0 \(\+3\) med Ole Lien \(\+6\): \+3 lagstyrke/.test(text(w, 'fb-offer-9201')) &&
        /svakere enn den du har/.test(text(w, 'fb-offer-9202')) && !!w.document.getElementById('fb-swap-9201') && !w.document.getElementById('fb-swap-9201').disabled, text(w, 'fb-offer-9201'));
      w.localStorage.setItem('konglomerat-test-answer', 'no'); w.__lastQuestion = '';
      w.document.getElementById('fb-swap-9201').click();
      w.localStorage.removeItem('konglomerat-test-answer');
      report('Fase 133: byttet spør først og selger ingen ved «Avbryt»', /Selge Spiller 0 for .+ og kjøpe Ole Lien/.test(w.__lastQuestion || '') && c57.stars.length === 5, w.__lastQuestion);
      w.UIKit.showPane && w.UIKit.showPane('fb-pane-spons');
      var shirt133 = w.document.querySelector('#fb-shirt select[data-fshirt]');
      var opts133 = shirt133 ? Array.prototype.slice.call(shirt133.options, 1).map(function (o) { return o.textContent; }) : [];
      var gains133 = w.Football.sponsorOptions(g57, 1).map(function (o) { return o.gain; });
      report('Fase 133: draktreklamen er sortert etter gevinst med beløpet i lista', opts133.length === gains133.length && gains133.every(function (g, i) { return i === 0 || gains133[i - 1] >= g; }) &&
        (gains133[0] <= 0 || /\/mnd/.test(opts133[0])), opts133.slice(0, 3).join(' | '));
      c57.trophies = [{ name: 'Seriemester', year: 3, div: 4 }, { name: 'Seriemester', year: 4, div: 4 }, { name: 'Cupmester', year: 4, div: 4 }];
      w.UIPersonal.render(g57);
      var tro133 = w.document.getElementById('fb-trophies');
      report('Fase 133: trofeene samlet med antall og hele lista bak «Vis alle»', /Seriemester ×2, Cupmester/.test(text(w, 'football-main')) && !!tro133 &&
        /Vis alle 3 trofeer/.test(tro133.querySelector('summary').textContent) && /År 4/.test(tro133.textContent), tro133 ? tro133.textContent : text(w, 'football-main').slice(0, 200));
      c57.stars = keep133.stars; c57.market = keep133.market; g57.day = keep133.day; c57.account = keep133.account; c57.trophies = keep133.trophies; c57.marketMonth = keep133.marketMonth;
      w.UIPersonal.render(g57);
      g57.day = 120; c57.market = [];   // april: vinduet er stengt (tick tømmer markedet), mandag før cupens første runde
      w.UIPersonal.render(g57);
      var brd57 = w.document.querySelector('#football-board .fb-board');
      report('Fase 57: cupkamp før trekningen har «?» og runden over', /Cupen, 1\. runde/.test(brd57.querySelector('.fb-board-head').textContent) &&
        brd57.querySelector('.fb-team.away').textContent === '?', brd57.textContent.slice(0, 100));
      report('Fase 57: vinduet stengt – salgsknappen er grå og sier hvorfor', (function () {
        var b = w.document.querySelector('#football-team [data-act="football:sellStar"]');
        return !!b && b.disabled && /stengt.*juli/.test(b.title) && /Nye spillere kommer i juli/.test(text(w, 'football-team'));
      })(), text(w, 'football-team').slice(-200));
      w.UIPersonal.render(fbs);
      // Fase 34: underfaner i Privat (skjules med CSS, så sjekk at elementet faktisk tegnes)
      var shown = function (id) { var n = w.document.getElementById(id); return !!n && !!n.offsetParent; };
      w.document.querySelector('[data-psub-btn="penger"]').click();
      report('Privat: «Penger» viser investeringene og skjuler Deg', shown('investments') && !shown('person'));
      w.document.querySelector('[data-psub-btn="klubb"]').click();
      report('Privat: «Klubben» viser fotballklubben', shown('football-main') && !shown('investments'));
      w.document.querySelector('[data-psub-btn="engasjement"]').click();
      report('Privat: «Veldedighet» skjuler fotballklubben', !shown('football-main'));
      w.document.querySelector('[data-psub-btn="liv"]').click();
      report('Privat: «Liv og familie» viser Deg', shown('person'));
      // Fase 34: lange forklaringer viser første setning, resten bak «Mer»
      var hintBtn = w.document.querySelector('#layout .hint .hint-toggle');
      report('Lange forklaringer er brettet sammen', !!hintBtn && hintBtn.parentElement.querySelector('.hint-rest').hidden);
      if (hintBtn) {
        hintBtn.click();
        report('«Mer» viser resten av forklaringen', !hintBtn.parentElement.querySelector('.hint-rest').hidden && hintBtn.textContent === 'Mindre');
        hintBtn.click();
      }

      // Fase 36: tilfredshet, patenter, spin-off/fusjon, valutasikring, samfunnsrolle, rekorder, memoarer og den samlede fanen
      var g36 = w.Engine.newGame('kaffebar', 'Fase36 AS', 'Siri Test');
      w.Engine.ensureFields(g36);
      g36.money = 5e8; g36.personalWealth = 5e7;
      Object.keys(g36.ui.unlocked).forEach(function (k) { g36.ui.unlocked[k] = 1; });
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (k) { g36.ui.unlocked[k] = 1; });
      w.Group.establish(g36, 'kaffebar', 'sverige');
      w.Group.establish(g36, 'kaffebar', 'sverige');
      g36.subsidiaries.forEach(function (x) { x.level = 6; x.lastMonthProfit = 100000; });
      g36.subsidiaries[1].level = 3;
      g36.research.done[w.Config.products.kaffebar[0].id] = 1;
      for (var d36 = 0; d36 < 10; d36++) { w.Engine.tick(g36); g36.decisions = []; g36.money = 5e8; }
      w.UI.showTab('marked');
      w.UI.render(g36, 0);
      report('Fase 36: kundetilfredshet med måler og deler', !!w.document.querySelector('#satisfaction .sat-meter') &&
        w.document.querySelectorAll('#satisfaction .sat-parts li').length === 5 && /av 100/.test(text(w, 'satisfaction-summary')), text(w, 'satisfaction-summary'));
      w.UI.showTab('konsern'); w.UIGroup.showSub('konsern');
      w.UI.render(g36, 0);
      // Fase 66: knappene står på siden for selskapet (før: «⋯»-menyen på raden)
      var mp36 = g36.subsidiaries.find(function (x) { return w.Group.mergePartners(g36, x).length; }) || g36.subsidiaries[0];
      w.document.querySelector('#subsidiaries [data-action="sub-open"][data-id="' + mp36.id + '"]').click();
      report('Fase 36: børsnotering og fusjon på siden for selskapet', !!w.document.querySelector('#sub-page [data-action="spinoff"]') &&
        !!w.document.querySelector('#sub-page [data-action="merge"]'));
      w.document.querySelector('#sub-page [data-action="sub-close"]').click();
      // Knappene virker på spillet i main.js, så handlingene gjøres rett på kopien her.
      w.Group.spinOff(g36, g36.subsidiaries[0].id);
      w.UI.render(g36, 0);
      report('Fase 36: børsnotert selskap merkes i tabellen', g36.subsidiaries.some(function (x) { return x.listed; }) && /på børs/.test(text(w, 'subsidiaries')));
      w.UIGroup.showSub('vekst');
      w.UI.render(g36, 0);
      report('Fase 36: patentkortet viser det som kan patenteres', !!w.document.querySelector('#patents [data-action="patent-file"]'), text(w, 'patents-summary'));
      // Fase 79: lisens og eksklusiv i kroner, side om side
      var cand79 = w.Patents.candidates(g36)[0];
      report('Fase 79: det som kan patenteres viser også eksklusivt i kroner', /eller \+.*\/mnd eksklusivt/.test(text(w, 'patents')) || !cand79 || cand79.kind === 'space', text(w, 'patents').slice(0, 200));
      if (cand79) { g36.money = Math.max(g36.money, cand79.fee * 2); w.Patents.file(g36, cand79.key); }
      w.UI.render(g36, 0);
      var row79 = w.document.querySelector('#patents .patent-compare');
      report('Fase 79: lisens og eksklusiv står side om side i kroner', !!row79 && /Lisens: \+.*\/mnd/.test(row79.textContent) && /Eksklusivt:/.test(row79.textContent) &&
        row79.querySelectorAll('.pc-opt.on').length === 1 && row79.querySelectorAll('.pc-opt.best').length === 1, row79 ? row79.textContent : 'mangler');
      // Fase 99: velg det beste for alle
      var keep99 = g36.patents.slice(), free99 = Object.keys(w.Config.sectors).filter(function (sc) { return !g36.subsidiaries.some(function (x) { return x.sector === sc; }); })[0];
      g36.patents = keep99.concat([{ key: 'rd:' + free99 + ':9', kind: 'rd', sector: free99, label: 'Test 99', income: 40000, mode: 'eksklusiv', until: g36.day + 3600, earned: 0, filed: g36.day }]);
      w.UI.render(g36, 0);
      var best99 = w.document.getElementById('patent-best');
      report('Fase 99: knappen «Velg det beste for alle» står øverst med summen', !!best99 && /Velg det beste for alle \(\+.+\/mnd\)/.test(best99.textContent) &&
        w.document.querySelector('#patents').firstElementChild.contains(best99), best99 ? best99.textContent : 'mangler');
      report('Fase 99: sammendraget sier hvor mange som står feil og hva det koster', /står på det dårligste valget, og det koster rundt .+ i måneden/.test(text(w, 'patents-summary')), text(w, 'patents-summary'));
      w.Patents.applyBest(g36);
      w.UI.render(g36, 0);
      report('Fase 99: etter byttet er knappen borte', !w.document.getElementById('patent-best') && !/dårligste/.test(text(w, 'patents-summary')), text(w, 'patents-summary'));
      // Fase 122: mange patenter – de viktigste først, resten bak «Vis alle», og grå eksklusiv-knapp når den ikke gir noe
      var many122 = [], sec122 = Object.keys(w.Config.sectors);
      for (var i122 = 0; i122 < 20; i122++) {
        many122.push({ key: 'rd:' + sec122[i122 % sec122.length] + ':' + (20 + i122), kind: 'rd', sector: sec122[i122 % sec122.length], label: 'Patent ' + i122,
          income: 1000 + i122 * 100, mode: 'lisens', until: g36.day + (i122 === 13 ? 100 : 3000), earned: 0, filed: g36.day });
      }
      many122.push({ key: 'p:test122', kind: 'product', label: 'Tomt lager', income: 500, mode: 'lisens', until: g36.day + 3000, earned: 0, filed: g36.day });
      var cmpOrig122 = w.Patents.compare;
      w.Patents.compare = function (st, p) {
        if (p.key !== 'p:test122') return cmpOrig122(st, p);
        return { license: 500, exclusive: 0, best: 'lisens', diff: 500, detail: { profit: 0, customers: 0, room: 'none' }, can: true };
      };
      g36.patents = keep99.concat(many122);
      w.UI.render(g36, 0);
      var rows122 = w.document.querySelectorAll('#patents .patent-compare').length, all122 = w.document.getElementById('patents-all');
      var first122 = w.document.querySelector('#patents .insure-row strong');
      report('Fase 122: patentkortet viser de 6 viktigste og «Vis alle»', rows122 === 6 && !!all122 && /Vis alle \d+ patenter/.test(all122.textContent), rows122 + ' rader');
      report('Fase 122: et patent som snart utløper er blant de viktigste', /Patent 13/.test(text(w, 'patents')) && /Utløper om 100 dager/.test(text(w, 'patents')), first122 ? first122.textContent : '');
      all122.click();
      report('Fase 122: «Vis alle» viser alle patentene', w.document.querySelectorAll('#patents .patent-compare').length === g36.patents.length &&
        /Vis bare de viktigste/.test(w.document.getElementById('patents-all').textContent));
      var ex122 = w.document.querySelector('#patents [data-arg="p:test122"][data-arg2="eksklusiv"]');
      report('Fase 122: eksklusivt er grått når det ikke gir noe, og sammendraget sier hvorfor', !!ex122 && ex122.disabled &&
        /Ett produktpatent gir ingenting eksklusivt nå/.test(text(w, 'patents-summary')) && !/dagens salg, før skatt/.test(text(w, 'patents')), text(w, 'patents-summary'));
      w.document.getElementById('patents-all').click();
      w.Patents.compare = cmpOrig122;
      g36.patents = keep99;
      w.UI.render(g36, 0);
      w.UI.showTab('finans');
      w.UI.render(g36, 0);
      report('Fase 36: valutasikring for Sverige', !w.document.getElementById('hedge-card').hidden && !!w.document.querySelector('#hedges [data-hedge="sverige"]'));
      w.World.hedge(g36, 'sverige');
      w.UI.render(g36, 0);
      report('Fase 36: sikringen vises som aktiv', /Låst til/.test(text(w, 'hedges')) && !!w.document.querySelector('#hedges [data-on="0"]'), text(w, 'hedges').slice(0, 80));
      w.UI.showTab('privat'); w.UIPersonal.showSub('liv');
      w.UI.render(g36, 0);
      report('Fase 36: samfunnsrolle med fire roller', w.document.querySelectorAll('#society .insure-row').length === 4, text(w, 'society-summary'));
      w.UI.showTab('logg');
      w.UI.render(g36, 0);
      var set36 = w.Records.list(g36).filter(function (r) { return r.value; }).length;   // fase 48: tomme rekorder står på én linje
      report('Fase 36: rekordtavla og memoarene', w.document.querySelectorAll('#records .record').length === set36 &&
        (set36 === w.Records.list(g36).length || !!w.document.querySelector('#records .records-empty')) &&
        !!w.document.querySelector('#memoir .memoir-chapter'), text(w, 'memoir-summary'));
      // Den samlede fanen: daglig leder + Konsern åpnet
      w.Manager.hire(g36, Math.random);
      w.UI.showTab('drift');
      w.UI.render(g36, 0);
      var tabBtn = function (t) { return w.document.querySelector('[data-tab-button="' + t + '"]'); };
      report('Fase 36: «Hjemmebedriften» samler Drift, Marked og Ansatte', !!g36.business.manager && tabBtn('marked').hidden && tabBtn('ansatte').hidden &&
        /Hjemmebedriften/.test(tabBtn('drift').textContent) && shown('satisfaction') && w.document.querySelectorAll('.merge-divider:not([hidden])').length === 2,
        tabBtn('drift').textContent);
      w.UI.showTab('marked');
      report('Fase 36: Marked sendes til den samlede fanen', tabBtn('drift').getAttribute('aria-selected') === 'true');
      g36.business.manager = null;
      w.UI.render(g36, 0);
      report('Fase 36: uten daglig leder er fanene tilbake', !tabBtn('marked').hidden && !/Hjemmebedriften/.test(tabBtn('drift').textContent) &&
        !w.document.querySelector('.merge-divider:not([hidden])'));
      w.UI.showTab('drift');

      // Fase 37: romprogrammet som ett bilde
      // Fase 76: flåtelisten, dåpen og flyene på kartet
      var g76 = w.Engine.newGame('kaffebar', 'Flybaren', 'Kari Berg');
      w.Engine.ensureFields(g76);
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (k) { g76.ui.unlocked[k] = 1; });
      g76.money = 3e9; g76.day = 120;
      w.Group.establish(g76, 'kaffebar', 'sverige'); w.Group.establish(g76, 'kaffebar', 'uk');
      w.Airline.start(g76); w.Airline.buyPlane(g76, 'regional'); w.Airline.buyPlane(g76, 'medium');
      w.Airline.openRoute(g76, 'uk', 'regional', 6, 1480); w.Airline.openRoute(g76, 'usa', 'medium', 2, 5030);
      w.Airline.namePlane(g76, g76.airline.planes[0].id, 'Kari Berg');
      w.UI.showTab('konsern'); w.UIGroup.showSub('rom'); w.UI.render(g76, 0);
      // Fase 123: romselskapet og flyselskapet har egen underfane
      var romBtn123 = w.document.querySelector('[data-sub-btn="rom"]'), air123 = w.document.getElementById('airline-card');
      report('Fase 123: underfanen «Rom og fly» viser fly og rom, ikke patentene', !!romBtn123 && /Rom og fly/.test(romBtn123.textContent) &&
        romBtn123.getAttribute('aria-selected') === 'true' && w.getComputedStyle(air123).display !== 'none' &&
        w.getComputedStyle(w.document.getElementById('patents').closest('.card')).display === 'none');
      w.UIGroup.showSub('vekst');
      report('Fase 123: «Børs og vekst» viser ikke fly og rom', w.getComputedStyle(air123).display === 'none' && w.getComputedStyle(w.document.getElementById('space-card')).display === 'none');
      w.UI.goTo('konsern', 'airline-card');
      report('Fase 123: UI.goTo åpner «Rom og fly»', w.document.body.dataset.konsernSub === 'rom' && w.getComputedStyle(air123).display !== 'none', w.document.body.dataset.konsernSub);
      var chip123 = w.document.querySelector('.subnav [data-subnav="airline-card"]');
      report('Fase 123: snarveien til flyselskapet hører til «Rom og fly»', !!chip123 && chip123.dataset.sub === 'rom' && w.getComputedStyle(chip123).display !== 'none');
      if (w.document.activeElement && w.document.activeElement.blur) w.document.activeElement.blur();   // goTo setter fokus i et felt i kortet
      w.UI.render(g76, 0);
      var fl76 = w.document.getElementById('air-fleet-list');
      report('Fase 76: flåtelisten viser navn, registrering og ruten flyet flyr', !!fl76 && /Kari Berg/.test(fl76.textContent) && /LN-[A-Z]{3}/.test(fl76.textContent) && /London/.test(text(w, 'air-plane-' + g76.airline.planes[0].id)),
        fl76 && fl76.textContent.slice(0, 200));
      w.document.getElementById('air-name-' + g76.airline.planes[1].id).click();
      var in76 = w.document.getElementById('air-name-input');
      report('Fase 76: «Døp» åpner et navnefelt med forslag', !!in76 && w.document.querySelectorAll('#air-name-list option').length > 3 && w.document.getElementById('air-fleet-list').open,
        in76 ? w.document.querySelectorAll('#air-name-list option').length : 'mangler');
      w.document.getElementById('air-name-cancel').click();
      report('Fase 76: «Avbryt» lukker navnefeltet', !w.document.getElementById('air-name-input'), '');
      report('Fase 76: dåpen og de første milepælene står på tidslinjen', g76.timeline.list.some(function (e) { return /døpte/.test(e.text); }) && g76.timeline.list.some(function (e) { return e.big && /første rute/.test(e.text); }), '');
      var oldMode76 = w.localStorage.getItem('konglomerat-map-mode');
      w.UIGroup.showSub('konsern');
      var ms76 = w.document.getElementById('map-mode'); ms76.value = 'routes'; ms76.dispatchEvent(new w.Event('change')); w.UI.render(g76, 0);
      var anim76 = w.UISettings.animations(), planes76 = w.document.querySelectorAll('.map .air-plane').length;
      report('Fase 76: små fly langs rutene på kartet (bare med animasjoner)', anim76 ? planes76 >= 2 : planes76 === 0, 'animasjoner ' + anim76 + ', fly ' + planes76);
      ms76.value = oldMode76 || 'profit'; ms76.dispatchEvent(new w.Event('change'));
      if (oldMode76 === null) w.localStorage.removeItem('konglomerat-map-mode'); else w.localStorage.setItem('konglomerat-map-mode', oldMode76);
      // Fase 75: leie, sikring, lavprisselskapet og koblingene
      var g75 = w.Engine.newGame('kaffebar', 'Flybaren', 'Kari Berg');
      w.Engine.ensureFields(g75);
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (k) { g75.ui.unlocked[k] = 1; });
      g75.money = 2e9; g75.day = 181;
      w.Group.establish(g75, 'kaffebar', 'sverige'); w.Group.establish(g75, 'hotell', 'uk');
      w.Airline.start(g75); w.Airline.buyPlane(g75, 'regional'); w.Airline.leasePlane(g75, 'regional');
      w.Airline.openRoute(g75, 'uk', 'regional', 4, 1640);
      g75.airline.routes[0].lcc = { since: g75.day, price: 1150 };
      w.UI.showTab('konsern'); w.UIGroup.showSub('rom'); w.UI.render(g75, 0);
      report('Fase 75: flåten viser egne og leide fly, og kan leie flere', /1 egne, 1 leide/.test(text(w, 'air-fleet-regional')) && !!w.document.getElementById('air-lease-medium'), text(w, 'air-fleet-regional'));
      report('Fase 75: sesongen står i oppsummeringen', /høysesong/.test(text(w, 'airline-summary')), text(w, 'airline-summary'));
      report('Fase 75: lavprisselskapet er merket på ruten', /SkyBudget/.test(text(w, 'air-row-uk')), text(w, 'air-row-uk'));
      report('Fase 75: koblingene til konsernet (hotellet i landet du flyr til)', /1 hotell i landene/.test(text(w, 'air-links')), text(w, 'air-links'));
      w.localStorage.setItem('konglomerat-test-answer', 'no');
      w.document.getElementById('air-hedge').click();
      report('Fase 75: sikring av drivstoff spør først', /Sikre drivstoffprisen/.test(w.__lastQuestion || ''), w.__lastQuestion);
      w.document.getElementById('air-lease-long').click();
      report('Fase 75: leie spør og sier hva leien blir', /Leie et langdistansefly for .+ i måneden\? .*etter to år/.test(w.__lastQuestion || ''), w.__lastQuestion);
      w.localStorage.removeItem('konglomerat-test-answer');
      // Fase 74: flyselskapet
      var g74 = w.Engine.newGame('kaffebar', 'Flybaren', 'Kari Berg');
      w.Engine.ensureFields(g74);
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (k) { g74.ui.unlocked[k] = 1; });
      g74.money = 2e9;
      w.UI.showTab('konsern'); w.UIGroup.showSub('rom'); w.UI.render(g74, 0);
      report('Fase 74: flyselskapet er låst til konsernet er i tre land', w.document.getElementById('air-start').disabled && /minst 3 land/.test(w.document.getElementById('air-start').title));
      w.Group.establish(g74, 'kaffebar', 'sverige'); w.Group.establish(g74, 'kaffebar', 'tyskland');
      w.UI.render(g74, 0);
      w.localStorage.setItem('konglomerat-test-answer', 'no');
      w.document.getElementById('air-start').click();
      report('Fase 74: oppstarten spør først', /Starte .* Air for/.test(w.__lastQuestion || ''), w.__lastQuestion);
      w.Airline.start(g74); w.Airline.buyPlane(g74, 'regional');
      var sg74 = w.Airline.suggest(g74, 'tyskland', 'regional');
      w.Airline.openRoute(g74, 'tyskland', 'regional', sg74.weekly, sg74.price);
      w.Airline.openRoute(g74, 'sverige', 'regional', 6, 3000);
      w.UI.render(g74, 0);
      report('Fase 74: nøkkeltall, flåte og skjema for ny rute', /Belegg/.test(text(w, 'air-kpis')) && !!w.document.getElementById('air-buy-long') && !!w.document.getElementById('air-to') &&
        /passasjerer i uka/.test(text(w, 'air-plan')), text(w, 'air-plan'));
      report('Fase 74: rutetabellen viser belegg, og den dyre ruten er merket', /Berlin/.test(text(w, 'air-row-tyskland')) && w.document.getElementById('air-row-sverige').classList.contains('warn-row'),
        text(w, 'air-row-sverige'));
      // Fase 102: tallene nå, forrige måned under, og ruter som taper ved alle priser
      g74.airline.routes.forEach(function (r) { r.last = { rev: 1, cost: 1, pax: 1, seats: 1, load: 1, profit: -123000 }; });
      g74.airline.last = { rev: 1, cost: 1, fixed: 1, tax: 0, pax: 999, seats: 999, load: 1, profit: -456000, day: g74.day, fuel: 1, planes: 1, routes: 2 };
      w.UI.render(g74, 0);
      var now102 = w.Airline.routesNow(g74), rt102 = g74.airline.routes.find(function (r) { return r.to === 'tyskland'; });
      report('Fase 102: rutetabellen viser belegg nå, og forrige måned under', /forrige mnd 100 %/.test(text(w, 'air-row-tyskland')) &&
        text(w, 'air-row-tyskland').indexOf(Math.round(now102[rt102.id].load * 100) + ' %') >= 0 && /forrige mnd −123/.test(text(w, 'air-row-tyskland')), text(w, 'air-row-tyskland'));
      report('Fase 102: nøkkeltallene er nå, med forrige måned i teksten', /forrige måned 100 %/.test(text(w, 'air-kpis')) && /nå, før skatt/.test(text(w, 'air-kpis')), text(w, 'air-kpis'));
      var fuel102 = g74.airline.fuel;
      g74.airline.fuel = 40;
      w.UI.render(g74, 0);
      report('Fase 102: en rute som taper ved alle priser er merket', /Taper penger ved alle priser: færre avganger, et annet fly eller legg ned/.test(text(w, 'air-loss-tyskland')) &&
        w.document.getElementById('air-row-tyskland').classList.contains('warn-row'), text(w, 'air-row-tyskland'));
      g74.airline.fuel = fuel102;
      w.UI.render(g74, 0);
      // Fase 103: juster alle priser, og bryteren for automatisk pris
      var pa103 = w.document.getElementById('air-price-all'), au103 = w.document.getElementById('air-auto-price');
      report('Fase 103: «Juster alle priser» og bryteren står over rutetabellen', !!pa103 && /Juster alle priser/.test(pa103.textContent) && !!au103 && !au103.checked &&
        !!w.document.querySelector('.air-price-bar + .table-wrap .air-table'), pa103 ? pa103.textContent : 'mangler');
      var prices103 = g74.airline.routes.map(function (r) { return r.price; });
      w.Airline.setAutoPrice(g74, true);
      w.UI.render(g74, 0);
      report('Fase 103: med bryteren på er prisene de beste, og knappen er borte', w.document.getElementById('air-auto-price').checked &&
        !w.document.getElementById('air-price-all') && /Alle prisene er de beste nå/.test(text(w, 'airline')), '');
      w.Airline.setAutoPrice(g74, false);
      g74.airline.routes.forEach(function (r, i) { r.price = prices103[i]; });   // tilbake, så testene etter ser samme ruter
      w.UI.render(g74, 0);
      // Fase 126: fanene i flykortet, den beste nye ruten først og egne kolonner for pris og «⋯»
      var oldPane126 = w.localStorage.getItem('konglomerat-pane-airline-card');
      var tabs126 = w.document.querySelectorAll('#air-tabs [data-pane-btn]');
      w.document.querySelector('#air-tabs [data-pane-btn="air-pane-fleet"]').click();
      var fleetOn126 = !w.document.getElementById('air-pane-fleet').hidden && w.document.getElementById('air-pane-routes').hidden;
      w.UI.render(g74, 0);
      var kept126 = !w.document.getElementById('air-pane-fleet').hidden;
      w.document.querySelector('#air-tabs [data-pane-btn="air-pane-routes"]').click();
      report('Fase 126: flykortet har fanene Ruter, Flåten og Drivstoff, og valget står', tabs126.length === 3 && fleetOn126 && kept126 &&
        !w.document.getElementById('air-pane-routes').hidden && !!w.document.querySelector('#air-pane-fleet #air-buy-long') && !!w.document.querySelector('#air-pane-fuel #air-links'),
        tabs126.length + ' ' + fleetOn126 + ' ' + kept126);
      report('Fase 126: rutetabellen står over skjemaet for ny rute', !!w.document.querySelector('#air-routes-box .air-table') && !!w.document.querySelector('#air-new-box #air-to'));
      var to126 = w.document.getElementById('air-to'), rank126 = w.Airline.rankDestinations(g74);
      var groups126 = Array.prototype.map.call(to126.querySelectorAll('optgroup'), function (g) { return g.label; });
      var far126 = Array.prototype.filter.call(to126.options, function (o) { return o.disabled; });
      report('Fase 126: «Ny rute» velger den beste ruten du kan åpne, og for langt står nederst og grått', to126.value === rank126[0].id && rank126[0].kind === 'open' &&
        groups126[0] === 'Kan åpnes nå' && groups126[groups126.length - 1] === 'For langt for flyene' && far126.length > 0 &&
        far126.every(function (o) { return o.parentNode.label === 'For langt for flyene'; }) && /\/mnd/.test(to126.options[0].textContent),
        to126.value + ' · ' + groups126.join(' | ') + ' · ' + to126.options[0].textContent);
      var row126 = w.document.getElementById('air-row-tyskland');
      report('Fase 126: prisknappen og «⋯» har egne kolonner', !!row126.querySelector('td.air-best') && !!row126.querySelector('td.air-menu details') &&
        w.document.querySelectorAll('.air-table thead th').length === 9, row126 ? row126.textContent.slice(0, 120) : 'mangler');
      if (oldPane126 === null) w.localStorage.removeItem('konglomerat-pane-airline-card'); else w.localStorage.setItem('konglomerat-pane-airline-card', oldPane126);
      // Fase 104: en ny by
      var g104 = w.Engine.newGame('kaffebar', 'Bybaren', 'Kari Berg');
      w.Engine.ensureFields(g104);
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (k) { g104.ui.unlocked[k] = 1; });
      g104.money = 50e9;
      w.UI.showTab('konsern'); w.UIGroup.showSub('vekst'); w.UI.render(g104, 0);
      report('Fase 104: kortet for ny by er skjult tidlig i spillet', w.document.getElementById('newcity-card').hasAttribute('data-gone'));
      w.Config.megaprojects.slice(0, 7).forEach(function (p) { g104.megaprojects[p.id] = 1; });
      w.UI.render(g104, 0);
      report('Fase 104: nær slutten vises kortet med kravet, steder og en grå knapp', !w.document.getElementById('newcity-card').hasAttribute('data-gone') &&
        /Bygg alle megaprosjektene først \(7 av 9\)/.test(text(w, 'newcity-summary')) && w.document.querySelectorAll('#newcity .newcity-site').length === w.Config.newCity.sites.length &&
        w.document.getElementById('newcity-found').disabled, text(w, 'newcity-summary'));
      w.Config.megaprojects.forEach(function (p) { g104.megaprojects[p.id] = 1; });
      w.UI.render(g104, 0);
      w.document.querySelector('[data-action="city-site"][data-arg="orken"]').click();
      w.UI.render(g104, 0);
      report('Fase 104: å velge et sted markerer det, og navnet foreslås', w.document.getElementById('newcity-site-orken').classList.contains('running') &&
        w.document.getElementById('newcity-name').value === 'Berg' + 'stad' && !w.document.getElementById('newcity-found').disabled, w.document.getElementById('newcity-name').value);
      w.localStorage.setItem('konglomerat-test-answer', 'no');
      w.document.getElementById('newcity-found').click();
      report('Fase 104: grunnleggelsen spør først, med prisen for hele byen', /Grunnlegge Bergstad i ørkenen utenfor Dubai\? Første etappe koster .+ og hele byen rundt .+ over/.test(w.__lastQuestion || ''), w.__lastQuestion);
      w.localStorage.removeItem('konglomerat-test-answer');
      w.NewCity.found(g104, 'orken', 'Bergstad');
      w.UI.render(g104, 0);
      report('Fase 104: byen viser etappen, fremdriften og alle etappene', /Bergstad · etappe 1 av 5 · 0 % ferdig/.test(text(w, 'newcity-summary')) &&
        /Planer og tomt/.test(text(w, 'newcity-now')) && w.document.querySelectorAll('#newcity .newcity-stages li').length === 5, text(w, 'newcity-summary'));
      g104.newCity.stage = 1; g104.newCity.waiting = true; g104.money = 1e6;
      w.UI.render(g104, 0);
      report('Fase 104: en etappe som venter på penger sier hva som mangler', /Venter på penger: etappen koster/.test(text(w, 'newcity-now')), text(w, 'newcity-now'));
      // Fase 105: byen lever
      g104.money = 50e9; g104.newCity.waiting = false; g104.newCity.stage = 4; g104.newCity.stageEnd = g104.day; g104.newCity.event = null;
      g104.newCity.history = [1, 2, 3, 4].map(function (i) { return { stage: w.Config.newCity.stages[i - 1].id, day: g104.day, days: 100 }; });
      w.NewCity.tick(g104);
      w.UIGroup.showSub('vekst'); w.UI.render(g104, 0);
      report('Fase 105: den ferdige byen viser leie, innbyggere, kunder og prestisje', !!g104.newCity.done && /Bergstad · 40\s000 innbyggere · .+ i leie i måneden/.test(text(w, 'newcity-summary')) &&
        w.document.querySelectorAll('#newcity-live .kpi-card').length === 4 && /KunderiEmiratene\+8%/.test(text(w, 'newcity-live').replace(/\s+/g, '')), text(w, 'newcity-summary') + ' | ' + text(w, 'newcity-live'));
      report('Fase 105: byen er et stort øyeblikk i tidslinjen', g104.timeline.list.some(function (e) { return e.big && /Bergstad sto ferdig i Emiratene/.test(e.text); }));
      w.UIGroup.showSub('konsern'); w.UI.render(g104, 0);
      var mark105 = w.document.getElementById('map-newcity');
      report('Fase 105: den ferdige byen står på kartet som en stjerne', !!mark105 && mark105.classList.contains('done') && !!mark105.querySelector('polygon') && /Bergstad: 40\s000 innbyggere/.test(mark105.textContent), mark105 && mark105.textContent);
      // Fase 108: flaggskip
      var f108 = w.Group.addSubsidiary(g104, { name: 'Energi Berlin', sector: 'energi', market: 'tyskland' });
      f108.level = 20; g104.money = 50e9;
      w.UI.render(g104, 0);
      var btn108 = w.document.querySelector('#subsidiaries [data-action="upgrade"][data-id="' + f108.id + '"]');
      report('Fase 108: på nivå 20 heter knappen «Flaggskip 1» og har prisen', !!btn108 && /^Flaggskip 1 \(.+\)$/.test(btn108.textContent) && !btn108.disabled && btn108.classList.contains('flagship-btn'), btn108 && btn108.textContent);
      w.Group.upgrade(g104, f108.id); w.Group.upgrade(g104, f108.id);
      w.UI.render(g104, 0);
      var row108 = btn108.closest('tr');
      report('Fase 108: flaggskipet har stjerne og trinn i nivåcellen, og neste trinn på knappen', !!row108.querySelector('.flag-badge') && /20\s*2/.test(row108.children[1].textContent) &&
        /^Flaggskip 3 /.test(btn108.textContent), row108.children[1].textContent + ' | ' + btn108.textContent);
      report('Fase 108: kartet har en stjerne ved landet med flaggskip', !!w.document.querySelector('#world-map [data-market="tyskland"] .flag-star'));
      f108.flagship = w.Config.group.flagship.steps;
      w.UI.render(g104, 0);
      report('Fase 108: på øverste trinn er knappen grå', btn108.disabled && btn108.textContent === 'Høyeste nivå', btn108.textContent);
      g104.subsidiaries = g104.subsidiaries.filter(function (x) { return x !== f108; });
      w.UI.render(g104, 0);
      // Fase 106: Mars som marked
      report('Fase 106: uten kolonien vises ikke Mars på kartet', w.document.getElementById('mars-inset').hidden);
      w.Space.found(g104); g104.space.version = 8; g104.space.voyage = null;
      w.Mars.tick(g104);
      w.UI.render(g104, 0);
      var mi106 = w.document.getElementById('mars-inset');
      report('Fase 106: med kolonien står Mars som et innfelt kart', !mi106.hidden && /Mars/.test(mi106.textContent), mi106.outerHTML.slice(0, 120));
      mi106.click();
      w.UI.render(g104, 0);
      var fits106 = w.document.querySelectorAll('#mars-fits .mars-fit');
      report('Fase 106: landskuffen for Mars viser frakt, risiko og hva som passer', mi106.getAttribute('aria-pressed') === 'true' && /Kolonien på Mars/.test(text(w, 'market-detail')) &&
        /Frakt20 % av omsetningen/.test(text(w, 'market-detail').replace(/\s+(?=\d)/g, '')) && /neste vindu åpner om \d+ dager|vinduet er åpent/i.test(text(w, 'mars-transport')) &&
        fits106.length === Object.keys(w.Config.sectors).length && fits106[0].dataset.sector === 'energi', text(w, 'market-detail').slice(0, 300));
      g104.marketModifiers.mars = { mult: 0.5, days: 12, label: 'Støvstorm', storm: true };
      w.UI.render(g104, 0);
      report('Fase 106: en støvstorm vises på det innfelte kartet og i kuffen', mi106.classList.contains('storm') && /Støvstorm12digjen/.test(text(w, 'market-detail').replace(/\s+/g, '')));
      delete g104.marketModifiers.mars;
      // Fase 107: selskaper på Mars
      w.UI.render(g104, 0);
      report('Fase 107: kuffen for Mars har bestilling med pris, anslag og ventetid', !!w.document.getElementById('mars-establish') &&
        /Bestill for/.test(text(w, 'mars-order')) && /i måneden før skatt .+ framme om \d+ dager/.test(text(w, 'mars-order-note')), text(w, 'mars-order-note'));
      w.Mars.order(g104, 'energi');
      w.UI.render(g104, 0);
      report('Fase 107: bestillingen står under «På vei til Mars»', /Energi \(nytt selskap\) · framme om \d+ dager/.test(text(w, 'mars-orders')), text(w, 'mars-orders'));
      var o107 = w.Mars.orders(g104)[0], d107 = g104.day;
      g104.day = o107.arrive - 1; w.Mars.tick(g104); g104.day += 1; w.Mars.tick(g104);
      w.UI.render(g104, 0);
      report('Fase 107: når raketten er fram, står selskapet i kuffen og i konserntabellen', /nivå 1/.test(text(w, 'mars-subs')) &&
        g104.subsidiaries.some(function (x) { return x.market === 'mars'; }) && /Mars/.test(text(w, 'subsidiaries')), text(w, 'mars-subs'));
      g104.subsidiaries = g104.subsidiaries.filter(function (x) { return x.market !== 'mars'; }); g104.day = d107;
      w.document.querySelector('#world-map [data-market="norge"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
      w.UI.render(g104, 0);
      report('Fase 106: et land på jorda tar kuffen tilbake', mi106.getAttribute('aria-pressed') === 'false' && /Norge/.test(text(w, 'market-detail')), text(w, 'market-detail').slice(0, 80));
      // Et klikk på kartet filtrerer også konserntabellen: tilbake til alle land med «×» (clear-filter).
      var cf106 = w.document.createElement('button'); cf106.dataset.action = 'clear-filter';
      w.document.getElementById('world-map').closest('section').appendChild(cf106); cf106.click(); cf106.remove();
      // Fase 109: kassa og neste store mål i Oversikt, utbytte til deg i Finans
      var mh109 = g104.monthHistory, m109 = g104.money, l109 = g104.stock.listed;
      g104.monthHistory = [];
      for (var i109 = 0; i109 < 14; i109++) g104.monthHistory.push({ month: i109, endDay: (i109 + 1) * 30, revenue: 5e8, cost: 3e8, profit: 2e8, cash: 20e9 + i109 * 1e9, operating: 2e8 });
      g104.money = 30e9; g104.stock.listed = false;
      w.UI.showTab('oversikt'); w.UI.render(g104, 0);
      var titles109 = [].map.call(w.document.querySelectorAll('#ov-goal .ov-goal-list li button'), function (b) { return b.textContent; });
      report('Fase 109: Oversikt viser kassa, veksten siste år og at pengene ligger stille', !w.document.getElementById('ov-goal-card').hidden &&
        /^▲ \+9 mrd\. siste år \(\+43\s%\)$/.test(text(w, 'ov-goal-growth')) && /12 års resultat\. Pengene ligger stille/.test(text(w, 'ov-goal-years')), text(w, 'ov-goal-growth') + ' | ' + text(w, 'ov-goal-years'));
      var next109 = w.document.querySelector('#ov-goal-next [data-ov-tab]');
      report('Fase 109: neste store mål har en knapp, og står ikke en gang til i lista', !!next109 && titles109.length > 0 &&
        titles109.indexOf(w.document.querySelector('#ov-goal-next strong').textContent.replace('Neste store mål: ', '')) < 0, titles109.join(', '));
      report('Fase 109: rådet om kassa står i «Gjør nå» eller i lista', /ligger stille/.test(text(w, 'ov-todo')) || w.Advisor.todo(g104, 10).some(function (x) { return x.topic === 'idle-cash'; }));
      w.UI.showTab('finans'); w.UI.render(g104, 0);
      var od109 = w.document.querySelectorAll('#owner-div [data-owner-div]');
      report('Fase 109: Finans har utbytte til deg med tre beløp', !w.document.getElementById('owner-div').hidden && od109.length === 3 && !od109[0].disabled &&
        /Skatten er 35\s%/.test(text(w, 'owner-div-note')), text(w, 'owner-div-note'));
      g104.stock.listed = true; w.UI.render(g104, 0);
      report('Fase 109: på børs er utbyttet til deg skjult (det går via Børs)', w.document.getElementById('owner-div').hidden);
      g104.monthHistory = mh109; g104.money = m109; g104.stock.listed = l109;
      w.UI.showTab('konsern'); w.UI.render(g104, 0);
      w.UIGroup.showSub('konsern');
      var mm74 = w.document.getElementById('map-mode'), old74 = mm74.value;
      mm74.value = 'routes'; mm74.dispatchEvent(new w.Event('change')); w.UI.render(g74, 0);
      report('Fase 74: kartmodusen «Flyruter» tegner rutene', w.document.querySelectorAll('.air-route').length === 2 && !!w.document.querySelector('.air-route.lv-bad'));
      mm74.value = old74; mm74.dispatchEvent(new w.Event('change'));
      w.localStorage.removeItem('konglomerat-test-answer');
      // Fase 73: konserter på stadion, fotballskole og sesongrapport
      var g73 = w.Engine.newGame('kaffebar', 'Ballbaren', 'Kari Berg');
      w.Engine.ensureFields(g73);
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (k) { g73.ui.unlocked[k] = 1; });
      g73.money = 1e8; g73.personalWealth = 1e8;
      w.Football.buy(g73, 'sentrum'); g73.football.account = 1e7;
      w.Football.setSchool(g73, true);
      for (var d73 = 0; d73 < 330; d73++) { w.Engine.tick(g73, Math.random); while (g73.decisions.length) w.Engine.resolveDecision(g73, g73.decisions[0].id, g73.decisions[0].choices[g73.decisions[0].choices.length - 1].id); }
      w.UI.showTab('privat'); w.UIPersonal.showSub('klubb'); w.UI.render(g73, 0);
      w.UIKit.showPane('fb-pane-spons'); w.UI.render(g73, 0);
      report('Fase 73: fotballskolen står i Sponsorer med antall barn', /Fotballskole, \d+ barn/.test(text(w, 'fb-school')), text(w, 'fb-school'));
      report('Fase 73: stadion forteller hva konsertene gir', /konserter og arrangementer ca\./.test(w.document.querySelector('.fb-fac-detail') ? w.document.querySelector('.fb-fac-detail').textContent : ''));
      report('Fase 73: knapp til sesongrapporten', /Sesongrapport år 1/.test(text(w, 'fb-reports')), text(w, 'fb-reports'));
      w.document.getElementById('fb-reports').click();
      var sr73 = w.document.getElementById('season-report');
      report('Fase 73: sesongrapporten viser plassering, toppscorer og økonomi', !sr73.classList.contains('hidden') && /plass/.test(text(w, 'season-cards')) &&
        /Toppscorer/i.test(text(w, 'season-cards')) && /Økonomi/i.test(text(w, 'season-cards')) && w.document.getElementById('season-month').hidden, text(w, 'season-cards'));
      report('Fase 73: fotballskolen står i sesongrapporten', /barn på fotballskolen/.test(text(w, 'season-notes')), text(w, 'season-notes'));
      w.document.getElementById('season-continue').click();
      report('Fase 73: «Fortsett» lukker sesongrapporten', sr73.classList.contains('hidden') && !w.UIFootball.isReportOpen());
      // Fase 72: refinansiering, obligasjoner, aksjer i rivalene og stiftelsen
      var g72 = w.Engine.newGame('kaffebar', 'Finans AS', 'Kari Berg');
      w.Engine.ensureFields(g72);
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (k) { g72.ui.unlocked[k] = 1; });
      g72.money = 2e7; g72.lastMonthProfit = 1e7; g72.lastMonthOperating = 1e7; g72.personalWealth = 1e8;
      g72.loans.push({ id: 9701, type: 'bank', label: 'Banklån', rate: 0.15, principal: 2e6, remaining: 2e6, payment: 180000, paymentsLeft: 12, nextDueDay: g72.day + 30 });
      w.UI.showTab('finans'); w.UI.render(g72, 0);
      report('Fase 72: «Refinansier» på det dyre lånet', /Refinansier: 15 % → /.test(text(w, 'refinance-9701').replace(/\s/g, ' ')), text(w, 'refinance-9701'));
      report('Fase 72: obligasjonene har knapper med renter per måned', w.document.querySelectorAll('#bonds [data-bond]').length >= 2 && /kredittvurdering/.test(text(w, 'bond-info')));
      w.localStorage.setItem('konglomerat-test-answer', 'no');
      w.document.querySelector('#bonds [data-bond]').click();
      report('Fase 72: obligasjoner spør først', /Selge obligasjoner for/.test(w.__lastQuestion || ''), w.__lastQuestion);
      w.Engine.issueBond(g72, w.Engine.bondOptions(g72)[0].amount);
      w.UI.render(g72, 0);
      report('Fase 72: obligasjonslånet vises med bare renter', /Bare renter hver måned/.test(text(w, 'loans')) && /60 av 60 mnd/.test(text(w, 'loans').replace(/\s/g, ' ')), text(w, 'loans'));
      w.Rivals.ensure(g72); w.Rivals.buyStake(g72, 'tinde', 1e6);
      w.Charity.fund(g72, 4e7, 'utdanning'); w.Charity.setPrize(g72, true); w.Charity.build(g72, 'bibliotek');
      w.UI.showTab('privat'); w.UIPersonal.showSub('penger'); w.UI.render(g72, 0);
      report('Fase 72: aksjene i rivalene vises med styreplass og salg', /styreplass/.test(text(w, 'stake-tinde')) && !!w.document.querySelector('#stake-tinde [data-act="personal:stakeSell"]') &&
        w.document.querySelectorAll('#stake-buy [data-act="personal:stakeBuy"]:not(#stake-max)').length === 4, text(w, 'stakes'));
      // Fase 127: pengene inn og ut, og formuen måned for måned
      var card127 = w.document.getElementById('wallet-card'), port127 = w.document.getElementById('portfolio-card');
      report('Fase 127: «Pengene dine» står først i Penger og viser denne måneden', !!card127 && card127.dataset.sub === 'penger' && w.getComputedStyle(card127).display !== 'none' &&
        (card127.compareDocumentPosition(port127) & 4) && /Denne måneden så langt: inn .*ut/.test(text(w, 'wallet-summary')) &&
        !!w.document.querySelector('#wallet-out [data-cat="investeringer"]') && !!w.document.querySelector('#wallet-out [data-cat="gaver"]') &&
        /Grafen kommer etter to månedsslutter/.test(text(w, 'wallet-chart-note')), text(w, 'wallet-summary'));
      g72.person.salary = 40000;
      w.Wallet.monthEnd(g72); w.Wallet.add(g72, 24000, 'lonn'); w.Wallet.add(g72, 5000, 'honorar'); w.Wallet.spend(g72, 2000, 'familie'); w.Wallet.monthEnd(g72);
      w.UI.render(g72, 0);
      var ins127 = Array.prototype.map.call(w.document.querySelectorAll('#wallet-in li'), function (li) { return li.dataset.cat; });
      report('Fase 127: forrige måned med kildene sortert, og grafen over formuen', /Forrige måned: inn 29 000 kr, ut 2 000 kr, til gode 27 000 kr/.test(text(w, 'wallet-summary').replace(/\s/g, ' ')) &&
        ins127.join(',') === 'lonn,honorar' && /Styrehonorar/.test(text(w, 'wallet-in')) && !w.document.getElementById('wallet-chart').parentNode.hidden &&
        /Siste 2 måneder: formuen/.test(text(w, 'wallet-chart-note')), text(w, 'wallet-summary') + ' · ' + ins127.join(','));
      // Fase 128: veien fra selskapet til privat, beløp som følger formuen, og grå knapper forklart
      report('Fase 128: lønnen og utbyttet står øverst i Penger, med lenker', /Lønn 40 000 kr\/mnd \(24 000 kr etter skatt\)/.test(text(w, 'wallet-salary').replace(/\s/g, ' ')) &&
        !!w.document.querySelector('#wallet-salary [data-wallet-go="salary"]') && /Utbytte til deg som eier blir mulig i Finans/.test(text(w, 'wallet-dividend')),
        text(w, 'wallet-links'));
      w.document.querySelector('#wallet-salary [data-wallet-go="salary"]').click();
      report('Fase 128: «endre i Liv» går til lønnen', w.document.body.dataset.privatSub === 'liv', w.document.body.dataset.privatSub);
      if (w.document.activeElement && w.document.activeElement.blur) w.document.activeElement.blur();
      w.UIPersonal.showSub('penger'); w.UI.render(g72, 0);
      var pw128 = g72.personalWealth, nice128 = w.Charity.nice;
      var fundBtns128 = Array.prototype.filter.call(w.document.querySelectorAll('#investments [data-act="personal:deposit"]'), function (b) { return !b.closest('.more-menu'); });
      var args128 = fundBtns128.map(function (b) { return b.dataset.arg; });
      report('Fase 128: innskuddene følger formuen (1 % og 10 %), med «Alt» og «Eget beløp» synlig', args128.indexOf(String(nice128(pw128 * 0.01))) >= 0 &&
        args128.indexOf(String(nice128(pw128 * 0.1))) >= 0 && args128.indexOf('all') >= 0 &&
        Array.prototype.some.call(w.document.querySelectorAll('#investments [data-iaction="amount-open"]'), function (b) { return !b.closest('.more-menu'); }),
        args128.slice(0, 6).join(','));
      var max128 = w.document.getElementById('stake-max'), dis128 = w.document.querySelectorAll('#stake-buy button[disabled]').length;
      report('Fase 128: «Kjøp opp til 49 %» og grunnen til grå knapper under knappene', !!max128 && /Kjøp opp til 49 %/.test(max128.textContent) &&
        (dis128 === 0 || (w.document.getElementById('stake-why') && text(w, 'stake-why').length > 5)),
        (max128 ? max128.textContent : 'mangler') + ' · ' + dis128 + ' grå · ' + (w.document.getElementById('stake-why') ? text(w, 'stake-why') : ''));
      var keepW128 = g72.personalWealth;
      g72.personalWealth = 20000; w.UI.render(g72, 0);
      report('Fase 128: med lite privat formue står grunnen én gang under knappene', /^For lite i privat formue \(du har 20 000 kr\)\.$/.test(w.document.getElementById('stake-why') ? text(w, 'stake-why').replace(/\s/g, ' ') : ''),
        w.document.getElementById('stake-why') ? text(w, 'stake-why') : 'ingen linje');
      g72.personalWealth = keepW128; w.UI.render(g72, 0);
      w.UIPersonal.showSub('engasjement'); w.UI.render(g72, 0);
      report('Fase 72: stiftelsen har prisen og byggene', /Berg-prisen/.test(text(w, 'foundation-acts')) && /Berg-biblioteket/.test(text(w, 'fbuild-bibliotek')) &&
        /Bygges/.test(text(w, 'fbuild-bibliotek')), text(w, 'foundation-acts'));
      w.localStorage.removeItem('konglomerat-test-answer');
      // Fase 68: tall per sted, svar på anmeldelser, regionkontor og franchise i utlandet
      var g68 = w.Engine.newGame('kaffebar', 'Sted AS', 'Siri Sted');
      w.Engine.ensureFields(g68);
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (k) { g68.ui.unlocked[k] = 1; });
      g68.money = 5e7;
      w.Engine.openOutlet(g68, 'sentrum'); w.Engine.openOutlet(g68, 'forstad');
      g68.monthHistory.push({ month: 1, revenue: 200000, subRevenue: 0, costs: { varer: 60000 } });
      w.Franchise.ensure(g68);
      g68.franchise.list = [1, 2, 3].map(function (i) { return { id: 9900 + i, town: 'By' + i, quality: 1, day: 1, month: 0, total: 0 }; });
      g68.reputation = 70; g68.brand = 30;
      w.Satisfaction.ensure(g68).reviews = [{ day: g68.day, stars: 2, text: 'Tomt.', who: 'Ola N.' }];
      ['norge', 'sverige', 'danmark'].forEach(function (m) { w.Group.establish(g68, 'kaffebar', m); });
      g68.directorCandidates = [{ id: 9801, name: 'Region Sjef', skill: 4, personality: 'lojal', salary: 40000 }];
      w.UI.showTab('drift'); w.UI.render(g68, 0); w.UIKit.showPane('growth-pane'); w.UI.render(g68, 0);
      report('Fase 68: tabellen med tall per sted', w.document.querySelectorAll('#outlet-stats tbody tr').length === 3 &&
        !!w.document.querySelector('#outlet-row-2 [data-outlet="close"]'), text(w, 'outlet-stats'));
      // Knappene går til spillet i main.js (ikke g68): svar nei, og legg ned direkte.
      w.localStorage.setItem('konglomerat-test-answer', 'no');
      w.document.querySelector('#outlet-row-2 [data-outlet="close"]').click();
      report('Fase 68: «Legg ned» spør først', /Legge ned .+ \(forstad\)/.test(w.__lastQuestion || ''), w.__lastQuestion);
      w.Engine.closeOutlet(g68, 2);
      w.UI.render(g68, 0);
      report('Fase 68: tabellen følger med når et sted legges ned', w.document.querySelectorAll('#outlet-stats tbody tr').length === 2);
      report('Fase 68: franchise i utlandet kan selges', !!w.document.querySelector('#franchise #abroad-market') && !!w.document.querySelector('#franchise [data-franchise="abroad"]'));
      w.UI.showTab('marked'); w.UI.render(g68, 0);
      var rb68 = w.document.querySelector('#sat-reply-0 [data-reply="sorry"]');
      report('Fase 68: dårlig anmeldelse har svarknapper', !!rb68 && w.document.querySelectorAll('#sat-reply-0 [data-reply]').length === 3);
      w.Satisfaction.reply(g68, 0, 'sorry');
      w.UI.render(g68, 0);
      report('Fase 68: svaret vises under anmeldelsen', /unnskyldning/.test(text(w, 'satisfaction')) && !w.document.getElementById('sat-reply-0'));
      w.UI.showTab('konsern'); w.UIGroup.showSub('konsern'); w.UI.render(g68, 0);
      var rc68 = w.document.getElementById('regions-card');
      report('Fase 68: regionkontor-kortet vises med Norden', !!rc68 && !rc68.hasAttribute('data-gone') && !!w.document.getElementById('region-who-norden'));
      w.Group.appointRegion(g68, 'norden', 'candidate', 9801);
      w.UI.render(g68, 0);
      report('Fase 68: regiondirektøren står i kortet', /Region Sjef/.test(text(w, 'region-norden')) && w.document.querySelectorAll('#region-norden [data-region-auto]').length === 3);   // fase 114: også «… der du leder selv»
      w.localStorage.removeItem('konglomerat-test-answer');
      var g37 = w.Engine.newGame('kaffebar', 'Rom AS', 'Rut Rom');
      w.Engine.ensureFields(g37);
      g37.money = 5e9;
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (k) { g37.ui.unlocked[k] = 1; });
      g37.space.founded = g37.day; g37.space.version = 4;
      g37.space.parts = { lander: { q: 0.95 }, kapsel: { q: 0.6 }, motor: { daysLeft: 50 } };
      var vx = w.SpaceBiz.state(g37); vx.sats = 6; vx.tourism = 1;
      w.UI.showTab('konsern'); w.UIGroup.showSub('rom');
      w.UI.render(g37, 0);
      var pic = w.document.querySelector('#space-scene svg.program');
      report('Fase 37: ett bilde med måne, satellitter, stasjon og romsenter', !!pic && !!pic.querySelector('.moon') &&
        pic.querySelectorAll('.sats .sat').length === 6 && !!pic.querySelector('.station') && !!pic.querySelector('.center .sign-text'));
      report('Fase 37: måneferden har lander og kapsel, og delene kan trykkes på', !!pic.querySelector('.rk-v5 .k-lander') &&
        !!pic.querySelector('.rk-v5 .k-capsule') && pic.querySelectorAll('[data-space-part]').length >= 4);
      report('Fase 37: kvaliteten synes (lapp og ⚠ på den svake delen)', !!pic.querySelector('[data-space-part="kapsel"] .rk-patch') &&
        !!pic.querySelector('[data-space-part="kapsel"] .rk-warn') && !!pic.querySelector('[data-space-part="lander"] .rk-shine'));
      report('Fase 37: byggeplassen med kran og folk på stillaset', !!pic.querySelector('.site .hook') && pic.querySelectorAll('.site .worker').length >= 1);
      report('Fase 37: delene i en liste ved siden av bildet', w.document.querySelectorAll('#space-scene .space-legend li').length === 4);
      w.document.querySelector('#space-scene .space-legend [data-space-part="kapsel"]').click();
      report('Fase 37: et trykk på delen viser den i listen', w.document.getElementById('space-part-kapsel').classList.contains('flash-target'));
      // Fase 56: delene står én gang (lista ved bildet har knappene), totalen øverst, kø og sammenbrettet bilde
      report('Fase 56: delene står bare i lista ved bildet', w.document.querySelectorAll('#space [id^="space-part-"]').length === 0 &&
        !!w.document.querySelector('#space-scene .space-legend #space-part-kapsel [data-action="space-retest"]'));
      report('Fase 56: totalen for raketten står øverst', /rundt .+ og rundt \d+ dager \(2 deler om gangen\)/.test(text(w, 'space')), (w.document.querySelector('.space-plan') || {}).textContent);
      // Fase 100: komma i satellittlinja, og en ferdig marsrakett får ingen nulltall
      var keep100 = g37.space;   // testen bruker en kopi, så testene etter ser det samme som før
      g37.space = JSON.parse(JSON.stringify(keep100));
      w.SpaceBiz.state(g37).roles = { kom: 1 };
      w.UI.render(g37, 0);
      report('Fase 100: satellittlinja bruker komma', /\+0,4 % for/.test(text(w, 'space-biz')) && !/\d\.\d %/.test(text(w, 'space-biz')), (text(w, 'space-biz').match(/.{20}% for.{10}/) || [''])[0]);
      var v100 = w.Config.space.versions.findIndex(function (x) { return x.id === 'v7'; });
      g37.space.version = v100; g37.space.parts = {};
      w.Config.space.versions[v100].parts.forEach(function (p) { g37.space.parts[p.id] = { q: 0.9 }; });
      g37.space.rocket = { ready: true };
      w.UI.render(g37, 0);
      report('Fase 100: ferdig rakett: «Raketten er klar», og Mars med stor M', /^Igjen av mannskap til Mars: Raketten er klar til oppskyting\.$/.test(text(w, 'space-plan')), text(w, 'space-plan'));
      g37.space = keep100;
      w.UI.render(g37, 0);
      // Fase 67: rakettraden ved delene, og prosenten stemmer med dagene
      var side67 = w.document.querySelector('#space-scene .space-side');
      report('Fase 67: rakettraden står rett under delene ved bildet', !!side67 && !!side67.querySelector('.space-legend + #space-rocket-row') &&
        !w.document.querySelector('#space #space-rocket-row'));
      var p67 = w.Space.current(g37).parts.filter(function (p) { return !g37.space.parts[p.id]; })[0];
      if (p67) {
        g37.space.parts[p67.id] = { daysLeft: p67.days };
        w.UI.render(g37, 0);
        report('Fase 67: 0 % rett etter start', new RegExp('Utvikles 0 % · ' + p67.days + ' d igjen').test(text(w, 'space-part-' + p67.id)), text(w, 'space-part-' + p67.id));
        delete g37.space.parts[p67.id];
        w.UI.render(g37, 0);
      }
      var free56 = w.Config.space.versions[4].parts.filter(function (p) { return !g37.space.parts[p.id]; })[0];
      g37.space.parts.kapsel = { daysLeft: 10, q: 0.6, retest: true };   // to i arbeid: fullt
      w.UI.render(g37, 0);
      report('Fase 56: når ingeniørene er opptatt, kan delen settes i kø', !!free56 &&
        !!w.document.querySelector('#space-part-' + free56.id + ' [data-action="space-queue"]'), free56 && free56.id);
      w.Space.enqueue(g37, free56.id);
      w.UI.render(g37, 0);
      report('Fase 56: delen i kø vises med «Ta ut av køen»', /I kø/.test(text(w, 'space-part-' + free56.id)) &&
        !!w.document.querySelector('#space-part-' + free56.id + ' [data-action="space-unqueue"]'));
      var sceneWas56 = w.localStorage.getItem('konglomerat-space-scene');
      w.document.getElementById('space-scene-toggle').click();
      report('Fase 56: bildet kan brettes sammen', w.document.getElementById('space-scene').classList.contains('pic-off') && /Vis bildet/.test(text(w, 'space-scene-toggle')));
      w.document.getElementById('space-scene-toggle').click();
      report('Fase 56: og vises igjen', !w.document.getElementById('space-scene').classList.contains('pic-off'));
      if (sceneWas56 === null) w.localStorage.removeItem('konglomerat-space-scene'); else w.localStorage.setItem('konglomerat-space-scene', sceneWas56);
      report('Fase 56: forklaringen nevner kolonien på Mars', /kolonien på Mars/.test(w.document.querySelector('#space-card > .hint').textContent));
      var day37 = w.UISpace.scene(g37, { hour: 12 }), night37 = w.UISpace.scene(g37, { hour: 23, aurora: 2 });   // fase 136: nordlyset varierer, så natta tvinges
      report('Fase 37: himmelen følger døgnet og årstiden (nordlys en vinternatt)', day37.classList.contains('sky-day') &&
        night37.classList.contains('sky-night') && night37.classList.contains('season-winter') && !!night37.querySelector('.aurora') && !day37.querySelector('.aurora'));
      // Fase 136: mørk natt, skylaget som silhuett, skjær på snøen og i havet, og styrken per natt
      var n136 = night37.cloneNode(true); w.document.body.appendChild(n136);
      var gf136 = w.getComputedStyle(n136.querySelector('.ground')).filter, vf136 = w.getComputedStyle(n136.querySelector('.center .vab')).filter;
      var wf136 = w.getComputedStyle(n136.querySelector('.center .night-win')).filter;
      var cloud136 = w.getComputedStyle(n136.querySelector('.cloud')).fill, au136 = n136.querySelector('.aurora'), haze136 = n136.querySelector('.haze-g');
      n136.remove();
      report('Fase 136: bakken og byggene er mørke om natta, vinduene lyser', night37.classList.contains('land-night') && !day37.classList.contains('land-night') &&
        /brightness\(0?\.34\)/.test(gf136) && /brightness/.test(vf136) && !/brightness/.test(wf136) && night37.querySelectorAll('.night-win').length > 2, [gf136, vf136, wf136].join(' / '));
      report('Fase 136: nordlyset står bak skylaget, som er mørkt', au136 && haze136 && (au136.compareDocumentPosition(haze136) & 4) && /rgb\(5, 7, 13\)/.test(cloud136), cloud136);
      report('Fase 136: skjær på snøen og refleks i havet', !!night37.querySelector('.aurora-glow') && !!night37.querySelector('.aurora-sea') && !day37.querySelector('.aurora-glow'));
      var lv136 = {}; for (var d136 = 1; d136 <= 360; d136++) { var mo136 = w.Engine.calendar(d136).month, l136 = w.UISpace.auroraLevel(d136, mo136); lv136[mo136 + ':' + l136] = (lv136[mo136 + ':' + l136] || 0) + 1; }
      var red136 = w.UISpace.scene(g37, { hour: 2, aurora: 3 });
      report('Fase 136: noen netter uten, sjelden rødt, og nordlys i oktober og mars men ikke om sommeren', lv136['0:0'] > 0 && lv136['0:3'] > 0 && lv136['0:3'] < 6 &&
        (lv136['9:1'] || lv136['9:2']) && (lv136['2:1'] || lv136['2:2']) && !lv136['6:1'] && !lv136['6:2'] && !!red136.querySelector('.aurora.red .a3'), JSON.stringify(lv136));
      // Fase 137: sola går over himmelen og er rød i skumringen, solsiden på raketten, og månen har fase og bane
      var s137m = w.UISpace.scene(g37, { hour: 8 }), s137e = w.UISpace.scene(g37, { hour: 20 }), s137n = w.UISpace.scene(g37, { hour: 2, aurora: 0 });
      var sunM = s137m.querySelector('.sun'), sunE = s137e.querySelector('.sun');
      report('Fase 137: sola står i øst om morgenen, i vest om kvelden, lav og rød i skumringen, og er borte om natta', !!sunM && !!sunE && !s137n.querySelector('.sun') &&
        +sunM.getAttribute('cx') > 214 && +sunE.getAttribute('cx') < 214 && s137e.querySelector('.sun-g').classList.contains('low') && !s137m.querySelector('.sun-g').classList.contains('low') &&
        s137m.classList.contains('sun-right') && s137e.classList.contains('sun-left') && s137e.classList.contains('sun-low'), [sunM && sunM.getAttribute('cx'), sunE && sunE.getAttribute('cx')].join(' / '));
      var rim137 = s137m.cloneNode(true); w.document.body.appendChild(rim137);
      var rimF137 = rim137.querySelector('.rk') ? w.getComputedStyle(rim137.querySelector('.rk')).filter : 'ingen rakett';
      rim137.remove();
      report('Fase 137: raketten har lys kant på solsiden', /drop-shadow/.test(rimF137) && /1\.2px 0px 0px/.test(rimF137), rimF137);
      var ph137 = [0, 7, 15, 22].map(function (d) { return w.UISpace.moonPhase(g37.day + d); });
      var m1 = w.UISpace.moonAt(20, 0.5), m2 = w.UISpace.moonAt(0, 0.5), m3 = w.UISpace.moonAt(4, 0.5);
      var dayKeep137 = g37.day, paths137 = {};
      [0, 7, 15].forEach(function (d) { g37.day = dayKeep137 + d; paths137[d] = w.UISpace.scene(g37, { hour: 23, aurora: 0 }).querySelector('.moon').getAttribute('d'); });
      g37.day = dayKeep137;
      report('Fase 137: månen skifter fase med spilldagen og flytter seg over himmelen', new Set(ph137.map(function (p) { return Math.round(p * 20); })).size === 4 &&
        paths137[0] !== paths137[7] && paths137[7] !== paths137[15] && m1.x > m2.x && m2.x > m3.x && m2.y < m1.y && m2.y < m3.y &&
        /^Månen: /.test(s137n.querySelector('.moon-g title').textContent), JSON.stringify([m1, m2, m3]) + ' ' + s137n.querySelector('.moon-g title').textContent);
      // Fase 138: utsnittet følger raketten, stasjonen er mindre enn månen, og navnet forkortes
      var US = w.UISpace, z1 = US.zoomFor('v1'), z8 = US.zoomFor('v8');
      var ver138 = g37.space.version; g37.space.version = 0;
      var zs138 = US.scene(g37, { hour: 12 }), nearT138 = zs138.querySelector('.near.ground-g'), moonF138 = zs138.querySelector('.moon-g');
      g37.space.version = ver138;
      report('Fase 138: små raketter forstørres, store vises hele', z1.s < 0.85 && z8.s === 1 && !!nearT138 && /scale\(1\.2/.test(nearT138.getAttribute('transform') || '') &&
        moonF138.parentNode === zs138 && zs138.classList.contains('zoomed'), [z1.s, z8.s, nearT138 && nearT138.getAttribute('transform')].join(' / '));
      var stTest138 = w.document.createElementNS('http://www.w3.org/2000/svg', 'svg'); w.document.body.appendChild(stTest138);
      g37.space.version = 7; var big138 = US.scene(g37, { hour: 12 }); g37.space.version = ver138;
      w.document.body.appendChild(big138);
      var stW138 = big138.querySelector('.station') ? big138.querySelector('.station').getBBox().width * (+(/scale\(([\d.]+)\)/.exec(big138.querySelector('.station').getAttribute('transform')) || [0, 1])[1]) : 0;
      var moonW138 = big138.querySelector('.moon-dark').getBBox().width;
      big138.remove(); stTest138.remove();
      report('Fase 138: romstasjonen er mindre enn månen', stW138 > 0 && stW138 < moonW138, Math.round(stW138) + ' mot ' + Math.round(moonW138));
      report('Fase 138: navnet forkortes med forbokstaver når det ikke får plass', US.shortName('Rom AS', 4) === 'RAS' && US.shortName('Rom AS', 10) === 'ROM AS' &&
        US.shortName('Test Romfart', 5) === 'TR' && US.shortName('Nordisk Romfart ASA', 8) === 'NRASA' && !/…/.test(US.shortName('Romfartsselskapet', 6)));
      // Fase 139: gardiner med fargeovergang, stråler med uskarphet, animasjon bare når den er på, og dempede stjerner
      var au139 = [1, 2, 3].map(function (a) { return US.scene(g37, { hour: 23, aurora: a }); });
      var rays139 = au139.map(function (x) { return +x.querySelector('.aurora').dataset.rays; });
      var a3 = au139[2], grad139 = a3.querySelector('linearGradient.au-grad'), band139 = a3.querySelector('.au-band');
      report('Fase 139: gardinen har fargeovergang i høyden og 30–60 stråler med uskarphet', rays139[0] >= 30 && rays139[2] <= 60 && rays139[0] < rays139[2] &&
        !!grad139 && grad139.querySelectorAll('stop').length === 4 && /url\(#/.test(band139.getAttribute('fill')) && !!a3.querySelector('filter feGaussianBlur') &&
        /url\(#/.test(a3.querySelector('.au-rays').getAttribute('filter')) && grad139.classList.contains('red'), rays139.join(','));
      w.document.body.appendChild(a3);
      var noAnim139 = w.document.body.classList.contains('no-anim');
      w.document.body.classList.remove('no-anim');
      var rayA = w.getComputedStyle(a3.querySelector('.au-ray')).animationName, curA = w.getComputedStyle(a3.querySelector('.curtain')).animationName, flA = w.getComputedStyle(a3.querySelector('.aurora')).animationName;
      var delays139 = new Set(Array.prototype.map.call(a3.querySelectorAll('.au-ray'), function (r) { return r.style.animationDelay; })).size;
      w.document.body.classList.add('no-anim');
      var off139 = w.getComputedStyle(a3.querySelector('.au-ray')).animationName + w.getComputedStyle(a3.querySelector('.aurora')).animationName;
      if (!noAnim139) w.document.body.classList.remove('no-anim');
      var dim139 = a3.querySelector('.star.behind-au'), dimOp139 = dim139 ? +w.getComputedStyle(dim139).opacity : 1;
      a3.remove();
      report('Fase 139: strålene blinker hver for seg, gardinen bølger og blusser opp, og alt står stille uten animasjoner', rayA === 'sp-ray' && curA === 'sp-aurora' && flA === 'sp-flare' &&
        delays139 > 3 && off139 === 'nonenone', [rayA, curA, flA, delays139, off139].join(' / '));
      report('Fase 139: stjernene bak et sterkt nordlys dempes', !!dim139 && dimOp139 <= 0.3 && !au139[0].querySelector('.star.behind-au') && a3.classList.contains('au-strong'), String(dimOp139));
      // Fase 143: krisemusikk bare ved ekte fare, prøvelyd og demping
      var mf143 = w.UISound.moodFor, base143 = function (o) { return Object.assign({ gameOver: false, money: 5000, day: 100, bills: [], modifiers: [], lastMonthProfit: 0, monthHistory: [] }, o); };
      var small143 = mf143(base143({ bills: [{ id: 1, amount: 50, dueDay: 98, overdue: true }] }));
      var near143 = mf143(base143({ bills: [{ id: 1, amount: 50, dueDay: 100 - (w.Config.graceDays - w.UISound.DANGER_DAYS), overdue: true }] }));
      var neg143 = mf143(base143({ money: -10 })), crisis143 = mf143(base143({ modifiers: [{ label: 'Finanskrise', demandMult: 0.75, days: 30 }] }));
      report('Fase 143: én fersk forfalt regning gir ikke krisemusikk, men konkursfare, minus på konto og en ekte krise gjør det',
        small143 === 'calm' && near143 === 'tense' && neg143 === 'tense' && crisis143 === 'tense', [small143, near143, neg143, crisis143].join(' '));
      report('Fase 143: prøvelyden ved volumet er en egen, lengre lyd', typeof w.UISound.SOUNDS.preview === 'function');
      var hl143 = w.UISettings.hushLevel;
      report('Fase 143: musikken er stille når fanen er skjult, og bare dempet på pause når det er valgt', hl143(false, true) === 0 && hl143(false, false) === 1 &&
        (w.document.getElementById('music-pause').checked ? hl143(true, false) < 1 : hl143(true, false) === 1));
      var ss143 = w.document.getElementById('start-sound');
      report('Fase 143: startskjermen har valget «Lyd og musikk»', !!ss143 && ss143.type === 'checkbox' && /Lyd og musikk/.test(ss143.closest('label').textContent));
      // Fase 142: felles grense for lydeffekter, egne lyder for store øyeblikk
      var lim142 = w.UISound.limiter(1000), got142 = [];
      lim142.offer('sale'); lim142.offer('crisis'); lim142.offer('good');
      got142.push(lim142.flush(0));                       // samme øyeblikk: krisen vinner
      lim142.offer('achievement'); got142.push(lim142.flush(400));   // for tidlig
      lim142.offer('record'); lim142.offer('ping');
      var wait142 = lim142.wait(400);
      got142.push(lim142.flush(1000));                    // rekord > prestasjon > valg
      lim142.offer('sale'); got142.push(lim142.flush(1500)); got142.push(lim142.flush(2000));
      report('Fase 142: høyst én lyd per sekund, og den viktigste vinner', JSON.stringify(got142) === JSON.stringify(['crisis', null, 'record', null, 'sale']) && wait142 === 600,
        JSON.stringify(got142) + ' vent ' + wait142);
      var P142 = w.UISound.PRIORITY;
      report('Fase 142: rekkefølgen er krise > rekord > prestasjon > valg > resten', P142.crisis > P142.record && P142.record > P142.achievement &&
        P142.achievement > P142.ping && P142.ping > P142.good && P142.good > P142.sale);
      report('Fase 142: egne lyder for oppskyting, fotballfest og feiring, og de demper musikken', ['launch', 'party', 'celebrate'].every(function (k) {
        return typeof w.UISound.SOUNDS[k] === 'function' && w.UISound.BIG[k] > 0; }));
      // Fase 141: musikken gjentar seg ikke, og stemningen skifter mykt
      var cp141 = w.UISound.composer(11), progs141 = {}, run141 = 0, maxRun141 = 0, lastProg141 = null, rest141 = 0, quiet141 = 0, sig141 = {}, ok141 = true;
      for (var i141 = 0; i141 < 480; i141++) {
        var bar141 = cp141.next()[0];
        progs141[bar141.prog] = 1;
        if (bar141.step === 0 && !bar141.rest) { run141 = bar141.prog === lastProg141 ? run141 + 1 : 1; maxRun141 = Math.max(maxRun141, run141); lastProg141 = bar141.prog; }
        if (bar141.rest) rest141++; else if (!bar141.notes.length) quiet141++;
        sig141[bar141.notes.map(function (n) { return Math.round(n.f) + '@' + n.at.toFixed(1); }).join()] = 1;
        if (!bar141.chord.concat([bar141.bass]).concat(bar141.notes.map(function (n) { return n.f; })).every(isFinite)) ok141 = false;
      }
      report('Fase 141: flere progresjoner som byttes, med pauser og varierte toner', ok141 && Object.keys(progs141).length === w.UISound.PROGRESSIONS.calm.length &&
        maxRun141 <= 4 && rest141 > 0 && quiet141 > 0 && Object.keys(sig141).length > 150,
        Object.keys(progs141).length + ' progresjoner, ' + maxRun141 + ' runder på rad, ' + rest141 + ' pustetakter, ' + quiet141 + ' uten melodi, ' + Object.keys(sig141).length + ' ulike');
      var cpm141 = w.UISound.composer(3);
      cpm141.next();
      var changed141 = cpm141.setMood('tense'), moods141 = [];
      for (var j141 = 0; j141 < w.UISound.FADE_BARS + 2; j141++) moods141.push(cpm141.next().map(function (x) { return x.mood; }).join('+'));
      var inst141 = w.UISound.composer(3);
      inst141.setMood('good', true);
      report('Fase 141: når stemningen skifter, spilles den gamle videre et par takter mens den nye kommer inn', changed141 &&
        moods141.slice(0, w.UISound.FADE_BARS).every(function (x) { return x === 'calm+tense'; }) && moods141[w.UISound.FADE_BARS] === 'tense' &&
        !cpm141.setMood('tense') && inst141.next().length === 1, moods141.join(' '));
      // Fase 140: lyden følger logglinja, ikke teksten
      var sf140 = w.UISettings.soundFor;
      report('Fase 140: lyden kommer fra linja, ikke fra 🏆 eller kriseord i teksten', sf140({ type: 'good', text: 'Noe helt annet', sound: 'achievement' }) === 'achievement' &&
        sf140({ type: 'good', text: '🏆 Ser ut som en prestasjon' }) === 'good' && sf140({ type: 'bad', text: 'Finanskrise og storm' }) === 'bad' &&
        sf140({ type: 'bad', text: 'Ny tekst uten kriseord', sound: 'crisis' }) === 'crisis' && sf140({ type: 'good', text: 'x', sound: 'record' }, true) === 'record' &&
        sf140({ type: 'good', text: 'x' }, true) === null && sf140({ type: 'info', text: 'x' }) === null);
      report('Fase 37: alle fem rakettene har eget bilde', ['v1', 'v2', 'v3', 'v4', 'v5'].every(function (v) { return !!w.UISpace.rocketPicture(v).querySelector('.rk-' + v); }));
      g37.space.parts = {};
      w.Config.space.versions[4].parts.forEach(function (p) { g37.space.parts[p.id] = { q: 0.9 }; });
      g37.space.rocket = { ready: true };
      w.UI.showTab('oversikt');
      w.UI.render(g37, 0);
      report('Fase 37: raketten på rampa vises i Oversikt', !w.document.getElementById('ov-space-card').hidden && /klar på rampa/.test(text(w, 'ov-space')), text(w, 'ov-space'));
      w.UI.showTab('drift');

      // Fase 38: Mars, asteroider, solkraft, månebyen og satellittoppgaver
      g37.space.version = 6; g37.space.parts = {}; g37.space.rocket = null;
      g37.space.voyage = { id: 'v6', daysLeft: 60 };
      vx.base = { stage: 3, daysLeft: 0 }; vx.roles = { kom: 2, obs: 2, nav: 2 };
      var f38 = w.Frontier.state(g37);
      f38.asteroids.targets = [{ id: 1, name: 'Ymer', size: 120 }];
      f38.solar = { plants: 1, daysLeft: 0 };
      f38.city.built = { lab: 1, helium: 1, turist: 1 }; f38.city.name = 'Nye Rom';
      w.UI.showTab('konsern'); w.UIGroup.showSub('rom');
      w.UI.render(g37, 0);
      var pic38 = w.document.querySelector('#space-scene svg.program');
      report('Fase 38: Mars med ferden på vei, asteroider, solkraft og månebyen i bildet', !!pic38.querySelector('.mars-g') && !!pic38.querySelector('.voyage-ship') &&
        !!pic38.querySelector('.asteroids .rock.found') && !!pic38.querySelector('.solar-plants .plant') && /Nye Rom/.test((pic38.querySelector('.city-name') || {}).textContent || ''));
      report('Fase 38: satellittene har egne farger og knapper for hver oppgave', pic38.querySelectorAll('.sat.role-obs').length === 2 &&
        w.document.querySelectorAll('#space-biz [data-action="space-satellite"]').length === 3);
      report('Fase 38: kortene for asteroider, solkraft, månebyen og romteknologi', /Gruvedrift på asteroider/.test(text(w, 'space-far')) && /Solkraft fra rommet/.test(text(w, 'space-far')) &&
        /Månebyen Nye Rom/.test(text(w, 'space-far')) && /Romteknologi i konsernet/.test(text(w, 'space-far')) && !!w.document.querySelector('#space-far [data-action="space-mine"]'));
      report('Fase 38: Mars-ferden vises med dager igjen', /på vei til Mars/.test(text(w, 'space')) && /60 d igjen/.test(text(w, 'space')));
      // Fase 124: fanene i romkortet, erstatning av satellitter, sjansen og øvelsene
      var tabs124 = w.document.getElementById('space-tabs');
      report('Fase 124: romkortet har fanene Rakett, Virksomhet og Lenger ut', !!tabs124 && !tabs124.hidden &&
        Array.prototype.filter.call(tabs124.querySelectorAll('[data-pane-btn]'), function (b) { return !b.hidden; }).length === 3);
      w.UIKit.showPane('space-pane-far');
      report('Fase 124: «Lenger ut» viser asteroidene og skjuler raketten', !w.document.getElementById('space-pane-far').hidden && w.document.getElementById('space-pane-rocket').hidden);
      w.UIKit.showPane('space-pane-rocket');
      vx.satsLost = 3; vx.peak = 9; vx.missing = ['kom', 'kom', 'kom']; g37.space.parts = {};
      w.UI.render(g37, 0);
      var auto124 = w.document.getElementById('sat-auto');
      report('Fase 124: tapene står med pris, og nettet under fullt sier fra', !!auto124 && /Tapt til romskrot: 3 \(.+\)\. Nettet har 6 av 9/.test(text(w, 'sat-losses')), text(w, 'sat-losses'));
      var dr124 = w.document.getElementById('space-drill');
      report('Fase 124: øvelser kan startes ved raketten', !!dr124 && !dr124.disabled && /Øv \(.+\/mnd\)/.test(dr124.textContent) && /−0 %/.test(text(w, 'space-drill-row')), dr124 ? dr124.textContent : 'mangler');
      var v124 = w.Space.current(g37);
      v124.parts.forEach(function (p) { g37.space.parts[p.id] = { q: 0.97 }; });
      w.UI.render(g37, 0);
      report('Fase 124: sjansen sier hva den består av', /Delene 97 %, risiko ved ferden −15 %\./.test(text(w, 'space-rocket-row')), text(w, 'space-rocket-row').slice(0, 300));
      g37.space.parts = {};
      report('Fase 38: rakettene til Mars har eget bilde', ['v6', 'v7', 'v8'].every(function (v) { return !!w.UISpace.rocketPicture(v).querySelector('.rk-' + v); }) &&
        !!pic38.querySelector('.rk-v7 .k-habitat'));
      // Fase 60: slanke raketter med trinn, motorklokker, sideraketter og last inne i nesekappa
      var V60 = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8'], L60 = w.UISpace.LAYOUTS;
      var ratio60 = V60.map(function (v) { return w.UISpace.rocketHeight(v) / L60[v].w; });
      report('Fase 60: alle rakettene er 12–20 ganger så høye som brede', ratio60.every(function (r) { return r >= 12 && r <= 20; }), ratio60.map(function (r) { return r.toFixed(1); }).join(', '));
      report('Fase 60: hver del i versjonen finnes i raketten (også lasten)', w.Config.space.versions.every(function (v) {
        var have = w.UISpace.layoutParts(v.id);
        return v.parts.every(function (p) { return have.indexOf(p.id) >= 0; }) && have.length === v.parts.length;
      }));
      var pics60 = {};
      V60.forEach(function (v) { pics60[v] = w.UISpace.rocketPicture(v); });
      report('Fase 60: finner bare på testraketten, gitterfinner på v3', !!pics60.v1.querySelector('.rk-fin') &&
        V60.slice(1).every(function (v) { return !pics60[v].querySelector('.rk-fin'); }) && !!pics60.v3.querySelector('.rk-gridfin'));
      report('Fase 60: sideraketter på de store (2 på v5, 4 på v7 og v8)', pics60.v5.querySelectorAll('.rk-booster').length === 2 &&
        pics60.v7.querySelectorAll('.rk-booster').length === 4 && pics60.v8.querySelectorAll('.rk-booster').length === 4 && !pics60.v4.querySelector('.rk-booster'));
      report('Fase 60: én motorklokke på v1, mange på de store', pics60.v1.querySelectorAll('.k-motor .rk-bell').length === 1 &&
        pics60.v8.querySelectorAll('.k-motor .rk-bell').length >= 5);
      report('Fase 60: overgang mellom trinnene fra v2', V60.slice(1).every(function (v) { return !!pics60[v].querySelector('.k-inter'); }) && !pics60.v1.querySelector('.k-inter'));
      report('Fase 60: marsskipene har varmeskjoldside og solid strålingsskjold', !!pics60.v7.querySelector('.rk-heatside') && !!pics60.v8.querySelector('.rk-heatside') &&
        !!pics60.v7.querySelector('.k-shield .rk-shield') && !pics60.v7.querySelector('.rk-hazard'));
      report('Fase 60: bildene viser raketten lukket (lasten inni kappa)', !pics60.v5.querySelector('.rk-cutbg') && !!pics60.v5.querySelector('.k-lander.rk-stowed'));
      var g60 = w.Engine.newGame('kaffebar', 'Rom AS', 'Rut Rom');
      w.Engine.ensureFields(g60);
      g60.space.founded = g60.day; g60.space.version = 4;
      g60.space.parts = { lander: { q: 0.95 }, kapsel: { q: 0.6 }, motor: { daysLeft: 50 } };
      var open60 = w.UISpace.scene(g60, { hour: 12 });
      report('Fase 60: mens raketten bygges, viser et utsnitt lasten', !!open60.querySelector('.rk-v5 .rk-cutbg') &&
        !!open60.querySelector('[data-space-part="lander"]:not(.rk-stowed)'));
      w.Config.space.versions[4].parts.forEach(function (p) { g60.space.parts[p.id] = { q: 0.9 }; });
      g60.space.rocket = { ready: true };
      var ready60 = w.UISpace.scene(g60, { hour: 12 }), name60 = ready60.querySelector('.rk-name');
      report('Fase 60: ferdig rakett har lukket kappe og navnet nedover siden', !ready60.querySelector('.rk-cutbg') &&
        !!ready60.querySelector('[data-space-part="lander"].rk-stowed') && !!name60 && name60.textContent.indexOf(w.Space.name(g60).toUpperCase().slice(0, 3)) === 0,
        name60 && name60.textContent);
      // Fase 61: rampen, himmelen og romsenteret
      var tw61 = ready60.querySelector('.site .tower'), half61 = 214 + 7.5 + 7.3;   // v5: halv bredde 7,5 og to sideraketter på 7
      report('Fase 61: tårnet står tett inntil raketten, med armer, slanger og lynavleder', !!tw61 && parseFloat(tw61.getAttribute('x')) - half61 <= 4 &&
        !!ready60.querySelector('.arms .arm') && !!ready60.querySelector('.arms .hose') && !!ready60.querySelector('.site .rod'), tw61 && tw61.getAttribute('x'));
      report('Fase 61: vanntårn, drivstofftanker, flammegrøft og hav ved rampa', !!ready60.querySelector('.water-tower') && ready60.querySelectorAll('.fuel-sphere').length === 2 &&
        !!ready60.querySelector('.trench') && !!ready60.querySelector('.sea'));
      report('Fase 61: kald damp (ikke flamme) når raketten står klar', !!ready60.querySelector('.vapor .puff') && !ready60.querySelector('.flame.idle') && !open60.querySelector('.vapor'));
      report('Fase 61: romsenteret har monteringshall, kontrollbygg med skjermer og skylag', !!ready60.querySelector('.center .vab-door') &&
        ready60.querySelectorAll('.center .screen').length >= 4 && !!ready60.querySelector('.haze-g .cloud'));
      var night61 = w.UISpace.scene(g60, { hour: 23 });
      report('Fase 61: flomlys om natta, ikke om dagen', !!night61.querySelector('.floodlights .beam-cone') && !ready60.querySelector('.floodlights'));
      var starY61 = Array.prototype.map.call(ready60.querySelectorAll('.stars .star'), function (s) { return +s.getAttribute('cy'); });
      report('Fase 61: om dagen står stjernene bare i det mørke rommet øverst', starY61.length > 0 && Math.max.apply(null, starY61) < 0.5 * 560 &&
        night61.querySelectorAll('.stars .star').length > starY61.length, Math.max.apply(null, starY61));
      var g61 = w.Engine.newGame('kaffebar', 'Rom AS', 'Rut Rom');
      w.Engine.ensureFields(g61);
      g61.space.founded = g61.day; g61.space.version = 6;
      var x61 = w.SpaceBiz.state(g61); x61.sats = 5; x61.tourism = 3;
      var sky61 = w.UISpace.scene(g61, { hour: 12 }), mars61 = sky61.querySelector('.mars'), moon61 = sky61.querySelector('.moon-dark');
      report('Fase 61: Mars er en liten prikk med navn, og månen er mindre', !!mars61 && +mars61.getAttribute('r') <= 5 && /Mars/.test(sky61.querySelector('.planet-name').textContent) &&
        +moon61.getAttribute('r') <= 35);
      report('Fase 61: satellittene er lysprikker uten linjer', sky61.querySelectorAll('.sats .sat').length === 5 && !sky61.querySelector('.sat-net') && !sky61.querySelector('.sat-wing'));
      report('Fase 61: romstasjonen har solpaneler i par, kjøleplater, dokket skip og hotellring', sky61.querySelectorAll('.station .solar').length === 8 &&
        sky61.querySelectorAll('.station .radiator').length === 4 && !!sky61.querySelector('.station .dock-ship') && !!sky61.querySelector('.station .ring'));
      var ov61 = w.UISpace.launchOverlay(g61, { day: g61.day, version: 'v5', success: true });
      report('Fase 61: oppskytingen har lys kjerne, røyk til begge sider og trinn som kan falle av', !!ov61.querySelector('.rk-flame .flame-core') &&
        !!ov61.querySelector('.smoke .puff.east') && !!ov61.querySelector('.smoke .puff.west') && !!ov61.querySelector('.rk-st1') && !!ov61.querySelector('.rk-st2') &&
        ov61.querySelectorAll('.rk-booster.left').length === 1 && ov61.classList.contains('staged') && !!ov61.querySelector('.stage2-flame'));
      report('Fase 61: testraketten har bare ett trinn', !w.UISpace.launchOverlay(g61, { day: g61.day, version: 'v1', success: true }).classList.contains('staged'));
      w.UI.showTab('drift');

      // Fase 39: underfaner og snarveier på én rad, Nytt som én linje, timeradene kan pekes på
      w.UI.showTab('privat'); w.UI.render(g37, 0);
      var nav39 = w.document.querySelector('.subnav.has-subtabs #privat-subtabs');
      report('Fase 39: underfanene i Privat står i raden med snarveiene', !!nav39 && !nav39.hidden &&
        !!nav39.closest('.subnav').querySelector('.subnav-chips'));
      w.UI.showTab('konsern'); w.UI.render(g37, 0);
      report('Fase 39: underfanene i Konsern står i raden med snarveiene', !!w.document.querySelector('.subnav.has-subtabs #konsern-subtabs'));
      w.UI.showTab('drift'); w.UI.render(g37, 0);
      report('Fase 39: hver timerad har en id varslene kan peke på', !!w.document.getElementById('hours-row-production') &&
        !!w.document.getElementById('hours-row-admin'));
      var intro39 = w.document.querySelector('.strip-intro details');
      report('Fase 39: Nytt-boksen er én lukket linje', !intro39 || !intro39.open);

      // Fase 40: gyldig HTML i toppfeltet, knappen for mer (bare på mobil), statistikken som kort
      report('Fase 40: stress-feltet er ikke en knapp, og ingen knapp ligger i en annen', w.document.querySelector('.stress-kpi').tagName === 'DIV' &&
        !w.document.querySelector('button button') && !!w.document.querySelector('.stress-kpi .stress-go'));
      var more40 = w.document.getElementById('topbar-more');
      report('Fase 40: knappen «▾» finnes, men vises ikke på PC', !!more40 && w.getComputedStyle(more40).display === 'none');
      w.UI.showTab('logg'); w.UI.render(g37, 0);
      var td40 = w.document.querySelector('#stats-table tbody td:nth-child(5)');
      report('Fase 40: statistikktabellen har navn på hver celle (kort på mobil)', !!td40 && td40.getAttribute('data-label') === 'Ansatte');
      var gen40 = w.document.querySelector('#dynasty-list li');
      report('Fase 40: generasjonene har samme skrift som tabellen', !!gen40 && w.getComputedStyle(gen40).fontSize === w.getComputedStyle(td40).fontSize);
      w.UI.showTab('drift');

      // Fase 41: pris under kostnaden, «+» når timene er brukt, produksjonstimer i Produksjon, kassaprognose med salg
      var g41 = w.Engine.newGame('kaffebar', 'Firma41', 'Ola 41');
      g41.business.price = 1;
      g41.hours.production = 4; g41.hours.sales = 3; g41.hours.admin = w.Config.hoursPerDay - 7;
      g41.salesDays = [1, 2, 3, 4, 5, 6, 7].map(function () { return { cash: 1000, credit: 0, ordered: 200 }; });   // fase 42: snittet krever 7 dager
      w.UI.render(g41, 0);
      report('Fase 41: pris under kostnaden gir en tydelig advarsel', /Du taper .* på hvert salg/.test(text(w, 'price-hint')) &&
        !/−\d+ %/.test(text(w, 'price-hint')) && w.document.getElementById('price-range').min === '1', text(w, 'price-hint'));
      report('Fase 41: «+» er grå når alle timene er brukt', w.document.querySelector('#hours-row-production [data-delta="1"]').disabled &&
        /Alle timene er brukt/.test(text(w, 'hours-total')));
      // Fase 114: timebudsjettet viser alt som bruker timene, og summen er 10
      w.Group.addSubsidiary(g41, { name: 'Bakeri Oslo', sector: 'bakeri', market: 'norge' }).management = 'manual';
      g41.person.roles.push({ id: 'naering', since: 1 });
      w.UI.render(g41, 0);
      var parts114 = [].map.call(w.document.querySelectorAll('#hours-total .hours-legend li'), function (li) { return li.id; });
      report('Fase 114: timeraden viser egne oppgaver, selskapet du leder og samfunnsrollen', ['hours-part-production', 'hours-part-sales', 'hours-part-admin', 'hours-part-subs', 'hours-part-society'].every(function (id) { return parts114.indexOf(id) >= 0; }) &&
        /Leder 1 datterselskap/.test(text(w, 'hours-total')) && !!w.document.querySelector('#hours-part-society [data-hours-go="privat"]'), parts114.join(','));
      report('Fase 114: lovet bort for mye vises i rødt', /for mye/.test(text(w, 'hours-budget-head')) && w.document.getElementById('hours-budget-head').classList.contains('bad'), text(w, 'hours-budget-head'));
      g41.subsidiaries = []; g41.person.roles = [];
      w.UI.render(g41, 0);
      report('Fase 41: produksjonstimene står i Produksjon-kortet', /Dine timer til produksjon/.test(text(w, 'prod-hours')) && /4 t/.test(text(w, 'prod-hours')));
      report('Fase 41: kassaprognosen tar med vanlig salg', /Salg minus varekjøp/.test(text(w, 'cash-summary')) && /Kassa om 30 dager/.test(text(w, 'cash-summary')));

      // Fase 42: første dag, «som dagen før», grafen i høyre kolonne, ▶ går videre i innføringen, «Hopp til» skjult på PC
      report('Fase 42: statuslinjen sier ikke «Stø kurs» på dag 1', !/Stø kurs/.test(text(w, 'status-strip')) && /Første dag/.test(text(w, 'status-strip')), text(w, 'status-strip'));
      report('Fase 42: likt tall gir «som dagen før»', w.UIKit.trendNote({ sign: '▬', cls: 'muted' }, 'dagen før') === 'som dagen før' &&
        w.UIKit.trendNote({ sign: '▲', cls: 'good' }, 'dagen før') === '▲ mot dagen før');
      report('Fase 42: grafen står i høyre kolonne i Drift', !!w.document.getElementById('chart').closest('.drift-col'));
      g41.ui.hintStep = 1;
      w.UI.render(g41, 1);
      report('Fase 42: ▶ går videre fra tips 2', g41.ui.hintStep === 2);
      w.UI.render(g41, 0);
      var dnav = w.document.querySelector('.subnav[data-tab="drift"]');
      // Fase 43: Marked – anslag, lenker fra tilfredsheten, sparing, «mangler», størrelse i ord, merker som ikoner
      var g43 = w.Engine.newGame('kaffebar', 'Firma43', 'Ola 43');
      g43.ui.unlocked.marked = 1;
      g43.money = 1000;
      g43.hours.production = 8; g43.hours.sales = 1; g43.hours.admin = 1;
      g43.satisfaction.parts = { price: 0, shelves: -12, quality: 0, products: 0, admin: -3 };
      g43.satisfaction.value = 40;
      w.UI.render(g43, 0); w.UI.showTab('marked'); w.UI.render(g43, 0);   // fanen må være låst opp i spillet som vises
      report('Fase 43: Marked vises', w.document.querySelector('[data-tab-button][aria-selected="true"]').dataset.tabButton === 'marked');
      report('Fase 43: kampanjene viser et anslag i kunder og kroner', w.document.querySelectorAll('#channels .estimate').length >= 2 &&
        /kunder om dagen/.test(text(w, 'channels')), text(w, 'channels').slice(0, 200));
      report('Fase 43: delene som trekker ned har en lenke dit du fikser dem', !!w.document.querySelector('#satisfaction [data-sat-go="drift"][data-sat-focus="hours-row-production"]') &&
        !!w.document.querySelector('#satisfaction [data-sat-focus="hours-row-admin"]'));
      report('Fase 43: fast avtale viser hva du sparer', /sparer .*\/uke/.test(text(w, 'contract')));
      report('Fase 43: produktutvikling viser hva som mangler', /mangler/.test(text(w, 'products')));
      report('Fase 43: leverandørmerkene er ikoner med tegnforklaring', w.document.querySelectorAll('#suppliers .sup-name .sup-badge').length >= 3 &&
        !!w.document.querySelector('#suppliers .sup-legend') && !w.document.querySelector('#suppliers .sup-name .pill:not([class*="bad"])'));
      // Fase 44: Ansatte – timer per rolle, nyansatte, søkernes timer, lønnsøkning med pris og samlede angre-varsler
      var g44 = w.Engine.newGame('kaffebar', 'Firma44', 'Ola 44');
      g44.ui.unlocked.ansatte = 1;
      for (var i44 = 0; i44 < 3; i44++) {
        g44.candidates.push({ id: g44.nextId++, name: 'Adm ' + i44, role: 'admin', skill: 3, salary: 30000 });
        w.Staff.hire(g44, g44.nextId - 1);
      }
      w.UI.render(g44, 0); w.UI.showTab('ansatte'); w.UI.render(g44, 0);
      report('Fase 44: Ansatte vises', w.document.querySelector('[data-tab-button][aria-selected="true"]').dataset.tabButton === 'ansatte');
      report('Fase 44: timer per rolle, med for mange i administrasjon', /Administrasjon\s*trenger .* for mye/.test(text(w, 'staff-roles')), text(w, 'staff-roles'));
      report('Fase 44: «Nå bør du» sier at administrasjon har for mange', /Administrasjon har .* mer enn bedriften trenger/.test(text(w, 'status-ansatte')), text(w, 'status-ansatte').slice(0, 120));
      report('Fase 44: nyansatte har nøytral lojalitet, og ingen «Under markedslønn» for lønnen de ba om',
        /Lojalitet \(ny\)/.test(text(w, 'employees')) && !/Under markedslønn/.test(text(w, 'employees')));
      report('Fase 44: lønnsøkning viser hva den koster', /Lønnsøkning \+.* kr\/mnd/.test(text(w, 'employees')) && /til alle \(\+/.test(text(w, 'employees')));
      var cand44 = g44.candidates[0];
      report('Fase 44: søkeren viser timene den gir fra start, og at rollen kan byttes', !cand44 ||
        (text(w, 'candidates').indexOf(w.UIKit.round1(w.Staff.startHours(cand44.skill)) + ' t/dag') >= 0 && /kan byttes/.test(text(w, 'candidates'))));
      w.UI.undoToast('A er ansatt', function () { return true; }, { group: 'test44', many: function (n) { return n + ' ansatt'; } });
      w.UI.undoToast('B er ansatt', function () { return true; }, { group: 'test44', many: function (n) { return n + ' ansatt'; } });
      w.UI.undoToast('C er ansatt', function () { return true; }, { group: 'test44', many: function (n) { return n + ' ansatt'; } });
      var undo44 = Array.prototype.filter.call(w.document.querySelectorAll('#toasts .undo-toast'), function (t) { return /ansatt/.test(t.textContent); });
      report('Fase 44: like angre-varsler slås sammen', undo44.length === 1 && /3 ansatt/.test(undo44[0].textContent), undo44.map(function (t) { return t.textContent; }).join(' | '));
      // Fase 125: landgruppene i konserntabellen kan lukkes, lukket som standard på smal skjerm, og valget huskes
      var old125 = w.localStorage.getItem('konglomerat-subs-open');
      var g125 = w.Engine.newGame('kaffebar', 'Gruppebaren', 'Ola 125');
      g125.money = 5e9;
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (k) { g125.ui.unlocked[k] = 1; });
      for (var i125 = 0; i125 < 14; i125++) w.Group.establish(g125, i125 % 2 ? 'kaffebar' : 'hotell', i125 % 2 ? 'sverige' : 'uk');
      g125.subsidiaries.forEach(function (x) { x.management = 'manual'; });
      w.UI.render(g125, 0); w.UI.showTab('konsern'); w.UIGroup.showSub('konsern'); w.UI.render(g125, 0);
      var narrow125 = w.matchMedia('(max-width: 900px)').matches;
      var tog125 = function () { return w.document.querySelectorAll('#subsidiaries .group-toggle'); };
      var rows125 = function () { return w.document.querySelectorAll('#subsidiaries tbody [data-manage]').length; };
      var first125 = tog125()[0], key125 = first125 && first125.dataset.key;
      var stored125 = old125 ? JSON.parse(old125) : {};
      var want125 = stored125.hasOwnProperty(key125) ? !!stored125[key125] : !narrow125;
      report('Fase 125: landene er knapper som sier om de er åpne (lukket under 900 px)', tog125().length === 2 && first125.getAttribute('aria-expanded') === String(want125),
        'smal ' + narrow125 + ', ' + (first125 && first125.getAttribute('aria-expanded')));
      var before125 = rows125(), was125 = first125.getAttribute('aria-expanded') === 'true';
      first125.click();
      var after125 = tog125()[0];
      report('Fase 125: et klikk på landet åpner eller lukker selskapene der', after125.getAttribute('aria-expanded') === String(!was125) && (was125 ? rows125() === before125 - 7 : rows125() === before125 + 7),
        before125 + ' → ' + rows125());
      report('Fase 125: valget huskes i localStorage', JSON.parse(w.localStorage.getItem('konglomerat-subs-open') || '{}')[key125] === !was125, w.localStorage.getItem('konglomerat-subs-open'));
      var all125 = w.document.getElementById('subs-group-all');
      if (all125 && all125.dataset.arg === 'open') { all125.click(); all125 = w.document.getElementById('subs-group-all'); }
      report('Fase 125: «Åpne alle» viser alle selskapene', rows125() === 14, rows125());
      all125.click();
      report('Fase 125: «Lukk alle» gir bare landene med sum', rows125() === 0 && w.document.querySelectorAll('#subsidiaries tr.group-row.closed').length === 2 &&
        /14|7 selskaper/.test(text(w, 'subsidiaries')) && w.document.getElementById('subs-group-all').dataset.arg === 'open', text(w, 'subsidiaries').slice(0, 160));
      w.document.getElementById('subs-group-all').click();
      if (old125 === null) w.localStorage.removeItem('konglomerat-subs-open'); else w.localStorage.setItem('konglomerat-subs-open', old125);
      // Fase 45: Konsern – rekkefølgen står etter et klikk, «Utvid» med gevinst, selskaper til salgs, konsernnavn, Børs og vekst
      var g45 = w.Engine.newGame('kaffebar', 'Kaffebaren', 'Ola 45');
      g45.money = 5e8;
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (k) { g45.ui.unlocked[k] = 1; });
      w.Group.establish(g45, 'hotell', 'japan'); w.Group.establish(g45, 'bank', 'uk'); w.Group.establish(g45, 'kaffebar', 'sverige');
      var s45 = g45.subsidiaries;
      s45.forEach(function (x) { x.management = 'manual'; x.lastMonthProfit = 1000; });
      s45[0].management = 'none';
      g45.forSale = [{ id: 9001, name: 'Test Hotell', sector: 'hotell', market: 'japan', level: 2, director: null, reputation: 50, price: 1e6 }];
      g45.bills.push({ id: 9002, text: 'Test', amount: 1000, dueDay: 1, overdue: true });
      w.UI.render(g45, 0); w.UI.showTab('konsern'); w.UIGroup.showSub('konsern'); w.UI.render(g45, 0);
      var order45 = function () { return Array.prototype.map.call(w.document.querySelectorAll('#subsidiaries tbody [data-manage]'), function (m) { return m.dataset.manage; }).join(','); };
      var first45 = order45();
      report('Fase 45: datterselskapene heter bransje og by', s45[1].name === 'Bank ' + s45[1].city && text(w, 'subsidiaries').indexOf('Kaffebaren Bank') < 0, s45[1].name);
      report('Fase 45: «Utvid» viser hva du får igjen', /\+.*\/mnd, betaler seg på/.test(text(w, 'subsidiaries')), text(w, 'subsidiaries').slice(0, 200));
      w.localStorage.setItem('konglomerat-test-answer', 'no');
      w.document.querySelector('#subsidiaries [data-action="sub-open"][data-id="' + s45[0].id + '"]').click();
      w.document.querySelector('#sub-page [data-action="sell"][data-id="' + s45[0].id + '"]').click();
      w.localStorage.removeItem('konglomerat-test-answer');
      s45[0].management = 'manual'; s45[2].management = 'none';   // vanlig sortering ville flyttet det siste øverst
      w.UI.render(g45, 0);
      report('Fase 45: rekkefølgen står etter et klikk, og raden lyser opp', order45() === first45 &&
        !!w.document.querySelector('#subsidiaries tr.row-flash [data-manage="' + s45[0].id + '"]'), first45 + ' → ' + order45());
      w.UI.showTab('drift'); w.UI.showTab('konsern'); w.UI.render(g45, 0);
      report('Fase 45: ny fane sorterer på nytt', order45().split(',')[0] === String(s45[2].id), order45());
      // Fase 66: forklarte tall og en side per selskap
      report('Fase 66: siden for selskapet viser verdi, faktorer, direktør og knappene', !w.document.getElementById('sub-page').hidden &&
        /Verdi \(salg\)/.test(text(w, 'sub-page')) && /Hva som trekker opp og ned/.test(text(w, 'sub-page')) && /Direktør/.test(text(w, 'sub-page')) &&
        !!w.document.querySelector('#sub-page [data-action="spinoff"]'), text(w, 'sub-page').slice(0, 300));
      report('Fase 66: raden har ikke «⋯»-meny lenger', !w.document.querySelector('#subsidiaries .more-menu') && !!w.document.querySelector('#subsidiaries [data-action="sub-open"]'));
      w.document.querySelector('#sub-page [data-action="sub-close"]').click();
      report('Fase 66: siden kan lukkes', w.document.getElementById('sub-page').hidden);
      s45[1].profitHistory = [1000, -2000, -3000]; s45[1].lastMonthProfit = -3000; s45[1].management = 'none'; s45[1].director = null;
      w.UIGroup.releaseOrder(); w.UI.showTab('drift'); w.UI.showTab('konsern'); w.UI.render(g45, 0);
      var row66 = w.document.querySelector('#subsidiaries [data-manage="' + s45[1].id + '"]').closest('tr');
      report('Fase 66: «Problemer først» viser problemet som merkelapp', /ingen leder/.test(row66.querySelector('.sub-tags').textContent) && /taper 2 mnd på rad/.test(row66.querySelector('.sub-tags').textContent),
        row66.querySelector('.sub-tags').textContent);
      var man66 = row66.querySelector('[data-manage] option[value="manual"]');
      report('Fase 66: «Deg selv» viser ledige timer og grås ut uten tid', /t\/dag · .* t ledig\)$/.test(man66.textContent) && man66.disabled === !w.Group.manualInfo(g45).can, man66.textContent);
      report('Fase 66: tilbakebetalingen står som title på PC', w.innerWidth < 720 || w.getComputedStyle(row66.querySelector('.up-note')).display === 'none');
      s45[0].foundedDay = g45.day; w.UI.render(g45, 0);
      report('Fase 66: sprik i resultatet får en grunn under tallet', /nytt selskap/.test(w.document.querySelector('#subsidiaries [data-manage="' + s45[0].id + '"]').closest('tr').textContent) ||
        !w.Group.profitGap(g45, s45[0]));
      w.Group.setGroupName(g45, 'Nordlys'); w.UI.render(g45, 0);
      report('Fase 45: konsernnavnet vises og brukes', text(w, 'group-name-now') === 'Nordlys' && s45[1].name === 'Nordlys Bank ' + s45[1].city);
      w.UIGroup.showSub('vekst'); w.UI.render(g45, 0);
      report('Fase 45: selskaper til salgs viser resultat uten leder og med direktør', /Uten leder [+−].*\/mnd · (med .* [+−].*\/mnd|lønner seg ikke)/.test(text(w, 'for-sale')), text(w, 'for-sale'));
      // Fase 63: trygge kjøp og riktige anslag
      var pers63 = Object.keys(w.Config.personalities)[0];
      g45.forSale.push({ id: 9003, name: 'Hotell Med Sjef', sector: 'hotell', market: 'japan', city: 'Kyoto', level: 2, reputation: 50, price: 2e6,
        director: { id: 9004, name: 'Ines Becker', skill: 3, personality: pers63, salary: 27000 } });
      g45.competitors = [{ id: 9005, strategy: 'lavpris', name: 'KaffeKupp', price: 30, reputation: 45, size: 1.2, cash: 50000, campaignDays: 0, aggressiveDays: 0, monthProfit: 0 },
        { id: 9006, strategy: 'holding', name: 'Nordlys Holding', price: 45, reputation: 55, size: 1.2, cash: 1e6, campaignDays: 0, aggressiveDays: 0, monthProfit: 0 }];
      g45.money = 1e6; w.UI.render(g45, 0);
      report('Fase 63: grå kjøpsknapper sier hva som mangler', /Mangler 1\s000\s000 kr/.test(text(w, 'for-sale-9003')) && w.document.querySelector('#for-sale-9003 [data-action="buy"]').disabled, text(w, 'for-sale-9003'));
      report('Fase 63: direktøren som følger med kan velges bort', !!w.document.querySelector('#for-sale-9003 [data-arg2="without"]') && /med Ines ★/.test(text(w, 'for-sale-9003')));
      report('Fase 63: oppkjøperen sier hva som må til', /Kan kjøpes når konsernet er verdt 50 mill\. kr/.test(text(w, 'buy-comp-9006')), text(w, 'buy-comp-9006'));
      report('Fase 63: «Som datterselskap» forklarer hva du får', /Som datterselskap: nivå 2 i Norge, [+−].*\/mnd uten leder/.test(text(w, 'buy-comp-9005')), text(w, 'buy-comp-9005'));
      w.localStorage.setItem('konglomerat-test-answer', 'no');
      w.__lastQuestion = '';
      w.document.querySelector('#buy-comp-9005 [data-arg2="merge"]').click();
      report('Fase 63: «Kjøp og slå sammen» spør alltid', /og slå det sammen med .* Det kan ikke angres\./.test(w.__lastQuestion || ''), w.__lastQuestion);
      w.__lastQuestion = '';
      g45.money = 2.5e6; w.UI.render(g45, 0);
      w.document.querySelector('#for-sale-9003 [data-action="buy"]:not([data-arg2])').click();
      report('Fase 63: store oppkjøp spør med pris og ventet resultat', /^Kjøpe Hotell Med Sjef for .* Det er 80 % av kassa\. Ventet resultat med Ines Becker ca\. /.test(w.__lastQuestion || ''), w.__lastQuestion);
      s45[1].director = { id: 9007, name: 'Oskar Ito', skill: 2, personality: pers63, salary: 20000 }; s45[1].management = 'director';
      g45.directorCandidates = [{ id: 9008, name: 'Ny Sjef', skill: 5, personality: pers63, salary: 40000 }];
      w.UI.render(g45, 0);
      var sel63 = w.document.getElementById('director-target-9008');
      report('Fase 63: nedtrekkslista viser stjernene til den som sitter', !!sel63 && [].some.call(sel63.options, function (o) { return /bytt ut Oskar ★★☆☆☆/.test(o.textContent); }));
      w.__lastQuestion = '';
      if (sel63) { sel63.value = String(s45[1].id); w.document.querySelector('[data-action="hire-director"][data-id="9008"]').click(); }
      w.localStorage.removeItem('konglomerat-test-answer');
      report('Fase 63: å bytte ut en direktør spør først', /^Bytte ut Oskar Ito ★★☆☆☆ med Ny Sjef ★★★★★/.test(w.__lastQuestion || '') && s45[1].director.name === 'Oskar Ito', w.__lastQuestion);
      g45.money = 5e8; w.UI.render(g45, 0);
      report('Fase 45: forfalte regninger kan betales fra Børs', !!w.document.querySelector('#stock-panel [data-action="pay-overdue"]'));
      g45.money = 10; w.UI.render(g45, 0);
      report('Fase 45: uten penger går knappen til regningene', !!w.document.querySelector('#stock-panel [data-action="to-bills"]'));
      // Fase 64: børsen – store valg med tydelige følger
      var g64 = w.Engine.newGame('kaffebar', 'Børs AS', 'Ola 64');
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (k) { g64.ui.unlocked[k] = 1; });
      g64.money = 1e7; w.Group.establish(g64, 'kaffebar', 'sverige'); w.Group.establish(g64, 'bakeri', 'danmark'); g64.lastMonthProfit = 300000;
      w.UI.render(g64, 0); w.UI.showTab('konsern'); w.UIGroup.showSub('vekst'); w.UI.render(g64, 0);
      var ipoBtn64 = w.document.querySelector('#stock-panel [data-action="ipo"][data-arg="0.3"]');
      report('Fase 64: noteringsknappene har runde tall', !!ipoBtn64 && /\(ca\. [\d,]+ (k|mill\.)\)$/.test(ipoBtn64.textContent), ipoBtn64 && ipoBtn64.textContent);
      w.localStorage.setItem('konglomerat-test-answer', 'no');
      w.__lastQuestion = '';
      if (ipoBtn64) ipoBtn64.click();
      report('Fase 64: børsnoteringen spør med en oppsummering', /^Børsnotere og selge 30 % .* Du eier 70 % etterpå\.[\s\S]*5 % vekst[\s\S]*3 bom på rad → styret krever tiltak\. Du eier over 50 %/.test(w.__lastQuestion || '') &&
        !g64.stock.listed, w.__lastQuestion);
      w.Stock.ipo(g64, 0.3); w.UI.render(g64, 0);
      report('Fase 64: kursgrafen sier at den fylles ut fra i morgen', !!w.document.querySelector('#stock-panel .stock-chart-empty') && !w.document.querySelector('#stock-panel .stock-chart'));
      // Fase 87: børsen er en terminal – kurslinje med ticker og fast bredde (fase 134: mørk eller lys etter temaet)
      var tape87 = w.document.getElementById('stock-tape'), card87 = w.document.getElementById('stock-card');
      var bg87 = w.getComputedStyle(card87).backgroundColor.match(/\d+/g).map(Number);
      report('Fase 87: børsen har kurslinje med ticker, kurs og endring', !!tape87 && /^[A-ZÆØÅ]{4}$/.test(tape87.querySelector('.tk-sym').textContent) &&
        /^\d+,\d\d$/.test(tape87.querySelector('.tk-price').textContent) && /[▲▼■] [+−]\d+,\d\d \([+−]\d+,\d\d %\)/.test(tape87.querySelector('.tk-chg').textContent), tape87 ? tape87.textContent : 'mangler');
      report('Fase 87: børsen har tall i fast bredde (mørk i mørkt tema)', (w.getComputedStyle(card87).colorScheme === 'light' || bg87[0] + bg87[1] + bg87[2] < 90) &&
        /mono|Consolas|Cascadia|Menlo/i.test(w.getComputedStyle(w.document.getElementById('stock-panel')).fontFamily), bg87.join(','));
      // Fase 134: lys terminal i lyst tema, mørk i mørkt, og nok kontrast i begge
      var root134 = w.document.documentElement, theme134 = root134.getAttribute('data-theme');
      var lum134 = function (rgb) { return rgb.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); };
      var hex134 = function (h) { h = h.trim().replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); };
      var ratio134 = function (a, c) { var x = lum134(a), y = lum134(c); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      var check134 = function () {
        var cs = w.getComputedStyle(card87), bg = cs.backgroundColor.match(/\d+/g).slice(0, 3).map(Number), worst = 99, which = '';
        ['--term-ink', '--term-dim', '--term-up', '--term-down', '--term-amber'].forEach(function (v) {
          var r = ratio134(hex134(w.getComputedStyle(root134).getPropertyValue(v)), bg);
          if (r < worst) { worst = r; which = v; }
        });
        return { sum: bg[0] + bg[1] + bg[2], scheme: cs.colorScheme, worst: worst, which: which };
      };
      root134.setAttribute('data-theme', 'dark');
      var dark134 = check134();
      root134.setAttribute('data-theme', 'light');
      var light134 = check134();
      report('Fase 134: terminalen er mørk i mørkt tema og lys i lyst tema', dark134.sum < 90 && dark134.scheme === 'dark' && light134.sum > 600 && light134.scheme === 'light',
        JSON.stringify([dark134, light134]));
      report('Fase 134: tekst, opp, ned og ravgult har minst 4,5:1 mot bakgrunnen i begge temaer', dark134.worst >= 4.5 && light134.worst >= 4.5,
        dark134.which + ' ' + dark134.worst.toFixed(2) + ' / ' + light134.which + ' ' + light134.worst.toFixed(2));
      root134.setAttribute('data-cvd', 'on');
      var cvd134 = check134();
      root134.removeAttribute('data-cvd');
      report('Fase 134: også med farger for fargeblinde i lyst tema', cvd134.worst >= 4.5, cvd134.which + ' ' + cvd134.worst.toFixed(2));
      if (theme134) root134.setAttribute('data-theme', theme134); else root134.removeAttribute('data-theme');
      report('Fase 64: presset sier hva det fører til, med eierandelen', /3 bom på rad → styret krever tiltak\. Du eier 70 %, over 50 %/.test(text(w, 'stock-pressure')), text(w, 'stock-pressure'));
      report('Fase 64: utbytteknappen viser hva du får privat', /^Betal utbytte [\d,]+ (k|mill\.) → du får ca\. [\d,]+ (k|mill\.) privat$/.test(w.document.querySelector('#stock-panel [data-action="dividend"]').textContent),
        w.document.querySelector('#stock-panel [data-action="dividend"]').textContent);
      w.__lastQuestion = '';
      w.document.querySelector('#stock-panel [data-action="issue"]').click();
      report('Fase 64: emisjonen spør med tallene', /^Utstede .* nye aksjer\? Du får ca\. .*, og eierandelen din synker fra 70 % til 63,6 %\.$/.test(w.__lastQuestion || '') &&
        /^Utsted nye aksjer \(ca\. \+/.test(w.document.querySelector('#stock-panel [data-action="issue"]').textContent), w.__lastQuestion);
      w.localStorage.removeItem('konglomerat-test-answer');
      g64.day += 45; g64.stock.lastQuarterProfit = 100000; g64.stock.quarterProfit = 80000; g64.month.revenue = 0; g64.month.cost = 0;
      w.UI.render(g64, 0);
      report('Fase 64: kvartalsmålet som fremdriftsstolpe', !!w.document.querySelector('#stock-quarter .bar.good') && /^76 % av målet, 45 dager igjen$/.test(w.document.querySelector('#stock-quarter-head, .stock-quarter-head .muted').textContent) &&
        !!w.document.querySelector('#stock-panel .stock-chart'), text(w, 'stock-quarter'));
      w.UI.render(g45, 0);   // tilbake til spillet fra fase 45 for testene under
      g45.money = 5e8;
      var pat45 = w.document.getElementById('patents').closest('.card'), mega45 = w.document.getElementById('megaprojects').closest('.card');
      report('Fase 45: Patenter skjules til noe kan patenteres', pat45.hasAttribute('data-gone') && w.getComputedStyle(pat45).display === 'none' && !mega45.classList.contains('pair'));
      var rank45 = w.document.getElementById('ranking').closest('.card');
      // Fase 65: megaprosjektene – nytten i kroner
      var sort65 = w.localStorage.getItem('konglomerat-mega-sort');
      g45.money = 1e8; w.UI.render(g45, 0);
      w.document.querySelector('[data-action="mega-pick"][data-arg="forskning"]').click();
      report('Fase 65: detaljen viser nytten i kroner og hvor mange selskaper det gjelder', /Med dagens tall: \+.* k\/mnd.*Gjelder 3 av 3 datterselskaper\./.test(text(w, 'mega-detail')), text(w, 'mega-detail'));
      report('Fase 65: rutene viser nytten i kortform', /verdi|k\/mnd|betaler seg/.test(text(w, 'mega-tile-hovedkontor') + text(w, 'mega-tile-forskning')), text(w, 'mega-tile-forskning'));
      report('Fase 65: akademiet grås ut uten direktører', w.document.getElementById('mega-tile-akademi').classList.contains('no-effect') === !g45.subsidiaries.some(function (x) { return x.director; }));
      w.localStorage.setItem('konglomerat-test-answer', 'no');
      w.__lastQuestion = '';
      w.document.querySelector('#mega-detail [data-action="build-project"]').click();
      w.localStorage.removeItem('konglomerat-test-answer');
      report('Fase 65: bekreftelsen tar med kassa etterpå og når effekten kommer', /^Bygge forskningssenter for 75 mill\.\? Kassa går fra 100 mill\. til 25 mill\.\n\nVentet nytte[\s\S]*om 90 dager\.$/.test(w.__lastQuestion || ''), w.__lastQuestion);
      g45.money = 5e7; w.UI.render(g45, 0);
      report('Fase 65: grå «Bygg» sier hva som mangler', w.document.querySelector('#mega-detail [data-action="build-project"]').disabled && /Mangler 25 mill\./.test(text(w, 'mega-detail')), text(w, 'mega-detail'));
      w.document.querySelector('[data-action="mega-sort"][data-arg="cost"]').click();
      var tiles65 = [].map.call(w.document.querySelectorAll('#megaprojects .mega-tile[data-arg]'), function (t) { return w.Projects.find(t.dataset.arg).cost; });
      report('Fase 65: rutene kan sorteres etter pris', tiles65.every(function (c, i) { return !i || c >= tiles65[i - 1]; }), tiles65.join(','));
      if (sort65 === null) w.localStorage.removeItem('konglomerat-mega-sort'); else w.localStorage.setItem('konglomerat-mega-sort', sort65);
      g45.money = 5e8; w.UI.render(g45, 0);
      report('Fase 45: kortene i Børs og vekst pakkes tett på PC', w.innerWidth < 1000 || /^span \d+/.test(rank45.style.gridRowEnd), rank45.style.gridRowEnd);
      var mn45 = w.document.querySelector('.mega-name');
      report('Fase 45: navnene på megaprosjektene kuttes ikke', !!mn45 && w.getComputedStyle(mn45).whiteSpace !== 'nowrap' && mn45.scrollWidth <= mn45.clientWidth + 1);
      w.UIGroup.showSub('konsern'); w.UI.render(g45, 0);
      report('Fase 45: murverket slippes i underfanen Konsern', rank45.style.gridRowEnd === '' && w.document.getElementById('subsidiaries').closest('.card').style.gridRowEnd === '');

      // Fase 46: Finans – investortilbudet spør først, lån med pris i måneden, nedbetaling, «nå» i grafen
      var g46 = w.Engine.newGame('kaffebar', 'Firma46', 'Ola 46');
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (k) { g46.ui.unlocked[k] = 1; });
      g46.investorNextDay = g46.day;
      g46.monthHistory = [{ cash: 20000, debt: 0, endDay: 30 }, { cash: 30000, debt: 0, endDay: 60 }];
      w.UI.render(g46, 0); w.UI.showTab('finans'); w.UI.render(g46, 0);
      report('Fase 46: gjeldskortet har ingen flat minigraf uten lån', !w.document.querySelector('#finance-kpis [data-kpi="debt"] .sparkline'));
      report('Fase 46: lånknappene viser hva lånet koster i måneden', /Lån .* · .* kr\/mnd/.test(text(w, 'loan-buttons')), text(w, 'loan-buttons'));
      var inv46 = w.document.querySelector('#investor [data-investor="yes"]');
      report('Fase 46: investortilbudet viser hele tall og sammenligner med din verdi', !!inv46 && !inv46.classList.contains('primary') &&
        /Investoren verdsetter selskapet til .* kr · din verdi nå: .* kr/.test(text(w, 'investor')) && /Etterpå eier du 75 %/.test(text(w, 'investor')), text(w, 'investor'));
      w.localStorage.setItem('konglomerat-test-answer', 'no');
      w.__lastQuestion = '';
      if (inv46) inv46.click();
      w.localStorage.removeItem('konglomerat-test-answer');
      report('Fase 46: «Ta imot» spør før du gir bort en del av selskapet', /^Gi bort 25 % av selskapet for/.test(w.__lastQuestion || ''), w.__lastQuestion);
      w.Engine.takeLoan(g46, 50000, 'bank');
      w.UI.render(g46, 0);
      report('Fase 46: lånekortet har «Betal ned» og «Innfri alt»', !!w.document.querySelector('#loans [data-repay][data-amount]') && /Innfri alt/.test(text(w, 'loans')));
      report('Fase 46: grafen ender i «nå» og sier «lån»', /^Nå: kassa .* · lån /.test(text(w, 'debt-summary')), text(w, 'debt-summary'));

      // Fase 47: Privat – store kjøp og gaver spør, lønnsglideren, tom portefølje, lenker, Stortinget-ikon, «Hopp til» med ett valg
      var g47 = w.Engine.newGame('kaffebar', 'Firma47', 'Ola 47');
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (k) { g47.ui.unlocked[k] = 1; });
      g47.personalWealth = 3e6; g47.person.salary = 0;
      g47.hours.production = 4; g47.hours.sales = 3; g47.hours.admin = w.Config.hoursPerDay - 7;
      w.UI.render(g47, 0); w.UI.showTab('privat'); w.UIPersonal.showSub('liv'); w.UI.render(g47, 0);
      var sal47 = w.document.querySelector('#person [data-salary-range]');
      report('Fase 47: lønnsglideren viser riktig fyll', !!sal47 && sal47.style.getPropertyValue('--fill') === '0%', sal47 && sal47.style.getPropertyValue('--fill'));
      var ran47 = 0;
      w.UIKit.bigBuy(g47, 100000, 'noe lite', function () { ran47++; });
      w.localStorage.setItem('konglomerat-test-answer', 'no');
      w.__lastQuestion = '';
      w.UIKit.bigBuy(g47, 2000000, 'en leilighet', function () { ran47 += 10; });
      var big47 = w.__lastQuestion;
      w.__lastQuestion = '';
      var give47 = w.document.querySelector('[data-act="personal:give"]:not([disabled])');
      if (give47) give47.click();
      w.localStorage.removeItem('konglomerat-test-answer');
      report('Fase 47: små kjøp går rett gjennom, store kjøp spør først', ran47 === 1 && /^Kjøpe en leilighet for .* % av formuen din/.test(big47), big47);
      report('Fase 47: gaver spør først', !give47 || /^Gi .* En gave kan ikke tas tilbake/.test(w.__lastQuestion || ''), w.__lastQuestion);
      w.UIPersonal.showSub('penger'); w.UI.render(g47, 0);
      report('Fase 47: porteføljen uten investeringer er én linje', !w.document.getElementById('portfolio-empty').hidden && w.document.getElementById('portfolio-full').hidden);
      report('Fase 47: Fast sparing lenker til lønna', !!w.document.querySelector('#portfolio-save [data-iaction="to-salary"]') && !!w.document.getElementById('salary-control'));
      w.UIPersonal.showSub('engasjement'); w.UI.render(g47, 0);
      report('Fase 47: Stortinget har et ikon som vises i Windows', !!w.document.querySelector('#society use[href="#i-ballot"]') && text(w, 'society').indexOf('🇳🇴') < 0);   // fase 83: ikonet fra settet
      report('Fase 47: verv som krever ledige timer lenker til timene', !!w.document.querySelector('#society [data-go-hours]'));
      w.UIPersonal.showSub('klubb'); w.UI.render(g47, 0);
      var chips47 = w.document.querySelector('.subnav[data-tab="privat"] .subnav-chips');
      report('Fase 47: «Hopp til» skjules med bare ett valg', !!chips47 && chips47.hidden);
      w.UIPersonal.showSub('liv'); w.UI.render(g47, 0);
      report('Fase 47: … og vises igjen med flere', !!chips47 && !chips47.hidden);

      // Fase 48: Logg – underfaner, stripe i stedet for dobbelt ikon, måned, lenke fra tidslinjen, tomme rekorder, statistikk per måned
      var g48 = w.Engine.newGame('kaffebar', 'Firma48', 'Ola 48');
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (k) { g48.ui.unlocked[k] = 1; });
      w.Engine.log(g48, 'good', 'Linje i måned 1');
      g48.day = 45;
      w.Engine.inArea('privat', function () { w.Engine.log(g48, 'good', '❤️ Linje i måned 2'); });
      w.Timeline.add(g48, '💍', 'Et øyeblikk på dag 45');
      g48.yearHistory = [{ year: 1, revenue: 1, profit: 1, valuation: 1, employees: 1, subsidiaries: 0, netWorth: 1, leader: 'X', generation: 1 }];
      g48.monthHistory = [1, 2, 3, 4].map(function (i) { return { endDay: i * 30, valuation: i * 1000, revenue: i * 100, cost: 50, profit: 50, employees: 1, netWorth: 1000 }; });
      w.UI.render(g48, 0); w.UI.showTab('logg'); w.UILog.showSub('hendelser'); w.UI.render(g48, 0);
      var logCard48 = w.document.getElementById('log').closest('.card'), statCard48 = w.document.getElementById('stats-chart').closest('.card');
      report('Fase 48: loggen står først, i underfanen Hendelser', logCard48.dataset.sub === 'hendelser' && w.getComputedStyle(statCard48).display === 'none' &&
        !!w.document.querySelector('.subnav[data-tab="logg"] [data-lsub-btn="historie"]'));
      var li48 = w.document.querySelector('#log li[data-area="privat"]');
      report('Fase 48: området er en stripe, ikke et ekstra ikon', !!li48 && !w.document.querySelector('#log .log-icon') && parseFloat(w.getComputedStyle(li48).borderLeftWidth) >= 2,
        li48 ? w.getComputedStyle(li48).borderLeftWidth : 'ingen linje: ' + text(w, 'log').slice(0, 80));
      var month48 = w.document.getElementById('log-month');
      report('Fase 48: loggen kan vises per måned', !month48.hidden && month48.options.length === 3, month48.options.length + ' valg');
      w.UILog.showSub('historie'); w.UI.render(g48, 0);
      var dayLink48 = w.document.querySelector('#timeline [data-log-day="45"]');
      report('Fase 48: datoen i tidslinjen lenker til loggen', !!dayLink48);
      if (dayLink48) dayLink48.click();
      report('Fase 48: lenken viser måneden i loggen', w.document.body.dataset.loggSub === 'hendelser' && month48.value !== '' &&
        w.document.querySelectorAll('#log li').length === 1 && /måned 2/.test(text(w, 'log')), text(w, 'log'));
      month48.value = ''; month48.dispatchEvent(new w.Event('change', { bubbles: true }));
      w.UILog.showSub('historie'); w.UI.render(g48, 0);
      report('Fase 48: tomme rekorder står på én linje', !w.document.querySelector('#records .record.empty') && /Ingen rekorder ennå|Ikke satt ennå/.test(text(w, 'records')), text(w, 'records').slice(0, 120));
      report('Fase 48: statistikken er måned for måned i år 2', /måned for måned/.test(w.document.getElementById('stats-chart').getAttribute('aria-label') || '') ||
        /per måned/.test(w.document.getElementById('stats-chart').getAttribute('aria-label') || ''), w.document.getElementById('stats-chart').getAttribute('aria-label'));
      var tlLi48 = w.document.querySelector('#timeline .tl-items li');
      report('Fase 48: tidslinjen har datoen i egen kolonne på PC', !!tlLi48 && (w.innerWidth <= 560 || w.getComputedStyle(tlLi48).gridTemplateColumns.split(' ').length === 3));
      w.UILog.showSub('hendelser');
      var a48 = w.Achievements.LIST.filter(function (a) { return !g48.achievements[a.id]; }).slice(0, 2);
      w.Array.prototype.slice.call(w.document.querySelectorAll('#toasts .toast')).forEach(function (t) { t.remove(); });
      g48.achievements[a48[0].id] = g48.day; w.UI.render(g48, 0);
      g48.achievements[a48[1].id] = g48.day; w.UI.render(g48, 0);
      var toasts48 = Array.prototype.map.call(w.document.querySelectorAll('#toasts .toast'), function (t) { return t.textContent; })
        .filter(function (t) { return /restasjon/.test(t); });
      // Fase 50: flere prestasjoner på rad blir ett varsel (men begge nevnes)
      report('Fase 50: to prestasjoner samme dag blir ett varsel med begge', toasts48.length === 1 && /2 nye prestasjoner/.test(toasts48[0]) &&
        toasts48[0].indexOf(a48[0].title) >= 0 && toasts48[0].indexOf(a48[1].title) >= 0, toasts48.join(' | '));

      // Fase 49: Oversikt – kassa den 1., resultatet med beløp og måned, ikke samme råd to ganger, kort kasse på mobil
      var g49 = w.Engine.newGame('kaffebar', 'Firma49', 'Ola 49');
      ['oversikt', 'drift', 'marked', 'ansatte', 'privat', 'logg'].forEach(function (k) { g49.ui.unlocked[k] = 1; });
      g49.day = 61;
      g49.monthHistory = [{ endDay: 30, profit: 3000, cashChange: 1000, cash: 11000 }, { endDay: 60, profit: 1000, cashChange: 2500, cash: 13500 }];
      g49.lastMonthProfit = 1000;
      g49.money = 13500; g49.month.startCash = 13500;
      g49.person.stress = 95;
      w.UI.render(g49, 0); w.UI.showTab('oversikt'); w.UI.render(g49, 0);
      var kpi49 = function (key) { var c = w.document.querySelector('#ov-kpis [data-kpi="' + key + '"] .kpi-trend'); return c ? c.textContent + '|' + c.className : ''; };
      report('Fase 49: kassa den 1. viser forrige måned', /▲ \+.* i feb\.\|.*good/.test(kpi49('cash')), kpi49('cash'));
      report('Fase 49: resultatet sier hvor mye og mot hvilken måned', /^▼ .*2.*mot jan\.\|/.test(kpi49('profit')), kpi49('profit'));
      g49.day = 66; w.UI.render(g49, 0);
      report('Fase 49: uendret kasse midt i måneden er ikke grønn', /uendret.*\|.*muted/.test(kpi49('cash')), kpi49('cash'));
      var todo49 = w.Advisor.todo(g49, 3), fig49 = w.Advisor.tabFigures(g49).filter(function (f) { return f.tab === 'privat'; })[0];
      var tile49 = w.document.querySelector('#ov-tabs [data-ov-goto="privat"]');
      report('Fase 49: fanen gjentar ikke rådet med samme emne', todo49.some(function (t) { return t.topic === 'stress'; }) && fig49.topic === 'stress' &&
        !!tile49 && !tile49.querySelector('.ov-hint') && tile49.classList.contains('tone-' + fig49.tone), fig49.hint);
      report('Fase 49: kassa i toppfeltet er kort på smal skjerm', w.innerWidth > 720 ? / kr$/.test(text(w, 'money')) || /mill/.test(text(w, 'money')) : !/ kr$/.test(text(w, 'money')), text(w, 'money'));

      // Fase 50: varsler nede, knapper som sier hva de gjør, hjelpen, innstillinger i faner og hastighet med langt trykk
      report('Fase 50: små varsler står nederst, ikke over menyen', parseFloat(w.getComputedStyle(w.document.getElementById('toasts')).bottom) < w.innerHeight / 2,
        w.getComputedStyle(w.document.getElementById('toasts')).bottom);
      w.UI.showTab('privat'); w.UI.render(g49, 0);
      w.document.getElementById('alert-bell').click();
      var panel50 = w.document.getElementById('alert-panel');
      var snooze50 = panel50 && panel50.querySelector('[data-alert-snooze]'), hide50 = panel50 && panel50.querySelector('[data-alert-dismiss]');
      report('Fase 50: «Utsett» sier til når', !!snooze50 && /^Utsett til 1\. apr/.test(snooze50.textContent), snooze50 ? snooze50.textContent : 'ingen knapp');
      report('Fase 50: «Skjul til det er løst» i bjella', !!hide50 && hide50.textContent === 'Skjul til det er løst', hide50 ? hide50.textContent : 'ingen knapp');
      w.document.getElementById('alert-bell').click();
      var x50 = w.document.querySelector('.status-strip .alert-close[data-alert-dismiss]');
      report('Fase 50: × i statuslinjen forklarer seg', !x50 || x50.getAttribute('aria-label') === 'Skjul til det er løst');
      w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: '?', bubbles: true }));
      var help50 = w.document.getElementById('shortcuts');
      var dd50 = help50 && help50.querySelector('.shortcuts-list dd');
      report('Fase 50: «?» gir innføringen og ordlisten', !!help50 && !!w.document.getElementById('help-coach') &&
        help50.querySelectorAll('.help-words dt').length === w.UIKit.GLOSSARY.length);
      report('Fase 50: forklaringen står rett ved tasten', !!dd50 && w.getComputedStyle(dd50).textAlign !== 'right' &&
        dd50.getBoundingClientRect().left - help50.querySelector('.shortcuts-list dt').getBoundingClientRect().right < 120);
      report('Fase 50: tasten I står i listen', /Innstillinger/.test(help50 ? help50.textContent : ''));
      g49.ui.hintStep = -1;
      w.document.getElementById('help-coach').click();
      report('Fase 50: innføringen kan vises igjen', g49.ui.hintStep === 0 && !w.document.getElementById('shortcuts') && !w.document.getElementById('coach').hidden);
      g49.ui.hintStep = -1; w.UI.render(g49, 0);
      w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'i', bubbles: true }));
      report('Fase 50: tasten I åpner innstillingene', visible(w, 'settings'));
      w.UIKit.showPane('settings-game');
      report('Fase 50: innstillingene har fanene Spill, Systemer, Lagring og Avansert', w.document.querySelectorAll('#settings [data-pane-btn]').length === 4 &&
        !w.document.getElementById('settings-game').hidden && w.document.getElementById('settings-save').hidden &&
        w.document.getElementById('settings-game').contains(w.document.getElementById('sound-toggle')));
      w.document.querySelector('[data-pane-btn="settings-save"]').click();
      report('Fase 50: Lagring viser lagringsplassene', !w.document.getElementById('settings-save').hidden && w.document.getElementById('settings-game').hidden);
      // Fase 129: fanerekken står fast, overskrifter i Spill, import samlet, linjen om enheten og innføringen
      var dlg129 = w.document.getElementById('settings-dialog'), tabs129 = dlg129.querySelector('.pane-tabs'), pos129 = [], hgt129 = [];
      ['settings-game', 'settings-save', 'settings-advanced'].forEach(function (p) {
        w.UIKit.showPane(p); pos129.push(Math.round(tabs129.getBoundingClientRect().top)); hgt129.push(Math.round(dlg129.getBoundingClientRect().height));
      });
      report('Fase 129: fanerekken og dialogen har samme plass og høyde i alle fanene', pos129[0] === pos129[1] && pos129[1] === pos129[2] && hgt129[0] === hgt129[1] && hgt129[1] === hgt129[2],
        pos129.join(',') + ' / ' + hgt129.join(','));
      w.UIKit.showPane('settings-save');
      var pane129 = w.document.getElementById('settings-save');
      pane129.scrollTop = pane129.scrollHeight;
      report('Fase 129: Lagring ruller under fanerekken', pane129.scrollTop > 0 && Math.round(tabs129.getBoundingClientRect().top) === pos129[0], pane129.scrollTop + ' px');
      pane129.scrollTop = 0;
      var exp129 = w.document.getElementById('export-save'), imp129 = w.document.getElementById('import-slot');
      var heads129 = Array.prototype.map.call(pane129.querySelectorAll('h3'), function (x) { return x.textContent; });
      report('Fase 129: «Hent inn til» står ved importen, ikke over «Last ned lagring»', heads129.join(',') === 'Lagringsplasser,Eksport,Import' &&
        !!(exp129.compareDocumentPosition(imp129) & 4) && !!(imp129.compareDocumentPosition(w.document.getElementById('save-code')) & 4), heads129.join(','));
      w.UIKit.showPane('settings-game');
      var gh129 = Array.prototype.map.call(w.document.querySelectorAll('#settings-game h3'), function (x) { return x.textContent; });
      var mus129 = w.document.getElementById('music-toggle'), was129 = mus129.checked;
      if (was129) mus129.click();
      var hintOff129 = w.document.getElementById('music-hint').hidden;
      mus129.click();
      var hintOn129 = !w.document.getElementById('music-hint').hidden;
      if (!was129) mus129.click();
      report('Fase 129: Spill har overskriftene Tid, Lyd og Visning, og musikkforklaringen bare med musikk på', gh129.join(',') === 'Tid,Lyd,Visning' && hintOff129 && hintOn129, gh129.join(','));
      report('Fase 129: linjen om enheten og knappen for innføringen', /alle spill på denne enheten/.test(text(w, 'settings-device')) && !!w.document.getElementById('restart-intro'));
      // Fase 130: tekststørrelse, høy kontrast og farger for fargeblinde
      var root130 = w.document.documentElement, body130 = w.document.body;
      var fs0 = parseFloat(w.getComputedStyle(body130).fontSize);
      var svgText130 = w.document.querySelector('.map .marker text');
      var svg0 = svgText130 ? w.getComputedStyle(svgText130).fontSize : '';
      w.document.querySelector('[data-text-choice="xl"]').click();
      var fs1 = parseFloat(w.getComputedStyle(body130).fontSize);
      var svg1 = svgText130 ? w.getComputedStyle(svgText130).fontSize : '';
      report('Fase 130: «Størst» gjør teksten 30 % større, men ikke tekst i kartet', root130.getAttribute('data-text') === 'xl' && Math.abs(fs1 / fs0 - 1.3) < 0.02 && svg0 === svg1 &&
        w.document.querySelector('[data-text-choice="xl"]').getAttribute('aria-pressed') === 'true', fs0 + ' → ' + fs1 + ' px, kart ' + svg0 + '/' + svg1);
      report('Fase 130: tekststørrelsen lagres i innstillingene', JSON.parse(w.localStorage.getItem('konglomerat-settings')).textSize === 'xl');
      w.document.querySelector('[data-text-choice="normal"]').click();
      report('Fase 130: «Vanlig» setter størrelsen tilbake', !root130.hasAttribute('data-text') && parseFloat(w.getComputedStyle(body130).fontSize) === fs0);
      var css130 = function (n) { return w.getComputedStyle(root130).getPropertyValue(n).trim(); };
      var muted0 = css130('--muted'), good0 = css130('--good'), bad0 = css130('--bad');
      var ct130 = w.document.getElementById('contrast-toggle');
      ct130.click();
      report('Fase 130: høy kontrast gir sterkere tekst', root130.getAttribute('data-contrast') === 'high' && css130('--muted') !== muted0, muted0 + ' → ' + css130('--muted'));
      ct130.click();
      var cv130 = w.document.getElementById('cvd-toggle');
      cv130.click();
      var good1 = css130('--good'), bad1 = css130('--bad');
      var hue130 = function (c) {   // fargetone fra #rrggbb
        var m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c); if (!m) return -1;
        var r = parseInt(m[1], 16) / 255, g = parseInt(m[2], 16) / 255, b = parseInt(m[3], 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
        if (!d) return 0; var hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (hh * 60 + 360) % 360;
      };
      var gh = hue130(good1), bh = hue130(bad1);
      report('Fase 130: fargeblind-valget gjør bra blått og dårlig oransje', root130.getAttribute('data-cvd') === 'on' && gh > 190 && gh < 230 && bh > 15 && bh < 40,
        good0 + '/' + bad0 + ' → ' + good1 + '/' + bad1);
      var pill130 = w.document.createElement('span'); pill130.className = 'pill bad'; pill130.textContent = 'Tap'; w.document.getElementById('settings-game').appendChild(pill130);
      report('Fase 130: merker får tegn i tillegg til farge, og børsterminalen følger med', /✕/.test(w.getComputedStyle(pill130, '::before').content) &&
        hue130(w.getComputedStyle(root130).getPropertyValue('--term-up').trim()) > 190 && w.UIKit.colors().cvd === true, w.getComputedStyle(pill130, '::before').content);
      pill130.remove();
      cv130.click();
      report('Fase 130: fargene går tilbake når valget skrus av', !root130.hasAttribute('data-cvd') && css130('--good') === good0 && w.UIKit.colors().cvd === false);
      w.document.querySelector('[data-pane-btn="settings-save"]').click();
      // Fase 90: fokusmodus i innstillingene og på startskjermen
      w.document.querySelector('[data-pane-btn="settings-systems"]').click();
      var sys90 = w.document.querySelectorAll('#systems-list input[data-system]');
      report('Fase 90: Systemer har en bryter per system, alle på', sys90.length === w.Focus.list().length && [].every.call(sys90, function (c) { return c.checked; }),
        sys90.length + ' brytere');
      // Spillet i innstillingene er spillet som går (lagres med en gang), ikke g49.
      w.localStorage.setItem('konglomerat-test-answer', 'no');
      w.__lastQuestion = '';
      var used90 = w.Focus.list().filter(function (x) { return w.Focus.inUse(w.Save.load(), x.id); })[0];
      var free90 = w.Focus.list().filter(function (x) { return !w.Focus.inUse(w.Save.load(), x.id); })[0];
      if (free90) {
        w.document.getElementById('sys-' + free90.id).click();
        report('Fase 90: et system som ikke er i bruk, skrus av uten spørsmål (' + free90.label + ')', !w.Focus.on(w.Save.load(), free90.id) && !w.__lastQuestion &&
          !w.document.getElementById('sys-' + free90.id).checked && w.document.getElementById('sys-' + free90.id).closest('.system-row').classList.contains('off'));
        w.document.getElementById('sys-' + free90.id).click();
        report('Fase 90: og på igjen', w.Focus.on(w.Save.load(), free90.id) && w.document.getElementById('sys-' + free90.id).checked);
      }
      if (used90) {
        w.document.getElementById('sys-' + used90.id).click();
        report('Fase 90: et system i bruk spør først, og «Avbryt» lar det stå på (' + used90.label + ')', w.__lastQuestion === w.Focus.offQuestion(w.Save.load(), used90.id) &&
          w.Focus.on(w.Save.load(), used90.id) && w.document.getElementById('sys-' + used90.id).checked, w.__lastQuestion);
      }
      w.localStorage.removeItem('konglomerat-test-answer');
      var start90 = w.document.querySelectorAll('#start-systems-list input[data-system]');
      // Fase 91: avskrudde systemer forsvinner (testspillet g49 tegnes med rom og fotball av)
      w.Focus.set(g49, 'space', false); w.Focus.set(g49, 'football', false);
      w.UI.render(g49, 0);
      var gone91 = function (id) { var n = w.document.getElementById(id); return !!n && n.hasAttribute('data-system-off'); };
      var klubb91 = w.document.querySelector('[data-psub-btn="klubb"]');
      report('Fase 91: kortene for romselskapet og fotballklubben er borte', gone91('space-card') && gone91('ov-space-card') && gone91('football-card') &&
        gone91('football-team-card') && !gone91('investments-card'));
      report('Fase 91: underfanen Klubben er borte', !!klubb91 && klubb91.hasAttribute('data-system-off') && w.getComputedStyle(w.document.getElementById('space-card')).display === 'none');
      var achN91 = w.Focus.achievements(g49).length;
      report('Fase 91: prestasjonene fra rom og fotball telles ikke', achN91 < w.Achievements.LIST.length);
      w.Focus.set(g49, 'space', true); w.Focus.set(g49, 'football', true);
      w.UI.render(g49, 0);
      report('Fase 91: og kommer tilbake når de skrus på', !gone91('space-card') && !gone91('football-card') && !klubb91.hasAttribute('data-system-off'));
      // Fase 92: søket (Ctrl+K)
      var s92 = w.Engine.newGame('kaffebar', 'Firma92', 'Ola 92');
      w.DevTools.apply(s92, 'unlock');
      s92.money = 1e9;
      w.Group.establish(s92, Object.keys(w.Config.sectors)[0], 'norge');
      var first92 = function (q) { var r = w.UISearch.find(s92, q)[0]; return r ? r.label : ''; };
      report('Fase 92: «lån», «forsikring» og «direktør» finner handlingene', first92('lån') === 'Ta opp lån' && first92('forsikring') === 'Forsikring' &&
        first92('direktør') === 'Ansett direktør', [first92('lån'), first92('forsikring'), first92('direktør')].join(' | '));
      var sub92 = s92.subsidiaries[0];
      var co92 = sub92 && w.UISearch.find(s92, sub92.name.split(' ')[0]).filter(function (r) { return r.kind === 'company'; })[0];
      report('Fase 92: søket finner selskapene', !!co92 && co92.id === sub92.id, sub92 && sub92.name);
      var labels92 = w.UISearch.index(s92).map(function (r) { return r.label; });
      report('Fase 92: korttitlene er uten «i»-knappen og merkelapper', labels92.indexOf('Kundetilfredshet') >= 0 &&
        !labels92.some(function (l) { return /^(Børsi|Patenteri|Megaprosjekteri)$|Garasjefasen/.test(l); }), labels92.join(', '));
      w.Focus.set(s92, 'football', false);
      report('Fase 92: avskrudde systemer finnes ikke', !w.UISearch.find(s92, 'fotball').length && !w.UISearch.index(s92).some(function (r) { return /Fotball/.test(r.label); }));
      var s92b = w.Engine.newGame('kaffebar', 'Firma92b', 'Ola 92');
      report('Fase 92: låste faner finnes ikke', !w.UISearch.find(s92b, 'direktør').length && !!w.UISearch.find(s92b, 'lån').length);
      w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
      var in92 = w.document.getElementById('search-input');
      report('Fase 92: Ctrl+K åpner søket med fokus i feltet', w.UISearch.isOpen() && w.document.activeElement === in92);
      in92.value = 'forsikring'; in92.dispatchEvent(new w.Event('input'));
      in92.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      report('Fase 92: Enter hopper til kortet', !w.UISearch.isOpen() && w.UI.activeTab() === 'finans', w.UI.activeTab());
      w.document.getElementById('open-search').click();
      in92.value = 'lån'; in92.dispatchEvent(new w.Event('input'));
      in92.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      var act92 = w.document.querySelector('.search-item.active');
      report('Fase 92: piltastene velger', !!act92 && act92.id === 'search-opt-1' && in92.getAttribute('aria-activedescendant') === 'search-opt-1');
      in92.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      report('Fase 92: Esc lukker, også over andre vinduer, og knappen står i toppfeltet', !w.UISearch.isOpen() && !!w.document.querySelector('.topbar #open-search'));
      // Fase 93: verdikjeden over taket og antall ansatte med mellomrom
      var s93 = w.Engine.newGame('kaffebar', 'Firma93', 'Ola 93');
      w.DevTools.apply(s93, 'unlock'); s93.money = 1e12;
      var ch93 = w.Config.group.chains[0], ch93b = w.Config.group.chains.filter(function (c) { return c.from !== ch93.from; })[0];
      w.Group.establish(s93, ch93.from, 'norge'); s93.subsidiaries[0].level = 40;
      w.Group.establish(s93, ch93b.from, 'norge'); s93.subsidiaries[1].level = 4;
      w.UI.render(s93, 0);
      w.document.querySelector('[data-tab-button="konsern"]').click(); w.UIGroup.showSub('konsern'); w.UI.render(s93, 0);
      var chains93 = text(w, 'chains');
      report('Fase 93: verdikjeden sier «full effekt (N nivåer)» over taket og «4 av 10 nivåer til full effekt» før', /full effekt \(\d+ nivåer\)/.test(chains93) &&
        /4 av 10 nivåer til full effekt/.test(chains93) && !/\d{2,} av 10 nivåer/.test(chains93), chains93.slice(0, 300));
      report('Fase 93: antall ansatte har mellomrom i tabellen', / \d{1,3}[\s ]\d{3} ansatte/.test(text(w, 'subsidiaries')), text(w, 'subsidiaries').slice(0, 120));
      // Fase 94: forvalteren i porteføljen
      var s94 = w.Engine.newGame('kaffebar', 'Firma94', 'Ola 94');
      w.DevTools.apply(s94, 'unlock'); s94.money = 1e8; s94.personalWealth = 3e6; s94.person.salary = 40000;
      w.Investments.deposit(s94, 1e6, 'indeks');
      w.UI.render(s94, 0);
      w.document.querySelector('[data-tab-button="privat"]').click(); w.UIPersonal.showSub('penger'); w.UI.render(s94, 0);
      var st94 = w.document.getElementById('steward-balansert');
      report('Fase 94: forvalteren har tre profiler og står av', !!st94 && w.document.querySelectorAll('[id^="steward-"][data-act="personal:stewardStart"]').length === 3 &&
        !w.document.getElementById('steward-stop') && !st94.disabled);
      w.Steward.start(s94, 'balansert');
      for (var d94 = 0; d94 < 32; d94++) { w.Engine.tick(s94); while (s94.decisions.length) w.Engine.resolveDecision(s94, s94.decisions[0].id, s94.decisions[0].choices[s94.decisions[0].choices.length - 1].id); }
      w.UI.render(s94, 0);
      var save94 = text(w, 'portfolio-save');
      report('Fase 94: med forvalter står profilen valgt, «Ta over selv» og rapporten', w.document.getElementById('steward-balansert').getAttribute('aria-pressed') === 'true' &&
        !!w.document.getElementById('steward-stop') && /Forvalteren: satte inn .+ Fondene er verdt/.test(save94) && w.document.getElementById('save-share').disabled, save94.slice(0, 200));
      // Fase 95: forsikring og fast gave via forvalteren
      w.Steward.setInsure(s94, true); w.Steward.setGive(s94, true, 25000, 'klima');
      w.document.querySelector('[data-tab-button="finans"]').click(); w.UI.render(s94, 0);
      var si95 = w.document.getElementById('steward-insure');
      report('Fase 95: forvalteren styrer forsikringene, og bryterne er låst', !!si95 && si95.checked &&
        Array.prototype.every.call(w.document.querySelectorAll('#insurance [data-insure]'), function (c) { return c.disabled; }));
      w.document.querySelector('[data-tab-button="privat"]').click(); w.UIPersonal.showSub('engasjement'); w.UI.render(s94, 0);
      var g95 = w.document.getElementById('steward-give');
      report('Fase 95: fast gave står i veldedighet med beløp, formål og stopp', !!g95 && w.document.getElementById('steward-give-amount').value === '25000' &&
        w.document.getElementById('steward-give-cause').value === 'klima' && !!w.document.getElementById('steward-give-stop'), g95 ? g95.innerText.slice(0, 120) : '');
      // Fase 96: festede tall i Oversikt
      var s96 = w.Engine.newGame('kaffebar', 'Firma96', 'Ola 96');
      w.DevTools.apply(s96, 'unlock'); s96.money = 1e9;
      w.Group.establish(s96, 'kaffebar', 'sverige');
      for (var d96 = 0; d96 < 35; d96++) { w.Engine.tick(s96); while (s96.decisions.length) w.Engine.resolveDecision(s96, s96.decisions[0].id, s96.decisions[0].choices[s96.decisions[0].choices.length - 1].id); }
      w.UI.render(s96, 0);
      w.document.querySelector('[data-tab-button="drift"]').click(); w.UI.render(s96, 0);
      var cards96 = w.document.querySelectorAll('section.card[data-pin]');
      report('Fase 96: kortene med tall har en nål', cards96.length >= 13 && Array.prototype.every.call(cards96, function (c) { return !!c.querySelector('details.pin-menu'); }), cards96.length);
      var menu96 = w.document.querySelector('#chart-card details.pin-menu');
      menu96.open = true; menu96.dispatchEvent(new w.Event('toggle'));
      var items96 = Array.prototype.map.call(menu96.querySelectorAll('[data-pin-toggle]'), function (b) { return b.dataset.pinToggle; });
      report('Fase 96: nåla i grafkortet viser kassa, omsetning og resultat', items96.join() === 'cash,revenue,profit' && !menu96.hidden, items96.join());
      menu96.open = false;
      var sub96 = s96.subsidiaries[0];
      w.Pins.pin(s96, 'employees'); w.Pins.pin(s96, 'cash'); w.Pins.pin(s96, 'sub:' + sub96.id);
      w.document.querySelector('[data-tab-button="oversikt"]').click(); w.UI.render(s96, 0);
      var row96 = w.document.getElementById('ov-pins'), pins96 = row96.querySelectorAll('.kpi-card');
      var lab96 = Array.prototype.map.call(pins96, function (c) { return c.querySelector('.kpi-label').textContent; });
      report('Fase 96: de festede tallene står i Status i rekkefølgen de ble festet', !row96.hidden && lab96.join('|') === 'Ansatte i alt|Kassa|' + sub96.name, lab96.join('|'));
      report('Fase 96: hvert tall kan flyttes, fjernes og åpnes', pins96.length === 3 && pins96[0].querySelector('[data-dir="-1"]').disabled &&
        !pins96[0].querySelector('[data-dir="1"]').disabled && pins96[2].querySelector('[data-dir="1"]').disabled &&
        !!pins96[1].querySelector('[data-pin-remove="cash"]') && !!pins96[1].querySelector('[data-pin-open="cash"]'));
      var all96 = w.document.querySelector('#ov-kpis').closest('section').querySelector('details.pin-menu');
      report('Fase 96: Status har en nål med alle tallene, og den er fylt når noe er festet', !!all96 && all96.dataset.pinMenu === '*' && all96.classList.contains('has-pinned'));
      w.Pins.move(s96, 'cash', -1); w.Pins.unpin(s96, 'employees'); w.UI.render(s96, 0);
      lab96 = Array.prototype.map.call(row96.querySelectorAll('.kpi-label'), function (c) { return c.textContent; });
      report('Fase 96: flyttet og fjernet', lab96.join('|') === 'Kassa|' + sub96.name, lab96.join('|'));
      row96.querySelector('[data-pin-open="sub:' + sub96.id + '"]').click();
      var page96 = w.document.getElementById('sub-page'), pb96 = page96.querySelector('[data-pin-toggle="sub:' + sub96.id + '"]');
      report('Fase 96: «→» åpner siden for selskapet, som sier at resultatet er festet', w.UI.activeTab() === 'konsern' && !page96.hidden && !!pb96 &&
        pb96.getAttribute('aria-pressed') === 'true' && /Festet/.test(pb96.textContent), w.UI.activeTab());
      w.Pins.unpin(s96, 'cash'); w.Pins.unpin(s96, 'sub:' + sub96.id);
      w.document.querySelector('[data-tab-button="oversikt"]').click(); w.UI.render(s96, 0);
      report('Fase 96: uten festede tall er raden skjult', row96.hidden);
      // Fase 98: bud på hele rivalen
      var s98 = w.Engine.newGame('kaffebar', 'Firma98', 'Ola 98');
      w.DevTools.apply(s98, 'unlock'); s98.money = 1e9; s98.day = 41; w.Rivals.ensure(s98);
      w.UI.render(s98, 0);
      w.document.querySelector('[data-tab-button="konsern"]').click(); w.UIGroup.showSub('vekst'); w.UI.render(s98, 0);
      var row98 = w.document.querySelector('#ranking-all [data-action="rival"][data-arg="tinde"]');
      if (row98) row98.click();
      w.UI.render(s98, 0);
      var opts98 = w.document.querySelectorAll('#rival-takeover [data-action="rival-bid"]');
      var p98 = w.Rivals.takeoverPlan(s98, 'tinde', 0.35);
      report('Fase 98: profilen har tre bud med pris og sjanse', opts98.length === 3 && !opts98[1].disabled &&
        opts98[1].textContent.indexOf(w.UIKit.short(p98.price)) >= 0 && /sjanse|halvparten/.test(opts98[1].textContent), opts98.length ? opts98[1].textContent : 'ingen');
      w.document.querySelector('#ranking-all [data-action="rival"][data-arg="nordlys"]').click(); w.UI.render(s98, 0);
      var pr98 = w.document.getElementById('rival-bid-problem');
      report('Fase 98: for stor rival: knappene er grå med grunnen', !!pr98 && /fjerdedel/.test(pr98.textContent) &&
        Array.prototype.every.call(w.document.querySelectorAll('#rival-takeover [data-action="rival-bid"]'), function (x) { return x.disabled; }));
      w.document.querySelector('#ranking-all [data-action="rival"][data-arg="tinde"]').click();
      w.Rivals.bid(s98, 'tinde', 0.35); w.UI.render(s98, 0);
      report('Fase 98: et bud ute viser fristen og «Trekk budet»', /ligger hos styret/.test(text(w, 'rival-bid-status')) && !!w.document.getElementById('rival-withdraw'), text(w, 'rival-bid-status'));
      w.Rivals.complete(s98, 'tinde', s98.ranking.bid.price); w.UI.render(s98, 0);
      var own98 = w.document.getElementById('rival-owned');
      report('Fase 98: kjøpte konsern står som datterkonsern, ikke på listen', !own98.hidden && /Tindegruppen/.test(own98.textContent) && /utbytte/.test(own98.textContent) &&
        !w.document.querySelector('#ranking-all [data-arg="tinde"]'));
      w.UI.render(g49, 0);
      report('Fase 90: startskjermen har de samme bryterne', start90.length === w.Focus.list().length && /alle er på/.test(w.document.getElementById('start-systems-sum').textContent));
      w.UIKit.showPane('settings-game');
      w.document.getElementById('close-settings').click();
      var sel50 = w.document.getElementById('speed-select'), play50 = w.document.getElementById('play'), before50 = sel50.selectedIndex;
      play50.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, button: 0 }));
      await wait(650);
      play50.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true }));
      play50.click();
      report('Fase 50: langt trykk på ▶ bytter hastighet (og starter ikke tiden)', sel50.selectedIndex === (before50 + 1) % sel50.options.length &&
        play50.dataset.speed === sel50.value + 'x' && play50.textContent === '▶', sel50.value + ' / ' + play50.textContent);
      sel50.selectedIndex = before50;

      // Fase 51: tipset dekker ikke kortet det forklarer, startskjermen anbefaler en bransje og kan hente inn en lagring
      var g51 = w.Engine.newGame('kaffebar', 'Firma51', 'Ola 51');
      g51.day = 3; g51.ui.hintStep = 2;
      w.UI.render(g51, 0); w.UI.showTab('drift'); w.UI.render(g51, 0);
      w.scrollTo(0, 0); w.document.getElementById('hours').closest('.card').scrollIntoView({ block: 'start' });
      w.UI.render(g51, 0); w.dispatchEvent(new w.Event('scroll'));
      var coach51 = w.document.getElementById('coach'), cr51 = coach51.getBoundingClientRect(), hr51 = w.document.getElementById('hours').closest('.card').getBoundingClientRect();
      var overlap51 = !(cr51.right <= hr51.left || cr51.left >= hr51.right || cr51.bottom <= hr51.top || cr51.top >= hr51.bottom);
      report('Fase 51: tipset dekker ikke kortet det forklarer', !coach51.hidden && !overlap51, coach51.dataset.place + ' ' + Math.round(cr51.left) + ',' + Math.round(cr51.top));
      report('Fase 51: tipset har en pil mot målet', /arrow-/.test(coach51.className), coach51.className);
      g51.ui.hintStep = 1; w.UI.render(g51, 0);
      report('Fase 51: tips 2 peker på ▶', /arrow-/.test(coach51.className) && coach51.getBoundingClientRect().top > w.document.getElementById('play').getBoundingClientRect().bottom, coach51.dataset.place);
      g51.ui.hintStep = -1; w.UI.render(g51, 0);
      w.UI.showStart(true);
      report('Fase 51: én bransje er «Anbefalt første gang»', w.document.querySelectorAll('#industries .industry-level.recommended').length === 1 &&
        w.document.querySelectorAll('#industries .industry-level').length === Object.keys(w.Config.industries).length);
      report('Fase 51: menyen er skjult bak startskjermen', w.document.body.classList.contains('on-start') && w.getComputedStyle(w.document.getElementById('tabs')).display === 'none');
      var load51 = w.document.getElementById('start-load');
      load51.open = true;
      w.document.getElementById('start-load-code').value = 'ikke en kode';
      w.document.getElementById('start-load-go').click();
      for (var t51 = 0; t51 < 40 && !text(w, 'start-load-status'); t51++) await wait(50);
      report('Fase 51: startskjermen kan hente inn en lagring', !!load51 && /Fant ingen gyldig/.test(text(w, 'start-load-status')), text(w, 'start-load-status'));
      load51.open = false; w.document.getElementById('start-load-code').value = ''; w.document.getElementById('start-load-status').textContent = '';
      w.UI.showStart(false);
      report('Fase 51: menyen kommer tilbake etter start', !w.document.body.classList.contains('on-start'));

      w.UI.showTab('drift'); w.UI.render(g41, 0);
      report('Fase 42: «Hopp til» i Drift er skjult på PC', !dnav || w.innerWidth < 1000 || w.getComputedStyle(dnav).display === 'none');
      w.UI.render(g37, 0);

      // 7c. Toast og animasjonsinnstilling
      w.UI.toast('Test', 'good');
      report('Små varsler (toast) vises', w.document.querySelectorAll('#toasts .toast').length > 0);

      // Fase 31: ytelse i visningen. Hver fane tegnes 20 ganger med en ny spilldag mellom, på en kopi av spillet.
      var ps = w.Save.load();
      w.Engine.ensureFields(ps);
      var slow = [];
      ['oversikt', 'drift', 'marked', 'ansatte', 'konsern', 'finans', 'privat', 'logg'].forEach(function (tab) {
        if (!w.UI.isUnlocked(ps, tab)) return;
        w.UI.showTab(tab);
        var times = [];
        for (var pi = 0; pi < 20; pi++) {
          w.Engine.tick(ps, Math.random);
          ps.decisions = [];
          var t0 = w.performance.now();
          w.UI.render(ps, 0);
          times.push(w.performance.now() - t0);
        }
        times.sort(function (a, b) { return a - b; });
        slow.push(tab + ' ' + times[10].toFixed(1));
        if (times[10] > 16) slow.push('FOR TREG');
      });
      report('Fanene tegnes på under 16 ms (median)', slow.indexOf('FOR TREG') < 0, slow.join(', ') + ' ms');
      w.UI.render(w.Save.load(), 0);
      w.UI.showTab('oversikt');

      // «Mens du spolte»: oppsummeringen vises og kan lukkes
      var cs = w.Save.load();
      w.Engine.ensureFields(cs);
      w.UI.showCatchUp(w.Advisor.catchUp(cs, { day: Math.max(0, cs.day - 30), money: cs.money, valuation: 0, achievements: 0, employees: 0 }, 0));
      var cu = w.document.getElementById('catchup');
      report('Oppsummering etter spoling vises', !cu.hidden && /dager har gått/.test(cu.textContent));
      cu.querySelector('[data-catchup-close]').click();
      report('Oppsummeringen lukkes', cu.hidden);

      // 8. Innstillinger
      w.document.getElementById('open-settings').click();
      report('Innstillingene åpnes med lagringsplasser', visible(w, 'settings') && w.document.querySelectorAll('#slots .slot').length === 3);
      report('Installer som app: manifest, ikon og forklaring', !!w.document.querySelector('link[rel="manifest"]') &&
        !!w.document.querySelector('link[rel="apple-touch-icon"]') && text(w, 'install-status').length > 0, text(w, 'install-status'));
      w.document.querySelector('[data-theme-choice="light"]').click();
      report('Lyst tema kan velges', w.document.documentElement.getAttribute('data-theme') === 'light');
      w.document.querySelector('[data-theme-choice="system"]').click();
      var anim = w.document.getElementById('anim-toggle');
      anim.checked = false; anim.dispatchEvent(new w.Event('change', { bubbles: true }));
      var off = w.document.body.classList.contains('no-anim');
      anim.checked = true; anim.dispatchEvent(new w.Event('change', { bubbles: true }));
      report('Animasjoner kan slås av og på', off && !w.document.body.classList.contains('no-anim'));

      // Fase 54: volumet er grått når lyd og musikk er av, og installeringen er brettet sammen uten tilbud
      var sndT = w.document.getElementById('sound-toggle'), musT = w.document.getElementById('music-toggle');
      var sndWas = sndT.checked, musWas = musT.checked;
      sndT.checked = false; sndT.dispatchEvent(new w.Event('change', { bubbles: true }));
      musT.checked = false; musT.dispatchEvent(new w.Event('change', { bubbles: true }));
      var fxV = w.document.getElementById('fx-volume'), musV = w.document.getElementById('music-volume');
      report('Fase 54: volumglideren er grå når lyd og musikk er av', fxV.disabled && musV.disabled);
      sndT.checked = true; sndT.dispatchEvent(new w.Event('change', { bubbles: true }));
      report('Fase 54: volumglideren virker igjen med lyd på', !fxV.disabled);
      report('Fase 142: hvert volum følger sin egen bryter', !fxV.disabled && musV.disabled && fxV.closest('.setting-row').classList.contains('sub'));
      sndT.checked = sndWas; sndT.dispatchEvent(new w.Event('change', { bubbles: true }));
      musT.checked = musWas; musT.dispatchEvent(new w.Event('change', { bubbles: true }));
      var instBox = w.document.getElementById('install-box');
      report('Fase 54: «Installer som app» er brettet sammen uten tilbud fra nettleseren', !!instBox && !instBox.open);

      // Fase 54: tomt kodefelt, og plassen lagringen hentes inn til
      w.document.getElementById('save-code').value = '  ';
      w.document.getElementById('load-save-code').click();
      report('Fase 54: tomt kodefelt ber deg lime inn først', /Lim inn en lagringslenke først/.test(text(w, 'code-status')), text(w, 'code-status'));
      var impSel = w.document.getElementById('import-slot');
      var free54 = w.Save.firstFree();
      report('Fase 54: henting foreslår første ledige plass', impSel.options.length === 3 && impSel.value === String(free54 || w.Save.activeSlot()), impSel.value + ' / ' + free54);

      // Lagringslenke: lag, og hent inn igjen
      var nameBefore = w.Save.load().business.name;
      w.document.getElementById('copy-save-link').click();
      for (var tries = 0; tries < 40 && !/Kopiert|kopier den selv/.test(text(w, 'link-status')); tries++) await wait(50);
      var linkOut = w.document.getElementById('save-link-out');
      report('Fase 54: lenken står ikke i innlimingsfeltet', w.document.getElementById('save-code').value.trim() === '' &&
        (/Kopiert/.test(text(w, 'link-status')) || (!linkOut.hidden && /#spill=K/.test(linkOut.value))), text(w, 'link-status'));
      var link = '#spill=' + await w.Save.toCode(w.Save.load());
      w.document.getElementById('save-code').value = link;
      impSel.value = String(w.Save.activeSlot());   // erstatt det aktive spillet (spør først)
      report('Lagringslenke lages', /#spill=K[01]\./.test(link), link.slice(0, 60));
      // Fase 25: spørsmålet kommer i spillets egen dialog (UIKit.ask), som testen svarer ja på.
      w.document.getElementById('load-save-code').click();
      for (tries = 0; tries < 40 && !visible(w, 'confirm') && !/hentet inn/.test(text(w, 'code-status')); tries++) await wait(50);
      var askShown = visible(w, 'confirm');
      if (askShown) w.document.getElementById('confirm-ok').click();
      for (tries = 0; tries < 40 && !/hentet inn/.test(text(w, 'code-status')); tries++) await wait(50);
      report('Bekreftelsen vises i spillets egen dialog', askShown || !!w.localStorage.getItem('konglomerat-test-answer'), askShown ? 'dialog' : 'svart på forhånd');
      report('Spillet hentes inn fra lenken', /hentet inn/.test(text(w, 'code-status')) && w.Save.load().business.name === nameBefore, text(w, 'code-status'));
      w.document.getElementById('close-settings').click();
      report('Innstillingene lukkes', !visible(w, 'settings'));

      // Fase 55: bjella teller bare varsler, og forfalte regninger er én linje med «Betal alle»
      var bs = w.Save.load();
      bs.bills = [];
      [1, 2, 3].forEach(function (i) { w.Engine.addBill(bs, 'other', 'Testregning ' + i, 1000 * i, bs.day - 2 - i); bs.bills[bs.bills.length - 1].overdue = true; });
      bs.modifiers = [{ label: 'Kaldt og regnfullt', demandMult: 1.3, costMult: 1, daysLeft: 3, good: true }];
      w.UI.render(bs, 0);
      var bell55 = w.document.getElementById('alert-bell');
      var nAlerts55 = w.Advisor.alerts(bs).filter(function (a) { return !w.Advisor.isDismissed(bs, a) && !w.Advisor.snoozed(bs, a); }).length;
      report('Fase 55: bjella teller ikke effektene', !!bell55 && (bell55.querySelector('.bell-count') || {}).textContent === String(nAlerts55) &&
        /effekt/.test(bell55.getAttribute('aria-label')), bell55 && bell55.getAttribute('aria-label'));
      bell55.click();
      var billRows = Array.prototype.filter.call(w.document.querySelectorAll('#alert-panel .alert'), function (r) { return /forfalte regninger/.test(r.textContent); });
      report('Fase 55: forfalte regninger står i én linje med «Betal alle»', billRows.length === 1 && !!billRows[0].querySelector('[data-alert-pay]') &&
        /3 forfalte regninger/.test(billRows[0].textContent), billRows.map(function (r) { return r.textContent; }).join(' | '));
      var bellAgain = w.document.getElementById('alert-bell');
      if (bellAgain) bellAgain.click();
      w.UI.render(w.Save.load(), 0);
      report('Fase 55: innstillingen «Stopp ved konkursfare» finnes', !!w.document.getElementById('danger-setting') && w.UISettings.dangerPause() >= 0);

      // Fase 54: «Start nytt spill her» på en tom plass stenger deg ikke ute
      var activeBefore = w.Save.activeSlot();
      var emptySlot = w.Save.firstFree();
      if (emptySlot) {
        w.document.getElementById('open-settings').click();
        w.document.querySelector('#slots [data-slot-action="new"][data-slot="' + emptySlot + '"]').click();
        report('Fase 54: startskjermen har «Tilbake til …»', visible(w, 'start') && !w.document.getElementById('start-back').hidden &&
          /Tilbake til/.test(text(w, 'start-back')) && w.Save.activeSlot() === activeBefore, text(w, 'start-back'));
        w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        report('Fase 54: Esc tar deg tilbake til spillet', !visible(w, 'start') && w.Save.activeSlot() === activeBefore && w.Save.load(emptySlot) === null);
      } else report('Fase 54: startskjermen har «Tilbake til …»', false, 'ingen tom plass i testen');

      // Fase 54: lagring som feiler gir et tydelig varsel med «Last ned lagring»
      w.UI.saveFailed();
      var sf = w.document.querySelector('#toasts .save-failed');
      report('Fase 54: feilet lagring gir varsel med «Last ned lagring»', !!sf && /Last ned lagring/.test(sf.textContent));
      if (sf) sf.querySelector('[data-save-failed="close"]').click();
      report('Fase 54: varselet kan lukkes', !w.document.querySelector('#toasts .save-failed'));

      // 8b. Oppstart fra en lagringslenke (#spill=...): ja, nei og ugyldig lenke
      var linkGame = w.Engine.newGame('matbil', 'Lenkebilen', 'Lene Lenke');
      var linkCode = await w.Save.toCode(linkGame);
      var keep = w.localStorage.getItem('konglomerat-save-1');
      async function openLink(answer, hash) {
        var lw = await loadGame({ 'konglomerat-active-slot': '1', 'konglomerat-save-1': keep, 'konglomerat-test-answer': answer }, hash);
        for (var n = 0; n < 60 && !lw.__lastQuestion; n++) await wait(50);
        await wait(150);
        return lw;
      }
      var yes = await openLink('yes', '#spill=' + linkCode);
      report('Lagringslenke ved oppstart: spør først', /Hente inn Lenkebilen/.test(yes.__lastQuestion || ''), yes.__lastQuestion);
      report('Lagringslenke ved oppstart: ja henter inn spillet', yes.Save.load().business.name === 'Lenkebilen' &&
        text(yes, 'biz-name') === 'Lenkebilen' && !/spill=/.test(yes.location.hash), text(yes, 'biz-name'));
      var no = await openLink('no', '#spill=' + linkCode);
      report('Lagringslenke ved oppstart: nei beholder spillet', no.Save.load().business.name !== 'Lenkebilen', no.Save.load().business.name);
      var bad = await openLink('yes', '#spill=K1.ikke-gyldig');
      report('Lagringslenke ved oppstart: ugyldig lenke gir beskjed', /ikke gyldig/.test(bad.__lastQuestion || ''), bad.__lastQuestion);
      report('Lagringslenke ved oppstart: ingen feil', [yes, no, bad].every(function (x) { return x.__errors.length === 0; }),
        [yes, no, bad].map(function (x) { return x.__errors.join(' | '); }).join(' / '));
      w = await loadGame({ 'konglomerat-active-slot': '1', 'konglomerat-save-1': keep });

      // 9. Sluttskjerm med poengsum og dynastitavle (et eget spill som avsluttes)
      var gs = w.Engine.newGame('kaffebar', 'Sluttfirma', 'Ola Slutt');
      gs.personalWealth = 5e6;
      w.Engine.endGame(gs, 'retired', 'Test av sluttskjermen.');
      w.UI.render(gs, 0);
      report('Sluttskjermen viser poengsum', visible(w, 'game-over') && /Poengsum/.test(text(w, 'game-over-score')), text(w, 'game-over-score').slice(0, 60));
      report('Spillet kom på dynastitavlen', w.Save.hall().some(function (r) { return r.family === 'Familien Slutt'; }) &&
        !!w.document.querySelector('#game-over-score .hall-list li.current'));
      w.UI.render(gs, 0);
      report('Samme spill registreres bare én gang', w.Save.hall().filter(function (r) { return r.family === 'Familien Slutt'; }).length === 1);
      // Fase 53: trygg avslutning og «Se tilbake på spillet»
      report('Fase 53: statuslinjer og varsler er skjult når spillet er over', w.document.body.classList.contains('game-ended') &&
        w.getComputedStyle(w.document.getElementById('alerts')).display === 'none');
      w.document.getElementById('restart').click();
      report('Fase 53: «Start på nytt» spør først, med fokus på Avbryt', visible(w, 'confirm') && visible(w, 'game-over') &&
        w.document.activeElement === w.document.getElementById('confirm-cancel'));
      w.document.getElementById('confirm-cancel').click();
      report('Fase 53: Avbryt beholder sluttskjermen', visible(w, 'game-over') && !visible(w, 'start'));
      w.document.getElementById('review-game').click();
      report('Fase 53: «Se tilbake på spillet» lukker sluttskjermen', !visible(w, 'game-over') && !w.document.getElementById('game-over-bar').hidden);
      w.UI.render(gs, 0);
      report('Fase 53: sluttskjermen holder seg lukket ved ny tegning', !visible(w, 'game-over'));
      w.document.getElementById('game-over-bar-show').click();
      report('Fase 53: linja nederst viser sluttskjermen igjen', visible(w, 'game-over') && w.document.getElementById('game-over-bar').hidden);
      report('Fase 53: sluttskjermen har «Last ned lagring»', !!w.document.getElementById('download-end'));

      // Fase 53: et valg som avslutter spillet, spør først
      var es = w.Save.load();
      es.decisions = [{ id: 99904, kind: 'succession', title: 'Tid for å gi stafettpinnen videre?', text: 'Test', data: { voluntary: true },
        choices: [{ id: 'sell', label: 'Selg selskapet', ends: true, hint: 'Spillet er over – ≈ 1 000 poeng.' }, { id: 'continue', label: 'Jobb litt til' }] }];
      w.UI.render(es, 0);
      w.document.querySelector('#decision-choices [data-choice="sell"]').click();
      report('Fase 53: avsluttende valg spør først og viser poengene', visible(w, 'confirm') && /poeng/.test(text(w, 'confirm-text')) && es.decisions.length === 1, text(w, 'confirm-text'));
      w.document.getElementById('confirm-cancel').click();
      report('Fase 53: fokus tilbake på valget etter Avbryt', w.document.activeElement && w.document.activeElement.dataset.choice === 'sell');
      es.decisions = [];
      w.UI.render(es, 0);
      w.UI.render(gs, 0);
      w.UI.showStart(true);
      report('Dynastitavlen vises på startskjermen', /Dine beste dynastier/.test(text(w, 'start-hall')));

      report('Ingen feil til slutt', w.__errors.length === 0, w.__errors.join(' | '));
    } catch (e) {
      report('Testene krasjet', false, e && e.stack ? e.stack.split('\n')[0] : String(e));
    } finally {
      restore();
      var failed = results.filter(function (r) { return !r.ok; }).length;
      window.uiTestResults.done = true;
      window.uiTestResults.passed = results.length - failed;
      window.uiTestResults.failed = failed;
      var sum = document.getElementById('summary');
      sum.textContent = (results.length - failed) + ' av ' + results.length + ' tester bestod.';
      sum.className = failed ? 'fail' : 'ok';
    }
  }

  run();
})();
