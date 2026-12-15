import { z } from 'zod';

export const GeneFamilySchema = z.enum([
  'starter',
  'fire',
  'water',
  'wood',
  'earth',
  'wind',
  'light',
  'dark',
  'poison',
  'bone',
]);
export type GeneFamily = z.infer<typeof GeneFamilySchema>;

export const ElementTypeSchema = z.enum([
  'fire',
  'water',
  'wood',
  'earth',
  'wind',
  'light',
  'dark',
  'poison',
  'bone',
]);
export type ElementType = z.infer<typeof ElementTypeSchema>;

export const EyeVariantSchema = z.enum(['round', 'sleepy', 'star']);
export type EyeVariant = z.infer<typeof EyeVariantSchema>;

export const SquadRoleSchema = z.enum(['front', 'back']);
export type SquadRole = z.infer<typeof SquadRoleSchema>;

export const GeneSlotSchema = z.enum([
  'head',
  'torso',
  'arms',
  'legs',
  'back',
  'tail',
  'skin',
]);
export type GeneSlot = z.infer<typeof GeneSlotSchema>;

export const CORE_BODY_SLOTS: readonly GeneSlot[] = [
  'head',
  'torso',
  'arms',
  'legs',
  'back',
  'tail',
];

export const EquipSlotSchema = z.enum([
  'weapon',
  'armor',
  'relic',
  'hat',
  'cape',
  'shoes',
]);
export type EquipSlot = z.infer<typeof EquipSlotSchema>;

export const ALL_EQUIP_SLOTS: readonly EquipSlot[] = [
  'weapon',
  'armor',
  'relic',
  'hat',
  'cape',
  'shoes',
];

export const RaritySchema = z.enum(['common', 'rare', 'epic', 'legendary']);
export type Rarity = z.infer<typeof RaritySchema>;

export const PaletteRampSchema = z.object({
  outline: z.string(),
  shadow: z.string(),
  base: z.string(),
  highlight: z.string(),
  accent: z.string(),
});
export type PaletteRamp = z.infer<typeof PaletteRampSchema>;

export const StatsSchema = z.object({
  hp: z.number().default(0),
  atk: z.number().default(0),
  def: z.number().default(0),
  spd: z.number().default(0),
  crit: z.number().default(0),
  critDmg: z.number().default(0),
  thorns: z.number().default(0),
  regen: z.number().default(0),
  lifesteal: z.number().default(0),
  loot: z.number().default(0),
  elemDmg: z.number().default(0),
});
export type Stats = z.infer<typeof StatsSchema>;

export const GeneDefSchema = z.object({
  id: z.string(),
  name: z.string(),
  slot: GeneSlotSchema,
  family: GeneFamilySchema,
  rarity: RaritySchema,
  description: z.string(),
  drawKind: z.string(),
  stats: StatsSchema,
  overridesEquipVisual: z.array(EquipSlotSchema).optional(),
  overrideReason: z.string().optional(),
  skinPattern: z.enum(['smooth', 'shell', 'slime', 'ribs', 'cosmic', 'lava']).optional(),
  palette: PaletteRampSchema.optional(),
});
export type GeneDef = z.infer<typeof GeneDefSchema>;

export const EquipDefSchema = z.object({
  id: z.string(),
  name: z.string(),
  slot: EquipSlotSchema,
  drawKind: z.string(),
  baseRarity: RaritySchema,
  baseStats: StatsSchema,
  color: z.string(),
  accent: z.string(),
});
export type EquipDef = z.infer<typeof EquipDefSchema>;

export const EquipItemSchema = z.object({
  uid: z.string(),
  defId: z.string(),
  name: z.string(),
  slot: EquipSlotSchema,
  rarity: RaritySchema,
  level: z.number().int().min(1),
  stats: StatsSchema,
  affixLabel: z.string().optional(),
  locked: z.boolean().optional(),
});
export type EquipItem = z.infer<typeof EquipItemSchema>;

export const MutationSlotStateSchema = z.object({
  geneId: z.string(),
  tier: z.number().int().min(1).max(3).default(1),
  xp: z.number().int().min(0).default(0),
  seed: z.number().int().default(1),
});
export type MutationSlotState = z.infer<typeof MutationSlotStateSchema>;

export const MutationLoadoutSchema = z.object({
  head: MutationSlotStateSchema,
  torso: MutationSlotStateSchema,
  arms: MutationSlotStateSchema,
  legs: MutationSlotStateSchema,
  back: MutationSlotStateSchema,
  tail: MutationSlotStateSchema,
  skin: MutationSlotStateSchema,
});
export type MutationLoadout = z.infer<typeof MutationLoadoutSchema>;

export const EquippedGearSchema = z.object({
  weapon: EquipItemSchema.nullable().default(null),
  armor: EquipItemSchema.nullable().default(null),
  relic: EquipItemSchema.nullable().default(null),
  hat: EquipItemSchema.nullable().default(null),
  cape: EquipItemSchema.nullable().default(null),
  shoes: EquipItemSchema.nullable().default(null),
});
export type EquippedGear = z.infer<typeof EquippedGearSchema>;

export const EquipSlotLevelsSchema = z.object({
  weapon: z.number().int().min(1).default(1),
  armor: z.number().int().min(1).default(1),
  relic: z.number().int().min(1).default(1),
  hat: z.number().int().min(1).default(1),
  cape: z.number().int().min(1).default(1),
  shoes: z.number().int().min(1).default(1),
});
export type EquipSlotLevels = z.infer<typeof EquipSlotLevelsSchema>;

export const SlimeMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  eyeVariant: EyeVariantSchema,
  unlocked: z.boolean().default(false),
  unlockStage: z.number().int().min(0).default(0),
  role: SquadRoleSchema.default('back'),
  mutations: MutationLoadoutSchema,
  equipped: EquippedGearSchema,
  equipSlotLevels: EquipSlotLevelsSchema,
  lockedGeneSlots: z.array(GeneSlotSchema).default([]),
  activeHybridPaletteId: z.string().nullable().default(null),
});
export type SlimeMember = z.infer<typeof SlimeMemberSchema>;

export const ActiveSynergySchema = z.object({
  id: z.string(),
  name: z.string(),
  family: GeneFamilySchema.or(z.literal('chimera')),
  count: z.number().int(),
  tier: z.number().int(),
  color: z.string(),
  description: z.string(),
  bonus: StatsSchema,
});
export type ActiveSynergy = z.infer<typeof ActiveSynergySchema>;

export const TeamReactionSchema = z.object({
  id: z.string(),
  name: z.string(),
  elements: z.array(GeneFamilySchema),
  color: z.string(),
  description: z.string(),
  atkMult: z.number().default(0),
  spdMult: z.number().default(0),
  hpMult: z.number().default(0),
  critBonus: z.number().default(0),
  critDmgBonus: z.number().default(0),
  regenBonus: z.number().default(0),
  lifestealBonus: z.number().default(0),
  lootBonus: z.number().default(0),
});
export type TeamReaction = z.infer<typeof TeamReactionSchema>;

export const SocketPointSchema = z.object({
  x: z.number(),
  y: z.number(),
});
export type SocketPoint = z.infer<typeof SocketPointSchema>;

export const ResolvedLayerSchema = z.object({
  id: z.string(),
  kind: z.enum(['gene', 'equip']),
  slot: z.string(),
  drawKind: z.string(),
  family: GeneFamilySchema.optional(),
  tier: z.number().int().default(1),
  seed: z.number().int().default(1),
  zIndex: z.number().int(),
  anchor: SocketPointSchema,
  color: z.string().optional(),
  accent: z.string().optional(),
  rarity: RaritySchema.optional(),
  eyeVariant: EyeVariantSchema.optional(),
  translucent: z.boolean().optional(),
});
export type ResolvedLayer = z.infer<typeof ResolvedLayerSchema>;

export const HiddenEquipInfoSchema = z.object({
  slot: EquipSlotSchema,
  reason: z.string(),
});
export type HiddenEquipInfo = z.infer<typeof HiddenEquipInfoSchema>;

export const ResolvedAppearanceSchema = z.object({
  palette: PaletteRampSchema,
  skinPattern: z.enum(['smooth', 'shell', 'slime', 'ribs', 'cosmic', 'lava']),
  layers: z.array(ResolvedLayerSchema),
  hiddenEquips: z.array(HiddenEquipInfoSchema),
  auraColors: z.array(z.string()),
  chimeraGlitch: z.boolean(),
  floatingEyes: z.number().int(),
  hybridActive: z.boolean().default(false),
  equipGlowColor: z.string().optional(),
  eyeVariant: EyeVariantSchema.default('round'),
  translucentBody: z.boolean().default(true),
  primaryElement: GeneFamilySchema.default('starter'),
});
export type ResolvedAppearance = z.infer<typeof ResolvedAppearanceSchema>;

export const DevourChoiceSchema = z.object({
  id: z.string(),
  geneId: z.string(),
  isUpgrade: z.boolean(),
  currentTier: z.number().int().min(0).max(3),
  nextTier: z.number().int().min(1).max(3),
  seed: z.number().int(),
  isBonusDrop: z.boolean().default(false),
});
export type DevourChoice = z.infer<typeof DevourChoiceSchema>;

export const EnemyEntitySchema = z.object({
  id: z.string(),
  name: z.string(),
  family: GeneFamilySchema,
  isBoss: z.boolean(),
  stage: z.number().int(),
  wave: z.number().int(),
  hp: z.number(),
  maxHp: z.number(),
  atk: z.number(),
  def: z.number(),
  shield: z.number().default(0),
  maxShield: z.number().default(0),
  shieldElement: GeneFamilySchema.optional(),
  rotatingElements: z.array(GeneFamilySchema).optional(),
  mutations: MutationLoadoutSchema,
  seed: z.number().int(),
});
export type EnemyEntity = z.infer<typeof EnemyEntitySchema>;

export const OfflineRewardSchema = z.object({
  secondsAway: z.number(),
  goldEarned: z.number(),
  kills: z.number(),
  dnaEarned: z.number(),
  itemsFound: z.array(EquipItemSchema),
});
export type OfflineReward = z.infer<typeof OfflineRewardSchema>;

export const GameSaveDataSchema = z.object({
  version: z.literal(2).default(2),
  stage: z.number().int().min(1).default(1),
  wave: z.number().int().min(1).default(1),
  highestStage: z.number().int().min(1).default(1),
  gold: z.number().min(0).default(0),
  dna: z.number().min(0).default(10),
  level: z.number().int().min(1).default(1),
  xp: z.number().min(0).default(0),
  autoBoss: z.boolean().default(false),
  showEquipVisual: z.boolean().default(true),
  soundEnabled: z.boolean().default(true),
  vibrateEnabled: z.boolean().default(true),
  kills: z.number().int().min(0).default(0),
  bossKills: z.number().int().min(0).default(0),
  activeMemberId: z.string().default('slime_1'),
  squad: z.array(SlimeMemberSchema).length(3),
  unlockedHybrids: z.array(z.string()).default([]),
  inventory: z.array(EquipItemSchema).default([]),
  discoveredGenes: z.array(z.string()).default([]),
  geneCollection: z.record(z.string(), MutationSlotStateSchema).default({}),
  lastSavedAt: z.number().default(() => Date.now()),
});
export type GameSaveData = z.infer<typeof GameSaveDataSchema>;
