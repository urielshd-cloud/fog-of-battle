// Only in the installable build: offline copy, updates, and the install button. The game itself does not depend on it.
const pwa = (globalThis.pwa = { offer: null, async install() { const o = pwa.offer; pwa.offer = null; tell(); if (o) { o.prompt(); await o.userChoice; } } });
const tell = () => dispatchEvent(new Event('pwa'));
addEventListener('beforeinstallprompt', e => { e.preventDefault(); pwa.offer = e; tell(); });
addEventListener('appinstalled', () => { pwa.offer = null; tell(); });
navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear saved games when space is short

if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller; let turning = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !turning) { turning = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    // a new version waits until the player says so, or until the game is closed. Every move is already saved.
    const offer = w => { if (w && navigator.serviceWorker.controller) { pwa.update = () => w.postMessage('go'); tell(); } };
    offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
    let last = Date.now();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 6e5) { last = Date.now(); reg.update().catch(() => {}); } });
  }).catch(() => {});
}
