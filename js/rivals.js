// Fase 21: rangering mot de største konsernene. Ren logikk.
// state.ranking = { values: { id: verdi }, rank: plassen din, best: beste plass, history: [plass per måned] }
// Rivalene er oppdiktede og vokser hver måned. Du sammenlignes med selskapsverdien (Engine.valuation).
var Rivals = (function () {
  var fmt = function (n) { return Engine.formatMoney(n); };
  function cfg() { return Config.rivals; }

  function newState() {
    var values = {};
    cfg().list.forEach(function (r) { values[r.id] = r.value; });
    var s = { values: values, rank: 0, best: 0, history: [], valueHistory: {}, owned: {}, bid: null, cooldown: {} };
    return s;
  }

  function ensure(state) {
    if (!state.ranking) state.ranking = newState();
    var v = state.ranking.values;
    cfg().list.forEach(function (r) { if (v[r.id] === undefined) v[r.id] = r.value; });
    if (!state.ranking.rank) state.ranking.rank = place(state);
    if (!state.ranking.best) state.ranking.best = state.ranking.rank;
    if (!state.ranking.valueHistory) state.ranking.valueHistory = {};   // fase 29: verdien per måned (høyst 24)
    if (!state.ranking.owned) state.ranking.owned = {};   // fase 98: konsern du har kjøpt
    if (state.ranking.bid === undefined) state.ranking.bid = null;
    if (!state.ranking.cooldown) state.ranking.cooldown = {};
  }
  // Fase 98: rivalene som fortsatt er selvstendige (de du har kjøpt, står ikke på listen).
  function owns(state, id) { return !!(state.ranking && state.ranking.owned && state.ranking.owned[id]); }
  function active(state) { return cfg().list.filter(function (r) { return !owns(state, r.id); }); }

  function yourValue(state) { return Math.max(0, Engine.valuation(state)); }

  // Hele tabellen, størst først. Raden din har you: true.
  function table(state) {
    var rows = active(state).map(function (r) {
      return { id: r.id, name: r.name, owner: r.owner, icon: r.icon, value: state.ranking.values[r.id] };
    });
    rows.push({ id: 'you', name: state.business.name, owner: state.person && state.person.name || 'Deg', icon: '🏢', value: yourValue(state), you: true });
    rows.sort(function (a, b) { return (b.value - a.value) || (a.you ? -1 : b.you ? 1 : 0); });
    rows.forEach(function (r, i) { r.rank = i + 1; });
    return rows;
  }

  function place(state) {
    var you = yourValue(state);
    return 1 + active(state).filter(function (r) { return state.ranking.values[r.id] > you; }).length;
  }

  // Den neste du kan gå forbi, eller null når du er på topp.
  function next(state) {
    var you = yourValue(state), above = active(state).filter(function (r) { return state.ranking.values[r.id] > you; });
    if (!above.length) return null;
    var r = above.reduce(function (a, b) { return state.ranking.values[a.id] < state.ranking.values[b.id] ? a : b; });
    return { id: r.id, name: r.name, icon: r.icon, value: state.ranking.values[r.id], gap: state.ranking.values[r.id] - you };
  }

  function total(state) { return (state ? active(state).length : cfg().list.length) + 1; }

  // Fase 29: veksten din per år, målt på selskapsverdien de siste 12 månedene (eller så langt det finnes).
  // Måneder da verdien var under en tidel av den nå, telles ikke (starten gir ellers urimelig høy vekst),
  // og svaret holdes mellom −90 % og +300 % i året.
  var GROWTH_CAP = 3;
  var MAX_PASS_MONTHS = 360;
  function yourGrowth(state) {
    var all = state.monthHistory.map(function (m) { return m.valuation; }).slice(-13);
    var last = all[all.length - 1];
    if (!(last > 0)) return null;
    var h = all.slice(all.findIndex(function (v) { return v >= last * 0.1; }));
    if (h.length < 4) return null;
    var g = Math.pow(h[h.length - 1] / h[0], 12 / (h.length - 1)) - 1;
    return Math.max(-0.9, Math.min(GROWTH_CAP, g));
  }

  // Profilen til en rival: land, bransjer, vekst, historikk og hva som skal til for å gå forbi.
  function profile(state, id) {
    ensure(state);
    var r = cfg().list.find(function (x) { return x.id === id; });
    if (!r) return null;
    var value = state.ranking.values[id], you = yourValue(state), g = yourGrowth(state);
    var out = {
      id: r.id, name: r.name, owner: r.owner, icon: r.icon, value: value, growth: growthOf(state, r, value), trend: trend(r, value),
      home: r.home || 'norge', sectors: r.sectors || [], markets: r.markets || [],
      history: (state.ranking.valueHistory[id] || []).slice(), youHistory: (state.ranking.valueHistory.you || []).slice(),
      you: you, gap: value - you, yourGrowth: g, ahead: you >= value, monthsToPass: null, needed3y: null
    };
    if (out.ahead) return out;
    // Med farten du har nå: når går du forbi? (null = aldri, hvis rivalen vokser like fort)
    if (g !== null && you > 0) {
      var gm = Math.pow(1 + g, 1 / 12), rm = Math.pow(1 + out.growth, 1 / 12);
      var months = gm > rm ? Math.ceil(Math.log(value / you) / Math.log(gm / rm)) : null;
      out.monthsToPass = months !== null && months <= MAX_PASS_MONTHS ? months : null;   // fase 97: «om 300 år» sier ingenting
    }
    // Veksten du trenger per år for å gå forbi innen 3 år.
    if (you > 0) out.needed3y = Math.pow(value * Math.pow(1 + out.trend, 3) / you, 1 / 3) - 1;   // fase 97: over tre år jevner syklusen seg ut
    return out;
  }

  // ---------- Fase 72: aksjer i rivalene (privat formue) ----------
  function sk() { return cfg().stakes; }
  function stakes(state) { return state.rivalStakes || (state.rivalStakes = {}); }
  function rival(id) { return cfg().list.find(function (r) { return r.id === id; }) || null; }
  function value(state, id) { ensure(state); return state.ranking.values[id] || 0; }
  function stake(state, id) { return stakes(state)[id] || null; }
  function stakeValue(state, id) { var s = stake(state, id); return s ? Math.round(s.share * value(state, id)) : 0; }
  function stakesValue(state) {
    if (!state.rivalStakes) return 0;
    return Object.keys(state.rivalStakes).reduce(function (t, id) { return t + stakeValue(state, id); }, 0);
  }
  // Hva du får for pengene (andel etter kurtasjen), og hvorfor det ikke går.
  function buyPlan(state, id, amount) {
    var k = sk(), v = value(state, id), now = stake(state, id), have = now ? now.share : 0;
    var share = v > 0 ? amount * (1 - k.spread) / v : 0, room = Math.max(0, k.maxShare - have);
    var problem = !rival(id) ? 'Ukjent konsern' : owns(state, id) ? 'Konsernet ditt eier hele ' + rival(id).name : amount < k.min ? 'Minst ' + fmt(k.min)
      : amount > state.personalWealth ? 'Mangler ' + fmt(amount - state.personalWealth) + ' i privat formue'
      : share > room + 1e-9 ? (room <= 1e-6 ? 'Du eier så mye du kan (' + Math.round(k.maxShare * 100) + ' %)' : 'Høyst ' + fmt(Math.floor(room * v / (1 - k.spread))) + ' til')
      : null;
    return { amount: amount, share: share, after: have + share, value: v, problem: problem };
  }
  // Fase 128: beløpet som tar deg opp til taket (maxShare), før det du har i privat formue.
  function maxBuy(state, id) {
    var k = sk(), v = value(state, id), now = stake(state, id), room = Math.max(0, k.maxShare - (now ? now.share : 0));
    if (!(v > 0) || owns(state, id)) return 0;
    return Math.floor(room * v / (1 - k.spread) / 1000) * 1000;
  }
  function buyStake(state, id, amount) {
    var p = buyPlan(state, id, amount), r = rival(id);
    if (p.problem) return false;
    var s = stakes(state)[id] || (stakes(state)[id] = { share: 0, paid: 0, day: state.day, dividends: 0 });
    var before = s.share;
    s.share += p.share;
    s.paid += amount;
    Wallet.spend(state, amount, 'investeringer');
    Engine.inArea('privat', function () {
      Engine.log(state, 'info', r.icon + ' Du kjøpte aksjer i ' + r.name + ' for ' + fmt(amount) + ' og eier nå ' + pctText(s.share) + '.');
    });
    if (before < sk().seat && s.share >= sk().seat) {
      News.add(state, (state.person ? state.person.name : 'Eieren av ' + state.business.name) + ' kjøper seg inn i ' + r.name + ' og får plass i styret', { icon: r.icon, tag: 'Børs', tone: 'info' });
      Timeline.add(state, r.icon, 'Fikk plass i styret i ' + r.name + ' med ' + pctText(s.share) + ' av aksjene.', { key: 'stake-' + id });
    }
    return true;
  }
  // Selg hele posten (eller en andel av den). Gir beløpet du fikk.
  function sellStake(state, id, part) {
    var s = stake(state, id), r = rival(id);
    if (!s || s.share <= 0) return 0;
    part = part === undefined ? 1 : Math.max(0, Math.min(1, part));
    var share = s.share * part, got = Math.round(share * value(state, id) * (1 - sk().spread));
    var cost = s.paid * part, gain = got - cost;
    s.share -= share; s.paid -= cost;
    Wallet.add(state, got, 'rivaler');
    if (s.share < 1e-9) delete stakes(state)[id];
    Engine.inArea('privat', function () {
      Engine.log(state, gain >= 0 ? 'good' : 'warn', r.icon + ' Du solgte aksjer i ' + r.name + ' for ' + fmt(got) + ' (' + (gain >= 0 ? 'gevinst ' : 'tap ') + fmt(Math.abs(gain)) + ').');
    });
    return got;
  }
  function stakeGain(state, id) { var s = stake(state, id); return s ? Math.round(stakeValue(state, id) * (1 - sk().spread) - s.paid + (s.dividends || 0)) : 0; }
  function pctText(x) { return String(Math.round(x * 1000) / 10).replace('.', ',') + ' %'; }
  // Utbyttet hver måned, til den private formuen.
  function stakeDividends(state) {
    if (!state.rivalStakes) return 0;
    var total = 0;
    Object.keys(state.rivalStakes).forEach(function (id) {
      var s = state.rivalStakes[id], d = Math.round(stakeValue(state, id) * sk().yield / 12);
      s.dividends = (s.dividends || 0) + d;
      total += d;
    });
    Wallet.add(state, total, 'rivaler');
    return total;
  }

  // ---------- Fase 97: veksten følger størrelsen og markedet ----------
  function decades(v) { return Math.log(Math.max(v, 1) / cfg().sizeRef) / Math.LN10; }
  // Den underliggende veksten i året: lavere jo større konsernet er (kan bli negativ for de største).
  function trend(r, v) { return r.growth - cfg().sizeDrag * Math.max(0, decades(v)); }
  // Hvor mye markedssyklusen biter: mer for de store, som er mer avhengige av konjunkturene.
  function beta(v) {
    var b = cfg().beta, x = b.at1e9 + b.perDecade * Math.log(Math.max(v, 1) / 1e9) / Math.LN10;
    return Math.max(b.min, Math.min(b.max, x));
  }
  function cycleNow(state) { var mk = state.investments && state.investments.market; return mk ? Math.sin(mk.pos) : 0; }
  // Forventet vekst i året akkurat nå (uten støy): trend + syklus (+ krise).
  function growthOf(state, r, v) {
    var c = cfg(), b = beta(v);
    return trend(r, v) + b * c.cycle * cycleNow(state) + (Investments.inCrisis(state) ? b * c.crisis * 12 : 0);
  }
  function growthNow(state, id) {
    var r = rival(id);
    if (!r) return null;
    ensure(state);
    return growthOf(state, r, state.ranking.values[id]);
  }

  // Hver måned: rivalene vokser eller krymper, og plassen din oppdateres.
  function monthly(state) {
    ensure(state);
    var c = cfg(), month = Math.floor(state.day / Config.monthLength);
    c.list.forEach(function (r, i) {
      var n = Investments.dayNoise(month, 1300 + i), v = state.ranking.values[r.id];
      var change = growthOf(state, r, v) / 12 + Investments.normal(n) * c.volatility / Math.sqrt(12);
      state.ranking.values[r.id] = Math.max(r.value * c.floor, v * (1 + change));
    });
    ownedMonthly(state);   // fase 98: datterkonsernene
    stakeDividends(state);   // fase 72
    var vh = state.ranking.valueHistory || (state.ranking.valueHistory = {});
    active(state).forEach(function (r) { vh[r.id] = (vh[r.id] || []).concat([Math.round(state.ranking.values[r.id])]).slice(-24); });
    vh.you = (vh.you || []).concat([Math.round(yourValue(state))]).slice(-24);
    var before = state.ranking.rank, now = place(state);
    state.ranking.rank = now;
    state.ranking.history = state.ranking.history.concat([now]).slice(-36);
    if (now < before) {
      var passed = table(state).filter(function (r) { return !r.you && r.rank > now && r.rank <= before; });
      var names = passed.map(function (r) { return r.name; });
      var text = names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' og ' + names[names.length - 1];
      Engine.log(state, 'good', '📈 Forbi ' + text + ': nummer ' + now + ' av ' + total(state) + '.' + (now === 1 ? ' Størst av alle!' : ''));
      if (now < state.ranking.best) state.ranking.best = now;
      News.report(state, now === 1 ? 'rank_top' : 'rank_pass', { r: text }, { icon: '📈', tag: 'Rangering', tone: 'good' });
    } else if (now > before) {
      Engine.log(state, 'warn', '📉 Du har falt til nummer ' + now + ' på listen over de største konsernene.');
    }
  }

  function tick(state) {
    if (state.ranking && state.ranking.bid && !state.ranking.bid.waiting && state.day >= state.ranking.bid.due) answerBid(state);   // fase 98
    if (state.day % Config.monthLength === 0) monthly(state);
  }

  // ---------- Fase 98: kjøp hele konsernet ----------
  function tk() { return cfg().takeover; }
  function dateText(day) { return Engine.dateText(day); }
  // Prisen for resten av aksjene (det du ikke eier privat), med påslaget over verdien.
  function takeoverPrice(state, id, premium) {
    var s = stake(state, id), share = s ? s.share : 0;
    return Math.round(value(state, id) * (1 - share) * (1 + premium) / 1e6) * 1e6;
  }
  // Sjansen for at styret sier ja: påslaget, aksjene du eier (styreplass) og markedet.
  function acceptChance(state, id, premium) {
    var a = tk().accept, s = stake(state, id), share = s ? s.share : 0;
    var phase = state.investments && state.investments.market ? Investments.marketPhase(state).id : null;
    var p = a.base + a.perPremium * premium + (share >= sk().seat ? a.seat : 0) + a.stake * share + (phase ? a.phase[phase] || 0 : 0);
    return Math.max(a.min, Math.min(a.max, p));
  }
  function chanceText(p) { return p >= 0.7 ? 'god sjanse' : p >= 0.45 ? 'rundt halvparten' : 'liten sjanse'; }
  function takeoverPlan(state, id, premium) {
    ensure(state);
    var r = rival(id), t = tk(), st = state.ranking;
    if (premium === undefined) premium = t.premiums[1];
    var v = r ? value(state, id) : 0, s = r ? stake(state, id) : null, price = r ? takeoverPrice(state, id, premium) : 0;
    var you = yourValue(state), need = v * t.minShare;
    var problem = !r ? 'Ukjent konsern'
      : owns(state, id) ? 'Du eier allerede ' + r.name
      : st.bid ? (st.bid.id === id ? (st.bid.waiting ? 'Styret venter på svaret ditt' : 'Budet ditt ligger hos styret til ' + dateText(st.bid.due)) : 'Du har et bud ute på ' + rival(st.bid.id).name + ' nå')
      : st.cooldown[id] && state.day < st.cooldown[id] ? 'Styret vil ikke høre på nye bud før ' + dateText(st.cooldown[id])
      : you < need ? 'Konsernet ditt må være verdt minst ' + fmt(need) + ' (en fjerdedel av ' + r.name + ')'
      : state.money < price ? 'Mangler ' + fmt(price - state.money) + ' i kassa. Lån eller obligasjoner i Finans kan dekke resten'
      : null;
    return { id: id, premium: premium, price: price, value: v, share: s ? s.share : 0, chance: r ? acceptChance(state, id, premium) : 0,
      chanceText: chanceText(r ? acceptChance(state, id, premium) : 0), problem: problem, flagships: r ? flagshipPlan(state, r).length : 0,
      dividend: Math.round(v * t.yield / 12) };
  }
  function bid(state, id, premium) {
    var p = takeoverPlan(state, id, premium), r = rival(id);
    if (p.problem) return false;
    state.ranking.bid = { id: id, premium: premium, price: p.price, day: state.day, due: state.day + tk().days };
    Engine.inArea('konsern', function () {
      Engine.log(state, 'info', r.icon + ' Du la inn et bud på hele ' + r.name + ': ' + fmt(p.price) + ' (' + Math.round(premium * 100) + ' % over verdien). Styret svarer innen ' + dateText(state.day + tk().days) + '.');
    });
    News.add(state, state.business.name + ' legger inn bud på ' + r.name, { icon: r.icon, tag: 'Oppkjøp', tone: 'info' });
    return true;
  }
  function withdraw(state) {
    var b = state.ranking && state.ranking.bid;
    if (!b) return false;
    state.ranking.bid = null;
    Engine.inArea('konsern', function () { Engine.log(state, 'info', 'Du trakk budet på ' + rival(b.id).name + '.'); });
    return true;
  }
  function rejected(state, id, text) {
    state.ranking.bid = null;
    state.ranking.cooldown[id] = state.day + tk().cooldown;
    Engine.inArea('konsern', function () { Engine.log(state, 'warn', text); });
  }
  // Styret svarer. Egen tilfeldighet, så resten av spillet ikke endres.
  function answerBid(state) {
    var b = state.ranking.bid, r = rival(b.id), t = tk();
    if (!r || owns(state, b.id)) { state.ranking.bid = null; return; }
    var rnd = Investments.dayNoise(state.day, 9800 + cfg().list.indexOf(r)), p = acceptChance(state, b.id, b.premium);
    var x = rnd(), y = rnd();
    if (x < p) { complete(state, b.id, b.price); return; }
    if (y < t.counter) {
      var counter = takeoverPrice(state, b.id, b.premium + t.counterAdd);
      b.waiting = true;   // venter på svaret ditt (valget)
      Engine.addDecision(state, 'rival-counter', {
        title: r.name + ' kommer med motbud',
        text: r.owner + ' og styret sier nei til ' + fmt(b.price) + ', men anbefaler aksjonærene å selge for ' + fmt(counter) + '.',
        choices: [
          { id: 'accept', label: 'Godta motbudet (' + fmt(counter) + ')', hint: state.money >= counter ? 'Du får hele konsernet' : 'Du mangler ' + fmt(counter - state.money) + ' i kassa nå' },
          { id: 'walk', label: 'Trekk budet', hint: 'Du kan by igjen om ' + Math.round(t.cooldown / 30) + ' måneder' }
        ],
        data: { id: b.id, price: counter }
      });
      return;
    }
    if (y < t.counter + t.knight) {
      var knight = knightName(state, b.id), kp = Math.round(b.price * (1 + t.knightAdd) / 1e6) * 1e6, over = Math.round(kp * (1 + t.overbid) / 1e6) * 1e6;
      b.waiting = true;
      News.add(state, knight + ' kommer ' + r.name + ' til unnsetning med et høyere bud', { icon: '🛡️', tag: 'Oppkjøp', tone: 'bad' });
      Engine.addDecision(state, 'rival-knight', {
        title: 'Hvit ridder for ' + r.name,
        text: 'Styret i ' + r.name + ' har fått ' + knight + ' til å by ' + fmt(kp) + ' for å holde deg ute.',
        choices: [
          { id: 'over', label: 'By over (' + fmt(over) + ')', hint: state.money >= over ? 'Du får hele konsernet' : 'Du mangler ' + fmt(over - state.money) + ' i kassa nå' },
          { id: 'walk', label: 'La dem få det', hint: r.name + ' blir større med ny eier i ryggen' }
        ],
        data: { id: b.id, price: over, knight: knight }
      });
      return;
    }
    rejected(state, b.id, r.icon + ' Styret i ' + r.name + ' sa nei til budet på ' + fmt(b.price) + '. Du kan by igjen etter ' + dateText(state.day + t.cooldown) + '.');
  }
  // Den hvite ridderen er en annen rival (den største som ikke er deg eller målet), ellers et fond.
  function knightName(state, id) {
    var others = active(state).filter(function (r) { return r.id !== id; }).sort(function (a, b) { return state.ranking.values[b.id] - state.ranking.values[a.id]; });
    return others.length ? others[0].name : 'Et utenlandsk pensjonsfond';
  }
  function resolveCounter(state, choice, data) {
    var r = rival(data.id);
    if (choice === 'accept') {
      if (state.money >= data.price) { complete(state, data.id, data.price); return; }
      rejected(state, data.id, 'Du hadde ikke ' + fmt(data.price) + ' i kassa, så budet på ' + r.name + ' falt.');
      return;
    }
    rejected(state, data.id, 'Du trakk budet på ' + r.name + ' etter motbudet.');
  }
  function resolveKnight(state, choice, data) {
    var r = rival(data.id);
    if (choice === 'over') {
      if (state.money >= data.price) { complete(state, data.id, data.price); return; }
      rejected(state, data.id, 'Du hadde ikke ' + fmt(data.price) + ' i kassa, og ' + data.knight + ' fikk ' + r.name + '.');
    } else rejected(state, data.id, data.knight + ' står bak ' + r.name + ' nå. Du kan by igjen senere.');
    state.ranking.values[data.id] *= 1 + tk().knightLift;   // ny eier i ryggen
  }

  // Selskapene du får med: rivalens bransjer i landene deres, på et nivå etter størrelsen.
  function flagshipPlan(state, r) {
    var t = tk(), v = value(state, r.id), out = [];
    var level = Math.max(t.level.min, Math.min(t.level.max, Math.round(t.level.min + 4 * Math.log(Math.max(v, 1) / 1e10) / Math.LN10)));
    var markets = (r.markets && r.markets.length ? r.markets : [r.home || 'norge']);
    (r.sectors || []).forEach(function (sec, i) {
      markets.forEach(function (m, j) {
        if (Config.sectors[sec] && World.market(m)) out.push({ sector: sec, market: m, level: level, order: i + j * 10 });
      });
    });
    return out.sort(function (a, b) { return a.order - b.order; }).slice(0, t.flagships);
  }
  function complete(state, id, price) {
    var r = rival(id), v = value(state, id), s = stake(state, id), before = place(state);
    state.money -= price;
    state.ranking.bid = null;
    state.ranking.owned[id] = { day: state.day, price: price, value: Math.round(v), dividends: 0 };
    var subs = [];
    Engine.inArea('konsern', function () {
      if (s) {
        Engine.log(state, 'info', 'Aksjene du eide i ' + r.name + ' (' + pctText(s.share) + ') ble en del av oppkjøpet.');
        delete stakes(state)[id];
      }
      var rnd = Investments.dayNoise(state.day, 9900);
      flagshipPlan(state, r).forEach(function (f) {
        var city = Group.nextCity(state, f.market);
        subs.push(Group.addSubsidiary(state, { name: r.name.split(' ')[0] + ' ' + Config.sectors[f.sector].label + ' ' + city, sector: f.sector, market: f.market,
          city: city, level: f.level, director: Group.makeDirector(state, rnd), reputation: 70, acquired: true }));
      });
      state.stats.acquisitions += subs.length;
      Engine.log(state, 'good', r.icon + ' Oppkjøp! Konsernet eier nå hele ' + r.name + ' (' + fmt(price) + ')' +
        (subs.length ? ', med ' + subs.length + (subs.length === 1 ? ' datterselskap' : ' datterselskaper') + ' og ledere som fulgte med.' : '.'));
    });
    Records.deal(state, price, r.name);
    var now = place(state);
    state.ranking.rank = now;
    if (now < state.ranking.best) state.ranking.best = now;
    // Tidslinjen gir også overskriften i avisen
    Timeline.add(state, r.icon, 'Kjøpte hele ' + r.name + ' for ' + fmt(price) + (now < before ? ' og gikk opp til nummer ' + now + ' på rangeringen' : '') + '.', { key: 'rival-' + id, big: true });
    return true;
  }
  // Datterkonsernene: verdien følger samme modell som før, og de betaler utbytte til konsernet hver måned.
  function ownedMonthly(state) {
    var o = state.ranking.owned, c = cfg(), month = Math.floor(state.day / Config.monthLength);
    Object.keys(o).forEach(function (id) {
      var r = rival(id), x = o[id];
      if (!r) return;
      var n = Investments.dayNoise(month, 1300 + c.list.indexOf(r));
      x.value = Math.max(r.value * c.floor, Math.round(x.value * (1 + growthOf(state, r, x.value) / 12 + Investments.normal(n) * c.volatility / Math.sqrt(12))));
      state.ranking.values[id] = x.value;
      var d = Math.round(x.value * tk().yield / 12);
      x.dividends += d;
      Engine.addIncome(state, d, 'datterselskaper');
      state.month.subRevenue = (state.month.subRevenue || 0) + d;
      state.month.subNet = (state.month.subNet || 0) + d;
    });
  }
  function ownedValue(state) {
    var o = state.ranking && state.ranking.owned;
    if (!o) return 0;
    return Object.keys(o).reduce(function (t, id) { return t + o[id].value; }, 0);
  }
  function ownedList(state) {
    var o = (state.ranking && state.ranking.owned) || {};
    return Object.keys(o).map(function (id) { var r = rival(id); return Object.assign({ id: id, name: r.name, icon: r.icon, owner: r.owner, monthly: Math.round(o[id].value * tk().yield / 12) }, o[id]); });
  }

  return { newState: newState, ensure: ensure, yourValue: yourValue, table: table, place: place, next: next, total: total, monthly: monthly, tick: tick,
    yourGrowth: yourGrowth, profile: profile, GROWTH_CAP: GROWTH_CAP, trend: trend, beta: beta, growthNow: growthNow,
    owns: owns, active: active, takeoverPlan: takeoverPlan, bid: bid, withdraw: withdraw, resolveCounter: resolveCounter, resolveKnight: resolveKnight,
    ownedValue: ownedValue, ownedList: ownedList, acceptChance: acceptChance, flagshipPlan: flagshipPlan, complete: complete,
    stake: stake, stakeValue: stakeValue, stakesValue: stakesValue, buyPlan: buyPlan, maxBuy: maxBuy, buyStake: buyStake, sellStake: sellStake, stakeGain: stakeGain, rival: rival };
})();
