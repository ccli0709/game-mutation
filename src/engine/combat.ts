import { calcElementMatchup, type ElementMatchup } from '../core/elements.ts';
import { rollEquipItem } from '../core/equips.ts';
import type { EnemyEntity, EquipItem, GeneFamily, OfflineReward, Stats } from '../core/schemas.ts';

export interface HitResult {
  damage: number;
  shieldDamage: number;
  isCrit: boolean;
  healed: number;
  thornsDamage: number;
  matchup?: ElementMatchup;
}

export function calcPlayerHit(
  playerStats: Stats,
  enemy: EnemyEntity,
  rng: () => number = Math.random,
  attackerElement: GeneFamily = 'starter',
): HitResult {
  const isCrit = rng() < playerStats.crit;
  const variance = 0.92 + rng() * 0.16;
  const elemBonus = 1 + (playerStats.elemDmg ?? 0);
  const targetElem = enemy.shield > 0 && enemy.shieldElement ? enemy.shieldElement : enemy.family;
  const matchup = calcElementMatchup(attackerElement, targetElem);

  const raw = Math.max(1, playerStats.atk * elemBonus * variance - enemy.def * 0.45);
  let damage = Math.max(1, Math.round(raw * (isCrit ? playerStats.critDmg : 1) * matchup.mult));
  let shieldDamage = 0;

  if (enemy.shield > 0) {
    shieldDamage = Math.max(1, Math.round(damage * matchup.shieldMult));
    damage = Math.max(1, Math.round(damage * 0.55));
  }

  const healed = playerStats.lifesteal > 0 ? Math.round(damage * playerStats.lifesteal) : 0;
  return { damage, shieldDamage, isCrit, healed, thornsDamage: 0, matchup };
}

export function calcEnemyHit(
  playerStats: Stats,
  enemy: EnemyEntity,
  rng: () => number = Math.random,
  defenderElement: GeneFamily = 'starter',
): HitResult {
  const variance = 0.9 + rng() * 0.2;
  const matchup = calcElementMatchup(enemy.family, defenderElement);
  const damage = Math.max(
    1,
    Math.round(enemy.atk * variance * matchup.mult - playerStats.def * 0.55),
  );
  const thornsDamage = playerStats.thorns > 0 ? Math.round(playerStats.thorns) : 0;
  return { damage, shieldDamage: 0, isCrit: false, healed: 0, thornsDamage, matchup };
}

export function calcKillRewards(
  enemy: EnemyEntity,
  playerStats: Stats,
  rng: () => number = Math.random,
): {
  gold: number;
  xp: number;
  dna: number;
  droppedItem: EquipItem | null;
} {
  const lootMult = 1 + playerStats.loot;
  const stageScale = Math.pow(1.25, enemy.stage - 1);
  const gold = Math.round((enemy.isBoss ? 65 : 14) * stageScale * lootMult);
  const xp = Math.round((enemy.isBoss ? 52 : 13) * stageScale);
  const dna = enemy.isBoss ? Math.round(8 + enemy.stage * 2.5) : rng() < 0.22 ? 1 : 0;

  const dropChance = enemy.isBoss ? 0.95 : Math.min(0.45, 0.16 + playerStats.loot * 0.18);
  const droppedItem =
    rng() < dropChance
      ? rollEquipItem(enemy.stage, rng, undefined, enemy.isBoss ? 0.22 : 0)
      : null;

  return { gold, xp, dna, droppedItem };
}

export function calcOfflineRewards(
  lastSavedAt: number,
  now: number,
  stage: number,
  dps: number,
  lootBonus: number,
  rng: () => number = Math.random,
): OfflineReward | null {
  const maxSeconds = 8 * 60 * 60;
  const rawSeconds = Math.floor((now - lastSavedAt) / 1000);
  if (rawSeconds < 30) return null;

  const secondsAway = Math.min(maxSeconds, rawSeconds);
  const avgEnemyHp = 68 * Math.pow(1.26, stage - 1);
  const killsPerSec = Math.min(0.6, Math.max(0.05, dps / Math.max(10, avgEnemyHp * 1.4)));
  const kills = Math.max(1, Math.floor(secondsAway * killsPerSec));
  const stageScale = Math.pow(1.25, stage - 1);
  const goldEarned = Math.round(kills * 11 * stageScale * (1 + lootBonus));
  const dnaEarned = Math.max(1, Math.floor(kills * 0.18));

  const itemCount = Math.min(6, Math.floor(secondsAway / 600) + (secondsAway >= 120 ? 1 : 0));
  const itemsFound: EquipItem[] = [];
  for (let i = 0; i < itemCount; i += 1) {
    itemsFound.push(rollEquipItem(stage, rng));
  }

  return {
    secondsAway,
    goldEarned,
    kills,
    dnaEarned,
    itemsFound,
  };
}
