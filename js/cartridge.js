// cartridge.js: the game on the screen. A cartridge is a page in games/<id>/,
// loaded in an iframe, that talks to the console only through messages
// (sdk/handheld.js wraps them for the game).

// path may be null: the console then starts with no cartridge (in the Library).
export function createCartridge(screen, path, { onReady, onKey, onExit, onSystemButtons, onDevMode, onHints, onBadges }) {
  const frame = document.createElement('iframe');
  frame.className = 'cartridge';
  frame.title = 'cartridge';
  frame.allow = 'autoplay; fullscreen; gamepad; web-share';   // web-share: Dev Mode exports a project
  frame.src = path || 'about:blank';
  screen.append(frame);

  addEventListener('message', (e) => {
    if (e.source !== frame.contentWindow) return;   // only our cartridge talks to us
    const message = e.data || {};
    if (message.type === 'ready') onReady();
    else if (message.type === 'exit') onExit?.();
    else if (message.type === 'pointer-moved') dispatchEvent(new Event('poketo-pointer-moved'));
    else if (message.type === 'dev-mode') onDevMode?.(Boolean(message.on));
    else if (message.type === 'hints') onHints?.(Array.isArray(message.items) ? message.items : []);
    else if (message.type === 'badges') {
      const place = (at) => (at && Number.isFinite(at.x) && Number.isFinite(at.y) ? { x: at.x, y: at.y } : null);
      const items = Array.isArray(message.items) ? message.items : [];
      const size = (value) => (Number.isFinite(value) ? Math.min(20, Math.max(2, value)) : null);
      onBadges?.(items.filter((item) => typeof item?.button === 'string').map((item) => ({ button: item.button, at: place(item.at), size: size(item.size) })));
    }
    else if (message.type === 'system-buttons') onSystemButtons?.(Boolean(message.take));
    else if (message.type === 'key') onKey(String(message.key), Boolean(message.down), message.code, message.location);
  });

  return {
    get path() { return path; },
    // Puts another cartridge in: the iframe loads it and says 'ready' again.
    load(next) {
      path = next;
      frame.src = next;
    },
    // Takes the cartridge out: the screen is empty until another one is loaded.
    unload() {
      path = null;
      frame.src = 'about:blank';
    },
    send(message) {
      frame.contentWindow?.postMessage(message, '*');
    },
  };
}
