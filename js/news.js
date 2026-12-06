// Fase 24: avisen «Kapitalposten» – overskrifter om deg, rivalene og verden.
// state.news = { list: [{ day, icon, head, tag, tone, market }], phase: markedsfasen sist måned }
// Nyhetene kommer fra tidslinjen (Timeline.add), konkurrentene, rangeringen, landene (kriser og uro),
// markedssyklusen og rekordene. Hver måned kommer også et par småsaker fra Config.news.filler.
// All tilfeldighet bruker Investments.dayNoise, så hovedstrømmen rand() ikke endres.
var News = (function () {
  function cfg() { return Config.news; }
  function list(state) { return state.news ? state.news.list : []; }

  function ensure(state) {
    if (!state.news) state.news = { list: [], phase: null };
  }

  // opts: { tag, tone ('good' | 'bad' | 'info'), market, icon }
  function add(state, head, opts) {
    if (!state.news) return null;
    opts = opts || {};
    var n = { day: state.day, icon: opts.icon || '📰', head: head, tag: opts.tag || 'Næringsliv', tone: opts.tone || 'info' };
    if (opts.market) n.market = opts.market;
    state.news.list.unshift(n);
    if (state.news.list.length > cfg().max) state.news.list.length = cfg().max;
    return n;
  }

  // Fra tidslinjen: det som skjer med deg og familien blir nyheter.
  function fromTimeline(state, e) {
    if (state.day <= 1 && e.day === 1) return;   // grunnleggelsen står på forsiden fra start (se front)
    if (e.day !== state.day) return;   // gamle øyeblikk som fylles ut i ettertid blir ikke nyheter
    var family = /👶|💍|💔|🕯️|🌅|👑/.test(e.icon);
    add(state, e.text.replace(/\.$/, ''), { icon: e.icon, tag: family ? 'Familie' : state.business.name, tone: e.icon === '💔' || e.icon === '🕯️' ? 'bad' : 'good' });
  }

  function fill(text, vars) {
    return text.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; });
  }

  // Månedens småsaker og markedsnyheter.
  function monthly(state) {
    var month = Math.floor(state.day / Config.monthLength);
    var n = Investments.dayNoise(month, 2400);
    // Markedssyklusen
    var phase = Investments.marketPhase(state);
    if (state.news.phase && state.news.phase !== phase.id) {
      add(state, cfg().phase[phase.id], { icon: phase.icon, tag: 'Økonomi', tone: phase.tone === 'bad' ? 'bad' : 'info' });
    }
    state.news.phase = phase.id;
    // Rekorder fra månedsrapporten
    var last = state.monthHistory[state.monthHistory.length - 1];
    if (last && last.records) {
      if (last.records.indexOf('firstProfit') >= 0) add(state, state.business.name + ' går med overskudd for første gang', { icon: '📈', tag: state.business.name, tone: 'good' });
      else if (last.records.indexOf('bestProfit') >= 0) add(state, 'Rekordmåned for ' + state.business.name + ': ' + Engine.formatMoney(last.profit) + ' i overskudd', { icon: '🏅', tag: state.business.name, tone: 'good' });
    }
    // Den rivalen som har vokst mest
    if (state.ranking && state.day >= Config.monthLength * 3) {
      var best = null;
      Config.rivals.list.forEach(function (r) {
        var v = state.ranking.values[r.id], prev = (state.news.rivals || {})[r.id];
        if (prev && v) {
          var g = v / prev - 1;
          if (!best || g > best.g) best = { r: r, g: g };
        }
      });
      state.news.rivals = Object.assign({}, state.ranking.values);
      if (best && best.g > 0.04 && n() < 0.35) {
        add(state, best.r.name + ' vokser ' + Math.round(best.g * 100) + ' % på en måned', { icon: best.r.icon || '🏢', tag: 'Rivaler' });
      }
    }
    // Småsaker
    var count = n() < 0.5 ? 1 : 2;
    var vars = {
      rival: Config.rivals.list[Math.floor(n() * Config.rivals.list.length)].name,
      country: Config.markets[Math.floor(n() * Config.markets.length)].name,
      sector: Config.sectors[Object.keys(Config.sectors)[Math.floor(n() * Object.keys(Config.sectors).length)]].label.toLowerCase(),
      product: Engine.industry(state).product,
      business: state.business.name
    };
    // Ingen småsak gjentas så lenge den står blant de siste nyhetene.
    var recent = list(state).slice(0, 30).map(function (x) { return x.filler; });
    var fresh = cfg().filler.map(function (f, i) { return i; }).filter(function (i) { return recent.indexOf(i) < 0; });
    for (var i = 0; i < count && fresh.length; i++) {
      var k = fresh.splice(Math.floor(n() * fresh.length), 1)[0], f = cfg().filler[k];
      var item = add(state, fill(f.text, vars), { icon: f.icon, tag: f.tag });
      if (item) item.filler = k;
    }
  }

  function tick(state) {
    ensure(state);
    if (state.day % Config.monthLength === 0) monthly(state);
  }

  // Siste nyheter fra et land (til kartet): den nyeste fra de siste days dagene.
  function latestFor(state, marketId, days) {
    return list(state).find(function (x) { return x.market === marketId && state.day - x.day <= days; }) || null;
  }

  // Forsiden: hovedsaken og resten. Hovedsaken er den nyeste gode eller dårlige nyheten fra den siste uka.
  function front(state, count) {
    var all = list(state);
    var lead = all.find(function (x) { return x.tone !== 'info' && state.day - x.day <= 7; }) || all[0] || null;
    if (!lead) lead = { day: 1, icon: '🌱', head: state.business.name + ' åpner dørene', tag: state.business.name, tone: 'good' };
    return { lead: lead, rest: all.filter(function (x) { return x !== lead; }).slice(0, count || 8) };
  }

  return { ensure: ensure, add: add, fromTimeline: fromTimeline, tick: tick, monthly: monthly, latestFor: latestFor, front: front, list: list };
})();
