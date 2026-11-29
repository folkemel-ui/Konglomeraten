// Visning: tegner tilstanden og sender spillerens valg videre.
// UI endrer aldri tilstanden direkte – det går via Engine-funksjoner.
var UI = (function () {
  var el = {};
  var handlers = {};

  function $(id) { return document.getElementById(id); }

  function init(h) {
    handlers = h;
    ['day', 'weekday', 'money', 'biz-name', 'price', 'production', 'price-hint',
     'production-hint', 'facts', 'today', 'chart', 'log', 'save-status',
     'game-over', 'game-over-text'].forEach(function (id) { el[id] = $(id); });

    document.querySelectorAll('[data-speed]').forEach(function (btn) {
      btn.addEventListener('click', function () { handlers.setSpeed(Number(btn.dataset.speed)); });
    });

    document.querySelectorAll('[data-step]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handlers.step(btn.dataset.step, Number(btn.dataset.delta));
      });
    });

    el.price.addEventListener('change', function () { handlers.setPrice(Number(el.price.value)); });
    el.production.addEventListener('change', function () { handlers.setProduction(Number(el.production.value)); });
    el.production.max = Config.business.capacity;

    $('new-game').addEventListener('click', function () {
      if (confirm('Starte et nytt spill? Det lagrede spillet blir slettet.')) handlers.newGame();
    });
    $('restart').addEventListener('click', handlers.newGame);

    document.addEventListener('keydown', function (e) {
      if (e.code === 'Space' && e.target.tagName !== 'INPUT') {
        e.preventDefault();
        handlers.togglePause();
      }
    });

    window.addEventListener('resize', function () { if (lastState) drawChart(lastState); });
  }

  var lastState = null;
  var fmt = Engine.formatMoney;

  function render(state, speed) {
    lastState = state;
    var b = Config.business;
    var biz = state.business;

    el.day.textContent = 'Dag ' + state.day;
    el.weekday.textContent = Engine.weekday(state.day) + (Engine.isWeekend(state.day) ? ' (helg)' : '');
    el.money.textContent = fmt(state.money);
    el.money.classList.toggle('negative', state.money < 0);

    document.querySelectorAll('[data-speed]').forEach(function (btn) {
      btn.classList.toggle('active', Number(btn.dataset.speed) === speed);
    });

    el['biz-name'].textContent = biz.name;
    if (document.activeElement !== el.price) el.price.value = biz.price;
    if (document.activeElement !== el.production) el.production.value = biz.production;

    var margin = biz.price - b.unitCost;
    el['price-hint'].textContent = 'Kostnad ' + fmt(b.unitCost) + ' per kopp · fortjeneste ' + fmt(margin) + ' per solgte kopp';
    el['production-hint'].textContent = 'Maks ' + b.capacity + ' per dag · koster ' + fmt(biz.production * b.unitCost) + ' per dag';

    var daysToRent = Config.monthLength - ((state.day - 1) % Config.monthLength);
    setList(el.facts, [
      ['Forventede kunder i dag', '≈ ' + Math.round(Engine.expectedDemand(biz.price, state.day))],
      ['Neste husleie', fmt(b.rent) + ' om ' + daysToRent + (daysToRent === 1 ? ' dag' : ' dager'), daysToRent <= 3 && state.money < b.rent ? 'warn' : ''],
      ['Resultat denne måneden', fmt(state.month.revenue - state.month.cost), state.month.revenue - state.month.cost >= 0 ? 'good' : 'bad'],
      ['Solgt totalt', state.totals.sold.toLocaleString('nb-NO') + ' ' + b.unit]
    ]);

    var t = state.today;
    if (t) {
      var result = t.revenue - t.cost - t.rent;
      var rows = [
        ['Laget', t.produced + ' ' + b.unit],
        ['Kunder', t.demand],
        ['Solgt', t.sold + ' ' + b.unit],
        ['Tapte kunder (tomt)', t.lostCustomers, t.lostCustomers > 0 ? 'warn' : ''],
        ['Kastet', t.wasted + ' ' + b.unit, t.wasted > 0 ? 'warn' : ''],
        ['Inntekt', fmt(t.revenue), 'good'],
        ['Varekostnad', '−' + fmt(t.cost), 'bad']
      ];
      if (t.rent) rows.push(['Husleie', '−' + fmt(t.rent), 'bad']);
      rows.push(['Resultat', fmt(result), (result >= 0 ? 'good' : 'bad') + ' total']);
      setList(el.today, rows);
    } else {
      el.today.innerHTML = '<dt>Trykk 1x for å åpne dørene.</dt><dd></dd>';
    }

    el.log.innerHTML = '';
    state.log.forEach(function (entry) {
      var li = document.createElement('li');
      var d = document.createElement('span');
      d.className = 'day';
      d.textContent = 'Dag ' + entry.day;
      var txt = document.createElement('span');
      txt.className = entry.type;
      txt.textContent = entry.text;
      li.appendChild(d);
      li.appendChild(txt);
      el.log.appendChild(li);
    });

    drawChart(state);

    el['game-over'].classList.toggle('hidden', !state.gameOver);
    if (state.gameOver) {
      el['game-over-text'].textContent = biz.name + ' gikk konkurs på dag ' + state.day +
        '. Du solgte ' + state.totals.sold.toLocaleString('nb-NO') + ' ' + b.unit + ' totalt.';
    }
  }

  function setList(dl, rows) {
    dl.innerHTML = '';
    rows.forEach(function (r) {
      var dt = document.createElement('dt');
      var dd = document.createElement('dd');
      dt.textContent = r[0];
      dd.textContent = r[1];
      if (r[2]) {
        dd.className = r[2];
        if (r[2].indexOf('total') >= 0) dt.className = 'total';
      }
      dl.appendChild(dt);
      dl.appendChild(dd);
    });
  }

  function drawChart(state) {
    var c = el.chart;
    var dpr = window.devicePixelRatio || 1;
    var w = c.clientWidth, h = 180;
    c.width = w * dpr;
    c.height = h * dpr;
    var ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var data = state.history;
    var css = getComputedStyle(document.documentElement);
    var colMuted = css.getPropertyValue('--muted').trim();
    var colBorder = css.getPropertyValue('--border').trim();
    var colAccent = css.getPropertyValue('--accent').trim();
    var colBad = css.getPropertyValue('--bad').trim();

    var padL = 70, padR = 8, padT = 12, padB = 20;
    var min = Math.min(0, Math.min.apply(null, data));
    var max = Math.max(1000, Math.max.apply(null, data));
    var range = max - min || 1;
    var plotW = w - padL - padR, plotH = h - padT - padB;
    function x(i) { return padL + (data.length <= 1 ? 0 : i / (Config.historyLength - 1) * plotW); }
    function y(v) { return padT + (1 - (v - min) / range) * plotH; }

    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = colMuted;
    ctx.strokeStyle = colBorder;
    ctx.lineWidth = 1;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (var g = 0; g <= 3; g++) {
      var v = min + range * g / 3;
      var gy = Math.round(y(v)) + 0.5;
      ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(w - padR, gy); ctx.stroke();
      ctx.fillText(fmt(v), padL - 6, gy);
    }
    if (min < 0) {
      ctx.strokeStyle = colBad;
      var zy = Math.round(y(0)) + 0.5;
      ctx.beginPath(); ctx.moveTo(padL, zy); ctx.lineTo(w - padR, zy); ctx.stroke();
    }

    ctx.strokeStyle = colAccent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    data.forEach(function (v, i) { if (i === 0) ctx.moveTo(x(i), y(v)); else ctx.lineTo(x(i), y(v)); });
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = colMuted;
    ctx.fillText('Siste ' + data.length + ' dager', padL, h);
  }

  function setSaveStatus(text) {
    el['save-status'].textContent = text;
  }

  return { init: init, render: render, setSaveStatus: setSaveStatus };
})();
