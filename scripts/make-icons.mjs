// Draws the app icons (a cream bun spiral on a primary rounded square) with no image tooling.
// Run: node scripts/make-icons.mjs
import { PNG } from 'pngjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
mkdirSync(out, { recursive: true });

const PRIMARY = [0x8a, 0x3b, 0x12];
const CREAM = [0xff, 0xf8, 0xee];
const ACCENT = [0xe0, 0xa0, 0x30];

/** Coverage (0..1) of an Archimedean spiral of outer radius R centred in a size x size canvas. */
function spiralHit(x, y, size, R, turns, stroke) {
  const dx = x - size / 2;
  const dy = y - size / 2;
  const rho = Math.hypot(dx, dy);
  if (rho > R + stroke) return 0;
  const phi = Math.atan2(dy, dx); // -pi..pi
  const pitch = R / turns; // radial growth per full turn
  for (let k = -1; k <= turns + 1; k++) {
    const theta = phi + Math.PI * 2 * k;
    if (theta < 0) continue;
    const r = (pitch * theta) / (Math.PI * 2);
    if (r > R) continue;
    if (Math.abs(rho - r) <= stroke / 2) return 1;
  }
  return 0;
}

function roundedRectHit(x, y, size, radius) {
  const cx = Math.min(Math.max(x, radius), size - radius);
  const cy = Math.min(Math.max(y, radius), size - radius);
  return Math.hypot(x - cx, y - cy) <= radius ? 1 : 0;
}

function render(size, painter) {
  const png = new PNG({ width: size, height: size });
  const ss = 3;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const c = painter(px + (sx + 0.5) / ss, py + (sy + 0.5) / ss);
          r += c[0] * c[3];
          g += c[1] * c[3];
          b += c[2] * c[3];
          a += c[3];
        }
      }
      const n = ss * ss;
      const i = (py * size + px) * 4;
      png.data[i] = a ? Math.round(r / a) : 0;
      png.data[i + 1] = a ? Math.round(g / a) : 0;
      png.data[i + 2] = a ? Math.round(b / a) : 0;
      png.data[i + 3] = Math.round((a / n) * 255);
    }
  }
  return PNG.sync.write(png);
}

const save = (name, buf) => writeFileSync(join(out, name), buf);

// Store icon: rounded primary square with a cream spiral.
const icon = (size) =>
  render(size, (x, y) => {
    if (!roundedRectHit(x, y, size, size * 0.22)) return [0, 0, 0, 0];
    return spiralHit(x, y, size, size * 0.31, 3, size * 0.075) ? [...CREAM, 1] : [...PRIMARY, 1];
  });

save('icon.png', icon(1024));
save('favicon.png', icon(96));

// Adaptive icon layers (Android crops to a circle or squircle, so keep the art in the middle 60 percent).
save('android-icon-background.png', render(1024, () => [...PRIMARY, 1]));
save(
  'android-icon-foreground.png',
  render(1024, (x, y) => (spiralHit(x, y, 1024, 1024 * 0.25, 3, 1024 * 0.06) ? [...CREAM, 1] : [0, 0, 0, 0])),
);
save(
  'android-icon-monochrome.png',
  render(1024, (x, y) => (spiralHit(x, y, 1024, 1024 * 0.25, 3, 1024 * 0.06) ? [0, 0, 0, 1] : [0, 0, 0, 0])),
);

// Splash: a gold bun disc with a primary spiral, on the cream splash background.
save(
  'splash-icon.png',
  render(512, (x, y) => {
    const d = Math.hypot(x - 256, y - 256);
    if (d > 230) return [0, 0, 0, 0];
    return spiralHit(x, y, 512, 150, 3, 34) ? [...PRIMARY, 1] : [...ACCENT, 1];
  }),
);

console.log('icons written to', out);
