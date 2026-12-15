import { NON_STARTER_ELEMENTS } from '../core/elements.ts';
import { getGenesByFamily } from '../core/genes.ts';
import type { EnemyEntity, GeneFamily, GeneSlot, MutationLoadout } from '../core/schemas.ts';

export const WAVES_PER_STAGE = 5;

const STAGE_FAMILIES: GeneFamily[] = [...NON_STARTER_ELEMENTS];

const MOB_NAMES: Record<GeneFamily, string[]> = {
  starter: ['透明小果凍', '氣泡糰子'],
  fire: ['噴火小籠', '爆米熔岩', '燙口丸子'],
  water: ['藍泡泡怪', '粉觸手君', '呆萌小水母'],
  wood: ['芽芽史萊姆', '藤蔓糰子', '苔蘚球球'],
  earth: ['橘殼咔咔', '小蟹呆呆', '獨角滾滾'],
  wind: ['呼呼風靈', '旋風小翼', '羽毛噗噗'],
  light: ['奶油光球', '金粉精靈', '星星亮亮'],
  dark: ['糖果眼球', '紫霧小團', '眨眼怪蛋'],
  poison: ['酸綠毒囊', '泡泡菇怪', '滴液蟲蟲'],
  bone: ['笑臉小骨', '咔啦排骨', '蹦蹦骷髏'],
};

const BOSS_NAMES: Record<GeneFamily, string[]> = {
  starter: ['巨大布丁王'],
  fire: ['火山噴噴大帝', '焦糖熔爐巨獸'],
  water: ['霓虹大章魚王', '深海燈籠皇后'],
  wood: ['古木藤蔓領主', '翡翠森靈王'],
  earth: ['巨螯蟹將軍', '獨角甲殼霸王'],
  wind: ['疾風羽翼公爵', '青嵐暴風王'],
  light: ['聖光稜晶大天使', '晨曦金冕王'],
  dark: ['千眼糖果魔神', '黑洞漩渦領主'],
  poison: ['酸蝕菇王', '劇毒紫霧巨獸'],
  bone: ['粉心骷髏伯爵', '白骨飛翼大王'],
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
    case 'fire':
      return {
        name: '焦糖熔岩派對',
        skyTop: '#7d1633',
        skyBottom: '#ff6452',
        ground: '#471224',
        groundTop: '#ff8a4c',
        accent: '#ffe94f',
      };
    case 'water':
      return {
        name: '霓虹果凍深海',
        skyTop: '#2447a8',
        skyBottom: '#42b6ff',
        ground: '#1a2f6e',
        groundTop: '#4fdfff',
        accent: '#ff5eb8',
      };
    case 'wood':
      return {
        name: '翡翠芽芽森林',
        skyTop: '#1c5e3a',
        skyBottom: '#6ce89c',
        ground: '#1b4028',
        groundTop: '#7ef08a',
        accent: '#ffe066',
      };
    case 'earth':
      return {
        name: '橘光甲殼海灘',
        skyTop: '#ff9a62',
        skyBottom: '#ffd699',
        ground: '#d96b43',
        groundTop: '#ffaa5e',
        accent: '#42f5d1',
      };
    case 'wind':
      return {
        name: '薄荷青嵐雲海',
        skyTop: '#2b7a8c',
        skyBottom: '#9bf6eb',
        ground: '#235e69',
        groundTop: '#b8fffa',
        accent: '#a8ff78',
      };
    case 'light':
      return {
        name: '聖光奶油殿堂',
        skyTop: '#9c7822',
        skyBottom: '#fff0a3',
        ground: '#6e5316',
        groundTop: '#ffe97d',
        accent: '#ffffff',
      };
    case 'dark':
      return {
        name: '糖果虛空星原',
        skyTop: '#26104a',
        skyBottom: '#7132c9',
        ground: '#1d0d38',
        groundTop: '#9c5cff',
        accent: '#9bff3b',
      };
    case 'poison':
      return {
        name: '酸綠紫霧沼澤',
        skyTop: '#3e215e',
        skyBottom: '#9de045',
        ground: '#27143b',
        groundTop: '#c4ff59',
        accent: '#d94bff',
      };
    case 'bone':
    default:
      return {
        name: '奶油骸骨遊樂園',
        skyTop: '#6b47a8',
        skyBottom: '#d9b3ff',
        ground: '#4a356e',
        groundTop: '#ede0f7',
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
  const tier = isBoss ? Math.min(3, 1 + Math.floor(stage / 10)) : 1;

  const out = {} as MutationLoadout;
  for (const slot of slots) {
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
  const pool = isBoss ? BOSS_NAMES[family] : MOB_NAMES[family];
  const name = pool[Math.floor(rng() * pool.length)];

  const stageScale = Math.pow(1.26, Math.max(0, stage - 1));
  const waveScale = 1 + (wave - 1) * 0.14;
  const maxHp = Math.round((isBoss ? 300 : 68) * stageScale * waveScale);
  const atk = Math.round((isBoss ? 24 : 8) * Math.pow(1.22, Math.max(0, stage - 1)) * waveScale);
  const def = Number(((isBoss ? 6 : 1.8) * Math.pow(1.16, Math.max(0, stage - 1))).toFixed(1));

  // G: Boss 護盾與弱點輪替機制
  let maxShield = 0;
  let shieldElement: GeneFamily | undefined;
  let rotatingElements: GeneFamily[] | undefined;

  if (isBoss && stage >= 20) {
    maxShield = Math.round(maxHp * (stage >= 50 ? 0.55 : 0.4));
    shieldElement = family;
  }
  if (isBoss && stage >= 50) {
    const idx = (stage - 1) % STAGE_FAMILIES.length;
    rotatingElements = [
      STAGE_FAMILIES[idx],
      STAGE_FAMILIES[(idx + 3) % STAGE_FAMILIES.length],
      STAGE_FAMILIES[(idx + 6) % STAGE_FAMILIES.length],
    ];
  }

  return {
    id: `enemy_${stage}_${wave}_${isBoss ? 'boss' : 'mob'}_${Math.floor(rng() * 1e6)}`,
    name,
    family,
    isBoss,
    stage,
    wave,
    hp: maxHp,
    maxHp,
    atk,
    def,
    shield: maxShield,
    maxShield,
    shieldElement,
    rotatingElements,
    mutations: buildEnemyMutations(family, isBoss, stage, rng),
    seed: Math.floor(rng() * 10000),
  };
}
