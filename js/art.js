// art.js: loads the art layers and paints the recolourable ones.
// Recolourable layers are neutral grey with their middle tone at 50%. The
// 'overlay' blend turns 50% grey into exactly the chosen colour, lighter greys
// towards white and darker ones towards black, so the art keeps its light,
// shadow and gloss in any colour.

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`missing art: ${src}`));
    image.src = src;
  });
}

export function tint(canvas, image, color) {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext('2d');
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(image, 0, 0);
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'destination-in';   // back to the layer's own shape
  ctx.drawImage(image, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
}

// The original wells are baked into the plastic. Reuse one intact recess
// for all four caps so the rim, like the button, has a constant diameter.
export function placeWells(canvas, spec) {
  if (!spec.faceWells) return;
  const { origin, source, radius, texture } = spec.faceWells;
  const ctx = canvas.getContext('2d');
  const names = 'abcd';
  const [sx, sy] = origin[names.indexOf(source)];
  const well = document.createElement('canvas');
  well.width = well.height = radius * 2;
  // The outer half of the chosen well is clear of neighbouring rims. Mirror it
  // across the vertical axis to preserve the overhead lighting.
  const rim = well.getContext('2d');
  rim.drawImage(canvas, sx, sy - radius, radius, radius * 2, radius, 0, radius, radius * 2);
  rim.setTransform(-1, 0, 0, 1, radius, 0);
  rim.drawImage(canvas, sx, sy - radius, radius, radius * 2, 0, 0, radius, radius * 2);
  rim.resetTransform();
  // Fade the upper edge before it reaches the next row.
  rim.globalCompositeOperation = 'destination-in';
  const topInset = spec.faceWells.topInset ?? 0;
  rim.translate(radius, radius + topInset / 2);
  rim.scale(1, 1 - topInset / (2 * radius));
  rim.translate(-radius, -radius);
  const fade = rim.createRadialGradient(radius, radius, radius - 6, radius, radius, radius);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(1, 'transparent');
  rim.fillStyle = fade;
  rim.fillRect(0, -topInset * 2, well.width, well.height + topInset * 2);
  rim.resetTransform();
  const tile = document.createElement('canvas');
  tile.width = tile.height = 64;
  tile.getContext('2d').drawImage(canvas, -texture[0], -texture[1]);
  ctx.save();
  ctx.fillStyle = ctx.createPattern(tile, 'repeat');
  for (const [x, y] of origin) {
    ctx.beginPath();
    ctx.arc(x, y, radius + 5, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.restore();
  for (const name of names) {
    const x = spec[name].x * canvas.width;
    const y = spec[name].y * canvas.height;
    ctx.drawImage(well, x - radius, y - radius);
  }
}

// Carry the existing straight bezel finishes around the upper corners.
// Coordinates are in the uncropped 2880px landscape layer.
export function polishBezel(ctx) {
  const patch = ctx.getImageData(715, 38, 176, 245);
  const original = patch.data.slice();
  const stride = patch.width * 4;
  const at = (x, y) => (y - 38) * stride + (x - 715) * 4;
  function smooth(t) {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  }
  for (let y = 45; y < 260; y++) {
    for (let x = 728; x < 885; x++) {
      const dx = Math.max(828 - x, 0);
      const dy = Math.max(129 - y, 0);
      const depth = 66.5 - Math.hypot(dx, dy);
      if (depth < -34 || depth > 11) continue;
      const fade = smooth((depth + 34) / 9) * smooth((11 - depth) / 6)
        * smooth((885 - x) / 46) * smooth((260 - y) / 44) * smooth((y - 45) / 9);
      const top = dy * dy / (dx * dx + dy * dy);
      const offset = Math.floor(depth);
      const fraction = depth - offset;
      const sideIndex = at(762 + offset, 235);
      const topIndex = at(870, 63 + Math.max(-24, offset));
      const dest = at(x, y);
      for (let c = 0; c < 3; c++) {
        const s = sideIndex + c;
        const t = topIndex + c;
        const side = original[s] + fraction * (original[s + 4] - original[s]);
        const upper = original[t] + fraction * (original[t + stride] - original[t]);
        const finish = side + top * (upper - side);
        const plastic = original[at(717 + x % 9, y) + c];
        const target = plastic + smooth((depth + 17) / 12) * (finish - plastic);
        patch.data[dest + c] += fade * (target - original[dest + c]);
      }
    }
  }
  ctx.putImageData(patch, 715, 38, 13, 7, 157, 215);
}
