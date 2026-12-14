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
  ctx.beginPath();
  ctx.arc(x + size * 0.5, y + size * 0.5, Math.max(0.55, size * 0.56), 0, Math.PI * 2);
  ctx.fill();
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
  const r = Math.min(Math.abs(w), Math.abs(h)) * 0.35;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
  ctx.fill();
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
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.4, rx), Math.max(0.4, ry), 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Glossy Vinyl Toy shaded blob: deep base shadow, saturated body, and crisp jelly highlight.
 */
export function shadedBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  pal: PaletteRamp,
): void {
  ellipse(ctx, cx, cy, rx, ry, pal.shadow);
  ellipse(ctx, cx - rx * 0.04, cy - ry * 0.08, rx * 0.92, ry * 0.88, pal.base);
  // Crisp vinyl toy specular highlight
  ctx.save();
  ctx.translate(cx - rx * 0.28, cy - ry * 0.34);
  ctx.rotate(-0.45);
  ellipse(ctx, 0, 0, Math.max(1.2, rx * 0.36), Math.max(0.8, ry * 0.2), pal.highlight);
  ctx.restore();
  // Tiny bright sparkle dot
  ellipse(ctx, cx - rx * 0.52, cy - ry * 0.14, Math.max(0.6, rx * 0.1), Math.max(0.6, ry * 0.1), '#ffffff');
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
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, r * 2);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function cuteEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  irisColor = '#1c1229',
  glintColor = '#ffffff',
): void {
  ellipse(ctx, x, y, r, r * 1.08, '#1c1229');
  ellipse(ctx, x, y, r * 0.84, r * 0.92, glintColor);
  ellipse(ctx, x + r * 0.08, y + r * 0.06, Math.max(0.8, r * 0.58), Math.max(0.8, r * 0.64), irisColor);
  ellipse(ctx, x - r * 0.26, y - r * 0.28, Math.max(0.55, r * 0.28), Math.max(0.55, r * 0.28), '#ffffff');
  ellipse(ctx, x + r * 0.28, y + r * 0.26, Math.max(0.35, r * 0.14), Math.max(0.35, r * 0.14), '#ffffff');
}

/**
 * Comic halftone / vinyl pattern overlays masked cleanly onto the character silhouette.
 */
export function applySkinPattern(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pattern: 'smooth' | 'shell' | 'slime' | 'ribs' | 'cosmic' | 'lava',
  pal: PaletteRamp,
  seed: number,
): void {
  const rng = mulberry32(seed + 913);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';

  // Universal subtle comic halftone shadow band on bottom-right!
  ctx.fillStyle = 'rgba(28, 18, 41, 0.16)';
  for (let y = h * 0.52; y < h; y += 3.2) {
    for (let x = 8; x < w - 8; x += 3.2) {
      const offsetX = Math.floor(y / 3.2) % 2 === 0 ? 0 : 1.6;
      const dist = (y - h * 0.52) / (h * 0.48);
      if (dist > 0) {
        ctx.beginPath();
        ctx.arc(x + offsetX, y, Math.min(1.15, dist * 1.4), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  if (pattern === 'shell') {
    for (let i = 0; i < 14; i += 1) {
      const sx = 12 + rng() * (w - 24);
      const sy = 12 + rng() * (h - 22);
      ellipse(ctx, sx, sy, 1.5, 1.1, rng() > 0.5 ? pal.accent : pal.highlight);
    }
  } else if (pattern === 'slime') {
    for (let i = 0; i < 12; i += 1) {
      const sx = 14 + rng() * (w - 28);
      const sy = 14 + rng() * (h - 22);
      ellipse(ctx, sx, sy, 1.2 + rng() * 1.1, 0.9 + rng() * 0.8, 'rgba(255,255,255,0.55)');
    }
  } else if (pattern === 'ribs') {
    ctx.strokeStyle = 'rgba(28,18,41,0.18)';
    ctx.lineWidth = 1.2;
    for (let y = 22; y < h - 12; y += 5) {
      ctx.beginPath();
      ctx.moveTo(18, y);
      ctx.quadraticCurveTo(32, y + 2, 46, y);
      ctx.stroke();
    }
  } else if (pattern === 'cosmic') {
    for (let i = 0; i < 16; i += 1) {
      const sx = 12 + rng() * (w - 24);
      const sy = 10 + rng() * (h - 20);
      ellipse(ctx, sx, sy, 0.9 + rng() * 0.6, 0.9 + rng() * 0.6, rng() > 0.45 ? pal.accent : '#ffffff');
    }
  } else if (pattern === 'lava') {
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i += 1) {
      let lx = 18 + rng() * 28;
      let ly = 20 + rng() * 24;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      for (let s = 0; s < 3; s += 1) {
        lx += (rng() - 0.5) * 6;
        ly += (rng() - 0.3) * 5;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Generates a solid-color dilated silhouette mask from a source canvas using radial stamping.
 * Fast, GPU-friendly, and produces buttery-smooth vinyl sticker borders!
 */
export function buildSilhouetteMask(
  src: HTMLCanvasElement,
  expandPx: number,
  fillColor: string,
): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const mask = document.createElement('canvas');
  mask.width = w;
  mask.height = h;
  const mctx = mask.getContext('2d');
  if (!mctx) return mask;

  // First tint source into a solid silhouette helper
  const solid = document.createElement('canvas');
  solid.width = w;
  solid.height = h;
  const sctx = solid.getContext('2d');
  if (!sctx) return mask;
  sctx.drawImage(src, 0, 0);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = fillColor;
  sctx.fillRect(0, 0, w, h);

  // Stamp around circle for smooth thick comic/sticker border
  const steps = Math.max(12, Math.round(expandPx * 2.5));
  for (let i = 0; i < steps; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    mctx.drawImage(solid, Math.cos(a) * expandPx, Math.sin(a) * expandPx);
  }
  mctx.drawImage(solid, 0, 0);
  return mask;
}
