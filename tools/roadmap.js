// Legger en fersk kopi av ROADMAP.md og commitene per fase inn i roadmap.html,
// så siden virker når den åpnes som fil.
// Bruk: node tools/roadmap.js          (oppdaterer siden)
//       node tools/roadmap.js --hook   (legger inn en git-hook som oppdaterer siden etter hver commit)
var fs = require('fs'), path = require('path'), cp = require('child_process');
var root = path.join(__dirname, '..');

if (process.argv.indexOf('--hook') >= 0) {
  var hook = path.join(root, '.git', 'hooks', 'post-commit');
  var line = 'node tools/roadmap.js >/dev/null 2>&1 || true';
  var old = fs.existsSync(hook) ? fs.readFileSync(hook, 'utf8') : '';
  if (old.indexOf(line) >= 0) { console.log('Hooken finnes allerede: ' + hook); process.exit(0); }
  var text = old ? old.replace(/\s*$/, '\n') : '#!/bin/sh\n';
  text += '# Oppdaterer roadmap.html (lokal fil, ikke i git) etter hver commit.\n' +
    'cd "$(git rev-parse --show-toplevel)" && [ -f roadmap.html ] && ' + line + '\n';
  fs.writeFileSync(hook, text);
  try { fs.chmodSync(hook, 0o755); } catch (e) { /* Windows */ }
  console.log('Hook lagt inn: ' + hook);
  process.exit(0);
}

var md = fs.readFileSync(path.join(root, 'ROADMAP.md'), 'utf8');
var file = path.join(root, 'roadmap.html');
var html = fs.readFileSync(file, 'utf8');

// Commitene per fase: «Fase N: …» først i meldingen. git log gir nyeste først.
var commits = {};
try {
  var log = cp.execSync('git log --format=%h%x09%cI%x09%s', { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  log.split('\n').forEach(function (l) {
    var p = l.split('\t'), m = p[2] && p[2].match(/^Fase (\d+)\b/);
    if (!m) return;
    var c = commits[m[1]] || (commits[m[1]] = { last: p[1], first: p[1], hash: p[0], subject: p[2], count: 0 });
    c.count++;
    c.first = p[1];
    // Hovedcommiten gir beskrivelsen, ikke «Fase N: ROADMAP».
    if (/:\s*ROADMAP\b/.test(c.subject) && !/:\s*ROADMAP\b/.test(p[2])) { c.hash = p[0]; c.subject = p[2]; }
  });
} catch (e) { console.warn('Fant ikke git-historikken, siden får ikke datoer.'); }

var json = JSON.stringify({ md: md, built: new Date().toISOString(), commits: commits }).replace(/<\//g, '<\\/');
var re = /(<script id="roadmap-data" type="application\/json">)[\s\S]*?(<\/script>)/;
if (!re.test(html)) { console.error('Fant ikke roadmap-data i roadmap.html'); process.exit(1); }
fs.writeFileSync(file, html.replace(re, function (m, a, b) { return a + json + b; }));
var phases = (md.match(/^## Fase \d+/gm) || []).length;
console.log('roadmap.html oppdatert: ' + phases + ' faser, ' + Object.keys(commits).length + ' med commits.');
