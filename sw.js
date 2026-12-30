/* Opens the calculator without a connection. The page is answered from the copy kept here and looked up again behind it, so the next
   opening has the newest one; the bar in the page (?v=) asks for a given build at once. Only a page that carries a build is ever kept,
   so a Wi-Fi sign-in page or an error never takes its place. Other apps at this address have caches of their own: leave them alone. */
const CACHE = 'calculator-1', PAGE = self.registration.scope, FILES = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'touch-180.png'];
const buildOf = t => t.match(/<meta name="build" content="([\w.-]+)">/)?.[1];
const kept = async () => (await caches.open(CACHE)).match(PAGE);
/* strict: past every cache on the way */
async function fetchPage(strict) {
  const r = await fetch(strict ? PAGE + '?sw=' + Date.now() : PAGE, { cache: strict ? 'no-store' : 'no-cache' }), text = r.ok ? await r.text() : '', b = buildOf(text);
  if (!b) throw new Error('not the calculator');
  const old = await kept(); if (old && buildOf(await old.clone().text()) > b) return old;          // an older copy from a slow mirror
  const page = new Response(text, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  await (await caches.open(CACHE)).put(PAGE, page.clone()); return page;
}
async function open(want, e) {
  const hit = await kept();
  if (want && !(hit && buildOf(await hit.clone().text()) === want)) {
    const late = hit && new Promise(r => setTimeout(r, 8000, hit));
    return Promise.race([fetchPage(true).catch(() => hit || fetch(e.request)), ...(late ? [late] : [])]);
  }
  if (!hit) return fetchPage().catch(() => fetch(e.request));
  e.waitUntil(fetchPage().catch(() => {})); return hit;
}
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(Promise.all([fetchPage(true), caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {}))))])); });
self.addEventListener('activate', e => e.waitUntil(Promise.all([self.clients.claim(), caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('calculator-') && k !== CACHE).map(k => caches.delete(k))))])));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), at = u.origin + u.pathname; if (e.request.method !== 'GET' || !at.startsWith(PAGE)) return;
  if (e.request.mode === 'navigate') { if (at === PAGE || at === PAGE + 'index.html') e.respondWith(open(u.searchParams.get('v'), e)); }
  else if (FILES.includes(at.slice(PAGE.length))) e.respondWith(caches.open(CACHE).then(c => c.match(at)).then(r => r || fetch(e.request)));
});
