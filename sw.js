/* Ronin of Two Shores. Bump VERSION whenever a shipped file changes.
   Never share caches between games or between live and preview scopes. */
'use strict';
const VERSION = '4.1.0-stormlights';
const ASSETS = [
  "index.html",
  "manifest.webmanifest",
  "THREE-LICENSE.txt",
  "rain/acts-d.js",
  "rain/alive.js",
  "rain/art/alive-balik.webp",
  "rain/art/alive-simit.webp",
  "rain/art/apple.png",
  "rain/art/arena-door.webp",
  "rain/art/arena-drone.webp",
  "rain/art/arena-shutter.webp",
  "rain/art/arena-steam.webp",
  "rain/art/b1-cinar.webp",
  "rain/art/b1-kos.webp",
  "rain/art/b1-tap.webp",
  "rain/art/b1-turnstile.webp",
  "rain/art/b2-burc.webp",
  "rain/art/b2-dev-kol.webp",
  "rain/art/b2-dev-maske-catlak.webp",
  "rain/art/b2-dev.webp",
  "rain/art/b2-kanat.webp",
  "rain/art/b2-moloz.webp",
  "rain/art/b2-serefe@2.webp",
  "rain/art/b2-taht@2.webp",
  "rain/art/b2-yilan-acik.webp",
  "rain/art/b2-yilan-kapali.webp",
  "rain/art/b2-yilan-pul.webp",
  "rain/art/b2-yumruk.webp",
  "rain/art/c-pillar.webp",
  "rain/art/coast0.webp",
  "rain/art/coast1.webp",
  "rain/art/coast2.webp",
  "rain/art/coast3.webp",
  "rain/art/coast4.webp",
  "rain/art/coast5.webp",
  "rain/art/coast6.webp",
  "rain/art/cover.webp",
  "rain/art/eaves.webp",
  "rain/art/emp10b.webp",
  "rain/art/emp11b.webp",
  "rain/art/emp12b.webp",
  "rain/art/emp13b.webp",
  "rain/art/emp7b.webp",
  "rain/art/emp8b.webp",
  "rain/art/emp9b.webp",
  "rain/art/emp9c.webp",
  "rain/art/empire0-cut.webp",
  "rain/art/empire0.webp",
  "rain/art/empire1-cut.webp",
  "rain/art/empire1.webp",
  "rain/art/empire2-cut.webp",
  "rain/art/empire2.webp",
  "rain/art/empire3.webp",
  "rain/art/empire4.webp",
  "rain/art/empire5-cut.webp",
  "rain/art/empire5.webp",
  "rain/art/empire6-cut.webp",
  "rain/art/empire6.webp",
  "rain/art/facades.webp",
  "rain/art/far-bosphorus.webp",
  "rain/art/far-harbor.webp",
  "rain/art/foe-body.webp",
  "rain/art/foe-bust-bronze.webp",
  "rain/art/foe-bust-brute.webp",
  "rain/art/foe-bust-drowned.webp",
  "rain/art/foe-bust-duelist.webp",
  "rain/art/foe-bust-engineer.webp",
  "rain/art/foe-bust-guard.webp",
  "rain/art/foe-bust-heavy.webp",
  "rain/art/foe-bust-hunter.webp",
  "rain/art/foe-bust-immortal.webp",
  "rain/art/foe-bust-mantis.webp",
  "rain/art/foe-bust-palace.webp",
  "rain/art/foe-bust-railhunter.webp",
  "rain/art/foe-bust-reaper.webp",
  "rain/art/foe-bust-ronin.webp",
  "rain/art/foe-bust-sentinel.webp",
  "rain/art/foe-bust-shade.webp",
  "rain/art/foe-bust-silk.webp",
  "rain/art/foe-bust-viper.webp",
  "rain/art/foe-bust-warden.webp",
  "rain/art/foe-limbs.webp",
  "rain/art/foe-relics.webp",
  "rain/art/ghost-hull.webp",
  "rain/art/glass.webp",
  "rain/art/harbor.webp",
  "rain/art/hero-cloth.webp",
  "rain/art/hero-head.webp",
  "rain/art/houses.webp",
  "rain/art/icon.png",
  "rain/art/keeper.webp",
  "rain/art/lantern.webp",
  "rain/art/last-ferry.webp",
  "rain/art/lay-dal.webp",
  "rain/art/lay-gemi.webp",
  "rain/art/lay-kandil.webp",
  "rain/art/lay-kubbe.webp",
  "rain/art/lay-kule.webp",
  "rain/art/lay-loko.webp",
  "rain/art/lay-minare.webp",
  "rain/art/lay-sanduka.webp",
  "rain/art/lay-sutun.webp",
  "rain/art/lay-vinc.webp",
  "rain/art/map0.jpg",
  "rain/art/map1.jpg",
  "rain/art/map10.jpg",
  "rain/art/map11.jpg",
  "rain/art/map12.jpg",
  "rain/art/map13.jpg",
  "rain/art/map2.jpg",
  "rain/art/map3.jpg",
  "rain/art/map4.jpg",
  "rain/art/map5.jpg",
  "rain/art/map6.jpg",
  "rain/art/map7.jpg",
  "rain/art/map8.jpg",
  "rain/art/map9.jpg",
  "rain/art/medusa-head.webp",
  "rain/art/mega-back.webp",
  "rain/art/mega-front.webp",
  "rain/art/near-bridge.webp",
  "rain/art/near-galata.webp",
  "rain/art/near-haydarpasa.webp",
  "rain/art/near-maiden.webp",
  "rain/art/near-ortakoy.webp",
  "rain/art/near-pier.webp",
  "rain/art/nf-angler-torso.webp",
  "rain/art/nf-cirak-torso.webp",
  "rain/art/nf-hamal-torso.webp",
  "rain/art/nf-hamal-tray.webp",
  "rain/art/nf-hezarfen-torso.webp",
  "rain/art/nf-hezarfen-wing.webp",
  "rain/art/nf-kangal-body.webp",
  "rain/art/nf-kangal-head.webp",
  "rain/art/nf-kangal-leg.webp",
  "rain/art/nf-kestane-cart.webp",
  "rain/art/nf-kestane-wheel.webp",
  "rain/art/nf-maw-head.webp",
  "rain/art/nf-maw-segment.webp",
  "rain/art/nf-tessera-body.webp",
  "rain/art/nf-topac-skirt.webp",
  "rain/art/nf-topac-torso.webp",
  "rain/art/nf-weaver-body.webp",
  "rain/art/nf-weaver-leg.webp",
  "rain/art/plane-tree.webp",
  "rain/art/quarter.webp",
  "rain/art/railcar.webp",
  "rain/art/ronin.webp",
  "rain/art/shore0.webp",
  "rain/art/shore1.webp",
  "rain/art/shore2.webp",
  "rain/art/shore3.webp",
  "rain/art/shore4.webp",
  "rain/art/shore5.webp",
  "rain/art/shore6.webp",
  "rain/art/sky-0.webp",
  "rain/art/sky-1.webp",
  "rain/art/sky-2.webp",
  "rain/art/sky-3.webp",
  "rain/art/sky-4.webp",
  "rain/art/sky-5.webp",
  "rain/art/sky-6.webp",
  "rain/art/sky12.webp",
  "rain/art/sky13.webp",
  "rain/art/sky7.webp",
  "rain/art/sky8.webp",
  "rain/art/sky9.webp",
  "rain/art/small.png",
  "rain/art/station.webp",
  "rain/art/strait.webp",
  "rain/art/title-back.webp",
  "rain/art/title-cat.webp",
  "rain/art/title-glow.webp",
  "rain/art/title-hero.webp",
  "rain/art/title-ribbon.webp",
  "rain/art/title-tail.webp",
  "rain/art/transit.webp",
  "rain/art/wharf.webp",
  "rain/art/z-arch.webp",
  "rain/art/z-bazaar.webp",
  "rain/art/z-cini.webp",
  "rain/art/z-cistern.webp",
  "rain/art/z-demir.webp",
  "rain/art/z-ferrydeck.webp",
  "rain/art/z-foundry.webp",
  "rain/art/z-ince1.webp",
  "rain/art/z-ince2.webp",
  "rain/art/z-ince3.webp",
  "rain/art/z-jetty.webp",
  "rain/art/z-kiremit.webp",
  "rain/art/z-kursun.webp",
  "rain/art/z-lead.webp",
  "rain/art/z-mermer.webp",
  "rain/art/z-rampart.webp",
  "rain/art/z-skylight.webp",
  "rain/art/z-tahta.webp",
  "rain/art/z-tas.webp",
  "rain/art/z-tiles.webp",
  "rain/art/z-timber.webp",
  "rain/art/z-tower.webp",
  "rain/art/z-tugla.webp",
  "rain/atlas.js",
  "rain/audio.js",
  "rain/bloom.js",
  "rain/boroughs.js",
  "rain/boss1.js",
  "rain/boss2.js",
  "rain/cats.js",
  "rain/city.js",
  "rain/contraptions.js",
  "rain/controls.js",
  "rain/decks.js",
  "rain/empire.js",
  "rain/encounters.js",
  "rain/feel.js",
  "rain/finale.js",
  "rain/foes.js",
  "rain/folk.js",
  "rain/ground.js",
  "rain/hero.js",
  "rain/hud.js",
  "rain/impact.js",
  "rain/instruments.js",
  "rain/journey.js",
  "rain/landmarks.js",
  "rain/lanterns.js",
  "rain/levels-a.js",
  "rain/levels-b.js",
  "rain/levels-c.js",
  "rain/levels-d.js",
  "rain/levels.js",
  "rain/main.js",
  "rain/moves.js",
  "rain/murals.js",
  "rain/newfoes.js",
  "rain/nocturne.js",
  "rain/parkour.js",
  "rain/passage.js",
  "rain/passengers.js",
  "rain/patrol.js",
  "rain/perches.js",
  "rain/rigging.js",
  "rain/scene.js",
  "rain/scenes-a.js",
  "rain/scenes-b.js",
  "rain/scenes-c.js",
  "rain/score.js",
  "rain/shapes.js",
  "rain/signal.js",
  "rain/sim.js",
  "rain/style.css",
  "rain/techniques.js",
  "rain/themes.js",
  "rain/three.js",
  "rain/title.js",
  "rain/unity.js",
  "rain/wake.js"
];
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'ronin-of-two-shores:' + encodeURIComponent(SCOPE.pathname) + ':';
const CACHE = PREFIX + VERSION;
const files = new Set(ASSETS.map(name => new URL(name, SCOPE).href));
const INDEX = new URL('index.html', SCOPE).href;

self.addEventListener('message',event=>{
  if(event.data==='ronin-edition'&&event.ports[0])event.ports[0].postMessage(VERSION);
});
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
