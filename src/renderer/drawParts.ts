import type { PaletteRamp, ResolvedLayer } from '../core/schemas.ts';
import { capsule, cuteEye, ellipse, mulberry32, px, rect, shadedBlob } from './pixelUtils.ts';

function drawGlassRimEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  pal: PaletteRamp,
  options?: { specArc?: boolean; bounceArc?: boolean; dot?: boolean; lineWidth?: number },
): void {
  const { specArc = true, bounceArc = true, dot = true, lineWidth = 1.15 } = options ?? {};
  ctx.save();
  ctx.lineCap = 'round';

  // Subtle tinted Fresnel outer edge (no interior fill!)
  ctx.strokeStyle = pal.accent;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Thin crisp white rim reflection
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = 0.52;
  ctx.lineWidth = Math.max(0.6, lineWidth * 0.55);
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.5, rx - 0.55), Math.max(0.5, ry - 0.55), 0, 0, Math.PI * 2);
  ctx.stroke();

  // Top-left bright specular arc
  if (specArc) {
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = Math.max(0.9, lineWidth * 1.15);
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy,
      Math.max(0.5, rx - 1.5),
      Math.max(0.5, ry - 1.5),
      0,
      Math.PI * 1.08,
      Math.PI * 1.52,
    );
    ctx.stroke();
  }

  // Bottom-right subtle bounce reflection arc
  if (bounceArc) {
    ctx.strokeStyle = pal.accent;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = Math.max(0.75, lineWidth * 0.85);
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy,
      Math.max(0.5, rx - 1.3),
      Math.max(0.5, ry - 1.3),
      0,
      Math.PI * 0.14,
      Math.PI * 0.42,
    );
    ctx.stroke();
  }

  // Tiny specular sparkle dot
  if (dot) {
    ctx.globalAlpha = 0.95;
    ellipse(ctx, cx - rx * 0.62, cy - ry * 0.18, Math.max(0.55, rx * 0.08), Math.max(0.55, ry * 0.08), '#ffffff');
  }

  ctx.restore();
}

function drawSlimeEyes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  variant: 'round' | 'sleepy' | 'star' = 'round',
): void {
  if (variant === 'sleepy') {
    // 2 號夥伴：半睜懶散豎瞳
    ellipse(ctx, x - 5, y + 1.5, 2.7, 2.0, '#1c1229');
    ellipse(ctx, x + 5, y + 1.5, 2.7, 2.0, '#1c1229');
    rect(ctx, x - 8, y - 0.5, 6, 1.4, '#36586e');
    rect(ctx, x + 2, y - 0.5, 6, 1.4, '#36586e');
    px(ctx, x - 5.5, y + 1, '#ffffff', 1.4);
    px(ctx, x + 4.5, y + 1, '#ffffff', 1.4);
  } else if (variant === 'star') {
    // 3 號夥伴：星星豆豆眼
    ellipse(ctx, x - 5, y + 1, 2.9, 2.9, '#1c1229');
    ellipse(ctx, x + 5, y + 1, 2.9, 2.9, '#1c1229');
    ellipse(ctx, x - 5, y + 1, 1.2, 2.1, '#ffe94f');
    ellipse(ctx, x - 5, y + 1, 2.1, 1.2, '#ffe94f');
    ellipse(ctx, x + 5, y + 1, 1.2, 2.1, '#ffe94f');
    ellipse(ctx, x + 5, y + 1, 2.1, 1.2, '#ffe94f');
    px(ctx, x - 6, y - 0.2, '#ffffff', 1);
    px(ctx, x + 4, y - 0.2, '#ffffff', 1);
  } else {
    // 1 號主角：圓亮瞳孔
    cuteEye(ctx, x - 5, y + 1, 2.7);
    cuteEye(ctx, x + 5, y + 1, 2.7);
  }
}

export function drawLayer(
  ctx: CanvasRenderingContext2D,
  layer: ResolvedLayer,
  pal: PaletteRamp,
): void {
  const { x, y } = layer.anchor;
  const tier = layer.tier;
  const rng = mulberry32(layer.seed + tier * 31);

  switch (layer.drawKind) {
    // ───────── BACK ─────────
    case 'back_sprout': {
      capsule(ctx, x, y - 2, x + 2, y - 10, 1.1, '#4cd964');
      ellipse(ctx, x - 3, y - 11, 3, 2, '#69f08a');
      ellipse(ctx, x + 5, y - 10, 3, 2, '#4cd964');
      break;
    }
    case 'back_elytra': {
      const spread = 11 + tier * 2;
      ellipse(ctx, x - spread, y - 2, 6 + tier, 9 + tier, pal.shadow);
      ellipse(ctx, x - spread + 1, y - 3, 5 + tier * 0.7, 8 + tier * 0.6, pal.base);
      ellipse(ctx, x + spread, y - 2, 6 + tier, 9 + tier, pal.shadow);
      ellipse(ctx, x + spread - 1, y - 3, 5 + tier * 0.7, 8 + tier * 0.6, pal.base);
      ellipse(ctx, x - spread, y - 1, 2, 2, pal.accent);
      ellipse(ctx, x + spread, y - 1, 2, 2, pal.accent);
      if (tier >= 2) {
        ellipse(ctx, x - spread - 1, y + 4, 1.5, 1.5, pal.accent);
        ellipse(ctx, x + spread + 1, y + 4, 1.5, 1.5, pal.accent);
      }
      break;
    }
    case 'back_coral': {
      for (const side of [-1, 1]) {
        capsule(ctx, x + side * 8, y + 2, x + side * 14, y - 8 - tier * 2, 2.2, pal.accent);
        capsule(ctx, x + side * 11, y - 3, x + side * 18, y - 5 - tier, 1.6, pal.accent);
        if (tier >= 2) {
          capsule(ctx, x + side * 12, y - 6, x + side * 10, y - 14, 1.5, '#ff99d6');
        }
        ellipse(ctx, x + side * 14, y - 10 - tier * 2, 2, 2, '#ffffff');
      }
      break;
    }
    case 'back_bone_wings': {
      for (const side of [-1, 1]) {
        capsule(ctx, x + side * 6, y, x + side * (16 + tier * 2), y - 11 - tier * 2, 2, '#fff4de');
        capsule(ctx, x + side * (15 + tier * 2), y - 10 - tier * 2, x + side * (18 + tier * 2), y + 4, 1.6, '#d9cce8');
        capsule(ctx, x + side * 10, y - 5, x + side * (14 + tier), y + 6, 1.3, '#fff4de');
        if (tier >= 3) {
          ellipse(ctx, x + side * 15, y - 2, 2.5, 2.5, pal.accent);
        }
      }
      break;
    }
    case 'back_void_wings': {
      for (const side of [-1, 1]) {
        ellipse(ctx, x + side * (13 + tier * 2), y - 4, 8 + tier, 10 + tier, '#331166');
        ellipse(ctx, x + side * (13 + tier * 2), y - 5, 6 + tier, 7 + tier, '#5a22b0');
        cuteEye(ctx, x + side * (14 + tier), y - 4, 2.8 + tier * 0.4, '#120821', pal.accent);
      }
      break;
    }
    case 'back_magma_spikes': {
      const count = 2 + tier;
      for (let i = 0; i < count; i += 1) {
        const sy = y - 14 + i * 7;
        const sx = x - 11 - (i % 2) * 2;
        capsule(ctx, sx + 5, sy + 2, sx - 3 - tier, sy - 3, 2.4, '#ff4252');
        px(ctx, sx - 3 - tier, sy - 3, '#ffe94f', 2);
      }
      break;
    }

    // ───────── TAIL ─────────
    case 'tail_pom': {
      if (layer.translucent) {
        drawGlassRimEllipse(ctx, x - 9, y - 0.5, 3.8 + tier * 0.4, 3.8 + tier * 0.4, pal, {
          bounceArc: false,
          dot: false,
          lineWidth: 0.95,
        });
      } else {
        capsule(ctx, x, y, x - 9, y + 1, 2, pal.shadow);
        shadedBlob(ctx, x - 11, y - 1, 4 + tier * 0.5, 4 + tier * 0.5, pal);
      }
      break;
    }
    case 'tail_scorpion': {
      capsule(ctx, x, y, x - 10, y - 2, 2.6, pal.shadow);
      capsule(ctx, x - 10, y - 2, x - 14, y - 12 - tier * 2, 2.4, pal.base);
      capsule(ctx, x - 14, y - 12 - tier * 2, x - 7, y - 17 - tier * 2, 2.1, pal.base);
      ellipse(ctx, x - 6, y - 17 - tier * 2, 2.6, 2.6, pal.accent);
      px(ctx, x - 4, y - 18 - tier * 2, '#ffffff', 1);
      break;
    }
    case 'tail_angler': {
      capsule(ctx, x, y, x - 11, y - 6, 1.8, pal.shadow);
      capsule(ctx, x - 11, y - 6, x - 15, y - 14 - tier, 1.4, pal.base);
      ellipse(ctx, x - 15, y - 16 - tier, 3 + tier * 0.6, 3 + tier * 0.6, pal.accent);
      px(ctx, x - 16, y - 17 - tier, '#ffffff', 1);
      break;
    }
    case 'tail_bone': {
      for (let i = 0; i < 3 + tier; i += 1) {
        const tx = x - 4 - i * 4;
        const ty = y + (i % 2 === 0 ? 1 : -1);
        ellipse(ctx, tx, ty, 2.2, 2.2, i % 2 === 0 ? '#fff4de' : '#d5c7e3');
      }
      ellipse(ctx, x - 16 - tier * 2, y, 2.8, 2.8, pal.accent);
      break;
    }
    case 'tail_void': {
      capsule(ctx, x, y, x - 12, y - 5, 2.4, '#4b2396');
      capsule(ctx, x - 12, y - 5, x - 15, y - 12, 2.8, '#8a4dff');
      cuteEye(ctx, x - 15, y - 12, 3.2, '#120821', '#9bff3b');
      break;
    }
    case 'tail_magma': {
      capsule(ctx, x, y, x - 12, y - 4, 2, '#7d1633');
      ellipse(ctx, x - 14, y - 5, 4.5 + tier, 4.5 + tier, '#ff4252');
      ellipse(ctx, x - 14, y - 5, 2.6 + tier * 0.6, 2.6 + tier * 0.6, '#ffe94f');
      break;
    }

    // ───────── LEGS ─────────
    case 'legs_nub': {
      if (layer.translucent) {
        drawGlassRimEllipse(ctx, x - 6, y + 2, 4, 3.5, pal, { bounceArc: false, dot: false, lineWidth: 0.95 });
        drawGlassRimEllipse(ctx, x + 6, y + 2, 4, 3.5, pal, { bounceArc: false, dot: false, lineWidth: 0.95 });
      } else {
        shadedBlob(ctx, x - 6, y + 2, 4, 3.6, pal);
        shadedBlob(ctx, x + 6, y + 2, 4, 3.6, pal);
      }
      break;
    }
    case 'legs_insect': {
      for (const side of [-1, 1]) {
        capsule(ctx, x + side * 6, y - 2, x + side * 12, y + 2, 1.5, pal.shadow);
        capsule(ctx, x + side * 12, y + 2, x + side * 14, y + 7, 1.3, pal.base);
        capsule(ctx, x + side * 4, y - 1, x + side * 8, y + 6, 1.4, pal.base);
      }
      break;
    }
    case 'legs_tentacle': {
      const count = 4 + tier;
      for (let i = 0; i < count; i += 1) {
        const lx = x - 9 + (i / (count - 1)) * 18;
        const sway = (i % 2 === 0 ? -1 : 1) * 2;
        capsule(ctx, lx, y - 4, lx + sway, y + 6 + (i % 2) * 2, 2, i % 2 === 0 ? pal.accent : pal.base);
      }
      break;
    }
    case 'legs_bone': {
      for (const side of [-1, 1]) {
        capsule(ctx, x + side * 6, y - 3, x + side * 7, y + 5, 1.6, '#fff4de');
        ellipse(ctx, x + side * 7, y + 6, 3.6, 2, '#fff4de');
      }
      break;
    }
    case 'legs_void': {
      ellipse(ctx, x, y + 1, 9, 4, '#5a22b0');
      ellipse(ctx, x, y + 4, 6, 3.2, '#8a4dff');
      px(ctx, x - 7, y + 6, pal.accent, 2);
      px(ctx, x + 5, y + 7, pal.accent, 2);
      break;
    }
    case 'legs_magma': {
      for (const side of [-1, 1]) {
        rect(ctx, x + side * 6 - 3, y - 2, 6, 7, '#591628');
        ellipse(ctx, x + side * 6, y + 5, 4, 2.2, '#ffe94f');
      }
      break;
    }

    // ───────── TORSO ─────────
    case 'torso_blob': {
      if (layer.translucent) {
        drawGlassRimEllipse(ctx, x, y, 11.2, 9.6, pal, { lineWidth: 1.15 });
      } else {
        shadedBlob(ctx, x, y, 10, 8.5, pal);
        ellipse(ctx, x, y + 2, 5.5, 4.2, pal.highlight);
      }
      break;
    }
    case 'torso_shell': {
      shadedBlob(ctx, x, y, 12.5, 9, pal);
      rect(ctx, x - 11, y - 1, 22, 1.5, pal.shadow);
      rect(ctx, x - 10, y + 3, 20, 1.5, pal.shadow);
      break;
    }
    case 'torso_jelly': {
      ellipse(ctx, x, y, 10.5, 9, pal.shadow);
      ellipse(ctx, x, y - 0.5, 9, 7.5, pal.base);
      ellipse(ctx, x, y + 1, 4.2, 4, pal.accent);
      px(ctx, x - 1, y, '#ffffff', 2);
      break;
    }
    case 'torso_ribs': {
      ellipse(ctx, x, y, 9.5, 8.5, '#3b244a');
      for (let ry = y - 5; ry <= y + 4; ry += 3) {
        capsule(ctx, x - 8, ry, x + 8, ry, 1.3, '#fff4de');
      }
      ellipse(ctx, x, y, 3, 3.2, pal.accent);
      break;
    }
    case 'torso_void': {
      shadedBlob(ctx, x, y, 10.5, 9, pal);
      ellipse(ctx, x, y + 1, 5.5, 5, '#120821');
      ellipse(ctx, x, y + 1, 3, 2.6, '#9bff3b');
      px(ctx, x, y + 1, '#120821', 2);
      break;
    }
    case 'torso_magma': {
      shadedBlob(ctx, x, y, 12, 9.5, pal);
      ellipse(ctx, x, y + 1, 6, 4.5, '#ffe94f');
      ellipse(ctx, x, y + 1, 3, 2.2, '#ffffff');
      break;
    }

    // ───────── HEAD (HUGE CHIBI!) ─────────
    case 'head_slime': {
      if (layer.translucent) {
        drawGlassRimEllipse(ctx, x, y + 2, 14.3, 13.0, pal, { lineWidth: 1.25 });
      } else {
        shadedBlob(ctx, x, y, 14, 12, pal);
      }
      drawSlimeEyes(ctx, x, y + 1, layer.eyeVariant ?? 'round');
      ellipse(ctx, x - 8, y + 4.5, 2, 1.2, 'rgba(255, 127, 176, 0.7)');
      ellipse(ctx, x + 8, y + 4.5, 2, 1.2, 'rgba(255, 127, 176, 0.7)');
      rect(ctx, x - 2, y + 5.5, 4, 1, '#231630');
      break;
    }
    case 'head_beetle': {
      // Giant rhinoceros horn
      capsule(ctx, x, y - 8, x, y - 18 - tier * 2, 2.6, pal.accent);
      capsule(ctx, x - 4, y - 14 - tier, x + 4, y - 14 - tier, 1.4, pal.accent);
      shadedBlob(ctx, x, y + 1, 14, 11.5, pal);
      cuteEye(ctx, x - 5.5, y + 2, 2.5);
      cuteEye(ctx, x + 5.5, y + 2, 2.5);
      rect(ctx, x - 3, y + 6, 6, 1.5, pal.shadow);
      break;
    }
    case 'head_octopus': {
      shadedBlob(ctx, x, y, 14.5, 13, pal);
      // Suction spots on forehead
      ellipse(ctx, x - 7, y - 6, 2.2, 2, pal.accent);
      ellipse(ctx, x + 8, y - 4, 1.8, 1.6, pal.accent);
      cuteEye(ctx, x - 5, y + 2, 3);
      cuteEye(ctx, x + 5, y + 2, 3);
      ellipse(ctx, x, y + 6, 2.2, 1.8, pal.accent);
      break;
    }
    case 'head_skull': {
      ellipse(ctx, x, y, 13.5, 12, '#d5c7e3');
      ellipse(ctx, x, y - 1, 12.5, 11, '#fff4de');
      ellipse(ctx, x, y + 8, 7.5, 4.5, '#fff4de');
      ellipse(ctx, x - 5, y + 1, 3.6, 3.8, '#251a30');
      ellipse(ctx, x + 5, y + 1, 3.6, 3.8, '#251a30');
      px(ctx, x - 5, y + 1, pal.accent, 2);
      px(ctx, x + 5, y + 1, pal.accent, 2);
      // Cute grinning teeth
      for (let tx = x - 4; tx <= x + 4; tx += 3) {
        rect(ctx, tx, y + 8, 1, 3, '#251a30');
      }
      break;
    }
    case 'head_eyes': {
      shadedBlob(ctx, x, y, 14.5, 13, pal);
      cuteEye(ctx, x, y - 1, 4.6, '#120821', '#9bff3b');
      cuteEye(ctx, x - 7, y - 5, 2.6, '#120821', '#ff5eb8');
      cuteEye(ctx, x + 7, y - 4, 2.4, '#120821', '#9bff3b');
      if (tier >= 2) {
        cuteEye(ctx, x - 6, y + 5, 2.1, '#120821', '#9bff3b');
        cuteEye(ctx, x + 6, y + 5, 2.1, '#120821', '#ffe94f');
      }
      if (tier >= 3) {
        cuteEye(ctx, x, y - 9, 2.3, '#120821', '#ffffff');
      }
      break;
    }
    case 'head_volcano': {
      shadedBlob(ctx, x, y + 1, 14, 11.5, pal);
      // Volcano crater
      rect(ctx, x - 7, y - 12, 14, 5, '#591628');
      ellipse(ctx, x, y - 12, 6, 2.4, '#ffe94f');
      ellipse(ctx, x + (rng() - 0.5) * 3, y - 16 - tier, 2.6, 2.6, '#ff8a3d');
      cuteEye(ctx, x - 5, y + 2, 2.6, '#290c16', '#ffe94f');
      cuteEye(ctx, x + 5, y + 2, 2.6, '#290c16', '#ffe94f');
      // Grumpy cute brows
      capsule(ctx, x - 8, y - 2, x - 3, y - 0.5, 1, '#290c16');
      capsule(ctx, x + 8, y - 2, x + 3, y - 0.5, 1, '#290c16');
      break;
    }

    // ───────── ARMS ─────────
    case 'arms_nub': {
      if (layer.translucent) {
        drawGlassRimEllipse(ctx, x - 12, y, 4, 3.5, pal, { bounceArc: false, dot: false, lineWidth: 0.95 });
        drawGlassRimEllipse(ctx, x + 12, y, 4, 3.5, pal, { bounceArc: false, dot: false, lineWidth: 0.95 });
      } else {
        shadedBlob(ctx, x - 12, y, 4, 3.6, pal);
        shadedBlob(ctx, x + 12, y, 4, 3.6, pal);
      }
      break;
    }
    case 'arms_claw': {
      // Left small claw
      shadedBlob(ctx, x - 13, y + 1, 4.5, 4, pal);
      // RIGHT GIANT FIDDLER CRAB CLAW!
      const r = 6.5 + tier * 1.1;
      ellipse(ctx, x + 16, y - 1, r, r * 0.85, pal.shadow);
      ellipse(ctx, x + 15.5, y - 2, r * 0.88, r * 0.72, pal.base);
      ellipse(ctx, x + 15, y - 3.5, r * 0.45, r * 0.35, pal.highlight);
      // Pincer notch
      capsule(ctx, x + 18, y - 1, x + 23, y - 3, 1.3, pal.outline);
      capsule(ctx, x + 18, y - 1, x + 23, y + 2, 1.3, pal.outline);
      break;
    }
    case 'arms_tentacle': {
      for (const side of [-1, 1]) {
        capsule(ctx, x + side * 10, y - 1, x + side * (16 + tier), y + 4, 2.2, pal.accent);
        capsule(ctx, x + side * (16 + tier), y + 4, x + side * (20 + tier), y - 2, 1.7, pal.accent);
        px(ctx, x + side * 15, y + 5, '#ffffff', 1);
      }
      break;
    }
    case 'arms_bone': {
      for (const side of [-1, 1]) {
        capsule(ctx, x + side * 10, y, x + side * 17, y + 2, 1.6, '#fff4de');
        ellipse(ctx, x + side * 18, y + 2, 3, 2.6, '#fff4de');
        px(ctx, x + side * 20, y, '#fff4de', 1);
        px(ctx, x + side * 20, y + 3, '#fff4de', 1);
      }
      break;
    }
    case 'arms_void': {
      for (const side of [-1, 1]) {
        ellipse(ctx, x + side * 17, y - 1, 4.2 + tier * 0.4, 4.2 + tier * 0.4, '#8a4dff');
        cuteEye(ctx, x + side * 17, y - 1, 2, '#120821', '#9bff3b');
      }
      break;
    }
    case 'arms_magma': {
      for (const side of [-1, 1]) {
        const fr = 5.4 + tier * 0.6;
        ellipse(ctx, x + side * 15, y + 1, fr, fr, '#ff4252');
        ellipse(ctx, x + side * 15, y, fr * 0.6, fr * 0.5, '#ffe94f');
      }
      break;
    }

    // ───────── EQUIPMENT (Hard glossy material contrast!) ─────────
    case 'equip_cape': {
      const c = layer.color ?? '#ff4f6e';
      ellipse(ctx, x, y + 4, 15, 11, c);
      rect(ctx, x - 12, y - 3, 24, 4, layer.accent ?? '#ffe94f');
      break;
    }
    case 'equip_bib': {
      ellipse(ctx, x, y + 2, 7.5, 6, layer.color ?? '#fff59d');
      ellipse(ctx, x, y + 3, 4, 3, layer.accent ?? '#5ce1e6');
      break;
    }
    case 'equip_vest': {
      rect(ctx, x - 9, y - 5, 18, 11, layer.color ?? '#57e3ff');
      rect(ctx, x - 9, y - 1, 18, 2, layer.accent ?? '#ff8a3d');
      break;
    }
    case 'equip_lollipop': {
      capsule(ctx, x, y + 6, x + 2, y - 10, 1.3, '#fff6e0');
      ellipse(ctx, x + 2, y - 12, 5.5, 5.5, layer.color ?? '#ff6ec7');
      ellipse(ctx, x + 2, y - 12, 3, 3, layer.accent ?? '#ffffff');
      px(ctx, x + 2, y - 12, layer.color ?? '#ff6ec7', 2);
      break;
    }
    case 'equip_sword': {
      capsule(ctx, x, y + 5, x + 3, y - 13, 2, layer.color ?? '#9ee6ff');
      rect(ctx, x - 3, y + 1, 7, 2.5, layer.accent ?? '#ffe94f');
      px(ctx, x + 3, y - 14, '#ffffff', 2);
      break;
    }
    case 'equip_wand': {
      capsule(ctx, x, y + 6, x + 2, y - 11, 1.2, '#b07dff');
      ellipse(ctx, x + 2, y - 13, 4.5, 4.5, layer.color ?? '#ffe04f');
      ellipse(ctx, x + 2, y - 13, 2.2, 2.2, layer.accent ?? '#ff5eb8');
      break;
    }
    case 'equip_axe': {
      capsule(ctx, x, y + 6, x + 2, y - 12, 1.3, '#b8764a');
      rect(ctx, x - 2, y - 13, 9, 8, layer.color ?? '#c9d7f2');
      rect(ctx, x + 5, y - 13, 2, 8, layer.accent ?? '#ff5252');
      break;
    }
    case 'equip_halo': {
      ellipse(ctx, x, y - 2, 10, 3.2, layer.color ?? '#ffe94f');
      ellipse(ctx, x, y - 2, 6, 1.6, '#ffffff');
      break;
    }
    case 'equip_crown': {
      rect(ctx, x - 7, y, 14, 5, layer.color ?? '#ffcf33');
      rect(ctx, x - 7, y - 4, 3, 4, layer.color ?? '#ffcf33');
      rect(ctx, x - 1.5, y - 6, 3, 6, layer.color ?? '#ffcf33');
      rect(ctx, x + 4, y - 4, 3, 4, layer.color ?? '#ffcf33');
      px(ctx, x, y + 1, layer.accent ?? '#ff4f9a', 2);
      break;
    }
    case 'equip_orb': {
      ellipse(ctx, x + 15, y + 1, 4.2, 4.2, layer.color ?? '#9bff3b');
      cuteEye(ctx, x + 15, y + 1, 2, '#120821', '#ffffff');
      break;
    }
    case 'equip_ribbon': {
      ellipse(ctx, x - 6, y, 4.5, 3, layer.color ?? '#ff70c6');
      ellipse(ctx, x + 6, y, 4.5, 3, layer.color ?? '#ff70c6');
      ellipse(ctx, x, y, 2.5, 2.5, layer.accent ?? '#fff3a1');
      break;
    }

    // ───────── HATS (帽子) ─────────
    case 'equip_cap': {
      const c = layer.color ?? '#ff4f6e';
      const acc = layer.accent ?? '#fffdf7';
      // Backwards snapback cap!
      ellipse(ctx, x, y, 11.5, 6.2, c);
      rect(ctx, x - 14, y + 1.5, 10, 3.2, acc);
      ellipse(ctx, x, y - 5.2, 2.2, 1.8, acc);
      ellipse(ctx, x + 3, y - 2, 4.5, 2, 'rgba(255,255,255,0.45)');
      break;
    }
    case 'equip_wizard_hat': {
      const c = layer.color ?? '#7a3cff';
      const acc = layer.accent ?? '#ffe94f';
      // Brim
      ellipse(ctx, x, y + 1.5, 14, 4, c);
      // Bent pointy cone
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x - 9, y + 1);
      ctx.quadraticCurveTo(x - 2, y - 16, x - 10, y - 14);
      ctx.quadraticCurveTo(x + 2, y - 11, x + 9, y + 1);
      ctx.closePath();
      ctx.fill();
      // Gold band & star
      rect(ctx, x - 7.5, y - 2, 15, 2.6, acc);
      ellipse(ctx, x - 1, y - 7, 2.2, 2.2, acc);
      break;
    }
    case 'equip_viking': {
      const c = layer.color ?? '#9ee6ff';
      const acc = layer.accent ?? '#fff4de';
      // Horns
      capsule(ctx, x - 10, y - 1, x - 16, y - 8, 2.5, acc);
      capsule(ctx, x + 10, y - 1, x + 16, y - 8, 2.5, acc);
      ellipse(ctx, x, y + 1, 11.5, 6, c);
      rect(ctx, x - 12, y + 1, 24, 3, '#ffd84f');
      break;
    }

    // ───────── CAPES / WINGS (披風/翅膀) ─────────
    case 'equip_hero_wings': {
      const c = layer.color ?? '#fffdf7';
      const acc = layer.accent ?? '#ffe94f';
      for (const side of [-1, 1]) {
        ellipse(ctx, x + side * 14, y - 6, 8, 4.5, c);
        ellipse(ctx, x + side * 16, y - 1, 6.5, 3.8, c);
        ellipse(ctx, x + side * 13, y + 4, 4.8, 3, acc);
      }
      break;
    }
    case 'equip_bat_cape': {
      const c = layer.color ?? '#4f248c';
      const acc = layer.accent ?? '#ff4fa3';
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x - 16, y - 7);
      ctx.lineTo(x + 16, y - 7);
      ctx.lineTo(x + 19, y + 12);
      ctx.lineTo(x + 8, y + 7);
      ctx.lineTo(x, y + 13);
      ctx.lineTo(x - 8, y + 7);
      ctx.lineTo(x - 19, y + 12);
      ctx.closePath();
      ctx.fill();
      rect(ctx, x - 13, y - 7, 26, 3.5, acc);
      break;
    }
    case 'equip_jetpack': {
      const c = layer.color ?? '#ff6e40';
      const acc = layer.accent ?? '#42f5d1';
      for (const side of [-1, 1]) {
        rect(ctx, x + side * 11 - 4, y - 8, 8, 14, c);
        ellipse(ctx, x + side * 11, y - 8, 4, 2.8, acc);
        // Cute thruster flame!
        ellipse(ctx, x + side * 11, y + 9, 3.2, 4.5, '#ffe94f');
        ellipse(ctx, x + side * 11, y + 9, 1.8, 2.6, '#ffffff');
      }
      break;
    }

    // ───────── SHOES (鞋子) ─────────
    case 'equip_sneakers': {
      const c = layer.color ?? '#ff3b5c';
      const acc = layer.accent ?? '#fffdf7';
      for (const side of [-1, 1]) {
        const sx = x + side * 6.5;
        ellipse(ctx, sx + side * 1.2, y + 1, 5.2, 3.2, c);
        rect(ctx, sx - 4.2, y + 2, 10, 2.2, acc);
      }
      break;
    }
    case 'equip_boots': {
      const c = layer.color ?? '#7cc7ff';
      const acc = layer.accent ?? '#ffe94f';
      for (const side of [-1, 1]) {
        const sx = x + side * 6.5;
        rect(ctx, sx - 4, y - 3.5, 8, 6.5, c);
        ellipse(ctx, sx + side * 1.5, y + 2, 5.2, 2.8, c);
        rect(ctx, sx - 4.5, y - 3.5, 9, 2, acc);
      }
      break;
    }
    case 'equip_slippers': {
      const c = layer.color ?? '#a6ff00';
      const acc = layer.accent ?? '#ff4fa3';
      for (const side of [-1, 1]) {
        const sx = x + side * 7;
        ellipse(ctx, sx, y + 1, 5.8, 3.6, c);
        // Little cute monster claws!
        ellipse(ctx, sx + side * 4.5, y + 1.2, 1.4, 1.4, acc);
        ellipse(ctx, sx + side * 3.5, y - 1, 1.3, 1.3, acc);
      }
      break;
    }
    default:
      break;
  }
}
