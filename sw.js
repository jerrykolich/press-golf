/* Lets PRE$$ reopen with no signal. Built so a phone can't get stuck on an old version:
   - The page always asks the network first. The saved copy is used only when that fails or takes over 4 seconds.
   - Scripts are saved under their ?v= stamp, and only if the stamp matches the file's sha1, so a wrong file is never kept.
   - A new page is saved only after all its scripts are, so the saved copy is always one complete version.
   To switch this off, publish a sw.js whose only code is:
     self.addEventListener('install', () => self.skipWaiting());
     self.addEventListener('activate', e => e.waitUntil(caches.delete('press').then(() => self.registration.unregister()))); */
const CACHE = 'press', WAIT = 4000;
const HOME = new URL('./', self.registration.scope).href;
const stamp = url => new URL(url).searchParams.get('v');

async function script(url) {
  const c = await caches.open(CACHE), hit = await c.match(url);
  if (hit) return hit;
  const r = await fetch(url, { cache: 'no-cache' });
  if (r.ok) {
    const h = await crypto.subtle.digest('SHA-1', await r.clone().arrayBuffer());
    const hex = [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
    if (hex.startsWith(stamp(url))) await c.put(url, r.clone());
  }
  return r;
}
// Save a freshly downloaded page, once every script it names is saved too. Then drop scripts no longer used.
async function keep(res) {
  const html = await res.clone().text();
  const urls = [...html.matchAll(/<script src="([^"]+\?v=[^"]+)"/g)].map(m => new URL(m[1], HOME).href);
  const c = await caches.open(CACHE);
  await Promise.all(urls.map(script));
  for (const u of urls) if (!(await c.match(u))) return;
  await c.put(HOME, res);
  for (const q of await c.keys()) if (q.url !== HOME && !urls.includes(q.url) && !q.url.includes('/live-sdk.js')) await c.delete(q);
}
async function download() {
  const r = await fetch(HOME, { cache: 'no-cache' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r;
}
async function page(e) {
  const net = download();
  e.waitUntil(net.then(r => keep(r.clone())).catch(() => {}));
  const saved = await (await caches.open(CACHE)).match(HOME);
  if (!saved) return net;
  return Promise.race([net.then(r => r.clone()).catch(() => saved), new Promise(r => setTimeout(() => r(saved), WAIT))]);
}
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(download().then(keep)); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const at = u.origin + u.pathname;
  if (e.request.mode === 'navigate' && (at === HOME || at === HOME + 'index.html')) e.respondWith(page(e));
  else if (/\.js$/.test(u.pathname) && stamp(u.href)) e.respondWith(script(u.href));
});
