// Build replaces these two constants with a content fingerprint and the
// complete static build manifest. The source fallback preserves the legacy
// health shell when served without a build.
const C = 'couplefit-v2'; // BUILD_CACHE_NAME
const appShell = ['./','./index.html','./manifest.json','./icon.svg','./pet-care.js']; // BUILD_PRECACHE
self.addEventListener('install', event => event.waitUntil(caches.open(C).then(cache => cache.addAll(appShell))));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => (key === 'couplefit-v2' || key.startsWith('couplefit-shell-')) && key !== C).map(key => caches.delete(key))))));
self.addEventListener('fetch', event => {
 const request=event.request, url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin) return;
 event.respondWith(fetch(request).catch(async()=>{
  const cache=await caches.open(C);
  // Only map the two known app navigations. Never turn a failed API request or
  // arbitrary path into a cached page, and never cache network responses here.
  if(request.mode==='navigate') {
   const scope=new URL(self.registration.scope);
   if(url.pathname===scope.pathname || url.pathname===new URL('index.html',scope).pathname)
    return (await cache.match(new URL('index.html',scope).href)) || Response.error();
   if(url.pathname===new URL('game/',scope).pathname || url.pathname===new URL('game/index.html',scope).pathname)
    return (await cache.match(new URL('game/index.html',scope).href)) || Response.error();
  }
  return (await cache.match(request)) || Response.error();
 }));
});
