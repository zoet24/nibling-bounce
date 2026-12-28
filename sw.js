'use strict';
// Nibling Bounce. This keeps a copy of the game on the device, so it opens without internet.
// The copy is the page and every file it names. When the page changes, all of its files are fetched before any are used,
// so an old page never gets mixed up with new files. This file doesn't need changing for each update.

const CACHE = 'nibling-bounce';
const HOME = new URL('./', self.location).href;
const LOCAL = self.location.hostname === 'localhost';   // files change without a new ?v= while they're being worked on
const WAIT = 2500;   // how long opening the game waits for an update, in milliseconds. After that it's ready for next time.

const filesIn = html => [...html.matchAll(/(?:src|href)="([^":#]+)"/g)].map(m => new URL(m[1], HOME).href);

// Fetches the page, and its files if it has changed. Returns the page only if it turns out not to be the game.
async function update() {
  const r = await fetch(HOME, { cache: 'no-cache' });
  if (!r.ok) throw new Error('page ' + r.status);
  const html = await r.clone().text();
  if (!html.includes('<title>Nibling Bounce</title>')) return r;
  const cache = await caches.open(CACHE), saved = await cache.match(HOME), old = saved ? await saved.text() : '';
  if (old === html && !LOCAL) return null;
  const files = filesIn(html);
  await Promise.all(files.map(async f => {
    if (!LOCAL && await cache.match(f)) return;
    const got = await fetch(f, { cache: 'no-cache' });
    if (!got.ok) throw new Error(f + ' ' + got.status);
    await cache.put(f, got);
  }));
  await cache.put(HOME, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  // The last version's files stay too, in case it's still opening
  const keep = new Set([HOME, ...files, ...filesIn(old)]);
  for (const k of await cache.keys()) if (!keep.has(k.url)) await cache.delete(k);
  return null;
}

async function openGame(request, updating) {
  const cache = await caches.open(CACHE);
  if (!await cache.match(HOME)) return await updating.catch(() => null) || fetch(request);
  const other = await Promise.race([updating.catch(() => null), new Promise(r => setTimeout(r, WAIT, null))]);
  return other || cache.match(HOME);
}

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(update()); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;   // the leaderboard always needs the internet
  if (e.request.mode === 'navigate') {
    const page = url.origin + url.pathname;
    if (page !== HOME && page !== HOME + 'index.html') return;
    const updating = update();
    e.waitUntil(updating.catch(() => {}));
    e.respondWith(openGame(e.request, updating));
    return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request.url)).then(r => r || fetch(e.request)));
});
