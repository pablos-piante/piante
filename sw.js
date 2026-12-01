/* Piante · funzionamento offline.
   Ad ogni nuova versione cambia CACHE: il telefono scarica i file nuovi.
   I dati (piante, storico, foto) stanno in IndexedDB e non vengono toccati. */
const CACHE='piante-1.0.0';
const FILES=[
  './',
  'app.js',
  'fonts/dancing-script-232636.woff2',
  'fonts/fonts.css',
  'fonts/ibm-plex-mono-171e02.woff2',
  'fonts/ibm-plex-mono-db14f4.woff2',
  'fonts/ibm-plex-mono-ed96d0.woff2',
  'fonts/newsreader-ead458.woff2',
  'fonts/oswald-a76891.woff2',
  'fonts/playfair-display-261aa2.woff2',
  'icons/icon-1024.png',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-32.png',
  'icons/icon-512.png',
  'img/adenia.webp',
  'img/albo.webp',
  'img/aloe.webp',
  'img/anthurium.webp',
  'img/bonsai.webp',
  'img/fockea.webp',
  'img/hedera.webp',
  'img/jacklyn.webp',
  'img/monstera.webp',
  'img/orchidea.webp',
  'img/sansevieria.webp',
  'img/zebrina.webp',
  'index.html',
  'manifest.webmanifest',
  'style.css',
];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener('message',e=>{if(e.data==='skip-waiting')self.skipWaiting()});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith(caches.match(r,{ignoreSearch:true}).then(m=>m||fetch(r).catch(()=>r.mode==='navigate'?caches.match('./'):Response.error())))});
