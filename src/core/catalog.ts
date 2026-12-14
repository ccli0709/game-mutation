import { del, get, set } from 'idb-keyval';
import { z } from 'zod';
import { EQUIP_DEFS } from './equips.ts';
import { GENE_DEFS } from './genes.ts';
import { HYBRID_PALETTES } from './hybrids.ts';
import {
  EquipDefSchema,
  GeneDefSchema,
  GeneFamilySchema,
  PaletteRampSchema,
  SocketPointSchema,
} from './schemas.ts';

export const CATALOG_STORAGE_KEY = 'game_mutation_catalog_override_v1';

export const HybridPaletteDefSchema = z.object({
  id: z.string(),
  name: z.string(),
  families: z.tuple([GeneFamilySchema, GeneFamilySchema]),
  palette: PaletteRampSchema,
  skinPattern: z.enum(['smooth', 'shell', 'slime', 'ribs', 'cosmic', 'lava']),
  desc: z.string(),
  goldCost: z.number().min(0),
  dnaCost: z.number().min(0),
});

export const StageTuningSchema = z.object({
  mobHp: z.number().min(1).default(68),
  mobAtk: z.number().min(1).default(8),
  mobDef: z.number().min(0).default(1.8),
  bossHp: z.number().min(1).default(290),
  bossAtk: z.number().min(1).default(24),
  bossDef: z.number().min(0).default(6),
  stageScale: z.number().min(1.01).default(1.36),
});
export type StageTuning = z.infer<typeof StageTuningSchema>;

export const CatalogDataSchema = z.object({
  version: z.literal(1).default(1),
  genes: z.array(GeneDefSchema),
  equips: z.array(EquipDefSchema),
  hybrids: z.array(HybridPaletteDefSchema),
  stageTuning: StageTuningSchema,
  sockets: z.record(z.string(), SocketPointSchema),
});
export type CatalogData = z.infer<typeof CatalogDataSchema>;

export function getDefaultSockets(): Record<string, { x: number; y: number }> {
  return {
    back: { x: 32, y: 38 },
    tail: { x: 24, y: 46 },
    legs: { x: 32, y: 51 },
    torso: { x: 32, y: 41 },
    head: { x: 32, y: 24 },
    arms: { x: 32, y: 40 },
    weapon: { x: 48, y: 41 },
    armor: { x: 32, y: 41 },
    relic: { x: 32, y: 12 },
    hat: { x: 32, y: 15 },
    cape: { x: 32, y: 39 },
    shoes: { x: 32, y: 54 },
  };
}

export function getDefaultCatalog(): CatalogData {
  return {
    version: 1,
    genes: structuredClone(GENE_DEFS),
    equips: structuredClone(EQUIP_DEFS),
    hybrids: structuredClone(HYBRID_PALETTES),
    stageTuning: {
      mobHp: 68,
      mobAtk: 8,
      mobDef: 1.8,
      bossHp: 290,
      bossAtk: 24,
      bossDef: 6,
      stageScale: 1.36,
    },
    sockets: getDefaultSockets(),
  };
}

export async function loadCatalogOverride(): Promise<CatalogData | null> {
  try {
    const raw = await get<unknown>(CATALOG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = CatalogDataSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function saveCatalogOverride(data: CatalogData): Promise<void> {
  const parsed = CatalogDataSchema.parse(data);
  await set(CATALOG_STORAGE_KEY, parsed);
}

export async function clearCatalogOverride(): Promise<void> {
  await del(CATALOG_STORAGE_KEY);
}
