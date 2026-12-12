// Legger en fersk kopi av ROADMAP.md inn i roadmap.html, så siden virker når den åpnes som fil.
// Bruk: node tools/roadmap.js
var fs = require('fs'), path = require('path');
var root = path.join(__dirname, '..');
var md = fs.readFileSync(path.join(root, 'ROADMAP.md'), 'utf8');
var file = path.join(root, 'roadmap.html');
var html = fs.readFileSync(file, 'utf8');
var json = JSON.stringify({ md: md, built: new Date().toISOString() }).replace(/<\//g, '<\\/');
var re = /(<script id="roadmap-data" type="application\/json">)[\s\S]*?(<\/script>)/;
if (!re.test(html)) { console.error('Fant ikke roadmap-data i roadmap.html'); process.exit(1); }
fs.writeFileSync(file, html.replace(re, function (m, a, b) { return a + json + b; }));
var phases = (md.match(/^## Fase \d+/gm) || []).length;
console.log('roadmap.html oppdatert: ' + phases + ' faser.');
