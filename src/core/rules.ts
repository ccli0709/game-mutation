import { getEquipDef } from './equips.ts';
import { FAMILY_META, FAMILY_PALETTES, getGeneDef } from './genes.ts';
import { HYBRID_PALETTE_MAP } from './hybrids.ts';
import {
  ALL_EQUIP_SLOTS,
  CORE_BODY_SLOTS,
  type ActiveSynergy,
  type DevourChoice,
  type EnemyEntity,
  type EquipSlot,
  type EquipSlotLevels,
  type EquippedGear,
  type GeneFamily,
  type GeneSlot,
  type HiddenEquipInfo,
  type MutationLoadout,
  type MutationSlotState,
  type ResolvedAppearance,
  type ResolvedLayer,
  type Stats,
} from './schemas.ts';

export const DEFAULT_SLOT_LEVELS: EquipSlotLevels = {
  weapon: 1,
  armor: 1,
  relic: 1,
  hat: 1,
  cape: 1,
  shoes: 1,
};

export function getSlotUpgradeCost(level: number): number {
  return Math.round(35 * Math.pow(1.48, Math.max(0, level - 1)));
}

export function getSlotUpgradeBulkCost(level: number, count: number): number {
  let sum = 0;
  for (let i = 0; i < count; i += 1) {
    sum += getSlotUpgradeCost(level + i);
  }
  return sum;
}

export function getSlotUpgradeMult(level: number): number {
  return 1 + Math.max(0, level - 1) * 0.12;
}

export function getEquipMilestoneGlow(levels: EquipSlotLevels): string | undefined {
  const maxLv = Math.max(
    levels.weapon,
    levels.armor,
    levels.relic,
    levels.hat,
    levels.cape,
    levels.shoes,
  );
  if (maxLv >= 50) return '#ff52e5';
  if (maxLv >= 25) return '#ffd43b';
  if (maxLv >= 10) return '#4fd1ff';
  return undefined;
}

export function getEligibleHybridFamilies(
  geneCollection: Record<string, MutationSlotState>,
): GeneFamily[] {
  const set = new Set<GeneFamily>();
  for (const state of Object.values(geneCollection)) {
    if (state.tier < 2) continue;
    const def = getGeneDef(state.geneId);
    if (def.family !== 'starter') set.add(def.family);
  }
  return Array.from(set);
}

export const TIER_MULT: Record<number, number> = {
  1: 1,
  2: 1.55,
  3: 2.3,
};

export function emptyStats(): Stats {
  return {
    hp: 0,
    atk: 0,
    def: 0,
    spd: 0,
    crit: 0,
    critDmg: 0,
    thorns: 0,
    regen: 0,
    lifesteal: 0,
    loot: 0,
  };
}

export function addStats(target: Stats, source: Stats, mult = 1): void {
  target.hp += source.hp * mult;
  target.atk += source.atk * mult;
  target.def += source.def * mult;
  target.spd += source.spd * mult;
  target.crit += source.crit * mult;
  target.critDmg += source.critDmg * mult;
  target.thorns += source.thorns * mult;
  target.regen += source.regen * mult;
  target.lifesteal += source.lifesteal * mult;
  target.loot += source.loot * mult;
}

export function computeSynergies(mutations: MutationLoadout): ActiveSynergy[] {
  const counts: Record<GeneFamily, number> = {
    starter: 0,
    carapace: 0,
    abyss: 0,
    bone: 0,
    void: 0,
    magma: 0,
  };

  for (const slot of Object.keys(mutations) as GeneSlot[]) {
    const def = getGeneDef(mutations[slot].geneId);
    counts[def.family] += 1;
  }

  const active: ActiveSynergy[] = [];
  const familyKeys: GeneFamily[] = ['carapace', 'abyss', 'bone', 'void', 'magma'];
  let distinctNonStarter = 0;

  for (const fam of familyKeys) {
    const c = counts[fam];
    if (c > 0) distinctNonStarter += 1;
    if (c < 2) continue;

    const tier = c >= 6 ? 3 : c >= 4 ? 2 : 1;
    const mult = tier === 3 ? 3 : tier === 2 ? 1.9 : 1;
    const bonus = emptyStats();
    let desc = '';

    if (fam === 'carapace') {
      bonus.def = Math.round(12 * mult);
      bonus.thorns = Math.round(10 * mult);
      bonus.hp = Math.round(55 * mult);
      desc = `防禦+${bonus.def} 反傷+${bonus.thorns}`;
    } else if (fam === 'abyss') {
      bonus.spd = Number((0.28 * mult).toFixed(2));
      bonus.regen = Number((6 * mult).toFixed(1));
      bonus.loot = Number((0.12 * mult).toFixed(2));
      desc = `攻速+${Math.round(bonus.spd * 100)}% 回復+${bonus.regen}`;
    } else if (fam === 'bone') {
      bonus.crit = Number((0.08 * mult).toFixed(2));
      bonus.critDmg = Number((0.25 * mult).toFixed(2));
      bonus.atk = Math.round(14 * mult);
      desc = `暴擊+${Math.round(bonus.crit * 100)}% 暴傷+${Math.round(bonus.critDmg * 100)}%`;
    } else if (fam === 'void') {
      bonus.lifesteal = Number((0.05 * mult).toFixed(2));
      bonus.critDmg = Number((0.3 * mult).toFixed(2));
      bonus.atk = Math.round(16 * mult);
      desc = `吸血+${Math.round(bonus.lifesteal * 100)}% 暴傷+${Math.round(bonus.critDmg * 100)}%`;
    } else if (fam === 'magma') {
      bonus.atk = Math.round(22 * mult);
      bonus.thorns = Math.round(12 * mult);
      bonus.hp = Math.round(35 * mult);
      desc = `攻擊+${bonus.atk} 反傷+${bonus.thorns}`;
    }

    active.push({
      id: `syn_${fam}`,
      name: `${FAMILY_META[fam].name}共鳴`,
      family: fam,
      count: c,
      tier,
      color: FAMILY_META[fam].color,
      description: desc,
      bonus,
    });
  }

  // Anti-meta fun bonus: Chimera synergy for 4+ distinct families!
  if (distinctNonStarter >= 4) {
    const tier = distinctNonStarter >= 5 ? 2 : 1;
    const bonus = emptyStats();
    bonus.atk = tier === 2 ? 32 : 18;
    bonus.crit = tier === 2 ? 0.14 : 0.08;
    bonus.critDmg = tier === 2 ? 0.45 : 0.25;
    bonus.loot = tier === 2 ? 0.3 : 0.18;
    active.push({
      id: 'syn_chimera',
      name: tier === 2 ? '終極畸變體' : '混種畸變',
      family: 'chimera',
      count: distinctNonStarter,
      tier,
      color: '#ff52e5',
      description: `雜種紅利！攻擊+${bonus.atk} 暴擊+${Math.round(bonus.crit * 100)}% 掉寶+${Math.round(bonus.loot * 100)}%`,
      bonus,
    });
  }

  return active;
}

export interface ComputedStatsResult {
  stats: Stats;
  synergies: ActiveSynergy[];
  dps: number;
  power: number;
}

export function computeTotalStats(
  mutations: MutationLoadout,
  equipped: EquippedGear,
  level: number,
  equipSlotLevels: EquipSlotLevels = DEFAULT_SLOT_LEVELS,
  activeHybridPaletteId: string | null = null,
): ComputedStatsResult {
  const total = emptyStats();
  // Base chibi stats
  total.hp = 120 + (level - 1) * 28;
  total.atk = 14 + (level - 1) * 4;
  total.def = 4 + (level - 1) * 1.4;
  total.spd = 1.05;
  total.crit = 0.08;
  total.critDmg = 1.5;

  // Genes
  for (const slot of Object.keys(mutations) as GeneSlot[]) {
    const state = mutations[slot];
    const def = getGeneDef(state.geneId);
    const mult = TIER_MULT[state.tier] ?? 1;
    addStats(total, def.stats, mult);
  }

  // Equipment (always applied even if visual is hidden by gene override!)
  // Multiplied by permanent Equip Slot Level!
  for (const slot of ALL_EQUIP_SLOTS) {
    const item = equipped[slot];
    if (item) {
      addStats(total, item.stats, getSlotUpgradeMult(equipSlotLevels[slot] ?? 1));
    }
  }

  // Synergies
  const synergies = computeSynergies(mutations);
  for (const syn of synergies) {
    addStats(total, syn.bonus, 1);
  }

  // Hybrid palette bonus (+5% all stats!)
  if (activeHybridPaletteId && HYBRID_PALETTE_MAP[activeHybridPaletteId]) {
    total.hp *= 1.05;
    total.atk *= 1.05;
    total.def *= 1.05;
    total.spd *= 1.05;
    total.crit *= 1.05;
    total.critDmg *= 1.05;
    total.thorns *= 1.05;
    total.regen *= 1.05;
    total.lifesteal *= 1.05;
    total.loot *= 1.05;
  }

  total.hp = Math.round(total.hp);
  total.atk = Math.round(total.atk);
  total.def = Math.round(total.def);
  total.spd = Number(Math.min(4.2, Math.max(0.5, total.spd)).toFixed(2));
  total.crit = Number(Math.min(0.85, Math.max(0, total.crit)).toFixed(2));
  total.critDmg = Number(total.critDmg.toFixed(2));
  total.thorns = Math.round(total.thorns);
  total.regen = Number(total.regen.toFixed(1));
  total.lifesteal = Number(Math.min(0.45, total.lifesteal).toFixed(2));
  total.loot = Number(total.loot.toFixed(2));

  const avgHit = total.atk * (1 - total.crit + total.crit * total.critDmg);
  const dps = Math.round(avgHit * total.spd);
  const power = Math.round(
    dps * 2.2 + total.hp * 0.45 + total.def * 3.5 + total.thorns * 2.4 + total.regen * 5,
  );

  return { stats: total, synergies, dps, power };
}

export function resolveAppearance(
  mutations: MutationLoadout,
  equipped: EquippedGear,
  activeHybridPaletteId: string | null = null,
  equipSlotLevels: EquipSlotLevels = DEFAULT_SLOT_LEVELS,
): ResolvedAppearance {
  const skinDef = getGeneDef(mutations.skin.geneId);
  const torsoDef = getGeneDef(mutations.torso.geneId);
  const hybrid = activeHybridPaletteId ? HYBRID_PALETTE_MAP[activeHybridPaletteId] : undefined;
  const palette = hybrid
    ? hybrid.palette
    : (skinDef.palette ?? FAMILY_PALETTES[skinDef.family] ?? FAMILY_PALETTES.starter);
  const skinPattern = hybrid ? hybrid.skinPattern : (skinDef.skinPattern ?? 'smooth');

  // Collect visual overrides from equipped genes
  const hiddenMap = new Map<EquipSlot, string>();
  for (const slot of Object.keys(mutations) as GeneSlot[]) {
    const def = getGeneDef(mutations[slot].geneId);
    if (def.overridesEquipVisual) {
      for (const eqSlot of def.overridesEquipVisual) {
        if (!hiddenMap.has(eqSlot)) {
          hiddenMap.set(eqSlot, def.overrideReason ?? `由「${def.name}」覆蓋外觀（屬性保留）`);
        }
      }
    }
  }

  // Base socket coordinates on a 64x64 chibi logical canvas
  const sockets: Record<GeneSlot | EquipSlot, { x: number; y: number }> = {
    back: { x: 32, y: 38 },
    tail: { x: 24, y: 46 },
    legs: { x: 32, y: 51 },
    torso: { x: 32, y: 41 },
    head: { x: 32, y: 24 },
    arms: { x: 32, y: 40 },
    skin: { x: 32, y: 41 },
    weapon: { x: 48, y: 41 },
    armor: { x: 32, y: 41 },
    relic: { x: 32, y: 12 },
    hat: { x: 32, y: 15 },
    cape: { x: 32, y: 39 },
    shoes: { x: 32, y: 54 },
  };

  // Slight rig adaptation by torso gene
  if (torsoDef.drawKind === 'torso_shell') {
    sockets.weapon.x = 51;
    sockets.head.y = 25;
  } else if (torsoDef.drawKind === 'torso_jelly') {
    sockets.head.y = 22;
    sockets.legs.y = 50;
  } else if (torsoDef.drawKind === 'torso_magma') {
    sockets.weapon.x = 50;
    sockets.back.y = 36;
  }

  const layers: ResolvedLayer[] = [];

  for (const slot of CORE_BODY_SLOTS) {
    const state = mutations[slot];
    const def = getGeneDef(state.geneId);
    const zIndex =
      slot === 'back'
        ? 10
        : slot === 'tail'
          ? 20
          : slot === 'legs'
            ? 30
            : slot === 'torso'
              ? 40
              : slot === 'head'
                ? 50
                : 60;

    layers.push({
      id: `gene_${slot}_${def.id}`,
      kind: 'gene',
      slot,
      drawKind: def.drawKind,
      family: def.family,
      tier: state.tier,
      seed: state.seed,
      zIndex,
      anchor: sockets[slot],
      rarity: def.rarity,
    });
  }

  const hiddenEquips: HiddenEquipInfo[] = [];
  for (const eqSlot of ALL_EQUIP_SLOTS) {
    const item = equipped[eqSlot];
    if (!item) continue;

    const reason = hiddenMap.get(eqSlot);
    if (reason) {
      hiddenEquips.push({ slot: eqSlot, reason });
      continue;
    }

    const eqDef = getEquipDef(item.defId);
    let zIndex = 70;
    if (eqSlot === 'cape') {
      zIndex = 8; // behind back/torso like wings & capes!
    } else if (eqSlot === 'shoes') {
      zIndex = 34; // right over legs!
    } else if (eqSlot === 'armor') {
      zIndex = eqDef.drawKind === 'equip_cape' ? 15 : 45;
    } else if (eqSlot === 'relic') {
      zIndex = 55;
    } else if (eqSlot === 'hat') {
      zIndex = 58; // right on top of the big chibi head!
    }

    layers.push({
      id: `equip_${eqSlot}_${item.uid}`,
      kind: 'equip',
      slot: eqSlot,
      drawKind: eqDef.drawKind,
      tier: item.rarity === 'legendary' ? 3 : item.rarity === 'epic' ? 2 : 1,
      seed: item.level,
      zIndex,
      anchor: sockets[eqSlot],
      color: eqDef.color,
      accent: eqDef.accent,
      rarity: item.rarity,
    });
  }

  layers.sort((a, b) => a.zIndex - b.zIndex);

  const synergies = computeSynergies(mutations);
  const auraColors = synergies.map((s) => s.color);
  const chimeraGlitch = synergies.some((s) => s.family === 'chimera');

  let floatingEyes = 0;
  if (mutations.head.geneId === 'void_head') floatingEyes += mutations.head.tier;
  if (mutations.back.geneId === 'void_back') floatingEyes += 1;
  if (chimeraGlitch) floatingEyes += 2;

  return {
    palette,
    skinPattern,
    layers,
    hiddenEquips,
    auraColors,
    chimeraGlitch,
    floatingEyes,
    hybridActive: Boolean(hybrid),
    equipGlowColor: getEquipMilestoneGlow(equipSlotLevels),
  };
}

export function rollDevourChoices(
  boss: EnemyEntity,
  currentMutations: MutationLoadout,
  rng: () => number = Math.random,
): DevourChoice[] {
  const slots: GeneSlot[] = ['head', 'torso', 'arms', 'legs', 'back', 'tail', 'skin'];
  // Shuffle slots
  for (let i = slots.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }

  const picked = slots.slice(0, 3);
  return picked.map((slot, idx) => {
    const geneId = boss.mutations[slot].geneId;
    const owned = currentMutations[slot];
    const isSame = owned.geneId === geneId;
    const currentTier = isSame ? owned.tier : 0;
    const nextTier = Math.min(3, currentTier + 1);
    return {
      id: `devour_${idx}_${geneId}`,
      geneId,
      isUpgrade: isSame && owned.tier < 3,
      currentTier,
      nextTier,
      seed: boss.mutations[slot].seed + Math.floor(rng() * 50),
      isBonusDrop: idx === 2 && rng() > 0.65,
    };
  });
}

export function getXpToNextLevel(level: number): number {
  return Math.round(40 + level * level * 16);
}
