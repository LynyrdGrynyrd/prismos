// The app without a network, in localStorage mode. composition/shell/OfflineSupport.tsx registers it as
// /sw.js?v=<build id>, so each build installs its own copy; team mode removes it.
//
// Pages come from the network whenever it answers: a deploy shows on the next visit. The saved copy of a
// page is for a request that fails, gets a server error or no answer in time, and it belongs to one build: a page that doesn't carry this
// build's id (<html data-build>) is never saved. A saved page keeps its own CSP header, whose nonce
// matches the scripts in it. API and account routes never pass through here.
const BUILD = new URL(self.location.href).searchParams.get('v');
const CACHE = `app-${BUILD}`;

// The server's page for a project holds the id and none of the project's data, so one page saved under
// a stand-in id serves them all.
const STAND_IN = 'offline-project';
const PROJECT_PAGE = /^\/pipeline\/([\w-]{1,128})(\/prism|\/financials|\/one-pager)?$/;
const PAGES = [
  '/dashboard', '/pipeline', '/portfolio', '/portfolio/review', '/ideas', '/strategy', '/scenarios', '/settings',
  '/calculators', '/methodology', '/case-study', '/capacity', '/migration',
  ...['', '/prism', '/financials', '/one-pager'].map((view) => `/pipeline/${STAND_IN}${view}`),
];
const NOT_SAVED = /^\/(?:api|sign-in|sign-up|reset-password|auth)(?:\/|$)/;
// Pages name their files as /_next/static/chunks/x.js, and scripts the ones they load later as static/chunks/x.js.
const FILES = /static\/(?:chunks|media)\/[\w.~-]+\.(?:js|css|woff2)/g;

/** How long a page may wait for the network when this browser has a copy of it. */
const PATIENCE_MS = 4_000;

const NO_COPY = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Offline | Pippin</title><style>:root{color-scheme:light dark}body{font:1rem/1.5 system-ui,sans-serif;max-width:32rem;margin:20vh auto;padding:0 1.5rem}</style></head>
<body><main><h1>You are offline</h1><p>This page is not saved in this browser. <a href="/dashboard">Open the dashboard</a></p></main></body></html>`;

/** Saves a page of this build. The answer is its text, or null for a redirect, an error or another build. */
async function savePage(cache, path, response) {
  if (!response.ok || response.redirected || !response.headers.get('Content-Type')?.startsWith('text/html')) return null;
  const copy = response.clone();
  const html = await response.text();
  if (!html.includes(`data-build="${BUILD}"`)) return null;
  await cache.put(path, copy);
  return html;
}

/** Every page, and every file they name, directly or through another script. One failure fails it all. */
async function saveApp() {
  const cache = await caches.open(CACHE);
  const files = new Set();
  const collect = (text) => {
    for (const [file] of text.matchAll(FILES)) files.add(`/_next/${file}`);
  };
  for (const path of PAGES) {
    const html = await savePage(cache, path, await fetch(path, { cache: 'no-store', priority: 'low' }));
    if (html === null) throw new Error(`${path} is not a page of build ${BUILD}`);
    collect(html);
  }
  // The set grows while it is walked, as scripts name more scripts.
  for (const file of files) {
    const response = await fetch(file, { priority: 'low' });
    if (!response.ok) throw new Error(`${file} answered ${response.status}`);
    if (file.endsWith('.js')) collect(await response.clone().text());
    await cache.put(file, response);
  }
}

async function dropOtherBuilds() {
  for (const key of await caches.keys()) if (key.startsWith('app-') && key !== CACHE) await caches.delete(key);
}

// Saving goes on behind the answer (waitUntil), so storage that is full or blocked never costs a page or a file.
async function answerPage(event, url) {
  const network = networkPage(event, url);
  // One that answers after the copy has been shown is saved all the same.
  event.waitUntil(network.catch(() => undefined));
  const late = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS));
  const inTime = await Promise.race([network, late]).catch(() => undefined);
  if (inTime && inTime.status < 500) return inTime;
  const saved = await savedPage(url.pathname).catch(() => undefined);
  if (saved) return saved;
  // No copy: whatever the network says, however late.
  return network.catch(() => new Response(NO_COPY, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
}

async function networkPage(event, { pathname: path, search }) {
  const response = await fetch(event.request);
  // The method pages are saved as they are visited; PAGES hold the rest. A page asked for with a query may
  // have it drawn in (/pipeline?stage=...), so it is not the plain page.
  if (!search && !PROJECT_PAGE.test(path)) {
    const copy = response.clone();
    event.waitUntil(caches.open(CACHE).then((cache) => savePage(cache, path, copy)));
  }
  return response;
}

async function savedPage(path) {
  const cache = await caches.open(CACHE);
  const exact = await cache.match(path);
  if (exact) return exact;
  const [, id, view = ''] = PROJECT_PAGE.exec(path) ?? [];
  const page = id && (await cache.match(`/pipeline/${STAND_IN}${view}`));
  return page && new Response((await page.text()).replaceAll(STAND_IN, id), { headers: page.headers });
}

/** Their names change with their contents, so a saved one is never out of date. */
async function answerFile(event) {
  const { request } = event;
  const saved = await caches.match(request, { cacheName: CACHE, ignoreSearch: true }).catch(() => undefined);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
  }
  return response;
}

self.addEventListener('install', (event) => {
  event.waitUntil(saveApp().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(dropOtherBuilds().then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const { pathname } = url;
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (pathname.startsWith('/_next/static/')) event.respondWith(answerFile(event));
  else if (request.mode === 'navigate' && !NOT_SAVED.test(pathname)) event.respondWith(answerPage(event, url));
});
