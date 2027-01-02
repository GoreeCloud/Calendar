// Keeps one complete, verified copy of the app in the browser, so that it opens without a connection. It answers only for the
// app's own files. Events are never in here.
const PREFIX = 'calendar-app-', CACHE = PREFIX + VERSION, SCOPE = self.registration.scope;
const home = new URL('./', SCOPE).href, known = new Set(FILES.map(([path]) => new URL(path, SCOPE).href));

self.addEventListener('install', (event) => event.waitUntil(save()));
// Whole or not at all: a file that is missing or differs from the build stops the update, and the version before carries on.
async function save() {
  const cache = await caches.open(CACHE);
  try {
    await Promise.all(FILES.map(async ([path, integrity]) => {
      const response = await fetch(new Request(new URL(path, SCOPE), { cache: 'reload', credentials: 'same-origin', integrity }));
      if (!response.ok || response.redirected) throw Error(`can't keep ${path}`);
      await cache.put(new URL(path, SCOPE).href, response);
    }));
  } catch (error) { await caches.delete(CACHE); throw error; }
}
// A new version takes over when no page is open any more, so nothing changes under anybody's hands.
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (event) => {
  const { request } = event; if (request.method !== 'GET') return;
  const url = new URL(request.url); url.hash = ''; url.search = '';
  const address = url.href === new URL('index.html', SCOPE).href ? home : url.href;
  if (known.has(address)) event.respondWith(caches.open(CACHE).then((cache) => cache.match(address)).then((kept) => kept ?? fetch(request)));
});
