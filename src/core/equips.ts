import type { EquipDef, EquipItem, EquipSlot, Rarity, Stats } from './schemas.ts';

const s = (partial: Partial<Stats>): Stats => ({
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
  elemDmg: 0,
  ...partial,
});

export const EQUIP_DEFS: EquipDef[] = [
  // Weapons
  {
    id: 'w_lollipop',
    name: '漩渦棒棒糖鎚',
    slot: 'weapon',
    drawKind: 'equip_lollipop',
    baseRarity: 'common',
    baseStats: s({ atk: 8, crit: 0.03 }),
    color: '#ff6ec7',
    accent: '#ffffff',
  },
  {
    id: 'w_bone_sword',
    name: '大骨頭砍刀',
    slot: 'weapon',
    drawKind: 'equip_sword',
    baseRarity: 'rare',
    baseStats: s({ atk: 12, critDmg: 0.14 }),
    color: '#9ee6ff',
    accent: '#ffe94f',
  },
  {
    id: 'w_star_wand',
    name: '星星魔法棒',
    slot: 'weapon',
    drawKind: 'equip_wand',
    baseRarity: 'epic',
    baseStats: s({ atk: 14, spd: 0.16, loot: 0.08 }),
    color: '#ffe04f',
    accent: '#ff5eb8',
  },
  {
    id: 'w_cleaver',
    name: '怪味大菜刀',
    slot: 'weapon',
    drawKind: 'equip_axe',
    baseRarity: 'rare',
    baseStats: s({ atk: 16, crit: 0.04 }),
    color: '#c9d7f2',
    accent: '#ff5252',
  },

  // Armor
  {
    id: 'a_hero_cape',
    name: '小紅超人披風',
    slot: 'armor',
    drawKind: 'equip_cape',
    baseRarity: 'common',
    baseStats: s({ hp: 28, def: 4 }),
    color: '#ff4f6e',
    accent: '#ffe94f',
  },
  {
    id: 'a_bib',
    name: '口水兜小圍裙',
    slot: 'armor',
    drawKind: 'equip_bib',
    baseRarity: 'common',
    baseStats: s({ hp: 34, regen: 2.2 }),
    color: '#fff59d',
    accent: '#5ce1e6',
  },
  {
    id: 'a_shell_vest',
    name: '亮晶晶甲背心',
    slot: 'armor',
    drawKind: 'equip_vest',
    baseRarity: 'rare',
    baseStats: s({ hp: 46, def: 8, thorns: 4 }),
    color: '#57e3ff',
    accent: '#ff8a3d',
  },
  {
    id: 'a_royal_cloak',
    name: '毛絨絨國王袍',
    slot: 'armor',
    drawKind: 'equip_cape',
    baseRarity: 'epic',
    baseStats: s({ hp: 58, def: 10, loot: 0.1 }),
    color: '#9c4dff',
    accent: '#fff3a1',
  },

  // Relics
  {
    id: 'r_halo',
    name: '壞掉的小光環',
    slot: 'relic',
    drawKind: 'equip_halo',
    baseRarity: 'rare',
    baseStats: s({ hp: 20, regen: 2, crit: 0.04 }),
    color: '#ffe94f',
    accent: '#ffffff',
  },
  {
    id: 'r_crown',
    name: '歪歪小紙皇冠',
    slot: 'relic',
    drawKind: 'equip_crown',
    baseRarity: 'epic',
    baseStats: s({ atk: 10, loot: 0.15, critDmg: 0.16 }),
    color: '#ffcf33',
    accent: '#ff4f9a',
  },
  {
    id: 'r_eye_orb',
    name: '飄飄糖果眼球',
    slot: 'relic',
    drawKind: 'equip_orb',
    baseRarity: 'epic',
    baseStats: s({ atk: 12, lifesteal: 0.04, crit: 0.05 }),
    color: '#9bff3b',
    accent: '#ff4fd8',
  },
  {
    id: 'r_ribbon',
    name: '巨大蝴蝶結',
    slot: 'relic',
    drawKind: 'equip_ribbon',
    baseRarity: 'common',
    baseStats: s({ hp: 18, spd: 0.12, loot: 0.06 }),
    color: '#ff70c6',
    accent: '#fff3a1',
  },

  // Hats (帽子)
  {
    id: 'h_cap',
    name: '反戴嘻哈鴨舌帽',
    slot: 'hat',
    drawKind: 'equip_cap',
    baseRarity: 'common',
    baseStats: s({ hp: 22, spd: 0.1, crit: 0.04 }),
    color: '#ff4f6e',
    accent: '#fffdf7',
  },
  {
    id: 'h_wizard',
    name: '星星尖尖巫師帽',
    slot: 'hat',
    drawKind: 'equip_wizard_hat',
    baseRarity: 'rare',
    baseStats: s({ atk: 10, critDmg: 0.18, loot: 0.1 }),
    color: '#7a3cff',
    accent: '#ffe94f',
  },
  {
    id: 'h_viking',
    name: '牛角勇者小頭盔',
    slot: 'hat',
    drawKind: 'equip_viking',
    baseRarity: 'epic',
    baseStats: s({ hp: 40, def: 9, atk: 8 }),
    color: '#9ee6ff',
    accent: '#fff4de',
  },

  // Capes / Wings (披風/翅膀)
  {
    id: 'c_angel_wings',
    name: '紙板小天使翅',
    slot: 'cape',
    drawKind: 'equip_hero_wings',
    baseRarity: 'rare',
    baseStats: s({ hp: 32, regen: 3, spd: 0.14 }),
    color: '#fffdf7',
    accent: '#ffe94f',
  },
  {
    id: 'c_bat_cape',
    name: '小蝙蝠鋸齒披風',
    slot: 'cape',
    drawKind: 'equip_bat_cape',
    baseRarity: 'epic',
    baseStats: s({ atk: 12, lifesteal: 0.04, crit: 0.06 }),
    color: '#4f248c',
    accent: '#ff4fa3',
  },
  {
    id: 'c_jetpack',
    name: '塗鴉小火箭背包',
    slot: 'cape',
    drawKind: 'equip_jetpack',
    baseRarity: 'legendary',
    baseStats: s({ atk: 16, spd: 0.24, thorns: 6 }),
    color: '#ff6e40',
    accent: '#42f5d1',
  },

  // Shoes (鞋子)
  {
    id: 's_sneakers',
    name: '紅白彈跳球鞋',
    slot: 'shoes',
    drawKind: 'equip_sneakers',
    baseRarity: 'common',
    baseStats: s({ hp: 18, spd: 0.16 }),
    color: '#ff3b5c',
    accent: '#fffdf7',
  },
  {
    id: 's_boots',
    name: '閃亮亮重裝鐵靴',
    slot: 'shoes',
    drawKind: 'equip_boots',
    baseRarity: 'rare',
    baseStats: s({ def: 9, hp: 28, thorns: 5 }),
    color: '#7cc7ff',
    accent: '#ffe94f',
  },
  {
    id: 's_slippers',
    name: '怪獸大爪毛拖鞋',
    slot: 'shoes',
    drawKind: 'equip_slippers',
    baseRarity: 'epic',
    baseStats: s({ atk: 11, crit: 0.07, loot: 0.09 }),
    color: '#a6ff00',
    accent: '#ff4fa3',
  },
];

export const EQUIP_MAP: Record<string, EquipDef> = Object.fromEntries(
  EQUIP_DEFS.map((e) => [e.id, e]),
);

export function getEquipDef(id: string): EquipDef {
  return EQUIP_MAP[id] ?? EQUIP_DEFS[0];
}

export const RARITY_MULT: Record<Rarity, number> = {
  common: 1,
  rare: 1.38,
  epic: 1.9,
  legendary: 2.65,
};

export const RARITY_LABEL: Record<Rarity, string> = {
  common: '普通',
  rare: '稀有',
  epic: '史詩',
  legendary: '傳說',
};

export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#9de5c7',
  rare: '#4fd1ff',
  epic: '#d073ff',
  legendary: '#ffd43b',
};

const AFFIX_POOL: Array<{ label: string; stat: keyof Stats; value: number }> = [
  { label: '狂暴', stat: 'atk', value: 6 },
  { label: 'Q彈', stat: 'hp', value: 26 },
  { label: '硬邦邦', stat: 'def', value: 5 },
  { label: '快轉', stat: 'spd', value: 0.14 },
  { label: '尖銳', stat: 'crit', value: 0.06 },
  { label: '爆裂', stat: 'critDmg', value: 0.22 },
  { label: '吸血', stat: 'lifesteal', value: 0.04 },
  { label: '閃亮', stat: 'loot', value: 0.12 },
  { label: '扎人', stat: 'thorns', value: 6 },
];

export function rollEquipItem(
  level: number,
  rng: () => number = Math.random,
  forcedSlot?: EquipSlot,
  minRarityBoost = 0,
): EquipItem {
  const pool = forcedSlot
    ? EQUIP_DEFS.filter((e) => e.slot === forcedSlot)
    : EQUIP_DEFS;
  const def = pool[Math.floor(rng() * pool.length)] ?? EQUIP_DEFS[0];

  const roll = rng() + minRarityBoost;
  let rarity: Rarity = 'common';
  if (roll > 0.94) rarity = 'legendary';
  else if (roll > 0.72) rarity = 'epic';
  else if (roll > 0.4) rarity = 'rare';

  const scale = (1 + (level - 1) * 0.22) * RARITY_MULT[rarity];
  const stats = s({});
  for (const key of Object.keys(stats) as Array<keyof Stats>) {
    const base = def.baseStats[key];
    if (base > 0) {
      if (key === 'spd' || key === 'crit' || key === 'critDmg' || key === 'lifesteal' || key === 'loot') {
        stats[key] = Math.round(base * RARITY_MULT[rarity] * 100) / 100;
      } else {
        stats[key] = Math.max(1, Math.round(base * scale));
      }
    }
  }

  let affixLabel: string | undefined;
  if (rarity !== 'common') {
    const affix = AFFIX_POOL[Math.floor(rng() * AFFIX_POOL.length)];
    affixLabel = affix.label;
    if (affix.stat === 'spd' || affix.stat === 'crit' || affix.stat === 'critDmg' || affix.stat === 'lifesteal' || affix.stat === 'loot') {
      stats[affix.stat] = Math.round((stats[affix.stat] + affix.value * (rarity === 'legendary' ? 1.5 : 1)) * 100) / 100;
    } else {
      stats[affix.stat] = Math.round(stats[affix.stat] + affix.value * (1 + (level - 1) * 0.16));
    }
  }

  const uid = `eq_${Date.now().toString(36)}_${Math.floor(rng() * 1e6).toString(36)}`;
  return {
    uid,
    defId: def.id,
    name: affixLabel ? `${affixLabel}·${def.name}` : def.name,
    slot: def.slot,
    rarity,
    level,
    stats,
    affixLabel,
  };
}
