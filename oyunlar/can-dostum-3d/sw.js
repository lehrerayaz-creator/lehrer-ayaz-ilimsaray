// Ağ öncelikli: yeni sürüm hemen gelir, çevrimdışıyken önbellek kullanılır.
const key='candostum-20261227';
self.oninstall=()=>self.skipWaiting();
self.onactivate=e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^(pati|candostum)-/.test(x)&&x!==key).map(x=>caches.delete(x)))).then(()=>clients.claim()));
self.onfetch=e=>{const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('.apk'))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(key).then(k=>k.put(e.request,c));}return r;}).catch(()=>caches.match(e.request).then(r=>r||Response.error())));};
