# FullCalendar Standard 6.1.22

Sources: https://github.com/fullcalendar/fullcalendar / https://fullcalendar.io/license

MIT licenses for core, daygrid, interaction and bundled Preact are preserved alongside the bundle. No Premium/Scheduler plugins. Exact dependency graph and registry integrity hashes are in build-package-lock.json.

Only the month view and date interactions are bundled. Application records, member selection, and existing API integration remain separate in journal-calendar.mjs and daily-task-page.mjs. Calendar rendering and month navigation reuse this established engine; no calendar/date arithmetic framework is recreated.

Rebuild in a temporary directory using the included build-entry.mjs and build-package-lock.json: install exact @fullcalendar/core, daygrid, interaction 6.1.22 and esbuild 0.25.12, then esbuild build-entry.mjs --bundle --format=esm --minify --legal-comments=linked --outfile=calendar.mjs. License files must remain with distribution. The browser loads the local bundle; no CDN runtime dependency or extra server is required.
