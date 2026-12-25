// Keep the console and bundled test cartridge available after the first online launch.
// Bump cacheName when the file list or a cached file's meaning changes: activate
// deletes every older cache of ours, so a phone cannot keep serving the previous build.
const cacheName = 'poketo-shell-v5';
const controls = ['a', 'b', 'c', 'd', 'select', 'start', 'l', 'r'];
const layers = [
  'layout.json', 'logo.png', 'gamepads.png', 'part-joystick.png', 'part-pad.png',
  ...controls.map(key => 'labels/' + key + '.svg'),
  ...['h', 'v'].flatMap(side => [
    'body-' + side + '-fixed.png', 'body-' + side + '-plastic.png',
    ...controls.map(key => 'part-' + side + '-' + key + '.png'),
    ...controls.slice(0, 4).map(key => 'part-' + side + '-' + key + '-gloss.png'),
  ]),
];
const files = [
  './', 'index.html', 'art/icons/qr.svg', 'manifest.webmanifest', 'css/console.css',
  ...['pt', 'en'].map(code => 'i18n/' + code + '.json'),
  'games/list.json', 'games/input-test/', 'games/input-test/index.html', 'games/input-test/info.json', 'games/adventure/info.json', 'games/adventure/project.json',
  'engine/', 'engine/index.html', ...['main', 'loop', 'project', 'sim', 'cells', 'save', 'store', 'render', 'tiles', 'pieces', 'art', 'edit', 'editor', 'dropdown', 'veil'].map(name => 'engine/' + name + '.js'),
  'engine/art/sheets.json', ...['terrain', 'buildings', 'nature', 'hero', 'animations', 'items', 'crops'].map(name => 'engine/art/' + name + '_color.png'), 'sdk/handheld.js',
  ...['art', 'cartridge', 'curtain', 'custom', 'device', 'i18n', 'input', 'keyart', 'main', 'power', 'sound', 'splash', 'system'].map(name => 'js/' + name + '.js'),
  ...['192', '512', 'maskable'].map(name => 'art/icons/poketo-' + name + '.png'),
  ...layers.map(file => 'art/layers/' + file),
];
const urls = new Set(files.map(path => new URL(path, self.registration.scope).href));

// A connection can go silent without failing (a weak signal, a network that leads nowhere):
// no answer and no error, for minutes. When nothing has arrived for this long, the files
// kept on the phone are used...
const SILENCE = 4000;      // ms
// ...and for this long they are used at once: each new file would wait all over again.
const DONT_ASK = 60000;    // ms
let lastArrival = 0;       // when anything last came from the server, of any file
let dontAskUntil = 0;

self.addEventListener('install', event => {
  // Take over at once, so a fixed worker does not wait for every tab to close.
  self.skipWaiting();
  // no-cache: Pages lets browsers keep files for 10 minutes, and a copy that old would be
  // kept here together with the new ones.
  const fresh = files.map(path => new Request(path, { cache: 'no-cache' }));
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(fresh)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Old caches go: the previous build must not outlive this worker. Only ours: every
    // project published on this address shares the same storage.
    for (const name of await caches.keys()) {
      if (name.startsWith('poketo-shell-') && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  // A page opened with a query is still the same file: the console opens the engine as
  // engine/?project=games/adventure/. Keep and find pages by their address without it.
  const url = new URL(request.url);
  const key = request.mode === 'navigate' ? url.origin + url.pathname : request.url;
  if (request.method !== 'GET' || !urls.has(key)) return;
  event.respondWith(newest(request, key));
});

// The published file. The kept one, when the server fails, is silent or answers an error
// (which never takes a kept file's place).
async function newest(request, key) {
  if (request.destination === 'document') dontAskUntil = 0;   // the console starts: try again
  const cache = await caches.open(cacheName);
  const kept = await cache.match(key);
  if (kept && Date.now() < dontAskUntil) return kept;
  try {
    const response = await download(request, kept ? SILENCE : Infinity);
    if (!response.ok) return kept || response;
    await cache.put(key, response.clone()).catch(() => {});
    return response;
  } catch {
    return kept || Response.error();
  }
}

// Brings the whole file, or gives up after `patience` ms of silence. Silence is nothing
// arriving of any file: on a slow connection a file may only be waiting for the others.
async function download(request, patience) {
  const start = Date.now();
  const silence = new AbortController();
  const watch = setInterval(() => {
    if (Date.now() - Math.max(start, lastArrival) < patience) return;
    dontAskUntil = Date.now() + DONT_ASK;
    silence.abort();
  }, 250);
  try {
    // Revalidate with the server every time (Pages lets browsers keep files for 10
    // minutes): otherwise new art could meet an old layout.json, or the other way round.
    // A navigation request can't be copied with new options: fetch its URL instead.
    const response = await fetch(request.mode === 'navigate' ? request.url : request, { cache: 'no-cache', signal: silence.signal });
    lastArrival = Date.now();
    // Read a copy to the end, to hear every piece arrive: a file can stop halfway too.
    const reader = response.clone().body.getReader();
    while (!(await reader.read()).done) lastArrival = Date.now();
    return response;
  } finally {
    clearInterval(watch);
  }
}
