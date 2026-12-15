import { DEFAULT_SLOT_LEVELS, resolveAppearance } from '../core/rules.ts';
import type {
  EquipSlotLevels,
  EquippedGear,
  EyeVariant,
  MutationLoadout,
  ResolvedAppearance,
} from '../core/schemas.ts';
import { drawLayer } from './drawParts.ts';
import { applySkinPattern, buildSilhouetteMask } from './pixelUtils.ts';

// High-res vinyl sticker sprite buffer (3x logical 64x64 rig coordinates!)
export const SPRITE_SIZE = 192;
const LOGICAL_SIZE = 64;
const SCALE = SPRITE_SIZE / LOGICAL_SIZE;
const EMPTY_GEAR: EquippedGear = {
  weapon: null,
  armor: null,
  relic: null,
  hat: null,
  cape: null,
  shoes: null,
};

const spriteCache = new Map<string, HTMLCanvasElement>();

function getAppearanceKey(app: ResolvedAppearance, flipX: boolean): string {
  const layerKey = app.layers
    .map((l) => `${l.drawKind}:${l.tier}:${l.seed}:${l.color ?? ''}:${l.translucent ? 't' : 's'}`)
    .join('|');
  return `v4|${flipX ? 'L' : 'R'}|${app.eyeVariant}|${app.translucentBody ? 'T' : 'S'}|${app.palette.base}|${app.skinPattern}|${layerKey}`;
}

function drawLayersToBuffer(
  layers: ResolvedAppearance['layers'],
  app: ResolvedAppearance,
  flipX: boolean,
  withSkinPattern: boolean,
): HTMLCanvasElement {
  const buf = document.createElement('canvas');
  buf.width = SPRITE_SIZE;
  buf.height = SPRITE_SIZE;
  const bctx = buf.getContext('2d');
  if (!bctx) return buf;

  bctx.save();
  if (flipX) {
    bctx.translate(SPRITE_SIZE, 0);
    bctx.scale(-1, 1);
  }
  // Inset slightly so thick white die-cut sticker border never clips at canvas edges
  bctx.translate(SPRITE_SIZE * 0.08, SPRITE_SIZE * 0.08);
  bctx.scale(SCALE * 0.84, SCALE * 0.84);

  for (const layer of layers) {
    drawLayer(bctx, layer, app.palette);
  }

  if (withSkinPattern && layers.length > 0) {
    const skinSeed = app.layers.reduce((acc, l) => acc + l.seed, 0);
    applySkinPattern(bctx, LOGICAL_SIZE, LOGICAL_SIZE, app.skinPattern, app.palette, skinSeed);
  }
  bctx.restore();
  return buf;
}

export function renderAppearanceToCanvas(
  app: ResolvedAppearance,
  flipX = false,
): HTMLCanvasElement {
  const key = getAppearanceKey(app, flipX);
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const translucentLayers = app.layers.filter((l) => l.translucent);
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const inkColor = '#1c1229';
  ctx.imageSmoothingEnabled = true;

  if (translucentLayers.length === 0) {
    // Fully opaque vinyl sticker pipeline
    const body = drawLayersToBuffer(app.layers, app, flipX, true);
    const blackOutline = buildSilhouetteMask(body, 4.2, inkColor);
    const whiteSticker = buildSilhouetteMask(body, 10.5, '#fffdf7');
    const dropShadow = buildSilhouetteMask(body, 10.5, 'rgba(28, 18, 41, 0.28)');

    ctx.drawImage(dropShadow, 3, 5);
    ctx.drawImage(whiteSticker, 0, 0);
    ctx.drawImage(blackOutline, 0, 0);
    ctx.drawImage(body, 0, 0);
  } else {
    // Transparent rim-lit body: keep interior 100% transparent (no sticker backing or halftone over glass!)
    const opaqueBackLayers = app.layers.filter((l) => !l.translucent && l.zIndex < 55);
    const opaqueFrontLayers = app.layers.filter((l) => !l.translucent && l.zIndex >= 55);

    const opaqueBack = drawLayersToBuffer(opaqueBackLayers, app, flipX, true);
    const opaqueFront = drawLayersToBuffer(opaqueFrontLayers, app, flipX, true);
    const glassBody = drawLayersToBuffer(translucentLayers, app, flipX, false);

    // Combine opaque layers strictly for die-cut sticker outline/shadow generation
    const hasOpaque = opaqueBackLayers.length > 0 || opaqueFrontLayers.length > 0;
    if (hasOpaque) {
      const opaqueCombined = document.createElement('canvas');
      opaqueCombined.width = SPRITE_SIZE;
      opaqueCombined.height = SPRITE_SIZE;
      const octx = opaqueCombined.getContext('2d');
      if (octx) {
        octx.drawImage(opaqueBack, 0, 0);
        octx.drawImage(opaqueFront, 0, 0);
      }
      const blackOutline = buildSilhouetteMask(opaqueCombined, 4.2, inkColor);
      const whiteSticker = buildSilhouetteMask(opaqueCombined, 10.5, '#fffdf7');
      const dropShadow = buildSilhouetteMask(opaqueCombined, 10.5, 'rgba(28, 18, 41, 0.28)');

      ctx.drawImage(dropShadow, 3, 5);
      ctx.drawImage(whiteSticker, 0, 0);
      ctx.drawImage(blackOutline, 0, 0);
      ctx.drawImage(opaqueBack, 0, 0);
    }

    ctx.drawImage(glassBody, 0, 0);

    if (opaqueFrontLayers.length > 0) {
      ctx.drawImage(opaqueFront, 0, 0);
    }
  }

  if (spriteCache.size > 160) {
    const firstKey = spriteCache.keys().next().value;
    if (firstKey) spriteCache.delete(firstKey);
  }
  spriteCache.set(key, canvas);
  return canvas;
}

export function getCreatureSprite(
  mutations: MutationLoadout,
  equipped: EquippedGear = EMPTY_GEAR,
  flipX = false,
  activeHybridPaletteId: string | null = null,
  equipSlotLevels: EquipSlotLevels = DEFAULT_SLOT_LEVELS,
  eyeVariant: EyeVariant = 'round',
  translucentBody = true,
): { canvas: HTMLCanvasElement; appearance: ResolvedAppearance } {
  const appearance = resolveAppearance(
    mutations,
    equipped,
    activeHybridPaletteId,
    equipSlotLevels,
    eyeVariant,
    translucentBody,
  );
  const canvas = renderAppearanceToCanvas(appearance, flipX);
  return { canvas, appearance };
}

/**
 * Generates a shareable vinyl-sticker-style PNG monster card!
 */
export function exportCreatureCardDataUrl(
  mutations: MutationLoadout,
  equipped: EquippedGear,
  options: {
    power: number;
    stage: number;
    synergyNames: string[];
    activeHybridPaletteId?: string | null;
    equipSlotLevels?: EquipSlotLevels;
  },
): string {
  const card = document.createElement('canvas');
  card.width = 480;
  card.height = 600;
  const ctx = card.getContext('2d');
  if (!ctx) return '';

  const { canvas: sprite, appearance } = getCreatureSprite(
    mutations,
    equipped,
    false,
    options.activeHybridPaletteId ?? null,
    options.equipSlotLevels ?? DEFAULT_SLOT_LEVELS,
  );

  // Pop-art cream & sunburst card backdrop
  ctx.fillStyle = '#fff6e3';
  ctx.fillRect(0, 0, card.width, card.height);

  // Diagonal comic rays
  ctx.save();
  ctx.translate(240, 265);
  for (let i = 0; i < 16; i += 1) {
    ctx.rotate(Math.PI / 8);
    ctx.fillStyle = i % 2 === 0 ? `${appearance.palette.base}26` : 'rgba(255,212,59,0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-40, -400);
    ctx.lineTo(40, -400);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Chunky comic border
  ctx.strokeStyle = '#1c1229';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, card.width - 36, card.height - 36);

  // Header ribbon
  ctx.fillStyle = '#1c1229';
  ctx.fillRect(64, 44, 358, 54);
  ctx.fillStyle = '#ff5eb8';
  ctx.fillRect(58, 38, 358, 54);
  ctx.strokeStyle = '#1c1229';
  ctx.lineWidth = 4;
  ctx.strokeRect(58, 38, 358, 54);

  ctx.fillStyle = '#fffdf7';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('突變小怪物｜限定貼紙', card.width / 2 - 3, 74);

  // Sticker portrait
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(sprite, 74, 110, 332, 332);

  // Power badge
  ctx.fillStyle = '#1c1229';
  ctx.fillRect(108, 456, 272, 48);
  ctx.fillStyle = '#ffd84f';
  ctx.fillRect(102, 450, 272, 48);
  ctx.strokeStyle = '#1c1229';
  ctx.lineWidth = 4;
  ctx.strokeRect(102, 450, 272, 48);
  ctx.fillStyle = '#1c1229';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText(`戰力 ${options.power.toLocaleString()}`, card.width / 2 - 2, 483);

  ctx.fillStyle = '#1c1229';
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText(`最高進度：第 ${options.stage} 關`, card.width / 2, 528);

  if (options.synergyNames.length > 0) {
    ctx.fillStyle = '#5a3a8a';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(options.synergyNames.slice(0, 3).join(' · '), card.width / 2, 558);
  }

  return card.toDataURL('image/png');
}
