// Drift-fanen: statusfelt, bedriften (pris, produksjon, balanse), i går, timer, kontantstrøm og graf.
var UIDrift = (function () {
  var K = UIKit, $ = K.$, h = K.h, fmt = K.fmt, short = K.short, trend = K.trend, round1 = K.round1;
  var setList = K.setList, bar = K.bar, stars = K.stars, pct = K.pct;
  var lineChart = K.lineChart, monthChart = K.monthChart;
  var el = {}, handlers = {}, lastState = null;
  function isUnlocked(state, tab) { return UI.isUnlocked(state, tab); }
  function showTab(tab) { UI.showTab(tab); }
  function grab(ids) { ids.forEach(function (id) { el[id] = $(id); }); }
  var chartMode = 'cash';
  var chartGeom = null;   // { points, tip(i) → tekst } fra siste tegning
  var chartMouse = null;  // siste musehendelse over grafen

  function init(hd) {
    handlers = hd;
    grab(['biz-name', 'biz-industry', 'price', 'price-label', 'price-hint', 'production', 'production-label',
      'facts', 'today', 'hours', 'hours-total', 'cashflow', 'cash-summary', 'chart', 'garage-tag', 'hours-intro',
      'growth', 'growth-intro', 'franchise', 'franchise-card', 'franchise-summary', 'outlet-stats']);
    // Fase 68: tall per sted – flytt eller legg ned
    el['outlet-stats'].addEventListener('click', function (e) {
      var b = e.target.closest('[data-outlet]');
      if (!b || b.disabled) return;
      var i = Number(b.dataset.index);
      if (b.dataset.outlet === 'close') {
        UIKit.ask('Legge ned ' + b.dataset.name + '? Husleia (' + b.dataset.rent + '/mnd) forsvinner, men kundene derfra også. Du får ingen penger igjen for stedet.',
          { title: 'Legg ned utsalgssted', ok: 'Legg ned', danger: true }, function () { handlers.closeOutlet(i); });
      }
      if (b.dataset.outlet === 'move') {
        var sel = el['outlet-stats'].querySelector('[data-move-to="' + i + '"]');
        if (sel && sel.value) handlers.moveOutlet(i, sel.value);
      }
    });
    el.growth.addEventListener('click', function (e) {
      var b = e.target.closest('[data-growth]');
      if (!b) return;
      if (b.dataset.growth === 'outlet') handlers.openOutlet(outletLoc);
      if (b.dataset.growth === 'loc') { outletLoc = b.dataset.loc; if (lastState) { growthKey = null; renderGrowth(lastState, Engine.industry(lastState), lastState.business); } }
      if (b.dataset.growth === 'premises') handlers.upgradePremises();
      if (b.dataset.growth === 'manager-hire') handlers.hireManager();
      if (b.dataset.growth === 'manager-fire') handlers.fireManager();   // kan angres (fase 25)
    });
    el.franchise.addEventListener('click', function (e) {
      var b = e.target.closest('[data-franchise]');
      if (!b) return;
      if (b.dataset.franchise === 'sell') handlers.sellFranchise(Number(b.dataset.n));   // fase 77: søker n
      if (b.dataset.franchise === 'course') handlers.franchiseCourse(Number(b.dataset.id));
      if (b.dataset.franchise === 'inspect') handlers.franchiseInspect(Number(b.dataset.id));
      // Fase 68: retten til et helt land
      if (b.dataset.franchise === 'abroad') {
        var ms = el.franchise.querySelector('#abroad-market'), mid = ms && ms.value;
        if (!mid || !lastState) return;
        var pl = Franchise.abroadPlan(lastState, mid);
        UIKit.ask('Selge retten til å drive ' + lastState.business.name + ' i ' + World.market(mid).name + ' for ' + fmt(pl.fee) + '? Du får ' +
          Math.round(Config.franchise.abroad.royalty * 100) + ' % av omsetningen der, ca. ' + fmt(pl.monthly) + '/mnd med en middels franchisetaker. ' +
          'Hvor flink franchisetakeren er, vet du først når de er i gang. En svak en kan skade omdømmet ditt.',
          { title: 'Franchise i utlandet', ok: 'Selg retten' }, function () { handlers.sellAbroad(mid); });
      }
      if (b.dataset.franchise === 'end-abroad') {
        UIKit.ask('Kjøpe tilbake retten i ' + b.dataset.name + '? Det koster ' + b.dataset.value + '.',
          { title: 'Kjøp tilbake', ok: 'Kjøp tilbake', danger: true }, function () { handlers.endAbroad(Number(b.dataset.id)); });
      }
      if (b.dataset.franchise === 'end') {
        UIKit.ask('Si opp franchiseavtalen i ' + b.dataset.name + '? Det koster ' + b.dataset.value + ' å komme ut av den.',
          { title: 'Si opp franchise', ok: 'Si opp', danger: true }, function () { handlers.endFranchise(Number(b.dataset.id)); });
      }
    });
    el.chart.addEventListener('mousemove', chartHover);
    el.chart.addEventListener('pointerdown', chartHover);   // trykk på mobil viser verdien
    el.chart.addEventListener('mouseleave', chartLeave);
    $('chart-modes').addEventListener('click', function (e) {
      var b = e.target.closest('[data-chart]');
      if (!b) return;
      chartMode = b.dataset.chart;
      if (lastState) drawChart(lastState);
    });
    document.querySelectorAll('[data-step]').forEach(function (btn) {
      btn.addEventListener('click', function () { handlers.step(btn.dataset.step, Number(btn.dataset.delta)); });
    });
    el.price.addEventListener('change', function () { handlers.setPrice(Number(el.price.value)); });
    el.production.addEventListener('change', function () { handlers.setProduction(Number(el.production.value)); });
    // Fase 25: glidere for grove endringer, knappene for finjustering.
    $('price-range').addEventListener('input', function (e) { el.price.value = e.target.value; handlers.setPrice(Number(e.target.value)); });
    $('production-range').addEventListener('input', function (e) { el.production.value = e.target.value; handlers.setProduction(Number(e.target.value)); });
    el.hours.addEventListener('input', function (e) {
      var r = e.target.closest('[data-hours-range]');
      if (r && lastState) handlers.stepHours(r.dataset.hoursRange, Number(r.value) - lastState.hours[r.dataset.hoursRange]);
    });
    $('auto-production').addEventListener('change', function () { handlers.setAutoProduction($('auto-production').checked); });
    el.hours.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hours]');
      if (b) handlers.stepHours(b.dataset.hours, Number(b.dataset.delta));
    });
    el['hours-total'].addEventListener('click', function (e) {   // fase 114: til selskapene du leder, eller samfunnsrollene
      var g = e.target.closest('[data-hours-go]');
      if (g) UI.goTo(g.dataset.hoursGo, g.dataset.hoursFocus);
    });
    $('prod-hours').addEventListener('click', function (e) {
      var b = e.target.closest('[data-hours]');
      if (b) handlers.stepHours(b.dataset.hours, Number(b.dataset.delta));
      if (e.target.closest('[data-goto-hours]')) UI.goTo('drift', 'hours-row-production');
    });
    el.cashflow.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pay]');
      if (b) handlers.payBill(Number(b.dataset.pay));
      if (e.target.closest('[data-pay-overdue]')) handlers.payOverdue();
      if (e.target.closest('[data-flow-all]')) { flowAll = !flowAll; renderCashflow(lastState); }
    });
  }

  function render(state) {
    lastState = state;
    var b = Engine.industry(state);
    var biz = state.business;
    renderStatus(state);
    renderBusiness(state, b, biz);
    renderToday(state, b);
    renderHours(state, b);
    renderCashflow(state);
    renderGrowth(state, b, biz);
    renderFranchise(state, b);
    drawChart(state);
  }

  // Vekst hjemme: flere utsalgssteder og større lokale.
  var growthKey = null, outletLoc = 'nabolag';
  // Fase 22: «3 kaffebarer (1 i sentrum, 1 i forstad)»
  function outletText(state, b, biz) {
    var count = {};
    Engine.outletList(state).forEach(function (id) { if (id !== 'nabolag') count[id] = (count[id] || 0) + 1; });
    var parts = Config.growth.locations.filter(function (l) { return count[l.id]; }).map(function (l) { return count[l.id] + ' i ' + l.label.toLowerCase(); });
    return biz.outlets + ' ' + b.outletLabel + (biz.outlets > 1 ? 'er' : '') + (parts.length ? ' (' + parts.join(', ') + ')' : '');
  }
  function renderGrowth(state, b, biz) {
    var prem = Engine.premises(state), next = Engine.nextPremises(state);
    var loc = Engine.location(outletLoc), locCost = Engine.outletCost(state, loc.id);
    el['growth-intro'].textContent = outletText(state, b, biz) + ' · ' + prem.label +
      ' · husleie ' + fmt(Engine.monthlyRent(state)) + '/mnd';
    el['growth-intro'].textContent += ' · plass til ' + Engine.salesRoom(state) + ' salgstimer og ' + Engine.productionRoom(state) +
      ' produksjonstimer (bruker ' + Math.round(Engine.totalHours(state, 'sales')) + ' og ' + Math.round(Engine.totalHours(state, 'production')) + ')';
    // Knappene bygges bare på nytt når noe endres – ellers kan et klikk forsvinne mens spillet går.
    var mgrNow = Manager.get(state);
    var key = [state.industry, biz.outlets, outletLoc, prem.label, next ? next.cost : '', state.money >= locCost, next ? state.money >= next.cost : '',
      mgrNow ? JSON.stringify(mgrNow) : '', Manager.salary(state), !Manager.problem(state, 'hire'), isUnlocked(state, 'ansatte'),
      state.monthHistory.length, (biz.outletList || []).join(','), Math.round(state.money / 1e4)].join('|');   // fase 68: tall per sted
    if (key === growthKey) return;
    growthKey = key;
    el.growth.innerHTML = '';
    var full = biz.outlets >= Config.growth.maxOutlets;
    var ob = full ? h('span', { class: 'muted small', text: 'Fullt' })
      : h('button', { class: 'small primary', 'data-growth': 'outlet', 'aria-label': (b.outletNew || 'Ny ' + b.outletLabel) + ' i ' + loc.label.toLowerCase() + ' for ' + fmt(locCost), text: fmt(locCost) });
    if (!full && state.money < locCost) ob.disabled = true;
    var extras = [];
    if (loc.weekend !== 1) extras.push((loc.weekend > 1 ? 'flere' : 'færre') + ' i helgene');
    if (loc.december > 1) extras.push('travelt i desember');
    el.growth.appendChild(h('div', { class: 'channel' }, [
      h('strong', { text: b.outletNew || 'Ny ' + b.outletLabel }), ob,
      h('div', { class: 'segmented loc-picker', role: 'group', 'aria-label': 'Beliggenhet' }, Config.growth.locations.map(function (l) {
        return h('button', { 'data-growth': 'loc', 'data-loc': l.id, 'aria-pressed': String(l.id === loc.id), title: l.text, text: l.icon + ' ' + l.label });
      })),
      h('span', { class: 'meta', text: '+' + Math.round(Config.growth.outletDemand * loc.demand * 100) + ' % kunder' + (extras.length ? ' (' + extras.join(', ') + ')' : '') +
        ' · +' + fmt(Math.round(b.outletRent * loc.rent)) + ' husleie/mnd · +' + Config.growth.salesHoursPerOutlet + ' salgstimer · mer papirarbeid. ' + loc.text })
    ]));
    if (next) {
      var pb = h('button', { class: 'small', 'data-growth': 'premises', text: fmt(next.cost) });
      if (state.money < next.cost) pb.disabled = true;
      el.growth.appendChild(h('div', { class: 'channel' }, [
        h('strong', { text: next.label }), pb,
        h('span', { class: 'meta', text: '+' + Math.round((next.productivity / prem.productivity - 1) * 100) +
          ' % produksjon · plass til ' + next.maxHours + ' produksjonstimer · husleie ×' + next.rentMult })
      ]));
    }
    renderOutletStats(state, b);
    var m = Manager.get(state);
    if (m) {
      el.growth.appendChild(h('div', { class: 'channel running' }, [
        UIKit.titled('Daglig leder: ' + m.name, '👔'),
        UIKit.moreMenu('manager', [h('button', { class: 'small secondary danger', 'data-growth': 'manager-fire', 'data-name': m.name, text: 'Si opp' })]),
        h('span', { class: 'meta', text: fmt(Manager.salary(state)) + '/mnd · styrer pris, produksjon og innkjøp · jobber ' +
          m.hours.production + ' t produksjon, ' + m.hours.sales + ' t salg og ' + m.hours.admin + ' t administrasjon' }),
        managerTrial(state)
      ]));
    } else if (isUnlocked(state, 'ansatte')) {
      var mb = h('button', { class: 'small', 'data-growth': 'manager-hire', text: fmt(Manager.salary(state)) + '/mnd' });
      if (Manager.problem(state, 'hire')) mb.disabled = true;
      el.growth.appendChild(h('div', { class: 'channel' }, [
        UIKit.titled('Daglig leder', '👔'), mb,
        h('span', { class: 'meta', text: 'Styrer pris, produksjon og innkjøp, og jobber ' + Config.manager.hours +
          ' timer om dagen der det trengs. Dine egne timer blir frigjort til konsernet og familien.' })
      ]));
    }
  }

  // Fase 80: hva lederen prøver med prisen nå, siste lærdom, og prisene den husker.
  var mgrMemOpen = false;   // visningsvalg: listen holdes åpen når kortet tegnes på nytt
  function managerTrial(state) {
    var st = Manager.trialStatus(state);
    if (!st) return null;
    var kids = [h('span', { class: 'mgr-now', id: 'mgr-trial-now', text: '🧪 ' + st.now })];
    if (st.lesson) kids.push(h('span', { class: 'mgr-lesson' + (st.lesson.kept ? ' good' : ''), id: 'mgr-lesson',
      text: '💡 ' + st.lesson.text + ' (' + Engine.dateText(st.lesson.day, true) + ')' }));
    if (st.memory.length >= 2) {
      var best = st.memory.reduce(function (b, x) { return x.profit > b.profit ? x : b; });
      var det = h('details', { class: 'more mgr-memory', id: 'mgr-memory' }, [
        h('summary', { text: 'Det lederen har lært om prisen (' + st.memory.length + ' priser)' }),
        h('table', { class: 'outlet-table' }, [
          h('thead', null, [h('tr', null, ['Pris', 'Kunder/dag', 'Fortjeneste/dag', 'Målt'].map(function (x) { return h('th', { text: x }); }))]),
          h('tbody', null, st.memory.map(function (x) {
            return h('tr', { class: x === best ? 'best' : '' }, [
              h('td', { text: Engine.num(x.price) + ' kr' + (x.price === state.business.price ? ' (nå)' : '') }),
              h('td', { text: Engine.num(Math.round(x.customers)) }),
              h('td', { text: fmt(Math.round(x.profit)) }),
              h('td', { text: x.days + ' d' })
            ]);
          }))
        ])
      ]);
      UIKit.labelCells(det.querySelector('table'));
      det.open = mgrMemOpen;
      det.addEventListener('toggle', function () { mgrMemOpen = det.open; });
      kids.push(det);
    }
    return h('div', { class: 'meta mgr-trial' }, kids);
  }

  // Fase 68: tall per utsalgssted (forrige måned) med «Flytt» og «Legg ned».
  function renderOutletStats(state, b) {
    var box = el['outlet-stats'], st = Engine.outletStats(state);
    box.hidden = st.rows.length < 2;
    box.innerHTML = '';
    if (box.hidden) return;
    var short = UIKit.short;
    box.appendChild(h('h3', { class: 'section-title', text: 'Tall per sted' + (st.month ? ' · forrige måned' : '') }));
    if (st.rows[0].revenue === null) { box.appendChild(h('p', { class: 'muted small', text: 'Tallene kommer etter den første hele måneden.' })); return; }
    var worst = st.rows.slice(1).reduce(function (a, r) { return !a || r.profit < a.profit ? r : a; }, null);
    var table = h('table', { class: 'outlet-table' }, [h('thead', null, [h('tr', null, ['Sted', 'Omsetning', 'Husleie', 'Resultat', ''].map(function (t) { return h('th', { text: t }); }))])]);
    var body = h('tbody');
    st.rows.forEach(function (r) {
      var actions = null;
      if (r.index > 0) {
        var sel = h('select', { 'data-move-to': String(r.index), 'aria-label': 'Flytt ' + r.label.toLowerCase() + ' til' }, [h('option', { value: '', text: 'Flytt til …' })]
          .concat(Config.growth.locations.filter(function (l) { return l.id !== r.loc; }).map(function (l) {
            var c = Engine.moveCost(state, l.id);
            var o = h('option', { value: l.id, text: l.icon + ' ' + l.label + ' (' + short(c) + ')' });
            if (state.money < c) o.disabled = true;
            return o;
          })));
        actions = h('div', { class: 'actions' }, [sel,
          h('button', { class: 'small secondary', 'data-outlet': 'move', 'data-index': String(r.index), text: 'Flytt' }),
          h('button', { class: 'small secondary danger', 'data-outlet': 'close', 'data-index': String(r.index), 'data-name': b.outletLabel + ' nummer ' + (r.index + 1) + ' (' + r.label.toLowerCase() + ')',
            'data-rent': fmt(r.rent), text: 'Legg ned' })]);
      }
      body.appendChild(h('tr', { class: r === worst && r.profit < 0 ? 'warn-row' : '', id: 'outlet-row-' + r.index }, [
        h('td', null, [h('span', { text: r.icon + ' ' + (r.index === 0 ? r.label : '#' + (r.index + 1) + ' ' + r.label) })]),
        h('td', { text: short(r.revenue) }),
        h('td', { class: 'muted', text: short(r.rent) }),
        h('td', { class: r.profit >= 0 ? 'good' : 'bad', text: (r.profit >= 0 ? '+' : '') + short(r.profit) }),
        h('td', null, [actions])
      ]));
    });
    table.appendChild(body);
    UIKit.labelCells(table);
    box.appendChild(table);
    box.appendChild(h('p', { class: 'muted small', text: 'Omsetningen er fordelt etter hvor mange kunder hvert sted gir i en vanlig uke. Resultatet er før lønn og papirarbeid, som er felles.' +
      (worst && worst.profit < 0 ? ' Det svakeste stedet taper penger. Vurder å flytte det eller legge det ned.' : '') }));
  }

  // Fase 32: franchise – salg av nye avtaler og listen over franchisetakerne.
  var franchiseKey = null;
  function qualityText(q) { return q >= 1.1 ? ['Svært flink', 'good'] : q >= 0.9 ? ['Flink', 'good'] : q >= 0.8 ? ['Middels', 'warn'] : ['Svak', 'bad']; }
  function renderFranchise(state, b) {
    var show = Franchise.unlocked(state);
    el['franchise-card'].hidden = !show;
    if (!show) return;
    var list = Franchise.list(state), fr = state.franchise, problem = Franchise.problem(state);
    var key = [list.length, list.map(function (f) { return f.id + ':' + (f.lastMonth || 0) + ':' + (f.trouble || 0) + ':' + f.known + ':' + f.quality + ':' + (f.course || 0) + ':' + (f.inspect || 0); }).join(','), problem,
      problem ? '' : Franchise.applicantView(state).map(function (a) { return a.bid; }).join(','),
      Franchise.fee(state), Franchise.limit(state), fr.lastRoyalty, state.money >= Franchise.buyoutCost(state),
      // Fase 68: utlandet
      Franchise.abroad(state).map(function (f) { return f.id + ':' + (f.lastMonth || 0) + ':' + (f.trouble || 0); }).join(','),
      Franchise.abroadRequirements(state).map(function (r) { return r.ok ? 1 : 0; }).join(''), Math.round(state.money / 1e5)].join('|');
    if (key === franchiseKey) return;
    franchiseKey = key;
    // Fase 77: grensen forklart – «3 av 6 (2 per eget utsalgssted)».
    var c77 = Config.franchise, lim = Franchise.limit(state), full = list.length >= lim, more = state.business.outlets * c77.perOutlet < c77.max;
    var limitText = list.length + ' av ' + lim + ' franchiser (' + c77.perOutlet + ' per eget utsalgssted' + (more ? '' : ', taket er ' + c77.max) + ')';
    el['franchise-summary'].textContent = (list.length
      ? limitText + ' · ' + fmt(fr.lastRoyalty || 0) + ' i royalty forrige måned (ca. ' + fmt(Franchise.expectedMonthly(state)) + ' nå) · ' + fmt(fr.royalties) + ' i alt'
      : 'Ingen franchiser ennå. Du kan ha ' + c77.perOutlet + ' per eget utsalgssted (' + lim + ' nå).') +
      (full && more ? ' Et nytt eget utsalgssted gir plass til ' + c77.perOutlet + ' til.' : '');
    el.franchise.innerHTML = '';
    // Fase 77: velg franchisetaker blant søkerne.
    if (problem) {
      el.franchise.appendChild(h('div', { class: 'channel', id: 'franchise-sell' }, [
        UIKit.titled('Selg en franchise', '🤝'), h('span', { class: 'meta', text: problem + '.' })
      ]));
    } else {
      var apps = Franchise.applicantView(state);
      el.franchise.appendChild(h('p', { class: 'muted small', id: 'franchise-applicants-intro', text: apps.length + ' søkere vil åpne i ' + apps[0].town + '. Hintene sier noe om hvor flinke de er, ' +
        'men du vet det først etter første måned. De svakeste byr gjerne mest. Du får ' + Math.round(c77.royalty * 100) + ' % av omsetningen deres hver måned, og hver franchise tar ca. ' +
        String(Math.round(c77.homeLoss * 1000) / 10).replace('.', ',') + ' % av kundene dine.' }));
      apps.forEach(function (a) {
        var tone = /Erfaren/.test(a.hint) ? 'good' : /Ny/.test(a.hint) ? 'warn' : 'muted';   // ikke «info» (det er «i»-knappen)
        el.franchise.appendChild(h('div', { class: 'channel franchise-applicant', id: 'franchise-applicant-' + a.n }, [
          UIKit.titled('Søker ' + a.n, '🧑‍💼'),
          h('button', { class: 'small primary', 'data-franchise': 'sell', 'data-n': String(a.n), id: 'franchise-sell-' + a.n, text: 'Selg (+' + fmt(a.bid) + ')' }),
          h('span', { class: 'meta' }, [UIKit.pill(a.hint, tone), document.createTextNode(' ' + a.detail.charAt(0).toUpperCase() + a.detail.slice(1) + '.' +
            (a.bid > Franchise.fee(state) ? ' Byr ' + fmt(a.bid - Franchise.fee(state)) + ' over vanlig pris.' : ''))])
        ]));
      });
    }
    list.forEach(function (f) {
      var qt = f.known ? qualityText(f.quality) : ['Ukjent ennå', 'muted'], cost = Franchise.buyoutCost(state);
      var eb = h('button', { class: 'small secondary danger', 'data-franchise': 'end', 'data-id': String(f.id), 'data-name': f.town, 'data-value': fmt(cost), text: 'Si opp (' + fmt(cost) + ')' });
      if (state.money < cost) eb.disabled = true;
      eb = UIKit.moreMenu('franchise-' + f.id, [eb]);
      // Fase 77: mellomvalg for svake franchisetakere – kurs eller inspeksjon.
      var helps = [];
      if (f.known && (f.quality < c77.badBelow || f.course > 0 || f.inspect > 0)) {
        var cp = Franchise.courseProblem(state, f.id), ip = Franchise.inspectProblem(state, f.id);
        var cb = h('button', { class: 'small secondary', 'data-franchise': 'course', 'data-id': String(f.id), id: 'franchise-course-' + f.id,
          text: f.course > 0 ? 'Kurs: ' + f.course + ' mnd igjen' : 'Kurs og oppfølging (' + fmt(Franchise.courseCost(state)) + ')' });
        if (cp) { cb.disabled = true; cb.title = cp; }
        var ib = h('button', { class: 'small secondary', 'data-franchise': 'inspect', 'data-id': String(f.id), id: 'franchise-inspect-' + f.id,
          text: f.inspect > 0 ? 'Inspeksjon: ' + f.inspect + ' mnd igjen' : 'Inspeksjon (' + fmt(Franchise.inspectCost(state)) + ')' });
        if (ip) { ib.disabled = true; ib.title = ip; }
        helps = [cb, ib];
      }
      var risk = Franchise.badRisk(f);
      el.franchise.appendChild(h('div', { class: 'channel' + (qt[1] === 'bad' ? '' : ' running'), id: 'franchise-' + f.id }, [
        h('strong', { text: f.town }), h('div', { class: 'buttons' }, helps.concat([eb])),
        h('span', { class: 'meta' }, [UIKit.pill(qt[0], qt[1]), document.createTextNode(' ' + (f.lastMonth ? 'omsetning ' + fmt(f.lastMonth) + ' forrige måned' : 'åpnet ' + Engine.dateText(f.day, true) +
          (f.known ? '' : '. Du ser hvor flinke de er etter første måned' + (f.hint ? ' (søkte som «' + f.hint.toLowerCase() + '»)' : ''))) +
          (f.trouble ? ' · ' + f.trouble + ' gang' + (f.trouble > 1 ? 'er' : '') + ' med dårlig omtale' : '') +
          (f.known && risk > 0 ? ' · ' + Math.round(risk * 100) + ' % sjanse for dårlig omtale i måneden' : '') +
          (f.known && f.quality < c77.badBelow && !f.course && !f.inspect ? '. Kurs hever kvaliteten over tid, inspeksjon gir lavere risiko i ' + c77.inspectMonths + ' måneder.' : ''))])
      ]));
    });
    renderAbroad(state);
  }

  // Fase 68: franchise i utlandet – retten til et helt land.
  var abroadPick = null;
  function renderAbroad(state) {
    var box = el.franchise, reqs = Franchise.abroadRequirements(state), miss = reqs.filter(function (r) { return !r.ok; });
    box.appendChild(h('h3', { class: 'section-title', text: '🌍 I utlandet' }));
    if (miss.length) {
      box.appendChild(h('p', { class: 'muted small', id: 'abroad-needs', text: 'Selg retten til et helt land når du har: ' + reqs.map(function (r) {
        return (r.ok ? '✓ ' : '○ ') + r.text.charAt(0).toLowerCase() + r.text.slice(1) + (r.ok ? '' : ' (nå ' + r.now + ')');
      }).join(', ') + '.' }));
    } else {
      var markets = Franchise.abroadMarkets(state);
      if (markets.indexOf(abroadPick) < 0) abroadPick = markets.slice().sort(function (a, b) { return Franchise.abroadPlan(state, b).monthly - Franchise.abroadPlan(state, a).monthly; })[0] || null;
      if (abroadPick) {
        var sel = h('select', { id: 'abroad-market', 'aria-label': 'Land' }, markets.map(function (id) {
          var pl = Franchise.abroadPlan(state, id), o = h('option', { value: id, text: World.market(id).name + ' · ' + UIKit.short(pl.fee) + ' + ca. ' + UIKit.short(pl.monthly) + '/mnd' });
          if (id === abroadPick) o.selected = true;
          return o;
        }));
        sel.addEventListener('change', function () { abroadPick = sel.value; });
        box.appendChild(h('div', { class: 'channel' }, [
          UIKit.titled('Selg retten til et land', '🌍'),
          h('div', { class: 'actions' }, [sel, h('button', { class: 'small primary', 'data-franchise': 'abroad', text: 'Selg' })]),
          h('span', { class: 'meta', text: 'Engangssum nå og ' + Math.round(Config.franchise.abroad.royalty * 100) + ' % av omsetningen i landet hver måned. ' +
            'Franchisetakeren driver mange steder, men kvaliteten er mer usikker enn hjemme.' })
        ]));
      }
    }
    Franchise.abroad(state).forEach(function (f) {
      var qt = qualityText(f.quality), cost = Franchise.abroadBuyout(state, f), m = World.market(f.market);
      var eb = h('button', { class: 'small secondary danger', 'data-franchise': 'end-abroad', 'data-id': String(f.id), 'data-name': m.name, 'data-value': fmt(cost), text: 'Kjøp tilbake (' + fmt(cost) + ')' });
      if (state.money < cost) eb.disabled = true;
      box.appendChild(h('div', { class: 'channel' + (qt[1] === 'bad' ? '' : ' running'), id: 'abroad-' + f.market }, [
        h('strong', { text: m.name }), UIKit.moreMenu('abroad-' + f.id, [eb]),
        h('span', { class: 'meta' }, [UIKit.pill(qt[0], qt[1]), document.createTextNode(' ' + (f.lastMonth ? 'royalty ' + fmt(f.lastMonth) + ' forrige måned' : 'solgt ' + Engine.dateText(f.day, true)) +
          (f.trouble ? ' · ' + f.trouble + ' gang' + (f.trouble > 1 ? 'er' : '') + ' med dårlig omtale' : ''))])
      ]));
    });
  }

  // Statusfeltet øverst i Drift: det viktigste rådet, med én knapp til løsningen.
  // Fase 34: tegnes av UI (renderTabHead), sammen med varselet og innføringen.
  function renderStatus(state) { }

  function goTo(tab, focusId) { UI.goTo(tab, focusId); }

  // Fase 25: et lite bilde av bedriften som vokser – garasjen, lokalet og utsalgsstedene.
  var sceneKey = null;
  function renderScene(state, b, biz) {
    var box = $('biz-scene');
    if (!box) return;
    var garage = !state.employees.length && !(biz.premises || 0) && biz.outlets <= 1;
    // Bredden følger kortet, så bakken går helt ut og flere utsalgssteder får plass.
    var W = box.clientWidth ? Math.max(320, Math.min(640, Math.round(box.clientWidth * 96 / 110))) : 320;
    var key = [state.industry, biz.premises || 0, biz.outlets, garage, state.subsidiaries.length > 0, W].join('|');
    if (key === sceneKey) return;
    sceneKey = key;
    var NS = 'http://www.w3.org/2000/svg', H = 96, G = 84;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('preserveAspectRatio', 'xMidYMax slice');   // fase 42: lavere på mobil – himmelen kuttes, ikke bakken
    function el2(tag, attrs, text) {
      var n = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
      if (text) n.textContent = text;
      svg.appendChild(n);
      return n;
    }
    // Himmel og bakke
    el2('rect', { x: 0, y: G, width: W, height: H - G, class: 'sc-ground' });
    el2('circle', { cx: W - 30, cy: 20, r: 9, class: 'sc-sun' });
    var truck = state.industry === 'matbil';
    var x = 14;
    // Hovedbygget: garasje, lite lokale, større lokale eller eget produksjonslokale.
    var level = garage ? 0 : (biz.premises || 0) + 1;
    var bw = [56, 64, 78, 96][level], bh = [34, 40, 54, 68][level];
    if (truck && level <= 1) {
      el2('rect', { x: x, y: G - 30, width: 58, height: 24, rx: 4, class: 'sc-wall' });
      el2('rect', { x: x + 58, y: G - 22, width: 16, height: 16, rx: 3, class: 'sc-roof' });
      el2('rect', { x: x + 8, y: G - 26, width: 26, height: 10, rx: 2, class: 'sc-window' });
      el2('circle', { cx: x + 14, cy: G - 4, r: 5, class: 'sc-wheel' });
      el2('circle', { cx: x + 60, cy: G - 4, r: 5, class: 'sc-wheel' });
      el2('text', { x: x + 46, y: G - 12, class: 'sc-icon', 'text-anchor': 'middle' }, b.icon);
      x += 86;
    } else {
      if (level === 0) {
        el2('path', { d: 'M' + x + ' ' + (G - bh + 8) + ' L' + (x + bw / 2) + ' ' + (G - bh - 6) + ' L' + (x + bw) + ' ' + (G - bh + 8) + ' Z', class: 'sc-roof' });
        el2('rect', { x: x + 2, y: G - bh + 8, width: bw - 4, height: bh - 8, class: 'sc-wall' });
        el2('rect', { x: x + 10, y: G - 22, width: bw - 20, height: 22, class: 'sc-door' });
        for (var l = 0; l < 4; l++) el2('line', { x1: x + 10, x2: x + bw - 10, y1: G - 18 + l * 5, y2: G - 18 + l * 5, class: 'sc-line' });
        el2('text', { x: x + bw / 2, y: G - bh + 4, class: 'sc-icon small', 'text-anchor': 'middle' }, b.icon);
      } else {
        el2('rect', { x: x, y: G - bh, width: bw, height: bh, rx: 2, class: 'sc-wall main' });
        el2('rect', { x: x - 2, y: G - bh - 4, width: bw + 4, height: 6, rx: 2, class: 'sc-roof' });
        el2('rect', { x: x + 6, y: G - bh + 6, width: bw - 12, height: 14, rx: 2, class: 'sc-sign' });
        el2('text', { x: x + bw / 2, y: G - bh + 17, class: 'sc-icon small', 'text-anchor': 'middle' }, b.icon);
        var rows = Math.max(1, Math.floor((bh - 34) / 14));
        for (var r = 0; r < rows; r++) {
          for (var wx = x + 8; wx + 10 <= x + bw - 8; wx += 16) el2('rect', { x: wx, y: G - bh + 26 + r * 14, width: 10, height: 8, rx: 1, class: 'sc-window' });
        }
        el2('rect', { x: x + bw / 2 - 7, y: G - 14, width: 14, height: 14, class: 'sc-door' });
        if (level === 3) el2('rect', { x: x + bw - 14, y: G - bh - 18, width: 7, height: 16, class: 'sc-wall' });   // pipe
      }
      x += bw + 12;
    }
    // Utsalgssteder: ett lite bygg (eller én matbil) per sted, opptil så mange som får plass.
    var extra = Math.max(0, biz.outlets - 1), room = Math.floor((W - x - 10) / 30), shown = Math.min(extra, room - (extra > room ? 1 : 0));
    for (var i = 0; i < shown; i++) {
      var ox = x + i * 30;
      if (truck) {
        el2('rect', { x: ox, y: G - 16, width: 20, height: 12, rx: 2, class: 'sc-wall' });
        el2('rect', { x: ox + 20, y: G - 12, width: 6, height: 8, rx: 1, class: 'sc-roof' });
        el2('circle', { cx: ox + 5, cy: G - 3, r: 3, class: 'sc-wheel' });
        el2('circle', { cx: ox + 21, cy: G - 3, r: 3, class: 'sc-wheel' });
      } else {
        el2('rect', { x: ox, y: G - 26, width: 24, height: 26, rx: 2, class: 'sc-wall' });
        el2('path', { d: 'M' + (ox - 2) + ' ' + (G - 26) + ' h28 l-3 6 h-22 z', class: 'sc-awning' });
        el2('rect', { x: ox + 4, y: G - 15, width: 7, height: 8, class: 'sc-window' });
        el2('rect', { x: ox + 14, y: G - 13, width: 6, height: 13, class: 'sc-door' });
      }
    }
    if (extra > shown) el2('text', { x: x + shown * 30 + 4, y: G - 8, class: 'sc-more' }, '+' + (extra - shown));
    if (state.subsidiaries.length) el2('text', { x: W - 58, y: 26, class: 'sc-icon', 'text-anchor': 'middle' }, '🌍');
    var desc = (garage ? 'Garasjen' : Engine.premises(state).label) + (biz.outlets > 1 ? ' og ' + biz.outlets + ' utsalgssteder' : '');
    box.setAttribute('aria-label', desc);
    box.title = desc;
    box.innerHTML = '';
    box.appendChild(svg);
  }

  function renderBusiness(state, b, biz) {
    renderScene(state, b, biz);
    el['biz-name'].textContent = biz.name;
    el['biz-industry'].textContent = b.label;
    el['price-label'].textContent = 'Pris per ' + (b.unitSingular || b.unit);
    el['production-label'].textContent = 'Ønsket produksjon per dag (' + b.unit + ')';
    if (document.activeElement !== el.price) el.price.value = biz.price;
    if (document.activeElement !== el.production) el.production.value = biz.production;

    // Prisen: margin, hvor mange kunder den gir, og hva konkurrentene tar.
    var uc = Engine.unitCost(state);
    var margin = biz.price > 0 ? Math.round((biz.price - uc) / biz.price * 100) : 0;
    var demand = Engine.expectedDemand(state);
    // Det viktigste står synlig: fortjeneste per salg og kunder. Resten ligger bak «Vis mer».
    // Fase 41: under kostnaden står det i klartekst (ikke «−1400 %»).
    var priceParts = biz.price < uc
      ? [{ cls: 'bad', text: '⚠ Du taper ' + fmt(uc - biz.price) + ' på hvert salg. Kostnaden er ' + fmt(uc) + ' per ' + (b.unitSingular || b.unit) },
         'Rundt ' + Math.round(demand) + ' kunder i dag']
      : ['Fortjeneste ' + fmt(biz.price - uc) + ' per salg (' + margin + ' %), rundt ' + Math.round(demand) + ' kunder i dag'];
    var priceMore = ['Kostnad per ' + (b.unitSingular || b.unit) + ': ' + fmt(uc)];
    if (isUnlocked(state, 'marked') && state.competitors.length) {
      var avg = state.competitors.reduce(function (s, c) { return s + c.price; }, 0) / state.competitors.length;
      var diff = Math.round(biz.price - avg);
      priceMore.push('Konkurrentene tar i snitt ' + fmt(avg) + ' (du er ' + (diff === 0 ? 'likt' : (diff > 0 ? fmt(diff) + ' dyrere' : fmt(-diff) + ' billigere')) + ')');
    }
    var mgr = Manager.get(state);
    if (mgr) priceParts.unshift('👔 Prisen styres av ' + mgr.name + ' (prøver seg fram uke for uke, se Daglig leder under Tid og vekst)');   // fase 80
    el.price.disabled = !!mgr;
    document.querySelectorAll('[data-step="price"]').forEach(function (bt) { bt.disabled = !!mgr; });
    el['price-hint'].innerHTML = '';
    priceParts.forEach(function (t) {
      el['price-hint'].appendChild(typeof t === 'string' ? h('div', { text: t }) : h('div', { class: t.cls, text: t.text }));
    });
    $('price-detail').innerHTML = '';
    priceMore.forEach(function (t) { $('price-detail').appendChild(h('div', { text: t })); });

    // «Lag det kundene trenger»
    var auto = !!biz.autoProduction;
    $('auto-production').checked = auto;
    $('auto-production').disabled = !!mgr;
    el.production.disabled = auto;
    // Med automatisk produksjon vises dagens mål (motoren setter det samme når dagen starter).
    if (auto) el.production.value = Engine.autoProductionTarget(state);
    document.querySelectorAll('[data-step="production"]').forEach(function (bt) { bt.disabled = auto; });
    var pMax = Math.max(Math.round(uc * 3), Math.round(biz.price * 1.5), 10);
    K.setRange($('price-range'), 1, pMax, biz.price, !!mgr);   // fase 41: samme nedre grense som tallfeltet (min=1)
    var prodNow = auto ? Engine.autoProductionTarget(state) : biz.production;
    K.setRange($('production-range'), 0, Math.max(10, Math.round(Engine.capacity(state) * 1.5), Math.round(demand * 2), prodNow + 5), prodNow, auto);

    renderBalance(state, b, biz, demand);
    renderProdHours(state, b);

    var rows = [];
    var season = Engine.seasonFactor(state), special = Engine.calendarDay(state);
    if (Math.abs(season - 1) >= 0.03) {
      var pctSeason = Math.round((season - 1) * 100);
      rows.push([special ? special.label : 'Sesong', (pctSeason > 0 ? '+' : '−') + Math.abs(pctSeason) + ' % kunder',
        pctSeason > 0 ? 'good' : 'warn']);
    }
    if (b.supplierCreditDays > 0) {
      var sd = Engine.supplierDebt(state);
      rows.push(['Leverandørkreditt brukt', fmt(sd) + ' av ' + fmt(b.supplierCreditLimit), sd > b.supplierCreditLimit * 0.8 ? 'warn' : '']);
    }
    setList(el.facts, rows);
    el.facts.hidden = !rows.length;
  }

  // Balansen mellom kunder, produksjon og kapasitet – tre stolper og én konklusjon.
  function renderBalance(state, b, biz, demand) {
    var box = $('balance');
    var cap = Engine.capacity(state);
    var want = biz.autoProduction ? Engine.autoProductionTarget(state) : biz.production;
    var max = Math.max(demand, want, cap, 1);
    var rows = [
      { label: 'Kunder i dag', value: '≈ ' + Math.round(demand), n: demand, cls: 'demand' },
      { label: 'Du vil lage', value: String(want), n: want, cls: 'production' },
      { label: 'Kapasitet', value: String(cap), n: cap, cls: 'capacity' }
    ];
    box.innerHTML = '';
    // Konklusjonen står synlig; stolpene og lageret ligger bak «Vis mer».
    var detail = $('balance-detail');
    detail.innerHTML = '';
    var grid = h('div', { class: 'balance-rows' });
    rows.forEach(function (r) {
      var bar = h('div', { class: 'balance-bar ' + r.cls }, [h('span')]);
      bar.firstChild.style.width = Math.round(r.n / max * 100) + '%';
      grid.appendChild(h('span', { class: 'balance-label', text: r.label }));
      grid.appendChild(bar);
      grid.appendChild(h('span', { class: 'balance-value', text: r.value }));
    });
    detail.appendChild(grid);

    // Konklusjonen (med tegn, så det ikke bare er fargen som forteller). Fase 39: samme regnestykke som statuslinjen.
    var hb = Advisor.homeBalance(state);
    var msg, cls;
    if (hb.kind === 'capacity') {
      msg = '▼ Kapasiteten er for liten. Rundt ' + hb.lost + ' kunder går tomhendt. Sett av flere timer til produksjon.'; cls = 'bad';
    } else if (hb.kind === 'short') {
      msg = '▼ Du lager for lite. Rundt ' + hb.lost + ' kunder går tomhendt.'; cls = 'warn';
    } else if (hb.kind === 'over') {
      msg = b.spoilRate > 0
        ? (b.leftover ? '▲ Du lager mer enn kundene vil ha. Resten selges billig eller kastes.' : '▲ Du lager mer enn kundene vil ha. Det som ikke selges, kastes.')
        : '▲ Du lager mer enn kundene vil ha. Resten havner på lageret.';
      cls = 'warn';
    } else {
      msg = '▬ Produksjonen passer med kundene.'; cls = 'good';
    }
    box.appendChild(h('p', { class: 'balance-note ' + cls, text: msg }));
    var extra = [];
    if (biz.stock > 0) extra.push(biz.stock + ' ' + (biz.stock === 1 ? (b.unitSingular || b.unit) : b.unit) + ' på lager fra i går');
    var days = Supply.daysLeft(state);
    extra.push('råvarer for ca. ' + days + (days === 1 ? ' dag' : ' dager'));
    detail.appendChild(h('p', { class: 'hint', text: Engine.capitalize(extra.join(' · ')) + '.' }));
  }

  function renderToday(state, b) {
    var t = state.today;
    var cards = $('today-cards');
    cards.innerHTML = '';
    if (!t) {
      cards.appendChild(h('p', { class: 'muted small', text: 'Trykk ▶ (eller mellomrom) for å åpne dørene.' }));
      el.today.innerHTML = '';
      return;
    }
    var p = state.prevToday;
    [
      { label: 'Kunder', value: String(t.demand), now: t.demand, before: p && p.demand },
      { label: 'Solgt', value: t.sold + ' ' + b.unit, now: t.sold, before: p && p.sold },
      { label: 'Endring i kassa', value: (t.cashChange >= 0 ? '+' : '') + short(t.cashChange), now: t.cashChange, before: p && p.cashChange, valueCls: t.cashChange >= 0 ? 'good' : 'bad' },
      // Færre tapte kunder er bra, så pilen snus.
      { label: 'Tapte kunder', value: String(t.lostCustomers), now: t.lostCustomers, before: p && p.lostCustomers, invert: true,
        valueCls: t.lostCustomers > 0 ? 'warn' : '' }
    ].forEach(function (k) {
      var tr = trend(k.now, k.before);
      if (k.invert && tr.cls) tr.cls = tr.cls === 'good' ? 'bad' : tr.cls === 'bad' ? 'good' : tr.cls;
      cards.appendChild(h('div', { class: 'kpi-card' }, [
        h('span', { class: 'kpi-label', text: k.label }),
        h('span', { class: 'kpi-big ' + (k.valueCls || ''), text: k.value }),
        tr.sign ? h('span', { class: 'kpi-trend ' + tr.cls, text: K.trendNote(tr, 'dagen før'), 'aria-label': tr.cls === 'good' ? 'opp fra dagen før' : tr.cls === 'bad' ? 'ned fra dagen før' : 'uendret' }) : null
      ]));
    });
    var rows = [
      ['Laget', t.produced + ' ' + b.unit, t.limited ? 'warn' : ''],
      ['Kunder', t.demand],
      ['Solgt', t.sold + ' ' + b.unit],
      ['Tapte kunder (tomt)', t.lostCustomers, t.lostCustomers > 0 ? 'warn' : '']
    ];
    if (b.leftover) rows.push(['Solgt billig på kvelden', (t.leftover || 0) + ' ' + b.unit + (t.leftoverRevenue ? ' (' + fmt(t.leftoverRevenue) + ')' : '')]);
    if (b.spoilRate > 0) rows.push(['Kastet', t.wasted + ' ' + b.unit, t.wasted > 0 ? 'warn' : '']);
    rows.push(['Salg', fmt(t.revenue), 'good']);
    if (t.creditSales) rows.push(['…hvorav betales senere', fmt(t.creditSales), 'muted']);
    if (t.ordered) rows.push(['Råvarer bestilt', '−' + fmt(t.ordered), 'bad']);
    if (t.cashIn) rows.push(['Innbetalt fra kunder', fmt(t.cashIn), 'good']);
    if (t.billsPaid) rows.push(['Betalte regninger', '−' + fmt(t.billsPaid), 'bad']);
    if (t.fees) rows.push(['Purregebyr', '−' + fmt(t.fees), 'bad']);
    rows.push(['Endring i kassa', fmt(t.cashChange), (t.cashChange >= 0 ? 'good' : 'bad') + ' total']);
    setList(el.today, rows);
  }

  function renderHours(state, b) {
    var hrs = state.hours;
    var used = Engine.hoursUsed(state);
    var free = Config.hoursPerDay - used;
    var sales = Math.round(Engine.salesMultiplier(Engine.effectiveSalesHours(state)) * 100);
    var backlog = state.adminBacklog;
    var needed = Engine.adminNeeded(state);
    var adminDiff = Engine.totalHours(state, 'admin') - needed;
    var adminText = 'Trenger ' + round1(needed) + ' t/dag · ' +
      (backlog > 0 ? round1(backlog) + ' t etter' : 'à jour') +
      (adminDiff < 0 ? ' (øker ' + round1(-adminDiff) + ' t/dag)' : '');
    var adminBar = Math.min(100, backlog / Config.adminBacklogThreshold * 100);
    var hasStaff = state.employees.length > 0;
    function staffText(role) {
      var s = Staff.hours(state, role), m = Manager.hours(state, role);
      return (s > 0 ? ' (+ ' + round1(s) + ' t fra ansatte)' : '') + (m > 0 ? ' (+ ' + round1(m) + ' t fra daglig leder)' : '');
    }
    el['garage-tag'].style.display = hasStaff ? 'none' : '';
    var mgr = Manager.get(state);
    el['hours-intro'].textContent = mgr
      ? mgr.name + ' (daglig leder) fordeler ' + Config.manager.hours + ' timer selv. Timene dine under kommer i tillegg, så la dem stå på 0 hvis du vil ha fri.'
      : hasStaff
        ? 'Fordel dine egne timer. De ansatte jobber i rollen de har fått.'
        : 'Du gjør alt selv. Fordel timene dine hver dag.';
    if (mgr) el['garage-tag'].style.display = 'none';

    var rows = [
      { key: 'production', name: 'Produksjon', effect: 'Kapasitet ' + Engine.capacity(state) + ' ' + b.unit + ' per dag' + staffText('production') },
      { key: 'sales', name: 'Salg', effect: 'Salgseffekt ' + sales + ' % av normalt' + staffText('sales') },
      { key: 'admin', name: 'Administrasjon', effect: adminText + staffText('admin'),
        bar: adminBar, barClass: Engine.adminOk(state) ? (backlog > 0 ? 'warn' : '') : 'bad' }
    ];

    // Fase 25: radene bygges én gang og oppdateres, slik at glideren ikke forsvinner mens du drar.
    var maxH = Config.hoursPerDay - Group.manualHours(state) * Group.manualCount(state);
    if (!el.hours.querySelector('[data-hours-row]')) {
      el.hours.innerHTML = '';
      rows.forEach(function (r) {
        el.hours.appendChild(h('div', { class: 'row', 'data-hours-row': r.key, id: 'hours-row-' + r.key }, [   // fase 39: varsler peker hit
          h('span', { class: 'name', text: r.name }),
          h('span', { class: 'stepper' }, [
            h('button', { class: 'small', 'data-hours': r.key, 'data-delta': '-1', text: '−', 'aria-label': r.name + ': én time mindre' }),
            h('span', { class: 'value' }),
            h('button', { class: 'small', 'data-hours': r.key, 'data-delta': '1', text: '+', 'aria-label': r.name + ': én time mer' })
          ]),
          K.range({ min: 0, max: maxH, value: hrs[r.key], label: r.name + ' (timer)', data: { hoursRange: r.key } }),
          h('span', { class: 'effect' }),
          h('div', { class: 'hours-level' })
        ]));
      });
    }
    rows.forEach(function (r) {
      var row = el.hours.querySelector('[data-hours-row="' + r.key + '"]');
      row.querySelector('.value').textContent = hrs[r.key] + ' t';
      plusState(row.querySelector('[data-delta="1"]'), state, r.key, r.name);
      K.setRange(row.querySelector('.range'), 0, maxH, hrs[r.key]);
      var eff = row.querySelector('.effect');
      eff.className = 'effect' + (r.key === 'admin' && adminDiff < 0 ? ' warn' : '');
      eff.textContent = r.effect;
      var lvl = row.querySelector('.hours-level');
      lvl.innerHTML = '';
      if (r.bar !== undefined) {
        // Fase 17: stolpen får farge etter nivå og en kort forklaring.
        lvl.appendChild(K.levelBar(r.bar, { warn: 1, bad: 100, title: 'Etterslep i papirarbeid',
          note: r.barClass === 'bad' ? 'Papirarbeidet hoper seg opp og koster bøter og kunder' : r.bar > 0 ? 'Litt etter med papirene' : 'Papirene er à jour' }));
        if (r.barClass === 'bad') lvl.querySelector('.bar').className = 'bar bad';
      }
    });
    renderBudget(state);
  }

  // Fase 114: hvor alle timene går, også de som ikke står i radene over (datterselskaper du leder, samfunnsroller).
  var BUDGET_COLORS = { production: 'good', sales: 'warn', admin: 'accent', subs: 'sub', society: 'insure' };
  var budgetKey = null;
  function renderBudget(state) {
    var bud = Engine.hoursBudget(state), box = el['hours-total'];
    var key = JSON.stringify(bud);
    if (key === budgetKey) return;
    budgetKey = key;
    box.innerHTML = '';
    var shown = bud.parts.filter(function (p) { return p.hours > 0; });
    var r1 = function (x) { return round1(x) + ' t'; };
    var head = round1(bud.used) + ' av ' + bud.total + ' timer brukt' + (bud.free > 0 ? ' · ' + r1(bud.free) + ' fri' : '') +
      (bud.over > 0 ? ' · ' + r1(bud.over) + ' for mye' : bud.free <= 0 ? '. Alle timene er brukt. Ta en time fra en annen oppgave for å gi mer' : '');
    box.appendChild(h('p', { class: 'small hours-budget-head ' + (bud.over > 0 ? 'bad' : bud.free <= 0 ? 'warn' : 'muted'), id: 'hours-budget-head', text: head }));
    var bar = h('div', { class: 'cost-bar hours-bar', role: 'img', 'aria-label': 'Timene: ' + shown.map(function (p) { return p.label + ' ' + r1(p.hours); }).join(', ') + ', fri ' + r1(bud.free) });
    shown.forEach(function (p) {
      var seg = h('span', { class: 'cost-seg cost-' + BUDGET_COLORS[p.key], title: p.label + ': ' + r1(p.hours) });
      seg.style.width = (p.hours / Math.max(bud.total, bud.used) * 100) + '%';
      bar.appendChild(seg);
    });
    box.appendChild(bar);
    box.appendChild(h('ul', { class: 'cost-legend hours-legend' }, shown.map(function (p) {
      return h('li', { id: 'hours-part-' + p.key }, [
        h('span', { class: 'cost-dot cost-' + BUDGET_COLORS[p.key], 'aria-hidden': 'true' }),
        p.tab ? h('button', { type: 'button', class: 'link-button', 'data-hours-go': p.tab, 'data-hours-focus': p.focus, text: p.label }) : h('span', { text: p.label }),
        h('span', { class: 'cost-value', text: r1(p.hours) })
      ]);
    }).concat(bud.free > 0 ? [h('li', { id: 'hours-part-free' }, [h('span', { class: 'cost-dot hours-free', 'aria-hidden': 'true' }),
      h('span', { text: 'Fri' }), h('span', { class: 'cost-value', text: r1(bud.free) })])] : [])));
  }

  // Fase 41: «+» er grå når alle timene er brukt, og sier hvorfor.
  function plusState(btn, state, key, name) {
    if (!btn) return;
    var full = state.hours[key] >= Engine.hoursRoom(state, key);
    btn.disabled = full;
    var label = full ? name + ': alle timene er brukt. Ta en time fra en annen oppgave først' : name + ': én time mer';
    if (btn.getAttribute('aria-label') !== label) { btn.setAttribute('aria-label', label); btn.title = full ? 'Alle timene er brukt' : ''; }
  }

  // Fase 41: produksjonstimene rett i Produksjon-kortet (samme timer som i Din tid).
  function renderProdHours(state, b) {
    var box = $('prod-hours');
    if (!box.firstChild) {
      box.appendChild(h('span', { class: 'name', text: 'Dine timer til produksjon' }));
      box.appendChild(h('span', { class: 'stepper' }, [
        h('button', { class: 'small', 'data-hours': 'production', 'data-delta': '-1', text: '−', 'aria-label': 'Produksjon: én time mindre' }),
        h('span', { class: 'value' }),
        h('button', { class: 'small', 'data-hours': 'production', 'data-delta': '1', text: '+', 'aria-label': 'Produksjon: én time mer' })
      ]));
      box.appendChild(h('span', { class: 'effect' }));
      box.appendChild(h('button', { type: 'button', class: 'small ghost', 'data-goto-hours': '1', text: 'Alle timene →' }));
    }
    box.querySelector('.value').textContent = state.hours.production + ' t';
    plusState(box.querySelector('[data-delta="1"]'), state, 'production', 'Produksjon');
    box.querySelector('[data-delta="-1"]').disabled = state.hours.production <= 0;
    var free = Engine.freeHours(state);
    box.querySelector('.effect').textContent = 'Kapasitet ' + Engine.capacity(state) + ' ' + b.unit + ' per dag' +
      (free > 0 ? ' · ' + free + ' t fri' : ' · ingen ledige timer');
  }

  // Fase 34: de seks første radene, resten bak «Vis alle». Flere forfalte regninger kan betales med én knapp.
  var FLOW_ROWS = 6, flowAll = false;
  function renderCashflow(state) {
    var items = Engine.upcoming(state, 30);
    el.cashflow.innerHTML = '';
    var overdue = state.bills.filter(function (b) { return b.overdue; });
    if (overdue.length >= 2) {
      var dueSum = overdue.reduce(function (a, b) { return a + b.amount; }, 0);
      var all = h('button', { class: 'small', 'data-pay-overdue': '1', text: 'Betal alle ' + overdue.length + ' forfalte (' + fmt(dueSum) + ')' });
      if (state.money < Math.min.apply(null, overdue.map(function (b) { return b.amount; }))) all.disabled = true;
      el.cashflow.appendChild(h('li', { class: 'flow-action' }, [all,
        state.money < dueSum ? h('span', { class: 'muted small', text: 'Kassa holder til en del. De eldste betales først.' }) : null]));
    }
    if (!items.length) {
      el.cashflow.appendChild(h('li', null, [h('span', { class: 'empty', text: 'Ingen kjente inn- eller utbetalinger.' })]));
    }
    var sumIn = 0, sumOut = 0;
    items.forEach(function (it, i) {
      if (it.amount >= 0) sumIn += it.amount; else sumOut -= it.amount;
      if (i >= FLOW_ROWS && !flowAll) return;
      var when = it.overdue ? 'Forfalt' : it.day === state.day ? 'I dag' : 'Om ' + (it.day - state.day) + ' d';
      var btn = null;
      if (it.billId) {
        btn = h('button', { class: 'small', 'data-pay': it.billId, text: 'Betal' });
        if (state.money < -it.amount) btn.disabled = true;
      }
      el.cashflow.appendChild(h('li', { class: it.overdue ? 'overdue' : '' }, [
        h('span', { class: 'when', text: when }),
        h('span', { text: it.text }),
        h('span', { class: 'amount ' + (it.amount >= 0 ? 'good' : ''), text: (it.amount >= 0 ? '+' : '−') + fmt(Math.abs(it.amount)) }),
        btn || h('span')
      ]));
    });
    if (items.length > FLOW_ROWS) {
      el.cashflow.appendChild(h('li', { class: 'flow-action' }, [h('button', { class: 'small secondary', 'data-flow-all': '1', 'aria-expanded': String(flowAll),
        text: flowAll ? 'Vis færre' : 'Vis alle ' + items.length }) ]));
    }
    // Fase 41: med vanlig salg (snittet av de siste 7 dagene), så prognosen ikke stuper ved husleia.
    var sales = Engine.salesForecast(state, 30).reduce(function (a, v) { return a + v; }, 0);
    var avg = Engine.avgSales(state);
    var after = state.money + sumIn - sumOut + sales;
    var rows = [
      ['Kommer inn', '+' + fmt(sumIn), 'good'],
      ['Skal betales', '−' + fmt(sumOut), 'bad']
    ];
    if (avg) rows.push(['Salg minus varekjøp (snitt ' + avg.days + ' d)', (sales >= 0 ? '+' : '−') + fmt(Math.abs(sales)), sales >= 0 ? 'good' : 'bad']);
    rows.push([avg ? 'Kassa om 30 dager' : 'Kassa etter (uten nytt salg)', fmt(after), (after >= 0 ? 'good' : 'bad') + ' total']);
    setList(el['cash-summary'], rows);
  }

  // ---------- Graf med verdier ----------

  function monthTitle(m) {
    var cal = Engine.calendar((m.month - 1) * Config.monthLength + 1);
    return Engine.capitalize(Config.monthNames[cal.month]) + ' år ' + cal.year;
  }

  function chartHover(e) {
    var tip = $('chart-tip');
    chartMouse = e;
    if (!chartGeom || !chartGeom.points.length) { tip.hidden = true; return; }
    var rect = el.chart.getBoundingClientRect();
    var mx = e.clientX - rect.left;
    var best = chartGeom.points[0];
    chartGeom.points.forEach(function (pt) { if (Math.abs(pt.x - mx) < Math.abs(best.x - mx)) best = pt; });
    tip.innerHTML = '';
    chartGeom.tip(best.i).forEach(function (line, n) {
      tip.appendChild(h(n === 0 ? 'strong' : 'div', { text: line }));
    });
    tip.hidden = false;
    var left = Math.max(4, Math.min(rect.width - tip.offsetWidth - 4, best.x - tip.offsetWidth / 2));
    tip.style.left = left + 'px';
    tip.style.top = Math.max(0, best.y - tip.offsetHeight - 12) + 'px';
    var dot = $('chart-dot');
    dot.hidden = false;
    dot.style.left = (best.x - 5) + 'px';
    dot.style.top = (best.y - 5) + 'px';
  }

  function chartLeave(e) {
    if (e && e.type === 'mouseleave') chartMouse = null;
    $('chart-tip').hidden = true;
    $('chart-dot').hidden = true;
  }

  // Hendelser fra loggen som prikker på kassalinjen (én per dag, dårlige først).
  function chartEvents(state, firstDay, length) {
    var byDay = {};
    state.log.forEach(function (l) {
      if (l.type !== 'good' && l.type !== 'bad') return;
      if (/år \d+: (overskudd|underskudd)|^Ny fane|Prestasjon/.test(l.text)) return;
      var i = l.day - firstDay;
      if (i < 0 || i >= length) return;
      var d = byDay[i] || (byDay[i] = { i: i, cls: l.type, texts: [] });
      if (l.type === 'bad') d.cls = 'bad';
      d.texts.push(l.text);
    });
    return byDay;
  }

  function drawChart(state) {
    document.querySelectorAll('[data-chart]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.chart === chartMode ? 'true' : 'false');
    });
    var title = $('chart-title'), note = $('chart-note'), summary = $('chart-summary');
    var geom;
    if (chartMode === 'months') {
      title.textContent = 'Inntekt og kostnad per måned';
      UIKit.setHint(note, UIKit.colors().cvd ? 'Blå søyle: inntekt · oransje, skravert søyle: kostnad · linje: resultat.' : 'Grønn søyle: inntekt · rød søyle: kostnad · linje: resultat.');
      geom = monthChart(el.chart, state.monthHistory);
      var months = state.monthHistory.slice(-12);
      var last = months[months.length - 1];
      summary.textContent = last
        ? monthTitle(last) + ': resultat ' + (last.profit >= 0 ? '+' : '') + fmt(last.profit) + ' (inntekt ' + fmt(last.revenue) + ', kostnader ' + fmt(last.cost) + ').'
        : '';
      if (geom) geom.tip = function (i) {
        var m = months[i];
        return [monthTitle(m), 'Inntekt ' + fmt(m.revenue), 'Kostnader ' + fmt(m.cost), 'Resultat ' + (m.profit >= 0 ? '+' : '') + fmt(m.profit)];
      };
    } else if (chartMode === 'share') {
      title.textContent = 'Markedsandel i hjemmemarkedet';
      UIKit.setHint(note, 'Målt hver uke. Konkurrentene, prisen din og merkevaren avgjør hvor stor andel du får.');
      var sh = state.shareHistory;
      geom = lineChart(el.chart, sh, { fmtY: function (v) { return Math.round(v) + ' %'; }, minZero: true, minMax: 10,
        label: 'Siste ' + sh.length + ' uker', empty: 'Markedsandelen måles første gang etter én uke.' });
      var lastWeekDay = Math.floor((state.day - 1) / 7) * 7;
      summary.textContent = sh.length > 1
        ? 'Markedsandelen er ' + round1(sh[sh.length - 1]) + ' % nå, mot ' + round1(sh[0]) + ' % for ' + (sh.length - 1) + ' uker siden.'
        : '';
      if (geom) geom.tip = function (i) {
        return [Engine.dateText(lastWeekDay - (sh.length - 1 - i) * 7, true), round1(sh[i]) + ' % av markedet'];
      };
    } else {
      title.textContent = 'Kassa siste dager og neste 30';
      UIKit.setHint(note, 'Heltrukket linje er kassa, stiplet er forventet kassa de neste 30 dagene med vanlig salg (snittet av de siste 7 dagene). ' +
        (UIKit.colors().cvd   // fase 130: farger for fargeblinde
          ? 'Store merker er hendelser (blå trekant opp er bra, oransje trekant ned er dårlig). På den stiplede linjen er trekant ned kjente regninger og trekant opp innbetalinger. '
          : 'Store prikker er hendelser (grønn bra, rød dårlig). På den stiplede linjen er røde prikker kjente regninger og grønne innbetalinger. ') +
        'Hold musa over grafen for detaljer.');
      var hist = state.history;
      var firstDay = state.day - hist.length; // history[i] = kassa ved slutten av dag firstDay + i
      var events = chartEvents(state, firstDay, hist.length);
      // Fase 20: forventet kassa de neste 30 dagene, fra listen «Kontantstrøm».
      var AHEAD = 30, items = Engine.upcoming(state, AHEAD), proj = [state.money], projDay = {};
      items.forEach(function (it) {
        var d = Math.max(1, Math.min(AHEAD, it.day - state.day + 1));
        (projDay[d] = projDay[d] || []).push(it);
      });
      var salesAhead = Engine.salesForecast(state, AHEAD);   // fase 41
      for (var d = 1; d <= AHEAD; d++) proj.push(proj[d - 1] + salesAhead[d - 1] + (projDay[d] || []).reduce(function (s2, it) { return s2 + it.amount; }, 0));
      var projDots = Object.keys(projDay).map(function (k) {
        var sum = projDay[k].reduce(function (s2, it) { return s2 + it.amount; }, 0);
        return { i: Number(k), cls: sum >= 0 ? 'good' : 'bad' };
      });
      var off = hist.length - 1;
      // Ligger kassa langt over null, starter aksen nærmere verdiene, så endringene synes.
      var vals = hist.concat(proj), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      var nearZero = lo <= 0 || lo < hi * 0.6;
      geom = lineChart(el.chart, hist, { fmtY: short, minZero: nearZero, minMax: nearZero ? 1000 : undefined, margin: 0.15, slots: Math.max(Config.historyLength, hist.length) + AHEAD,
        extra: hist.length ? [{ data: proj, color: 'muted', dash: true, offset: off, dots: projDots, tip: true }] : [],
        legend: [{ label: 'Kassa' }, { label: 'Forventet', color: 'muted' }],
        label: 'Siste ' + hist.length + ' dager · neste ' + AHEAD, dots: Object.keys(events).map(function (k) { return events[k]; }) });
      if (hist.length > 1) {
        var lowI = 0;
        hist.forEach(function (v, i) { if (v < hist[lowI]) lowI = i; });
        var change = hist[hist.length - 1] - hist[0];
        summary.textContent = 'Kassa har ' + (change >= 0 ? 'økt' : 'sunket') + ' fra ' + fmt(hist[0]) + ' til ' + fmt(hist[hist.length - 1]) +
          ' de siste ' + (hist.length - 1) + ' dagene. Lavest: ' + fmt(hist[lowI]) + (firstDay + lowI >= 1 ? ' (' + Engine.dateText(firstDay + lowI, true) + ')' : '') + '.';
      } else {
        summary.textContent = '';
      }
      if (geom) geom.tip = function (i) {
        if (i >= hist.length) {
          // Framover: forventet kassa og det som forfaller den dagen
          var k = i - off, pd = state.day + k - 1;
          var ahead = [Engine.dateText(pd, true) + ' (om ' + (k - 1) + ' d)', 'Forventet kassa ' + fmt(proj[k])];
          (projDay[k] || []).slice(0, 3).forEach(function (it) { ahead.push((it.amount >= 0 ? '+' : '−') + short(Math.abs(it.amount)) + ' ' + it.text); });
          if ((projDay[k] || []).length > 3) ahead.push('… og ' + (projDay[k].length - 3) + ' til');
          return ahead;
        }
        var day = firstDay + i;
        var lines = [day >= 1 ? Engine.dateText(day, true) : 'Start', 'Kassa ' + fmt(hist[i])];
        if (events[i]) events[i].texts.slice(0, 2).forEach(function (t) { lines.push(t); });
        return lines;
      };
    }
    chartGeom = geom || null;
    // Holder du musa over grafen mens tiden går, oppdateres verdien i stedet for å forsvinne.
    if (chartMouse) chartHover(chartMouse); else chartLeave();
  }

  return { init: init, render: render };
})();
