const VERSION='epo-tablettes-v57-logo-planche';
const CACHE=VERSION+'-'+self.registration.scope;
const SHELL=['./','./index.html','./manifest.webmanifest','./install.js','./ssuap.js','./inc-libre.js','./planche.js','./ssuap.css','./points-court.js','./auth.js','./roster.js','./report.js','./extras.js','./suivi.css','./theme.css','./icons/g2.png','./fonts/barlow-latin-400-normal.woff2','./fonts/barlow-latin-500-normal.woff2','./fonts/barlow-latin-600-normal.woff2','./fonts/barlow-latin-700-normal.woff2','./fonts/barlow-condensed-latin-600-normal.woff2','./fonts/barlow-condensed-latin-700-normal.woff2','./icons/icon-192.png','./icons/icon-512.png','./icons/apple-touch-icon.png'];
const LIBS=[
 'https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js',
 'https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore-compat.js',
 'https://www.gstatic.com/firebasejs/9.22.0/firebase-auth-compat.js',
 'https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js'
];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 // cache:'reload' : toujours les fichiers publiés, jamais une copie du cache HTTP du navigateur
 await cache.addAll(SHELL.map(path=>new Request(path,{cache:'reload'})));
 // These optional libraries must not block shell installation if a CDN is down.
 await Promise.allSettled(LIBS.map(async url=>{const response=await fetch(url,{mode:'cors'});if(response.ok)await cache.put(url,response);}));
 // Pas de skipWaiting automatique : la mise à jour s'applique quand l'utilisateur la demande ou à la réouverture.
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith('epo-tablettes-')&&k.endsWith('-'+self.registration.scope)&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);
 const isShell=url.origin===self.location.origin&&SHELL.some(path=>new URL(path,self.registration.scope).href===url.href);
 const isLib=LIBS.includes(url.href);
 if(!isShell&&!isLib)return; // Never intercept or cache evaluation API requests.
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const saved=await cache.match(req);if(saved)return saved;
  const response=await fetch(req);if(response.ok)await cache.put(req,response.clone());return response;
 })());
});



// Bouton « Mettre à jour » de l'appli : la nouvelle version prend la main tout de suite
self.addEventListener('message',event=>{if(event.data==='epo-update')self.skipWaiting();});
