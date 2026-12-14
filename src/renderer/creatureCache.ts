import { DEFAULT_SLOT_LEVELS, resolveAppearance } from '../core/rules.ts';
import type {
  EquipSlotLevels,
  EquippedGear,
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
    .map((l) => `${l.drawKind}:${l.tier}:${l.seed}:${l.color ?? ''}`)
    .join('|');
  return `v2|${flipX ? 'L' : 'R'}|${app.palette.base}|${app.skinPattern}|${layerKey}`;
}

export function renderAppearanceToCanvas(
  app: ResolvedAppearance,
  flipX = false,
): HTMLCanvasElement {
  const key = getAppearanceKey(app, flipX);
  const cached = spriteCache.get(key);
  if (cached) return cached;

  // 1. Draw crisp vector body parts onto an inner buffer (slightly padded inside 192x192 for die-cut border!)
  const body = document.createElement('canvas');
  body.width = SPRITE_SIZE;
  body.height = SPRITE_SIZE;
  const bctx = body.getContext('2d');
  if (!bctx) return body;

  bctx.save();
  if (flipX) {
    bctx.translate(SPRITE_SIZE, 0);
    bctx.scale(-1, 1);
  }
  // Inset slightly so thick white die-cut sticker border never clips at canvas edges
  bctx.translate(SPRITE_SIZE * 0.08, SPRITE_SIZE * 0.08);
  bctx.scale(SCALE * 0.84, SCALE * 0.84);

  for (const layer of app.layers) {
    drawLayer(bctx, layer, app.palette);
  }

  // Halftone & vinyl skin texture masked strictly inside the creature silhouette
  const skinSeed = app.layers.reduce((acc, l) => acc + l.seed, 0);
  applySkinPattern(bctx, LOGICAL_SIZE, LOGICAL_SIZE, app.skinPattern, app.palette, skinSeed);
  bctx.restore();

  // 2. Build Die-Cut Vinyl Sticker layers:
  //    dropShadow -> white die-cut border -> bold comic ink outline -> glossy creature body!
  const inkColor = '#1c1229';
  const blackOutline = buildSilhouetteMask(body, 4.2, inkColor);
  const whiteSticker = buildSilhouetteMask(body, 10.5, '#fffdf7');
  const dropShadow = buildSilhouetteMask(body, 10.5, 'rgba(28, 18, 41, 0.28)');

  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(dropShadow, 3, 5);
  ctx.drawImage(whiteSticker, 0, 0);
  ctx.drawImage(blackOutline, 0, 0);
  ctx.drawImage(body, 0, 0);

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
): { canvas: HTMLCanvasElement; appearance: ResolvedAppearance } {
  const appearance = resolveAppearance(mutations, equipped, activeHybridPaletteId, equipSlotLevels);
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
