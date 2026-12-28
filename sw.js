const cacheName = 'couplefit-v67';
const shell = new Set([
  './', './nutrition-plan.mjs', './energy-diary.css', './energy-diary.mjs', './mobile-viewport.css', './mobile-viewport.js', './index.html', './assessment.html', './assistant.html', './assistant.css', './assistant.mjs', './assets/third-party/supabase-js/supabase.js', './assessment-page.css', './assessment-page.mjs', './scientific-assessment.mjs', './manifest.json', './icon.svg', './icon-192.png', './icon-512.png',
  './assets/ui/chat-paper.svg', './assets/ui/meal-cat-head.webp', './assets/ui/peach-days-picnic.webp', './health-workspace.css', './daily-checkin.css', './app-update.mjs', './supabase-client.mjs', './cloud.js', './daily-task-page.mjs', './pair-assessment.mjs','./pair-profiles.mjs','./meal-feedback.mjs','./analysis-disclosure.mjs','./energy-balance.mjs', './daily-score.mjs','./score-details.mjs','./sleep-sessions.mjs','./daily-energy-history.mjs','./journal-calendar.mjs','./assets/third-party/fullcalendar/calendar.mjs','./daily-messages.mjs','./daily-report-view.mjs','./health-motion.css','./health-motion.mjs','./assets/third-party/motion/motion.mjs', './health-daily-tasks.mjs', './photo-upload.mjs','./photo-url-cache.mjs','./photo-file-cache.mjs','./photo-file-storage.mjs','./assets/third-party/idb-keyval/idb-keyval.mjs', './connection-recovery.mjs',
  './assets/2d/avatar-male.webp', './assets/2d/avatar-female.webp',
].map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([...shell].map(url => new Request(url, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  url.search = '';
  const shellRequest = shell.has(url.href);
  const revalidate = shellRequest || request.mode === 'navigate';
  event.respondWith((async () => {
    try {
      return await fetch(request, revalidate ? {cache: 'no-cache'} : undefined);
    } catch {
      const cache = await caches.open(cacheName);
      return (await cache.match(shellRequest ? url.href : request)) ?? Response.error();
    }
  })());
});
