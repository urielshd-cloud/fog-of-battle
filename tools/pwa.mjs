// node tools/pwa.mjs [out] : writes the installable game to a folder that can be uploaded as is (default docs/).
// Name and version come from src/about.js. Paths are relative, so it also works under a sub folder.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { NAME, TAGLINE, VERSION } from '../src/about.js';
const out = process.argv[2] || 'docs', GROUND = '#143528';
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
for (const f of ['src', 'fonts', 'icons', 'style.css']) cpSync(f, `${out}/${f}`, { recursive: true });
writeFileSync(`${out}/.nojekyll`, '');

writeFileSync(`${out}/index.html`, `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<title>${NAME}</title>
<meta name="description" content="${TAGLINE}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="robots" content="noindex">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="${GROUND}">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icons/apple-180.png">
<link rel="stylesheet" href="style.css">
</head>
<body>
<main id="app"><div class="boot"><img src="icons/icon.svg" alt="" width="144" height="144"><h1>${NAME}</h1></div></main>
<div id="duel" hidden></div>
<dialog id="dlg" aria-labelledby="dlgT"></dialog>
<div id="say" class="sr" aria-live="polite"></div>
<script type="module" src="src/pwa.js"></script>
<script type="module" src="src/app.js"></script>
</body>
</html>
`);
const icon = (n, s, purpose) => ({ src: `icons/${n}-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose });
writeFileSync(`${out}/manifest.webmanifest`, JSON.stringify({
  id: './', name: NAME, short_name: NAME, description: TAGLINE, lang: 'he', dir: 'rtl', start_url: './', scope: './',
  display: 'fullscreen', display_override: ['fullscreen', 'standalone'], orientation: 'any', background_color: GROUND, theme_color: GROUND, categories: ['games'],
  icons: [icon('icon', 192, 'any'), icon('icon', 512, 'any'), icon('maskable', 192, 'maskable'), icon('maskable', 512, 'maskable')],
}, null, 1));

const walk = d => readdirSync(d).flatMap(f => (statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]));
const files = walk(out).filter(f => !f.endsWith('.nojekyll')).sort(), h = createHash('sha256');
for (const f of files) h.update(f.slice(out.length)).update(readFileSync(f));
const list = files.map(f => f.slice(out.length + 1)).map(f => (f === 'index.html' ? './' : f));
writeFileSync(`${out}/sw.js`, `// Written by tools/pwa.mjs. Keeps one complete copy of one version, so the game opens without a network and never mixes versions.
const COPY = 'fob-${VERSION}-${h.digest('hex').slice(0, 12)}', FILES = ${JSON.stringify(list)};
addEventListener('install', e => e.waitUntil(caches.open(COPY).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
addEventListener('message', e => { if (e.data === 'go') skipWaiting(); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('fob-') && k !== COPY).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(COPY).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
`);
console.log(out, NAME, VERSION, files.length + 1, 'files');
