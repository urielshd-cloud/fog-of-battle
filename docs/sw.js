// Written by tools/pwa.mjs. Keeps one complete copy of one version, so the game opens without a network and never mixes versions.
const COPY = 'fob-0.5-e9d3c85f87f4', FILES = ["fonts/assistant-LICENSE.txt","fonts/assistant-hebrew-400.woff2","fonts/assistant-hebrew-600.woff2","fonts/assistant-hebrew-800.woff2","fonts/assistant-latin-400.woff2","fonts/assistant-latin-600.woff2","fonts/assistant-latin-800.woff2","fonts/frank-ruhl-libre-LICENSE.txt","fonts/frank-ruhl-libre-hebrew-900.woff2","fonts/frank-ruhl-libre-latin-900.woff2","icons/apple-180.png","icons/icon-192.png","icons/icon-512.png","icons/icon.svg","icons/maskable-192.png","icons/maskable-512.png","./","manifest.webmanifest","src/about.js","src/app.js","src/art.js","src/bot.js","src/drills.js","src/emblems.js","src/engine.js","src/formweights.js","src/portraits.js","src/pwa.js","src/transfer.js","style.css"];
addEventListener('install', e => e.waitUntil(caches.open(COPY).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
addEventListener('message', e => { if (e.data === 'go') skipWaiting(); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('fob-') && k !== COPY).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(COPY).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
