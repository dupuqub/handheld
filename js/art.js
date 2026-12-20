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
