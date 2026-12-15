import type { GeneFamily, TeamReaction } from './schemas.ts';

export const NON_STARTER_ELEMENTS: readonly GeneFamily[] = [
  'fire',
  'water',
  'wood',
  'earth',
  'wind',
  'light',
  'dark',
  'poison',
  'bone',
];

// 五元單向相剋環：水 → 火 → 風 → 土 → 木 → 水
const RING_BEATS: Partial<Record<GeneFamily, GeneFamily>> = {
  water: 'fire',
  fire: 'wind',
  wind: 'earth',
  earth: 'wood',
  wood: 'water',
};

export interface ElementMatchup {
  mult: number;
  kind: 'advantage' | 'resist' | 'mutual' | 'cancel' | 'neutral';
  label: string;
  shieldMult: number;
  clearsDebuff: boolean;
}

export function calcElementMatchup(
  attacker: GeneFamily,
  defender: GeneFamily,
): ElementMatchup {
  if (attacker === 'starter' || defender === 'starter') {
    return { mult: 1, kind: 'neutral', label: '', shieldMult: 1, clearsDebuff: false };
  }

  // 光 ↔ 暗 雙向互剋＋相消
  if (
    (attacker === 'light' && defender === 'dark') ||
    (attacker === 'dark' && defender === 'light')
  ) {
    return {
      mult: 1.35,
      kind: 'mutual',
      label: '光暗互剋!',
      shieldMult: 1.5,
      clearsDebuff: true,
    };
  }

  // 毒 ↔ 骨（不死）相消
  if (
    (attacker === 'poison' && defender === 'bone') ||
    (attacker === 'bone' && defender === 'poison')
  ) {
    return {
      mult: 1.0,
      kind: 'cancel',
      label: '相消',
      shieldMult: 1.25,
      clearsDebuff: true,
    };
  }

  // 五元單向相剋環
  if (RING_BEATS[attacker] === defender) {
    return {
      mult: 1.3,
      kind: 'advantage',
      label: '克制!',
      shieldMult: 1.45,
      clearsDebuff: false,
    };
  }

  if (RING_BEATS[defender] === attacker) {
    return {
      mult: 0.75,
      kind: 'resist',
      label: '抵抗',
      shieldMult: 0.75,
      clearsDebuff: false,
    };
  }

  return { mult: 1, kind: 'neutral', label: '', shieldMult: 1, clearsDebuff: false };
}

export function computeTeamReactions(primaryElements: GeneFamily[]): TeamReaction[] {
  const nonStarter = primaryElements.filter((e) => e !== 'starter');
  const set = new Set<GeneFamily>(nonStarter);
  const reactions: TeamReaction[] = [];

  if (set.has('fire') && set.has('water')) {
    reactions.push({
      id: 'react_evaporate',
      name: '蒸發增傷',
      elements: ['fire', 'water'],
      color: '#ff9a52',
      description: '火+水：全隊攻擊+12%、暴傷+25%',
      atkMult: 0.12,
      spdMult: 0,
      hpMult: 0,
      critBonus: 0,
      critDmgBonus: 0.25,
      regenBonus: 0,
      lifestealBonus: 0,
      lootBonus: 0,
    });
  }

  if (set.has('fire') && set.has('wind')) {
    reactions.push({
      id: 'react_wildfire',
      name: '烈風焚燒',
      elements: ['fire', 'wind'],
      color: '#ff6e42',
      description: '火+風：全隊攻速+15%、暴擊+8%',
      atkMult: 0,
      spdMult: 0.15,
      hpMult: 0,
      critBonus: 0.08,
      critDmgBonus: 0,
      regenBonus: 0,
      lifestealBonus: 0,
      lootBonus: 0,
    });
  }

  if (set.has('water') && set.has('wood')) {
    reactions.push({
      id: 'react_bloom',
      name: '生機滋養',
      elements: ['water', 'wood'],
      color: '#52e698',
      description: '水+木：全隊生命+15%、回復+8',
      atkMult: 0,
      spdMult: 0,
      hpMult: 0.15,
      critBonus: 0,
      critDmgBonus: 0,
      regenBonus: 8,
      lifestealBonus: 0,
      lootBonus: 0,
    });
  }

  if (set.has('light') && set.has('dark')) {
    reactions.push({
      id: 'react_chaos',
      name: '混沌共鳴',
      elements: ['light', 'dark'],
      color: '#c98aff',
      description: '光+暗：全隊攻擊+18%、吸血+5%',
      atkMult: 0.18,
      spdMult: 0,
      hpMult: 0,
      critBonus: 0,
      critDmgBonus: 0,
      regenBonus: 0,
      lifestealBonus: 0.05,
      lootBonus: 0,
    });
  }

  if (set.has('poison') && set.has('bone')) {
    reactions.push({
      id: 'react_plague',
      name: '死疫共振',
      elements: ['poison', 'bone'],
      color: '#a3ff47',
      description: '毒+骨：全隊暴傷+30%、掉寶+18%',
      atkMult: 0,
      spdMult: 0,
      hpMult: 0,
      critBonus: 0,
      critDmgBonus: 0.3,
      regenBonus: 0,
      lifestealBonus: 0,
      lootBonus: 0.18,
    });
  }

  // 純色隊共鳴（2 位或 3 位主屬性相同）
  const counts = new Map<GeneFamily, number>();
  for (const el of nonStarter) {
    counts.set(el, (counts.get(el) ?? 0) + 1);
  }
  for (const [el, count] of counts.entries()) {
    if (count >= 2) {
      const atkMult = count >= 3 ? 0.35 : 0.2;
      reactions.push({
        id: `react_pure_${el}`,
        name: count >= 3 ? `三重純色` : `雙重純色`,
        elements: [el],
        color: '#ffe45e',
        description: `${count}位同屬性：全隊攻擊+${Math.round(atkMult * 100)}%`,
        atkMult,
        spdMult: 0,
        hpMult: 0,
        critBonus: count >= 3 ? 0.06 : 0,
        critDmgBonus: 0,
        regenBonus: 0,
        lifestealBonus: 0,
        lootBonus: 0,
      });
    }
  }

  return reactions;
}
