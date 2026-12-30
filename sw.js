'use strict';
/* Zorgt dat Thuisbasis meteen opent en ook zonder internet werkt. De versie wordt bij het online zetten ingevuld. */
const VERSIE = 'b8ce74c322';
const CACHE = 'thuisbasis-' + VERSIE, LETTERS = 'thuisbasis-letters';
const BESTANDEN = ['index.html', 'style.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  ...['weergave', 'lib', 'data', 'voeding', 'wolk', 'store', 'kern', 'gymbie', 'agenda', 'melding', 'vandaag', 'week', 'erbij', 'eten', 'boodschappen', 'spullen', 'streep', 'scan', 'ik', 'deur', 'installeer', 'start'].map(n => `js/${n}.js`)];
const BASIS = new URL('./', self.location).href;

/* Alles of niets: een leeg of ontbrekend bestand houdt de nieuwe versie tegen. */
async function vul() {
  const c = await caches.open(CACHE);
  await Promise.all(BESTANDEN.map(async b => {
    const r = await fetch(new Request(BASIS + b, { cache: 'reload' })); if (!r.ok || !(await r.clone().arrayBuffer()).byteLength) throw new Error('Ontbreekt: ' + b);
    await c.put(BASIS + b, r);
  }));
}
self.addEventListener('install', e => e.waitUntil(vul()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('thuisbasis-') && k !== CACHE && k !== LETTERS) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'nu') self.skipWaiting(); });

/* Meldingen: tonen wat de server stuurt, en bij een tik Thuisbasis openen bij Vandaag. */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { /* dan een algemene tekst: de iPhone wil dat elke melding iets laat zien */ }
  e.waitUntil(self.registration.showNotification(d.titel || 'Thuisbasis', { body: d.tekst || (d.titel ? '' : 'Er is iets nieuws.'), tag: d.tag || 'thuisbasis', icon: BASIS + 'icons/icon-192.png', lang: 'nl' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const c = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find(x => x.url.startsWith(BASIS));
    if (c) try { c.postMessage('vandaag'); return await c.focus(); } catch { /* dan een nieuw venster */ }
    return self.clients.openWindow(BASIS + '#vandaag');
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') return e.respondWith(letters(r));
  if (!r.url.startsWith(BASIS)) return;
  const pad = r.mode === 'navigate' && u.pathname === new URL(BASIS).pathname ? 'index.html' : u.pathname.slice(new URL(BASIS).pathname.length);
  if (BESTANDEN.includes(pad)) e.respondWith(uitCache(pad, r));
});
async function uitCache(pad, r) {
  const c = await caches.open(CACHE), er = await c.match(BASIS + pad); if (er) return er;
  /* De cache kan door een andere app op hetzelfde adres gewist zijn: van internet halen en in één keer opnieuw vullen. */
  if (pad === 'index.html') vul().catch(() => {});
  return fetch(r);
}
async function letters(r) {
  const c = await caches.open(LETTERS), er = await c.match(r); if (er) return er;
  const n = await fetch(r); if (n.ok || n.type === 'opaque') c.put(r, n.clone()); return n;
}