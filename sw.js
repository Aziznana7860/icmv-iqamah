// Offline support: serve the app from cache, refresh the timetable when online.
const C='icmv-iqamah-v1';
const FILES=['./','index.html','app.css','app.js','timetable.json','manifest.webmanifest','icon-192.png','icon-512.png',
 'fonts/figtree.ttf','fonts/figtree_medium.ttf','fonts/figtree_semibold.ttf','fonts/figtree_bold.ttf','fonts/figtree_xbold.ttf',
 'fonts/ruqaa_bold.ttf','fonts/amiri.ttf','fonts/amiri_bold.ttf'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim();});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(u.origin!==location.origin) return;
  if(/timetable\.json$|\.html$|\/$|app\.(js|css)$/.test(u.pathname)){
    e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r;}).catch(()=>caches.match(e.request)));
  } else e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});
