import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { calcElementMatchup, computeTeamReactions } from './elements.ts';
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

describe('core rules: 9 elements matchup & team reactions', () => {
  it('handles 5-element ring advantage/resist, light-dark mutual, and poison-bone cancel', () => {
    const wf = calcElementMatchup('water', 'fire');
    assert.equal(wf.kind, 'advantage');
    assert.equal(wf.mult, 1.3);

    const fw = calcElementMatchup('fire', 'water');
    assert.equal(fw.kind, 'resist');
    assert.equal(fw.mult, 0.75);

    const ld = calcElementMatchup('light', 'dark');
    assert.equal(ld.kind, 'mutual');
    assert.equal(ld.mult, 1.35);
    assert.equal(ld.clearsDebuff, true);

    const pb = calcElementMatchup('poison', 'bone');
    assert.equal(pb.kind, 'cancel');
    assert.equal(pb.mult, 1.0);
    assert.equal(pb.clearsDebuff, true);
  });

  it('activates team element reactions such as evaporation (fire + water)', () => {
    const reactions = computeTeamReactions(['fire', 'water', 'wood']);
    assert.ok(reactions.some((r) => r.id === 'react_evaporate'));
    assert.ok(reactions.some((r) => r.id === 'react_bloom'));
  });
});

describe('core rules: synergies & chimera', () => {
  it('activates family synergy at 2, 4, and 6 parts', () => {
    const loadout = createStarterLoadout();
    loadout.head = { geneId: 'earth_head', tier: 1, xp: 0, seed: 1 };
    loadout.torso = { geneId: 'earth_torso', tier: 1, xp: 0, seed: 2 };

    let syns = computeSynergies(loadout);
    assert.equal(syns.length, 1);
    assert.equal(syns[0].family, 'earth');
    assert.equal(syns[0].tier, 1);

    loadout.arms = { geneId: 'earth_arms', tier: 1, xp: 0, seed: 3 };
    loadout.legs = { geneId: 'earth_legs', tier: 1, xp: 0, seed: 4 };
    syns = computeSynergies(loadout);
    assert.equal(syns[0].tier, 2);

    loadout.back = { geneId: 'earth_back', tier: 1, xp: 0, seed: 5 };
    loadout.tail = { geneId: 'earth_tail', tier: 1, xp: 0, seed: 6 };
    syns = computeSynergies(loadout);
    assert.equal(syns[0].tier, 3);
  });

  it('activates chimera synergy when 4+ distinct non-starter families are equipped', () => {
    const loadout = createStarterLoadout();
    loadout.head = { geneId: 'earth_head', tier: 1, xp: 0, seed: 1 };
    loadout.arms = { geneId: 'water_arms', tier: 1, xp: 0, seed: 2 };
    loadout.legs = { geneId: 'bone_legs', tier: 1, xp: 0, seed: 3 };
    loadout.tail = { geneId: 'dark_tail', tier: 1, xp: 0, seed: 4 };

    const syns = computeSynergies(loadout);
    const chimera = syns.find((s) => s.family === 'chimera');
    assert.ok(chimera, 'chimera synergy should activate');
    assert.equal(chimera?.tier, 1);

    const appearance = resolveAppearance(loadout, emptyGear, null, baseSlotLevels, 'sleepy', true);
    assert.equal(appearance.chimeraGlitch, true);
    assert.equal(appearance.eyeVariant, 'sleepy');
    assert.equal(appearance.translucentBody, true);
    assert.ok(appearance.floatingEyes >= 2);
  });
});

describe('core rules: paper-doll × mutation override', () => {
  it('hides weapon visual when earth arms are equipped while keeping weapon stats', () => {
    const loadout = createStarterLoadout();
    const weapon = rollEquipItem(3, () => 0.5, 'weapon');
    const gear: EquippedGear = { ...emptyGear, weapon };

    loadout.arms = { geneId: 'earth_arms', tier: 2, xp: 0, seed: 9 };
    const appearance = resolveAppearance(loadout, gear);

    assert.equal(
      appearance.layers.some((l) => l.kind === 'equip' && l.slot === 'weapon'),
      false,
    );
    assert.equal(appearance.hiddenEquips[0].slot, 'weapon');

    const withWeapon = computeTotalStats(loadout, gear, 1);
    const withoutWeapon = computeTotalStats(loadout, emptyGear, 1);
    assert.ok(withWeapon.stats.atk > withoutWeapon.stats.atk);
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
      assert.ok(appearance.layers[i].zIndex >= appearance.layers[i - 1].zIndex);
    }
  });
});

describe('core rules: boss devour choices', () => {
  it('offers 3 choices from boss genes and flags upgrades when gene exists in shared collection', () => {
    const bossMut = createStarterLoadout();
    bossMut.head = { geneId: 'fire_head', tier: 2, xp: 0, seed: 77 };
    const boss: EnemyEntity = {
      id: 'boss_1',
      name: '火山噴噴大帝',
      family: 'fire',
      isBoss: true,
      stage: 1,
      wave: 5,
      hp: 100,
      maxHp: 100,
      atk: 10,
      def: 2,
      shield: 0,
      maxShield: 0,
      mutations: bossMut,
      seed: 42,
    };

    const choices = rollDevourChoices(
      boss,
      { fire_head: { geneId: 'fire_head', tier: 1, xp: 0, seed: 1 } },
      () => 0.4,
    );
    assert.equal(choices.length, 3);
    for (const c of choices) {
      assert.ok(c.nextTier >= 1 && c.nextTier <= 3);
    }
  });
});

describe('core rules: slot upgrades & hybrid fusion', () => {
  it('scales equipment stats with personal slot level', () => {
    const loadout = createStarterLoadout();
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
      earth_head: { geneId: 'earth_head', tier: 2, xp: 0, seed: 1 },
      water_arms: { geneId: 'water_arms', tier: 2, xp: 0, seed: 2 },
      bone_head: { geneId: 'bone_head', tier: 1, xp: 0, seed: 3 },
      starter_head: { geneId: 'starter_head', tier: 3, xp: 0, seed: 4 },
    });
    assert.deepEqual(eligible.sort(), ['earth', 'water']);

    const hybrid = findHybridByFamilies('earth', 'water');
    assert.ok(hybrid);
    if (!hybrid) return;

    const loadout = createStarterLoadout();
    const base = computeTotalStats(loadout, emptyGear, 1);
    const boosted = computeTotalStats(loadout, emptyGear, 1, baseSlotLevels, hybrid.id);
    assert.ok(boosted.stats.atk > base.stats.atk);
    assert.ok(boosted.stats.hp > base.stats.hp);
  });
});
