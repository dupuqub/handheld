// cartridge.js: the game on the screen. A cartridge is a page in games/<id>/,
// loaded in an iframe, that talks to the console only through messages
// (sdk/handheld.js wraps them for the game).

export function createCartridge(screen, path, { onReady, onKey }) {
  const frame = document.createElement('iframe');
  frame.className = 'cartridge';
  frame.title = 'cartridge';
  frame.allow = 'autoplay; fullscreen; gamepad';
  frame.src = path;
  screen.append(frame);

  addEventListener('message', (e) => {
    if (e.source !== frame.contentWindow) return;   // only our cartridge talks to us
    const message = e.data || {};
    if (message.type === 'ready') onReady();
    else if (message.type === 'key') onKey(String(message.key), Boolean(message.down), message.code, message.location);
  });

  return {
    send(message) {
      frame.contentWindow?.postMessage(message, '*');
    },
  };
}
