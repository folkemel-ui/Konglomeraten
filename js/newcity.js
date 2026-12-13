// Fase 104: en ny by bygd fra bunnen (state.newCity, Config.newCity). Kommer etter megaprosjektene.
// Byen bygges i etapper. Hver etappe betales fra kassa når den starter; neste etappe starter av seg selv når den forrige
// er ferdig og pengene finnes (ellers venter den). En etappe kan få én hendelse: forsinkelse eller budsjettsprekk,
// med valg underveis (beslutningene 'city-delay' og 'city-overrun'). Egen tilfeldighet via Investments.dayNoise(dag, 10400 + etappe).
var NewCity = (function () {
  function cfg() { return Config.newCity; }
  function fmt(n) { return Engine.formatMoney(n); }
  function city(state) { return state.newCity || null; }
  function sites() { return cfg().sites; }
  function site(id) { return sites().find(function (s) { return s.id === id; }) || null; }
  function stages() { return cfg().stages; }
  function round(n) { return Math.round(n / 1e6) * 1e6; }

  // ---------- Før byen ----------
  function megaDone(state) { return Config.megaprojects.filter(function (p) { return Projects.has(state, p.id); }).length; }
  function unlocked(state) { return megaDone(state) >= Config.megaprojects.length; }
  function stageCost(siteId, i) { var s = site(siteId); return round(stages()[i].cost * (s ? s.cost : 1)); }
  function budget(siteId) { return stages().reduce(function (sum, st, i) { return sum + stageCost(siteId, i); }, 0); }
  function plannedDays() { return stages().reduce(function (s, st) { return s + st.days; }, 0); }
  // Et navn til byen: etternavnet ditt og en ending som passer stedet.
  function suggestName(state, siteId) {
    var parts = String((state.person && state.person.name) || 'Ny').trim().split(/\s+/), last = parts[parts.length - 1];
    var i = Math.max(0, sites().findIndex(function (s) { return s.id === siteId; }));
    return last + cfg().names[i % cfg().names.length];
  }
  function foundPlan(state, siteId, name) {
    var s = site(siteId), problem = null, first = s ? stageCost(siteId, 0) : 0;
    if (city(state)) problem = 'Du bygger allerede en by';
    else if (!unlocked(state)) problem = 'Bygg alle megaprosjektene først (' + megaDone(state) + ' av ' + Config.megaprojects.length + ')';
    else if (!s) problem = 'Velg et sted';
    else if (!String(name || '').trim()) problem = 'Byen trenger et navn';
    else if (String(name).trim().length > 24) problem = 'Navnet kan være høyst 24 tegn';
    else if (state.money < first) problem = 'Mangler ' + fmt(first - state.money) + ' i kassa til første etappe';
    return { site: s, first: first, budget: s ? budget(siteId) : 0, days: plannedDays(), years: Math.round(plannedDays() / 36) / 10, problem: problem };
  }
  function found(state, siteId, name) {
    var p = foundPlan(state, siteId, name);
    if (p.problem) return false;
    name = String(name).trim();
    state.newCity = { name: name, site: siteId, founded: state.day, stage: 0, stageStart: 0, stageEnd: 0, waiting: false,
      spent: 0, extra: 0, quality: 1, event: null, done: null, history: [] };
    var m = World.market(p.site.market);
    Engine.inArea('konsern', function () {
      Engine.log(state, 'good', '🏗️ Du grunnla ' + name + ' ' + p.site.label.charAt(0).toLowerCase() + p.site.label.slice(1) + '. Byen skal bygges i ' + stages().length + ' etapper.');
    });
    Timeline.add(state, '🏗️', 'Grunnla byen ' + name + ' i ' + m.name + '.', { key: 'city-found' });
    startStage(state, 0);
    return true;
  }

  // ---------- Etappene ----------
  function startStage(state, i) {
    var c = city(state), st = stages()[i], cost = stageCost(c.site, i);
    state.money -= cost;
    Engine.addInvest(state, cost);   // fase 70: med i måneden, ikke i driftsresultatet
    c.spent += cost;
    c.stage = i; c.waiting = false;
    c.stageStart = state.day; c.stageEnd = state.day + st.days;
    // Hendelsen i etappen avgjøres nå, men kommer midt i etappen.
    var r = Investments.dayNoise(state.day, 10400 + i), k = cfg();
    c.event = null;
    if (r() < site(c.site).risk) {
      var kind = r() < k.delayShare ? 'delay' : 'overrun', frac = kind === 'delay' ? k.delay[0] + r() * (k.delay[1] - k.delay[0]) : k.overrun[0] + r() * (k.overrun[1] - k.overrun[0]);
      c.event = { kind: kind, frac: Math.round(frac * 100) / 100, day: state.day + Math.round(st.days * (0.3 + r() * 0.4)), asked: false };
    }
    if (i > 0) Engine.inArea('konsern', function () { Engine.log(state, 'info', '🏗️ ' + c.name + ': ' + st.label.toLowerCase() + ' er i gang (' + fmt(cost) + ', ' + st.days + ' dager).'); });
  }
  function finishStage(state) {
    var c = city(state), st = stages()[c.stage];
    c.history.push({ stage: st.id, day: state.day, days: state.day - c.stageStart });
    if (c.stage >= stages().length - 1) return complete(state);
    Engine.inArea('konsern', function () { Engine.log(state, 'good', '🏗️ ' + c.name + ': ' + st.label.toLowerCase() + ' er ferdig.'); });
    var next = c.stage + 1;
    if (state.money >= stageCost(c.site, next)) startStage(state, next);
    else {
      c.stage = next; c.waiting = true; c.event = null;
      Engine.inArea('konsern', function () {
        Engine.log(state, 'warn', '🏗️ ' + c.name + ' venter: ' + stages()[next].label.toLowerCase() + ' koster ' + fmt(stageCost(c.site, next)) + ', og det er ikke nok i kassa.');
      });
    }
  }
  function complete(state) {
    var c = city(state), L = cfg().live, m = World.market(site(c.site).market);
    c.done = state.day; c.event = null; c.waiting = false;
    c.size = 1; c.people = Math.round(L.people * c.quality / 100) * 100;
    var years = String(Math.round((state.day - c.founded) / 36) / 10).replace('.', ',');
    Engine.inArea('konsern', function () {
      Engine.log(state, 'good', '🏙️ ' + c.name + ' står ferdig etter ' + years + ' år. Den kostet ' + fmt(c.spent) + ' og gir ' + fmt(rentMonthly(state)) + ' i leie i måneden.');
    });
    // Fase 105: et stort øyeblikk (feiringsskjermen), og tidslinjen gir avisoppslaget.
    Timeline.add(state, '🏙️', c.name + ' sto ferdig i ' + m.name + ', bygd fra bunnen på ' + years + ' år.', { key: 'city-done', big: true });
  }

  // ---------- Fase 105: byen lever ----------
  function live(state) { var c = city(state); return !!(c && c.done); }
  function size(c) { return c.size || 1; }
  // Leie per måned fra boligene og næringslokalene.
  function rentMonthly(state) {
    var c = city(state);
    if (!c || !c.done) return 0;
    return Math.round(c.spent * cfg().live.rentYear / 12 * c.quality * size(c) / 1000) * 1000;
  }
  // Datterselskapene i landet får flere kunder (brukes i Group.revenueFactor).
  function subFactor(state, sub) {
    var c = state.newCity;
    if (!c || !c.done || sub.market !== site(c.site).market) return 1;
    return 1 + cfg().live.boost * c.quality * size(c);
  }
  function prestige(state) {
    var c = city(state);
    return c && c.done ? Math.round(cfg().live.prestige * c.quality * size(c) * 10) / 10 : 0;
  }
  // Hvert år på dagen byen sto ferdig: litt flere innbyggere, mer leie og flere kunder.
  function grow(state) {
    var c = city(state), L = cfg().live;
    if (size(c) >= L.maxSize) return false;
    var before = c.people;
    c.size = Math.min(L.maxSize, Math.round(size(c) * (1 + L.growth * c.quality) * 1000) / 1000);
    c.people = Math.round(L.people * c.quality * c.size / 100) * 100;
    var age = Math.round((state.day - c.done) / 360);
    Engine.inArea('konsern', function () {
      Engine.log(state, 'good', '🏙️ ' + c.name + ' er ' + age + ' år og har ' + Engine.num(c.people) + ' innbyggere (+' + Engine.num(c.people - before) + ' på et år).');
    });
    if (age % 5 === 0) News.add(state, c.name + ' fyller ' + age + ' år med ' + Engine.num(c.people) + ' innbyggere', { icon: '🏙️', tag: 'Samfunn', tone: 'good', market: site(c.site).market });
    return true;
  }
  function pendingDecision(state) {
    return state.decisions.some(function (d) { return d.type === 'city-delay' || d.type === 'city-overrun'; });
  }

  // Hver dag (fra Engine.tick).
  function tick(state) {
    var c = city(state);
    if (!c) return;
    if (c.done) { if (state.day > c.done && (state.day - c.done) % 360 === 0) grow(state); return; }   // fase 105
    if (c.waiting) {
      if (state.money >= stageCost(c.site, c.stage)) startStage(state, c.stage);
      return;
    }
    var e = c.event;
    if (e && !e.asked && state.day >= e.day) { e.asked = true; ask(state); return; }
    if (state.day >= c.stageEnd && !pendingDecision(state)) finishStage(state);
  }

  // ---------- Hendelser og valg ----------
  function rushCost(c) { var e = c.event; return round(stageCost(c.site, c.stage) * e.frac * cfg().rush); }
  function overrunCost(c) { return round(stageCost(c.site, c.stage) * c.event.frac); }
  function delayDays(c) { return Math.round(stages()[c.stage].days * c.event.frac); }
  var DELAY = { fjord: 'Snøstormer har stengt byggeplassen', orken: 'Sandstormer og hete har stoppet arbeidet', kyst: 'Regntiden og en klage i kommunen har stoppet arbeidet',
    prerie: 'En streik blant anleggsarbeiderne har stoppet arbeidet', bukt: 'En syklon har skadet byggeplassen' };
  var OVERRUN = { fjord: 'Fjellet var hardere enn ventet', orken: 'Vannet må hentes lenger unna enn planlagt', kyst: 'Grunnen er bløtere enn ventet',
    prerie: 'Prisen på stål og betong har steget', bukt: 'Nye krav til stormsikring' };
  function ask(state) {
    var c = city(state), st = stages()[c.stage], e = c.event;
    if (e.kind === 'delay') {
      var days = delayDays(c), cost = rushCost(c);
      Engine.addDecision(state, 'city-delay', {
        title: c.name + ': forsinkelse',
        text: DELAY[c.site] + '. ' + st.label + ' blir ' + days + ' dager forsinket.',
        choices: [
          { id: 'accept', label: 'Godta forsinkelsen', hint: '+' + days + ' dager, ingen kostnad' },
          { id: 'rush', label: 'Sett inn flere folk (' + fmt(cost) + ')', hint: state.money >= cost ? 'Etappen blir ferdig som planlagt' : 'Mangler ' + fmt(cost - state.money) + ' i kassa' }
        ],
        data: { stage: c.stage, days: days, cost: cost }
      });
      return;
    }
    var extra = overrunCost(c);
    Engine.addDecision(state, 'city-overrun', {
      title: c.name + ': budsjettet sprekker',
      text: OVERRUN[c.site] + '. ' + st.label + ' koster ' + fmt(extra) + ' mer enn planlagt.',
      choices: [
        { id: 'pay', label: 'Betal (' + fmt(extra) + ')', hint: state.money >= extra ? 'Byen bygges som planlagt' : 'Mangler ' + fmt(extra - state.money) + ' i kassa: da kuttes standarden' },
        { id: 'cut', label: 'Kutt i standarden', hint: 'Ingen kostnad, men byen blir ' + Math.round(cfg().cutQuality * 100) + ' % dårligere' },
        { id: 'pause', label: 'Vent og forhandle (' + fmt(Math.round(extra / 2)) + ')', hint: cfg().pauseDays + ' dager lenger, halve kostnaden' }
      ],
      data: { stage: c.stage, extra: extra }
    });
  }
  function pay(state, amount) {
    var c = city(state);
    state.money -= amount;
    Engine.addInvest(state, amount);
    c.spent += amount; c.extra += amount;
  }
  function cut(state) {
    var c = city(state);
    c.quality = Math.max(cfg().minQuality, Math.round((c.quality - cfg().cutQuality) * 100) / 100);
  }
  function resolve(state, type, choice, data) {
    var c = city(state);
    if (!c || c.done || c.stage !== data.stage) return;
    if (type === 'city-delay') {
      if (choice === 'rush' && state.money >= data.cost) {
        pay(state, data.cost);
        Engine.log(state, 'info', '🏗️ ' + c.name + ': flere folk på byggeplassen tar igjen forsinkelsen (' + fmt(data.cost) + ').');
      } else {
        c.stageEnd += data.days;
        Engine.log(state, 'warn', '🏗️ ' + c.name + ': ' + stages()[c.stage].label.toLowerCase() + ' blir ' + data.days + ' dager forsinket.');
      }
      return;
    }
    if (choice === 'pay' && state.money >= data.extra) {
      pay(state, data.extra);
      Engine.log(state, 'info', '🏗️ ' + c.name + ': ekstraregningen på ' + fmt(data.extra) + ' er betalt.');
    } else if (choice === 'pause') {
      var half = Math.round(data.extra / 2);
      if (state.money >= half) {
        pay(state, half);
        c.stageEnd += cfg().pauseDays;
        Engine.log(state, 'info', '🏗️ ' + c.name + ': forhandlingene halverte ekstraregningen (' + fmt(half) + '), men tok ' + cfg().pauseDays + ' dager.');
      } else {
        cut(state);
        Engine.log(state, 'warn', '🏗️ ' + c.name + ': ikke nok penger til ekstraregningen. Standarden ble kuttet.');
      }
    } else {
      cut(state);
      Engine.log(state, 'warn', '🏗️ ' + c.name + ': standarden ble kuttet for å holde budsjettet. Byen blir litt dårligere.');
    }
  }

  // ---------- Tall til visningen og verdien ----------
  function progress(state) {
    var c = city(state);
    if (!c) return null;
    var n = stages().length, st = stages()[c.stage];
    var part = c.done ? 1 : c.waiting ? 0 : Math.min(1, (state.day - c.stageStart) / Math.max(1, c.stageEnd - c.stageStart));
    return { stage: c.stage, of: n, label: st.label, icon: st.icon, stagePct: Math.floor(part * 100), pct: Math.floor((c.done ? n : c.stage + part) / n * 100),
      daysLeft: c.done || c.waiting ? 0 : Math.max(0, c.stageEnd - state.day), waiting: c.waiting, need: c.waiting ? stageCost(c.site, c.stage) : 0,
      spent: c.spent, budget: budget(c.site) + c.extra, quality: c.quality, done: c.done };
  }
  // Byen i selskapsverdien: en uferdig by er verdt en del av det den har kostet, en ferdig by det den kostet (× standarden).
  function assetValue(state) {
    var c = city(state);
    if (!c) return 0;
    return Math.round(c.spent * (c.done ? c.quality * size(c) : cfg().unfinishedValue));   // fase 105: en by som vokser, er verdt mer
  }

  return { city: city, sites: sites, site: site, stages: stages, stageCost: stageCost, budget: budget, plannedDays: plannedDays, megaDone: megaDone,
    unlocked: unlocked, suggestName: suggestName, foundPlan: foundPlan, found: found, startStage: startStage, tick: tick, resolve: resolve,
    progress: progress, assetValue: assetValue, live: live, rentMonthly: rentMonthly, subFactor: subFactor, prestige: prestige, grow: grow, rushCost: rushCost, overrunCost: overrunCost };
})();
// Fase 144: faktorene modulen melder inn (Engine.addFactor)
Engine.addFactor('subRevenue', 'newcity', NewCity.subFactor, { order: 160, label: 'Den nye byen' });   // fase 105
