import { get, set } from 'idb-keyval';
import { create } from 'zustand';
import { createStarterLoadout, getGeneDef } from '../core/genes.ts';
import { HYBRID_PALETTE_MAP } from '../core/hybrids.ts';
import {
  computeTotalStats,
  getEligibleHybridFamilies,
  getSlotUpgradeBulkCost,
  getXpToNextLevel,
  rollDevourChoices,
} from '../core/rules.ts';
import {
  GameSaveDataSchema,
  type DevourChoice,
  type EnemyEntity,
  type EquipItem,
  type EquipSlot,
  type GameSaveData,
  type GeneSlot,
  type MutationLoadout,
  type OfflineReward,
} from '../core/schemas.ts';
import {
  playAttack,
  playCrit,
  playDrop,
  playTransform,
  playUpgrade,
  setAudioPrefs,
} from '../engine/audio.ts';
import { calcEnemyHit, calcKillRewards, calcOfflineRewards, calcPlayerHit } from '../engine/combat.ts';
import { WAVES_PER_STAGE, spawnEnemy } from '../engine/enemies.ts';

const SAVE_KEY = 'game_mutation_save_v1';

export interface FloatingText {
  id: number;
  text: string;
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  color: string;
  isCrit?: boolean;
  ttl: number;
}

export interface EnemyDeathBurst {
  id: number;
  mutations: MutationLoadout;
  isBoss: boolean;
}

export interface CombatEvents {
  playerLunge: number; // 0..1 animation pulse
  enemyLunge: number; // 0..1 animation pulse
  enemyEnter: number; // 1..0 slide in from right
  playerHurt: number; // 0..1 flash
  enemyHurt: number; // 0..1 flash
  transformFlash: number; // 0..1 flash when equipping/mutating!
  screenShake: number;
  deathBurst: EnemyDeathBurst | null;
  floatingTexts: FloatingText[];
}

function createInitialSave(): GameSaveData {
  const starter = createStarterLoadout();
  const discovered = Object.values(starter).map((m) => m.geneId);
  const collection: GameSaveData['geneCollection'] = {};
  for (const [slot, m] of Object.entries(starter)) {
    collection[m.geneId] = { ...m };
    void slot;
  }
  return {
    version: 1,
    stage: 1,
    wave: 1,
    highestStage: 1,
    gold: 0,
    dna: 10,
    level: 1,
    xp: 0,
    autoBoss: false,
    showEquipVisual: true,
    soundEnabled: true,
    vibrateEnabled: true,
    kills: 0,
    bossKills: 0,
    mutations: starter,
    equipped: {
      weapon: null,
      armor: null,
      relic: null,
      hat: null,
      cape: null,
      shoes: null,
    },
    equipSlotLevels: {
      weapon: 1,
      armor: 1,
      relic: 1,
      hat: 1,
      cape: 1,
      shoes: 1,
    },
    lockedGeneSlots: [],
    unlockedHybrids: [],
    activeHybridPaletteId: null,
    inventory: [],
    discoveredGenes: discovered,
    geneCollection: collection,
    lastSavedAt: Date.now(),
  };
}

let floatingIdCounter = 1;
let burstIdCounter = 1;
let saveTimer: number | null = null;

interface GameStoreState {
  save: GameSaveData;
  hydrated: boolean;
  playerHp: number;
  playerMaxHp: number;
  enemy: EnemyEntity;
  pendingDevour: DevourChoice[] | null;
  offlineReward: OfflineReward | null;
  lastBanner: string | null;
  events: CombatEvents;
  playerAttackAcc: number;
  enemyAttackAcc: number;
  regenAcc: number;

  hydrate: () => Promise<void>;
  tick: (dt: number) => void;
  challengeBoss: () => void;
  toggleAutoBoss: () => void;
  toggleShowEquipVisual: () => void;
  toggleSound: () => void;
  toggleVibrate: () => void;
  selectDevourChoice: (choice: DevourChoice) => void;
  skipDevour: () => void;
  equipGeneFromCollection: (geneId: string) => void;
  upgradeActiveGene: (slot: GeneSlot) => void;
  equipItem: (uid: string) => void;
  toggleEquipLock: (uid: string) => void;
  toggleGeneSlotLock: (slot: GeneSlot) => void;
  upgradeEquipSlot: (slot: EquipSlot, count: number) => void;
  fuseHybridPalette: (hybridId: string) => void;
  selectHybridPalette: (hybridId: string | null) => void;
  salvageItem: (uid: string) => void;
  salvageAllWeaker: () => void;
  dismissOfflineReward: () => void;
  resetSave: () => Promise<void>;
  scheduleSave: () => void;
  triggerTransformFlash: (banner?: string) => void;
}

const initialSave = createInitialSave();
const initialStats = computeTotalStats(
  initialSave.mutations,
  initialSave.equipped,
  initialSave.level,
  initialSave.equipSlotLevels,
  initialSave.activeHybridPaletteId,
);

function calcSaveStats(save: GameSaveData) {
  return computeTotalStats(
    save.mutations,
    save.equipped,
    save.level,
    save.equipSlotLevels,
    save.activeHybridPaletteId,
  );
}

export const useGameStore = create<GameStoreState>((setState, getState) => ({
  save: initialSave,
  hydrated: false,
  playerHp: initialStats.stats.hp,
  playerMaxHp: initialStats.stats.hp,
  enemy: spawnEnemy(1, 1, false),
  pendingDevour: null,
  offlineReward: null,
  lastBanner: null,
  events: {
    playerLunge: 0,
    enemyLunge: 0,
    enemyEnter: 1,
    playerHurt: 0,
    enemyHurt: 0,
    transformFlash: 0,
    screenShake: 0,
    deathBurst: null,
    floatingTexts: [],
  },
  playerAttackAcc: 0,
  enemyAttackAcc: 0,
  regenAcc: 0,

  scheduleSave: () => {
    if (saveTimer !== null) return;
    saveTimer = window.setTimeout(() => {
      saveTimer = null;
      const current = getState().save;
      const toSave: GameSaveData = { ...current, lastSavedAt: Date.now() };
      void set(SAVE_KEY, toSave);
    }, 800);
  },

  triggerTransformFlash: (banner) => {
    playTransform();
    setState((st) => ({
      lastBanner: banner ?? st.lastBanner,
      events: {
        ...st.events,
        transformFlash: 1,
        screenShake: Math.max(st.events.screenShake, 0.35),
      },
    }));
  },

  hydrate: async () => {
    try {
      const raw = await get<unknown>(SAVE_KEY);
      if (raw) {
        const parsed = GameSaveDataSchema.safeParse(raw);
        if (parsed.success) {
          const loaded = parsed.data;
          setAudioPrefs({
            soundEnabled: loaded.soundEnabled,
            vibrateEnabled: loaded.vibrateEnabled,
          });
          const computed = calcSaveStats(loaded);
          const reward = calcOfflineRewards(
            loaded.lastSavedAt,
            Date.now(),
            loaded.stage,
            computed.dps,
            computed.stats.loot,
          );
          setState({
            save: loaded,
            hydrated: true,
            playerHp: computed.stats.hp,
            playerMaxHp: computed.stats.hp,
            enemy: spawnEnemy(loaded.stage, loaded.wave, false),
            offlineReward: reward,
          });
          return;
        }
      }
    } catch {
      // Ignore storage errors and keep fresh save
    }
    setState({ hydrated: true });
  },

  dismissOfflineReward: () => {
    const st = getState();
    const reward = st.offlineReward;
    if (!reward) return;

    const mergedInv = [...reward.itemsFound, ...st.save.inventory].slice(0, 36);
    setState({
      offlineReward: null,
      save: {
        ...st.save,
        gold: st.save.gold + reward.goldEarned,
        dna: st.save.dna + reward.dnaEarned,
        kills: st.save.kills + reward.kills,
        inventory: mergedInv,
        lastSavedAt: Date.now(),
      },
    });
    st.scheduleSave();
  },

  challengeBoss: () => {
    const st = getState();
    if (st.pendingDevour) return;
    if (st.enemy.isBoss) return;
    const computed = calcSaveStats(st.save);
    setState({
      events: {
        ...st.events,
        enemyEnter: 1,
      },
      enemy: spawnEnemy(st.save.stage, WAVES_PER_STAGE, true),
      playerHp: computed.stats.hp,
      playerMaxHp: computed.stats.hp,
      playerAttackAcc: 0,
      enemyAttackAcc: 0,
      lastBanner: `第 ${st.save.stage} 關 BOSS 來襲！`,
    });
  },

  toggleAutoBoss: () => {
    setState((st) => ({ save: { ...st.save, autoBoss: !st.save.autoBoss } }));
    getState().scheduleSave();
  },

  toggleShowEquipVisual: () => {
    setState((st) => ({
      save: { ...st.save, showEquipVisual: !st.save.showEquipVisual },
      lastBanner: !st.save.showEquipVisual ? '已顯示裝備外觀' : '已隱藏裝備外觀（屬性保留）',
    }));
    getState().scheduleSave();
  },

  toggleSound: () => {
    setState((st) => {
      const next = !st.save.soundEnabled;
      setAudioPrefs({ soundEnabled: next });
      return { save: { ...st.save, soundEnabled: next } };
    });
    getState().scheduleSave();
  },

  toggleVibrate: () => {
    setState((st) => {
      const next = !st.save.vibrateEnabled;
      setAudioPrefs({ vibrateEnabled: next });
      return { save: { ...st.save, vibrateEnabled: next } };
    });
    getState().scheduleSave();
  },

  selectDevourChoice: (choice) => {
    const st = getState();
    const gene = getGeneDef(choice.geneId);
    const nextMutations: MutationLoadout = {
      ...st.save.mutations,
      [gene.slot]: {
        geneId: gene.id,
        tier: choice.nextTier,
        xp: 0,
        seed: choice.seed,
      },
    };
    const nextCollection = {
      ...st.save.geneCollection,
      [gene.id]: {
        geneId: gene.id,
        tier: choice.nextTier,
        xp: 0,
        seed: choice.seed,
      },
    };
    const discovered = st.save.discoveredGenes.includes(gene.id)
      ? st.save.discoveredGenes
      : [...st.save.discoveredGenes, gene.id];

    const computed = computeTotalStats(
      nextMutations,
      st.save.equipped,
      st.save.level,
      st.save.equipSlotLevels,
      st.save.activeHybridPaletteId,
    );

    setState({
      pendingDevour: null,
      playerHp: computed.stats.hp,
      playerMaxHp: computed.stats.hp,
      events: {
        ...st.events,
        enemyEnter: 1,
      },
      enemy: spawnEnemy(st.save.stage, st.save.wave, false),
      save: {
        ...st.save,
        mutations: nextMutations,
        geneCollection: nextCollection,
        discoveredGenes: discovered,
        lastSavedAt: Date.now(),
      },
    });
    getState().triggerTransformFlash(
      choice.isUpgrade ? `基因進化！${gene.name} T${choice.nextTier}` : `吞噬成功！獲得 ${gene.name}`,
    );
    getState().scheduleSave();
  },

  skipDevour: () => {
    const st = getState();
    setState({
      pendingDevour: null,
      save: { ...st.save, dna: st.save.dna + 12 },
      enemy: spawnEnemy(st.save.stage, st.save.wave, false),
      lastBanner: '放棄吞噬，分解為 +12 DNA',
    });
    getState().scheduleSave();
  },

  equipGeneFromCollection: (geneId) => {
    const st = getState();
    const saved = st.save.geneCollection[geneId];
    if (!saved) return;
    const gene = getGeneDef(geneId);
    const nextMutations: MutationLoadout = {
      ...st.save.mutations,
      [gene.slot]: { ...saved },
    };
    const computed = computeTotalStats(
      nextMutations,
      st.save.equipped,
      st.save.level,
      st.save.equipSlotLevels,
      st.save.activeHybridPaletteId,
    );
    setState({
      playerMaxHp: computed.stats.hp,
      playerHp: Math.min(st.playerHp, computed.stats.hp),
      save: { ...st.save, mutations: nextMutations },
    });
    getState().triggerTransformFlash(`切換部位：${gene.name}`);
    getState().scheduleSave();
  },

  upgradeActiveGene: (slot) => {
    const st = getState();
    const active = st.save.mutations[slot];
    if (active.tier >= 3) return;
    const cost = active.tier === 1 ? 15 : 40;
    if (st.save.dna < cost) return;

    const upgraded = { ...active, tier: active.tier + 1 };
    const nextMutations: MutationLoadout = {
      ...st.save.mutations,
      [slot]: upgraded,
    };
    const nextCollection = {
      ...st.save.geneCollection,
      [active.geneId]: upgraded,
    };
    const computed = computeTotalStats(
      nextMutations,
      st.save.equipped,
      st.save.level,
      st.save.equipSlotLevels,
      st.save.activeHybridPaletteId,
    );
    const gene = getGeneDef(active.geneId);
    setState({
      playerMaxHp: computed.stats.hp,
      playerHp: computed.stats.hp,
      save: {
        ...st.save,
        dna: st.save.dna - cost,
        mutations: nextMutations,
        geneCollection: nextCollection,
      },
    });
    getState().triggerTransformFlash(`${gene.name} 進化至 T${upgraded.tier}！`);
    getState().scheduleSave();
  },

  equipItem: (uid) => {
    const st = getState();
    const item = st.save.inventory.find((i) => i.uid === uid);
    if (!item) return;

    const prev = st.save.equipped[item.slot];
    const nextInv = st.save.inventory.filter((i) => i.uid !== uid);
    if (prev) nextInv.unshift(prev);

    const nextEquipped = { ...st.save.equipped, [item.slot]: item };
    const computed = computeTotalStats(
      st.save.mutations,
      nextEquipped,
      st.save.level,
      st.save.equipSlotLevels,
      st.save.activeHybridPaletteId,
    );
    setState({
      playerMaxHp: computed.stats.hp,
      playerHp: Math.min(st.playerHp + 20, computed.stats.hp),
      save: {
        ...st.save,
        equipped: nextEquipped,
        inventory: nextInv,
      },
    });
    getState().triggerTransformFlash(`換上：${item.name}`);
    getState().scheduleSave();
  },

  toggleEquipLock: (uid) => {
    setState((st) => ({
      save: {
        ...st.save,
        inventory: st.save.inventory.map((item) =>
          item.uid === uid ? { ...item, locked: !item.locked } : item,
        ),
      },
    }));
    getState().scheduleSave();
  },

  toggleGeneSlotLock: (slot) => {
    setState((st) => {
      const exists = st.save.lockedGeneSlots.includes(slot);
      return {
        save: {
          ...st.save,
          lockedGeneSlots: exists
            ? st.save.lockedGeneSlots.filter((s) => s !== slot)
            : [...st.save.lockedGeneSlots, slot],
        },
      };
    });
    getState().scheduleSave();
  },

  upgradeEquipSlot: (slot, count) => {
    const st = getState();
    const curLv = st.save.equipSlotLevels[slot] ?? 1;
    const cost = getSlotUpgradeBulkCost(curLv, count);
    if (st.save.gold < cost) return;

    const nextLevels = { ...st.save.equipSlotLevels, [slot]: curLv + count };
    const nextSave = {
      ...st.save,
      gold: st.save.gold - cost,
      equipSlotLevels: nextLevels,
    };
    const computed = calcSaveStats(nextSave);
    setState({
      save: nextSave,
      playerMaxHp: computed.stats.hp,
      playerHp: Math.min(computed.stats.hp, st.playerHp + 15),
    });
    const labelMap: Record<EquipSlot, string> = {
      weapon: '武器',
      armor: '護甲',
      relic: '聖物',
      hat: '帽子',
      cape: '披風',
      shoes: '鞋子',
    };
    const label = labelMap[slot];
    getState().triggerTransformFlash(`${label}槽位強化至 Lv.${curLv + count}！`);
    playUpgrade();
    getState().scheduleSave();
  },

  fuseHybridPalette: (hybridId) => {
    const st = getState();
    if (st.save.unlockedHybrids.includes(hybridId)) return;
    const def = HYBRID_PALETTE_MAP[hybridId];
    if (!def) return;

    const eligible = getEligibleHybridFamilies(st.save.geneCollection);
    if (!eligible.includes(def.families[0]) || !eligible.includes(def.families[1])) return;
    if (st.save.gold < def.goldCost || st.save.dna < def.dnaCost) return;

    const nextSave: GameSaveData = {
      ...st.save,
      gold: st.save.gold - def.goldCost,
      dna: st.save.dna - def.dnaCost,
      unlockedHybrids: [...st.save.unlockedHybrids, hybridId],
      activeHybridPaletteId: hybridId,
    };
    const computed = calcSaveStats(nextSave);
    setState({
      save: nextSave,
      playerMaxHp: computed.stats.hp,
      playerHp: computed.stats.hp,
    });
    getState().triggerTransformFlash(`交叉融合成功！解鎖「${def.name}」`);
    getState().scheduleSave();
  },

  selectHybridPalette: (hybridId) => {
    const st = getState();
    if (hybridId !== null && !st.save.unlockedHybrids.includes(hybridId)) return;
    const nextSave = { ...st.save, activeHybridPaletteId: hybridId };
    const computed = calcSaveStats(nextSave);
    setState({
      save: nextSave,
      playerMaxHp: computed.stats.hp,
      playerHp: Math.min(st.playerHp, computed.stats.hp),
    });
    const label = hybridId ? HYBRID_PALETTE_MAP[hybridId]?.name ?? '混種色盤' : '原本表皮基因';
    getState().triggerTransformFlash(`切換色盤：${label}`);
    getState().scheduleSave();
  },

  salvageItem: (uid) => {
    const st = getState();
    const item = st.save.inventory.find((i) => i.uid === uid);
    if (!item || item.locked) return;
    const gainGold =
      item.rarity === 'legendary' ? 80 : item.rarity === 'epic' ? 40 : item.rarity === 'rare' ? 20 : 10;
    const gainDna = item.rarity === 'legendary' ? 6 : item.rarity === 'epic' ? 3 : 1;
    setState({
      save: {
        ...st.save,
        gold: st.save.gold + gainGold,
        dna: st.save.dna + gainDna,
        inventory: st.save.inventory.filter((i) => i.uid !== uid),
      },
      lastBanner: `分解獲得 +${gainGold} 金幣 / +${gainDna} DNA`,
    });
    getState().scheduleSave();
  },

  salvageAllWeaker: () => {
    const st = getState();
    if (st.save.inventory.length === 0) return;
    const score = (i: EquipItem) =>
      i.stats.atk * 3 + i.stats.hp * 0.4 + i.stats.def * 2.5 + i.stats.crit * 120 + i.stats.spd * 40;

    let goldGain = 0;
    let dnaGain = 0;
    const kept: EquipItem[] = [];
    for (const item of st.save.inventory) {
      if (item.locked) {
        kept.push(item);
        continue;
      }
      const current = st.save.equipped[item.slot as EquipSlot];
      if (current && score(item) <= score(current)) {
        goldGain += item.rarity === 'legendary' ? 80 : item.rarity === 'epic' ? 40 : item.rarity === 'rare' ? 20 : 10;
        dnaGain += item.rarity === 'legendary' ? 6 : item.rarity === 'epic' ? 3 : 1;
      } else {
        kept.push(item);
      }
    }
    if (goldGain === 0 && dnaGain === 0) return;
    setState({
      save: {
        ...st.save,
        gold: st.save.gold + goldGain,
        dna: st.save.dna + dnaGain,
        inventory: kept,
      },
      lastBanner: `一鍵分解獲得 +${goldGain} 金幣 / +${dnaGain} DNA`,
    });
    getState().scheduleSave();
  },

  resetSave: async () => {
    const fresh = createInitialSave();
    const computed = computeTotalStats(fresh.mutations, fresh.equipped, fresh.level);
    await set(SAVE_KEY, fresh);
    setState({
      save: fresh,
      playerHp: computed.stats.hp,
      playerMaxHp: computed.stats.hp,
      enemy: spawnEnemy(1, 1, false),
      pendingDevour: null,
      offlineReward: null,
      lastBanner: '已重置為全新軟泥小怪！',
    });
  },

  tick: (dt) => {
    const clampedDt = Math.min(0.1, dt);
    const st = getState();
    // Pause battle while player chooses boss gene or offline modal is open
    if (st.pendingDevour || st.offlineReward) return;

    const computed = calcSaveStats(st.save);
    const stats = computed.stats;

    let playerHp = Math.min(stats.hp, st.playerHp);
    let enemy = st.enemy;
    let playerAttackAcc = st.playerAttackAcc + clampedDt * stats.spd;
    let enemyAttackAcc = st.enemyAttackAcc + clampedDt * (enemy.isBoss ? 0.72 : 0.62);
    let regenAcc = st.regenAcc + clampedDt;

    const events: CombatEvents = {
      playerLunge: Math.max(0, st.events.playerLunge - clampedDt * 5.2),
      enemyLunge: Math.max(0, st.events.enemyLunge - clampedDt * 5.2),
      enemyEnter: Math.max(0, st.events.enemyEnter - clampedDt * 2.6),
      playerHurt: Math.max(0, st.events.playerHurt - clampedDt * 4.5),
      enemyHurt: Math.max(0, st.events.enemyHurt - clampedDt * 4.5),
      transformFlash: Math.max(0, st.events.transformFlash - clampedDt * 2.4),
      screenShake: Math.max(0, st.events.screenShake - clampedDt * 4.5),
      deathBurst: st.events.deathBurst,
      floatingTexts: st.events.floatingTexts
        .map((ft) => ({ ...ft, y: ft.y - clampedDt * 0.14, ttl: ft.ttl - clampedDt }))
        .filter((ft) => ft.ttl > 0),
    };

    const pushFloat = (text: string, x: number, y: number, color: string, isCrit = false) => {
      events.floatingTexts.push({
        id: floatingIdCounter++,
        text,
        x,
        y,
        color,
        isCrit,
        ttl: 0.78,
      });
      if (events.floatingTexts.length > 14) {
        events.floatingTexts.shift();
      }
    };

    // Passive regen every 1s
    if (regenAcc >= 1) {
      regenAcc -= 1;
      if (stats.regen > 0 && playerHp < stats.hp) {
        playerHp = Math.min(stats.hp, playerHp + stats.regen);
      }
    }

    let nextSave = st.save;
    let saveDirty = false;
    let pendingDevour: DevourChoice[] | null = null;
    let lastBanner = st.lastBanner;

    // Player attacks!
    if (playerAttackAcc >= 1) {
      playerAttackAcc -= 1;
      const hit = calcPlayerHit(stats, enemy);
      enemy = { ...enemy, hp: Math.max(0, enemy.hp - hit.damage) };
      events.playerLunge = 1;
      events.enemyHurt = 1;
      if (hit.isCrit) {
        events.screenShake = Math.max(events.screenShake, 0.35);
        playCrit();
      } else {
        playAttack();
      }
      pushFloat(
        hit.isCrit ? `${hit.damage}!` : `${hit.damage}`,
        0.71 + (Math.random() - 0.5) * 0.08,
        0.44,
        hit.isCrit ? '#ffe94f' : '#ffffff',
        hit.isCrit,
      );
      if (hit.healed > 0) {
        playerHp = Math.min(stats.hp, playerHp + hit.healed);
        pushFloat(`+${hit.healed}`, 0.27, 0.42, '#69f08a');
      }
    }

    // Enemy attacks!
    if (enemy.hp > 0 && enemyAttackAcc >= 1) {
      enemyAttackAcc -= 1;
      const hit = calcEnemyHit(stats, enemy);
      playerHp = Math.max(0, playerHp - hit.damage);
      events.enemyLunge = 1;
      events.playerHurt = 1;
      pushFloat(`-${hit.damage}`, 0.29 + (Math.random() - 0.5) * 0.06, 0.5, '#ff6b81');

      if (hit.thornsDamage > 0) {
        enemy = { ...enemy, hp: Math.max(0, enemy.hp - hit.thornsDamage) };
        pushFloat(`刺${hit.thornsDamage}`, 0.72, 0.58, '#ff9f43');
      }
    }

    // Handle defeat of player (graceful bounce back to wave 1 of stage)
    if (playerHp <= 0) {
      playerHp = stats.hp;
      enemy = spawnEnemy(nextSave.stage, 1, false);
      nextSave = { ...nextSave, wave: 1 };
      lastBanner = '被敲扁啦！重新彈起來回第 1 波～';
      saveDirty = true;
    }

    // Handle enemy killed
    if (enemy.hp <= 0) {
      // Trigger pixel shatter burst of the defeated enemy!
      events.deathBurst = {
        id: burstIdCounter++,
        mutations: enemy.mutations,
        isBoss: enemy.isBoss,
      };
      events.enemyEnter = 1;
      events.screenShake = Math.max(events.screenShake, enemy.isBoss ? 0.9 : 0.35);

      const rewards = calcKillRewards(enemy, stats);
      let newXp = nextSave.xp + rewards.xp;
      let newLevel = nextSave.level;
      while (newXp >= getXpToNextLevel(newLevel)) {
        newXp -= getXpToNextLevel(newLevel);
        newLevel += 1;
        lastBanner = `升級！Lv.${newLevel}`;
      }

      const nextInv = rewards.droppedItem
        ? [rewards.droppedItem, ...nextSave.inventory].slice(0, 36)
        : nextSave.inventory;

      if (rewards.droppedItem) {
        pushFloat(`🎁${rewards.droppedItem.name}`, 0.65, 0.3, '#ffd43b');
        playDrop();
      }

      if (enemy.isBoss) {
        const nextStage = nextSave.stage + 1;
        pendingDevour = rollDevourChoices(enemy, nextSave.mutations);
        nextSave = {
          ...nextSave,
          stage: nextStage,
          wave: 1,
          highestStage: Math.max(nextSave.highestStage, nextStage),
          gold: nextSave.gold + rewards.gold,
          dna: nextSave.dna + rewards.dna,
          xp: newXp,
          level: newLevel,
          kills: nextSave.kills + 1,
          bossKills: nextSave.bossKills + 1,
          inventory: nextInv,
        };
        lastBanner = `擊敗 BOSS！請選擇要吞噬的基因`;
        events.screenShake = 0.8;
      } else {
        const nextWave = nextSave.wave + 1;
        const spawnBossNow = nextWave > WAVES_PER_STAGE && nextSave.autoBoss;
        const clampedWave = nextWave > WAVES_PER_STAGE ? WAVES_PER_STAGE : nextWave;
        nextSave = {
          ...nextSave,
          wave: spawnBossNow ? WAVES_PER_STAGE : clampedWave,
          gold: nextSave.gold + rewards.gold,
          dna: nextSave.dna + rewards.dna,
          xp: newXp,
          level: newLevel,
          kills: nextSave.kills + 1,
          inventory: nextInv,
        };
        enemy = spawnEnemy(nextSave.stage, spawnBossNow ? WAVES_PER_STAGE : clampedWave, spawnBossNow);
      }
      saveDirty = true;
    }

    setState({
      save: nextSave,
      playerHp,
      playerMaxHp: stats.hp,
      enemy,
      events,
      playerAttackAcc,
      enemyAttackAcc,
      regenAcc,
      pendingDevour,
      lastBanner,
    });
    if (saveDirty) getState().scheduleSave();
  },
}));
