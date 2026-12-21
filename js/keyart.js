// keyart.js: pictures of the console's buttons for the cartridges (Handheld.art). Each one
// is drawn from the device's own layers, as the button looks now: the user's colour, the
// gamepad profile's letters or artwork, the keyboard's key, the model (lying or standing).
// The game gets a PNG and puts it in its own page, so its own UI can go over it.

const glyphs = {};
function image(src) {
  if (!glyphs[src]) {
    glyphs[src] = new Promise((done) => {
      const img = new Image();
      img.onload = () => done(img);
      img.onerror = () => done(null);
      img.src = src;
    });
  }
  return glyphs[src];
}
const glyphUrl = (name) => new URL(`../art/layers/labels/${name}.svg`, import.meta.url).href;
const SPRITE = new URL('../art/layers/gamepads.png', import.meta.url).href;
const SIDE = 218;   // one face in gamepads.png

// Fits an image inside a box, centred, keeping its proportions (CSS contain).
function contain(ctx, img, x, y, w, h) {
  const scale = Math.min(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

// control: dev.controls[name]; name: the control ('a', 'l', ...); orientation: 'h' | 'v';
// face: [x, y] in gamepads.png when the profile draws this button, else null;
// switchDim: true for the Switch profile's faces.
export async function renderKey({ control, name, orientation, face, switchDim }) {
  const { el, cap, gloss } = control;
  const w = cap.width;
  const h = cap.height;
  const pad = Math.round(w * 0.08);   // room for the shadow
  const canvas = document.createElement('canvas');
  canvas.width = w + pad * 2;
  canvas.height = h + pad * 2;
  const ctx = canvas.getContext('2d');
  ctx.translate(pad, pad);
  const triangle = el.classList.contains('triangle');

  // The cap, with the device's drop shadow.
  ctx.save();
  ctx.shadowColor = 'rgb(0 0 0 / .35)';
  ctx.shadowOffsetX = w * 0.015;
  ctx.shadowOffsetY = w * 0.03;
  ctx.shadowBlur = w * 0.035;
  ctx.drawImage(cap, 0, 0, w, h);
  ctx.restore();

  // The label box: the whole button; on L and R moved off the cap's middle like on the device.
  const shift = triangle ? h * 0.145 * (orientation === 'v' ? 1 : -1) : 0;
  const label = el.querySelector('.control-label');
  const key = label?.dataset.key;
  if (key) {
    // Keyboard profile: the key's name, pressed into the cap.
    const size = parseFloat(label.style.getPropertyValue('--key-size')) || 30;
    const px = (w * size) / 100;
    const centreX = name === 'l' ? w * 0.65 / 2 : name === 'r' ? w * 0.35 + w * 0.65 / 2 : w / 2;
    const centreY = h / 2 + shift;
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.font = `800 ${px}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = triangle ? '#060608' : '#060608bb';
    ctx.fillText(key, centreX, centreY - px * 0.055);
    ctx.fillStyle = triangle ? '#aaa7a8' : '#ffffff9c';
    ctx.fillText(key, centreX, centreY + px * 0.065);
    ctx.fillStyle = triangle ? '#595758' : '#fafaf8';
    ctx.fillText(key, centreX, centreY);
    ctx.restore();
  } else if (face) {
    // A gamepad profile's own face, with its own light and ink (no gloss).
    const sprite = await image(SPRITE);
    if (sprite) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(sprite, face[0] - SIDE / 2, face[1] - SIDE / 2, SIDE, SIDE, 0, 0, w, h);
      if (switchDim) {
        const r = Math.min(w, h) / 2;
        const dim = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r);
        dim.addColorStop(0.63, 'rgb(0 0 0 / .27)');
        dim.addColorStop(0.76, 'rgb(0 0 0 / 0)');
        ctx.fillStyle = dim;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
    }
  } else if (label) {
    // Poketo's letters: white ink on the buttons, the shoulder's own colours on L and R.
    const glyph = await image(glyphUrl(name));
    if (glyph) {
      const ink = document.createElement('canvas');
      ink.width = w;
      ink.height = h;
      const inkCtx = ink.getContext('2d');
      contain(inkCtx, glyph, 0, 0, w, h);
      if (!triangle) {
        inkCtx.globalCompositeOperation = 'source-in';
        inkCtx.fillStyle = '#fafaf8';
        inkCtx.fillRect(0, 0, w, h);
      }
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.drawImage(ink, 0, shift);
      ctx.restore();
    }
  }

  // The highlights, over everything (not with a profile's own face).
  if (!face && !gloss.hidden) {
    await gloss.decode().catch(() => {});
    if (gloss.naturalWidth) ctx.drawImage(gloss, 0, 0, w, h);
  }
  return canvas.toDataURL('image/png');
}
