// handheld.js: include this in a cartridge (games/<id>/index.html) to read the
// console's input. Plain script, no build step:
//
//   <script src="../../sdk/handheld.js"></script>
//   Handheld.on('press', (button) => ...)      a b c d l r select start up down left right
//   Handheld.on('release', (button) => ...)
//   Handheld.on('analog', (x, y) => ...)       x and y in -1..1, right and down positive
//   Handheld.on('pause' | 'resume', () => ...) the console opened or closed its own panel
//   Handheld.on('theme', (colors) => ...)      current colours of the plastic and buttons
//   Handheld.state                             everything that is held right now
(function () {
  const listeners = {};
  const state = {
    a: false, b: false, c: false, d: false, l: false, r: false, select: false, start: false,
    up: false, down: false, left: false, right: false, x: 0, y: 0,
  };

  function emit(type, ...args) {
    (listeners[type] || []).forEach((listener) => listener(...args));
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window.parent) return;   // only the console talks to us
    const message = e.data || {};
    if (message.type === 'press' || message.type === 'release') {
      if (!(message.button in state)) return;
      state[message.button] = message.type === 'press';
      emit(message.type, message.button);
    } else if (message.type === 'analog') {
      state.x = Number(message.x) || 0;
      state.y = Number(message.y) || 0;
      emit('analog', state.x, state.y);
    } else if (message.type === 'theme') {
      emit('theme', message.colors || {});
    } else if (message.type === 'pause' || message.type === 'resume') {
      emit(message.type);
    }
  });

  // The console owns all input: keys typed while the cartridge has focus go to it.
  for (const type of ['keydown', 'keyup']) {
    window.addEventListener(type, (e) => {
      if (e.repeat) return;
      window.parent.postMessage({ type: 'key', key: e.key, down: type === 'keydown' }, '*');
    });
  }

  window.Handheld = {
    state,
    on(type, listener) {
      (listeners[type] = listeners[type] || []).push(listener);
    },
  };
  window.parent.postMessage({ type: 'ready' }, '*');
})();
