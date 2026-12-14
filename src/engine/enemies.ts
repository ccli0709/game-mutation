import { getGenesByFamily } from '../core/genes.ts';
import type { EnemyEntity, GeneFamily, GeneSlot, MutationLoadout } from '../core/schemas.ts';

export const WAVES_PER_STAGE = 5;

const STAGE_FAMILIES: GeneFamily[] = ['carapace', 'abyss', 'bone', 'void', 'magma'];

const MOB_NAMES: Record<GeneFamily, string[]> = {
  starter: ['果凍噗噗', '薄荷糰子'],
  carapace: ['橘殼咔咔', '小蟹呆呆', '獨角滾滾'],
  abyss: ['藍泡泡怪', '粉觸手君', '呆萌小水母'],
  bone: ['笑臉小骨', '咔啦排骨', '蹦蹦骷髏'],
  void: ['糖果眼球', '紫霧小團', '眨眼怪蛋'],
  magma: ['噴火小籠', '爆米熔岩', '燙口丸子'],
};

const BOSS_NAMES: Record<GeneFamily, string[]> = {
  starter: ['巨大布丁王'],
  carapace: ['巨螯蟹將軍', '獨角甲殼霸王'],
  abyss: ['霓虹大章魚王', '深海燈籠皇后'],
  bone: ['粉心骷髏伯爵', '白骨飛翼大王'],
  void: ['千眼糖果魔神', '黑洞漩渦領主'],
  magma: ['火山噴噴大帝', '焦糖熔爐巨獸'],
};

export function getStageFamily(stage: number): GeneFamily {
  return STAGE_FAMILIES[(stage - 1) % STAGE_FAMILIES.length];
}

export function getStageTheme(stage: number): {
  name: string;
  skyTop: string;
  skyBottom: string;
  ground: string;
  groundTop: string;
  accent: string;
} {
  const family = getStageFamily(stage);
  switch (family) {
    case 'carapace':
      return {
        name: '橘光甲殼海灘',
        skyTop: '#ff9a62',
        skyBottom: '#ffd699',
        ground: '#d96b43',
        groundTop: '#ffaa5e',
        accent: '#42f5d1',
      };
    case 'abyss':
      return {
        name: '霓虹果凍深海',
        skyTop: '#2447a8',
        skyBottom: '#42b6ff',
        ground: '#1a2f6e',
        groundTop: '#4fdfff',
        accent: '#ff5eb8',
      };
    case 'bone':
      return {
        name: '奶油骸骨遊樂園',
        skyTop: '#6b47a8',
        skyBottom: '#d9b3ff',
        ground: '#4a356e',
        groundTop: '#ede0f7',
        accent: '#ffe94f',
      };
    case 'void':
      return {
        name: '糖果虛空星原',
        skyTop: '#26104a',
        skyBottom: '#7132c9',
        ground: '#1d0d38',
        groundTop: '#9c5cff',
        accent: '#9bff3b',
      };
    case 'magma':
    default:
      return {
        name: '焦糖熔岩派對',
        skyTop: '#7d1633',
        skyBottom: '#ff6452',
        ground: '#471224',
        groundTop: '#ff8a4c',
        accent: '#ffe94f',
      };
  }
}

function buildEnemyMutations(
  family: GeneFamily,
  isBoss: boolean,
  stage: number,
  rng: () => number,
): MutationLoadout {
  const pickFromFamily = (fam: GeneFamily, slot: GeneSlot) => {
    const list = getGenesByFamily(fam);
    return list.find((g) => g.slot === slot) ?? list[0];
  };

  const secondaryFam = STAGE_FAMILIES[Math.floor(rng() * STAGE_FAMILIES.length)];
  const slots: GeneSlot[] = ['head', 'torso', 'arms', 'legs', 'back', 'tail', 'skin'];
  const tier = isBoss ? Math.min(3, 1 + Math.floor(stage / 4)) : 1;

  const out = {} as MutationLoadout;
  for (const slot of slots) {
    // Bosses use mostly their signature family with 1–2 wild hybrid slots!
    const useMain = isBoss ? slot === 'skin' || slot === 'head' || rng() < 0.72 : rng() < 0.7;
    const fam = useMain ? family : secondaryFam;
    const def = pickFromFamily(fam, slot);
    out[slot] = {
      geneId: def.id,
      tier: isBoss && (slot === 'head' || slot === 'back' || slot === 'tail') ? tier : 1,
      xp: 0,
      seed: Math.floor(rng() * 10000),
    };
  }
  return out;
}

export function spawnEnemy(
  stage: number,
  wave: number,
  isBoss: boolean,
  rng: () => number = Math.random,
): EnemyEntity {
  const family = getStageFamily(stage);
  const scale = Math.pow(1.36, stage - 1) * (1 + (wave - 1) * 0.14);
  const baseHp = isBoss ? 290 * scale : 68 * scale;
  const baseAtk = isBoss ? 24 * scale : 8 * scale;
  const baseDef = isBoss ? 6 * scale : 1.8 * scale;

  const names = isBoss ? BOSS_NAMES[family] : MOB_NAMES[family];
  const name = names[Math.floor(rng() * names.length)] ?? '怪怪獸';

  return {
    id: `enemy_${stage}_${wave}_${isBoss ? 'boss' : 'mob'}_${Math.floor(rng() * 1e6)}`,
    name: isBoss ? `BOSS·${name}` : name,
    family,
    isBoss,
    stage,
    wave,
    hp: Math.round(baseHp),
    maxHp: Math.round(baseHp),
    atk: Math.max(2, Math.round(baseAtk)),
    def: Math.round(baseDef),
    mutations: buildEnemyMutations(family, isBoss, stage, rng),
    seed: Math.floor(rng() * 10000),
  };
}
