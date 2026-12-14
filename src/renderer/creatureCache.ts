import { DEFAULT_SLOT_LEVELS, resolveAppearance } from '../core/rules.ts';
import type {
  EquipSlotLevels,
  EquippedGear,
  MutationLoadout,
  ResolvedAppearance,
} from '../core/schemas.ts';
import { drawLayer } from './drawParts.ts';
import { applyAutoOutline, applySkinPattern } from './pixelUtils.ts';

export const SPRITE_SIZE = 64;
const EMPTY_GEAR: EquippedGear = { weapon: null, armor: null, relic: null };

const spriteCache = new Map<string, HTMLCanvasElement>();

function getAppearanceKey(app: ResolvedAppearance, flipX: boolean): string {
  const layerKey = app.layers
    .map((l) => `${l.drawKind}:${l.tier}:${l.seed}:${l.color ?? ''}`)
    .join('|');
  return `${flipX ? 'L' : 'R'}|${app.palette.base}|${app.skinPattern}|${layerKey}`;
}

export function renderAppearanceToCanvas(
  app: ResolvedAppearance,
  flipX = false,
): HTMLCanvasElement {
  const key = getAppearanceKey(app, flipX);
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;
  ctx.save();
  if (flipX) {
    ctx.translate(SPRITE_SIZE, 0);
    ctx.scale(-1, 1);
  }

  for (const layer of app.layers) {
    drawLayer(ctx, layer, app.palette);
  }

  // Texture overlay masked strictly onto the sprite pixels
  const skinSeed = app.layers.reduce((acc, l) => acc + l.seed, 0);
  applySkinPattern(ctx, SPRITE_SIZE, SPRITE_SIZE, app.skinPattern, app.palette, skinSeed);

  // Cohesive 1px dark silhouette border
  applyAutoOutline(ctx, SPRITE_SIZE, SPRITE_SIZE, app.palette.outline);
  ctx.restore();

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
 * Generates a shareable PNG monster card with stats, name, and pixel portrait!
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

  // Vibrant gradient card backdrop
  const grad = ctx.createLinearGradient(0, 0, 0, card.height);
  grad.addColorStop(0, '#2b194f');
  grad.addColorStop(1, '#140c29');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, card.width, card.height);

  // Inner bright frame
  ctx.strokeStyle = appearance.palette.accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(16, 16, card.width - 32, card.height - 32);

  // Title
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('突變小怪物圖鑑卡', card.width / 2, 72);

  // Aura glow behind sprite
  const rad = ctx.createRadialGradient(240, 270, 20, 240, 270, 150);
  rad.addColorStop(0, `${appearance.palette.accent}66`);
  rad.addColorStop(1, 'transparent');
  ctx.fillStyle = rad;
  ctx.fillRect(60, 110, 360, 320);

  // Crisp pixel portrait
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, 88, 120, 304, 304);

  // Stats pill
  ctx.fillStyle = '#ffe94f';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(`戰力 ${options.power.toLocaleString()}`, card.width / 2, 468);

  ctx.fillStyle = '#d7c8ff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`最高進度：第 ${options.stage} 關`, card.width / 2, 504);

  if (options.synergyNames.length > 0) {
    ctx.fillStyle = appearance.palette.base;
    ctx.font = '18px sans-serif';
    ctx.fillText(options.synergyNames.slice(0, 3).join(' · '), card.width / 2, 542);
  }

  return card.toDataURL('image/png');
}
