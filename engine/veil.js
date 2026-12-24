// veil.js: how a veil piece (roof top row, tree canopy) gets out of the hero's way. Not a smooth
// fade: a checkerboard dither in rings around the hero (the user's choice, 2026-12-24).
// At the hero's centre about 8% of the pixels stay; the dither thickens with distance
// until the piece is fully opaque again. Pure numbers here; render.js applies the mask.

// Pixels from the hero's centre where the veil is whole again: halfway through the
// neighbouring cells (the user's radius, 2026-12-24 — small, focused on the hero).
export const VEIL_RADIUS = 16;
// How much of the piece stays at the centre.
export const VEIL_CENTER = 0.08;   // almost clear, not perfect (the user, 2026-12-24)

// The share of pixels kept at `distance` pixels from the hero's centre.
export function veilCoverage(distance) {
  const t = Math.min(1, Math.max(0, distance / VEIL_RADIUS));
  return VEIL_CENTER + (1 - VEIL_CENTER) * t * t * (3 - 2 * t);   // smoothstep rings
}

// An 8×8 Bayer matrix, 0..63: the checkerboard. A pixel stays when its Bayer value,
// as a share, is under the coverage at its distance — so near the hero only the
// sparsest checks survive and the rings thicken outward.
const BAYER = [
  [0, 32, 8, 40, 2, 34, 10, 42], [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38], [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41], [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37], [63, 31, 55, 23, 61, 29, 53, 21],
];
export function veilKeeps(x, y, distance) {
  return BAYER[((y % 8) + 8) % 8][((x % 8) + 8) % 8] / 64 < veilCoverage(distance);
}
