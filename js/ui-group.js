// Visning for fase 4: verdenskart, konsern (datterselskaper og direktører), oppkjøp og børs.
var UIGroup = (function () {
  var H, el = {}, handlers;
  var selectedMarket = 'norge';
  var mapView = 'verden';
  var view = null;           // fritt utsnitt etter zoom/dra (null = bruk mapView)
  var dragged = false;       // et klikk rett etter at du har dratt kartet, skal ikke velge land
  var mapKey = null;         // tegn kartet på nytt bare når noe er endret
  var ownedMarkets = null;   // land du hadde selskaper i forrige gang (for animasjonen)
  var newMarkets = {};       // land du nettopp etablerte deg i: id -> tidspunkt
  var filterMarket = null;   // vis bare datterselskaper i dette landet
  var filterSector = null;   // fase 20: ... eller i denne bransjen
  var sortKey = 'problems';   // selskapene som trenger deg, øverst
  var establishSector = 'kaffebar'; // valgt bransje for ny virksomhet (huskes når panelet tegnes på nytt)
  // Fase 26: kartmodus, bryter for verdikjeden og om landskuffen er åpen.
  var mapMode = 'profit', showChains = false, drawerOpen = true;
  try {
    mapMode = localStorage.getItem('konglomerat-map-mode') || 'profit';
    showChains = localStorage.getItem('konglomerat-map-chains') === '1';
  } catch (e) { /* ignorer */ }
  var timeYear = null;       // fase 28: tidsreise – året som vises (null = nå)
  var timePlay = null;       // intervallet når tidsreisen spilles av
  var groupBy = null;        // null = automatisk (land når det er mange), ellers 'none' | 'market' | 'sector'
  var SVG = 'http://www.w3.org/2000/svg';

  function $(id) { return document.getElementById(id); }

  function svg(tag, attrs) {
    var n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }

  function init(hd) {
    handlers = hd;
    H = UI.helpers;
    ['world-map', 'market-detail', 'subsidiaries', 'chains', 'chain-summary', 'directors', 'for-sale', 'buy-competitors', 'stock-panel',
     'group-summary', 'megaprojects', 'space', 'grouprd', 'grouprd-summary', 'ranking', 'ranking-all', 'ranking-summary'].forEach(function (id) { el[id] = $(id); });
    buildMap();
    // Fase 29: underfanene «Konsern» og «Børs og vekst» (huskes i nettleseren). Fase 123: og «Rom og fly».
    var sub = 'konsern';
    try { sub = localStorage.getItem('konglomerat-konsern-sub') || 'konsern'; } catch (e) { /* ignorer */ }
    showSub(sub);
    // Fase 37: delene i bildet (og listen ved siden av) åpner delen i listen under.
    $('space-scene-toggle').addEventListener('click', function () {   // fase 56: brett bildet sammen
      var off = localStorage.getItem('konglomerat-space-scene') === 'off';
      localStorage.setItem('konglomerat-space-scene', off ? 'on' : 'off');
      spaceKey = null;
      if (lastState) renderSpace(lastState);
    });
    $('space-scene').addEventListener('click', function (e) {
      var part = e.target.closest('[data-space-part]');
      if (part) showSpacePart(part.getAttribute('data-space-part'));
    });
    $('space-scene').addEventListener('keydown', function (e) {
      var part = e.target.closest('[data-space-part]');
      if (part && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); showSpacePart(part.getAttribute('data-space-part')); }
    });
    $('konsern-subtabs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-sub-btn]');
      if (!b) return;
      showSub(b.dataset.subBtn);
      try { localStorage.setItem('konglomerat-konsern-sub', b.dataset.subBtn); } catch (err) { /* ignorer */ }
      // Fase 39: raden står fast øverst – har du rullt ned, går du til toppen av den nye underfanen.
      var nav = $('konsern-subtabs').closest('.subnav') || $('konsern-subtabs');
      if (nav.getBoundingClientRect().top <= (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h')) || 0) + 1) window.scrollTo(0, 0);
      if (lastState) render(lastState);
    });

    // Alle knapper i fase 4-panelene bruker data-action.
    document.querySelectorAll('.group-panel').forEach(function (panel) {
      // Fase 125: ny standard for landgruppene når skjermen blir smal eller bred
      if (window.matchMedia) {
        var mq125 = window.matchMedia('(max-width: ' + GROUP_NARROW + 'px)');
        var onMq = function () { subsKey = null; if (lastState) render(lastState); };
        if (mq125.addEventListener) mq125.addEventListener('change', onMq); else if (mq125.addListener) mq125.addListener(onMq);
      }
      panel.addEventListener('click', function (e) {
        var b = e.target.closest('[data-action]');
        if (!b || b.disabled) return;
        var a = b.dataset.action;
        if (b.dataset.id && a !== 'sub-open' && (el.subsidiaries.contains(b) || $('sub-page').contains(b))) holdOrder(Number(b.dataset.id));   // fase 45 (og fase 66: siden)
        // Fase 66: en side per selskap
        if (a === 'sub-open') { openSub = openSub === Number(b.dataset.id) ? null : Number(b.dataset.id); subPageKey = null; if (lastState) render(lastState);
          if (openSub) { var sp = $('sub-page'); if (sp && sp.scrollIntoView) sp.scrollIntoView({ block: 'nearest', behavior: UISettings.animations() ? 'smooth' : 'auto' }); }
          return; }
        // Fase 68: regionkontor
        if (a === 'region-appoint') {
          var rs = $('region-who-' + b.dataset.arg);
          if (!rs || !rs.value) return;
          var who = rs.options[rs.selectedIndex].textContent, rl = Config.group.regions.find(function (r) { return r.id === b.dataset.arg; });
          UIKit.ask('Gjøre ' + who + ' til regiondirektør for ' + rl.label + '?' + (rs.value.indexOf('sub:') === 0 ? ' Selskapet direktøren kommer fra, står uten leder til du (eller regiondirektøren) ansetter en ny.' : ''),
            { title: 'Regiondirektør', ok: 'Ansett' }, function () { handlers.act('group', 'region', b.dataset.arg, rs.value); });
          return;
        }
        if (a === 'region-close') {
          UIKit.ask('Legge ned regionkontoret for ' + b.dataset.name + '? Regiondirektøren slutter.', { title: 'Regionkontor', ok: 'Legg ned', danger: true }, function () { handlers.act('group', 'regionClose', b.dataset.arg); });
          return;
        }
        // Fase 74: flyselskapet
        if (a.indexOf('air-') === 0 && lastState) { airlineClick(a, b); return; }
        if (a === 'sub-close') { openSub = null; subPageKey = null; if (lastState) render(lastState); return; }
        if (a === 'drawer-toggle') { drawerOpen = !drawerOpen; if (lastState) render(lastState); return; }
        if (a === 'rival') { rivalOpen = rivalOpen === b.dataset.arg ? null : b.dataset.arg; rankKey = null; if (lastState) render(lastState); return; }
        // Fase 98: bud på hele konsernet spør først (pengene trekkes når styret sier ja)
        if (a === 'rival-bid' && lastState) {
          var rb = b.dataset.arg.split(':'), tp = Rivals.takeoverPlan(lastState, rb[0], Number(rb[1])), rr = Rivals.rival(rb[0]);
          UIKit.ask('By ' + H.fmt(tp.price) + ' for hele ' + rr.name + ' (' + Math.round(tp.premium * 100) + ' % over verdien)?' +
            (tp.share ? ' Du eier ' + Math.round(tp.share * 1000) / 10 + ' % fra før, så du betaler bare for resten.' : '') +
            '\n\nStyret svarer innen ' + Config.rivals.takeover.days + ' dager, og sjansen for ja er rundt ' + Math.round(tp.chance * 20) * 5 + ' %. De kan også komme med motbud eller hente en hvit ridder. Pengene trekkes først når handelen er klar.',
            { title: 'Bud på ' + rr.name, ok: 'Legg inn bud' }, function () { handlers.act('group', 'rivalBid', rb[0], rb[1]); });
          return;
        }
        if (a === 'rival-withdraw') { handlers.act('group', 'rivalWithdraw'); return; }
        if (a === 'bulk' && lastState) { askBulk(b.dataset.arg); return; }
        if (a === 'select-market') { selectedMarket = b.dataset.market; if (lastState) render(lastState); return; }
        if (a === 'clear-filter') { filterMarket = null; filterSector = null; if (lastState) render(lastState); return; }
        if (a === 'pay-overdue') { handlers.payOverdue(); return; }   // fase 45
        if (a === 'to-bills') { UI.goTo('drift', 'cashflow'); return; }
        if (a === 'group-name') { handlers.act('group', 'groupName', $('group-name').value); return; }   // fase 45
        if (a === 'subs-more') { subsLimit = Infinity; subsKey = null; if (lastState) render(lastState); return; }   // fase 31
        if (a === 'group-toggle') { setGroupOpen(b.dataset.key, !groupOpen(b.dataset.key)); subsKey = null; if (lastState) render(lastState); return; }   // fase 125
        if (a === 'group-all') { setAllGroups(b.dataset.keys.split(','), b.dataset.arg === 'open'); subsKey = null; if (lastState) render(lastState); return; }
        if (a === 'mega-pick') { megaPick = b.dataset.arg; projectsKey = null; if (lastState) render(lastState); return; }   // fase 34
        if (a === 'mega-sort') { try { localStorage.setItem('konglomerat-mega-sort', b.dataset.arg); } catch (e) {} projectsKey = null; if (lastState) render(lastState); return; }   // fase 65
        if (a === 'build-project') {
          // Fase 65: spørsmålet tar med nytten og kassa etterpå
          var mp = Projects.find(b.dataset.arg), sh65 = UIKit.short, q65 = 'Bygge ' + b.dataset.name + ' for ' + b.dataset.value + '?';
          if (mp && lastState) {
            var gt65 = gainText(lastState, mp, true);
            q65 = 'Bygge ' + mp.label.toLowerCase() + ' for ' + sh65(mp.cost) + '? Kassa går fra ' + sh65(lastState.money) + ' til ' + sh65(lastState.money - mp.cost).replace(/\.$/, '') + '.' +
              (gt65 ? '\n\nVentet nytte med dagens tall: ' + gt65.replace(/\.$/, '') + '.' : '') +
              '\n\nEffekten kommer først når bygget står ferdig om ' + (mp.days || 60) + ' dager.';
          }
          UIKit.ask(q65, { title: 'Nytt megaprosjekt', ok: 'Bygg' }, function () { handlers.buildProject(b.dataset.arg); });
          return;
        }
        if (a.indexOf('space-') === 0) {
          var sa = a.slice(6);
          if (sa === 'found') { UIKit.ask('Starte ' + b.dataset.name + ' for ' + b.dataset.value + '?', { title: 'Romselskap', ok: 'Start' }, function () { handlers.act('space', sa, b.dataset.arg); }); return; }
          if (sa === 'mine' || sa === 'solar' || sa === 'city') {   // fase 38: store beløp – spør først
            var fc = Config.space.frontier, cost38 = sa === 'mine' ? fc.asteroids.ship.cost : sa === 'solar' ? fc.solar.cost : Frontier.extra(b.dataset.arg).cost;
            var what = sa === 'mine' ? 'Sende et gruveskip' : sa === 'solar' ? 'Bygge et solkraftverk i bane' : 'Bygge ' + Frontier.extra(b.dataset.arg).label.toLowerCase() + ' på månen';
            UIKit.ask(what + ' for ' + H.fmt(cost38) + '?', { title: 'Romselskapet', ok: 'Ja' }, function () { handlers.act('space', sa, b.dataset.arg); });
            return;
          }
          if (sa === 'launch') { UIKit.ask('Skyte opp raketten? Sjansen for å lykkes er ' + b.dataset.value + '.', { title: 'Oppskyting', ok: 'Skyt opp' }, function () { handlers.act('space', sa, b.dataset.arg); }); return; }
          handlers.act('space', sa, b.dataset.arg);
          return;
        }
        if (a === 'patent-best') { handlers.act('group', 'patentBest'); return; }
        if (a === 'patents-all') { patentsAll = !patentsAll; patentsKey = null; if (lastState) renderPatents(lastState); return; }   // fase 122
        // Fase 104: den nye byen
        if (a === 'city-site') { citySite = b.dataset.arg; if (cityName === null || lastState && NewCity.sites().some(function (s) { return NewCity.suggestName(lastState, s.id) === cityName; })) cityName = null; cityKey = null; if (lastState) renderNewCity(lastState); return; }
        if (a === 'city-found' && lastState) {
          var cp = NewCity.foundPlan(lastState, citySite, cityName);
          if (cp.problem) { UI.toast(cp.problem, 'warn'); return; }
          UIKit.ask('Grunnlegge ' + String(cityName).trim() + ' ' + cp.site.label.charAt(0).toLowerCase() + cp.site.label.slice(1) + '? Første etappe koster ' + H.fmt(cp.first) +
            ', og hele byen rundt ' + H.fmt(cp.budget) + ' over ' + String(cp.years).replace('.', ',') + ' år. Hver etappe betales fra kassa når den starter.',
            { title: 'Ny by', ok: 'Grunnlegg' }, function () { handlers.act('group', 'cityFound', citySite, String(cityName).trim()); });
          return;
        }   // fase 99: kan angres
        // Fase 64: børsnotering, emisjon og tilbakekjøp spør med tallene; utbytte kan angres.
        if ((a === 'ipo' || a === 'issue' || a === 'buyback' || a === 'dividend') && lastState) {
          var st64 = lastState, pct64 = Engine.formatPercent, sh64 = UIKit.short;
          if (a === 'dividend') { handlers.act('group', 'dividend'); return; }
          var q64, t64, ok64;
          if (a === 'ipo') {
            var ip = Stock.ipoPlan(st64, Number(b.dataset.arg));
            q64 = 'Børsnotere og selge ' + Math.round(ip.share * 100) + ' % av selskapet for ca. ' + sh64(ip.raised) + '? Du eier ' + pct64(ip.ownershipAfter) + ' etterpå.\n\n' +
              'Aksjonærene forventer ' + Math.round(ip.growth * 100) + ' % vekst i resultatet hvert kvartal (rapport hver ' + ip.quarterDays + '. dag). ' +
              ip.limit + ' bom på rad → styret krever tiltak. ' + (ip.canBeFired ? 'Du eier under 50 %, så bommer du igjen etter det, kan du bli sparket.'
                : 'Du eier over 50 %, så du kan ikke bli sparket.') + ' Børsnoteringen kan ikke angres.';
            t64 = 'Børsnotering'; ok64 = 'Børsnoter';
          } else if (a === 'issue') {
            var is = Stock.issuePlan(st64);
            q64 = 'Utstede ' + Engine.num(is.shares) + ' nye aksjer? Du får ca. ' + sh64(is.raised) + ', og eierandelen din synker fra ' + pct64(is.ownership) + ' til ' + pct64(is.ownershipAfter) + '.' +
              (is.ownership >= 50 && is.ownershipAfter < 50 ? ' Da eier du under 50 %, og styret kan sparke deg etter for mange bom.' : '');
            t64 = 'Emisjon'; ok64 = 'Utsted';
          } else {
            var bp = Stock.buybackPlan(st64);
            q64 = 'Kjøpe tilbake ' + Engine.num(bp.shares) + ' aksjer for ca. ' + sh64(bp.cost) + '? Eierandelen din stiger fra ' + pct64(st64.ownership) + ' til ' + pct64(bp.ownership) + ', og pengene går ut av kassa.';
            t64 = 'Tilbakekjøp'; ok64 = 'Kjøp tilbake';
          }
          UIKit.ask(q64, { title: t64, ok: ok64 }, function () { handlers.act('group', a, b.dataset.arg); });
          return;
        }
        // Fase 36: børsnotering, tilbakekjøp og fusjon spør først.
        if ((a === 'spinoff' || a === 'buybackSub' || a === 'merge') && lastState) {
          var st36 = lastState, s36 = Group.find(st36, Number(b.dataset.id)), fmt36 = H.fmt;
          if (!s36) return;
          var q36, t36, ok36;
          if (a === 'spinoff') {
            var pl = Group.spinOffPlan(st36, s36);
            q36 = 'Selge ' + Math.round(pl.share * 100) + ' % av ' + s36.name + ' på børsen for ' + fmt36(pl.net) + ' etter gebyr? Etterpå får du bare ' +
              Math.round((1 - pl.share) * 100) + ' % av overskuddet og verdien.';
            t36 = 'Børsnotering'; ok36 = 'Børsnoter';
          } else if (a === 'buybackSub') {
            q36 = 'Kjøpe tilbake aksjene i ' + s36.name + ' for ' + fmt36(Group.buyBackPrice(st36, s36)) + '?';
            t36 = 'Kjøp tilbake'; ok36 = 'Kjøp';
          } else {
            var o36 = Group.find(st36, Number(b.dataset.arg2)), mp = o36 && Group.mergePlan(st36, s36, o36);
            if (!o36) return;
            q36 = 'Slå sammen ' + s36.name + ' og ' + o36.name + ' til ett selskap på nivå ' + mp.level + '? Det koster ' + fmt36(mp.fee) +
              ' og sparer ca. ' + fmt36(Math.max(0, mp.savings)) + ' i måneden i faste kostnader. Den beste lederen blir.';
            t36 = 'Fusjon'; ok36 = 'Slå sammen';
          }
          UIKit.ask(q36, { title: t36, ok: ok36 }, function () { handlers.act('group', a, Number(b.dataset.id), b.dataset.arg2 ? Number(b.dataset.arg2) : undefined); });
          return;
        }
        if (a === 'sell') {
          var sellId = b.dataset.id ? Number(b.dataset.id) : b.dataset.arg, sellArg2 = b.dataset.arg2;
          UIKit.ask('Selge ' + b.dataset.name + ' for ' + b.dataset.value + '?', { title: 'Selge selskapet', ok: 'Selg', danger: true }, function () {
            handlers.act('group', 'sell', sellId, sellArg2);
          });
          return;
        }
        if (a === 'mars-order') { handlers.act('group', 'marsOrder', marsSector); return; }   // fase 107
        if (a === 'establish') {
          var sel = $('establish-sector');
          handlers.act('group', 'establish', sel.value, selectedMarket);
          return;
        }
        if (a === 'hire-best' && lastState) {
          var best = Group.bestDirector(lastState);
          if (best) handlers.act('group', 'hireDirector', best.id, Number(b.dataset.id));
          return;
        }
        // Fase 63: å bytte ut en direktør spør først, og kan angres
        if (a === 'hire-director' && lastState) {
          var target = $('director-target-' + b.dataset.id);
          if (!target || !target.value) return;
          var cand = lastState.directorCandidates.find(function (d) { return d.id === Number(b.dataset.id); }), tsub = Group.find(lastState, Number(target.value));
          var hire = function () { handlers.act('group', 'hireDirector', Number(b.dataset.id), Number(target.value)); };
          if (cand && tsub && tsub.director) {
            UIKit.ask('Bytte ut ' + tsub.director.name + ' ' + H.stars(tsub.director.skill) + ' med ' + cand.name + ' ' + H.stars(cand.skill) + ' i ' + tsub.name + '? ' +
              tsub.director.name.split(' ')[0] + ' slutter.', { title: 'Ny direktør', ok: 'Bytt ut' }, hire);
          } else hire();
          return;
        }
        // Fase 63: oppkjøp – store kjøp spør først (pris og ventet resultat), og kjøp kan angres samme dag.
        // «Kjøp og slå sammen» spør alltid, siden det ikke kan angres.
        if ((a === 'buy' || a === 'buyComp') && lastState) {
          var st63 = lastState, id63 = Number(b.dataset.id), arg63 = b.dataset.arg2;
          if (a === 'buyComp' && arg63 === 'merge') {
            var cp = st63.competitors.find(function (x) { return x.id === id63; }), pl63 = cp && Group.competitorPlan(st63, cp);
            if (!cp) return;
            UIKit.ask('Kjøpe ' + cp.name + ' for ' + H.fmt(pl63.price) + ' og slå det sammen med ' + st63.business.name + '? Du får kundene deres (ca. +' +
              pl63.customers + ' % kunder), og konkurrenten forsvinner. Det kan ikke angres.', { title: 'Kjøp og slå sammen', ok: 'Kjøp og slå sammen' }, function () {
              handlers.act('group', 'buyComp', id63, 'merge');
            });
            return;
          }
          var price63, what63, res63;
          if (a === 'buy') {
            var fs63 = st63.forSale.find(function (x) { return x.id === id63; });
            if (!fs63) return;
            var fp63 = Group.forSaleProfit(st63, fs63);
            price63 = Group.forSalePrice(st63, fs63); what63 = fs63.name;
            res63 = arg63 === 'without' || !fs63.director ? 'Ventet resultat uten leder ca. ' + signed(fp63.none) + ' i måneden.' :
              'Ventet resultat med ' + fs63.director.name + ' ca. ' + signed(fp63.director) + ' i måneden.';
          } else {
            var cq = st63.competitors.find(function (x) { return x.id === id63; });
            if (!cq) return;
            var pq = Group.competitorPlan(st63, cq);
            price63 = pq.price; what63 = cq.name + ' som datterselskap';
            res63 = 'Ventet resultat uten leder ca. ' + signed(pq.keep.none) + ' i måneden.';
          }
          var go63 = function () { handlers.act('group', a, id63, arg63); };
          if (Group.bigBuy(st63, price63)) {
            UIKit.ask('Kjøpe ' + what63 + ' for ' + H.fmt(price63) + '? Det er ' + Math.round(price63 / Math.max(1, st63.money) * 100) + ' % av kassa. ' + res63,
              { title: 'Stort oppkjøp', ok: 'Kjøp' }, go63);
          } else go63();
          return;
        }
        handlers.act('group', a, b.dataset.id ? Number(b.dataset.id) : b.dataset.arg, b.dataset.arg2);
      });
      // Fase 29: rader som er knapper (rivalene) kan også velges med Enter og mellomrom.
      panel.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target.id === 'group-name') { e.preventDefault(); handlers.act('group', 'groupName', e.target.value); return; }
        if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('li[role="button"][data-action]')) { e.preventDefault(); e.target.click(); }
      });
      panel.addEventListener('change', function (e) {
        if (e.target.dataset.manage) { holdOrder(Number(e.target.dataset.manage)); handlers.act('group', 'manage', Number(e.target.dataset.manage), e.target.value); }
        if (e.target.id === 'air-auto-price') { handlers.act('group', 'airAuto', null, e.target.checked ? 'on' : 'off'); return; }   // fase 103
        if (e.target.dataset.regionAuto) { handlers.act('group', 'regionAuto', e.target.dataset.region, e.target.dataset.regionAuto + ':' + (e.target.checked ? 'on' : 'off')); return; }   // fase 68
        if (e.target.id === 'subs-sort' && lastState) { sortKey = e.target.value; e.target.blur(); render(lastState); }
        if (e.target.id === 'subs-group' && lastState) { groupBy = e.target.value; e.target.blur(); render(lastState); }
        if (e.target.id === 'subs-market' && lastState) { filterMarket = e.target.value || null; e.target.blur(); render(lastState); }
        if (e.target.id === 'subs-sector' && lastState) { filterSector = e.target.value || null; e.target.blur(); render(lastState); }
        if (e.target.id === 'establish-sector' && lastState) { establishSector = e.target.value; e.target.blur(); render(lastState); }
        if (e.target.id === 'mars-sector' && lastState) { marsSector = e.target.value; detailKey = null; e.target.blur(); render(lastState); }   // fase 107
      });
    });
  }

  // ---------- Verdenskart ----------

  function buildMap() {
    var M = World.MAP;
    var root = svg('svg', { viewBox: '0 0 ' + M.width + ' ' + M.height, class: 'map', role: 'group', 'aria-label': 'Verdenskart over konsernet' });
    function line(pts, close) {
      return pts.map(function (q, i) { return (i ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1); }).join(' ') + (close ? ' Z' : '');
    }
    function pathOf(poly) { return line(poly.map(function (p) { return World.project(p[0], p[1]); }), true); }
    // Fase 27: havet med en svak gradient, og et svakt gradnett.
    var defs = root.appendChild(svg('defs', {}));
    var grad = defs.appendChild(svg('radialGradient', { id: 'map-sea-grad', cx: '50%', cy: '42%', r: '70%' }));
    grad.appendChild(svg('stop', { offset: '0%', class: 'sea-a' }));
    grad.appendChild(svg('stop', { offset: '100%', class: 'sea-b' }));
    root.appendChild(svg('path', { d: line(World.outline(), true), class: 'sea' }));
    var grid = root.appendChild(svg('g', { class: 'graticule' }));
    World.graticule().forEach(function (pts) { grid.appendChild(svg('path', { d: line(pts) })); });
    // Fase 27: alle land i verden, fra ekte kartdata. Markedene tegnes for seg, så du kan trykke på dem.
    var marketCodes = {};
    Object.keys(MapData.codes).forEach(function (id) { marketCodes[MapData.codes[id]] = true; });
    var land = root.appendChild(svg('g', { id: 'map-land' }));
    World.WORLD.forEach(function (c) {
      if (!marketCodes[c[0]]) land.appendChild(svg('path', { d: c[1].map(pathOf).join(' '), class: 'land', 'fill-rule': 'evenodd' }));
    });
    var countries = svg('g', { id: 'map-countries' });
    el.countrySize = {};
    Config.markets.forEach(function (m) {
      var polys = World.COUNTRIES[m.id];
      if (!polys) return;
      countries.appendChild(svg('path', { d: polys.map(pathOf).join(' '), class: 'country', 'data-market': m.id, 'fill-rule': 'evenodd' }));
      // Bredden av landets største flate (i kartenheter): avgjør om navnet får plass inni landet.
      var big = polys.reduce(function (a, b) { return b.length > a.length ? b : a; });
      var xs = big.map(function (p) { return World.project(p[0], p[1]).x; });
      el.countrySize[m.id] = Math.max.apply(null, xs) - Math.min.apply(null, xs);
    });
    root.appendChild(countries);
    root.appendChild(svg('g', { id: 'map-lines' }));
    root.appendChild(svg('g', { id: 'map-cities' }));   // fase 24: byene der du har selskaper
    root.appendChild(svg('g', { id: 'map-markers' }));
    root.appendChild(svg('g', { id: 'map-events' }));   // fase 24: nyheter og hendelser i landene
    el['world-map'].appendChild(root);
    el.svg = root;
    el.countries = countries;
    el.lines = root.querySelector('#map-lines');
    el.markers = root.querySelector('#map-markers');
    el.cities = root.querySelector('#map-cities');
    el.events = root.querySelector('#map-events');
    el.tip = H.h('div', { class: 'map-tip', role: 'tooltip', hidden: '' });
    el['world-map'].appendChild(el.tip);
    // Fase 106: Mars som et lite innfelt kart i hjørnet (Mars er ikke på jordkartet).
    var marsBtn = H.h('button', { type: 'button', id: 'mars-inset', class: 'mars-inset', hidden: '', 'aria-label': 'Mars: vis kolonien som marked' });
    var ms = svg('svg', { viewBox: '0 0 80 80', 'aria-hidden': 'true' });
    ms.appendChild(svg('circle', { cx: 40, cy: 40, r: 30, class: 'mars-globe' }));
    [[30, 30, 5], [52, 46, 4], [36, 55, 3], [55, 27, 2.5]].forEach(function (c) { ms.appendChild(svg('circle', { cx: c[0], cy: c[1], r: c[2], class: 'mars-crater' })); });
    ms.appendChild(svg('path', { d: 'M14 36 Q40 30 66 38', class: 'mars-canyon' }));
    ms.appendChild(svg('circle', { cx: 46, cy: 38, r: 4, class: 'mars-colony' }));
    marsBtn.appendChild(ms);
    marsBtn.appendChild(H.h('span', { class: 'mars-name', text: 'Mars' }));
    marsBtn.addEventListener('click', function () { pickMarket('mars'); });
    el['world-map'].appendChild(marsBtn);
    el.mars = marsBtn;

    function pickMarket(id) {
      selectedMarket = id;
      filterMarket = id;
      drawerOpen = true;
      if (lastState) render(lastState);
    }
    root.addEventListener('click', function (e) {
      if (dragged) { dragged = false; return; }
      var g = e.target.closest('[data-market]');
      if (g) pickMarket(g.dataset.market);
    });
    initZoom(root);
    el.markers.addEventListener('keydown', function (e) {
      var g = e.target.closest('[data-market]');
      if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickMarket(g.dataset.market); }
    });
    // Informasjon når du holder musa over (eller tabber til) et land eller prikken.
    ['mouseover', 'focusin'].forEach(function (ev) {
      root.addEventListener(ev, function (e) {
        var g = e.target.closest('[data-market]');
        if (g) showTip(g.dataset.market); else el.tip.hidden = true;
        hotRoutes(g ? g.dataset.market : null);
      });
    });
    ['mouseleave', 'focusout'].forEach(function (ev) {
      root.addEventListener(ev, function () { el.tip.hidden = true; hotRoutes(null); });
    });
    $('map-views').addEventListener('click', function (e) {
      var z = e.target.closest('[data-map-zoom]');
      if (z) { animateTo(World.zoomView(currentView(), z.dataset.mapZoom === 'in' ? 0.7 : 1 / 0.7)); return; }
      var b = e.target.closest('[data-map-view]');
      if (!b) return;
      var from = currentView();
      mapView = b.dataset.mapView;
      view = from;
      animateTo(World.viewBox(mapView), true);
    });
    // Fase 26: kartmodus og bryter for verdikjeden (huskes i nettleseren, ikke i spillet).
    var modeSel = $('map-mode');
    World.MAP_MODES.forEach(function (m) { modeSel.appendChild(H.h('option', { value: m.id, text: m.label })); });
    modeSel.value = mapMode;
    modeSel.addEventListener('change', function () {
      mapMode = modeSel.value;
      try { localStorage.setItem('konglomerat-map-mode', mapMode); } catch (err) { /* ignorer */ }
      if (lastState) renderMap(lastState);
    });
    var chainBox = $('map-chains');
    chainBox.checked = showChains;
    chainBox.addEventListener('change', function () {
      showChains = chainBox.checked;
      try { localStorage.setItem('konglomerat-map-chains', showChains ? '1' : '0'); } catch (err) { /* ignorer */ }
      if (lastState) renderMap(lastState);
    });
  }

  // ---------- Fase 28: lite kart i Oversikt ----------
  // Landene som én flate (bygges én gang), og en prikk per land du har selskaper i. Hele kartet er en knapp til Konsern.
  var miniLand = null, miniKey = null;
  function miniMap(box, state) {
    var stats = {};
    Config.markets.forEach(function (m) { stats[m.id] = World.marketStats(state, m.id); });
    var key = Config.markets.map(function (m) { var st = stats[m.id]; return st.count + ':' + (st.profit >= 0 ? 1 : 0); }).join(',') + '|' + (state.lastMonthProfit >= 0);
    if (key === miniKey && box.firstChild) return;
    miniKey = key;
    if (!miniLand) {
      miniLand = World.WORLD.map(function (c) {
        return c[1].map(function (poly) {
          return poly.map(function (pt, i) { var q = World.project(pt[0], pt[1]); return (i ? 'L' : 'M') + q.x.toFixed(0) + ' ' + q.y.toFixed(0); }).join('') + 'Z';
        }).join('');
      }).join('');
    }
    var M = World.MAP;
    var root = svg('svg', { viewBox: '0 0 ' + M.width + ' ' + M.height, class: 'map mini-map', 'aria-hidden': 'true' });
    root.appendChild(svg('path', { d: World.outline().map(function (q, i) { return (i ? 'L' : 'M') + q.x.toFixed(0) + ' ' + q.y.toFixed(0); }).join('') + 'Z', class: 'sea mini-sea' }));
    root.appendChild(svg('path', { d: miniLand, class: 'land', 'fill-rule': 'evenodd' }));
    var home = World.anchor('norge');
    Config.markets.forEach(function (m) {
      var st = stats[m.id];
      if (!st.count || m.id === 'norge') return;
      var p = World.anchor(m.id);
      var mx = (home.x + p.x) / 2, my = Math.min(home.y, p.y) - Math.abs(home.x - p.x) * 0.15;
      root.appendChild(svg('path', { d: 'M' + home.x + ' ' + home.y + ' Q' + mx + ' ' + my + ' ' + p.x + ' ' + p.y, class: 'route' }));
    });
    Config.markets.forEach(function (m) {
      var st = stats[m.id], isHome = m.id === 'norge';
      if (!st.count && !isHome) return;
      var p = World.anchor(m.id);
      root.appendChild(svg('circle', { cx: p.x, cy: p.y, r: isHome ? 12 : 10,
        class: 'mini-dot ' + (isHome ? 'home ' + (state.lastMonthProfit >= 0 ? 'good' : 'bad') : st.profit >= 0 ? 'good' : 'bad') }));
    });
    box.innerHTML = '';
    box.appendChild(root);
  }

  // ---------- Zoom og dra ----------

  function currentView() { return view || World.viewBox(mapView); }

  function setView(v) {
    anim = null;
    view = v;
    el.tip.hidden = true;
    if (lastState) renderMap(lastState);
  }

  // Fase 27: glir over til et nytt utsnitt (ca. 0,4 s). toNamed = utsnittet er Verden/Europa, så knappen lyser etterpå.
  var anim = null;
  function animateTo(target, toNamed) {
    el.tip.hidden = true;
    var from = currentView();
    var done = function () { anim = null; view = toNamed ? null : target; if (lastState) renderMap(lastState); };
    if (!UISettings.animations() || !window.requestAnimationFrame || document.hidden) { done(); return; }
    var t0 = null, me = {};
    anim = me;
    function frame(ts) {
      if (anim !== me) return;   // et nytt drag eller zoom avbryter
      if (t0 === null) t0 = ts;
      var t = Math.min(1, (ts - t0) / 400), e = 1 - Math.pow(1 - t, 3);
      if (t >= 1) { done(); return; }
      view = { x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, w: from.w + (target.w - from.w) * e, h: from.h + (target.h - from.h) * e };
      if (lastState) renderMap(lastState);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // Skjermpunkt -> kartkoordinater
  function toMap(clientX, clientY) {
    var r = el.svg.getBoundingClientRect(), v = currentView();
    var scale = Math.max(v.w / r.width, v.h / r.height);       // som preserveAspectRatio «meet»
    var offX = (r.width - v.w / scale) / 2, offY = (r.height - v.h / scale) / 2;
    return { x: v.x + (clientX - r.left - offX) * scale, y: v.y + (clientY - r.top - offY) * scale, scale: scale };
  }

  function initZoom(root) {
    root.addEventListener('wheel', function (e) {
      e.preventDefault();
      var p = toMap(e.clientX, e.clientY);
      setView(World.zoomView(currentView(), e.deltaY < 0 ? 0.85 : 1 / 0.85, p.x, p.y));
    }, { passive: false });

    // Dra med én finger/mus, klyp med to fingre.
    var pointers = {}, start = null;
    root.addEventListener('pointerdown', function (e) {
      anim = null;
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      start = { view: currentView(), pointers: JSON.parse(JSON.stringify(pointers)), moved: 0 };
      dragged = false;
    });
    root.addEventListener('pointermove', function (e) {
      if (!pointers[e.pointerId] || !start) return;
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(pointers);
      var p0 = start.pointers[ids[0]];
      if (!p0) return;
      if (ids.length >= 2 && start.pointers[ids[1]]) {
        var a = pointers[ids[0]], b = pointers[ids[1]], a0 = p0, b0 = start.pointers[ids[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y), d0 = Math.hypot(a0.x - b0.x, a0.y - b0.y);
        if (d0 < 10) return;
        var mid = toMap((a.x + b.x) / 2, (a.y + b.y) / 2);
        view = World.zoomView(start.view, d0 / d, mid.x, mid.y);
        dragged = true;
      } else {
        if (e.pointerType === 'touch') return;   // én finger ruller siden; bruk to fingre på kartet
        var dx = e.clientX - p0.x, dy = e.clientY - p0.y;
        if (Math.abs(dx) + Math.abs(dy) < 5 && !dragged) return;
        if (!dragged) { try { root.setPointerCapture(e.pointerId); } catch (err) { /* ignorer */ } }
        dragged = true;
        var scale = toMap(0, 0).scale;
        view = World.panView(start.view, -dx * scale, -dy * scale);
      }
      el.tip.hidden = true;
      if (lastState) renderMap(lastState);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
      root.addEventListener(ev, function (e) {
        delete pointers[e.pointerId];
        start = Object.keys(pointers).length ? { view: currentView(), pointers: JSON.parse(JSON.stringify(pointers)) } : null;
        // Klikket som kommer etter et drag, skal ikke telle; nullstilles litt etter.
        if (dragged) setTimeout(function () { dragged = false; }, 50);
      });
    });
  }

  // Fase 27: rutene til og fra landet under pekeren lyser opp.
  function hotRoutes(id) {
    el.svg.classList.toggle('has-hot', !!id);
    Array.prototype.forEach.call(el.lines.children, function (r) {
      r.classList.toggle('hot', !!id && (r.dataset.a === id || r.dataset.b === id));
    });
  }

  function showTip(id) {
    if (!lastState) return;
    var state = lastState, h = H.h;
    var m = World.market(id);
    var st = World.marketStats(state, m.id);
    var fxv = World.fx(state, m.id);
    el.tip.innerHTML = '';
    el.tip.appendChild(h('strong', { text: m.name + ' · ' + m.city }));
    el.tip.appendChild(h('div', { text: st.count
      ? st.count + (st.count === 1 ? ' selskap' : ' selskaper') + ' · ' + H.short(st.profit) + ' forrige mnd'
      : (m.id === 'norge' ? 'Hjemmemarkedet ditt' : 'Ingen selskaper her ennå') }));
    if (m.id === 'norge') el.tip.appendChild(h('div', { text: '🏛️ Hovedkontoret: ' + H.short(state.lastMonthProfit) + ' forrige mnd' }));
    if (st.flagships) el.tip.appendChild(h('div', { class: 'good', text: '⭐ ' + st.flagships + ' flaggskip' }));   // fase 108
    if (mapMode === 'fit' || mapMode === 'risk' || mapMode === 'tax') {
      var v = World.mapValue(state, m.id, mapMode, establishSector);
      el.tip.appendChild(h('div', { class: v.level === 'good' ? 'good' : v.level === 'bad' ? 'bad' : 'muted', text: v.text }));
    }
    if (m.fxVolatility) el.tip.appendChild(h('div', { class: 'muted', text: m.currency + ' ' + (fxv >= 1 ? '+' : '−') + Math.abs(Math.round((fxv - 1) * 100)) + ' % mot kronen' }));
    var mod = state.marketModifiers[m.id];
    if (mod) el.tip.appendChild(h('div', { class: mod.mult > 1 ? 'good' : 'bad', text: mod.label + ' (' + mod.days + ' d)' }));
    el.tip.appendChild(h('div', { class: 'muted', text: 'Klikk for detaljer' }));
    el.tip.hidden = false;
    var wrap = el['world-map'].getBoundingClientRect();
    var dotEl = el.markers.querySelector('[data-market="' + id + '"] .dot');
    if (!dotEl) return;
    var dot = dotEl.getBoundingClientRect();
    var x = dot.left + dot.width / 2 - wrap.left;
    var y = dot.top - wrap.top;
    el.tip.style.left = Math.max(8, Math.min(wrap.width - el.tip.offsetWidth - 8, x - el.tip.offsetWidth / 2)) + 'px';
    var top = y - el.tip.offsetHeight - 8;
    el.tip.style.top = (top < 4 ? dot.bottom - wrap.top + 8 : top) + 'px';
  }

  function renderMap(state) {
    // Fase 106: det innfelte Mars-kartet når kolonien er et marked.
    var marsOpen = Mars.open(state);
    if (el.mars) {
      el.mars.hidden = !marsOpen;
      el.mars.setAttribute('aria-pressed', String(selectedMarket === 'mars'));
      el.mars.classList.toggle('storm', !!Mars.stormNow(state));
      el.mars.title = Mars.stormNow(state) ? 'Mars: støvstorm' : 'Mars: kolonien';
    }
    if (!marsOpen && selectedMarket === 'mars') selectedMarket = 'norge';
    var vb = currentView();
    el.svg.setAttribute('viewBox', vb.x + ' ' + vb.y + ' ' + vb.w + ' ' + vb.h);
    document.querySelectorAll('[data-map-view]').forEach(function (b) {
      b.setAttribute('aria-pressed', !view && b.dataset.mapView === mapView ? 'true' : 'false');
    });
    var zin = document.querySelector('[data-map-zoom="in"]'), zout = document.querySelector('[data-map-zoom="out"]');
    if (zin) zin.disabled = vb.w <= World.MIN_WIDTH + 1;
    if (zout) zout.disabled = vb.w >= World.MAP.width - 1;

    // Nye land siden sist: animer ruten og prikken en gang.
    var owned = {};
    state.subsidiaries.forEach(function (s) { owned[s.market] = true; });
    var now = Date.now();
    if (ownedMarkets) Object.keys(owned).forEach(function (id) {
      if (!ownedMarkets[id] && id !== 'norge') {
        newMarkets[id] = now;
        if (UI.toast) UI.toast('🌍 Konsernet er etablert i ' + World.market(id).name + '!', 'good');
      }
    });
    ownedMarkets = owned;
    Object.keys(newMarkets).forEach(function (id) { if (now - newMarkets[id] > 3000) delete newMarkets[id]; });

    // Tegn bare på nytt når noe er endret (ellers starter animasjonene om igjen).
    var stats = {};
    // Fase 28: i tidsreisen vises antallet selskaper per land det året, uten resultat, byer og hendelser.
    var past = timeYear ? World.mapTimeline(state).find(function (y) { return y.year === timeYear; }) : null;
    if (timeYear && (!past || timeYear >= Math.ceil(state.day / (Config.monthLength * 12)))) { past = null; }
    Config.markets.forEach(function (m) {
      var n = past ? past.markets[m.id] || 0 : 0;
      stats[m.id] = past ? { count: n, levels: n, profit: 0, subs: [] } : World.marketStats(state, m.id);
    });
    renderTimeBar(state, past);
    var key = [past ? 'y' + past.year : 'live', vb.x.toFixed(1), vb.y.toFixed(1), vb.w.toFixed(1), selectedMarket, drawerOpen, Object.keys(newMarkets).join('+'), mapMode, showChains, establishSector,
      state.lastMonthProfit >= 0, Config.markets.map(function (m) { return state.money >= Group.setupCost(establishSector, m.id) ? 1 : 0; }).join('')].join('|') + '|' +
      Config.markets.map(function (m) {
        var st = stats[m.id], mod = state.marketModifiers[m.id];
        return st.count + ':' + st.levels + ':' + (st.flagships || 0) + ':' + Math.round(st.profit / 1000) + ':' + (mod ? mod.label : '');
      }).join(',') + '|' + state.subsidiaries.map(function (s) { return s.city; }).join(',') + '|' +
      Group.chains(state).map(function (c) { return c.strength ? 1 : 0; }).join('') + '|' +
      Config.markets.map(function (m) { var n = News.latestFor(state, m.id, 30); return n ? n.day : ''; }).join(',') +
      (state.newCity ? '|nc' + state.newCity.stage + (state.newCity.done ? 'd' + state.newCity.people : '') : '') +   // fase 105: den nye byen
      (mapMode === 'routes' && state.airline ? '|' + state.airline.routes.map(function (r) { return r.to + r.weekly + ':' + r.price + ':' + r.type; }).join(',') + Math.round(state.airline.fuel * 50) + (UISettings.animations() ? 'a' : '') : '');   // fase 74 (fase 76: flyene)
    if (key === mapKey) return;
    mapKey = key;

    var k = vb.w / World.MAP.width;   // mindre prikker og tekst når kartet er zoomet inn
    var home = World.anchor('norge');
    el.svg.classList.toggle('has-sel', drawerOpen && !!selectedMarket);
    // Fase 26: landene får farge etter kartmodus.
    Array.prototype.forEach.call(el.countries.children, function (path) {
      var id = path.dataset.market;
      var most = past ? Math.max.apply(null, Object.keys(past.markets).map(function (x) { return past.markets[x]; }).concat([1])) : 0;
      var v = past ? (stats[id].count ? { level: 'good', t: Math.max(0.25, Math.ceil(stats[id].count / most * 4) / 4) } : { level: 'none', t: 0 })
        : mapMode === 'none' ? { level: 'none', t: 0 } : World.mapValue(state, id, mapMode, establishSector);
      path.setAttribute('class', 'country lv-' + v.level + (id === selectedMarket ? ' selected' : '') + (stats[id].count || id === 'norge' ? ' mine' : ''));
      path.style.fillOpacity = v.level === 'none' ? '' : v.level === 'neutral' ? '0.55' : String(0.15 + 0.6 * v.t);
    });
    el.lines.innerHTML = '';
    el.markers.innerHTML = '';
    el.cities.innerHTML = '';
    el.events.innerHTML = '';
    el.eventBoxes = [];
    if (!past) renderMapLife(state, k);
    var labelItems = [], groups = {};
    Config.markets.forEach(function (m) {
      var p = World.anchor(m.id);
      var st = stats[m.id];
      var isHome = m.id === 'norge';
      var isNew = !!newMarkets[m.id];
      var mod = past ? null : state.marketModifiers[m.id];
      if (st.count && !isHome) {
        var mx = (home.x + p.x) / 2, my = Math.min(home.y, p.y) - Math.abs(home.x - p.x) * 0.15;
        el.lines.appendChild(svg('path', { d: 'M' + home.x + ' ' + home.y + ' Q' + mx + ' ' + my + ' ' + p.x + ' ' + p.y,
          class: 'route' + (isNew ? ' new' : '') + (m.id === selectedMarket && drawerOpen ? ' hot' : ''), pathLength: '100', 'data-a': 'norge', 'data-b': m.id }));
      }
      var cls = 'marker' + (isHome ? ' home' : st.count ? ' owned' : '') + (st.count && st.profit < 0 ? ' loss' : '') +
        (m.id === selectedMarket ? ' selected' : '') + (isNew ? ' new' : '') + (mod ? (mod.mult > 1 ? ' boom' : ' unrest') : '');
      var g = svg('g', { 'data-market': m.id, class: cls,
        tabindex: '0', role: 'button', 'aria-label': m.name + (isHome ? ', hovedkontoret' : '') + (st.count ? ', ' + st.count + ' selskaper' : '') +
          (st.count && st.profit < 0 ? ', går med underskudd' : '') + (mod ? ', ' + mod.label.toLowerCase() : '') });
      // Fase 27: prikkene har fast, liten størrelse; antallet selskaper står inni.
      var canOpen = !past && !st.count && !isHome && state.money >= Group.setupCost(establishSector, m.id);
      var r = (st.count ? 7 : canOpen ? 5.5 : 4) * k;
      if (mod) g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: r + 7 * k, class: 'aura' }));
      g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: r + 8 * k, class: 'hit' }));
      if (isHome) {
        // Fase 26: hovedkontoret har eget symbol, med ring for overskudd eller underskudd i hjemmebedriften.
        var hr = Math.max(r, 9 * k);
        g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: hr + 3.5 * k, class: 'hq-ring ' + (past ? 'past' : state.lastMonthProfit >= 0 ? 'good' : 'bad') }));
        g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: hr, class: 'dot' }));
        var s = hr * 0.55;
        g.appendChild(svg('path', { class: 'hq', d: 'M' + (p.x - s) + ' ' + (p.y + s * 0.8) + ' V' + (p.y - s * 0.1) + ' L' + p.x + ' ' + (p.y - s) +
          ' L' + (p.x + s) + ' ' + (p.y - s * 0.1) + ' V' + (p.y + s * 0.8) + ' Z' }));
        r = hr + 3.5 * k;
      } else {
        g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: r, class: 'dot' }));
        if (st.count || canOpen) {
          // Antallet selskaper, eller et svakt «+» der du har råd til å starte noe.
          var num = svg('text', { x: p.x, y: p.y + 3.2 * k, class: st.count ? 'count' : 'plus', 'text-anchor': 'middle' });
          num.style.fontSize = (st.count ? 9 : 10) * k + 'px';
          num.textContent = st.count ? (st.count > 99 ? '99+' : String(st.count)) : '+';
          g.appendChild(num);
        }
      }
      // Fase 108: en liten stjerne over prikken i land med flaggskip.
      if (st.flagships && !past) {
        var sx = p.x + r * 0.9 + 2 * k, sy = p.y - r * 0.9 - 2 * k, R = 7 * k, pts = [];
        for (var si = 0; si < 10; si++) { var rr = si % 2 ? R * 0.45 : R, aa = -Math.PI / 2 + si * Math.PI / 5; pts.push((sx + rr * Math.cos(aa)).toFixed(1) + ',' + (sy + rr * Math.sin(aa)).toFixed(1)); }
        var star = svg('polygon', { points: pts.join(' '), class: 'flag-star' });
        star.appendChild(svg('title', {})).textContent = st.flagships + (st.flagships === 1 ? ' flaggskip' : ' flaggskip') + ' i ' + m.name;
        g.appendChild(star);
      }
      groups[m.id] = g;
      el.markers.appendChild(g);
      var size = 14 * k, text = m.name;
      labelItems.push({ id: m.id, x: p.x, y: p.y, r: r, size: size, text: text, inside: (el.countrySize[m.id] || 0) > text.length * size * 0.56 * 1.25,
        prio: (m.id === selectedMarket ? 100 : 0) + (isHome ? 50 : 0) + (st.count ? 20 + st.levels : 0) + m.size });
    });
    // Fase 26: navnene plasseres så de ikke kolliderer; de som ikke får plass, vises ved peker.
    var spots = World.layoutLabels(labelItems, vb, el.eventBoxes);
    labelItems.forEach(function (it) {
      var pos = spots[it.id];
      if (!pos) { groups[it.id].classList.add('no-label'); return; }
      if (pos.lead) groups[it.id].appendChild(svg('line', { x1: it.x, y1: it.y, x2: pos.lead.x, y2: pos.lead.y, class: 'lead' }));
      var label = svg('text', { x: pos.x, y: pos.y, 'text-anchor': pos.anchor, class: pos.inside ? 'inside' : '' });
      label.style.fontSize = (pos.inside ? it.size * 0.9 : it.size) + 'px';
      label.style.strokeWidth = (3 * k) + 'px';
      label.textContent = it.text;
      groups[it.id].appendChild(label);
    });
    renderLegend(state);
  }

  // Fase 28: tidsreisen – en glider med årene under kartet, og en knapp som spiller av konsernets vekst.
  var timeKey = null;
  function renderTimeBar(state, past) {
    var box = $('map-time');
    if (!box) return;
    var years = Math.max(1, Math.ceil(state.day / (Config.monthLength * 12)));
    var key = years + '|' + (timeYear || 0) + '|' + !!timePlay;
    el.svg.classList.toggle('in-past', !!past);
    if (key === timeKey) return;
    timeKey = key;
    var h = H.h;
    box.innerHTML = '';
    if (years < 2) { box.hidden = true; return; }
    box.hidden = false;
    var shown = timeYear || years;
    var slider = h('input', { type: 'range', min: '1', max: String(years), step: '1', value: String(shown), id: 'map-time-range',
      'aria-label': 'År på kartet', 'aria-valuetext': shown === years ? 'Nå' : 'År ' + shown });
    slider.addEventListener('input', function () {
      stopPlay();
      var y = Number(slider.value);
      setYear(y >= years ? null : y);
    });
    var guessed = past && past.guessed;
    box.appendChild(h('button', { class: 'small secondary', type: 'button', 'data-time': 'play',
      text: timePlay ? '⏸ Stopp' : '▶ Spill av', title: 'Se hvordan konsernet spredte seg år for år' }));
    box.appendChild(h('label', { class: 'map-time-slider' }, [h('span', { class: 'muted small', text: 'År 1' }), slider, h('span', { class: 'muted small', text: 'Nå' })]));
    box.appendChild(h('span', { class: 'map-time-label' + (past ? ' past' : ''), text: past ? 'År ' + past.year + (guessed ? ' (anslått)' : '') : 'Nå (år ' + years + ')' }));
    if (past) box.appendChild(h('button', { class: 'small secondary', type: 'button', 'data-time': 'now', text: 'Tilbake til nå' }));
    box.querySelectorAll('[data-time]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.time === 'now') { stopPlay(); setYear(null); return; }
        if (timePlay) { stopPlay(); if (lastState) renderMap(lastState); return; }
        startPlay();
      });
    });
    if (past && guessed) box.title = 'Gamle lagringer: året er anslått ut fra når selskapene du har nå, ble startet.';
    else box.removeAttribute('title');
  }

  function setYear(y) {
    timeYear = y;
    mapKey = null;
    if (lastState) renderMap(lastState);
  }
  function stopPlay() { if (timePlay) { clearInterval(timePlay); timePlay = null; timeKey = null; } }
  function startPlay() {
    if (!lastState) return;
    var years = Math.max(1, Math.ceil(lastState.day / (Config.monthLength * 12)));
    timeYear = 1;
    timePlay = setInterval(function () {
      if (!lastState || !timeYear || timeYear >= years - 1) { stopPlay(); setYear(null); return; }
      setYear(timeYear + 1);
    }, 1100);
    setYear(1);
  }

  // Fase 26: tegnforklaring under kartet – endres med kartmodusen.
  var legendKey = null;
  function renderLegend(state) {
    var box = $('map-legend');
    if (!box) return;
    var key = mapMode + '|' + showChains + '|' + establishSector;
    if (key === legendKey) return;
    legendKey = key;
    var h = H.h;
    box.innerHTML = '';
    function item(sw, text) { return h('span', { class: 'lg-item' }, [h('span', { class: 'lg-swatch ' + sw, 'aria-hidden': 'true' }), h('span', { text: text })]); }
    // Fase 56: bare det som gjelder kartmodusen står fremme; resten ligger bak «Mer».
    var items = [item('hq', 'Hovedkontoret'), item('dot-owned', 'Selskaper (tallet er antallet)'), item('dot-loss', 'Underskudd')];
    if (showChains) items.push(item('chain', 'Verdikjeden'));
    var rest = [item('dot-none', 'Ikke etablert'), item('dot-plus', 'Du har råd til å starte her'), item('aura', 'Uro eller oppsving'), item('route', 'Konsernet')];
    if (!showChains) rest.push(item('chain', 'Verdikjeden'));
    var modeText = {
      profit: [['good', 'Overskudd'], ['neutral', 'Rundt null'], ['bad', 'Underskudd'], ['none', 'Ingen selskaper']],
      count: [['good', 'Flest selskaper (sterkest farge)'], ['none', 'Ingen selskaper']],
      fit: [['good', 'Passer godt'], ['warn', 'Middels'], ['bad', 'Passer dårlig']],
      risk: [['good', 'Lav'], ['warn', 'Noe'], ['bad', 'Høy risiko']],
      tax: [['good', 'Lav skatt'], ['warn', 'Middels'], ['bad', 'Høy skatt']],
      routes: [['good', 'Belegg over 80 %'], ['warn', '60–80 %'], ['bad', 'Under 60 %'], ['none', 'Ingen rute']]
    }[mapMode];
    if (modeText) {
      var label = World.MAP_MODES.find(function (m) { return m.id === mapMode; }).label;
      if (mapMode === 'fit') label += ' (' + Config.sectors[establishSector].label.toLowerCase() + ')';
      box.appendChild(h('div', { class: 'lg-row' }, [h('strong', { text: label + ':' })].concat(modeText.map(function (t) { return item('land-' + t[0], t[1]); }))));
    }
    box.appendChild(h('div', { class: 'lg-row' }, items));
    box.appendChild(h('details', { class: 'lg-more' }, [h('summary', { text: 'Mer' }), h('div', { class: 'lg-row' }, rest)]));
  }

  // Fase 24: byer, ruter i verdikjeden og hendelser på kartet.
  function renderMapLife(state, k) {
    // Byene utenom hovedbyen der du har selskaper: liten prikk og tynn linje til midten av landet.
    // Fase 28: når kartet er zoomet ut, samles byene i et land til én prikk med antallet.
    var zoomedOut = k >= 0.45;
    World.cityGroups(state).forEach(function (grp) {
      var cap = World.anchor(grp.market);
      var spots = zoomedOut && grp.cities.length > 1 ? [{ name: null, lon: grp.lon, lat: grp.lat, count: grp.count, cluster: grp.cities.length }] : grp.cities;
      spots.forEach(function (c) {
        var p = World.project(c.lon, c.lat);
        el.cities.appendChild(svg('line', { x1: cap.x, y1: cap.y, x2: p.x, y2: p.y, class: 'city-link' }));
        var g = svg('g', { class: 'city' + (c.cluster ? ' cluster' : '') });
        g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: (c.cluster ? 5.5 : 3.5) * k }));
        if (c.cluster) {
          var n = svg('text', { x: p.x, y: p.y + 2.8 * k, 'text-anchor': 'middle', class: 'cluster-n' });
          n.style.fontSize = (7.5 * k) + 'px';
          n.textContent = c.cluster;
          g.appendChild(n);
          g.appendChild(svg('title', {})).textContent = grp.cities.map(function (x) { return x.name; }).join(', ');
        } else if (!zoomedOut) {   // navnet vises bare når kartet er zoomet inn
          var t = svg('text', { x: p.x + 6 * k, y: p.y + 4 * k });
          t.style.fontSize = (12 * k) + 'px';
          t.style.strokeWidth = (2.5 * k) + 'px';
          t.textContent = c.name;
          g.appendChild(t);
        }
        el.cities.appendChild(g);
      });
    });
    // Fase 105: den nye byen. En stjerne når den står ferdig, en ring mens den bygges.
    var nc = state.newCity;
    if (nc) {
      var ns = NewCity.site(nc.site), np = World.project(ns.lon, ns.lat), ncap = World.anchor(ns.market);
      el.cities.appendChild(svg('line', { x1: ncap.x, y1: ncap.y, x2: np.x, y2: np.y, class: 'city-link' }));
      var ng = svg('g', { class: 'newcity-mark' + (nc.done ? ' done' : ''), id: 'map-newcity' });
      if (nc.done) {
        var pts = [];
        for (var si = 0; si < 10; si++) { var rr = (si % 2 ? 4 : 9.5) * k, aa = -Math.PI / 2 + si * Math.PI / 5; pts.push((np.x + rr * Math.cos(aa)).toFixed(1) + ',' + (np.y + rr * Math.sin(aa)).toFixed(1)); }
        ng.appendChild(svg('polygon', { points: pts.join(' ') }));
      } else ng.appendChild(svg('circle', { cx: np.x, cy: np.y, r: 4.5 * k }));
      if (!zoomedOut || nc.done) {
        var nt = svg('text', { x: np.x + 9 * k, y: np.y + 4 * k });
        nt.style.fontSize = (13 * k) + 'px';
        nt.style.strokeWidth = (2.5 * k) + 'px';
        nt.textContent = nc.name + (nc.done ? '' : ' (bygges)');
        ng.appendChild(nt);
      }
      ng.appendChild(svg('title', {})).textContent = nc.done ? nc.name + ': ' + Engine.num(nc.people) + ' innbyggere, ' + UIKit.short(NewCity.rentMonthly(state)) + ' i leie i måneden' :
        nc.name + ' bygges: ' + NewCity.progress(state).pct + ' % ferdig';
      el.events.appendChild(ng);   // over landprikkene: Dubai ligger nesten midt i Emiratene
    }
    // Fase 74: flyrutene i kartmodusen «Flyruter» – buer fra knutepunktet, tykkelse = avganger, farge = belegg.
    if (mapMode === 'routes' && state.airline) {
      var hub74 = World.anchor(Config.airline.hub);
      state.airline.routes.forEach(function (rt) {
        var pb = World.anchor(rt.to), wk = Airline.week(state, rt);
        var mx = (hub74.x + pb.x) / 2, my = Math.min(hub74.y, pb.y) - Math.abs(hub74.x - pb.x) * 0.25 - 20;
        var lv = wk.load >= 0.8 ? 'good' : wk.load >= 0.6 ? 'warn' : 'bad';
        var path = svg('path', { d: 'M' + hub74.x + ' ' + hub74.y + ' Q' + mx + ' ' + my + ' ' + pb.x + ' ' + pb.y, class: 'air-route lv-' + lv, 'data-air-route': rt.to });
        path.style.strokeWidth = (1.2 + Math.min(4, rt.weekly / 3)).toFixed(1) + 'px';
        path.appendChild(svg('title', {})).textContent = World.market(rt.to).city + ': ' + rt.weekly + ' avganger i uka, belegg ' + Math.round(wk.load * 100) + ' %, ' +
          (wk.profit >= 0 ? '+' : '−') + UIKit.short(Math.abs(wk.profit * 30 / 7)) + '/mnd før faste kostnader';
        el.lines.appendChild(path);
        // Fase 76: små fly ut og hjem langs ruten (ikke når animasjonene er av).
        if (UISettings.animations()) {
          path.setAttribute('id', 'air-path-' + rt.to);
          var dur = (4 + Airline.km(rt.to) / 1500).toFixed(1) + 's';
          var dirs = rt.weekly >= 4 ? [false, true] : [false];
          dirs.forEach(function (back, j) {
            var g = svg('g', { class: 'air-plane' + (back ? ' back' : ''), 'data-air-plane': rt.to });
            g.appendChild(svg('path', { d: 'M6 0 L1 -1 L-2 -6 L-4 -6 L-2 -1 L-5 -1 L-7 -3 L-8 -3 L-7 0 L-8 3 L-7 3 L-5 1 L-2 1 L-4 6 L-2 6 L1 1 Z',
              transform: 'scale(' + (0.9 * k).toFixed(3) + ')' }));
            var mo = svg('animateMotion', { dur: dur, repeatCount: 'indefinite', rotate: back ? 'auto-reverse' : 'auto', keyPoints: back ? '1;0' : '0;1', keyTimes: '0;1',
              calcMode: 'linear', begin: (-(j * 0.5 + (rt.id % 5) * 0.37) * parseFloat(dur)).toFixed(1) + 's' });
            var mp = svg('mpath', {});
            mp.setAttribute('href', '#air-path-' + rt.to);
            mo.appendChild(mp);
            g.appendChild(mo);
            el.lines.appendChild(g);
          });
        }
      });
    }
    // Verdikjeden: ruter fra land med leverandøren til land med kundene (høyst 12, ingen dobbelt).
    // Fase 26: med bryteren av vises bare rutene til og fra landet du har valgt.
    var pairs = {}, n = 0;
    Group.chains(state).forEach(function (r) {
      if (!r.strength) return;
      var fromM = {}, toM = {};
      state.subsidiaries.forEach(function (s) {
        if (s.sector === r.chain.from) fromM[s.market] = true;
        else if (r.targets.indexOf(s.sector) >= 0) toM[s.market] = true;
      });
      if (r.home) toM.norge = true;
      Object.keys(fromM).forEach(function (a) {
        Object.keys(toM).forEach(function (b) {
          var id = [a, b].sort().join('-');
          if (a === b || pairs[id] || n >= 12) return;
          if (!showChains && a !== selectedMarket && b !== selectedMarket) return;
          pairs[id] = true; n++;
          var pa = World.anchor(a), pb = World.anchor(b);
          var mx = (pa.x + pb.x) / 2, my = Math.max(pa.y, pb.y) + Math.abs(pa.x - pb.x) * 0.12;   // buer nedover, ikke oppå konsernrutene
          var path = svg('path', { d: 'M' + pa.x + ' ' + pa.y + ' Q' + mx + ' ' + my + ' ' + pb.x + ' ' + pb.y, class: 'chain-route', pathLength: '100', 'data-a': a, 'data-b': b });
          path.appendChild(svg('title', {})).textContent = Config.sectors[r.chain.from].label + ': ' + r.chain.text.toLowerCase() +
            ' (' + Math.round(r.strength * 100) + ' % styrke)';
          // Fase 28: rolige, hele linjer – tykkere jo sterkere kjeden er.
          path.style.strokeWidth = (1 + 2 * r.strength).toFixed(1) + 'px';
          el.lines.appendChild(path);
        });
      });
    });
    // Hendelser: den nyeste nyheten fra landet de siste 30 dagene, eller uro/oppsving.
    el.eventBoxes = [];
    Config.markets.forEach(function (m) {
      var news = News.latestFor(state, m.id, 30), mod = state.marketModifiers[m.id];
      var icon = news ? news.icon : mod ? (mod.mult > 1 ? '📈' : '🪧') : null;
      if (!icon) return;
      var p = World.anchor(m.id);
      el.eventBoxes.push({ x: p.x + 9 * k, y: p.y - 25 * k, w: 19 * k, h: 18 * k });
      var t = svg('text', { x: p.x + 10 * k, y: p.y - 10 * k, class: 'map-event' + (news && news.tone === 'bad' ? ' bad' : '') });
      t.style.fontSize = (16 * k) + 'px';
      t.textContent = icon;
      t.appendChild(svg('title', {})).textContent = news ? news.head : mod.label;
      el.events.appendChild(t);
    });
  }

  // Fase 26: landskuffen under kartet – brikker med fakta, graf, ny virksomhet og selskapene som en liten tabell.
  var detailKey = null;
  // Fase 106: landskuffen for Mars – fakta, frakten og hva som passer der.
  // Fase 107: start et selskap på Mars (utstyret går med raketten), bestillinger på vei og selskapene der.
  var marsSector = 'energi';
  function renderMarsDetail(state) {
    var h = H.h, m = Mars.market(), tr = Mars.transport(state), storm = Mars.stormNow(state);
    var orders = Mars.orders(state), msubs = Mars.subs(state);
    var key = ['mars', drawerOpen, storm ? storm.days : '', tr.open, Math.ceil(tr.next / 10), tr.left, marsSector, state.money >= Group.setupCost(marsSector, 'mars'),
      orders.map(function (o) { return o.kind + o.arrive; }).join(','), msubs.map(function (x) { return x.id + ':' + x.level + ':' + (x.marsDown || 0) + ':' + Math.round(x.lastMonthProfit / 1e5); }).join(',')].join('|');
    if (key === detailKey) return;
    detailKey = key;
    var box = el['market-detail'];
    box.innerHTML = '';
    box.classList.toggle('closed', !drawerOpen);
    box.appendChild(h('div', { class: 'drawer-head' }, [
      h('h3', { class: 'with-icon' }, [UIKit.countryBadge('mars'), h('span', { text: m.fullName + ' (' + m.region + ')' })]),
      h('button', { class: 'small secondary', 'data-action': 'drawer-toggle', 'aria-expanded': String(drawerOpen), text: drawerOpen ? 'Skjul ▴' : 'Vis Mars ▾' })
    ]));
    if (!drawerOpen) return;
    function chip(label, value, tone, title) {
      return h('span', { class: 'fact-chip' + (tone ? ' tone-' + tone : ''), title: title || '' }, [h('span', { class: 'muted', text: label }), h('strong', { text: value })]);
    }
    var chips = [
      chip('Valuta', 'kroner', '', 'Kolonien bruker kroner, så kursen svinger ikke'),
      chip('Marked', H.round1(m.size) + ' x', '', 'Markedsstørrelse i forhold til Norge'),
      chip('Kostnader', Math.round(m.costLevel * 100) + ' %', 'bad', 'Kostnadsnivå i forhold til Norge'),
      chip('Avgift', Math.round(m.tax * 100) + ' %', 'good', 'Avgift til kolonien på overskuddet'),
      chip('Konkurranse', 'ingen', 'good', 'Du er alene på Mars'),
      chip('Frakt', Math.round(m.freight * 100) + ' % av omsetningen', 'warn', 'Alt fraktes med dine egne raketter'),
      chip('Risiko', 'støvstorm', 'warn', 'Rundt ' + Math.round(Mars.stormsPerYear() * 100) + ' % sjanse for minst én støvstorm i året')
    ];
    if (storm) chips.push(chip(storm.label, storm.days + ' d igjen', 'bad'));
    box.appendChild(h('div', { class: 'fact-chips' }, chips));
    box.appendChild(h('p', { class: 'small', id: 'mars-transport', text: 'Frakt med egne raketter i oppskytingsvinduet hver ' + tr.months + '. måned. ' +
      (tr.open ? 'Vinduet er åpent nå, ' + tr.left + ' dager igjen.' : 'Neste vindu åpner om ' + tr.next + ' dager.') }));
    var list = h('ol', { class: 'mars-fits', id: 'mars-fits', 'aria-label': 'Hva passer på Mars' });
    var fits = Mars.fits(), top = fits[0].fit;
    fits.forEach(function (f) {
      var lv = f.fit >= 1.2 ? 'good' : f.fit >= 0.8 ? 'warn' : 'bad';
      list.appendChild(h('li', { class: 'mars-fit lv-' + lv, 'data-sector': f.id }, [
        h('span', { class: 'mf-name' }, [UIKit.titled((f.fit >= top ? '★ ' : '') + f.label, f.icon)]),
        h('span', { class: 'mf-pct', text: Math.round(f.fit * 100) + ' %' }),
        UIKit.bar(Math.min(100, f.fit / 1.6 * 100), lv, f.label + ' passer ' + Math.round(f.fit * 100) + ' % på Mars'),
        h('span', { class: 'small muted mf-why', text: f.why })
      ]));
    });
    // Fase 107: start et selskap
    var plan = Mars.orderPlan(state, marsSector);
    var sel = h('select', { id: 'mars-sector', 'aria-label': 'Bransje på Mars' });
    fits.forEach(function (f) {
      var o = h('option', { value: f.id, text: (f.fit >= top ? '★ ' : '') + (f.icon ? f.icon + ' ' : '') + f.label + ' (passer ' + Math.round(f.fit * 100) + ' %)' });
      if (f.id === marsSector) o.selected = true;
      sel.appendChild(o);
    });
    var preview = { sector: marsSector, market: 'mars', level: 1, management: 'manual', reputation: 50, boostDays: 0 };
    var go = h('button', { class: 'primary small', id: 'mars-order', 'data-action': 'mars-order', text: 'Bestill for ' + H.fmt(plan.cost) });
    go.disabled = !!plan.problem;
    box.appendChild(h('div', { class: 'establish', id: 'mars-establish' }, [
      h('label', { for: 'mars-sector', text: 'Start et selskap på Mars' }),
      h('div', { class: 'buttons' }, [sel, go]),
      h('div', { class: 'hint', id: 'mars-order-note', text: (plan.problem ? plan.problem + '. ' : '') + 'Rundt ' + H.fmt(Math.round(Group.expectedMonthlyProfit(state, preview) / 1000) * 1000) +
        ' i måneden før skatt hvis du leder det selv (nivå 1). ' + (plan.waits ? 'Utstyret går med neste oppskytingsvindu og er framme om ' : 'Utstyret er framme om ') + plan.days + ' dager. Utvidelser går også med raketten.' })
    ]));
    if (orders.length) {
      box.appendChild(h('h4', { text: 'På vei til Mars' }));
      box.appendChild(h('ul', { class: 'mars-orders', id: 'mars-orders' }, orders.map(function (o) {
        var sub = o.kind === 'upgrade' ? Group.find(state, o.sub) : null;
        return h('li', { text: (o.kind === 'upgrade' ? (sub ? sub.name + ': nivå ' + (sub.level + 1) : 'Utvidelse') : Config.sectors[o.sector].label + ' (nytt selskap)') +
          ' · framme om ' + Math.max(0, o.arrive - state.day) + ' dager' });
      })));
    }
    if (msubs.length) {
      box.appendChild(h('h4', { text: 'Selskapene på Mars' }));
      box.appendChild(h('ul', { class: 'mars-orders', id: 'mars-subs' }, msubs.map(function (x) {
        return h('li', { class: x.marsDown > 0 ? 'bad' : '', text: x.name + ' · nivå ' + x.level + ' · ' + (x.marsDown > 0 ? 'stengt i ' + x.marsDown + ' dager etter trykkfall' :
          H.short(x.lastMonthProfit) + ' forrige mnd') });
      })));
    }
    box.appendChild(h('h4', { text: 'Hva passer på Mars' }));
    box.appendChild(list);
  }

  function renderMarketDetail(state) {
    if (document.activeElement && (document.activeElement.id === 'establish-sector' || document.activeElement.id === 'mars-sector')) return; // ikke lukk listen mens du velger
    if (selectedMarket === 'mars') { renderMarsDetail(state); return; }   // fase 106
    var h = H.h, fmt = H.fmt, short = H.short;
    var m = World.market(selectedMarket);
    var fxv = World.fx(state, m.id);
    var st = World.marketStats(state, m.id);
    var mod = state.marketModifiers[m.id];
    var news = News.latestFor(state, m.id, 60);   // fase 24: siste nytt fra landet
    var prev = Config.sectors[establishSector] ? establishSector : 'kaffebar';
    var cost = Group.setupCost(prev, m.id);
    var key = [m.id, drawerOpen, prev, Math.round(fxv * 100), state.money >= cost, mod ? mod.label + mod.days : '', news ? news.day : '',
      Math.floor((state.day - 1) / Config.monthLength), st.subs.map(function (s) {
        return s.id + ':' + s.level + ':' + s.management + ':' + Math.round(s.lastMonthProfit / 1000) + ':' + (state.money >= Group.upgradeCost(s));
      }).join(',')].join('|');
    if (key === detailKey) return;
    detailKey = key;
    var box = el['market-detail'];
    box.innerHTML = '';
    box.classList.toggle('closed', !drawerOpen);
    var best = Object.keys(Config.sectors).sort(function (a, b) { return World.culture(m, b) - World.culture(m, a); }).slice(0, 2)
      .map(function (k) { return Config.sectors[k].label.toLowerCase(); });

    box.appendChild(h('div', { class: 'drawer-head' }, [
      h('h3', { class: 'with-icon' }, [UIKit.countryBadge(m.id), h('span', { text: (m.fullName || m.name) + ' · ' + m.city + (m.region ? ' (' + m.region + ')' : '') })]),
      h('button', { class: 'small secondary', 'data-action': 'drawer-toggle', 'aria-expanded': String(drawerOpen),
        text: drawerOpen ? 'Skjul ▴' : 'Vis landet ▾' })
    ]));
    if (!drawerOpen) return;

    // Fakta som brikker (fase 26), så «Start ny virksomhet» kommer høyere opp.
    function chip(label, value, tone, title) {
      return h('span', { class: 'fact-chip' + (tone ? ' tone-' + tone : ''), title: title || '' }, [h('span', { class: 'muted', text: label }), h('strong', { text: value })]);
    }
    var chips = [
      chip('Valuta', m.currency + (m.fxVolatility ? ' ' + (fxv >= 1 ? '+' : '−') + Math.abs(Math.round((fxv - 1) * 100)) + ' %' : ''),
        fxv > 1.02 ? 'good' : fxv < 0.98 ? 'bad' : '', 'Kursen mot kronen siden start'),
      chip('Marked', H.round1(m.size) + ' x', '', 'Markedsstørrelse i forhold til Norge'),
      chip('Kostnader', Math.round(m.costLevel * 100) + ' %', '', 'Kostnadsnivå i forhold til Norge'),
      chip('Skatt', Math.round(m.tax * 100) + ' %', m.tax <= 0.2 ? 'good' : m.tax > 0.28 ? 'bad' : '', 'Skatt på overskudd'),
      chip('Konkurranse', Math.round(m.competition * 100) + ' %', '', 'Lokal konkurranse'),
      chip('Passer for', best.join(' og '))
    ];
    if (m.risk) chips.push(chip('Risiko', m.risk.crisis >= 0.02 || m.risk.unrest >= 0.03 ? 'høy' : 'noe', 'warn',
      [m.risk.crisis > 0 ? 'fare for valutakrise' : '', 'fare for politisk uro'].filter(Boolean).join(', ')));
    if (mod) chips.push(chip(mod.label, mod.days + ' d igjen', mod.mult > 1 ? 'good' : 'bad'));
    box.appendChild(h('div', { class: 'fact-chips' }, chips));
    if (news) box.appendChild(h('p', { class: 'small' }, [
      h('span', { class: 'paper-tag', text: Config.news.name }), document.createTextNode(news.icon + ' ' + news.head)
    ]));

    var cols = h('div', { class: 'drawer-cols' });
    box.appendChild(cols);
    // Etabler ny virksomhet
    // Valget huskes i establishSector: panelet er alt tømt her, så lista kan ikke leses.
    var select = h('select', { id: 'establish-sector', 'aria-label': 'Bransje' });
    // Fase 56: sortert etter hvor godt bransjen passer i landet, den beste merket med ★.
    var sectorIds = Object.keys(Config.sectors).sort(function (a, b) { return World.culture(m, b) - World.culture(m, a); });
    var bestFit = World.culture(m, sectorIds[0]);
    sectorIds.forEach(function (k) {
      var fitK = World.culture(m, k);
      var o = h('option', { value: k, text: (fitK >= bestFit ? '★ ' : '') + (Config.sectors[k].icon ? Config.sectors[k].icon + ' ' : '') + Config.sectors[k].label + ' (passer ' + Math.round(fitK * 100) + ' %)' });
      if (k === prev) o.selected = true;
      select.appendChild(o);
    });
    var sectorId = select.value || prev;
    var preview = { sector: sectorId, market: m.id, level: 1, management: 'manual', reputation: 50, boostDays: 0 };
    var profit = Group.expectedMonthlyProfit(state, preview);
    var btn = h('button', { class: 'primary small', 'data-action': 'establish', text: 'Start for ' + fmt(cost) });
    if (state.money < cost) btn.disabled = true;
    cols.appendChild(h('div', { class: 'establish' }, [
      h('label', { for: 'establish-sector', text: 'Start ny virksomhet i ' + m.name }),
      h('div', { class: 'buttons' }, [select, btn]),
      h('div', { class: 'hint', text: 'Ca. ' + fmt(profit) + ' i måneden før skatt hvis du leder det selv (nivå 1). Starter i ' +
        Group.nextCity(state, m.id) + '.' + (Config.sectors[sectorId].note ? ' ' + Config.sectors[sectorId].note : '') })
    ]));

    // Graf per land: resultatet de siste 12 månedene og valutaen mot kronen.
    var graphs = h('div', { class: 'country-graphs' });
    if (st.history.length > 1) graphs.appendChild(h('div', { class: 'cg' }, [
      h('span', { class: 'kpi-label', text: 'Resultat i landet' }),
      UIKit.sparkline(st.history, 'Resultat i ' + m.name + ' de siste ' + st.history.length + ' månedene'),
      h('span', { class: 'small ' + (st.history[st.history.length - 1] >= 0 ? 'good' : 'bad'), text: short(st.history[st.history.length - 1]) + ' siste mnd' })
    ]));
    if (st.fx.length > 1) graphs.appendChild(h('div', { class: 'cg' }, [
      h('span', { class: 'kpi-label', text: m.currency + ' mot kronen' }),
      UIKit.sparkline(st.fx, m.currency + ' mot kronen de siste ' + st.fx.length + ' månedene'),
      h('span', { class: 'small muted', text: (fxv >= 1 ? '+' : '−') + Math.abs(Math.round((fxv - 1) * 100)) + ' % siden start' })
    ]));
    if (graphs.children.length) cols.appendChild(graphs);

    // Selskapene i landet som en liten tabell.
    if (st.count) {
      var table = h('table', { class: 'country-subs' });
      table.appendChild(h('thead', null, [h('tr', null, ['Selskap', 'Nivå', 'Forrige mnd', ''].map(function (t) { return h('th', { text: t }); }))]));
      var body = h('tbody');
      st.subs.slice().sort(function (a, b) { return b.lastMonthProfit - a.lastMonthProfit; }).forEach(function (sub) {
        var upCost = Group.upgradeCost(sub);
        var up = h('button', { class: 'small', 'data-action': 'upgrade', 'data-id': sub.id, text: 'Utvid (' + short(upCost) + ')', title: 'Til nivå ' + (sub.level + 1) + ': ' + upgradeText(state, sub) });
        if (state.money < upCost || sub.level >= Config.group.maxLevel) up.disabled = true;
        body.appendChild(h('tr', null, [
          h('td', null, [UIKit.titled(sub.name, Config.sectors[sub.sector].icon), sub.management === 'none' ? h('span', { class: 'meta bad', text: ' · ingen leder' }) : null]),
          h('td', { 'data-label': 'Nivå', text: String(sub.level) }),
          h('td', { 'data-label': 'Forrige mnd', class: sub.lastMonthProfit >= 0 ? 'good' : 'bad', text: short(sub.lastMonthProfit) }),
          h('td', null, [up])
        ]));
      });
      table.appendChild(body);
      box.appendChild(h('div', { class: 'country-subs-wrap' }, [h('h4', { class: 'section-title', text: 'Dine selskaper i ' + m.name + ' (' + st.count + ')' }), table]));
    }
  }

  // ---------- Konsern ----------

  function renderSubsidiaries(state) {
    var h = H.h, fmt = H.fmt;
    rowShared.at = 0;   // fase 66: regn ledige timer og antall uten leder på nytt for denne tegningen
    var total = state.subsidiaries.reduce(function (s, x) { return s + x.lastMonthProfit; }, 0);
    el['group-summary'].textContent = state.subsidiaries.length
      ? state.subsidiaries.length + ' datterselskaper · ' + Engine.num(Group.employeeCount(state)) + ' ansatte totalt · ' +
        'resultat forrige måned ' + fmt(total)
      : 'Ingen datterselskaper ennå. Velg et land på kartet for å starte, eller kjøp et selskap under «Oppkjøp».';

    // Fase 45: konsernnavnet
    var gn = $('group-name');
    $('group-name-now').textContent = state.groupName || 'uten navn';
    if (gn && document.activeElement !== gn && gn.dataset.shown !== (state.groupName || '')) { gn.value = state.groupName || ''; gn.dataset.shown = state.groupName || ''; }

    var active = document.activeElement;
    if (active && active.tagName === 'SELECT' && el.subsidiaries.contains(active)) return;
    if (!state.subsidiaries.length) { el.subsidiaries.innerHTML = ''; subsKey = null; return; }

    // Samme selskaper i samme rekkefølge som sist? Da oppdateres bare tallene (mye raskere enn å bygge
    // tabellen på nytt – det betyr mye med mange datterselskaper og høy hastighet).
    var order = subsOrder(state);
    var grouping = currentGrouping(state);
    var key = sortKey + '|' + grouping + '|' + openSig(state, grouping) + '|' + (filterMarket || '') + '|' + (filterSector || '') + '|' + subsLimit + '|' + Math.floor((state.day - 1) / Config.monthLength) + '|' + order.map(function (s) {
      return s.id + ':' + s.level + ':' + s.management + ':' + (s.director ? s.director.id : '') + ':' + s.name + (s.listed ? ':L' : '');
    }).join(',');
    if (key === subsKey && el.subsidiaries.querySelector('table')) {
      order.forEach(function (sub) { updateSubRow(state, sub); });
      updateGroupRows(state);
      return;
    }
    subsKey = key;
    subRows = {};
    groupRows = [];
    el.subsidiaries.innerHTML = '';

    // Sortering og filter
    var sortSel = h('select', { id: 'subs-sort', 'aria-label': 'Sorter datterselskaper' });
    [['problems', 'Problemer først'], ['profit', 'Resultat forrige måned'], ['expected', 'Forventet resultat'], ['level', 'Nivå'], ['market', 'Land'], ['name', 'Navn']].forEach(function (o) {
      var opt = h('option', { value: o[0], text: 'Sorter: ' + o[1] });
      if (o[0] === sortKey) opt.selected = true;
      sortSel.appendChild(opt);
    });
    var tools = h('div', { class: 'table-tools' }, [sortSel]);
    // Fase 20: filter for land og bransje (landet kan også velges på kartet)
    var mSel = h('select', { id: 'subs-market', 'aria-label': 'Vis land' }, [h('option', { value: '', text: 'Alle land' })]);
    var seenM = {};
    state.subsidiaries.forEach(function (s) { seenM[s.market] = (seenM[s.market] || 0) + 1; });
    Object.keys(seenM).sort(function (a, b) { return World.market(a).name.localeCompare(World.market(b).name, 'nb'); }).forEach(function (id) {
      var opt = h('option', { value: id, text: World.market(id).name + ' (' + seenM[id] + ')' });
      if (id === filterMarket) opt.selected = true;
      mSel.appendChild(opt);
    });
    var sSel = h('select', { id: 'subs-sector', 'aria-label': 'Vis bransje' }, [h('option', { value: '', text: 'Alle bransjer' })]);
    var seenS = {};
    state.subsidiaries.forEach(function (s) { seenS[s.sector] = (seenS[s.sector] || 0) + 1; });
    Object.keys(seenS).forEach(function (id) {
      var opt = h('option', { value: id, text: Config.sectors[id].label + ' (' + seenS[id] + ')' });
      if (id === filterSector) opt.selected = true;
      sSel.appendChild(opt);
    });
    if (Object.keys(seenM).length > 1 || filterMarket) tools.appendChild(mSel);
    if (Object.keys(seenS).length > 1 || filterSector) tools.appendChild(sSel);
    if (state.subsidiaries.length >= GROUP_FROM && !filterMarket && !filterSector) {
      var groupSel = h('select', { id: 'subs-group', 'aria-label': 'Grupper datterselskaper' });
      [['none', 'Ingen gruppering'], ['market', 'Grupper etter land'], ['sector', 'Grupper etter bransje']].forEach(function (o) {
        var opt = h('option', { value: o[0], text: o[1] });
        if (o[0] === grouping) opt.selected = true;
        groupSel.appendChild(opt);
      });
      tools.appendChild(groupSel);
      if (grouping !== 'none') {
        var gKeys = groupList(order, grouping).map(function (g) { return g.key; });
        var allOpen = gKeys.every(groupOpen);
        tools.appendChild(h('button', { type: 'button', class: 'small secondary', id: 'subs-group-all', 'data-action': 'group-all',
          'data-arg': allOpen ? 'close' : 'open', 'data-keys': gKeys.join(','), text: allOpen ? 'Lukk alle' : 'Åpne alle' }));
      }
    }
    if (filterMarket || filterSector) {
      tools.appendChild(h('span', { class: 'filter-chip' }, [
        h('span', { text: 'Viser ' + order.length + ' av ' + state.subsidiaries.length }),
        h('button', { class: 'alert-close', 'data-action': 'clear-filter', 'aria-label': 'Vis alle land', title: 'Vis alle', text: '×' })
      ]));
    } else {
      tools.appendChild(h('span', { class: 'muted small', text: 'Klikk på et land i kartet for å vise bare selskapene der.' }));
    }
    el.subsidiaries.appendChild(tools);

    var list = order;
    if (!list.length) {
      el.subsidiaries.appendChild(h('p', { class: 'muted small', text: 'Ingen selskaper passer filteret.' }));
      return;
    }

    var table = h('table', { class: 'subs' });
    table.appendChild(h('thead', null, [h('tr', null, ['Selskap', 'Nivå', 'Ledelse', 'Forrige mnd', 'Siste 12 mnd', 'Forventet/mnd', ''].map(function (t) {
      return h('th', { text: t });
    }))]));
    var body = h('tbody');
    var groups = groupList(list, grouping);
    var rows = 0;   // fase 31: de første SUBS_FIRST radene, resten med «Vis alle»
    var hidden = 0;   // fase 125: selskaper i lukkede grupper
    groups.forEach(function (g) {
      if (rows >= subsLimit) return;
      var open = !g.label || groupOpen(g.key);
      if (g.label) {
        var meta = h('span', { class: 'meta' });
        var toggle = h('button', { type: 'button', class: 'link-button group-toggle', 'data-action': 'group-toggle', 'data-key': g.key,
          'aria-expanded': open ? 'true' : 'false', title: open ? 'Lukk ' + g.label : 'Vis selskapene i ' + g.label },
          [h('span', { class: 'group-caret', 'aria-hidden': 'true', text: open ? '▾' : '▸' }), h('strong', { text: g.label })]);
        var row = h('tr', { class: 'group-row' + (open ? '' : ' closed'), id: 'group-row-' + g.key.replace(':', '-') }, [h('td', { colspan: '7' }, [toggle, meta])]);
        groupRows.push({ subs: g.subs, meta: meta });
        body.appendChild(row);
      }
      if (!open) { hidden += g.subs.length; return; }
      g.subs.forEach(function (sub) { if (rows++ < subsLimit) body.appendChild(subRow(state, sub)); });
    });
    if (list.length - hidden > subsLimit) {
      body.appendChild(h('tr', { class: 'more-row' }, [h('td', { colspan: '7' }, [
        h('button', { class: 'small secondary', 'data-action': 'subs-more', text: 'Vis alle ' + list.length + ' selskaper' }),
        h('span', { class: 'muted small', text: ' Viser ' + subsLimit + ' av ' + list.length + '.' })
      ])]));
    }
    updateGroupRows(state);
    table.appendChild(body);
    UIKit.labelCells(table);   // navn på hver verdi når tabellen vises som kort på mobil
    el.subsidiaries.appendChild(table);
  }

  // Én rad i konserntabellen. Selskap uten leder får «Ansett direktør» rett på raden.
  function subRow(state, sub) {
    var h = H.h;
    var m = World.market(sub.market);
    var manage = h('select', { 'data-manage': sub.id, 'aria-label': 'Ledelse for ' + sub.name });
    [['none', 'Ingen leder'], ['manual', manualLabel(state, sub)]]
      .concat(sub.director ? [['director', sub.director.name + ' (' + Config.personalities[sub.director.personality].label.toLowerCase() + ')']] : [])
      .forEach(function (o) {
        var opt = h('option', { value: o[0], text: o[1] });
        if (o[0] === sub.management) opt.selected = true;
        manage.appendChild(opt);
      });
    var up = h('button', { class: 'small', 'data-action': 'upgrade', 'data-id': sub.id });
    var hire = sub.management === 'none' ? h('button', { class: 'small', 'data-action': 'hire-best', 'data-id': sub.id }) : null;
    // Fase 66: knappene fra «⋯» (børs, fusjon, salg) står på siden for selskapet
    var open = h('button', { class: 'small secondary sub-open', 'data-action': 'sub-open', 'data-id': sub.id, 'aria-label': 'Vis siden for ' + sub.name,
      title: 'Historikk, direktør, verdi og flere valg', text: 'Mer ›' });
    var profitAmt = h('span'), gapNote = h('div', { class: 'meta gap-note' }), tagsBox = h('div', { class: 'sub-tags' });
    var profitTd = h('td', null, [profitAmt, gapNote]), expTd = h('td'), upNote = h('div', { class: 'meta up-note' }), levelTd = h('td');
    var nameBtn = h('button', { type: 'button', class: 'link-button sub-name', 'data-action': 'sub-open', 'data-id': sub.id, title: 'Vis siden for ' + sub.name },
      [UIKit.titled(sub.name, Config.sectors[sub.sector].icon)]);
    var tr = h('tr', null, [
      h('td', null, [nameBtn, tagsBox, h('div', { class: 'meta', text: Config.sectors[sub.sector].label + ' · ' + m.name + ' · ' + Engine.num(Group.employees(sub)) + ' ansatte' +
        (sub.listed ? ' · 📈 ' + Math.round(sub.listed.share * 100) + ' % på børs' : '') + (sub.merged ? ' · fusjonert' : '') })]),
      levelTd,
      h('td', null, [manage]),
      profitTd,
      h('td', { class: 'spark-cell' }, [UIKit.sparkline(sub.profitHistory || [], 'Resultat ' + sub.name + ' siste ' + (sub.profitHistory || []).length + ' måneder')]),
      expTd,
      h('td', null, [h('div', { class: 'actions' }, [hire, up, open]), upNote])
    ]);
    subRows[sub.id] = { tr: tr, profit: profitTd, amt: profitAmt, gap: gapNote, tags: tagsBox, exp: expTd, up: up, upNote: upNote, hire: hire, manage: manage, level: levelTd };
    updateSubRow(state, sub);
    return tr;
  }

  // ---------- Gruppering (land eller bransje) med sum ----------
  var GROUP_FROM = 6;     // valget vises fra så mange selskaper
  var GROUP_AUTO = 12;    // ... og land er valgt av seg selv fra så mange
  var groupRows = [];

  function currentGrouping(state) {
    if (filterMarket || filterSector) return 'none';
    if (groupBy) return groupBy;
    return state.subsidiaries.length >= GROUP_AUTO ? 'market' : 'none';
  }

  // Deler listen i grupper. Grupper med problemer først, deretter etter resultat.
  function groupList(list, grouping) {
    if (grouping === 'none') return [{ label: '', subs: list }];
    var map = {}, out = [];
    list.forEach(function (s) {
      var id = grouping === 'market' ? s.market : s.sector;
      if (!map[id]) {
        map[id] = { key: grouping + ':' + id, label: grouping === 'market' ? World.market(id).name : Config.sectors[id].label, subs: [] };
        out.push(map[id]);
      }
      map[id].subs.push(s);
    });
    var rank = function (g) { return Math.min.apply(null, g.subs.map(Group.problemRank)); };
    var sum = function (g) { return g.subs.reduce(function (t, s) { return t + s.lastMonthProfit; }, 0); };
    return out.sort(function (a, b) { return (rank(a) - rank(b)) || (sum(b) - sum(a)); });
  }

  // Fase 125: gruppene kan lukkes. På smal skjerm (under GROUP_NARROW px) er de lukket til du åpner dem;
  // det du har åpnet eller lukket selv, huskes i localStorage (visningsvalg, ikke i state).
  var GROUP_NARROW = 900, GROUP_STORE = 'konglomerat-subs-open';
  var openStore = null;
  function narrowScreen() {
    return !!(window.matchMedia && window.matchMedia('(max-width: ' + GROUP_NARROW + 'px)').matches);
  }
  function openMap() {
    if (!openStore) {
      try { openStore = JSON.parse(localStorage.getItem(GROUP_STORE) || '{}') || {}; } catch (e) { openStore = {}; }
    }
    return openStore;
  }
  function saveOpen() { try { localStorage.setItem(GROUP_STORE, JSON.stringify(openMap())); } catch (e) {} }
  function groupOpen(key) {
    var m = openMap();
    return m.hasOwnProperty(key) ? !!m[key] : !narrowScreen();
  }
  function setGroupOpen(key, open) { openMap()[key] = !!open; saveOpen(); }
  function setAllGroups(keys, open) { var m = openMap(); keys.forEach(function (k) { m[k] = !!open; }); saveOpen(); }
  function openSig(state, grouping) {
    if (grouping === 'none') return '';
    return (narrowScreen() ? 'n' : 'w') + JSON.stringify(openMap());
  }

  // Sumraden for hver gruppe: antall, resultat, forventet og hvor mange som mangler leder.
  function updateGroupRows(state) {
    var fmt = H.fmt;
    groupRows.forEach(function (g) {
      var profit = 0, exp = 0, none = 0;
      g.subs.forEach(function (s) {
        profit += s.lastMonthProfit;
        exp += Group.expectedMonthlyProfit(state, s);
        if (s.management === 'none') none++;
      });
      g.meta.textContent = ' · ' + g.subs.length + (g.subs.length === 1 ? ' selskap' : ' selskaper') +
        ' · forrige mnd ' + (profit >= 0 ? '+' : '−') + fmt(Math.abs(profit)) + ' · forventet ' + fmt(exp) + '/mnd' +
        (none ? ' · ' + none + ' uten leder' : '');
    });
  }

  var subsKey = null;   // hva tabellen sist ble bygd for
  var SUBS_FIRST = 50, subsLimit = SUBS_FIRST;   // fase 31: så mange rader vises før «Vis alle»
  var subRows = {};     // sub.id → cellene som endres fra dag til dag

  // Fase 45: etter et klikk i tabellen står radene stille (til du bytter fane, sortering eller filter, eller måneden er over),
  // og raden du endret, lyser opp et øyeblikk.
  var held = null, flashId = null, flashUntil = 0;
  function orderSig(state) {
    return sortKey + '|' + (filterMarket || '') + '|' + (filterSector || '') + '|' + Math.floor((state.day - 1) / Config.monthLength);
  }
  function holdOrder(id) {
    flashId = id;
    flashUntil = Date.now() + 1600;
    if (!lastState) return;
    if (held && held.sig === orderSig(lastState)) return;
    held = { sig: orderSig(lastState), ids: subsOrder(lastState).map(function (s) { return s.id; }) };
  }
  function releaseOrder() { held = null; }

  // Selskapene som skal vises, filtrert og sortert.
  function subsOrder(state) {
    var list = sortedSubs(state);
    if (!held) return list;
    if (held.sig !== orderSig(state)) { held = null; return list; }
    var pos = {};
    held.ids.forEach(function (id, i) { pos[id] = i; });
    var known = list.filter(function (s) { return pos[s.id] !== undefined; }).sort(function (a, b) { return pos[a.id] - pos[b.id]; });
    return known.concat(list.filter(function (s) { return pos[s.id] === undefined; }));   // nye selskaper nederst
  }

  function sortedSubs(state) {
    var list = state.subsidiaries.filter(function (s) {
      return (!filterMarket || s.market === filterMarket) && (!filterSector || s.sector === filterSector);
    });
    var expCache = {};
    if (sortKey === 'expected') list.forEach(function (s) { expCache[s.id] = Group.expectedMonthlyProfit(state, s); });
    if (sortKey === 'problems') return Group.problemOrder(list);
    return list.sort(function (a, b) {
      switch (sortKey) {
        case 'expected': return expCache[b.id] - expCache[a.id];
        case 'level': return (b.level - a.level) || (Group.flagship(b) - Group.flagship(a));   // fase 108: flaggskip øverst blant nivå 20
        case 'market': return World.market(a.market).name.localeCompare(World.market(b.market).name, 'nb');
        case 'name': return a.name.localeCompare(b.name, 'nb');
        default: return b.lastMonthProfit - a.lastMonthProfit;
      }
    });
  }

  // Fase 66: «Deg selv (2 t/dag · 3 t ledig)» – grå når du ikke har tid.
  // Tall som er like for alle radene, regnes én gang per tegning (samme dag og høyst 50 ms gamle).
  var rowShared = { at: 0 };
  function shared66(state) {
    var now = Date.now();
    if (rowShared.state !== state || rowShared.day !== state.day || now - rowShared.at > 50) {
      rowShared = { state: state, day: state.day, at: now, mi: Group.manualInfo(state),
        none: state.subsidiaries.filter(function (s) { return s.management === 'none'; }).length };
    }
    return rowShared;
  }
  function manualLabel(state, sub) {
    var mi = shared66(state).mi, free = Math.max(0, mi.free);
    return 'Deg selv (' + H.round1(mi.hours) + ' t/dag · ' + (sub.management === 'manual' ? 'du leder ' + mi.count : H.round1(free) + ' t ledig') + ')';
  }

  // Fase 114: «2 selskaper ledes av deg (4 t/dag)»
  function mineText(r) {
    return r.mine ? ' · ' + r.mine + (r.mine === 1 ? ' selskap ledes av deg (' : ' selskaper ledes av deg (') + H.round1(r.mineHours) + ' t/dag)' : '';
  }

  // ---------- Fase 68: regionkontor ----------
  var regionsKey = null;
  function renderRegions(state) {
    var card = $('regions-card');
    if (!card) return;
    var k = Config.group.regionOffice, list = Group.regionList(state);
    var show = state.subsidiaries.length >= k.minSubs || list.some(function (r) { return r.office; });
    if (show) card.removeAttribute('data-gone'); else card.setAttribute('data-gone', '');
    if (!show) return;
    var cands = Group.regionCandidates(state);
    var key = list.map(function (r) { return r.id + r.subs + ':' + r.none + ':' + r.mine + ':' + (r.office ? r.office.director.id + JSON.stringify(r.office.auto) + (r.office.last ? r.office.last.day : '') : '') + (r.problem ? 'p' : ''); }).join(',') +
      '|' + cands.map(function (c) { return c.kind + c.id; }).join(',');
    var active = document.activeElement;
    if (key === regionsKey || (active && active.tagName === 'SELECT' && $('regions').contains(active))) return;
    regionsKey = key;
    var h = UIKit.h, fmt = UIKit.fmt, offices = list.filter(function (r) { return r.office; });
    $('regions-summary').textContent = offices.length ? offices.length + (offices.length === 1 ? ' regionkontor' : ' regionkontorer') + ' · lønn ' +
      fmt(offices.reduce(function (a, r) { return a + r.salary; }, 0)) + '/mnd' : 'Ingen regionkontor ennå. Det trengs minst ' + k.minSubs + ' selskaper i en region.';
    var box = $('regions');
    box.innerHTML = '';
    list.filter(function (r) { return r.subs > 0 || r.office; }).forEach(function (r) {
      var o = r.office, row;
      if (o) {
        // Fase 114: «… også for selskaper du leder» gir deg timene tilbake (bare når «Ansett direktører» er på).
        var d = o.director, autos = h('div', { class: 'region-auto' }, [['leaders', 'Ansett direktører'], ['mine', '… også der du leder selv'], ['expand', 'Utvid det som lønner seg']].map(function (x) {
          var cb = h('input', { type: 'checkbox', 'data-region': r.id, 'data-region-auto': x[0], id: 'region-' + r.id + '-' + x[0] });
          cb.checked = !!o.auto[x[0]];
          if (x[0] === 'mine') cb.disabled = !o.auto.leaders;
          return h('label', { class: 'small' }, [cb, document.createTextNode(' ' + x[1])]);
        }));
        row = h('div', { class: 'channel running', id: 'region-' + r.id }, [
          UIKit.titled(r.label + ' · ' + d.name + ' ' + H.stars(d.skill), r.icon),
          UIKit.moreMenu('region-' + r.id, [h('button', { class: 'small secondary danger', 'data-action': 'region-close', 'data-arg': r.id, 'data-name': r.label, text: 'Legg ned kontoret' })]),
          h('span', { class: 'meta', text: r.subs + ' selskaper · +' + Math.round(k.bonus * d.skill * 100) + ' % omsetning · lønn ' + fmt(r.salary) + '/mnd · har ansatt ' + o.hired + ' og utvidet ' + o.expanded +
            (o.last ? ' (forrige måned: ' + o.last.hired + ' og ' + o.last.expanded + ')' : '') + (r.none ? ' · ' + r.none + ' uten leder nå' : '') + mineText(r) }),
          autos
        ]);
      } else {
        var sel = h('select', { id: 'region-who-' + r.id, 'aria-label': 'Regiondirektør for ' + r.label }, [h('option', { value: '', text: 'Velg direktør …' })].concat(cands.map(function (c) {
          return h('option', { value: c.kind + ':' + c.id, text: c.director.name + ' ' + H.stars(c.director.skill) + ' · ' + (c.kind === 'sub' ? 'nå i ' + c.sub.name : 'søker jobb') +
            ' · ' + fmt(Math.round(c.director.salary * k.salary)) + '/mnd' });
        })));
        var btn = h('button', { class: 'small', 'data-action': 'region-appoint', 'data-arg': r.id, text: 'Opprett' });
        if (r.problem || !cands.length) { btn.disabled = true; sel.disabled = true; btn.title = r.problem || 'Ingen direktører å velge mellom'; }
        row = h('div', { class: 'channel', id: 'region-' + r.id }, [
          UIKit.titled(r.label, r.icon), h('div', { class: 'actions' }, [sel, btn]),
          h('span', { class: 'meta' + (r.problem ? '' : ''), text: r.subs + (r.subs === 1 ? ' selskap' : ' selskaper') + (r.none ? ' · ' + r.none + ' uten leder' : '') + mineText(r) + (r.problem ? ' · ' + r.problem : '') })
        ]);
      }
      box.appendChild(row);
    });
  }

  // ---------- Fase 66: siden for ett selskap ----------
  var openSub = null, subPageKey = null;
  function renderSubPage(state) {
    var box = $('sub-page');
    if (!box) return;
    var sub = openSub && Group.find(state, openSub);
    if (!sub) { if (!box.hidden) { box.hidden = true; box.innerHTML = ''; } openSub = null; subPageKey = null; return; }
    var key = [sub.id, sub.level, sub.management, sub.director ? sub.director.id : '', sub.name, sub.listed ? 'L' : '', Pins.isPinned(state, 'sub:' + sub.id) ? 'P' : '', state.day, Math.round(state.money / 1e4), state.log.length ? state.log[0].day + state.log[0].text.length : 0].join('|');
    if (key === subPageKey) return;
    subPageKey = key;
    var h = UIKit.h, fmt = UIKit.fmt, short = UIKit.short, p = Group.subPage(state, sub), m = World.market(sub.market);
    box.hidden = false;
    box.innerHTML = '';
    box.appendChild(h('div', { class: 'drawer-head' }, [
      h('h3', { class: 'with-icon' }, [h('span', { 'aria-hidden': 'true', text: Config.sectors[sub.sector].icon }), h('span', { text: sub.name })]),
      // Fase 96: resultatet for selskapet kan festes i Oversikt
      (function () {
        var on = Pins.isPinned(state, 'sub:' + sub.id), why = on ? null : Pins.problem(state, 'sub:' + sub.id);
        var b = h('button', { class: 'small secondary sub-pin' + (on ? ' on' : ''), type: 'button', 'data-pin-toggle': 'sub:' + sub.id, 'aria-pressed': String(on),
          title: why || (on ? 'Fjern resultatet fra Oversikt' : 'Fest resultatet i Oversikt'), text: on ? '✓ Festet' : 'Fest i Oversikt' });
        if (why) b.disabled = true;
        return b;
      })(),
      h('button', { class: 'alert-close', 'data-action': 'sub-close', 'aria-label': 'Lukk siden', title: 'Lukk', text: '×' })
    ]));
    box.appendChild(h('p', { class: 'muted small', text: Config.sectors[sub.sector].label + ' · ' + (sub.city ? sub.city + ', ' : '') + m.name + ' · nivå ' + sub.level + ' · ' +
      Engine.num(Group.employees(sub)) + ' ansatte · ' + (sub.acquired ? 'kjøpt' : 'startet') + ' for ' + (p.age < 60 ? p.age + (p.age === 1 ? ' dag' : ' dager') : Math.round(p.age / 30) + ' mnd') + ' siden' }));
    if (p.tags.length) box.appendChild(h('div', { class: 'sub-tags' }, p.tags.map(function (t) { return UIKit.pill(t.text, t.level); })));
    var facts = h('dl', { class: 'facts' });
    UIKit.setList(facts, [
      ['Forrige måned', fmt(p.last), p.last >= 0 ? 'good' : 'bad'],
      ['Forventet nå', fmt(p.expected) + '/mnd', p.expected >= 0 ? '' : 'bad'],
      ['Verdi (salg)', fmt(p.value)],
      ['Ledelse', sub.management === 'none' ? 'ingen leder' : sub.management === 'manual' ? 'du selv' : p.director.name, sub.management === 'none' ? 'bad' : '']
    ]);
    box.appendChild(facts);
    if (p.gap) box.appendChild(h('p', { class: 'small gap-why', text: (p.gap.up ? '▲ ' : '▼ ') + 'Forventet er ' + (p.gap.up ? 'høyere' : 'lavere') + ' enn forrige måned: ' + p.gap.text + '.' }));
    var cols = h('div', { class: 'sub-page-cols' });
    // Historikk
    var hist = h('div', { class: 'sub-page-block' }, [h('h4', { text: 'Resultat per måned' })]);
    if (p.history.length) {
      hist.appendChild(UIKit.sparkline(p.history, 'Resultat ' + sub.name + ' siste ' + p.history.length + ' måneder'));
      var best = Math.max.apply(null, p.history), worst = Math.min.apply(null, p.history);
      hist.appendChild(h('p', { class: 'muted small', text: p.history.length + ' mnd · best ' + short(best) + ' · svakest ' + short(worst) + (p.streak >= 2 ? ' · taper ' + p.streak + ' mnd på rad' : '') }));
    } else hist.appendChild(h('p', { class: 'muted small', text: 'Ingen hele måneder ennå.' }));
    cols.appendChild(hist);
    // Hvorfor resultatet går opp og ned
    var why = h('div', { class: 'sub-page-block' }, [h('h4', { text: 'Hva som trekker opp og ned' })]);
    var fl = h('ul', { class: 'sub-factors' });
    p.factors.slice(0, 7).forEach(function (f) {
      var pct = Math.round((f.f - 1) * 100);
      fl.appendChild(h('li', null, [h('span', { text: f.label }), h('strong', { class: pct >= 0 ? 'good' : 'bad', text: (pct >= 0 ? '+' : '−') + Math.abs(pct) + ' %' })]));
    });
    why.appendChild(p.factors.length ? fl : h('p', { class: 'muted small', text: 'Ingenting spesielt, vanlige forhold.' }));
    why.appendChild(h('p', { class: 'muted small', text: 'Omsetningen sammenlignet med vanlige forhold og deg som leder.' }));
    cols.appendChild(why);
    // Direktøren
    var dir = h('div', { class: 'sub-page-block' }, [h('h4', { text: 'Direktør' })]);
    if (p.director) {
      var pers = Config.personalities[p.director.personality];
      dir.appendChild(h('p', null, [h('strong', { text: p.director.name + ' ' }), h('span', { class: 'stars', text: H.stars(p.director.skill) })]));
      dir.appendChild(h('p', { class: 'muted small', text: pers.label + ': ' + pers.text + ' Lønn ' + fmt(p.director.salary) + '/mnd.' +
        (p.director.personality === 'gradig' && p.skimmed > 0 ? ' Har tatt ' + short(p.skimmed) + ' til seg selv.' : '') }));
    } else dir.appendChild(h('p', { class: 'muted small', text: sub.management === 'manual' ? 'Du leder selv (' + H.round1(Group.manualHours(state)) + ' t/dag).' : 'Ingen leder. Selskapet gir bare ' + Math.round(Config.group.unmanagedFactor * 100) + ' % av det det kunne.' }));
    cols.appendChild(dir);
    // Hendelser
    var ev = h('div', { class: 'sub-page-block' }, [h('h4', { text: 'Hendelser' })]);
    if (p.events.length) ev.appendChild(h('ul', { class: 'sub-events' }, p.events.map(function (e) {
      return h('li', { class: e.type }, [h('span', { class: 'muted small', text: Engine.dateText(e.day) + ' ' }), h('span', { text: e.text })]);
    })));
    else ev.appendChild(h('p', { class: 'muted small', text: 'Ingen hendelser i loggen ennå.' }));
    cols.appendChild(ev);
    box.appendChild(cols);
    // Knappene (fra «⋯» på raden før fase 66)
    var btns = h('div', { class: 'buttons sub-page-actions' });
    if (sub.management === 'none') {
      var bd = Group.bestDirector(state);
      var hb = h('button', { class: 'small', 'data-action': 'hire-best', 'data-id': sub.id, text: bd ? 'Ansett ' + bd.name + ' ' + H.stars(bd.skill) : 'Ingen direktør ledig' });
      hb.disabled = !bd;
      btns.appendChild(hb);
    }
    var upc = Group.upgradeCost(sub), ub = h('button', { class: 'small' + (Group.canFlagship(sub) ? ' flagship-btn' : ''), 'data-action': 'upgrade', 'data-id': sub.id, text: upLabel(sub, upc), title: upgradeText(state, sub) });
    ub.disabled = state.money < upc || Group.topped(sub);
    btns.appendChild(ub);
    if (sub.listed) btns.appendChild(h('button', { class: 'small secondary', 'data-action': 'buybackSub', 'data-id': sub.id, text: 'Kjøp tilbake aksjene' }));
    else {
      var soProb = Group.spinOffProblem(state, sub);
      var so = h('button', { class: 'small secondary', 'data-action': 'spinoff', 'data-id': sub.id, text: 'Børsnoter ' + Math.round(Config.group.spinOff.share * 100) + ' %',
        title: soProb || 'Selg en del av selskapet på børsen' });
      so.disabled = !!soProb;
      btns.appendChild(so);
      var partner = Group.mergePartners(state, sub)[0];
      if (partner) btns.appendChild(h('button', { class: 'small secondary', 'data-action': 'merge', 'data-id': sub.id, 'data-arg2': partner.id, text: 'Slå sammen med ' + partner.name }));
    }
    btns.appendChild(h('button', { class: 'small secondary danger', 'data-action': 'sell', 'data-id': sub.id, 'data-name': sub.name, 'data-value': fmt(Group.saleValue(state, sub)),
      text: 'Selg (' + short(p.value) + ')' }));
    box.appendChild(btns);
    if (!Group.topped(sub)) box.appendChild(h('p', { class: 'muted small', id: 'sub-page-up', text: (Group.canFlagship(sub) ? 'Flaggskip, trinn ' + (Group.flagship(sub) + 1) + ' av ' +
      Config.group.flagship.steps + ': ' : 'Utvide: ') + upgradeText(state, sub) }));
  }

  // Fase 108: knappeteksten og nivåcellen (nivå 20 med stjerne og trinn for flaggskip).
  function upLabel(sub, cost) {
    if (Group.topped(sub)) return 'Høyeste nivå';
    return Group.canFlagship(sub) ? 'Flaggskip ' + (Group.flagship(sub) + 1) + ' (' + H.fmt(cost) + ')' : 'Utvid (' + H.fmt(cost) + ')';
  }
  function levelCell(td, sub) {
    td.appendChild(document.createTextNode(String(sub.level)));
    var f = Group.flagship(sub);
    if (f) td.appendChild(H.h('span', { class: 'flag-badge', title: 'Flaggskip, trinn ' + f + ' av ' + Config.group.flagship.steps }, [UIKit.icon('⭐'), H.h('span', { text: String(f) })]));
  }

  // Fase 45: «≈ +X/mnd · tilbake på Y mnd» for en utvidelse.
  function upgradeText(state, sub) {
    var g = Group.upgradeGain(state, sub);
    if (g.max) return 'Selskapet er på høyeste nivå.';
    if (g.gain <= 0) return (Group.canFlagship(sub) ? 'Neste flaggskiptrinn' : 'Nivå ' + (sub.level + 1)) + ' gir ikke mer overskudd nå';
    var m = Math.ceil(g.months);
    return '+' + UIKit.short(g.gain) + '/mnd, betaler seg på ' + (m > 120 ? 'over 10 år' : m + (m === 1 ? ' måned' : ' måneder'));   // fase 89
  }

  // Oppdater tallene i én rad uten å bygge den på nytt.
  function updateSubRow(state, sub) {
    var r = subRows[sub.id];
    if (!r) return;
    var fmt = H.fmt;
    var exp = Group.expectedMonthlyProfit(state, sub);
    var upCost = Group.upgradeCost(sub);
    r.tr.className = (sub.management === 'none' ? 'warn-row' : '') + (flashId === sub.id && Date.now() < flashUntil ? ' row-flash' : '');
    r.profit.className = sub.lastMonthProfit >= 0 ? 'good' : 'bad';
    r.amt.textContent = fmt(sub.lastMonthProfit);
    // Fase 66: grunnen når forrige måned og forventet spriker, og problemene som merkelapper
    var gap = Group.profitGap(state, sub);
    r.gap.textContent = gap ? gap.text : '';
    r.gap.hidden = !gap;
    var tagKey = sortKey === 'problems' ? Group.subTags(state, sub).map(function (t) { return t.level + ':' + t.text; }).join('|') : '';
    if (r.tags.dataset.key !== tagKey) {
      r.tags.dataset.key = tagKey;
      r.tags.innerHTML = '';
      if (tagKey) tagKey.split('|').forEach(function (t) { var i = t.indexOf(':'); r.tags.appendChild(UIKit.pill(t.slice(i + 1), t.slice(0, i))); });
    }
    r.tags.hidden = !tagKey;
    var mo = r.manage.querySelector('option[value="manual"]');
    if (mo) { mo.textContent = manualLabel(state, sub); mo.disabled = sub.management !== 'manual' && !shared66(state).mi.can; }
    r.exp.className = exp >= 0 ? '' : 'bad';
    r.exp.textContent = fmt(exp);
    r.up.textContent = upLabel(sub, upCost);   // fase 108: flaggskip over nivå 20
    r.up.disabled = state.money < upCost || Group.topped(sub);
    r.up.classList.toggle('flagship-btn', Group.canFlagship(sub));
    var gainText = upgradeText(state, sub);   // fase 45: hva utvidelsen gir igjen
    r.up.title = gainText;
    r.upNote.textContent = Group.topped(sub) ? 'Høyeste nivå' : gainText;
    var lvKey = sub.level + ':' + Group.flagship(sub);
    if (r.level.dataset.key !== lvKey) { r.level.dataset.key = lvKey; r.level.innerHTML = ''; levelCell(r.level, sub); }
    if (r.hire) {
      var best = Group.bestDirector(state);
      // Fase 66: når massehandlingen finnes, er knappen på raden bare et ikon
      var many = shared66(state).none > 1;
      r.hire.classList.toggle('icon-only', !!(best && many));
      r.hire.setAttribute('aria-label', best ? 'Ansett direktør i ' + sub.name : 'Ingen direktør ledig');
      r.hire.textContent = best ? (many ? '👔' : 'Ansett direktør') : 'Ingen direktør ledig';
      r.hire.disabled = !best;
      r.hire.title = best ? best.name + ', ' + H.stars(best.skill) + ' · ' + fmt(best.salary) + '/mnd' : 'Nye kandidater kommer snart';
    }
  }

  function renderDirectors(state) {
    var h = H.h, fmt = H.fmt;
    var active = document.activeElement;
    if (active && active.tagName === 'SELECT' && el.directors.contains(active)) return;
    // Bygg bare på nytt når kandidatene eller selskapene har endret seg.
    var key = state.directorCandidates.map(function (d) { return d.id; }).join(',') + '|' +
      state.subsidiaries.map(function (s) { return s.id + ':' + (s.director ? s.director.id : '') + ':' + s.management + ':' + s.name; }).join(',');
    var nextIn = Math.max(0, state.directorsNextDay - state.day);
    if (key === directorsKey && directorsHint && el.directors.contains(directorsHint)) {
      directorsHint.textContent = 'Nye kandidater om ' + nextIn + ' dager.';
      return;
    }
    directorsKey = key;
    el.directors.innerHTML = '';
    if (!state.subsidiaries.length) {
      el.directors.appendChild(h('p', { class: 'muted small', text: 'Direktører kan ansettes når du har datterselskaper.' }));
      return;
    }
    var list = h('ul', { class: 'people' });
    state.directorCandidates.forEach(function (d) {
      var p = Config.personalities[d.personality];
      var target = h('select', { id: 'director-target-' + d.id, 'aria-label': 'Selskap for ' + d.name });
      state.subsidiaries.forEach(function (sub) {
        target.appendChild(h('option', { value: sub.id, text: sub.name + (sub.director ? ' (bytt ut ' + sub.director.name.split(' ')[0] + ' ' + H.stars(sub.director.skill) + ')' : '') }));
      });
      var noLeader = state.subsidiaries.find(function (s) { return s.management === 'none'; });
      if (noLeader) target.value = noLeader.id;
      list.appendChild(h('li', { class: 'person' }, [
        h('div', { class: 'who' }, [
          h('strong', { text: d.name }),
          h('span', { class: 'stars', text: H.stars(d.skill), title: 'Ferdighet ' + d.skill + ' av 5' }),
          h('div', { class: 'meta', text: fmt(d.salary) + '/mnd' })
        ]),
        h('div', null, [h('span', { class: 'tag', text: p.label }), h('div', { class: 'meta', text: p.text })]),
        target,
        h('div', { class: 'actions' }, [h('button', { class: 'small', 'data-action': 'hire-director', 'data-id': d.id, text: 'Ansett' })])
      ]));
    });
    if (!state.directorCandidates.length) list.appendChild(h('li', { class: 'muted small', text: 'Ingen kandidater akkurat nå.' }));
    el.directors.appendChild(list);
    directorsHint = h('p', { class: 'hint', text: 'Nye kandidater om ' + nextIn + ' dager.' });
    el.directors.appendChild(directorsHint);
  }

  var directorsKey = null, directorsHint = null;

  // ---------- Oppkjøp ----------
  function signed(v) { return (v >= 0 ? '+' : '−') + H.fmt(Math.abs(v)); }

  function renderAcquisitions(state) {
    var h = H.h, fmt = H.fmt;
    var buyable = state.competitors.filter(function (c) { return Group.competitorPrice(state, c) !== null; });
    var cheapest = state.forSale.concat([]).sort(function (a, b) { return a.price - b.price; })[0];
    document.getElementById('acq-summary').textContent = state.forSale.length + (state.forSale.length === 1 ? ' selskap' : ' selskaper') + ' til salgs' +
      (cheapest ? ' (fra ' + fmt(cheapest.price) + ')' : '') + ' · ' + buyable.length +
      (buyable.length === 1 ? ' konkurrent' : ' konkurrenter') + ' du kan kjøpe';
    el['for-sale'].innerHTML = '';
    state.forSale.forEach(function (c) {
      var fp = Group.forSaleProfit(state, c);   // fase 45: uten leder og med direktør
      var sign = signed, price = Group.forSalePrice(state, c), problem = Group.buyProblem(state, price);
      var btn = h('button', { class: 'small', 'data-action': 'buy', 'data-id': c.id, text: 'Kjøp for ' + fmt(price) });
      // Fase 63: direktøren som følger med kan velges bort
      var without = c.director ? h('button', { class: 'small secondary', 'data-action': 'buy', 'data-id': c.id, 'data-arg2': 'without', text: 'Kjøp uten direktøren' }) : null;
      if (problem) { btn.disabled = true; if (without) without.disabled = true; }
      var dirText = fp.own ? 'med ' + c.director.name.split(' ')[0] + ' ' + H.stars(fp.skill) + ' ' + sign(fp.director) + '/mnd'
        : !fp.worth ? 'lønner seg ikke med direktør' : 'med ' + (fp.typical ? 'en direktør ' + H.stars(3) : fp.name + ' ' + H.stars(fp.skill)) + ' ' + sign(fp.director) + '/mnd';
      el['for-sale'].appendChild(h('div', { class: 'channel', id: 'for-sale-' + c.id }, [
        h('strong', { text: c.name }),
        h('div', { class: 'actions' }, [btn, without]),
        h('span', { class: 'meta', text: Config.sectors[c.sector].label + ' · ' + World.market(c.market).name + ' · nivå ' + c.level +
          ' · ' + (c.director ? 'direktør ' + c.director.name + ' ' + H.stars(c.director.skill) + ' (' + Config.personalities[c.director.personality].label.toLowerCase() + ', ' +
            fmt(c.director.salary) + '/mnd) følger med' : 'ingen leder') }),
        h('span', { class: 'meta for-sale-profit' }, [
          h('span', { class: fp.none >= 0 ? '' : 'bad', text: 'Uten leder ' + sign(fp.none) + '/mnd' }),
          document.createTextNode(' · '),
          h('span', { class: !fp.worth ? 'muted' : fp.director >= 0 ? 'good' : 'bad', text: dirText,
            title: fp.own ? 'Direktøren følger med på kjøpet. Velg «Kjøp uten direktøren» for å slippe lønna.' : !fp.worth ? 'Lønna til direktørene som søker, er høyere enn det de tjener inn i et selskap av denne størrelsen' :
              fp.typical ? 'Med en vanlig direktør (tre stjerner)' : 'Med den direktøren som søker jobb nå og gir best resultat her, ' + fp.name })
        ]),
        problem ? h('span', { class: 'meta bad buy-problem', text: problem }) : null
      ]));
    });
    if (!state.forSale.length) el['for-sale'].appendChild(h('p', { class: 'muted small', text: 'Ingen selskaper til salgs akkurat nå.' }));

    el['buy-competitors'].innerHTML = '';
    state.competitors.forEach(function (c) {
      var plan = Group.competitorPlan(state, c), price = plan.price;
      if (price === null) {   // fase 63: oppkjøperen – hva som må til
        el['buy-competitors'].appendChild(h('div', { class: 'channel', id: 'buy-comp-' + c.id }, [h('strong', { text: c.name }),
          h('span', { class: 'muted small', text: 'For stor til å kjøpes' }),
          plan.need ? h('span', { class: 'meta', text: 'Kan kjøpes når konsernet er verdt ' + fmt(plan.need.need) + ' (nå ' + fmt(plan.need.now) + '), og koster da det dobbelte.' }) : null]));
        return;
      }
      var merge = h('button', { class: 'small', 'data-action': 'buyComp', 'data-id': c.id, 'data-arg2': 'merge', text: 'Kjøp og slå sammen (' + fmt(price) + ')' });
      var keep = h('button', { class: 'small secondary', 'data-action': 'buyComp', 'data-id': c.id, 'data-arg2': 'keep', text: 'Som datterselskap' });
      if (plan.problem) { merge.disabled = true; keep.disabled = true; }
      var k = plan.keep;
      el['buy-competitors'].appendChild(h('div', { class: 'channel', id: 'buy-comp-' + c.id }, [
        h('strong', { text: c.name }),
        h('div', { class: 'actions' }, [merge, keep]),
        // Fase 88: kort – hva hvert valg gir. Forskjellen (kundene blir ikke dine som datterselskap) står i kortets «i».
        h('span', { class: 'meta', text: 'Slå sammen: +' + plan.customers + ' % kunder.' }),
        // Fase 63: hva «Som datterselskap» gir
        h('span', { class: 'meta comp-keep', text: 'Som datterselskap: nivå ' + k.level + ' i Norge, ' + signed(k.none) + '/mnd uten leder' +
          (k.director > k.none ? ', ' + signed(k.director) + ' med ' + (k.typical ? 'en direktør' : k.name) : '') + '.' }),
        plan.problem ? h('span', { class: 'meta bad buy-problem', text: plan.problem }) : null
      ]));
    });
    if (!state.competitors.length) el['buy-competitors'].appendChild(h('p', { class: 'muted small', text: 'Ingen konkurrenter å kjøpe.' }));
  }

  // ---------- Børs ----------

  function renderStock(state) {
    var h = H.h, fmt = H.fmt;
    var st = state.stock;
    var box = el['stock-panel'];
    box.innerHTML = '';
    if (!st.listed) {
      box.appendChild(h('p', { class: 'small', text: 'Ved børsnotering selger du en del av selskapet til nye aksjonærer og får mye kapital. Men aksjonærene forventer ' +
        Math.round(Config.stock.expectedGrowth * 100) + ' % vekst hvert kvartal.' }));
      var req = h('ul', { class: 'checklist' });
      Stock.requirements(state).forEach(function (r) {
        var li = h('li', { class: r.ok ? 'good' : 'muted', text: (r.ok ? '✓ ' : '○ ') + r.text + (r.now ? ' (nå: ' + r.now + ')' : '') });
        // Fase 45: forfalte regninger kan betales rett herfra (eller du går til regningene om pengene ikke rekker).
        if (r.key === 'bills' && !r.ok) {
          var owed = state.bills.filter(function (b) { return b.overdue; }).reduce(function (s, b) { return s + b.amount; }, 0);
          li.appendChild(document.createTextNode(' '));
          li.appendChild(state.money >= owed
            ? h('button', { class: 'small', 'data-action': 'pay-overdue', text: 'Betal nå (' + fmt(owed) + ')' })
            : h('button', { class: 'small secondary', 'data-action': 'to-bills', text: 'Til regningene' }));
        }
        req.appendChild(li);
      });
      box.appendChild(req);
      var btns = h('div', { class: 'buttons' });
      var value = Engine.valuation(state);
      Config.stock.shareOptions.forEach(function (share) {
        var raised = Stock.ipoPlan(state, share).raised;   // fase 64: runde tall
        var b = h('button', { 'data-action': 'ipo', 'data-arg': String(share), text: 'Selg ' + Math.round(share * 100) + ' % (ca. ' + UIKit.short(raised) + ')' });
        if (!Stock.canIpo(state)) b.disabled = true;
        btns.appendChild(b);
      });
      box.appendChild(btns);
      return;
    }
    var cap = Stock.marketCap(state);
    var change = st.price / st.ipoPrice - 1;
    var target = Stock.quarterTarget(st);
    var short = UIKit.short, qp = Stock.quarterProgress(state), pn = Stock.pressureNote(state);
    // Fase 87: kurslinja som på en børsterminal – ticker, kurs, endring i dag og siden notering.
    box.appendChild(stockTape(state));
    var facts = h('dl', { class: 'facts' });
    // Fase 87: kurs og børsverdi står i kurslinja over.
    H.setList(facts, [
      ['Dine aksjer er verdt', fmt(cap * state.ownership / 100) + ' (du eier ' + Engine.formatPercent(state.ownership) + ')'],
      ['Din private formue (utbytte)', fmt(state.personalWealth)],
      ['Press fra aksjonærene', st.pressure + ' / ' + Config.stock.pressureLimit, st.pressure >= 2 ? 'bad' : st.pressure === 1 ? 'warn' : '']
    ]);
    box.appendChild(facts);
    // Fase 64: kvartalsmålet som fremdriftsstolpe, farget etter om du ligger an til å nå det
    var qBox = h('div', { class: 'stock-quarter', id: 'stock-quarter' });
    if (qp.target === null) {
      qBox.appendChild(h('p', { class: 'small', text: 'Første kvartalsrapport om ' + qp.daysLeft + ' dager (resultat så langt ' + short(qp.soFar) + '). Da settes målet: ' +
        Math.round(Config.stock.expectedGrowth * 100) + ' % vekst kvartalet etter.' }));
    } else {
      var qCls = qp.onTrack ? 'good' : qp.share >= 0.5 ? 'warn' : 'bad', qPct = Math.max(0, Math.round(qp.share * 100));
      qBox.appendChild(h('div', { class: 'stock-quarter-head' }, [h('strong', { text: 'Kvartalsmålet' }),
        h('span', { class: 'muted small', text: qPct + ' % av målet, ' + qp.daysLeft + (qp.daysLeft === 1 ? ' dag' : ' dager') + ' igjen' })]));
      qBox.appendChild(UIKit.bar(qPct, qCls, short(qp.soFar) + ' av ' + short(qp.target)));
      qBox.appendChild(h('p', { class: 'small stock-quarter-note ' + qCls, text: short(qp.soFar) + ' av ' + short(qp.target) + ' · ' +
        (qp.onTrack ? 'ligger an til å nå målet (ca. ' + short(qp.pace) + ')' : 'ligger an til ca. ' + short(qp.pace) + ', under målet') }));
    }
    box.appendChild(qBox);
    // Fase 64: hva presset fører til, med eierandelen og 50 %-grensen
    box.appendChild(h('p', { class: 'small stock-pressure tone-' + pn.level, id: 'stock-pressure', text: pn.text }));
    // Fase 29: kursen det siste året, med merker for rapporter, utbytte og emisjoner. Fase 64: tom dagen du noterer.
    if (state.day === st.listedDay) box.appendChild(h('p', { class: 'muted small stock-chart-empty', text: '📈 Kursgrafen fylles ut fra i morgen.' }));
    else { box.appendChild(stockChart(state)); box.appendChild(stockLegend()); }
    var dp = Stock.dividendPlan(state);
    var divBtn = h('button', { 'data-action': 'dividend', title: dp.problem || '', text: 'Betal utbytte ' + short(dp.amount) + ' → du får ca. ' + short(dp.yours) + ' privat' });
    if (dp.problem) divBtn.disabled = true;
    // Fase 32: tilbakekjøp av egne aksjer
    var bb = Stock.buybackPlan(state), ip64 = Stock.issuePlan(state);
    var bbBtn = h('button', { 'data-action': 'buyback', title: bb.problem || ('Du eier ' + Engine.formatPercent(bb.ownership) + ' etterpå'),
      text: 'Kjøp tilbake ' + Math.round(Config.stock.buybackShare * 100) + ' % (ca. ' + short(bb.cost) + ')' });
    if (bb.problem) bbBtn.disabled = true;
    box.appendChild(h('div', { class: 'buttons' }, [
      divBtn, bbBtn,
      h('button', { class: 'secondary', 'data-action': 'issue', text: 'Utsted nye aksjer (ca. +' + short(ip64.raised) + ')' })
    ]));
    // Fase 88: bare tallet som hjelper valget; hva tilbakekjøp er, står i kortets «i».
    box.appendChild(h('p', { class: 'hint', text: bb.problem && bb.shares === 0 ? 'Tilbakekjøp: ' + bb.problem.toLowerCase() + '.'
      : 'Etter tilbakekjøp eier du ' + Engine.formatPercent(bb.ownership) + '.' }));
  }

  // Fase 87: tickeren er de fire første bokstavene i navnet (konsernnavnet hvis det finnes).
  function ticker(state) {
    var name = String(state.groupName || state.business.name || 'KONG').toUpperCase().replace(/[^A-ZÆØÅ]/g, '');
    return (name + 'XXXX').slice(0, 4);
  }
  function stockTape(state) {
    var h = H.h, st = state.stock, hist = st.history || [];
    var prev = hist.length >= 2 ? hist[hist.length - 2] : st.ipoPrice || st.price;
    var day = st.price - prev, dayPct = prev ? day / prev : 0, since = st.ipoPrice ? st.price / st.ipoPrice - 1 : 0;
    var arrow = function (v) { return v > 0.00001 ? '▲' : v < -0.00001 ? '▼' : '■'; };
    var cls = function (v) { return v > 0.00001 ? 'up' : v < -0.00001 ? 'down' : 'flat'; };
    var pct = function (v) { return (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(2).replace('.', ',') + ' %'; };
    var num = function (v) { return Math.abs(v).toFixed(2).replace('.', ','); };
    return h('div', { class: 'stock-tape', id: 'stock-tape', role: 'group', 'aria-label': 'Kurs' }, [
      h('span', { class: 'tk-sym', text: ticker(state) }),
      h('span', { class: 'tk-price', text: num(st.price) }),
      h('span', { class: 'tk-chg ' + cls(day), text: arrow(day) + ' ' + (day >= 0 ? '+' : '−') + num(day) + ' (' + pct(dayPct) + ')' }),
      h('span', { class: 'tk-since ' + cls(since), text: 'notering ' + pct(since) }),
      h('span', { class: 'tk-cap', text: 'børsverdi ' + UIKit.short(Stock.marketCap(state)) })
    ]);
  }

  var lastState = null;
  // ---------- Fase 29: underfaner, nøkkeltall og handlinger for mange ----------

  var currentSub = 'konsern';
  function showSub(name) {
    currentSub = name === 'vekst' || name === 'rom' ? name : 'konsern';   // fase 123: «Rom og fly»
    document.body.dataset.konsernSub = currentSub;
    if (typeof UI !== 'undefined' && UI.activeTab) pack();
    document.querySelectorAll('[data-sub-btn]').forEach(function (b) {
      var on = b.dataset.subBtn === currentSub;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.classList.toggle('active', on);
    });
  }

  function renderKpis(state) {
    var box = $('konsern-kpis');
    if (!box) return;
    var hist = UIKit.history, short = UIKit.short;
    var subs = state.subsidiaries, none = subs.filter(function (s) { return s.management === 'none'; }).length;
    var subProfit = subs.reduce(function (a, s) { return a + (s.lastMonthProfit || 0); }, 0);
    var lands = Object.keys(World.marketCounts(state)).length;
    UIKit.kpiCards(box, [
      { key: 'value', label: 'Konsernverdi', raw: Engine.valuation(state), format: short, spark: hist(state, 'valuation'),
        note: 'Nummer ' + Rivals.place(state) + ' av ' + Rivals.total(state), title: 'Selskapsverdien til hele konsernet' },
      { key: 'subprofit', label: 'Datterselskapene', raw: subProfit, format: function (v) { return (v >= 0 ? '+' : '−') + short(Math.abs(v)); },
        note: 'resultat forrige måned', noteCls: subProfit >= 0 ? 'good' : 'bad', title: 'Samlet resultat for datterselskapene forrige måned' },
      { key: 'subs', label: 'Selskaper', raw: subs.length, format: function (v) { return String(Math.round(v)); },
        note: lands + (lands === 1 ? ' land' : ' land') + ' · ' + Engine.num(Group.employeeCount(state)) + ' ansatte' },   // fase 93: «452 016», ikke «452016»
      { key: 'noleader', label: 'Uten leder', raw: none, format: function (v) { return String(Math.round(v)); },
        note: none ? 'trenger en direktør' : 'alle har leder', noteCls: none ? 'bad' : 'good' }
    ]);
  }

  var bulkKey = null;
  function renderBulk(state) {
    var box = $('bulk-actions');
    if (!box) return;
    var d = Group.bulkPlan(state, 'directors'), x = Group.bulkPlan(state, 'expand');
    var key = d.items.length + ':' + d.left + '|' + x.items.length + ':' + x.cost;
    if (key === bulkKey) return;
    bulkKey = key;
    var h = UIKit.h, fmt = UIKit.fmt;
    box.innerHTML = '';
    var none = d.items.length + d.left;
    if (none) {
      var b1 = h('button', { class: 'small', 'data-action': 'bulk', 'data-arg': 'directors',
        text: '👔 Ansett direktør til ' + (d.items.length || none) + ' uten leder' });
      if (!d.items.length) { b1.disabled = true; b1.title = 'Ingen direktører søker jobb akkurat nå.'; }
      box.appendChild(b1);
    }
    if (x.items.length) {
      box.appendChild(h('button', { class: 'small secondary', 'data-action': 'bulk', 'data-arg': 'expand',
        text: '⬆️ Utvid ' + x.items.length + ' med overskudd (' + fmt(x.cost) + ')' }));
    }
    box.hidden = !box.children.length;
  }

  function askBulk(kind) {
    var plan = Group.bulkPlan(lastState, kind), fmt = UIKit.fmt;
    if (!plan.items.length) return;
    var lines = plan.items.slice(0, 8).map(function (it) {
      return kind === 'directors' ? '• ' + it.candidate.name + ' → ' + it.sub.name + ' (' + fmt(it.candidate.salary) + '/mnd)'
        : '• ' + it.sub.name + ': nivå ' + it.sub.level + ' → ' + (it.sub.level + 1) + ' (' + fmt(it.cost) + ')';
    });
    if (plan.items.length > 8) lines.push('… og ' + (plan.items.length - 8) + ' til');
    var text = kind === 'directors'
      ? 'Ansette ' + plan.items.length + (plan.items.length === 1 ? ' direktør' : ' direktører') + '? Lønn til sammen ' + fmt(plan.salary) + ' i måneden.' +
        (plan.left ? ' ' + plan.left + ' selskaper får ingen, fordi det ikke er flere som søker.' : '')
      : 'Utvide ' + plan.items.length + ' selskaper for ' + fmt(plan.cost) + ' til sammen?' +
        (plan.left ? ' ' + plan.left + ' til har overskudd, men pengene rekker ikke.' : '');
    UIKit.ask(text + '\n\n' + lines.join('\n'), { title: kind === 'directors' ? 'Ansett direktører' : 'Utvid selskapene', ok: kind === 'directors' ? 'Ansett' : 'Utvid' },
      function () { handlers.act('group', 'bulk', kind); });
  }

  // ---------- Fase 29: kursgraf med hendelser ----------
  var EVENT_KIND = { ipo: ['🔔', 'info'], report: ['📄', 'info'], beat: ['▲', 'good'], miss: ['▼', 'bad'], dividend: ['💰', 'good'], issue: ['🧾', 'warn'], buyback: ['🔁', 'good'] };
  function stockChart(state) {
    var st = state.stock, pts = (st.chart || []).slice();
    if (!pts.length || pts[pts.length - 1].d !== state.day) pts.push({ d: state.day, p: Math.round(st.price * 100) / 100 });
    var W = 600, Hh = 190, L = 46, R = 10, T = 12, Bt = 26;
    var from = Math.max(pts[0].d, state.day - 360), to = Math.max(from + 1, state.day);
    pts = pts.filter(function (p) { return p.d >= from; });
    var lo = Math.min.apply(null, pts.map(function (p) { return p.p; })), hi = Math.max.apply(null, pts.map(function (p) { return p.p; }));
    // Noteringskursen tas med i skalaen bare når den er i nærheten, ellers blir kurven flat.
    if (st.ipoPrice && st.ipoPrice <= hi * 1.5 && st.ipoPrice >= lo / 1.5) { lo = Math.min(lo, st.ipoPrice); hi = Math.max(hi, st.ipoPrice); }
    if (hi - lo < 0.01) { hi += 1; lo = Math.max(0, lo - 1); }
    var pad = (hi - lo) * 0.08; lo = Math.max(0, lo - pad); hi += pad;
    var X = function (d) { return L + (d - from) / (to - from) * (W - L - R); };
    var Y = function (p) { return T + (1 - (p - lo) / (hi - lo)) * (Hh - T - Bt); };
    var root = svg('svg', { viewBox: '0 0 ' + W + ' ' + Hh, class: 'stock-chart', role: 'img',
      'aria-label': 'Aksjekursen ' + (to - from > 300 ? 'det siste året' : 'siden notering') + ': fra ' + H.round1(pts[0].p) + ' til ' + H.round1(st.price) + ' kr' });
    [0, 0.5, 1].forEach(function (f) {
      var v = lo + (hi - lo) * f, y = Y(v);
      root.appendChild(svg('line', { x1: L, x2: W - R, y1: y, y2: y, class: 'grid' }));
      var t = root.appendChild(svg('text', { x: L - 6, y: y + 4, 'text-anchor': 'end', class: 'axis' }));
      t.textContent = (v >= 100 ? Math.round(v) : H.round1(v)) + ' kr';
    });
    if (st.ipoPrice && st.ipoPrice >= lo && st.ipoPrice <= hi) {
      root.appendChild(svg('line', { x1: L, x2: W - R, y1: Y(st.ipoPrice), y2: Y(st.ipoPrice), class: 'ipo-line' }));
      var it = root.appendChild(svg('text', { x: W - R, y: Y(st.ipoPrice) - 4, 'text-anchor': 'end', class: 'axis' }));
      it.textContent = 'Noteringskurs';
    }
    var up = st.price >= pts[0].p;
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p.d).toFixed(1) + ' ' + Y(p.p).toFixed(1); }).join('');
    root.appendChild(svg('path', { d: d + 'L' + X(pts[pts.length - 1].d).toFixed(1) + ' ' + (Hh - Bt) + 'L' + X(pts[0].d).toFixed(1) + ' ' + (Hh - Bt) + 'Z', class: 'area ' + (up ? 'good' : 'bad') }));
    root.appendChild(svg('path', { d: d, class: 'line ' + (up ? 'good' : 'bad') }));
    // Månedsnavn langs bunnen
    for (var m = Math.ceil(from / Config.monthLength) * Config.monthLength; m <= to; m += Config.monthLength * 2) {
      var lab = root.appendChild(svg('text', { x: X(m), y: Hh - 8, 'text-anchor': 'middle', class: 'axis' }));
      lab.textContent = UIKit.monthShort(Math.max(1, m));
    }
    // Hendelsene som merker på linjen
    (st.events || []).filter(function (e) { return e.d >= from; }).forEach(function (e) {
      var k = EVENT_KIND[e.kind] || ['•', 'info'];
      var near = pts.reduce(function (a, p) { return Math.abs(p.d - e.d) < Math.abs(a.d - e.d) ? p : a; }, pts[0]);
      var g = root.appendChild(svg('g', { class: 'ev ' + k[1] }));
      g.appendChild(svg('line', { x1: X(e.d), x2: X(e.d), y1: Y(near.p), y2: Hh - Bt, class: 'ev-stem' }));
      g.appendChild(svg('circle', { cx: X(e.d), cy: Y(near.p), r: 5 }));
      g.appendChild(svg('title', {})).textContent = Engine.dateText(e.d) + ': ' + e.text;
    });
    return root;
  }

  function stockLegend() {
    var h = UIKit.h;
    return h('div', { class: 'stock-legend small muted' }, [['good', 'Over forventning / utbytte / tilbakekjøp'], ['bad', 'Under forventning'], ['warn', 'Emisjon'], ['info', 'Notering og rapport']]
      .map(function (x) { return h('span', { class: 'lg-item' }, [h('span', { class: 'ev-dot ' + x[0], 'aria-hidden': 'true' }), h('span', { text: x[1] })]); }));
  }

  // ---------- Fase 29: rivalens profil ----------
  var rivalOpen = null;
  function renderRival(state) {
    var box = $('rival-profile');
    if (!box) return;
    var p = rivalOpen && !Rivals.owns(state, rivalOpen) ? Rivals.profile(state, rivalOpen) : null;   // fase 98: kjøpte konsern har ingen profil
    box.hidden = !p;
    box.innerHTML = '';
    if (!p) return;
    var h = UIKit.h, short = UIKit.short, pct = function (g) { return (g >= 0 ? '+' : '−') + Math.abs(Math.round(g * 100)) + ' %'; };
    box.appendChild(h('div', { class: 'rival-head' }, [
      UIKit.titled(p.name, p.icon),
      h('span', { class: 'muted small', text: p.owner + ' · ' + World.market(p.home).name }),
      h('button', { class: 'small secondary', 'data-action': 'rival', 'data-arg': p.id, text: 'Lukk', 'aria-label': 'Lukk profilen' })
    ]));
    box.appendChild(h('div', { class: 'fact-chips' }, [
      h('span', { class: 'fact-chip' }, [h('span', { class: 'muted', text: 'Verdi ' }), h('strong', { text: short(p.value) })]),
      h('span', { class: 'fact-chip' }, [h('span', { class: 'muted', text: 'Vekst ' }), h('strong', { text: pct(p.growth) + '/år' })]),
      h('span', { class: 'fact-chip' }, [h('span', { class: 'muted', text: 'Din vekst ' }),
        h('strong', { class: p.yourGrowth === null ? '' : p.yourGrowth > p.growth ? 'good' : 'bad',
          text: p.yourGrowth === null ? 'for tidlig å si' : (p.yourGrowth >= Rivals.GROWTH_CAP ? 'over ' : '') + pct(p.yourGrowth) + '/år' })])
    ]));
    box.appendChild(h('p', { class: 'small' }, [h('span', { class: 'muted', text: 'Bransjer: ' }),
      document.createTextNode(p.sectors.map(function (s) { return (Config.sectors[s] ? Config.sectors[s].icon + ' ' + Config.sectors[s].label : s); }).join(' · '))]));
    box.appendChild(h('p', { class: 'small rival-lands' }, [h('span', { class: 'muted', text: 'Land: ' })].concat(p.markets.map(function (id) {
      return h('span', { class: 'rival-land' + (World.marketCounts(state)[id] ? ' mine' : ''), title: World.market(id).name + (World.marketCounts(state)[id] ? ' (du er også her)' : '') },
        [UIKit.countryBadge(id), document.createTextNode(' ' + World.market(id).name)]);
    }))));
    if (p.history.length > 1) {
      var n = Math.min(p.history.length, p.youHistory.length);
      var wrap = h('div', { class: 'rival-chart' });
      wrap.appendChild(UIKit.sparkline(p.history.slice(-n), p.name + ' siste ' + n + ' måneder'));
      if (n > 1) {
        var you = UIKit.sparkline(p.youHistory.slice(-n).map(function (v, i) { return v; }), 'Deg siste ' + n + ' måneder');
        you.classList.add('you');
        wrap.appendChild(you);
      }
      box.appendChild(h('div', { class: 'small muted', text: 'Verdien de siste ' + n + ' månedene (deg nederst)' }));
      box.appendChild(wrap);
    }
    var verdict;
    // Fase 97: rivalene kan også krympe
    var pace = p.growth >= 0 ? 'de vokser ' + pct(p.growth) + ' i året nå' : 'de krymper ' + Math.abs(Math.round(p.growth * 100)) + ' % i året nå';
    if (p.ahead) verdict = h('p', { class: 'good', text: '✓ Du er større enn ' + p.name + ' (' + short(p.you - p.value) + ' foran). Hold farten, ' + pace + '.' });
    else if (p.monthsToPass !== null) {
      var y = Math.floor(p.monthsToPass / 12), mo = p.monthsToPass % 12;
      verdict = h('p', { class: p.monthsToPass <= 24 ? 'good' : 'warn', text: 'Med farten du har nå går du forbi om ca. ' +
        (y ? y + ' år' + (mo ? ' og ' + mo + ' mnd' : '') : mo + ' mnd') + ' (avstand nå: ' + short(p.gap) + ')' });
    } else verdict = h('p', { class: 'warn', text: 'Du vokser ikke raskere enn ' + p.name + ' nå. For å gå forbi innen 3 år trenger du ca. ' +
      (p.needed3y === null ? '–' : pct(p.needed3y)) + ' vekst i året (avstand nå: ' + short(p.gap) + ')' });
    box.appendChild(verdict);
    box.appendChild(takeoverBox(state, p));
  }

  // Fase 98: kjøp hele konsernet. Tre påslag å velge mellom, med pris og sjanse; et bud ute vises i stedet.
  function takeoverBox(state, p) {
    var h = UIKit.h, short = UIKit.short, t = Config.rivals.takeover, bid = state.ranking.bid;
    var wrap = h('div', { class: 'rival-takeover', id: 'rival-takeover' }, [h('h3', { text: 'Kjøp hele ' + p.name })]);
    if (bid && bid.id === p.id) {
      wrap.appendChild(h('p', { class: 'warn', id: 'rival-bid-status', text: bid.waiting ? 'Styret har svart. Velg hva du gjør i vinduet.' :
        'Budet på ' + short(bid.price) + ' ligger hos styret. Svar innen ' + Engine.dateText(bid.due) + '.' }));
      if (!bid.waiting) wrap.appendChild(h('button', { class: 'small secondary', 'data-action': 'rival-withdraw', id: 'rival-withdraw', text: 'Trekk budet' }));
      return wrap;
    }
    var plans = t.premiums.map(function (pr) { return Rivals.takeoverPlan(state, p.id, pr); });
    var problem = plans[0].problem && plans.every(function (x) { return x.problem; }) ? plans[0].problem : null;
    var row = h('div', { class: 'takeover-options' });
    plans.forEach(function (x, i) {
      var b = h('button', { class: 'takeover-option' + (i === 1 ? ' primary' : ' secondary'), 'data-action': 'rival-bid', 'data-arg': p.id + ':' + x.premium,
        id: 'rival-bid-' + Math.round(x.premium * 100), title: x.problem || '' }, [
        h('strong', { text: '+' + Math.round(x.premium * 100) + ' %' }),
        h('span', { text: short(x.price) }),
        h('small', { text: x.chanceText })
      ]);
      if (x.problem) b.disabled = true;
      row.appendChild(b);
    });
    wrap.appendChild(row);
    var info = [];
    if (plans[0].share) info.push('Du eier ' + Math.round(plans[0].share * 1000) / 10 + ' % fra før og betaler bare for resten.');
    info.push('Du får ' + (plans[0].flagships ? plans[0].flagships + ' datterselskaper med ledere, og ' : '') + 'resten som datterkonsern med ' + short(plans[0].dividend) + ' i utbytte i måneden.');
    if (problem) wrap.appendChild(h('p', { class: 'warn small', id: 'rival-bid-problem', text: problem + '.' }));
    wrap.appendChild(h('p', { class: 'muted small', text: info.join(' ') }));
    return wrap;
  }
  // Fase 98: konsernene du har kjøpt
  function renderOwnedRivals(state) {
    var box = $('rival-owned');
    if (!box) return;
    var list = Rivals.ownedList(state), h = UIKit.h, short = UIKit.short;
    box.hidden = !list.length;
    box.innerHTML = '';
    if (!list.length) return;
    box.appendChild(h('h3', { text: 'Datterkonsern' }));
    list.forEach(function (x) {
      box.appendChild(h('div', { class: 'owned-rival' }, [
        UIKit.titled(x.name, x.icon),
        h('span', { class: 'amount', text: short(x.value) }),
        h('small', { class: 'muted', text: 'kjøpt ' + Engine.dateText(x.day) + ' for ' + short(x.price) + ' · utbytte ' + short(x.monthly) + '/mnd' })
      ]));
    });
  }

  function render(state) {
    lastState = state;
    renderKpis(state);
    renderBulk(state);
    renderRival(state);
    renderOwnedRivals(state);   // fase 98
    renderMap(state);
    renderMarketDetail(state);
    renderSubsidiaries(state);
    renderSubPage(state);   // fase 66
    renderRegions(state);   // fase 68
    renderDirectors(state);
    renderAcquisitions(state);
    renderStock(state);
    renderProjects(state);
    renderSpace(state);
    renderAirline(state);   // fase 74
    renderResearch(state);
    renderRanking(state);
    renderChains(state);
    renderPatents(state);
    renderNewCity(state);   // fase 104
    pack();
  }

  // ---------- Fase 45: «Børs og vekst» pakkes tett på PC ----------
  // Kortene i to kolonner har ulik høyde. Med rader på 4 px og et spenn per kort (murverk) venter ikke et kort
  // på et høyere kort ved siden av. Spennet følger høyden via ResizeObserver; CSS-regelen gjelder bare her.
  var PACK_UNIT = 4, PACK_GAP = 16, packObs = null, packWide = window.matchMedia ? window.matchMedia('(min-width: 1000px)') : null;
  function packCards() { return Array.prototype.slice.call(document.querySelectorAll('#layout > [data-tab="konsern"]')); }
  function packFit() {
    packCards().forEach(function (c) {
      var hgt = c.offsetHeight;
      var span = hgt ? 'span ' + Math.ceil((hgt + PACK_GAP) / PACK_UNIT) : '';
      if (c.style.gridRowEnd !== span) c.style.gridRowEnd = span;
    });
  }
  function pack() {
    var on = currentSub === 'vekst' && UI.activeTab() === 'konsern' && !!packWide && packWide.matches && !!window.ResizeObserver;
    if (!on) {
      if (packObs) { packObs.disconnect(); packObs = null; packCards().forEach(function (c) { c.style.gridRowEnd = ''; }); }
      return;
    }
    if (!packObs) {
      packObs = new ResizeObserver(packFit);
      packCards().forEach(function (c) { packObs.observe(c); });
      if (!pack.listening) { pack.listening = true; packWide.addEventListener('change', function () { pack(); }); }
    }
    packFit();
  }

  // ---------- Fase 36: patenter ----------
  var patentsKey = null, patentsAll = false;   // fase 122: «Vis alle» er et visningsvalg
  var PATENTS_FIRST = 6;
  // ---------- Fase 104: en ny by ----------
  var cityKey = null, citySite = null, cityName = null;   // visningsvalg: stedet og navnet før byen er grunnlagt
  function renderNewCity(state) {
    var box = document.getElementById('newcity');
    if (!box) return;
    var C = NewCity, c = C.city(state), card = box.closest('.card'), done = C.megaDone(state), all = Config.megaprojects.length;
    // Kortet kommer når de fleste megaprosjektene står (eller byen finnes).
    var show = !!c || done >= all - 3;
    card.toggleAttribute('data-gone', !show);
    if (!show) return;
    var nameIn = document.getElementById('newcity-name');
    if (nameIn && document.activeElement === nameIn) return;   // ikke tegn på nytt mens navnet skrives
    var pr = C.progress(state);
    var key = JSON.stringify([c ? [c.stage, c.waiting, c.done, c.quality, c.spent, pr.pct, pr.daysLeft, c.people, state.subsidiaries.length] : null, done, citySite, cityName, Math.floor(state.money / 1e8)]);
    if (key === cityKey) return;
    cityKey = key;
    var h = UIKit.h, fmt = H.fmt, sum = document.getElementById('newcity-summary');
    box.innerHTML = '';
    if (!c) {
      sum.textContent = done < all ? 'Bygg alle megaprosjektene først (' + done + ' av ' + all + ').' : 'Velg et sted og et navn. Byen tar rundt ' +
        String(Math.round(C.plannedDays() / 36) / 10).replace('.', ',') + ' år å bygge.';
      if (!citySite) citySite = C.sites()[0].id;
      var list = h('div', { class: 'channels newcity-sites', role: 'radiogroup', 'aria-label': 'Sted for byen' });
      C.sites().forEach(function (s) {
        var risk = s.risk >= 0.45 ? 'høy' : s.risk >= 0.3 ? 'middels' : 'lav', on = s.id === citySite;
        list.appendChild(h('div', { class: 'channel newcity-site' + (on ? ' running' : ''), id: 'newcity-site-' + s.id }, [
          UIKit.titled(s.label, s.icon),
          h('button', { class: 'small' + (on ? '' : ' secondary'), role: 'radio', 'aria-checked': String(on), 'data-action': 'city-site', 'data-arg': s.id, text: on ? 'Valgt' : 'Velg' }),
          h('span', { class: 'meta', text: World.market(s.market).name + ' · ' + fmt(C.budget(s.id)) + ' i alt · risiko ' + risk + '. ' + s.text })
        ]));
      });
      box.appendChild(list);
      if (cityName === null) cityName = C.suggestName(state, citySite);
      var input = h('input', { id: 'newcity-name', type: 'text', maxlength: '24', value: cityName, class: 'amount-input', 'aria-label': 'Navnet på byen' });
      input.addEventListener('input', function () { cityName = input.value; var p2 = C.foundPlan(state, citySite, cityName), b2 = document.getElementById('newcity-found');
        if (b2) { b2.disabled = !!p2.problem; } var n2 = document.getElementById('newcity-problem'); if (n2) n2.textContent = p2.problem || ''; });
      input.addEventListener('blur', function () { if (lastState) renderNewCity(lastState); });
      var plan = C.foundPlan(state, citySite, cityName);
      var go = h('button', { id: 'newcity-found', 'data-action': 'city-found', text: 'Grunnlegg byen (første etappe ' + fmt(plan.first) + ')' });
      go.disabled = !!plan.problem;
      box.appendChild(h('div', { class: 'newcity-go' }, [h('label', { for: 'newcity-name', text: 'Navn ' }), input, go]));
      box.appendChild(h('p', { class: 'small muted', id: 'newcity-problem', text: plan.problem || '' }));
      return;
    }
    var site = C.site(c.site), m = World.market(site.market);
    sum.textContent = c.done ? c.name + ' · ' + Engine.num(c.people) + ' innbyggere · ' + fmt(C.rentMonthly(state)) + ' i leie i måneden' : c.name + ' · etappe ' + (pr.stage + 1) + ' av ' + pr.of + ' · ' + pr.pct + ' % ferdig';
    if (c.done) {   // fase 105: byen lever
      var L = Config.newCity.live, subsHere = state.subsidiaries.filter(function (s) { return s.market === site.market; }).length;
      var boost = Math.round((C.subFactor(state, { market: site.market }) - 1) * 1000) / 10;
      box.appendChild(h('div', { class: 'kpi-cards newcity-live', id: 'newcity-live' }, [
        h('div', { class: 'kpi-card' }, [h('span', { class: 'kpi-label', text: 'Leie' }), h('span', { class: 'kpi-big', text: fmt(C.rentMonthly(state)) }), h('span', { class: 'small muted', text: 'i måneden' })]),
        h('div', { class: 'kpi-card' }, [h('span', { class: 'kpi-label', text: 'Innbyggere' }), h('span', { class: 'kpi-big', text: Engine.num(c.people) }),
          h('span', { class: 'small muted', text: c.size >= L.maxSize ? 'byen er fullt utbygd' : 'vokser hvert år' })]),
        h('div', { class: 'kpi-card' }, [h('span', { class: 'kpi-label', text: 'Kunder i ' + m.name }), h('span', { class: 'kpi-big', text: '+' + String(boost).replace('.', ',') + ' %' }),
          h('span', { class: 'small muted', text: subsHere ? subsHere + (subsHere === 1 ? ' selskap' : ' selskaper') + ' i landet' : 'ingen selskaper i landet ennå' })]),
        h('div', { class: 'kpi-card' }, [h('span', { class: 'kpi-label', text: 'Prestisje' }), h('span', { class: 'kpi-big', text: '+' + String(C.prestige(state)).replace('.', ',') }),
          h('span', { class: 'small muted', text: 'omdømmet ditt' })])
      ]));
    }
    if (!c.done) {
      box.appendChild(h('div', { class: 'newcity-now', id: 'newcity-now' }, [
        h('strong', null, [UIKit.titled(pr.label, pr.icon)]),
        h('span', { class: pr.waiting ? 'bad' : 'muted', text: pr.waiting ? 'Venter på penger: etappen koster ' + fmt(pr.need) + ', og kassa har ' + fmt(state.money) + '.' :
          pr.stagePct + ' % av etappen · ' + pr.daysLeft + ' dager igjen' }),
        UIKit.bar(pr.pct, pr.waiting ? 'warn' : 'good', 'Byen er ' + pr.pct + ' % ferdig')
      ]));
    }
    var ol = h('ol', { class: 'newcity-stages' });
    C.stages().forEach(function (st, i) {
      var hist = c.history[i], status = hist ? 'ferdig på ' + hist.days + ' dager' : i === c.stage && !c.done ? (c.waiting ? 'venter på penger' : 'bygges') : 'senere';
      ol.appendChild(h('li', { class: hist ? 'done' : i === c.stage && !c.done ? 'now' : '' }, [
        UIKit.titled(st.label, st.icon), h('span', { class: 'muted small', text: ' · ' + fmt(C.stageCost(c.site, i)) + ' · ' + status })]));
    });
    box.appendChild(ol);
    box.appendChild(h('p', { class: 'small muted', text: 'Brukt ' + fmt(c.spent) + ' av ' + fmt(pr.budget) + (c.extra ? ' (' + fmt(c.extra) + ' i ekstraregninger)' : '') +
      (c.quality < 1 ? ' · standarden er kuttet til ' + Math.round(c.quality * 100) + ' %' : '') + ' · ' + site.label + ', ' + m.name + '.' }));
  }

  // Fase 122: et produktpatent som ikke gir noe eksklusivt (ingen varer til flere kunder), mens det står på lisens.
  var SOON = 360;
  function noRoomFor(p, cmp) {
    return p.kind === 'product' && p.mode === 'lisens' && cmp.can && cmp.detail.room === 'none' && !cmp.exclusive;
  }
  // De viktigste først: de som står på feil valg, så de som snart utløper, så de som gir mest.
  function rankPatents(state, own, cmps, wrongKeys) {
    function worth(p) { var c = cmps[p.key]; return Math.max(c.license || 0, c.exclusive || 0); }
    return own.slice().sort(function (a, b) {
      var wa = wrongKeys[a.key] ? 0 : 1, wb = wrongKeys[b.key] ? 0 : 1;
      if (wa !== wb) return wa - wb;
      var sa = a.until - state.day <= SOON ? 0 : 1, sb = b.until - state.day <= SOON ? 0 : 1;
      if (sa !== sb) return sa - sb;
      if (!sa) return a.until - b.until;
      return worth(b) - worth(a);
    });
  }
  function renderPatents(state) {
    var box = document.getElementById('patents');
    if (!box) return;
    var h = UIKit.h, fmt = H.fmt;
    var own = Patents.list(state), cands = Patents.candidates(state);
    var key = JSON.stringify(own.map(function (p) { return [p.key, p.mode, Math.round(p.earned / 1000)]; })) + '|' +
      cands.map(function (c) { return c.key + (state.money >= c.fee ? 1 : 0); }).join(',') + '|' + Math.floor(state.day / Config.monthLength) +
      '|' + own.map(function (p) { return Math.round(Patents.compare(state, p).exclusive / 1000); }).join(',') + '|' + patentsAll;   // fase 79: tallene følger salget
    if (key === patentsKey) return;
    patentsKey = key;
    // Fase 45: ingenting å patentere og ingen patenter – kortet skjules, og megaprosjektene får hele bredden.
    var card = box.closest('.card'), empty = !own.length && !cands.length;
    card.toggleAttribute('data-gone', empty);   // ikke hidden: den styres av fanene i ui.js
    var mega = document.getElementById('megaprojects');
    if (mega) mega.closest('.card').classList.toggle('pair', !empty);
    if (empty) return;
    var inc = Patents.monthlyIncome(state), plan = own.length ? Patents.bestPlan(state) : { changes: [], gain: 0 }, wrong = plan.changes.length;
    // Fase 99: sammendraget sier hvor mange som står feil, og hva det koster.
    var wrongText = !wrong ? '' : '. ' + (wrong === own.length ? (wrong === 1 ? 'Det' : 'Alle') : wrong + ' av dem') + ' står på det dårligste valget, og det koster rundt ' + fmt(plan.gain) + ' i måneden';
    // Fase 122: tallene per patent én gang, og de viktigste først.
    var cmps = {}, wrongKeys = {};
    own.forEach(function (p) { cmps[p.key] = Patents.compare(state, p); });
    plan.changes.forEach(function (c) { wrongKeys[c.key] = true; });
    var noRoom = own.filter(function (p) { return noRoomFor(p, cmps[p.key]); }).length;
    var roomText = !noRoom ? '' : '. ' + (noRoom === 1 ? 'Ett produktpatent' : noRoom + ' produktpatenter') + ' gir ingenting eksklusivt nå, fordi du ikke har varer til flere kunder';
    document.getElementById('patents-summary').textContent = own.length ?
      own.length + (own.length === 1 ? ' patent' : ' patenter') + (inc ? ' · lisensene gir ' + fmt(inc) + ' i måneden' : '') + wrongText + roomText :
      cands.length ? 'Ingen patenter ennå. ' + cands.length + (cands.length === 1 ? ' oppfinnelse' : ' oppfinnelser') + ' kan patenteres.' :
      'Fullfør produktutvikling eller felles forskning for å få noe å patentere.';
    box.innerHTML = '';
    if (wrong) {
      var bestBtn = h('button', { id: 'patent-best', class: 'primary small', 'data-action': 'patent-best', text: 'Velg det beste for alle (+' + fmt(plan.gain) + '/mnd)' });
      box.appendChild(h('div', { class: 'patent-best' }, [bestBtn,
        h('span', { class: 'muted small', text: wrong === 1 ? 'Ett patent byttes.' : wrong + ' patenter byttes. Du kan angre.' })]));
    }
    var pctX = Math.round(Config.patents.exclusive * 100);
    var ranked = rankPatents(state, own, cmps, wrongKeys), shown = patentsAll ? ranked : ranked.slice(0, PATENTS_FIRST);
    shown.forEach(function (p) {
      var daysLeft = p.until - state.day, years = Math.max(1, Math.ceil(daysLeft / 360));
      var seg = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Bruk av patentet på ' + p.label }, [['lisens', 'Lisens'], ['eksklusiv', 'Eksklusivt']].map(function (o) {
        var pb = h('button', { 'data-action': 'patent-mode', 'data-arg': p.key, 'data-arg2': o[0], 'aria-pressed': String(p.mode === o[0]), text: o[1] });
        if (o[0] === 'eksklusiv' && p.kind === 'space' && !(p.sectors && p.sectors.length)) { pb.disabled = true; pb.title = 'Medisin kan bare lisensieres'; }   // fase 38
        if (o[0] === 'eksklusiv' && noRoomFor(p, cmps[p.key])) { pb.disabled = true; pb.title = 'Gir ingenting nå: du har ikke varer til flere kunder'; }   // fase 122
        return pb;
      }));
      // Fase 79: begge valgene i kroner, side om side.
      var cmp = cmps[p.key], who = p.kind === 'product' ? 'hjemme' :
        p.kind === 'space' ? 'for ' + (p.sectors || []).map(function (sc) { return Config.sectors[sc].label.toLowerCase(); }).join(', ') : 'i bransjen';
      var exText = !cmp.can ? 'kan ikke holdes selv' : '+' + fmt(cmp.exclusive) + '/mnd i fortjeneste';
      var exNote = !cmp.can ? '' : p.kind === 'product' ? (cmp.detail.room === 'full' ? ' (+' + pctX + ' % kunder ' + who + ')' : cmp.detail.room === 'part' ?
          ' (varer til noen av de nye kundene)' : '')   // fase 122: grunnen står i sammendraget
        : ' (+' + pctX + ' % omsetning for ' + (cmp.detail.subs || 0) + (cmp.detail.subs === 1 ? ' selskap' : ' selskaper') + ' ' + (p.kind === 'space' ? who : 'i bransjen') + ')';
      var opts = h('span', { class: 'patent-compare', id: 'patent-cmp-' + p.key.replace(/[^a-z0-9]/gi, '-') }, [
        h('span', { class: 'pc-opt' + (p.mode === 'lisens' ? ' on' : '') + (cmp.best === 'lisens' ? ' best' : '') }, [h('b', { text: 'Lisens:' }), document.createTextNode(' +' + fmt(cmp.license) + '/mnd')]),
        h('span', { class: 'pc-opt' + (p.mode === 'eksklusiv' ? ' on' : '') + (cmp.best === 'eksklusiv' ? ' best' : '') }, [h('b', { text: 'Eksklusivt:' }), document.createTextNode(' ' + exText + exNote)])
      ]);
      var advice = cmp.can && cmp.best !== p.mode && cmp.diff >= 1000 ? (cmp.best === 'eksklusiv' ? 'Eksklusivt' : 'Lisens') + ' gir ca. ' + fmt(cmp.diff) + ' mer i måneden nå.' : '';
      box.appendChild(h('div', { class: 'insure-row opt-row on' }, [
        UIKit.iconBox(p.icon || '📜', 'vc-icon'),
        h('span', { class: 'insure-main' }, [h('strong', { text: p.label }), opts,
          h('span', { class: daysLeft <= SOON ? 'warn small' : 'muted small', text: (daysLeft <= SOON ? 'Utløper om ' + Math.max(0, daysLeft) + ' dager' : years + ' år igjen') + (p.earned ? ' · har gitt ' + fmt(p.earned) + ' i lisens' : '') }),
          advice ? h('span', { class: 'small patent-advice', text: advice }) : null]),
        seg
      ]));
    });
    if (own.length > PATENTS_FIRST) {   // fase 122
      box.appendChild(h('div', { class: 'more-row' }, [h('button', { class: 'small secondary', id: 'patents-all', 'data-action': 'patents-all', 'aria-expanded': String(patentsAll),
        text: patentsAll ? 'Vis bare de viktigste' : 'Vis alle ' + own.length + ' patenter' })]));
    }
    if (cands.length) {
      if (own.length) box.appendChild(h('h3', { class: 'section-title', text: 'Kan patenteres' }));
      cands.slice(0, 6).forEach(function (c) {
        var btn = h('button', { class: 'small', 'data-action': 'patent-file', 'data-arg': c.key, text: 'Søk patent (' + fmt(c.fee) + ')' });
        btn.disabled = state.money < c.fee;
        box.appendChild(h('div', { class: 'insure-row opt-row' }, [
          UIKit.iconBox(c.icon || '💡', 'vc-icon'),
          h('span', { class: 'insure-main' }, [h('strong', { text: c.label }), h('span', { class: 'muted small', text: 'Lisens ca. ' + fmt(c.income) + '/mnd i ti år' +
            (function () { var cc = Patents.compare(state, { key: c.key, kind: c.kind, sector: c.sector, sectors: c.sectors, income: c.income, mode: 'lisens' });   // fase 79
              return cc.can ? ', eller +' + fmt(cc.exclusive) + '/mnd eksklusivt' : ''; })() })]),
          btn
        ]));
      });
      if (cands.length > 6) box.appendChild(h('p', { class: 'muted small', text: '… og ' + (cands.length - 6) + ' til.' }));
    }
  }

  // ---------- Fase 24: verdikjeden ----------

  var chainKey = null;
  function renderChains(state) {
    var h = UIKit.h, rows = Group.chains(state);
    var fc = state.football, fLinks = fc ? [['media', 'tv', '📺', 'TV-avtale'], ['klesmerke', 'merch', '👕', 'drakter']].map(function (x) {
      return { sector: x[0], kind: x[1], icon: x[2], what: x[3], strength: Football.groupLink(state, x[0]) };
    }) : [];
    var key = rows.map(function (r) { return r.levels + ':' + r.users + (r.home ? 'h' : ''); }).join() + '|' + (fc ? fc.name + fc.div : '') +
      fLinks.map(function (l) { return Math.round(l.strength * 100); }).join();
    if (key === chainKey) return;
    chainKey = key;
    var active = rows.filter(function (r) { return r.strength > 0; });
    var homeCut = Math.round((1 - Group.homeCostFactor(state)) * 100);
    el['chain-summary'].textContent = active.length + ' av ' + rows.length + ' lenker er i gang' +
      (homeCut > 0 ? ' · hjemmebedriften får råvarene ' + homeCut + ' % billigere' : '') +
      (active.length ? '' : ' · start et datterselskap i en leverandørsektor for å komme i gang');
    el.chains.innerHTML = '';
    // De som er i gang først, så de du kan starte.
    rows.slice().sort(function (a, b) { return b.strength - a.strength; }).forEach(function (r) {
      var c = r.chain, from = Config.sectors[c.from], pct = Math.round(r.strength * 100);
      var effect = c.kind === 'cost' ? Math.round(c.cut * r.strength * 100) + ' % lavere varekostnad'
        : c.kind === 'fixed' ? Math.round(c.cut * r.strength * 100) + ' % lavere faste kostnader'
        : c.kind === 'revenue' ? '+' + Math.round(c.bonus * r.strength * 100) + ' % omsetning'
        : c.kind === 'loan' ? Math.round(c.cut * r.strength * 100) + ' % lavere rente på nye lån'
        : '+' + Math.max(r.strength ? 1 : 0, Math.round(c.amount * r.strength)) + ' omdømme i måneden';
      var to = r.all ? 'hele konsernet' : r.targets.map(function (t) { return Config.sectors[t].label.toLowerCase(); }).join(', ');
      // Fase 93: over taket står «full effekt (160 nivåer)», ikke «160 av 10 nivåer».
      var full = Config.group.chainFull, lvText = r.levels >= full ? 'full effekt (' + Engine.num(r.levels) + ' nivåer)' : r.levels + ' av ' + full + ' nivåer til full effekt';
      var meta = c.text + ' → ' + to + '. Nå: ' + effect + ' · ' + lvText +
        (r.users ? ' · ' + r.users + (r.users === 1 ? ' selskap har nytte' : ' selskaper har nytte') : '') +
        (r.home ? ' · også hjemmebedriften' : '');
      if (!r.strength) {
        var full = c.kind === 'revenue' ? '+' + Math.round(c.bonus * 100) + ' % omsetning' : c.kind === 'reputation' ? '+' + c.amount + ' omdømme i måneden'
          : Math.round(c.cut * 100) + ' % ' + (c.kind === 'cost' ? 'lavere varekostnad' : c.kind === 'fixed' ? 'lavere faste kostnader' : 'lavere rente på nye lån');
        meta = c.text + ' → ' + to + '. Full effekt: ' + full + (r.home ? ' · også hjemmebedriften' : '') + '.';
      }
      el.chains.appendChild(h('div', { class: 'channel' + (r.strength ? ' running' : '') }, [
        UIKit.titled(from.label, from.icon),
        r.strength ? UIKit.pill(pct + ' %', r.strength >= 1 ? 'good' : 'warn') : UIKit.pill('Ikke startet', 'muted'),
        h('span', { class: 'meta', text: meta }),
        r.strength ? UIKit.bar(pct, 'good', 'Styrke ' + pct + ' %') : null
      ]));
    });
    // Fase 35: fotballklubben henter også fra verdikjeden (medieselskap → TV-avtale, klesmerke → drakter).
    fLinks.forEach(function (l) {
      var from = Config.sectors[l.sector], pct = Math.round(l.strength * 100), share = Config.football.group[l.kind];
      var plan = Football.monthlyPlan(state), amount = l.kind === 'tv' ? plan.group.tv : plan.group.drakter;
      el.chains.appendChild(h('div', { class: 'channel fb-chain' + (l.strength ? ' running' : '') }, [
        UIKit.titled(from.label + ' → ' + fc.name, l.icon),
        l.strength ? UIKit.pill(pct + ' %', l.strength >= 1 ? 'good' : 'warn') : UIKit.pill('Ikke startet', 'muted'),
        h('span', { class: 'meta', text: (l.kind === 'tv' ? 'Mediehuset gir fotballklubben en bedre TV-avtale' : 'Klesmerket selger flere drakter for klubben') +
          '. Full effekt: +' + Math.round(share * 100) + ' % ' + l.what + (l.strength ? '. Nå: +' + UIKit.fmt(amount) + '/mnd' : '') +
          (state.industry === l.sector ? ' · hjemmebedriften teller med' : '') + '.' }),
        l.strength ? UIKit.bar(pct, 'good', 'Styrke ' + pct + ' %') : null
      ]));
    });
  }

  // ---------- Fase 21: felles forskning ----------

  var rdKey = null;
  function renderResearch(state) {
    var h = UIKit.h, fmt = UIKit.fmt, cur = state.groupRD.current, list = GroupRD.sectors(state);
    var key = (cur ? cur.sector + cur.daysLeft : '') + '|' + list.map(function (id) {
      return id + GroupRD.level(state, id) + (GroupRD.problem(state, id) ? 0 : 1) + GroupRD.subsIn(state, id).length + ':' + Math.round(GroupRD.nextGain(state, id) / 1000);
    }).join();
    if (key === rdKey) return;
    rdKey = key;
    var levels = list.reduce(function (s, id) { return s + GroupRD.level(state, id); }, 0);
    el['grouprd-summary'].textContent = !list.length ? 'Start et datterselskap for å forske sammen.'
      : 'Nivå ' + levels + ' av ' + list.length * Config.groupRD.maxLevel + ' i ' + list.length + (list.length === 1 ? ' bransje' : ' bransjer') +
        (cur ? ' · forsker på ' + Config.sectors[cur.sector].label.toLowerCase() + ' (' + cur.daysLeft + ' d igjen)' : '');
    el.grouprd.innerHTML = '';
    list.forEach(function (id) {
      var sec = Config.sectors[id], lv = GroupRD.level(state, id), max = lv >= Config.groupRD.maxLevel;
      var running = cur && cur.sector === id, n = GroupRD.subsIn(state, id).length;
      var btn = max ? UIKit.pill('Fullt')
        : running ? UIKit.pill(cur.daysLeft + ' d igjen')
        : h('button', { class: 'small', 'data-action': 'research', 'data-arg': id, text: fmt(GroupRD.cost(state, id)) });
      var why = !max && !running ? GroupRD.problem(state, id) : null;
      if (why) { btn.disabled = true; btn.title = why; }
      var now = Math.round((GroupRD.subFactor(state, { sector: id }) - 1) * 100);
      var meta = 'Nivå ' + lv + ' av ' + Config.groupRD.maxLevel + ' · ' + n + (n === 1 ? ' datterselskap' : ' datterselskaper') +
        (now > 0 ? ' · nå +' + now + ' % omsetning' : '');
      if (!max) meta += ' · neste nivå +' + fmt(GroupRD.nextGain(state, id)) + '/mnd, ' + GroupRD.days(state, id) + ' dager';
      if (id === state.industry) meta += ' · samme bransje som hjemmebedriften';
      el.grouprd.appendChild(h('div', { class: 'channel' + (running ? ' running' : '') }, [
        UIKit.titled(sec.label, sec.icon), btn, h('span', { class: 'meta', text: meta }),
        h('div', { class: 'rd-steps', 'aria-hidden': 'true' }, Array.apply(null, Array(Config.groupRD.maxLevel)).map(function (_, i) {
          return h('span', { class: i < lv ? 'on' : running && i === lv ? 'busy' : '' });
        }))
      ]));
    });
  }

  // ---------- Fase 21: rangering ----------

  var rankKey = null;
  function rankRow(r) {
    var h = UIKit.h;
    var row = h('li', { class: (r.you ? 'you' : 'rival') + (rivalOpen === r.id ? ' open' : '') }, [
      h('span', { class: 'rank-no', text: r.rank + '.' }),
      h('span', { class: 'rank-name' }, [UIKit.titled(r.name, r.icon), h('small', { text: r.you ? 'Deg' : r.owner })]),
      h('span', { class: 'amount', text: UIKit.short(r.value) })
    ]);
    if (!r.you) {   // fase 29: trykk for å se profilen
      row.setAttribute('data-action', 'rival');
      row.setAttribute('data-arg', r.id);
      row.setAttribute('role', 'button');
      row.setAttribute('tabindex', '0');
      row.setAttribute('aria-expanded', rivalOpen === r.id ? 'true' : 'false');
      row.title = 'Vis profilen til ' + r.name;
    }
    return row;
  }
  function renderRanking(state) {
    var t = Rivals.table(state), you = t.find(function (r) { return r.you; }), nx = Rivals.next(state);
    var key = t.map(function (r) { return r.id + Math.round(r.value / 1e4); }).join() + '|' + rivalOpen;
    if (key === rankKey) return;
    rankKey = key;
    el['ranking-summary'].textContent = 'Nummer ' + you.rank + ' av ' + t.length +
      (nx ? ' · ' + UIKit.short(nx.gap) + ' til du går forbi ' + nx.name : ' · du er størst av alle') +
      (state.ranking.best && state.ranking.best < you.rank ? ' · beste plass: ' + state.ranking.best : '');
    // Kort liste: nummer 1, og de nærmeste rundt deg
    var near = t.filter(function (r) { return r.rank === 1 || Math.abs(r.rank - you.rank) <= 2; });
    el.ranking.innerHTML = '';
    near.forEach(function (r, i) {
      if (i > 0 && r.rank > near[i - 1].rank + 1) el.ranking.appendChild(UIKit.h('li', { class: 'gap', text: '…' }));
      el.ranking.appendChild(rankRow(r));
    });
    el['ranking-all'].innerHTML = '';
    t.forEach(function (r) { el['ranking-all'].appendChild(rankRow(r)); });
  }

  // ---------- Megaprosjekter ----------

  var projectsKey = null, megaPick = null;   // fase 34: valgt rute (visningsvalg)
  // Fase 65: nytten i kroner. Regnes én gang per dag (og når antallet selskaper endres).
  var gainCache = { key: null, gains: {} };
  function projectGain(state, id) {
    var k = state.day + ':' + state.subsidiaries.length + ':' + Object.keys(state.megaprojects || {}).length;
    if (gainCache.key !== k) gainCache = { key: k, gains: {} };
    if (!gainCache.gains[id]) gainCache.gains[id] = Projects.gain(state, id);
    return gainCache.gains[id];
  }
  var APPLIES_WHAT = { akademi: 'med direktør', havn: 'utenfor Norge' };
  // Kortform til rutene: verdi, tilbakebetaling eller hva prosjektet gjør.
  function gainShort(state, p) {
    var g = projectGain(state, p.id), s = UIKit.short;
    if (g.applies && g.applies.n === 0) return APPLIES_WHAT[p.id] ? 'ingen ' + APPLIES_WHAT[p.id] + ' ennå' : 'ingen selskaper ennå';
    if (g.value > 0 && g.value >= g.monthly * 12) return '+' + s(g.value) + ' verdi';   // det største av verdien og et års resultat
    if (g.monthly > 0) {
      if (Projects.has(state, p.id)) return '+' + s(g.monthly) + '/mnd';
      var y = g.payback / 12;
      return y > 30 ? '+' + s(g.monthly) + '/mnd' : 'betaler seg på ' + (y < 1 ? Math.max(1, Math.round(g.payback)) + ' mnd' : 'ca. ' + Math.round(y) + ' år');
    }
    if (g.hours > 0) return '−' + Engine.num(g.hours) + ' t papirarbeid/dag';
    if (g.heir) return g.heir.children > 1 ? 'arvingen får alt' : 'trengs ved flere barn';
    return p.id === 'mediehus' ? 'ingen kampanjer nå' : Projects.has(state, p.id) ? '' : 'ingen effekt nå';
  }
  // Lang form til detaljen og spørsmålet: «≈ +4 mill. i verdi · +180 k/mnd · betaler seg på ca. 4 år».
  function gainText(state, p, withPayback) {
    var g = projectGain(state, p.id), s = UIKit.short, parts = [];
    if (g.value > 0) parts.push('+' + s(g.value) + ' i verdi');   // fase 89: uten «≈»
    if (g.monthly > 0) parts.push('+' + s(g.monthly) + '/mnd');
    if (g.hours > 0) parts.push(Engine.num(g.hours) + ' timer mindre papirarbeid om dagen');
    if (g.heir) parts.push(g.heir.children > 1 ? 'arvingen får ca. ' + s(g.heir.extra) + ' mer av formuen din' : 'gjør noe først når du har flere barn');
    if (withPayback && g.payback && g.payback / 12 <= 30) parts.push('betaler seg på ca. ' + (g.payback < 12 ? Math.max(1, Math.round(g.payback)) + ' mnd' : Math.round(g.payback / 12) + ' år'));
    return parts.join(' · ');
  }
  function megaSort() { try { return localStorage.getItem('konglomerat-mega-sort') === 'cost' ? 'cost' : 'fit'; } catch (e) { return 'fit'; } }
  function renderProjects(state) {
    var built = Projects.list().filter(function (p) { return Projects.has(state, p.id); }).length;
    var busy = Projects.list().filter(function (p) { return Projects.building(state, p.id); }).length;
    var vf = Projects.valuationFactor(state);
    document.getElementById('projects-summary').textContent = 'Bygget ' + built + ' av ' + Projects.list().length +
      (busy ? ' · ' + busy + ' under bygging' : '') + (vf > 1.001 ? ' · selskapet er verdt ' + Math.round((vf - 1) * 100) + ' % mer' : '');
    // Fase 34: prosjektene som små ruter (ikon, navn, pris eller status); detaljene for den valgte står under.
    // Fase 65: sortert etter hva som passer konsernet (nytte per krone) eller etter pris; ferdige til slutt.
    var sortBy = megaSort();
    var all = Projects.list().slice().sort(function (a, b) {
      var da = Projects.has(state, a.id) ? 1 : 0, db = Projects.has(state, b.id) ? 1 : 0;
      if (da !== db) return da - db;
      return sortBy === 'cost' ? a.cost - b.cost : (projectGain(state, b.id).fit - projectGain(state, a.id).fit) || a.cost - b.cost;
    });
    if (!all.some(function (p) { return p.id === megaPick; })) {
      var first = all.find(function (p) { return Projects.building(state, p.id); }) ||
        all.find(function (p) { return !Projects.has(state, p.id) && Projects.canBuild(state, p.id); }) ||
        all.find(function (p) { return !Projects.has(state, p.id); }) || all[0];
      megaPick = first && first.id;
    }
    var key = megaPick + '|' + sortBy + '|' + Math.round(state.money / 1e5) + '|' + all.map(function (p) {
      return p.id + (Projects.has(state, p.id) ? 'x' : Projects.building(state, p.id) ? 'b' + Math.round(Projects.progress(state, p.id) * 50) : Projects.canBuild(state, p.id) ? 'y' : 'n') + gainShort(state, p);
    }).join();
    if (key === projectsKey) return;
    projectsKey = key;
    var h = UIKit.h, fmt = UIKit.fmt;
    el.megaprojects.innerHTML = '';
    var seg = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Sorter prosjektene' }, [['fit', 'Passer best'], ['cost', 'Pris']].map(function (o) {
      return h('button', { type: 'button', 'data-action': 'mega-sort', 'data-arg': o[0], 'aria-pressed': String(sortBy === o[0]), text: o[1] });
    }));
    var sortRow = h('div', { class: 'mega-sort' }, [h('span', { class: 'muted small', text: 'Sorter' }), seg]);
    el.megaprojects.appendChild(sortRow);
    var tiles = h('div', { class: 'mega-tiles', role: 'group', 'aria-label': 'Megaprosjekter' });
    all.forEach(function (p) {
      var done = Projects.has(state, p.id), b = Projects.building(state, p.id), can = !done && !b && Projects.canBuild(state, p.id);
      var pct = Math.round(Projects.progress(state, p.id) * 100), g = projectGain(state, p.id), gs = gainShort(state, p);
      var none = !done && g.applies && g.applies.n === 0;
      var weak = !(g.value > 0 || g.monthly > 0 || g.hours > 0 || (g.heir && g.heir.children > 1));
      tiles.appendChild(h('button', { type: 'button', id: 'mega-tile-' + p.id, class: 'mega-tile' + (done ? ' done' : b ? ' building' : can ? ' can' : '') + (none ? ' no-effect' : '') +
        (p.id === megaPick ? ' selected' : ''), 'data-action': 'mega-pick', 'data-arg': p.id, 'aria-pressed': String(p.id === megaPick), title: p.label }, [
        h('span', { class: 'mega-icon', 'aria-hidden': 'true', text: p.icon }),
        h('span', { class: 'mega-name', text: p.label }),
        h('span', { class: 'mega-status', text: done ? '✓ Bygget' : b ? Projects.daysLeft(state, p.id) + ' d igjen' : UIKit.short(p.cost) }),
        gs ? h('span', { class: 'mega-gain' + (weak ? ' muted' : ''), text: (done ? 'gir ' : '') + gs }) : null,
        b ? UIKit.bar(pct, 'warn', 'Bygget er ' + pct + ' % ferdig') : null
      ]));
    });
    el.megaprojects.appendChild(tiles);
    var p = all.find(function (x) { return x.id === megaPick; });
    if (!p) return;
    var done = Projects.has(state, p.id), b = Projects.building(state, p.id);
    var btn = done ? UIKit.pill('Bygget', 'good')
      : b ? UIKit.pill(Projects.daysLeft(state, p.id) + ' d igjen', 'warn')
      : h('button', { class: 'small', 'data-action': 'build-project', 'data-arg': p.id, 'data-name': p.label,
          'data-value': fmt(p.cost) + ' (' + (p.days || 60) + ' dagers bygging)', text: 'Bygg (' + fmt(p.cost) + ')' });
    var problem = !done && !b ? Projects.buildProblem(state, p.id) : null;
    if (problem && state.money < p.cost) problem = 'Mangler ' + UIKit.short(p.cost - state.money);   // runde tall
    if (problem) { btn.disabled = true; btn.title = problem; }
    var pct = Math.round(Projects.progress(state, p.id) * 100);
    // Fase 65: nytten i kroner, hvor mange selskaper det gjelder, og hvorfor «Bygg» er grå
    var g = projectGain(state, p.id), gt = gainText(state, p, !done);
    var applies = g.applies ? 'Gjelder ' + g.applies.n + ' av ' + g.applies.total + ' datterselskaper' + (APPLIES_WHAT[p.id] ? ' (' + APPLIES_WHAT[p.id] + ')' : '') + '.' : '';
    el.megaprojects.appendChild(h('div', { class: 'channel mega-detail' + (done || b ? ' running' : ''), id: 'mega-detail' }, [
      UIKit.titled(p.label, p.icon), btn,
      h('span', { class: 'meta', text: p.text + (done ? '' : b ? ' Bygges nå: ' + pct + ' %.' : ' Byggetid ' + (p.days || 60) + ' dager.') }),
      gt || applies ? h('span', { class: 'meta mega-value' + (done ? ' good' : ''), id: 'mega-value',
        text: (gt ? (done ? 'Gir nå: ' : 'Med dagens tall: ') + gt.replace(/\.$/, '') + '.' : '') + (applies ? (gt ? ' ' : '') + applies : '') }) : null,
      problem ? h('span', { class: 'meta buy-problem', text: problem }) : null,
      b ? UIKit.bar(pct, 'warn', 'Bygget er ' + pct + ' % ferdig') : null
    ]));
  }

  // ---------- Romselskap ----------

  // Fase 37: rull til delen i listen og blink den, med knappen («Utvikle» eller «Test på nytt») i fokus.
  function showSpacePart(id) {
    var row = document.getElementById('space-part-' + id);
    if (!row) return;
    row.scrollIntoView({ behavior: UISettings.animations() ? 'smooth' : 'auto', block: 'center' });
    row.classList.add('flash-target');
    setTimeout(function () { row.classList.remove('flash-target'); }, 1600);
    var btn = row.querySelector('button:not([disabled])');
    if (btn) btn.focus({ preventScroll: true });
  }

  var spaceKey = null;

  // Fase 56: knappen for en del i lista ved bildet (utvikle, sette i kø, teste på nytt), med forklaringen som title.
  function spacePartAction(state, p) {
    var h = UIKit.h, fmt = UIKit.fmt, s = state.space, x = s.parts[p.id];
    var st = Space.partStatus(state, p.id), b;
    if (st === 'none') {
      if (Space.queue(state).indexOf(p.id) >= 0) {
        return h('button', { class: 'small ghost', 'data-action': 'space-unqueue', 'data-arg': p.id, text: 'Ta ut av køen' });
      }
      var why = Space.problem(state, 'develop', p.id);
      if (why && Space.activeCount(state) >= Config.space.parallel) {
        return h('button', { class: 'small secondary', 'data-action': 'space-queue', 'data-arg': p.id, title: 'Starter når en plass blir ledig (' + p.days + ' dager, ' + fmt(p.cost) + ')',
          text: 'Sett i kø (' + fmt(p.cost) + ')' });
      }
      b = h('button', { class: 'small', 'data-action': 'space-develop', 'data-arg': p.id, title: p.days + ' dager', text: 'Utvikle (' + fmt(p.cost) + ')' });
      if (why) { b.disabled = true; b.title = why; }
      return b;
    }
    if (st !== 'done' || s.rocket || x.q >= 0.99) return null;
    b = h('button', { class: 'small secondary', 'data-action': 'space-retest', 'data-arg': p.id,
      title: 'Ny test tar ' + Space.retestDays(p) + ' dager og gir bedre kvalitet.', text: 'Test på nytt (' + fmt(Space.retestCost(p)) + ')' });
    var rp = Space.problem(state, 'retest', p.id);
    if (rp) { b.disabled = true; b.title = rp; }
    return b;
  }
  // Fase 22: virksomhetene etter rakettene. Vises når den første er låst opp (eller i gang).
  function renderVentures(state, box) {
    var h = UIKit.h, fmt = UIKit.fmt, c = Config.space.ventures;
    var far = $('space-far');
    box.innerHTML = ''; if (far) far.innerHTML = '';   // fase 124: egne faner i kortet
    if (!Space.founded(state) || !SpaceBiz.unlocked(state, 'satellites')) return;
    var x = SpaceBiz.state(state);
    var list = h('div', { class: 'channels' });
    function card(title, icon, action, label, meta, running) {
      var why = SpaceBiz.problem(state, action);
      var btn = label ? h('button', { class: 'small', 'data-action': 'space-' + action, text: label }) : null;
      if (btn && why) { btn.disabled = true; btn.title = why; }
      list.appendChild(h('div', { class: 'channel' + (running ? ' running' : '') }, [UIKit.titled(title, icon), btn || h('span'), h('span', { class: 'meta', text: meta })]));
    }
    // Satellitter – fase 38: hver satellitt får en oppgave som hjelper en sektor i konsernet
    var roles = Config.space.frontier.roles, satWhy = SpaceBiz.problem(state, 'satellite');
    var satBtns = x.sats < c.satellites.max ? h('div', { class: 'sat-roles' }, Object.keys(roles).map(function (id) {
      var r = roles[id], b = h('button', { class: 'small secondary', 'data-action': 'space-satellite', 'data-arg': id,
        title: r.text + ' (' + r.sectors.map(function (sc) { return Config.sectors[sc].label.toLowerCase(); }).join(', ') + ')', text: r.icon + ' ' + r.label });
      if (satWhy) { b.disabled = true; b.title = satWhy; }
      return b;
    })) : h('span');
    var roleText = Object.keys(roles).map(function (id) {
      var n = x.roles[id] || 0, r = roles[id];
      return r.icon + ' ' + n + (n ? ' (+' + String(Math.round(Frontier.roleBonus(state, id) * 1000) / 10).replace('.', ',') + ' % for ' + r.sectors.map(function (sc) { return Config.sectors[sc].label.toLowerCase(); }).join(' og ') + ')' : '');
    }).join(' · ');
    // Fase 124: tap, hva de har kostet, og automatisk erstatning
    var missing = SpaceBiz.satsMissing(state);
    var autoBtn = x.sats || x.satsLost ? h('button', { class: 'small' + (x.auto ? '' : ' secondary'), id: 'sat-auto', 'data-action': 'space-satauto', 'data-arg': x.auto ? 'off' : 'on',
      'aria-pressed': String(x.auto), text: x.auto ? '✓ Erstatter tapte' : 'Erstatt tapte automatisk' }) : null;
    var lossLine = x.satsLost ? h('span', { class: 'meta ' + (missing && !x.auto ? 'warn' : 'muted'), id: 'sat-losses', text: 'Tapt til romskrot: ' + x.satsLost + ' (' + fmt(SpaceBiz.lossCost(state)) + ').' +
      (missing ? ' Nettet har ' + x.sats + ' av ' + x.peak + (x.auto ? ', og de som mangler kjøpes når kassa rekker.' : '. Slå på erstatning for å holde det oppe.') : ' Nettet er helt.') }) : null;
    list.appendChild(h('div', { class: 'channel' + (x.sats > 0 ? ' running' : '') }, [
      UIKit.titled('Satellitter (' + x.sats + ' av ' + c.satellites.max + ')', '🛰️'), h('div', { class: 'sat-roles' }, [satBtns, autoBtn]),
      h('span', { class: 'meta', text: (x.sats ? 'Gir ' + fmt(SpaceBiz.satIncome(state)) + '/mnd. ' + roleText + '. ' : '') + 'Hver satellitt koster ' + fmt(c.satellites.cost) +
        ', gir ' + fmt(c.satellites.income) + '/mnd og hjelper sektoren for oppgaven sin. Nettverket blir ' +
        Math.round(c.satellites.network * 100) + ' % mer verdt per satellitt. Romskrot kan treffe dem.' }), lossLine
    ]));
    // Romturisme
    if (SpaceBiz.unlocked(state, 'tourism')) {
      var lv = SpaceBiz.tourismLevel(state), nt = SpaceBiz.nextTourism(state);
      card(lv ? lv.label : 'Romturisme', lv ? lv.icon : '🧑‍🚀', 'tourism', nt ? (lv ? 'Utvid' : 'Start') + ' (' + fmt(nt.cost) + ')' : null,
        (lv ? (x.paused > 0 ? 'Stanset i ' + x.paused + ' mnd etter en ulykke. ' : 'Gir ' + fmt(lv.income) + '/mnd. ') : '') +
        (nt ? 'Neste: ' + nt.label.toLowerCase() + ', ' + fmt(nt.income) + '/mnd. ' + nt.text : 'Høyeste nivå.') + ' Ulykker kan stanse turismen en stund.', !!lv);
    } else {
      card('Romturisme', '🧑‍🚀', 'tourism', null, 'Låses opp når ' + SpaceBiz.needsLabel('tourism').toLowerCase() + 'en er skutt opp.');
    }
    // Månebase
    if (SpaceBiz.unlocked(state, 'moonbase')) {
      var st = SpaceBiz.nextStage(state), done = SpaceBiz.baseDone(state);
      var steps = c.moonbase.stages.map(function (t, i) { return (i < x.base.stage ? '✓ ' : '') + t.label; }).join(' → ');
      card('Månebase', '🌕', 'base', done || SpaceBiz.baseBuilding(state) ? null : 'Bygg ' + st.label.toLowerCase() + ' (' + fmt(st.cost) + ')',
        (done ? 'I drift: ' + fmt(c.moonbase.income) + '/mnd og +' + Math.round(c.moonbase.value * 100) + ' % selskapsverdi. '
          : SpaceBiz.baseBuilding(state) ? st.label + ' bygges: ' + x.base.daysLeft + ' d igjen. ' : 'Ferdig base gir ' + fmt(c.moonbase.income) + '/mnd og +' + Math.round(c.moonbase.value * 100) + ' % selskapsverdi. ') + steps, done);
    } else {
      card('Månebase', '🌕', 'base', null, 'Låses opp når måneferden er fullført.');
    }
    box.appendChild(list);
    if (far) renderFrontier(state, far);
  }

  // Fase 38: lenger ut – asteroider, solkraft, månebyen og romteknologien.
  function renderFrontier(state, box) {
    if (!Frontier.unlocked(state, 'asteroids')) return;
    var h = UIKit.h, fmt = UIKit.fmt, c = Config.space.frontier, f = Frontier.state(state);
    var list = h('div', { class: 'channels' });
    function btn(action, arg, label, cls) {
      var b = h('button', { class: 'small' + (cls ? ' ' + cls : ''), 'data-action': 'space-' + action, 'data-arg': arg === null ? null : String(arg), text: label });
      var why = Frontier.problem(state, action, arg);
      if (why) { b.disabled = true; b.title = why; }
      return b;
    }
    function row(title, icon, action, meta, running) {
      list.appendChild(h('div', { class: 'channel' + (running ? ' running' : '') }, [UIKit.titled(title, icon), action || h('span'), h('span', { class: 'meta', text: meta })]));
    }
    // Asteroider
    var a = f.asteroids, ac = c.asteroids;
    var aBtns = h('div', { class: 'sat-roles' }, [btn('probe', null, 'Send sonde (' + fmt(ac.probe.cost) + ')')].concat(a.targets.map(function (t) {
      return btn('mine', t.id, '⛏️ ' + t.name + ' (' + t.size + ' t)', 'secondary');
    })));
    var going = [];
    a.probes.forEach(function (p) { going.push('sonde ' + p.daysLeft + ' d'); });
    a.ships.forEach(function (s) { going.push('gruveskip fra ' + s.target.name + ' ' + s.daysLeft + ' d'); });
    row('Gruvedrift på asteroider', '☄️', aBtns,
      (going.length ? 'Ute nå: ' + going.join(', ') + '. ' : '') +
      'Metallprisen er ' + Math.round(a.price * 100) + ' % av normalt' + (a.earned ? ', og du har tjent ' + fmt(a.earned) + ' på ' + a.mined + ' tonn' : '') + '. ' +
      'En sonde (' + ac.probe.days + ' d) finner en asteroide ca. ' + Math.round(ac.probe.find * 100) + ' % av gangene. Et gruveskip (' + fmt(ac.ship.cost) + ', ' + ac.ship.days +
      ' d) henter metallet, men lasten kan bli mindre enn ventet, og skipet kan gå tapt. Prisen faller når du selger mye.' + (a.lost ? ' Tapte skip: ' + a.lost + '.' : ''),
      a.ships.length > 0 || a.earned > 0);
    // Solkraft
    if (Frontier.unlocked(state, 'solar')) {
      var sc = c.solar, sol = f.solar;
      row('Solkraft fra rommet (' + sol.plants + ' av ' + sc.max + ')', '☀️', sol.plants < sc.max && !(sol.daysLeft > 0) ? btn('solar', null, 'Bygg kraftverk (' + fmt(sc.cost) + ')') :
        sol.daysLeft > 0 ? UIKit.pill(sol.daysLeft + ' d igjen', 'warn') : null,
        (sol.plants ? 'Gir ' + fmt(Frontier.solarIncome(state)) + '/mnd, og energiselskapene i konsernet har ' + Math.round((1 - Frontier.costFactor(state, { sector: 'energi' })) * 100) + ' % lavere varekostnad. ' : '') +
        'Hvert kraftverk gir ' + fmt(sc.income) + '/mnd og ' + Math.round(sc.costCut * 100) + ' % billigere drift for energiselskapene.', sol.plants > 0);
    } else {
      row('Solkraft fra rommet', '☀️', null, Frontier.needsText('solar'));
    }
    // Månebyen
    if (Frontier.unlocked(state, 'city')) {
      var cityBtns = h('div', { class: 'sat-roles' }, c.city.extras.filter(function (e) { return !f.city.built[e.id] && !(f.city.building && f.city.building.id === e.id); }).map(function (e) {
        return btn('city', e.id, e.icon + ' ' + e.label + ' (' + fmt(e.cost) + ')', 'secondary');
      }));
      var parts = c.city.extras.map(function (e) {
        return (f.city.built[e.id] ? '✓ ' : f.city.building && f.city.building.id === e.id ? '⏳ ' + f.city.building.daysLeft + ' d ' : '') + e.label.toLowerCase() +
          (e.income ? ' (' + fmt(e.income) + '/mnd)' : '');
      }).join(', ');
      row(f.city.name ? 'Månebyen ' + f.city.name : 'Månebasen vokser', '🏙️', cityBtns.childNodes.length ? cityBtns : null,
        parts + '. Laben gir bedre deler til rakettene og mer romteknologi. ' +
        (f.city.name ? 'Byen gjør selskapet ' + Math.round(c.city.value * 100) + ' % mer verdt.' : 'Med alle tre blir basen en egen by med navn (+' + Math.round(c.city.value * 100) + ' % selskapsverdi).'),
        !!f.city.name);
    } else {
      row('Månebasen vokser', '🏙️', null, Frontier.needsText('city'));
    }
    // Romteknologi tilbake til konsernet
    var tc = c.tech, lv = Frontier.techLevel(state), pts = Frontier.techPoints(state);
    row('Romteknologi i konsernet (nivå ' + lv + ' av ' + tc.maxLevel + ')', '🧪', null,
      (lv ? tc.areas.filter(function (x) { return x.sectors.length; }).map(function (x) {
        return x.label.toLowerCase() + ' (' + x.sectors.map(function (s) { return Config.sectors[s].label.toLowerCase(); }).join(', ') + ')';
      }).join(' og ') + ' får +' + Math.round(lv * tc.step * 100) + ' % omsetning. ' : '') +
      'Hver oppskyting gir romteknologi, og laben på månen gir mer. Du har ' + pts + ' poeng, og hvert ' + tc.per + '. poeng gir et nytt nivå. ' +
      (lv ? 'Du kan søke patent på materialer, energi og medisin under Patenter i Børs og vekst.' : 'Fra nivå 1 kan du søke patent på den.'), lv > 0);
    box.appendChild(list);
  }

  // ---------- Fase 74: flyselskapet ----------
  var airKey = null, airTo = null, airType = null, airWeekly = null, airPrice = null;
  var airPicked = false;   // fase 126: du har valgt reisemålet selv (ellers følger det den beste ruten)
  var airNaming = null, airFleetOpen = false;   // fase 76: flyet som døpes, og om flåtelisten er åpen (visningsvalg)
  function h() { return UIKit.h.apply(null, arguments); }
  function fmt(n) { return UIKit.fmt(n); }
  function short(n) { return UIKit.short(n); }
  function pctTxt(x) { return Math.round(x * 100) + ' %'; }
  function signed(n) { return (n >= 0 ? '+' : '−') + UIKit.short(Math.abs(n)); }
  function airlineClick(a, b) {
    var st = lastState, A = Airline;
    if (a === 'air-start') {
      UIKit.ask('Starte ' + A.name(st) + ' for ' + fmt(Config.airline.startCost) + ' fra kassa? Deretter kjøper du fly og åpner ruter. Faste kostnader: ' +
        fmt(Config.airline.overhead) + ' i måneden pluss vedlikehold per fly.', { title: 'Flyselskap', ok: 'Start' }, function () { handlers.act('group', 'airStart'); });
      return;
    }
    if (a === 'air-buy') {
      var t = A.type(b.dataset.arg);
      UIKit.ask('Kjøpe et ' + t.label.toLowerCase() + ' for ' + fmt(t.price) + '? ' + t.seats + ' seter, rekkevidde ' + Engine.num(t.range) + ' km, vedlikehold ' + fmt(t.maintenance) + '/mnd.',
        { title: 'Kjøp fly', ok: 'Kjøp' }, function () { handlers.act('group', 'airBuy', t.id); });
      return;
    }
    if (a === 'air-lease') {
      var tl = A.type(b.dataset.arg), first = A.leaseRent(st, { type: tl.id, lease: { start: st.day } }, 0);
      UIKit.ask('Leie et ' + tl.label.toLowerCase() + ' for ' + fmt(first) + ' i måneden? Leien stiger ' + Math.round(Config.airline.lease.growth * 100) +
        ' % av startleien hver måned (etter to år ' + fmt(A.leaseRent(st, { type: tl.id, lease: { start: st.day } }, 24)) + '). Å levere det tilbake koster ' +
        Config.airline.lease.returnMonths + ' måneders leie.', { title: 'Lei fly', ok: 'Lei' }, function () { handlers.act('group', 'airLease', tl.id); });
      return;
    }
    if (a === 'air-return') {
      var tr = A.type(b.dataset.arg);
      UIKit.ask('Levere tilbake et leid ' + tr.label.toLowerCase() + '? Det koster ' + fmt(A.returnCost(st, tr.id)) + '.', { title: 'Lever tilbake', ok: 'Lever tilbake', danger: true },
        function () { handlers.act('group', 'airReturn', tr.id); });
      return;
    }
    if (a === 'air-hedge') {
      UIKit.ask('Sikre drivstoffprisen på ' + pctTxt(st.airline.fuel) + ' av normalt i ett år for ' + fmt(A.hedgeFee(st)) + '?', { title: 'Sikring av drivstoff', ok: 'Sikre' },
        function () { handlers.act('group', 'airHedge'); });
      return;
    }
    if (a === 'air-unhedge') { handlers.act('group', 'airUnhedge'); return; }
    if (a === 'air-name') { airNaming = Number(b.dataset.arg); airFleetOpen = true; airKey = null; renderAirline(st);
      var inp = $('air-name-input'); if (inp) inp.focus(); return; }
    if (a === 'air-name-cancel') { blurName(); airNaming = null; airKey = null; renderAirline(st); return; }
    if (a === 'air-name-ok') {
      var nm = ($('air-name-input') || {}).value || '', np = Airline.nameProblem(st, airNaming, nm);
      if (np) { UI.toast(np, 'warn'); return; }
      var pid = airNaming;
      blurName();
      airNaming = null; airKey = null;
      handlers.act('group', 'airName', pid + ':' + nm.trim());
      return;
    }
    if (a === 'air-sell') {
      var ts = A.type(b.dataset.arg);
      UIKit.ask('Selge det eldste egne ' + ts.label.toLowerCase() + 'et?', { title: 'Selg fly', ok: 'Selg', danger: true },
        function () { handlers.act('group', 'airSell', ts.id); });
      return;
    }
    if (a === 'air-suggest') { var sg = A.suggest(st, airTo, airType); airType = sg.type; airWeekly = sg.weekly; airPrice = sg.price; airKey = null; render(st); return; }
    if (a === 'air-open') {
      var p = A.routePlan(st, airTo, airType, airWeekly, airPrice);
      if (p.problem) return;
      handlers.act('group', 'airRoute', airTo, [p.type, p.weekly, p.price].join(':'));
      airTo = null; airPicked = false; airWeekly = null; airPrice = null; airKey = null;
      return;
    }
    if (a === 'air-more' || a === 'air-less') {
      var r = A.route(st, Number(b.dataset.arg));
      if (r) handlers.act('group', 'airSet', r.id, [r.type, r.weekly + (a === 'air-more' ? 1 : -1), r.price].join(':'));
      return;
    }
    if (a === 'air-pane') { UIKit.showPane(b.dataset.paneBtn); return; }   // fase 126
    if (a === 'air-price-all') { handlers.act('group', 'airPriceAll'); return; }   // fase 103: kan angres
    if (a === 'air-price') {
      var r2 = A.route(st, Number(b.dataset.arg));
      if (r2) handlers.act('group', 'airSet', r2.id, [r2.type, r2.weekly, A.bestPrice(st, r2.to, r2.type, r2.weekly)].join(':'));
      return;
    }
    if (a === 'air-close') {
      UIKit.ask('Legge ned ruten til ' + b.dataset.name + '?', { title: 'Legg ned rute', ok: 'Legg ned', danger: true }, function () { handlers.act('group', 'airClose', b.dataset.arg); });
    }
  }
  // Teksten under skjemaet for ny rute (oppdateres når du skriver, uten å tegne kortet på nytt).
  function airPlanText(state) {
    var p = Airline.routePlan(state, airTo, airType, airWeekly, airPrice), out = $('air-plan'), btn = $('air-open');
    if (!out) return;
    if (p.problem) { out.textContent = p.problem + '.'; out.className = 'small bad'; }
    else {
      out.textContent = 'Ca. ' + Engine.num(Math.round(p.week.pax)) + ' passasjerer i uka · belegg ' + pctTxt(p.week.load) + ' · ' + signed(p.monthly) + '/mnd før faste kostnader' +
        (p.week.load < 0.7 ? '. Lavt belegg. Fly sjeldnere eller sett ned prisen.' : '.');
      out.className = 'small ' + (p.monthly >= 0 ? 'good' : 'bad');
    }
    if (btn) btn.disabled = !!p.problem;
  }
  // Navnefeltet holder kortet fast mens det har fokus (se renderAirline); slipp det når dåpen er ferdig eller avbrutt.
  function blurName() { var i = $('air-name-input'); if (i && document.activeElement === i) i.blur(); }
  // Fase 76: flåtelisten – hvert fly med navn, type, alder, eie/leie, rutene det flyr og knappen «Døp».
  function airFleetList(state) {
    var A = Airline, list = A.fleetList(state);
    var det = h('details', { class: 'more air-fleet-list', id: 'air-fleet-list' });
    det.open = airFleetOpen;
    det.addEventListener('toggle', function () { airFleetOpen = det.open; });
    var named = list.filter(function (f) { return f.plane.name; }).length;
    det.appendChild(h('summary', { text: 'Flåteliste · ' + list.length + ' fly' + (named ? ', ' + named + ' med navn' : '') }));
    var rows = list.map(function (f) {
      var p = f.plane, cities = f.routes.map(function (id) { return World.market(id).city; });
      var status = f.down ? h('span', { class: 'pill bad', text: 'på bakken ' + f.down + ' d' }) : f.routes.length ? h('span', { class: 'pill good', text: Math.round(f.use * 100) + ' % i bruk' })
        : h('span', { class: 'pill', text: 'ledig' });
      return h('tr', { id: 'air-plane-' + p.id, class: p.id === airNaming ? 'row-flash' : '' }, [
        h('td', null, [h('strong', { text: p.name || p.reg }), p.name ? h('span', { class: 'muted small', text: ' ' + p.reg }) : null]),
        h('td', { text: f.type.icon + ' ' + f.type.label.replace(/fly$/, '') }),
        h('td', { text: String(Math.round(f.age * 10) / 10).replace('.', ',') + ' år' }),
        h('td', { text: f.leased ? 'leid' : 'eid · ' + short(f.value) }),
        h('td', { text: cities.length ? cities.join(', ') : '–' }),
        h('td', null, [status]),
        h('td', null, [h('button', { class: 'small secondary', 'data-action': 'air-name', 'data-arg': String(p.id), id: 'air-name-' + p.id, text: p.name ? 'Gi nytt navn' : 'Døp' })])
      ]);
    });
    var table = h('table', { class: 'outlet-table air-fleet-table' }, [
      h('thead', null, [h('tr', null, ['Fly', 'Type', 'Alder', 'Eie', 'Ruter', 'Status', ''].map(function (x) { return h('th', { text: x }); }))]),
      h('tbody', null, rows)
    ]);
    UIKit.labelCells(table);
    det.appendChild(table);
    var np = airNaming !== null && A.plane(state, airNaming);
    if (np) {
      var dl = h('datalist', { id: 'air-name-list' }, A.nameSuggestions(state).filter(function (x) { return !x.used; }).map(function (x) {
        return h('option', { value: x.name, label: x.who === 'sted' ? 'sted' : x.who === 'deg' ? 'deg selv' : x.who });
      }));
      var input = h('input', { type: 'text', id: 'air-name-input', class: 'amount-input', maxlength: String(Config.airline.nameMax), list: 'air-name-list', placeholder: 'Navn på flyet' });
      input.value = np.name || '';
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var ok = $('air-name-ok'); if (ok) ok.click(); } if (e.key === 'Escape') { var c = $('air-name-cancel'); if (c) c.click(); } });
      var fam = A.nameSuggestions(state).filter(function (x) { return x.who !== 'sted' && !x.used; }).slice(0, 4);
      det.appendChild(h('div', { class: 'air-name-form', id: 'air-name-form' }, [
        h('label', { for: 'air-name-input', text: (np.name ? 'Nytt navn på «' + np.name + '»' : 'Døp ' + np.reg) + ':' }), input, dl,
        h('button', { class: 'small primary', 'data-action': 'air-name-ok', id: 'air-name-ok', text: 'Døp' }),
        h('button', { class: 'small secondary', 'data-action': 'air-name-cancel', id: 'air-name-cancel', text: 'Avbryt' }),
        h('p', { class: 'muted small', text: fam.length ? 'Forslag fra familien: ' + fam.map(function (x) { return x.name; }).join(', ') + '. Dåpen kommer på tidslinjen og i avisen.'
          : 'Dåpen kommer på tidslinjen og i avisen.' })
      ]));
    }
    return det;
  }

  function renderAirline(state) {
    var box = $('airline'), card = $('airline-card');
    if (!box) return;
    var a = state.airline, A = Airline, sum = $('airline-summary');
    var key = a ? JSON.stringify([a.planes.map(function (p) { return [p.id, p.down > state.day]; }), a.routes.map(function (r) { return [r.id, r.type, r.weekly, r.price, r.last && r.last.profit, r.lcc && r.lcc.price]; }), a.autoPrice,
      a.last && a.last.day, Math.round(a.fuel * 100), a.hedge, airTo, airType, Math.floor(state.money / 1e7), state.subsidiaries.length, Engine.calendar(state.day).month,
      a.planes.map(function (p) { return p.name; }), airNaming, Math.floor(state.day / 30)])
      : 'none|' + (A.startProblem(state) || '') + Math.floor(state.money / 1e7);
    var act74 = document.activeElement;
    if (act74 && box.contains(act74) && act74.tagName === 'INPUT') return;   // ikke tegn bort det du skriver
    if (key === airKey) return;
    airKey = key;
    box.innerHTML = '';
    card.classList.toggle('strip', !a);
    if (!a) {
      var prob = A.startProblem(state), btn = h('button', { class: 'primary small', 'data-action': 'air-start', id: 'air-start', text: 'Start ' + A.name(state) + ' · ' + short(Config.airline.startCost) });
      if (prob) { btn.disabled = true; btn.title = prob; }
      sum.textContent = 'Ikke startet' + (prob ? ' · ' + prob.toLowerCase() : '');
      box.appendChild(h('div', { class: 'channel' }, [UIKit.titled(A.name(state), '✈️'), btn,
        h('span', { class: 'meta', text: 'Et flyselskap med knutepunkt i ' + World.market(Config.airline.hub).city + '. Jevn inntekt og prestisje, men tynne marginer. Krever at konsernet er i minst ' +
          Config.airline.minCountries + ' land (nå ' + A.countries(state) + ').' })]));
      return;
    }
    var f = A.figures(state), last = a.last;
    var se = A.season(state);
    sum.textContent = a.name + ' · ' + A.fleetText(state) + ' · ' + a.routes.length + (a.routes.length === 1 ? ' rute' : ' ruter') +
      (last ? ' · forrige måned ' + signed(last.profit) : '') + ' · ' + (se >= 1.15 ? 'høysesong' : se <= 0.85 ? 'lavsesong' : 'vanlig sesong') +
      ' (' + Math.round(se * 100) + ' % av vanlig etterspørsel)';
    // Nøkkeltall
    // Fase 102: tallene nå (med sesongen), forrige måned i teksten under.
    var ld74 = f.load, wasTxt = function (t) { return last ? ' · forrige måned ' + t : ''; };
    box.appendChild(h('div', { class: 'kpi-cards air-kpis', id: 'air-kpis' }, [
      kpi('Passasjerer/mnd', Engine.num(f.paxMonth), 'nå' + wasTxt(last ? Engine.num(last.pax) : '')),
      kpi('Belegg', pctTxt(ld74), (ld74 >= 0.8 ? 'godt fylte fly' : ld74 >= 0.7 ? 'i grenseland' : 'for lavt, halvtomme fly taper penger') + wasTxt(last ? pctTxt(last.load) : ''), ld74 >= 0.8 ? 'good' : ld74 < 0.7 ? 'bad' : 'warn'),
      kpi('Resultat/mnd', signed(f.profitMonth), 'nå, før skatt' + wasTxt(last ? signed(last.profit) + ' etter skatt' : ''), f.profitMonth >= 0 ? 'good' : 'bad'),
      kpi('Flåte', String(f.planes), 'drivstoff ' + pctTxt(A.fuelPrice(state)) + ' av normalt' + (a.hedge ? ' (sikret)' : ''), A.fuelPrice(state) > 1.15 ? 'bad' : A.fuelPrice(state) < 0.9 ? 'good' : '')
    ]));
    // Fase 126: rutene, flåten og drivstoffet i hver sin fane (valget huskes som de andre fanene i kort)
    var paneDefs = [['air-pane-routes', 'Ruter' + (a.routes.length ? ' (' + a.routes.length + ')' : '')], ['air-pane-fleet', 'Flåten (' + a.planes.length + ' fly)'], ['air-pane-fuel', 'Drivstoff og koblinger']];
    var savedPane = null;
    try { savedPane = localStorage.getItem('konglomerat-pane-airline-card'); } catch (e) { /* ignorer */ }
    var onPane = paneDefs.some(function (p) { return p[0] === savedPane; }) ? savedPane : a.planes.length ? 'air-pane-routes' : 'air-pane-fleet';
    box.appendChild(h('div', { class: 'pane-tabs', role: 'tablist', 'aria-label': 'Flyselskapet', id: 'air-tabs' }, paneDefs.map(function (p) {
      return h('button', { type: 'button', role: 'tab', 'data-pane-btn': p[0], 'data-action': 'air-pane', 'aria-selected': String(p[0] === onPane), tabindex: p[0] === onPane ? '0' : '-1', text: p[1] });
    })));
    var panes = {};
    paneDefs.forEach(function (p) { panes[p[0]] = h('div', { class: 'pane', id: p[0], role: 'tabpanel' }); panes[p[0]].hidden = p[0] !== onPane; box.appendChild(panes[p[0]]); });
    var routesBox = h('div', { id: 'air-routes-box' }), newBox = h('div', { id: 'air-new-box' });
    panes['air-pane-routes'].appendChild(routesBox); panes['air-pane-routes'].appendChild(newBox);
    // Flåten
    box = panes['air-pane-fleet'];
    var fleet = h('div', { class: 'channels air-fleet' });
    Config.airline.types.forEach(function (t) {
      var n = a.fleet[t.id] || 0, used = A.hoursUsed(state, t.id), cap = n * Config.airline.weekHours, bp = A.buyProblem(state, t.id), lp = A.leaseProblem(state, t.id);
      var mine = a.planes.filter(function (p) { return p.type === t.id; }), leased = mine.filter(function (p) { return p.lease; });
      var down = mine.filter(function (p) { return p.down > state.day; }).length;
      var avgAge = mine.length ? mine.reduce(function (s, p) { return s + A.age(state, p); }, 0) / mine.length : 0;
      var rent = leased.reduce(function (s, p) { return s + A.leaseRent(state, p); }, 0);
      var buy = h('button', { class: 'small', 'data-action': 'air-buy', 'data-arg': t.id, id: 'air-buy-' + t.id, text: 'Kjøp · ' + short(t.price) });
      if (bp) { buy.disabled = true; buy.title = bp; }
      var first = A.leaseRent(state, { type: t.id, lease: { start: state.day } }, 0);
      var lease = h('button', { class: 'small secondary', 'data-action': 'air-lease', 'data-arg': t.id, id: 'air-lease-' + t.id, text: 'Lei · ' + short(first) + '/mnd' });
      if (lp) { lease.disabled = true; lease.title = lp; }
      var own = mine.filter(function (p) { return !p.lease; }).sort(function (x, y) { return x.day - y.day; })[0];
      var sp = A.sellProblem(state, t.id), sellBtn = h('button', { class: 'small secondary danger', 'data-action': 'air-sell', 'data-arg': t.id,
        text: 'Selg et eget (' + short(own ? A.planeValue(state, own) : 0) + ')' });
      if (sp) { sellBtn.disabled = true; sellBtn.title = sp; }
      var rp = A.returnProblem(state, t.id), retBtn = h('button', { class: 'small secondary danger', 'data-action': 'air-return', 'data-arg': t.id,
        text: 'Lever tilbake et leid (' + short(A.returnCost(state, t.id)) + ')' });
      if (rp) { retBtn.disabled = true; retBtn.title = rp; }
      var menu = n ? UIKit.moreMenu('air-sell-' + t.id, [own ? sellBtn : null, leased.length ? retBtn : null].filter(Boolean)) : null;
      fleet.appendChild(h('div', { class: 'channel' + (n ? ' running' : ''), id: 'air-fleet-' + t.id }, [
        UIKit.titled(t.label + (n ? ' × ' + n : ''), t.icon), h('div', { class: 'buttons' }, [buy, lease, menu]),
        h('span', { class: 'meta', text: t.seats + ' seter · rekkevidde ' + Engine.num(t.range) + ' km' +
          (n ? ' · ' + (n - leased.length) + ' egne, ' + leased.length + ' leide · snittalder ' + String(Math.round(avgAge * 10) / 10).replace('.', ',') + ' år' +
            (rent ? ' · leie ' + short(rent) + '/mnd' : '') + ' · flytimer ' + Math.round(used) + ' av ' + cap + ' i uka' +
            (down ? ' · ' + down + ' på bakken nå' : '') : ' · vedlikehold fra ' + short(t.maintenance) + '/mnd') })
      ]));
    });
    box.appendChild(fleet);
    if (a.planes.length) box.appendChild(airFleetList(state));   // fase 76
    // Fase 75: drivstoff og sikring
    box = panes['air-pane-fuel'];
    var hp = A.hedgeProblem(state), hd = a.hedge;
    var hedgeBtn = hd ? UIKit.moreMenu('air-hedge', [h('button', { class: 'small secondary', 'data-action': 'air-unhedge', text: hd.auto ? 'Ikke forny' : 'Fornyes ikke' })])
      : h('button', { class: 'small', 'data-action': 'air-hedge', id: 'air-hedge', text: 'Sikre i ett år · ' + short(A.hedgeFee(state)) });
    if (!hd && hp) { hedgeBtn.disabled = true; hedgeBtn.title = hp; }
    if (hd && !hd.auto) hedgeBtn.querySelector('button') && (hedgeBtn.querySelector('button').disabled = true);
    box.appendChild(h('div', { class: 'channel' + (hd ? ' running' : ''), id: 'air-fuel' }, [
      UIKit.titled('Drivstoff: ' + pctTxt(a.fuel) + ' av normal pris', '⛽'), hedgeBtn,
      h('span', { class: 'meta', text: hd ? 'Sikret på ' + pctTxt(hd.rate) + ' til ' + Engine.dateText(hd.until, true) + (hd.auto ? ', fornyes automatisk' : '') + '. Prisen i markedet er ' + pctTxt(a.fuel) + '.'
        : 'Drivstoffet er den største kostnaden på lange ruter og svinger mellom ' + pctTxt(Config.airline.fuel.min) + ' og ' + pctTxt(Config.airline.fuel.max) +
          ' av normalt. Sikring låser dagens pris i ett år.' })
    ]));
    // Ny rute (fase 126: den beste ruten du kan åpne står først, land utenfor rekkevidde nederst og grå)
    box = newBox;
    var dest = A.rankDestinations(state);
    var canPick = dest.filter(function (d) { return d.kind !== 'far'; });
    if (!airPicked || !canPick.some(function (d) { return d.id === airTo; })) {
      var best126 = canPick.length ? canPick[0].id : null;
      if (best126 !== airTo) { airTo = best126; airType = null; airWeekly = null; airPrice = null; }
      airPicked = false;
    }
    if (airTo) {
      var dd = dest.find(function (d) { return d.id === airTo; });
      if (!airType || dd.types.indexOf(airType) < 0) airType = A.bestType(state, airTo);
      if (!airWeekly || !airPrice) { var sg = A.suggest(state, airTo, airType); airWeekly = sg.weekly; airPrice = sg.price; }
      box.appendChild(h('h3', { class: 'section-title', text: 'Ny rute' }));
      var groupsTo = [['open', 'Kan åpnes nå'], ['plane', 'Trenger et annet fly'], ['far', 'For langt for flyene']];
      var selTo = h('select', { id: 'air-to', 'aria-label': 'Til' }, groupsTo.map(function (gr) {
        var items = dest.filter(function (d) { return d.kind === gr[0]; });
        if (!items.length) return null;
        return h('optgroup', { label: gr[1] }, items.map(function (d) {
          var o = h('option', { value: d.id, text: d.city + ', ' + d.name + ' · ' + Engine.num(d.km) + ' km' + (d.kind === 'open' ? ' · ' + signed(d.monthly) + '/mnd' : '') });
          if (d.id === airTo) o.selected = true;
          if (d.kind === 'far') o.disabled = true;
          return o;
        }));
      }).filter(Boolean));
      var selType = h('select', { id: 'air-type', 'aria-label': 'Flytype' }, Config.airline.types.map(function (t) {
        var o = h('option', { value: t.id, text: t.icon + ' ' + t.label + ' (' + (a.fleet[t.id] || 0) + ')' });
        if (t.id === airType) o.selected = true;
        if (dd.types.indexOf(t.id) < 0) o.disabled = true;
        return o;
      }));
      var inW = h('input', { id: 'air-weekly', type: 'number', min: '1', max: '28', step: '1', value: String(airWeekly), class: 'amount-input short', 'aria-label': 'Avganger i uka' });
      var inP = h('input', { id: 'air-price', type: 'number', min: '100', step: '10', value: String(airPrice), class: 'amount-input short', 'aria-label': 'Billettpris' });
      selTo.addEventListener('change', function () { airTo = selTo.value; airPicked = true; airType = null; airWeekly = null; airPrice = null; airKey = null; render(lastState); });
      selType.addEventListener('change', function () { airType = selType.value; airWeekly = null; airPrice = null; airKey = null; render(lastState); });
      inW.addEventListener('input', function () { airWeekly = Number(inW.value) || 1; airPlanText(lastState); });
      inP.addEventListener('input', function () { airPrice = Number(inP.value) || 1; airPlanText(lastState); });
      [inW, inP].forEach(function (x) { x.addEventListener('change', function () { airKey = null; }); });
      box.appendChild(h('div', { class: 'air-form' }, [
        h('label', null, [h('span', { class: 'muted small', text: 'Til' }), selTo]),
        h('label', null, [h('span', { class: 'muted small', text: 'Fly' }), selType]),
        h('label', null, [h('span', { class: 'muted small', text: 'Avganger/uke' }), inW]),
        h('label', null, [h('span', { class: 'muted small', text: 'Pris (vanlig ' + Engine.num(dd.fair) + ')' }), inP]),
        h('div', { class: 'buttons' }, [h('button', { class: 'small secondary', 'data-action': 'air-suggest', text: 'Foreslå' }),
          h('button', { class: 'small primary', 'data-action': 'air-open', id: 'air-open', text: 'Åpne rute' })])
      ]));
      box.appendChild(h('p', { id: 'air-plan', class: 'small' }));
      airPlanText(state);
    }
    // Rutetabellen
    box = routesBox;
    if (!a.routes.length) box.appendChild(h('p', { class: 'muted small', text: a.planes.length ? 'Ingen ruter ennå. Velg en under.' : 'Kjøp eller lei et fly i fanen Flåten først.' }));
    if (a.routes.length) {
      // Fase 102: tallene nå (sesong og pris i dag), med forrige måned under.
      box.appendChild(h('h3', { class: 'section-title', text: 'Ruter · nå, per måned' + (last ? ' (forrige måned under)' : '') }));
      var nowAll = A.routesNow(state);
      // Fase 103: alle prisene på én gang, eller automatisk ved hvert månedsskifte.
      var pp = A.pricePlan(state), auto = h('input', { type: 'checkbox', id: 'air-auto-price' });
      auto.checked = !!a.autoPrice;
      var priceAllBtn = pp.changes.length ? h('button', { class: 'small', id: 'air-price-all', 'data-action': 'air-price-all',
        text: 'Juster alle priser' + (pp.gain >= 1000 ? ' (+' + short(pp.gain) + '/mnd)' : '') }) : null;
      box.appendChild(h('div', { class: 'air-price-bar' }, [priceAllBtn,
        h('label', { class: 'air-auto' }, [auto, document.createTextNode(' Juster prisene automatisk hver måned')]),
        !priceAllBtn ? h('span', { class: 'muted small', text: 'Alle prisene er de beste nå.' }) : null]));
      var table = h('table', { class: 'outlet-table air-table' }, [h('thead', null, [h('tr', null, ['Rute', 'Avstand', 'Fly', 'Avganger', 'Pris', 'Belegg', 'Resultat', 'Beste pris', ''].map(function (t) { return h('th', { text: t }); }))])]);
      var body = h('tbody');
      a.routes.slice().sort(function (x, y) { return A.km(x.to) - A.km(y.to); }).forEach(function (r) {
        var now = nowAll[r.id], ld = now.load, pr = now.profit, t = A.type(r.type), m = World.market(r.to);
        var was = function (txt) { return r.last ? h('span', { class: 'air-was muted small', text: 'forrige mnd ' + txt }) : null; };
        var more = A.changePlan(state, r.id, { weekly: r.weekly + 1 }), less = A.changePlan(state, r.id, { weekly: r.weekly - 1 });
        var plus = h('button', { class: 'small secondary', 'data-action': 'air-more', 'data-arg': String(r.id), 'aria-label': 'Flere avganger til ' + m.city, text: '+' });
        var minus = h('button', { class: 'small secondary', 'data-action': 'air-less', 'data-arg': String(r.id), 'aria-label': 'Færre avganger til ' + m.city, text: '−' });
        if (more.problem) { plus.disabled = true; plus.title = more.problem; }
        if (less.problem) { minus.disabled = true; minus.title = less.problem; }
        var best = now.best;
        body.appendChild(h('tr', { id: 'air-row-' + r.to, class: now.losing || ld < 0.6 ? 'warn-row' : '' }, [
          h('td', null, [h('span', { text: m.city }), now.losing ? h('span', { class: 'air-loss small bad', id: 'air-loss-' + r.to,
            text: 'Taper penger ved alle priser: færre avganger, et annet fly eller legg ned' }) : null, r.lcc ? h('span', { class: 'pill bad air-lcc', title: Config.airline.lcc.name + ' flyr samme rute for ' + Engine.num(r.lcc.price) +
            ' kr og tar ' + pctTxt(A.lccShare(r.lcc, r.price)) + ' av passasjerene dine med prisen du har nå', text: '⚔️ ' + Config.airline.lcc.name + ' ' + Engine.num(r.lcc.price) + ' kr' }) : null]),
          h('td', { class: 'muted', text: Engine.num(A.km(r.to)) + ' km' }),
          h('td', { text: t.icon + ' ' + t.label.replace(/fly$/, '') }),
          h('td', null, [h('div', { class: 'air-step' }, [minus, h('span', { text: r.weekly + '/uke' }), plus])]),
          h('td', { text: Engine.num(r.price) + ' kr' }),
          h('td', { class: 'air-now' }, [h('span', { class: ld >= 0.8 ? 'good' : ld < 0.6 ? 'bad' : 'warn', text: pctTxt(ld) }), was(r.last ? pctTxt(r.last.load) : '')]),
          h('td', { class: 'air-now' }, [h('span', { class: pr >= 0 ? 'good' : 'bad', text: signed(pr) }), was(r.last ? signed(r.last.profit) : '')]),
          h('td', { class: 'air-best' }, [Math.abs(best - r.price) >= 10 ? h('button', { class: 'small secondary', 'data-action': 'air-price', 'data-arg': String(r.id), title: 'Prisen som gir best resultat nå', text: 'Sett ' + Engine.num(best) })
            : h('span', { class: 'muted small', text: 'nå' })]),
          h('td', { class: 'air-menu' }, [UIKit.moreMenu('air-route-' + r.id, [h('button', { class: 'small secondary danger', 'data-action': 'air-close', 'data-arg': String(r.id), 'data-name': m.city, text: 'Legg ned ruten' })])])
        ]));
      });
      table.appendChild(body);
      UIKit.labelCells(table);
      box.appendChild(h('div', { class: 'table-wrap' }, [table]));
      box.appendChild(h('p', { class: 'muted small', text: 'Faste kostnader: ' + fmt(A.fixedMonthly(state)) + '/mnd (administrasjon, vedlikehold og leie), fordelt på rutene etter antall seter. ' +
        'Lokale flyselskap tar en del av passasjerene på hver rute. Se rutene på kartet med kartmodusen «Flyruter».' }));
    }
    // Fase 75: koblinger til konsernet
    box = panes['air-pane-fuel'];
    box.appendChild(h('h3', { class: 'section-title', text: 'Koblinger til konsernet' }));
    box.appendChild(h('ul', { class: 'air-links', id: 'air-links' }, A.links(state).map(function (l) {
      return h('li', { class: l.active ? 'on' : 'muted' }, [h('span', { 'aria-hidden': 'true', text: l.icon }), h('span', { text: l.label + ': ' + l.text })]);
    })));
  }
  function kpi(label, value, note, cls) {
    return h('div', { class: 'kpi-card' }, [h('span', { class: 'kpi-label', text: label }), h('span', { class: 'kpi-big ' + (cls || ''), text: value }), note ? h('span', { class: 'kpi-trend muted', text: note }) : null]);
  }

  function renderSpace(state) {
    var c = Config.space, s = state.space;
    var sum = document.getElementById('space-summary'), fmtS = UIKit.fmt;
    // Fase 34: før start er kortet en smal stripe – bare valget om å starte (summen og forklaringen står i valget).
    var spaceCard = sum.closest('.card');
    if (spaceCard) spaceCard.classList.toggle('strip', !Space.founded(state));
    if (!Space.founded(state)) sum.textContent = 'Ikke startet · koster ' + fmtS(c.foundCost);
    else if (Space.finished(state)) sum.textContent = 'Alle ' + Space.versions().length + ' versjoner er skutt opp' + (s.voyage ? ' (den siste er på vei)' : '') +
      ' · inntekt ' + fmtS(Space.monthlyIncome(state) + SpaceBiz.monthlyIncome(state) + Frontier.monthlyIncome(state)) + '/mnd';
    else sum.textContent = 'Versjon ' + (s.version + 1) + ' av ' + Space.versions().length + ': ' + Space.current(state).label +
      ' · inntekt ' + fmtS(Space.monthlyIncome(state) + SpaceBiz.monthlyIncome(state) + Frontier.monthlyIncome(state)) + '/mnd · drift ' + fmtS(Space.monthlyCost(state)) + '/mnd';
    var afford = Space.founded(state) ? ['develop', 'retest'].map(function (a) {
      var v = Space.current(state);
      return v ? v.parts.map(function (p) { return Space.problem(state, a, p.id) ? 0 : 1; }).join('') : '';
    }).join() + (Space.problem(state, 'build') ? 0 : 1) + (Space.problem(state, 'launch') ? 0 : 1) + ['satellite', 'tourism', 'base'].map(function (a) { return SpaceBiz.problem(state, a) ? 0 : 1; }).join('') +
      ['probe', 'solar'].map(function (a) { return Frontier.problem(state, a) ? 0 : 1; }).join('') + Math.floor(state.money / 1e8)
      : (Space.problem(state, 'found') ? 0 : 1);
    // Fase 37: bildet følger også klokka (døgn) og måneden (årstid).
    var sky = Space.founded(state) ? UISpace.sky(state) : {};
    var key = JSON.stringify(s) + afford + state.business.name + sky.time + sky.season;
    if (key === spaceKey) return;
    spaceKey = key;
    var rocketRow = Space.founded(state) ? spaceRocketRow(state) : null;   // fase 67: står ved delene
    var scene = $('space-scene');
    var sceneOff = localStorage.getItem('konglomerat-space-scene') === 'off';   // fase 56: bildet kan brettes sammen (visningsvalg)
    var toggle = $('space-scene-toggle');
    if (toggle) {
      toggle.hidden = !Space.founded(state);
      toggle.textContent = sceneOff ? '🖼 Vis bildet' : 'Skjul bildet';
      toggle.setAttribute('aria-expanded', String(!sceneOff));
    }
    if (scene) {   // fase 37: hele romprogrammet som ett bilde (ui-space.js)
      scene.hidden = !Space.founded(state);
      scene.classList.toggle('pic-off', sceneOff);
      if (Space.founded(state)) UISpace.render(scene, state, { partAction: function (p) { return spacePartAction(state, p); }, after: rocketRow });
      else scene.innerHTML = '';
    }
    var h = UIKit.h, fmt = UIKit.fmt;
    var box = el.space;
    box.innerHTML = '';
    spaceTabs(state);   // fase 124: Rakett, Virksomhet og Lenger ut
    renderVentures(state, $('space-biz'));

    if (!Space.founded(state)) {
      var fb = h('button', { class: 'small', 'data-action': 'space-found', 'data-name': Space.name(state),
        'data-value': fmt(c.foundCost), text: fmt(c.foundCost) });
      var why = Space.problem(state, 'found');
      if (why) fb.disabled = true;
      box.appendChild(h('div', { class: 'channels' }, [h('div', { class: 'channel' }, [
        UIKit.titled('Start ' + Space.name(state), '🚀'), fb,
        h('span', { class: 'meta', text: Space.versions().length + ' versjoner: ' + Space.versions().map(function (v) { return v.label.toLowerCase(); }).join(', ') +
          '. Drift ' + fmt(c.monthlyBase) + ' i måneden. Hver vellykket oppskyting gjør selskapet mer verdt, og fra bæreraketten gir romselskapet inntekter.' +
          (why ? ' ' + why : '') })
      ])]));
      return;
    }

    // Versjonene som en rekke med lapper
    var steps = h('div', { class: 'space-steps' });
    Space.versions().forEach(function (v, i) {
      var away = s.voyage && s.voyage.id === v.id;   // fase 38: på vei til Mars
      var tone = away ? 'warn' : i < s.version ? 'good' : i === s.version ? 'warn' : 'muted';
      steps.appendChild(UIKit.pill((away ? '🚀 ' : i < s.version ? '✓ ' : '') + v.icon + ' ' + v.label + (away ? ' (på vei)' : ''), tone));
    });
    box.appendChild(steps);
    var ok = s.launches.filter(function (l) { return l.success; }).length;
    var dl = h('dl', { class: 'facts' });
    UIKit.setList(dl, [
      ['Inntekt per måned', fmt(Space.monthlyIncome(state) + SpaceBiz.monthlyIncome(state) + Frontier.monthlyIncome(state))],
      ['Drift per måned', fmt(Space.monthlyCost(state))],
      ['Selskapet blir verdt', '+' + Math.round((Space.valuationFactor(state) - 1) * 100) + ' %'],
      ['Oppskytinger', ok + ' vellykket av ' + s.launches.length]
    ]);
    box.appendChild(dl);
    // Fase 38: ferden til Mars
    if (s.voyage) {
      var vy = Space.versionById(s.voyage.id), vp = Math.round(100 * (1 - s.voyage.daysLeft / vy.travel));
      box.appendChild(h('div', { class: 'channels' }, [h('div', { class: 'channel running' }, [
        UIKit.titled(vy.label + ' på vei til Mars', '🔴'), UIKit.pill(s.voyage.daysLeft + ' d igjen', 'warn'),
        h('span', { class: 'meta', text: 'Når ferden er fram, gir den ' + fmt(vy.income) + '/mnd og gjør selskapet ' + Math.round(vy.value * 100) + ' % mer verdt.' }),
        UIKit.bar(vp, 'warn', 'Ferden er ' + vp + ' % fram')
      ])]));
    }

    var v = Space.current(state);
    if (!v) {
      box.appendChild(h('p', { class: 'good', text: '🌕 Alle rakettene er skutt opp. Familien er en del av romhistorien.' }));
      return;
    }
    box.appendChild(h('h3', {}, [UIKit.titled(v.label, v.icon)]));
    // Fase 56: hva resten av raketten koster og tar.
    var pl = Space.plan(state);
    // Fase 100: stor forbokstav beholdes inni navnet («mannskap til Mars»), og en ferdig rakett får ingen nulltall.
    var vName = Space.lowerName(v);
    var plText = !pl.cost && !pl.days ? 'Raketten er klar til oppskyting.' :
      (pl.cost ? 'rundt ' + fmt(pl.cost) + ' og ' : '') + 'rundt ' + pl.days + ' dager' + (pl.cost ? ' (' + c.parallel + ' deler om gangen)' : '');
    box.appendChild(h('p', { class: 'space-plan', id: 'space-plan' }, [h('strong', { text: (pl.started ? 'Igjen av ' + vName : v.label) + ': ' }),
      document.createTextNode(plText)]));
    box.appendChild(h('p', { class: 'muted small', text: v.text + ' Delene og raketten står ved bildet. Er ingeniørene opptatt, kan du sette en del i kø. Den starter (og betales) når en plass blir ledig.' }));
  }

  // Fase 124: fanene i romkortet. Virksomhet og Lenger ut vises når de er låst opp; er fanen du sto i borte, går du til Rakett.
  function spaceTabs(state) {
    var tabs = $('space-tabs');
    if (!tabs) return;
    var on = Space.founded(state), biz = on && SpaceBiz.unlocked(state, 'satellites'), far = on && Frontier.unlocked(state, 'asteroids');
    $('space-tab-biz').hidden = !biz;
    $('space-tab-far').hidden = !far;
    tabs.hidden = !biz;
    var open = tabs.querySelector('[aria-selected="true"]');
    if (!biz || !open || open.hidden) UIKit.showPane('space-pane-rocket');
  }
  // Fase 124: hva sjansen består av, og øvelsene som senker risikoen.
  function chanceText(state) {
    var p = Space.chanceParts(state), pc = function (x) { return Math.round(x * 100) + ' %'; };
    var t = 'Delene ' + pc(p.parts);
    if (p.risk) t += ', risiko ved ferden −' + pc(p.risk - p.drill) + (p.drill ? ' (øvelsene har tatt bort ' + pc(p.drill) + ')' : '');
    return t + (p.capped === 'max' ? ', høyst ' + pc(Config.space.chanceMax) : p.capped === 'min' ? ', minst ' + pc(Config.space.chanceMin) : '') + '.';
  }
  function drillRow(state) {
    var v = Space.current(state), h = UIKit.h, fmt = UIKit.fmt, d = Space.drillState(state);
    if (!v || !v.risk) return null;
    var why = Space.drillProblem(state), cut = Math.round(Space.drillCut(state) * 100);
    var b = d.on ? h('button', { class: 'small secondary', id: 'space-drill', 'data-action': 'space-drill', 'data-arg': 'off', text: 'Stans øvelsene' })
      : h('button', { class: 'small', id: 'space-drill', 'data-action': 'space-drill', 'data-arg': 'on', text: 'Øv (' + fmt(Space.drillCost(state)) + '/mnd)' });
    if (!d.on && why) b.disabled = true;
    var st = Config.space.drill;
    return h('div', { class: 'channel' + (d.on ? ' running' : ''), id: 'space-drill-row' }, [UIKit.titled('Øvelser og testferder', '🧑‍🚀'), b,
      h('span', { class: 'meta', text: (why && !d.on ? why + ' ' : '') + 'Hver måned tar bort ' + Math.round(st.step * 100) + ' % av risikoen ved ferden, høyst ' + Math.round(st.max * 100) +
        ' %. Nå: −' + cut + ' %. Starter på nytt for neste versjon.' })]);
  }

  // Fase 67: rakettraden («Rakett: … · Bygg»), som står rett under delene ved bildet.
  function spaceRocketRow(state) {
    var s = state.space, v = Space.current(state), h = UIKit.h, fmt = UIKit.fmt;
    if (!v) return null;
    var list = h('div', { class: 'channels space-rocket-row', id: 'space-rocket-row' });
    // Raketten
    var ra, rmeta;
    if (!s.rocket) {
      ra = h('button', { class: 'small', 'data-action': 'space-build', text: 'Bygg (' + fmt(v.build.cost) + ')' });
      var bp = Space.problem(state, 'build');
      if (bp) ra.disabled = true;
      rmeta = v.build.days + ' dager. ' + (Space.allPartsDone(state) ? 'Sjanse for å lykkes med disse delene: ' +
        Math.round(Space.chance(state) * 100) + ' %. ' + chanceText(state) : 'Alle delene må være ferdige først.');
    } else if (!s.rocket.ready) {
      ra = UIKit.pill(s.rocket.daysLeft + ' d igjen', 'warn');
      rmeta = 'Raketten bygges.';
    } else {
      var ch = Math.round(Space.chance(state) * 100) + ' %', lp = Space.problem(state, 'launch');
      ra = h('button', { class: 'small', 'data-action': 'space-launch', 'data-value': ch, text: 'Skyt opp' });
      if (lp) { ra.disabled = true; ra.title = lp; }
      rmeta = (lp ? lp + ' ' : 'Klar på rampa. ') + 'Sjanse for å lykkes: ' + ch + '. ' + chanceText(state) + ' Mislykkes det, må raketten bygges på nytt.';
    }
    // Fase 38: Mars-versjonene skytes opp i vinduet hvert annet år og bruker lang tid på reisen.
    if (v.window) {
      var wi = Space.windowIn(state.day);
      rmeta += ' ' + (wi === 0 ? 'Oppskytingsvinduet til Mars er åpent i ' + Space.windowLeft(state.day) + ' dager til.' :
        'Neste oppskytingsvindu til Mars: om ' + wi + ' dager (' + Engine.dateText(state.day + wi) + '), og så hvert annet år.') +
        ' Reisen tar ' + v.travel + ' dager.';
    }
    var rk = [UIKit.titled('Rakett: ' + v.label, '🚀'), ra, h('span', { class: 'meta', text: rmeta })];
    if (s.rocket && !s.rocket.ready) rk.push(UIKit.bar(100 * (1 - s.rocket.daysLeft / v.build.days)));
    list.appendChild(h('div', { class: 'channel' + (s.rocket && s.rocket.ready ? ' running' : '') }, rk));
    var dr = drillRow(state);   // fase 124
    if (dr) list.appendChild(dr);
    return list;
  }

  // Fase 92: åpne siden for et selskap fra søket (Ctrl+K).
  function showCompany(id) {
    if (!lastState) return;
    UI.goTo('konsern', 'subsidiaries');
    openSub = Number(id); subPageKey = null;
    render(lastState);
    var page = $('sub-page');
    if (page && !page.hidden) page.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return { init: init, render: render, miniMap: miniMap, showSub: showSub, releaseOrder: releaseOrder, showCompany: showCompany };
})();
