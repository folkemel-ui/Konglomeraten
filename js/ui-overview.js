// Oversikt-fanen (fase 15): kassa, resultat og verdi, de viktigste tingene å gjøre, og ett tall fra hver fane.
// Innholdet regnes ut i Advisor (todo, tabFigures); her tegnes det bare.
var UIOverview = (function () {
  var K = UIKit, $ = K.$, h = K.h, short = K.short;
  var SIGN = { bad: '▼', warn: '!', good: '▲' };
  var todoKey = null, tabsKey = null;

  function init() {
    $('ov-todo').addEventListener('click', function (e) {
      var b = e.target.closest('[data-ov-tab]');
      if (b) UI.goTo(b.dataset.ovTab, b.dataset.ovFocus || '');
    });
    $('ov-goal').addEventListener('click', function (e) {   // fase 109
      var b = e.target.closest('[data-ov-tab]');
      if (b) UI.goTo(b.dataset.ovTab, b.dataset.ovFocus || '');
    });
    $('ov-map').addEventListener('click', function () { UI.showTab('konsern'); });
    $('ov-space').addEventListener('click', function () { UI.goTo('konsern', 'space-scene'); });   // fase 37
    $('ov-tabs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-ov-goto]');
      if (b) UI.showTab(b.dataset.ovGoto);
    });
  }

  function signed(n) { return (n >= 0 ? '+' : '−') + short(Math.abs(n)); }

  function monthName(day) { return Config.monthNames[Engine.calendar(day).month]; }

  // Fase 49: de første dagene i måneden viser kassa hvordan forrige måned gikk (ikke «▲ +0 kr» i grønt).
  var FRESH_DAYS = 3;
  function cashNote(state) {
    var mh = state.monthHistory, last = mh[mh.length - 1];
    var delta = state.money - state.month.startCash;
    if (Engine.calendar(state.day).dayOfMonth <= FRESH_DAYS && last) {
      var c = last.cashChange || 0;
      return { note: (c > 0 ? '▲ ' : c < 0 ? '▼ ' : '▬ ') + signed(c) + ' i ' + K.monthShort(last.endDay), noteCls: c > 0 ? 'good' : c < 0 ? 'bad' : 'muted' };
    }
    // «i feb.» i stedet for «denne måneden»: kortere, så teksten står på én linje på mobil
    var now = 'i ' + K.monthShort(state.day);
    if (Math.abs(delta) < 1) return { note: '▬ uendret ' + now, noteCls: 'muted' };
    return { note: (delta > 0 ? '▲ ' : '▼ ') + signed(delta) + ' ' + now, noteCls: delta > 0 ? 'good' : 'bad' };
  }

  function renderKpis(state) {
    // Fase 25: kortene oppdateres på stedet – tallene teller og blinker, og minigrafen viser de siste 12 månedene.
    var box = $('ov-kpis');
    var hist = K.history;
    var mh = state.monthHistory;
    var list = [Object.assign({ key: 'cash', label: 'Kassa', raw: state.money, format: short, spark: hist(state, 'cash'),
      title: 'Kassa: ' + Engine.formatMoney(state.money) }, cashNote(state))];
    var prev = mh.length > 1 ? mh[mh.length - 2] : null;
    var p = state.lastMonthProfit;
    var tr = K.trend(p, prev ? prev.profit : null), note = '';
    // Fase 49: hvor mye bedre eller dårligere enn måneden før, og hvilken måned det er
    if (prev) {
      var prevName = K.monthShort(prev.endDay);
      note = tr.cls === 'muted' ? 'som ' + prevName : tr.sign + ' ' + short(Math.abs(p - prev.profit)) + ' mot ' + prevName;
    }
    list.push({ key: 'profit', label: 'Resultat ' + (state.day > Config.monthLength ? K.monthShort(state.day - Config.monthLength) : 'forrige måned'),
      raw: p, format: signed, cls: p >= 0 ? 'good' : 'bad', spark: hist(state, 'profit'),
      note: note, noteCls: tr.cls, title: 'Inntekter minus kostnader forrige måned: ' + Engine.formatMoney(p) +
        (prev ? ' (' + monthName(prev.endDay) + ': ' + Engine.formatMoney(prev.profit) + ')' : '') });
    var val = Engine.valuation(state);
    list.push({ key: 'value', label: 'Selskapets verdi', raw: val, format: short, spark: hist(state, 'valuation'),
      note: state.subsidiaries.length ? state.subsidiaries.length + ' datterselskaper' : '', title: 'Verdi: ' + Engine.formatMoney(val) });
    if (UI.isUnlocked(state, 'privat')) {
      // Fase 18: investeringene og markedet under den private formuen
      var invd = Investments.value(state), ph = Investments.marketPhase(state);
      list.push({ key: 'wealth', label: 'Privat formue', raw: state.personalWealth + invd, format: short, spark: hist(state, 'netWorth'),
        note: invd ? 'investert ' + short(invd) + ' · ' + ph.icon + ' ' + ph.label.toLowerCase() : 'markedet: ' + ph.label.toLowerCase(),
        noteCls: invd ? (Investments.gainThisYear(state) >= 0 ? 'good' : 'bad') : 'muted',
        title: 'Privat formue: ' + Engine.formatMoney(state.personalWealth + invd) });
    }
    else list.push({ key: 'staff', label: 'Ansatte i alt', value: Engine.num(Group.employeeCount(state)), spark: hist(state, 'employees') });
    K.kpiCards(box, list);
  }

  function renderTodo(state) {
    var list = Advisor.todo(state, 3);
    var key = JSON.stringify(list);
    if (key === todoKey) return;
    todoKey = key;
    var box = $('ov-todo');
    box.innerHTML = '';
    if (!list.length) {
      box.appendChild(h('p', { class: 'ov-todo-empty', text: '▬ Ingenting haster. Stø kurs, fortsett slik!' }));
      return;
    }
    list.forEach(function (it) {
      var a = it.action;
      box.appendChild(h('div', { class: 'channel' + (it.tone === 'good' ? '' : ' tone-' + it.tone) }, [
        h('strong', { class: 'with-icon' }, [
          h('span', { class: 'ov-sign ' + it.tone, 'aria-hidden': 'true', text: SIGN[it.tone] || '▬' }),
          h('span', { text: it.tone === 'bad' ? 'Haster' : it.tone === 'warn' ? 'Bør fikses' : 'Mulighet' })
        ]),
        a ? h('button', { class: 'small', 'data-ov-tab': a.tab, 'data-ov-focus': a.focus || '', text: a.label + ' →' }) : h('span'),
        h('p', { text: it.text })
      ]));
    });
  }

  function renderTabs(state) {
    // Rådet står allerede i «Gjør nå»? Da viser fanelisten bare tegnet, ikke teksten en gang til.
    // Fase 49: samme emne (topic) teller, ikke bare samme tekst.
    var todo = Advisor.todo(state, 3);
    var same = function (f) {
      return todo.some(function (it) { return it.text === f.hint || (f.topic && it.topic === f.topic); });
    };
    var figs = Advisor.tabFigures(state).map(function (f) {
      return f.hint && same(f) ? Object.assign({}, f, { hint: '', shownAbove: true }) : f;
    });
    // Fase 49: på mobil står fanene i menyen nederst – kortet viser bare rutene med «!» (og skjules uten).
    $('ov-tabs-card').classList.toggle('calm', !figs.some(function (f) { return f.tone !== 'neutral'; }));
    var key = JSON.stringify(figs);
    if (key === tabsKey) return;
    tabsKey = key;
    var box = $('ov-tabs');
    box.innerHTML = '';
    figs.forEach(function (f) {
      // Områdefargen hentes fra faneknappen, så den bare er definert ett sted (style.css).
      var btn = document.querySelector('[data-tab-button="' + f.tab + '"]');
      var area = btn ? getComputedStyle(btn).getPropertyValue('--area') : '';
      var sign = SIGN[f.tone];
      box.appendChild(h('button', { class: 'ov-tab tone-' + f.tone, 'data-ov-goto': f.tab, style: area ? '--area:' + area : '',
        'aria-label': f.label + ': ' + f.value + (f.hint ? '. ' + f.hint : '') }, [
        h('svg', { class: 'icon', 'aria-hidden': 'true' }),
        h('span', { class: 'ov-label', text: f.label }),
        sign ? h('span', { class: 'ov-sign', 'aria-hidden': 'true', text: sign }) : h('span'),
        h('span', { class: 'ov-value', text: f.value }),
        f.hint ? h('span', { class: 'ov-hint', text: f.hint }) : null
      ]));
      // SVG-ikonet må lages med riktig navnerom
      var svg = box.lastChild.querySelector('svg');
      var real = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      real.setAttribute('class', 'icon');
      real.setAttribute('aria-hidden', 'true');
      var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#i-' + f.tab);
      real.appendChild(use);
      svg.replaceWith(real);
    });
  }

  function render(state) {
    renderKpis(state);
    UIPins.renderPinned(state);   // fase 96: tallene du har festet
    renderTodo(state);
    renderGoal(state);
    renderTabs(state);
    renderNews(state);
    renderMap(state);
    renderSpace(state);
    // Fase 49: kartet står under «Gjør nå», så avisen får hele bredden – med mindre romselskapet står ved siden av.
    $('ov-news-card').classList.toggle('wide', $('ov-space-card').hidden);
  }

  // Fase 109: hvor mye kassa har vokst siste år, hvor mange års resultat den er, og de store målene.
  var goalKey = null;
  function renderGoal(state) {
    var card = $('ov-goal-card'), show = Endgame.show(state) && UI.isUnlocked(state, 'konsern');
    card.hidden = !show;
    if (!show) { goalKey = null; return; }
    var g = Endgame.cashGrowth(state), years = Endgame.cashYears(state), list = Endgame.goals(state), next = Endgame.next(state);
    var key = Math.round(state.money / 1e8) + ':' + (g ? Math.round(g.change / 1e8) : '') + ':' + (years ? Math.floor(years) : '') + ':' +
      list.map(function (x) { return x.id + x.can + Math.round((x.cost || 0) / 1e6); }).join('|');
    if (key === goalKey) return;
    goalKey = key;
    var box = $('ov-goal');
    box.innerHTML = '';
    var grow = g ? (g.change >= 0 ? '▲ ' : '▼ ') + signed(g.change) + (g.months >= 12 ? ' siste år' : ' siste ' + g.months + ' mnd') +
      (g.pct !== null ? ' (' + (g.pct >= 0 ? '+' : '−') + Math.abs(Math.round(g.pct * 100)) + ' %)' : '') : '';
    box.appendChild(h('div', { class: 'ov-goal-cash' }, [
      h('span', { class: 'ov-goal-big', text: short(state.money) }),
      grow ? h('span', { id: 'ov-goal-growth', class: g.change >= 0 ? 'good' : 'bad', text: grow }) : null
    ]));
    var idle = Endgame.idle(state);
    if (years !== null) box.appendChild(h('p', { class: 'small ' + (idle ? 'warn' : 'muted'), id: 'ov-goal-years',
      text: years >= 1 ? 'Det er ' + Math.floor(years) + ' års resultat' + (idle ? '. Pengene ligger stille.' : '.') : 'Det er ' + Math.max(1, Math.round(years * 12)) + ' måneders resultat.' }));
    if (!next) return;
    box.appendChild(h('div', { class: 'channel ov-goal-next', id: 'ov-goal-next' }, [
      h('strong', { class: 'with-icon' }, [K.icon(next.icon), h('span', { text: 'Neste store mål: ' + next.title })]),
      h('button', { class: 'small', 'data-ov-tab': next.tab, 'data-ov-focus': next.focus, text: next.go + ' →' }),
      h('p', { text: next.text })
    ]));
    var rest = list.filter(function (x) { return x.id !== next.id; });
    if (rest.length) box.appendChild(h('ul', { class: 'ov-goal-list' }, rest.map(function (x) {
      return h('li', { class: x.can ? '' : 'muted' }, [
        h('button', { type: 'button', class: 'link-button', 'data-ov-tab': x.tab, 'data-ov-focus': x.focus }, [K.titled(x.title, x.icon)]),
        h('span', { class: 'ov-goal-cost', text: x.cost ? short(x.cost) : '' })
      ]);
    })));
  }

  // Fase 37: et lite bilde av raketten når den står klar på rampa eller snart er ferdig bygget.
  var spaceKey = null;
  function renderSpace(state) {
    var card = $('ov-space-card'), note = UISpace.overviewNote(state);
    card.hidden = !note;
    if (!note) { spaceKey = null; return; }
    var key = note.vid + note.text;
    if (key === spaceKey) return;
    spaceKey = key;
    var box = $('ov-space');
    box.innerHTML = '';
    box.appendChild(UISpace.rocketPicture(note.vid, { small: true, flame: note.ready ? 'idle' : null }));
    box.appendChild(h('span', { class: 'ov-space-text ' + (note.ready ? 'good' : 'warn'), text: note.text }));
    box.appendChild(h('span', { class: 'muted small', text: note.ready ? 'Trykk for å skyte opp' : 'Trykk for å se romselskapet' }));
  }

  // Fase 28: lite verdenskart med landene du er i, og de viktigste tallene. Et trykk går til Konsern.
  function renderMap(state) {
    var card = $('ov-map-card');
    var show = state.subsidiaries.length > 0 && UI.isUnlocked(state, 'konsern');
    card.hidden = !show;
    // Fase 49: fanelisten går over to rader, så kartet fyller plassen under «Gjør nå».
    $('ov-tabs-card').classList.toggle('tall', show);
    if (!show) return;
    UIGroup.miniMap($('ov-map'), state);
    var counts = World.marketCounts(state), lands = Object.keys(counts).filter(function (id) { return id !== 'norge'; }).length;
    var profit = state.subsidiaries.reduce(function (a, s) { return a + (s.lastMonthProfit || 0); }, 0);
    var text = lands + (lands === 1 ? ' land' : ' land') + ' utenfor Norge · ' + state.subsidiaries.length +
      (state.subsidiaries.length === 1 ? ' selskap' : ' selskaper') + ' · ' + (profit >= 0 ? '+' : '−') + short(Math.abs(profit)) + ' forrige mnd';
    var fig = $('ov-map-figures');
    if (fig.textContent !== text) { fig.textContent = text; fig.className = 'ov-map-figures ' + (profit >= 0 ? 'good' : 'bad'); }
  }

  // Fase 24: avisen. Hovedsaken stort, resten som en liste. Tegnes bare på nytt når det kommer nyheter.
  var newsKey = null;
  function renderNews(state) {
    var list = News.list(state);
    var key = list.length + ':' + (list[0] ? list[0].day + list[0].head : '');
    if (key === newsKey) return;
    newsKey = key;
    var box = $('ov-news'), f = News.front(state, 15);
    var wasOpen = !!box.querySelector('details.more[open]');
    box.innerHTML = '';
    var date = function (d) { var c = Engine.calendar(d); return c.dayOfMonth + '. ' + Config.monthNames[c.month] + ' år ' + c.year; };
    // Fase 86: avishode som på en ekte avis – navnet, dato, nummer og hvem den skriver for.
    var cal = Engine.calendar(state.day);
    box.appendChild(h('header', { class: 'paper-mast' }, [
      h('div', { class: 'paper-ears' }, [
        h('span', { text: 'Lokalavis for ' + News.street(state) + ' og omegn' }),
        h('span', { text: 'Nr. ' + Engine.num(state.day) })
      ]),
      h('div', { class: 'paper-name', text: Config.news.name }),
      h('div', { class: 'paper-dateline' }, [
        h('span', { text: cal.weekday.charAt(0).toUpperCase() + cal.weekday.slice(1) + ' ' + date(state.day) }),
        h('span', { class: 'paper-motto', text: 'Næringsliv · Byen · Verden' })
      ])
    ]));
    box.appendChild(h('article', { class: 'paper-lead tone-' + f.lead.tone }, [
      h('span', { class: 'paper-tag', text: f.lead.tag }),
      h('h3', { text: f.lead.head }),
      h('span', { class: 'paper-by', text: date(f.lead.day) })
    ]));
    if (!f.rest.length) return;
    var item = function (n) {
      return h('li', { class: 'tone-' + n.tone }, [
        h('span', { class: 'paper-tag', text: n.tag }),
        h('span', { class: 'paper-head-line', text: n.head }),
        h('span', { class: 'when', text: date(n.day) })
      ]);
    };
    // Fase 34: hovedsaken og de tre siste; resten bak «Hele avisen».
    box.appendChild(h('ul', { class: 'paper-list' }, f.rest.slice(0, 3).map(item)));
    if (f.rest.length > 3) {
      var more = h('details', { class: 'more paper-more' }, [
        h('summary', { text: 'Hele avisen (' + (f.rest.length - 3) + ' saker til)' }),
        h('ul', { class: 'paper-list' }, f.rest.slice(3).map(item))
      ]);
      if (wasOpen) more.open = true;
      box.appendChild(more);
    }
  }

  return { init: init, render: render };
})();
