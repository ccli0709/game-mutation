import type { GeneFamily, PaletteRamp } from './schemas.ts';

export interface HybridPaletteDef {
  id: string;
  name: string;
  families: [GeneFamily, GeneFamily];
  palette: PaletteRamp;
  skinPattern: 'smooth' | 'shell' | 'slime' | 'ribs' | 'cosmic' | 'lava';
  desc: string;
  goldCost: number;
  dnaCost: number;
}

export const HYBRID_PALETTES: HybridPaletteDef[] = [
  {
    id: 'hyb_earth_water',
    name: '霓虹琉璃蝦',
    families: ['earth', 'water'],
    palette: {
      outline: '#161b3a',
      shadow: '#00a896',
      base: '#ff8a3d',
      highlight: '#a0ffe9',
      accent: '#36f5ff',
    },
    skinPattern: 'shell',
    desc: '土 × 水｜折射霓虹光的琥珀琉璃果凍。',
    goldCost: 120,
    dnaCost: 20,
  },
  {
    id: 'hyb_fire_water',
    name: '蒸氣溫泉果凍',
    families: ['fire', 'water'],
    palette: {
      outline: '#2b0f26',
      shadow: '#1e93c4',
      base: '#ff5c77',
      highlight: '#ffd4a3',
      accent: '#42f5e6',
    },
    skinPattern: 'slime',
    desc: '火 × 水｜冰火交融的蒸發虹彩光暈。',
    goldCost: 120,
    dnaCost: 20,
  },
  {
    id: 'hyb_light_dark',
    name: '日蝕雙生光',
    families: ['light', 'dark'],
    palette: {
      outline: '#1a0b2e',
      shadow: '#5c2aa8',
      base: '#ffe26a',
      highlight: '#fff9e6',
      accent: '#b46cff',
    },
    skinPattern: 'cosmic',
    desc: '光 × 暗｜金紫交錯的混沌星環折射。',
    goldCost: 150,
    dnaCost: 25,
  },
  {
    id: 'hyb_poison_bone',
    name: '死疫螢骨',
    families: ['poison', 'bone'],
    palette: {
      outline: '#190a2b',
      shadow: '#6f9c28',
      base: '#f7ffe9',
      highlight: '#ffffff',
      accent: '#a0e82c',
    },
    skinPattern: 'ribs',
    desc: '毒 × 骨｜象牙骨紋中滲出酸綠鬼火。',
    goldCost: 140,
    dnaCost: 22,
  },
  {
    id: 'hyb_fire_wind',
    name: '烈風星焰',
    families: ['fire', 'wind'],
    palette: {
      outline: '#1f0b12',
      shadow: '#3fa3b0',
      base: '#ff6e42',
      highlight: '#ecfffe',
      accent: '#ffe94f',
    },
    skinPattern: 'lava',
    desc: '火 × 風｜疾速捲動的青紅旋風火焰。',
    goldCost: 120,
    dnaCost: 20,
  },
  {
    id: 'hyb_water_wood',
    name: '翡翠晨露',
    families: ['water', 'wood'],
    palette: {
      outline: '#14332a',
      shadow: '#27823d',
      base: '#52e698',
      highlight: '#d6fff0',
      accent: '#36d1ff',
    },
    skinPattern: 'slime',
    desc: '水 × 木｜澄澈翠綠帶著露珠波紋。',
    goldCost: 120,
    dnaCost: 20,
  },
  {
    id: 'hyb_earth_fire',
    name: '黑曜熔甲',
    families: ['earth', 'fire'],
    palette: {
      outline: '#1f0810',
      shadow: '#542336',
      base: '#ff523d',
      highlight: '#ffb86c',
      accent: '#ffe94f',
    },
    skinPattern: 'lava',
    desc: '土 × 火｜厚重熔岩裂縫散發金紅光芒。',
    goldCost: 120,
    dnaCost: 20,
  },
  {
    id: 'hyb_water_dark',
    name: '星河水母',
    families: ['water', 'dark'],
    palette: {
      outline: '#100c36',
      shadow: '#3638a8',
      base: '#40e0ff',
      highlight: '#d7f7ff',
      accent: '#ff4fe2',
    },
    skinPattern: 'cosmic',
    desc: '水 × 暗｜深靛藍星空飄著電光粉氣泡。',
    goldCost: 130,
    dnaCost: 20,
  },
  {
    id: 'hyb_bone_fire',
    name: '灰燼熾骨',
    families: ['bone', 'fire'],
    palette: {
      outline: '#1f0b12',
      shadow: '#5e4955',
      base: '#ffe2c2',
      highlight: '#fff8ed',
      accent: '#ff4d3d',
    },
    skinPattern: 'lava',
    desc: '骨 × 火｜炭灰骨縫中透出亮紅熔岩。',
    goldCost: 120,
    dnaCost: 20,
  },
  {
    id: 'hyb_dark_fire',
    name: '超新星糖漿',
    families: ['dark', 'fire'],
    palette: {
      outline: '#1c0524',
      shadow: '#7a1999',
      base: '#ff3b7f',
      highlight: '#ff9ee0',
      accent: '#ffe94f',
    },
    skinPattern: 'lava',
    desc: '暗 × 火｜紫紅爆裂的宇宙甜辣醬光澤。',
    goldCost: 130,
    dnaCost: 22,
  },
];

export const HYBRID_PALETTE_MAP: Record<string, HybridPaletteDef> = Object.fromEntries(
  HYBRID_PALETTES.map((h) => [h.id, h]),
);

export function findHybridByFamilies(
  a: GeneFamily,
  b: GeneFamily,
): HybridPaletteDef | undefined {
  if (a === b || a === 'starter' || b === 'starter') return undefined;
  return HYBRID_PALETTES.find(
    (h) =>
      (h.families[0] === a && h.families[1] === b) ||
      (h.families[0] === b && h.families[1] === a),
  );
}
