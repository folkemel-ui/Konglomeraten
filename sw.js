// Service worker: gjør Konglomerat installerbart og spillbart uten nett.
// Strategi: nettet først (alltid nyeste versjon når du er på nett), mellomlageret når nettet er borte.
// Filene som index.html bruker, hentes og lagres ved installering, så alt finnes uten nett fra første gang.
var CACHE = 'konglomerat-v1';

function scoped(path) { return new URL(path, self.registration.scope).href; }

// Alle skript, stilark og ikoner index.html peker på (så listen aldri må holdes ved like for hånd).
function shellFiles() {
  return fetch(scoped('index.html'), { cache: 'no-cache' }).then(function (res) { return res.text(); }).then(function (html) {
    var files = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
    var re = /(?:src|href)="([^"#:]+\.(?:js|css|png|webmanifest))"/g, m;
    while ((m = re.exec(html))) if (files.indexOf(m[1]) < 0) files.push(m[1]);
    return files.map(scoped);
  });
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    shellFiles().then(function (files) {
      // cache: 'reload' – ikke ta med en gammel kopi fra nettleserens vanlige mellomlager.
      return caches.open(CACHE).then(function (cache) {
        return cache.addAll(files.map(function (f) { return new Request(f, { cache: 'reload' }); }));
      });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('konglomerat-') === 0 && k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  var url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/tests/') >= 0) return;   // testsidene går rett til serveren
  // En navigasjon kan ikke kopieres med nye valg, så den hentes via adressen.
  var net = req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache' }) : fetch(req, { cache: 'no-cache' });
  event.respondWith(
    net.then(function (res) {
      if (res && res.status === 200 && res.type === 'basic') {
        var copy = res.clone();
        event.waitUntil(caches.open(CACHE).then(function (cache) { return cache.put(req, copy); }).catch(function () {}));
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        if (req.mode === 'navigate') return caches.match(scoped('index.html'));
        return Response.error();
      });
    })
  );
});
