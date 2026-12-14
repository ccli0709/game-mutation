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
    id: 'hyb_carapace_abyss',
    name: '霓虹琉璃蝦',
    families: ['carapace', 'abyss'],
    palette: {
      outline: '#161b3a',
      shadow: '#00a896',
      base: '#ff8a3d',
      highlight: '#a0ffe9',
      accent: '#36f5ff',
    },
    skinPattern: 'shell',
    desc: '甲殼 × 深海｜像玻璃一樣折射霓虹的亮橘青綠殼。',
    goldCost: 120,
    dnaCost: 20,
  },
  {
    id: 'hyb_carapace_bone',
    name: '珍珠骨甲蟲',
    families: ['carapace', 'bone'],
    palette: {
      outline: '#2b1830',
      shadow: '#d99a72',
      base: '#fff0db',
      highlight: '#ffffff',
      accent: '#ff7b3b',
    },
    skinPattern: 'ribs',
    desc: '甲殼 × 骸骨｜象牙白陶瓷甲殼，閃著暖橘光邊。',
    goldCost: 120,
    dnaCost: 20,
  },
  {
    id: 'hyb_carapace_void',
    name: '幻紫毒蝶殼',
    families: ['carapace', 'void'],
    palette: {
      outline: '#1a0b2e',
      shadow: '#7c2ae8',
      base: '#ff7a45',
      highlight: '#e3c4ff',
      accent: '#9bff3b',
    },
    skinPattern: 'cosmic',
    desc: '甲殼 × 虛空｜橘紫撞色閃粉，滿殼都在眨眼。',
    goldCost: 120,
    dnaCost: 20,
  },
  {
    id: 'hyb_carapace_magma',
    name: '黑曜熔甲',
    families: ['carapace', 'magma'],
    palette: {
      outline: '#1f0810',
      shadow: '#542336',
      base: '#ff523d',
      highlight: '#ffb86c',
      accent: '#ffe94f',
    },
    skinPattern: 'lava',
    desc: '甲殼 × 熔核｜滾燙鐵板烤出來的亮紅脆殼。',
    goldCost: 120,
    dnaCost: 20,
  },
  {
    id: 'hyb_abyss_bone',
    name: '幽藍珊瑚骨',
    families: ['abyss', 'bone'],
    palette: {
      outline: '#162447',
      shadow: '#58b8d9',
      base: '#e8fcff',
      highlight: '#ffffff',
      accent: '#ff5eb8',
    },
    skinPattern: 'ribs',
    desc: '深海 × 骸骨｜半透明白骨泡在螢光海水裡。',
    goldCost: 120,
    dnaCost: 20,
  },
  {
    id: 'hyb_abyss_void',
    name: '星河水母',
    families: ['abyss', 'void'],
    palette: {
      outline: '#100c36',
      shadow: '#3638a8',
      base: '#40e0ff',
      highlight: '#d7f7ff',
      accent: '#ff4fe2',
    },
    skinPattern: 'cosmic',
    desc: '深海 × 虛空｜深靛藍星空飄著電光粉氣泡。',
    goldCost: 120,
    dnaCost: 20,
  },
  {
    id: 'hyb_abyss_magma',
    name: '沸騰温泉獸',
    families: ['abyss', 'magma'],
    palette: {
      outline: '#2b0f26',
      shadow: '#1e93c4',
      base: '#ff5c77',
      highlight: '#ffd4a3',
      accent: '#42f5e6',
    },
    skinPattern: 'slime',
    desc: '深海 × 熔核｜冰火兩重天的泡泡溫泉色。',
    goldCost: 120,
    dnaCost: 20,
  },
  {
    id: 'hyb_bone_void',
    name: '糖果幽靈骨',
    families: ['bone', 'void'],
    palette: {
      outline: '#190a2b',
      shadow: '#8f6de0',
      base: '#f7e9ff',
      highlight: '#ffffff',
      accent: '#9bff3b',
    },
    skinPattern: 'cosmic',
    desc: '骸骨 × 虛空｜自帶螢光綠鬼火的奶油小骷髏。',
    goldCost: 120,
    dnaCost: 20,
  },
  {
    id: 'hyb_bone_magma',
    name: '灰燼熾骨',
    families: ['bone', 'magma'],
    palette: {
      outline: '#1f0b12',
      shadow: '#5e4955',
      base: '#ffe2c2',
      highlight: '#fff8ed',
      accent: '#ff4d3d',
    },
    skinPattern: 'lava',
    desc: '骸骨 × 熔核｜炭灰骨縫中透出亮紅熔岩。',
    goldCost: 120,
    dnaCost: 20,
  },
  {
    id: 'hyb_void_magma',
    name: '超新星糖漿',
    families: ['void', 'magma'],
    palette: {
      outline: '#1c0524',
      shadow: '#7a1999',
      base: '#ff3b7f',
      highlight: '#ff9ee0',
      accent: '#ffe94f',
    },
    skinPattern: 'lava',
    desc: '虛空 × 熔核｜紫紅爆裂的宇宙甜辣醬配色。',
    goldCost: 120,
    dnaCost: 20,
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
