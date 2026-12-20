// Réseau d'abord (les mises à jour arrivent tout de suite), cache en secours hors ligne.
const CACHE = 'cra-v93';
const SHELL = ['./', './index.html', './styles.css', './app.js', './games.js', './config.js', './vibes.js', './fx.js', './ornaments.js', './slot.js', './audio.js', './intro.js', './coin.js', './quiz.js', './crash.js', './howto.js', './baccarat.js', './blackjack.js', './scratch.js', './roulette.js', './plinko.js', './vault.js', './poker.js', './hilo.js', './shell.js', './mines.js', './wheel.js', './paires.js', './bataille.js', './dice421.js', './penalty.js', './jongles.js', './hippodrome.js', './videopoker.js', './voyante.js', './trefle.js', './poches.js', './etoiles.js', './filantes.js', './trente.js', './finale.js', './arena.js', './img/d3-photo.jpg', './img/d17/1.jpg', './img/d17/2.jpg', './img/d17/3.jpg', './img/d17/4.jpg', './img/d17/5.jpg', './img/d17/6.jpg', './img/d17/7.jpg', './img/d17/8.jpg', './img/coin-chaton.jpg', './img/coin-pique.jpg',
  './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isFont = url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com');
  if (isFont) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res;
    })));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./index.html'))));
});
