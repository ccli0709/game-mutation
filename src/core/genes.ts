import type {
  GeneDef,
  GeneFamily,
  MutationLoadout,
  PaletteRamp,
  Rarity,
  Stats,
} from './schemas.ts';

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

export const FAMILY_PALETTES: Record<GeneFamily, PaletteRamp> = {
  starter: {
    outline: '#36586e',
    shadow: 'rgba(130, 210, 240, 0.35)',
    base: 'rgba(195, 242, 255, 0.28)',
    highlight: 'rgba(255, 255, 255, 0.85)',
    accent: '#a8e8ff',
  },
  fire: {
    outline: '#290c16',
    shadow: '#b51d33',
    base: '#ff4252',
    highlight: '#ff9b6b',
    accent: '#ffe94f',
  },
  water: {
    outline: '#161b3a',
    shadow: '#1e78c8',
    base: '#36d1ff',
    highlight: '#bdf4ff',
    accent: '#ff5eb8',
  },
  wood: {
    outline: '#17301b',
    shadow: '#27823d',
    base: '#52d669',
    highlight: '#b8ff9e',
    accent: '#ffe066',
  },
  earth: {
    outline: '#241428',
    shadow: '#d94d26',
    base: '#ff8a3d',
    highlight: '#ffd085',
    accent: '#42f5d1',
  },
  wind: {
    outline: '#163438',
    shadow: '#3fa3b0',
    base: '#7ef0e6',
    highlight: '#ecfffe',
    accent: '#a8ff78',
  },
  light: {
    outline: '#3d2d0f',
    shadow: '#d6a42d',
    base: '#ffe26a',
    highlight: '#fffde0',
    accent: '#ffffff',
  },
  dark: {
    outline: '#120821',
    shadow: '#4b2396',
    base: '#8a4dff',
    highlight: '#d7b5ff',
    accent: '#9bff3b',
  },
  poison: {
    outline: '#1f102b',
    shadow: '#5f2f85',
    base: '#a0e82c',
    highlight: '#e2ff8f',
    accent: '#d94bff',
  },
  bone: {
    outline: '#251a30',
    shadow: '#b8a9c4',
    base: '#fff4de',
    highlight: '#ffffff',
    accent: '#b46cff',
  },
};

export const FAMILY_META: Record<
  GeneFamily,
  { name: string; badge: string; color: string; desc: string }
> = {
  starter: {
    name: '透明',
    badge: '透',
    color: '#bceeff',
    desc: '幾乎透明的果凍圓史萊姆素體',
  },
  fire: {
    name: '火',
    badge: '火',
    color: '#ff5247',
    desc: '高攻爆裂，克風／被水克',
  },
  water: {
    name: '水',
    badge: '水',
    color: '#36d1ff',
    desc: '攻速自癒，克火／被木克',
  },
  wood: {
    name: '木',
    badge: '木',
    color: '#52d669',
    desc: '生命回復，克水／被土克',
  },
  earth: {
    name: '土',
    badge: '土',
    color: '#ff8a3d',
    desc: '厚防反傷，克木／被風克',
  },
  wind: {
    name: '風',
    badge: '風',
    color: '#7ef0e6',
    desc: '疾速暴擊，克土／被火克',
  },
  light: {
    name: '光',
    badge: '光',
    color: '#ffe26a',
    desc: '聖光淨化，與暗雙向互剋並消解護盾',
  },
  dark: {
    name: '暗',
    badge: '暗',
    color: '#9e62ff',
    desc: '吸血詛咒，與光雙向互剋並蝕盾',
  },
  poison: {
    name: '毒',
    badge: '毒',
    color: '#a0e82c',
    desc: '疊毒掉寶，與骨互消異常',
  },
  bone: {
    name: '骨',
    badge: '骨',
    color: '#fff4de',
    desc: '高暴破甲不死，與毒互消異常',
  },
};

function buildElementFamily(cfg: {
  family: GeneFamily;
  prefixName: string;
  rarity: Rarity;
  skinPattern: 'smooth' | 'shell' | 'slime' | 'ribs' | 'cosmic' | 'lava';
  drawKinds: {
    head: string;
    torso: string;
    arms: string;
    legs: string;
    back: string;
    tail: string;
    skin: string;
  };
  overrideArms?: boolean;
  overrideLegs?: boolean;
  bias: {
    hp: number;
    atk: number;
    def: number;
    spd: number;
    crit: number;
    critDmg: number;
    thorns: number;
    regen: number;
    lifesteal: number;
    loot: number;
    elemDmg: number;
  };
}): GeneDef[] {
  const { family, prefixName, rarity, skinPattern, drawKinds, bias } = cfg;
  const fName = FAMILY_META[family].name;

  return [
    {
      id: `${family}_head`,
      name: `${prefixName}之冠`,
      slot: 'head',
      family,
      rarity,
      description: `頭頂突變出${fName}屬性器官，強化觸發攻擊與暴擊。`,
      drawKind: drawKinds.head,
      stats: s({
        atk: Math.round(14 + bias.atk * 1.1),
        crit: Number((0.03 + bias.crit * 0.6).toFixed(2)),
        hp: Math.round(16 + bias.hp * 0.4),
      }),
    },
    {
      id: `${family}_torso`,
      name: `${prefixName}之核`,
      slot: 'torso',
      family,
      rarity,
      description: `${fName}屬性核心護體，大幅提升生命與對應抗性。`,
      drawKind: drawKinds.torso,
      stats: s({
        hp: Math.round(45 + bias.hp * 1.25),
        def: Math.round(5 + bias.def * 0.9),
        regen: Number((bias.regen * 0.7).toFixed(1)),
      }),
    },
    {
      id: `${family}_arms`,
      name: `${prefixName}之手`,
      slot: 'arms',
      family,
      rarity,
      description: `提升${fName}屬性傷害加成，普攻附帶元素追傷。`,
      drawKind: drawKinds.arms,
      overridesEquipVisual: cfg.overrideArms ? ['weapon'] : undefined,
      overrideReason: cfg.overrideArms ? '巨型突變手臂會覆蓋武器外觀（屬性仍 100% 生效）' : undefined,
      stats: s({
        atk: Math.round(16 + bias.atk * 1.2),
        elemDmg: Number((0.16 + bias.elemDmg).toFixed(2)),
        critDmg: Number((bias.critDmg * 0.5).toFixed(2)),
      }),
    },
    {
      id: `${family}_legs`,
      name: `${prefixName}之足`,
      slot: 'legs',
      family,
      rarity,
      description: `強化行動節奏與攻速，微幅提升生存能力。`,
      drawKind: drawKinds.legs,
      overridesEquipVisual: cfg.overrideLegs ? ['armor'] : undefined,
      overrideReason: cfg.overrideLegs ? '厚重突變足部會覆蓋護甲下擺（屬性仍 100% 生效）' : undefined,
      stats: s({
        spd: Number((0.18 + bias.spd).toFixed(2)),
        def: Math.round(3 + bias.def * 0.5),
        hp: Math.round(10 + bias.hp * 0.3),
      }),
    },
    {
      id: `${family}_back`,
      name: `${prefixName}之翼`,
      slot: 'back',
      family,
      rarity,
      description: `團隊光環部位：為全隊提供${fName}屬性被動增益。`,
      drawKind: drawKinds.back,
      stats: s({
        hp: Math.round(24 + bias.hp * 0.5),
        atk: Math.round(8 + bias.atk * 0.5),
        def: Math.round(4 + bias.def * 0.4),
        thorns: Math.round(bias.thorns * 0.7),
        regen: Number((bias.regen * 0.6).toFixed(1)),
      }),
    },
    {
      id: `${family}_tail`,
      name: `${prefixName}之尾`,
      slot: 'tail',
      family,
      rarity,
      description: `強化異常連鎖、暴傷、吸血或掉寶效果。`,
      drawKind: drawKinds.tail,
      stats: s({
        critDmg: Number((0.14 + bias.critDmg).toFixed(2)),
        lifesteal: Number((bias.lifesteal).toFixed(2)),
        thorns: Math.round(bias.thorns * 0.6),
        loot: Number((bias.loot).toFixed(2)),
      }),
    },
    {
      id: `${family}_skin`,
      name: `${prefixName}果凍光暈`,
      slot: 'skin',
      family,
      rarity,
      description: `維持透明果凍本體，僅在邊緣折射${fName}色光暈與粒子，強化同屬性親和。`,
      drawKind: drawKinds.skin,
      skinPattern,
      palette: FAMILY_PALETTES[family],
      stats: s({
        hp: Math.round(18 + bias.hp * 0.4),
        elemDmg: Number((0.08 + bias.elemDmg * 0.5).toFixed(2)),
        regen: Number((bias.regen * 0.4).toFixed(1)),
        def: Math.round(2 + bias.def * 0.4),
      }),
    },
  ];
}

export const GENE_DEFS: GeneDef[] = [
  // Starter — 幾乎透明的圓形果凍史萊姆素體
  {
    id: 'starter_head',
    name: '透明圓頭',
    slot: 'head',
    family: 'starter',
    rarity: 'common',
    description: '純淨透明的果凍圓形史萊姆頭頂。',
    drawKind: 'head_slime',
    stats: s({ hp: 10, atk: 2 }),
  },
  {
    id: 'starter_torso',
    name: '透明果凍體',
    slot: 'torso',
    family: 'starter',
    rarity: 'common',
    description: '幾乎透明的圓滾滾果凍，裡面飄著小氣泡。',
    drawKind: 'torso_blob',
    stats: s({ hp: 20, def: 2 }),
  },
  {
    id: 'starter_arms',
    name: '小豆豆手',
    slot: 'arms',
    family: 'starter',
    rarity: 'common',
    description: '軟綿綿透明小肉球。',
    drawKind: 'arms_nub',
    stats: s({ atk: 3 }),
  },
  {
    id: 'starter_legs',
    name: '果凍彈彈底',
    slot: 'legs',
    family: 'starter',
    rarity: 'common',
    description: 'QQ 彈彈地上下跳動。',
    drawKind: 'legs_nub',
    stats: s({ spd: 0.05 }),
  },
  {
    id: 'starter_back',
    name: '純淨氣泡背',
    slot: 'back',
    family: 'starter',
    rarity: 'common',
    description: '清爽透明的小泡泡。',
    drawKind: 'back_sprout',
    stats: s({ regen: 1 }),
  },
  {
    id: 'starter_tail',
    name: '小水珠尾',
    slot: 'tail',
    family: 'starter',
    rarity: 'common',
    description: '晃動時像一顆小露珠。',
    drawKind: 'tail_pom',
    stats: s({ crit: 0.02 }),
  },
  {
    id: 'starter_skin',
    name: '超透明果凍皮',
    slot: 'skin',
    family: 'starter',
    rarity: 'common',
    description: '幾乎完全透明的玻璃果凍質感。',
    drawKind: 'skin_smooth',
    skinPattern: 'smooth',
    palette: FAMILY_PALETTES.starter,
    stats: s({ hp: 10 }),
  },

  // 1. 火 (fire) - 沿用 magma 造型
  ...buildElementFamily({
    family: 'fire',
    prefixName: '烈焰',
    rarity: 'epic',
    skinPattern: 'lava',
    drawKinds: {
      head: 'head_volcano',
      torso: 'torso_magma',
      arms: 'arms_magma',
      legs: 'legs_magma',
      back: 'back_magma_spikes',
      tail: 'tail_magma',
      skin: 'skin_lava',
    },
    bias: { hp: 20, atk: 12, def: 2, spd: 0.05, crit: 0.05, critDmg: 0.14, thorns: 8, regen: 0, lifesteal: 0, loot: 0, elemDmg: 0.08 },
  }),

  // 2. 水 (water) - 沿用 abyss 造型
  ...buildElementFamily({
    family: 'water',
    prefixName: '潮汐',
    rarity: 'rare',
    skinPattern: 'slime',
    drawKinds: {
      head: 'head_octopus',
      torso: 'torso_jelly',
      arms: 'arms_tentacle',
      legs: 'legs_tentacle',
      back: 'back_coral',
      tail: 'tail_angler',
      skin: 'skin_slime',
    },
    bias: { hp: 26, atk: 4, def: 4, spd: 0.14, crit: 0.02, critDmg: 0.04, thorns: 0, regen: 6, lifesteal: 0.01, loot: 0.08, elemDmg: 0.05 },
  }),

  // 3. 木 (wood) - 生命回復與藤蔓
  ...buildElementFamily({
    family: 'wood',
    prefixName: '森靈',
    rarity: 'rare',
    skinPattern: 'smooth',
    drawKinds: {
      head: 'head_slime',
      torso: 'torso_blob',
      arms: 'arms_tentacle',
      legs: 'legs_nub',
      back: 'back_sprout',
      tail: 'tail_angler',
      skin: 'skin_smooth',
    },
    bias: { hp: 42, atk: 3, def: 6, spd: 0.04, crit: 0.01, critDmg: 0.02, thorns: 4, regen: 9, lifesteal: 0.02, loot: 0.04, elemDmg: 0.04 },
  }),

  // 4. 土 (earth) - 沿用 carapace 造型
  ...buildElementFamily({
    family: 'earth',
    prefixName: '岩甲',
    rarity: 'rare',
    skinPattern: 'shell',
    drawKinds: {
      head: 'head_beetle',
      torso: 'torso_shell',
      arms: 'arms_claw',
      legs: 'legs_insect',
      back: 'back_elytra',
      tail: 'tail_scorpion',
      skin: 'skin_shell',
    },
    overrideArms: true,
    overrideLegs: true,
    bias: { hp: 48, atk: 4, def: 10, spd: 0, crit: 0, critDmg: 0, thorns: 12, regen: 2, lifesteal: 0, loot: 0, elemDmg: 0.03 },
  }),

  // 5. 風 (wind) - 疾速暴擊
  ...buildElementFamily({
    family: 'wind',
    prefixName: '疾風',
    rarity: 'rare',
    skinPattern: 'smooth',
    drawKinds: {
      head: 'head_skull',
      torso: 'torso_blob',
      arms: 'arms_bone',
      legs: 'legs_magma',
      back: 'back_bone_wings',
      tail: 'tail_bone',
      skin: 'skin_smooth',
    },
    bias: { hp: 10, atk: 8, def: 2, spd: 0.24, crit: 0.08, critDmg: 0.1, thorns: 0, regen: 1, lifesteal: 0, loot: 0.06, elemDmg: 0.06 },
  }),

  // 6. 光 (light) - 聖光淨化
  ...buildElementFamily({
    family: 'light',
    prefixName: '聖光',
    rarity: 'epic',
    skinPattern: 'cosmic',
    drawKinds: {
      head: 'head_slime',
      torso: 'torso_blob',
      arms: 'arms_void',
      legs: 'legs_tentacle',
      back: 'back_bone_wings',
      tail: 'tail_magma',
      skin: 'skin_cosmic',
    },
    bias: { hp: 28, atk: 10, def: 5, spd: 0.08, crit: 0.06, critDmg: 0.16, thorns: 0, regen: 7, lifesteal: 0.02, loot: 0.05, elemDmg: 0.09 },
  }),

  // 7. 暗 (dark) - 沿用 void 造型
  ...buildElementFamily({
    family: 'dark',
    prefixName: '幽暗',
    rarity: 'epic',
    skinPattern: 'cosmic',
    drawKinds: {
      head: 'head_eyes',
      torso: 'torso_void',
      arms: 'arms_void',
      legs: 'legs_void',
      back: 'back_void_wings',
      tail: 'tail_void',
      skin: 'skin_cosmic',
    },
    bias: { hp: 18, atk: 11, def: 3, spd: 0.1, crit: 0.06, critDmg: 0.2, thorns: 0, regen: 0, lifesteal: 0.05, loot: 0.06, elemDmg: 0.09 },
  }),

  // 8. 毒 (poison) - 疊毒降防掉寶
  ...buildElementFamily({
    family: 'poison',
    prefixName: '劇毒',
    rarity: 'epic',
    skinPattern: 'slime',
    drawKinds: {
      head: 'head_beetle',
      torso: 'torso_jelly',
      arms: 'arms_claw',
      legs: 'legs_tentacle',
      back: 'back_magma_spikes',
      tail: 'tail_scorpion',
      skin: 'skin_slime',
    },
    overrideArms: true,
    bias: { hp: 20, atk: 9, def: 3, spd: 0.08, crit: 0.04, critDmg: 0.12, thorns: 9, regen: 2, lifesteal: 0.02, loot: 0.14, elemDmg: 0.08 },
  }),

  // 9. 骨 (bone) - 沿用 bone 造型
  ...buildElementFamily({
    family: 'bone',
    prefixName: '骸骨',
    rarity: 'epic',
    skinPattern: 'ribs',
    drawKinds: {
      head: 'head_skull',
      torso: 'torso_ribs',
      arms: 'arms_bone',
      legs: 'legs_bone',
      back: 'back_bone_wings',
      tail: 'tail_bone',
      skin: 'skin_ribs',
    },
    bias: { hp: 22, atk: 10, def: 4, spd: 0.06, crit: 0.1, critDmg: 0.22, thorns: 4, regen: 0, lifesteal: 0.01, loot: 0.04, elemDmg: 0.07 },
  }),
];

export const GENE_MAP: Record<string, GeneDef> = Object.fromEntries(
  GENE_DEFS.map((g) => [g.id, g]),
);

export function getGeneDef(id: string): GeneDef {
  return GENE_MAP[id] ?? GENE_DEFS[0];
}

export function getGenesByFamily(family: GeneFamily): GeneDef[] {
  return GENE_DEFS.filter((g) => g.family === family);
}

export function createStarterLoadout(): MutationLoadout {
  return {
    head: { geneId: 'starter_head', tier: 1, xp: 0, seed: 101 },
    torso: { geneId: 'starter_torso', tier: 1, xp: 0, seed: 202 },
    arms: { geneId: 'starter_arms', tier: 1, xp: 0, seed: 303 },
    legs: { geneId: 'starter_legs', tier: 1, xp: 0, seed: 404 },
    back: { geneId: 'starter_back', tier: 1, xp: 0, seed: 505 },
    tail: { geneId: 'starter_tail', tier: 1, xp: 0, seed: 606 },
    skin: { geneId: 'starter_skin', tier: 1, xp: 0, seed: 707 },
  };
}
