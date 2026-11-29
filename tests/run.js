// Automatiske tester for spillmotoren.
// Kjør med:  node tests/run.js        (eller: node tests/run.js stress  – bare tester med «stress» i navnet)
//
// Hver test får en egen, ren kopi av spillets logikk (alle js-filer unntatt visningen),
// med falsk localStorage og faste «tilfeldige» tall, så resultatet blir likt hver gang.
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');

// Last filene i samme rekkefølge som index.html, men hopp over visning og spill-løkke.
var html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
var FILES = (html.match(/src="js\/[^"]+\.js"/g) || [])
  .map(function (s) { return s.slice(5, -1); })
  .filter(function (f) { return !/\/(ui[^/]*|main)\.js$/.test(f); });
var SOURCES = FILES.map(function (f) {
  return new vm.Script(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
});

// Forutsigbare tilfeldige tall (mulberry32).
function seeded(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function fakeStorage(initial) {
  var data = Object.assign({}, initial || {});
  return {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
    setItem: function (k, v) { data[k] = String(v); },
    removeItem: function (k) { delete data[k]; },
    key: function (i) { return Object.keys(data)[i] || null; },
    get length() { return Object.keys(data).length; },
    _data: data
  };
}

// Lager en ny «verden» med spillets globale objekter (Config, Engine, Staff ...).
function world(opts) {
  opts = opts || {};
  var math = Object.create(Math);
  math.random = seeded(opts.seed || 42);
  var ctx = { console: console, Math: math, JSON: JSON, Date: Date, localStorage: fakeStorage(opts.storage) };
  vm.createContext(ctx);
  SOURCES.forEach(function (s) { s.runInContext(ctx); });
  // Globale `var` i skriptene blir egenskaper på ctx.
  ctx.rand = math.random;
  return ctx;
}

// ---------- Mini-testrammeverk ----------

var tests = [];
function test(name, fn) { tests.push({ name: name, fn: fn }); }

function fail(msg) { throw new Error(msg); }
var assert = {
  ok: function (v, msg) { if (!v) fail(msg || 'forventet sann verdi, fikk ' + v); },
  equal: function (a, b, msg) { if (a !== b) fail((msg ? msg + ': ' : '') + 'forventet ' + JSON.stringify(b) + ', fikk ' + JSON.stringify(a)); },
  near: function (a, b, tol, msg) { if (Math.abs(a - b) > tol) fail((msg ? msg + ': ' : '') + 'forventet ca. ' + b + ' (±' + tol + '), fikk ' + a); },
  above: function (a, b, msg) { if (!(a > b)) fail((msg ? msg + ': ' : '') + 'forventet mer enn ' + b + ', fikk ' + a); },
  below: function (a, b, msg) { if (!(a < b)) fail((msg ? msg + ': ' : '') + 'forventet mindre enn ' + b + ', fikk ' + a); },
  finite: function (v, msg) { if (typeof v !== 'number' || !isFinite(v)) fail((msg || 'tall') + ' er ikke et gyldig tall: ' + v); },
  throws: function (fn, msg) { var threw = false; try { fn(); } catch (e) { threw = true; } if (!threw) fail(msg || 'forventet feil'); }
};

// ---------- Hjelpere ----------

// Kjør n dager. Valg som dukker opp, løses med siste valg (vanligvis det «trygge»), med mindre pick er gitt.
function run(w, s, days, pick) {
  for (var i = 0; i < days && !s.gameOver; i++) {
    w.Engine.tick(s, w.rand);
    while (s.decisions.length && !s.gameOver) {
      var d = s.decisions[0];
      var choice = pick ? pick(d) : d.choices[d.choices.length - 1].id;
      w.Engine.resolveDecision(s, d.id, choice);
    }
  }
  return s;
}

function noNaN(obj, where) {
  Object.keys(obj).forEach(function (k) {
    var v = obj[k];
    if (typeof v === 'number' && !isFinite(v)) fail((where || 'state') + '.' + k + ' er ' + v);
  });
}

module.exports = { test: test, assert: assert, world: world, run: run, noNaN: noNaN, fakeStorage: fakeStorage };

// ---------- Kjør alle testfiler ----------

if (require.main === module) {
  fs.readdirSync(__dirname).filter(function (f) { return /\.test\.js$/.test(f); }).sort().forEach(function (f) {
    require(path.join(__dirname, f));
  });
  var filter = process.argv[2];
  var selected = tests.filter(function (t) { return !filter || t.name.toLowerCase().indexOf(filter.toLowerCase()) >= 0; });
  var failed = 0;
  var start = Date.now();
  function report(t, e) {
    if (!e) { console.log('  ✓ ' + t.name); return; }
    failed++;
    console.log('  ✗ ' + t.name);
    console.log('      ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n      ') : e));
  }
  // Tester kjøres etter hverandre. En test kan returnere et løfte (Promise) hvis den er asynkron.
  (async function () {
    for (var i = 0; i < selected.length; i++) {
      var t = selected[i];
      try {
        var r = t.fn();
        if (r && typeof r.then === 'function') await r;
        report(t, null);
      } catch (e) {
        report(t, e);
      }
    }
    console.log('\n' + (selected.length - failed) + ' av ' + selected.length + ' tester bestod (' + (Date.now() - start) + ' ms).');
    process.exitCode = failed ? 1 : 0;
  })();
}
