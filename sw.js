// Keep the console and bundled test cartridge available after the first online launch.
// Bump cacheName when the file list or a cached file's meaning changes: activate
// deletes every older cache, so a phone cannot keep serving the previous build.
const cacheName = 'poketo-shell-v3';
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
self.addEventListener('install', event => {
  // Take over at once, so a fixed worker does not wait for every tab to close.
  self.skipWaiting();
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Old caches go: the previous build must not outlive this worker.
    for (const name of await caches.keys()) if (name !== cacheName) await caches.delete(name);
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
  // Prefer published updates. Never replace a cached file with an error page.
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      // Revalidate with the server every time (Pages lets browsers keep files for 10
      // minutes): otherwise new art could meet an old layout.json, or the other way round.
      // A navigation request can't be copied with new options: fetch its URL instead.
      const response = await fetch(request.mode === 'navigate' ? request.url : request, { cache: 'no-cache' });
      if (response.ok) {
        await cache.put(key, response.clone()).catch(() => {});
        return response;
      }
      return (await cache.match(key)) || response;
    } catch {
      return (await cache.match(key)) || Response.error();
    }
  })());
});
