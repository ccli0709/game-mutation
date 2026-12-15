import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createStarterLoadout } from '../core/genes.ts';
import { computeTotalStats } from '../core/rules.ts';
import { calcEnemyHit, calcKillRewards, calcOfflineRewards, calcPlayerHit } from './combat.ts';
import { spawnEnemy } from './enemies.ts';

const emptyGear = {
  weapon: null,
  armor: null,
  relic: null,
  hat: null,
  cape: null,
  shoes: null,
};

describe('engine: enemies & combat', () => {
  it('scales boss stats significantly above normal mobs', () => {
    const mob = spawnEnemy(2, 3, false, () => 0.3);
    const boss = spawnEnemy(2, 5, true, () => 0.3);
    assert.ok(boss.maxHp > mob.maxHp * 3);
    assert.ok(boss.atk > mob.atk * 2);
    assert.equal(boss.isBoss, true);
  });

  it('computes critical hits, lifesteal, and thorns deterministically', () => {
    const { stats } = computeTotalStats(createStarterLoadout(), emptyGear, 1);
    stats.crit = 1;
    stats.critDmg = 2;
    stats.lifesteal = 0.25;
    stats.thorns = 9;

    const enemy = spawnEnemy(1, 1, false, () => 0.5);
    const pHit = calcPlayerHit(stats, enemy, () => 0.5);
    assert.equal(pHit.isCrit, true);
    assert.ok(pHit.damage > stats.atk);
    assert.ok(pHit.healed > 0);

    const eHit = calcEnemyHit(stats, enemy, () => 0.5);
    assert.ok(eHit.damage >= 1);
    assert.equal(eHit.thornsDamage, 9);
  });

  it('caps offline rewards at 8 hours and ignores <30s away', () => {
    const now = 10_000_000;
    assert.equal(calcOfflineRewards(now - 10_000, now, 1, 20, 0), null);

    const reward = calcOfflineRewards(now - 12 * 3600 * 1000, now, 2, 50, 0.2, () => 0.5);
    assert.ok(reward);
    if (!reward) return;
    assert.equal(reward.secondsAway, 8 * 3600);
    assert.ok(reward.goldEarned > 0);
    assert.ok(reward.kills > 0);
    assert.ok(reward.itemsFound.length <= 6);
  });

  it('grants DNA on boss kill', () => {
    const { stats } = computeTotalStats(createStarterLoadout(), emptyGear, 1);
    const boss = spawnEnemy(3, 5, true, () => 0.2);
    const rewards = calcKillRewards(boss, stats, () => 0.1);
    assert.ok(rewards.dna >= 10);
    assert.ok(rewards.gold > 0);
    assert.ok(rewards.droppedItem !== null);
  });

  it('gives elemental shield to stage 20+ bosses and rotating weaknesses to stage 50+ bosses', () => {
    const boss19 = spawnEnemy(19, 5, true, () => 0.2);
    const boss20 = spawnEnemy(20, 5, true, () => 0.2);
    const boss50 = spawnEnemy(50, 5, true, () => 0.2);
    assert.equal(boss19.maxShield, 0);
    assert.ok(boss20.maxShield > 0);
    assert.ok(boss20.shieldElement);
    assert.ok(boss50.rotatingElements && boss50.rotatingElements.length >= 2);
  });
});
