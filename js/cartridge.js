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

  // Puts a page on the screen in the place of the one that is there. Changing frame.src would
  // add each game to the browser's history: Back would then bring an old game to the screen
  // behind the console's back, instead of leaving the console.
  function show(address) {
    // Once the game is clicked, its page gets the keyboard and passes the keys on to this one
    // (sdk/handheld.js). It is about to go away: take the keyboard back.
    window.focus();
    frame.contentWindow.location.replace(new URL(address, location.href).href);
  }

  return {
    get path() { return path; },
    // Puts another cartridge in: the iframe loads it and says 'ready' again.
    load(next) {
      path = next;
      show(next);
    },
    // Takes the cartridge out: the screen is empty until another one is loaded.
    unload() {
      path = null;
      show('about:blank');
    },
    send(message) {
      frame.contentWindow?.postMessage(message, '*');
    },
  };
}
