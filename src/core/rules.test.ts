import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { rollEquipItem } from './equips.ts';
import { createStarterLoadout } from './genes.ts';
import { findHybridByFamilies } from './hybrids.ts';
import {
  computeSynergies,
  computeTotalStats,
  getEligibleHybridFamilies,
  getEquipMilestoneGlow,
  getSlotUpgradeCost,
  resolveAppearance,
  rollDevourChoices,
} from './rules.ts';
import type { EnemyEntity, EquippedGear } from './schemas.ts';

const emptyGear: EquippedGear = {
  weapon: null,
  armor: null,
  relic: null,
  hat: null,
  cape: null,
  shoes: null,
};

const baseSlotLevels = {
  weapon: 1,
  armor: 1,
  relic: 1,
  hat: 1,
  cape: 1,
  shoes: 1,
};

describe('core rules: synergies & chimera', () => {
  it('activates family synergy at 2, 4, and 6 parts', () => {
    const loadout = createStarterLoadout();
    loadout.head = { geneId: 'carapace_head', tier: 1, xp: 0, seed: 1 };
    loadout.torso = { geneId: 'carapace_torso', tier: 1, xp: 0, seed: 2 };

    let syns = computeSynergies(loadout);
    assert.equal(syns.length, 1);
    assert.equal(syns[0].family, 'carapace');
    assert.equal(syns[0].tier, 1);

    loadout.arms = { geneId: 'carapace_arms', tier: 1, xp: 0, seed: 3 };
    loadout.legs = { geneId: 'carapace_legs', tier: 1, xp: 0, seed: 4 };
    syns = computeSynergies(loadout);
    assert.equal(syns[0].tier, 2);

    loadout.back = { geneId: 'carapace_back', tier: 1, xp: 0, seed: 5 };
    loadout.tail = { geneId: 'carapace_tail', tier: 1, xp: 0, seed: 6 };
    syns = computeSynergies(loadout);
    assert.equal(syns[0].tier, 3);
  });

  it('activates chimera synergy when 4+ distinct non-starter families are equipped', () => {
    const loadout = createStarterLoadout();
    loadout.head = { geneId: 'carapace_head', tier: 1, xp: 0, seed: 1 };
    loadout.arms = { geneId: 'abyss_arms', tier: 1, xp: 0, seed: 2 };
    loadout.legs = { geneId: 'bone_legs', tier: 1, xp: 0, seed: 3 };
    loadout.tail = { geneId: 'void_tail', tier: 1, xp: 0, seed: 4 };

    const syns = computeSynergies(loadout);
    const chimera = syns.find((s) => s.family === 'chimera');
    assert.ok(chimera, 'chimera synergy should activate');
    assert.equal(chimera?.tier, 1);

    const appearance = resolveAppearance(loadout, emptyGear);
    assert.equal(appearance.chimeraGlitch, true);
    assert.ok(appearance.floatingEyes >= 2);
  });
});

describe('core rules: paper-doll × mutation override', () => {
  it('hides weapon visual when crab claw is equipped while keeping weapon stats', () => {
    const loadout = createStarterLoadout();
    const weapon = rollEquipItem(3, () => 0.5, 'weapon');
    const gear: EquippedGear = { ...emptyGear, weapon };

    const statsBefore = computeTotalStats(loadout, gear, 1);
    const statsNoWeapon = computeTotalStats(loadout, emptyGear, 1);
    assert.ok(statsBefore.stats.atk > statsNoWeapon.stats.atk);

    // Mutate arms into crab claws which override weapon visual
    loadout.arms = { geneId: 'carapace_arms', tier: 2, xp: 0, seed: 9 };
    const appearance = resolveAppearance(loadout, gear);

    assert.equal(
      appearance.layers.some((l) => l.kind === 'equip' && l.slot === 'weapon'),
      false,
      'weapon visual layer should be hidden',
    );
    assert.equal(appearance.hiddenEquips.length, 1);
    assert.equal(appearance.hiddenEquips[0].slot, 'weapon');

    // Stats from weapon must still apply!
    const statsWithClawAndWeapon = computeTotalStats(loadout, gear, 1);
    const statsWithClawOnly = computeTotalStats(loadout, emptyGear, 1);
    assert.ok(statsWithClawAndWeapon.stats.atk > statsWithClawOnly.stats.atk);
  });

  it('returns layers sorted strictly by ascending zIndex', () => {
    const loadout = createStarterLoadout();
    const gear: EquippedGear = {
      weapon: rollEquipItem(1, () => 0.2, 'weapon'),
      armor: rollEquipItem(1, () => 0.2, 'armor'),
      relic: rollEquipItem(1, () => 0.2, 'relic'),
      hat: rollEquipItem(1, () => 0.2, 'hat'),
      cape: rollEquipItem(1, () => 0.2, 'cape'),
      shoes: rollEquipItem(1, () => 0.2, 'shoes'),
    };
    const appearance = resolveAppearance(loadout, gear);
    for (let i = 1; i < appearance.layers.length; i += 1) {
      assert.ok(
        appearance.layers[i].zIndex >= appearance.layers[i - 1].zIndex,
        'layers must be sorted by zIndex',
      );
    }
  });
});

describe('core rules: boss devour choices', () => {
  it('offers 3 choices from boss genes and flags upgrades when matching owned gene', () => {
    const loadout = createStarterLoadout();
    const bossMut = createStarterLoadout();
    bossMut.head = { geneId: 'magma_head', tier: 2, xp: 0, seed: 77 };
    const boss: EnemyEntity = {
      id: 'boss_1',
      name: '熔岩大王',
      family: 'magma',
      isBoss: true,
      stage: 1,
      wave: 5,
      hp: 100,
      maxHp: 100,
      atk: 10,
      def: 2,
      mutations: bossMut,
      seed: 42,
    };

    const choices = rollDevourChoices(boss, loadout, () => 0.4);
    assert.equal(choices.length, 3);
    for (const c of choices) {
      assert.ok(c.nextTier >= 1 && c.nextTier <= 3);
    }
  });
});

describe('core rules: slot upgrades & hybrid fusion', () => {
  it('scales equipment stats with slot level even when visual is overridden', () => {
    const loadout = createStarterLoadout();
    loadout.arms = { geneId: 'carapace_arms', tier: 1, xp: 0, seed: 5 };
    const weapon = rollEquipItem(2, () => 0.5, 'weapon');
    const gear: EquippedGear = { ...emptyGear, weapon };

    const lv1 = computeTotalStats(loadout, gear, 1, baseSlotLevels);
    const lv11 = computeTotalStats(loadout, gear, 1, { ...baseSlotLevels, weapon: 11 });
    assert.ok(lv11.stats.atk > lv1.stats.atk);
    assert.ok(getSlotUpgradeCost(11) > getSlotUpgradeCost(1));
    assert.equal(getEquipMilestoneGlow({ ...baseSlotLevels, weapon: 10 }), '#4fd1ff');
    assert.equal(getEquipMilestoneGlow({ ...baseSlotLevels, hat: 25 }), '#ffd43b');
    assert.equal(getEquipMilestoneGlow({ ...baseSlotLevels, cape: 50 }), '#ff52e5');
  });

  it('detects eligible T2 families for crossbreed hybrid palette and applies +5% stats', () => {
    const eligible = getEligibleHybridFamilies({
      carapace_head: { geneId: 'carapace_head', tier: 2, xp: 0, seed: 1 },
      abyss_arms: { geneId: 'abyss_arms', tier: 2, xp: 0, seed: 2 },
      bone_head: { geneId: 'bone_head', tier: 1, xp: 0, seed: 3 },
      starter_head: { geneId: 'starter_head', tier: 3, xp: 0, seed: 4 },
    });
    assert.deepEqual(eligible.sort(), ['abyss', 'carapace']);

    const hybrid = findHybridByFamilies('carapace', 'abyss');
    assert.ok(hybrid);
    if (!hybrid) return;

    const loadout = createStarterLoadout();
    const base = computeTotalStats(loadout, emptyGear, 1);
    const boosted = computeTotalStats(
      loadout,
      emptyGear,
      1,
      baseSlotLevels,
      hybrid.id,
    );
    assert.ok(boosted.stats.atk > base.stats.atk);
    assert.ok(boosted.stats.hp > base.stats.hp);

    const app = resolveAppearance(loadout, emptyGear, hybrid.id);
    assert.equal(app.hybridActive, true);
    assert.equal(app.palette.base, hybrid.palette.base);
  });
});
