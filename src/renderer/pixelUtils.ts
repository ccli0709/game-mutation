import type { PaletteRamp } from '../core/schemas.ts';

export function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  size = 1,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), size, size);
}

export function rect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function ellipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
): void {
  ctx.fillStyle = color;
  const x0 = Math.floor(cx - rx);
  const x1 = Math.ceil(cx + rx);
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const dx = (x - cx) / Math.max(0.5, rx);
      const dy = (y - cy) / Math.max(0.5, ry);
      if (dx * dx + dy * dy <= 1.0) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

export function shadedBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  pal: PaletteRamp,
): void {
  ellipse(ctx, cx, cy, rx, ry, pal.shadow);
  ellipse(ctx, cx, cy - 0.8, rx * 0.9, ry * 0.88, pal.base);
  ellipse(ctx, cx - rx * 0.28, cy - ry * 0.3, Math.max(1.2, rx * 0.42), Math.max(1, ry * 0.36), pal.highlight);
}

export function capsule(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: number,
  color: string,
): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 1.4));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    ellipse(ctx, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, r, r, color);
  }
}

export function cuteEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  irisColor = '#1e112e',
  glintColor = '#ffffff',
): void {
  ellipse(ctx, x, y, r, r + 0.3, glintColor);
  ellipse(ctx, x + 0.3, y + 0.2, Math.max(0.8, r * 0.68), Math.max(0.8, r * 0.72), irisColor);
  px(ctx, x - Math.max(0.5, r * 0.3), y - Math.max(0.5, r * 0.3), glintColor, 1);
}

export function applySkinPattern(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pattern: 'smooth' | 'shell' | 'slime' | 'ribs' | 'cosmic' | 'lava',
  pal: PaletteRamp,
  seed: number,
): void {
  if (pattern === 'smooth') return;
  const rng = mulberry32(seed + 913);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';

  if (pattern === 'shell') {
    for (let i = 0; i < 16; i += 1) {
      const sx = 14 + rng() * (w - 28);
      const sy = 14 + rng() * (h - 24);
      ellipse(ctx, sx, sy, 1.3, 1, rng() > 0.5 ? pal.accent : pal.highlight);
    }
  } else if (pattern === 'slime') {
    for (let i = 0; i < 18; i += 1) {
      const sx = 16 + rng() * (w - 32);
      const sy = 16 + rng() * (h - 24);
      px(ctx, sx, sy, pal.highlight, rng() > 0.7 ? 2 : 1);
    }
  } else if (pattern === 'ribs') {
    for (let y = 24; y < h - 14; y += 5) {
      rect(ctx, 20, y, 24, 1, pal.shadow);
    }
  } else if (pattern === 'cosmic') {
    for (let i = 0; i < 20; i += 1) {
      const sx = 14 + rng() * (w - 28);
      const sy = 12 + rng() * (h - 20);
      px(ctx, sx, sy, rng() > 0.45 ? pal.accent : '#ffffff', 1);
    }
  } else if (pattern === 'lava') {
    for (let i = 0; i < 8; i += 1) {
      let lx = 18 + rng() * 28;
      let ly = 20 + rng() * 26;
      for (let s = 0; s < 5; s += 1) {
        px(ctx, lx, ly, s === 0 ? '#ffffff' : pal.accent, 1);
        lx += Math.round((rng() - 0.5) * 3);
        ly += Math.round((rng() - 0.3) * 3);
      }
    }
  }

  ctx.restore();
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * 4-neighbor auto-outline pass: makes ANY procedural combination of body parts
 * fuse together into a crisp, cohesive chibi pixel sprite!
 */
export function applyAutoOutline(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  outlineHex: string,
): void {
  const img = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const out = img.data;
  const [or, og, ob] = parseHex(outlineHex);

  const isOpaque = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return src[(y * w + x) * 4 + 3] > 20;
  };

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const idx = (y * w + x) * 4;
      if (src[idx + 3] > 20) continue;
      if (isOpaque(x - 1, y) || isOpaque(x + 1, y) || isOpaque(x, y - 1) || isOpaque(x, y + 1)) {
        out[idx] = or;
        out[idx + 1] = og;
        out[idx + 2] = ob;
        out[idx + 3] = 255;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
}
