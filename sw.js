const C='couplefit-v2';
const appShell=['./','./index.html','./manifest.json','./icon.svg','./pet-care.js'];
self.addEventListener('install',event=>event.waitUntil(caches.open(C).then(cache=>cache.addAll(appShell))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('couplefit-')&&key!==C).map(key=>caches.delete(key))))));
self.addEventListener('fetch',event=>{
 if(event.request.method==='GET'&&new URL(event.request.url).origin===self.location.origin){
  event.respondWith(fetch(event.request).catch(()=>caches.match(event.request)));
 }
});
