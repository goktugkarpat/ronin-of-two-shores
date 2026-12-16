/* Ronin of Two Shores. Bump VERSION whenever a shipped file changes.
   Never share caches between games or between live and preview scopes. */
'use strict';
const VERSION = '2.9.0-strait';
const ASSETS = [
  "index.html",
  "manifest.webmanifest",
  "THREE-LICENSE.txt",
  "rain/art/apple.png",
  "rain/art/cover.webp",
  "rain/art/facades.webp",
  "rain/art/foe-body.webp",
  "rain/art/foe-limbs.webp",
  "rain/art/foe-relics.webp",
  "rain/art/glass.webp",
  "rain/art/harbor.webp",
  "rain/art/hero-cloth.webp",
  "rain/art/hero-head.webp",
  "rain/art/houses.webp",
  "rain/art/icon.png",
  "rain/art/quarter.webp",
  "rain/art/railcar.webp",
  "rain/art/ronin.webp",
  "rain/art/small.png",
  "rain/art/station.webp",
  "rain/art/strait.webp",
  "rain/art/transit.webp",
  "rain/art/eaves.webp",
  "rain/art/wharf.webp",
  "rain/art/keeper.webp",
  "rain/art/lantern.webp",
  "rain/passage.js",
  "rain/audio.js",
  "rain/score.js",
  "rain/nocturne.js",
  "rain/art/shore0.webp",
  "rain/art/shore1.webp",
  "rain/art/shore2.webp",
  "rain/art/shore3.webp",
  "rain/art/shore4.webp",
  "rain/art/shore5.webp",
  "rain/art/shore6.webp",
  "rain/landmarks.js",
  "rain/city.js",
  "rain/controls.js",
  "rain/foes.js",
  "rain/cats.js",
  "rain/hero.js",
  "rain/impact.js",
  "rain/levels.js",
  "rain/atlas.js",
  "rain/art/map0.jpg",
  "rain/art/map1.jpg",
  "rain/art/map2.jpg",
  "rain/art/map3.jpg",
  "rain/art/map4.jpg",
  "rain/art/map5.jpg",
  "rain/art/map6.jpg",
  "rain/main.js",
  "rain/scene.js",
  "rain/sim.js",
  "rain/style.css",
  "rain/three.js"
];
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'ronin-of-two-shores:' + encodeURIComponent(SCOPE.pathname) + ':';
const CACHE = PREFIX + VERSION;
const files = new Set(ASSETS.map(name => new URL(name, SCOPE).href));
const INDEX = new URL('index.html', SCOPE).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // Cache.addAll is atomic. A missing file leaves the previous worker usable.
    const cache = await caches.open(CACHE);
    await cache.addAll(Array.from(files, url => new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith(PREFIX) && n !== CACHE)
      .map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

async function openGame(request) {
  // The original navigation URL keeps runtime options like ?sessiz intact.
  // The offline entry is the same transactionally installed file for all URLs.
  let response;
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 3500);
  try {
    response = await fetch(request,{cache:'no-store', signal:abort.signal});
    if (response.ok) return response;
  } catch (_) {
    // Fall through to the last complete edition of the game.
  } finally {
    clearTimeout(timeout);
  }
  return await (await caches.open(CACHE)).match(INDEX) || response || Response.error();
}
async function openAsset(request, key) {
  const entry = await (await caches.open(CACHE)).match(key);
  return entry || fetch(request);
}
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== SCOPE.origin) return;
  url.search = '';
  url.hash = '';
  if (url.href === SCOPE.href || url.href === INDEX) {
    event.respondWith(openGame(request));
  } else if (files.has(url.href)) {
    event.respondWith(openAsset(request, url.href));
  }
});
