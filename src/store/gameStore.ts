import { get, set } from 'idb-keyval';
import { create } from 'zustand';
import { computeTeamReactions } from '../core/elements.ts';
import { createStarterLoadout, getGeneDef } from '../core/genes.ts';
import { HYBRID_PALETTE_MAP } from '../core/hybrids.ts';
import {
  DEFAULT_SLOT_LEVELS,
  computeTeamBackAura,
  computeTotalStats,
  getEligibleHybridFamilies,
  getPrimaryElement,
  getSlotUpgradeBulkCost,
  getXpToNextLevel,
  rollDevourChoices,
  type ComputedStatsResult,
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
  type SlimeMember,
  type TeamReaction,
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

const SAVE_KEY = 'game_mutation_save_v2';
const CODE_HINTS_KEY = 'gm_dev_code_hints';

function loadInitialCodeHints(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(CODE_HINTS_KEY) === '1';
  } catch {
    return false;
  }
}

export interface FloatingText {
  id: number;
  text: string;
  x: number;
  y: number;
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
  playerLunge: number;
  enemyLunge: number;
  enemyEnter: number;
  playerHurt: number;
  enemyHurt: number;
  transformFlash: number;
  screenShake: number;
  deathBurst: EnemyDeathBurst | null;
  floatingTexts: FloatingText[];
}

export interface SquadComputedSnapshot {
  memberResults: Record<string, ComputedStatsResult>;
  teamReactions: TeamReaction[];
  totalDps: number;
  totalPower: number;
  totalLoot: number;
}

function createEmptyEquipped() {
  return {
    weapon: null,
    armor: null,
    relic: null,
    hat: null,
    cape: null,
    shoes: null,
  };
}

function createInitialSquad(): SlimeMember[] {
  return [
    {
      id: 'slime_1',
      name: '圓瞳',
      eyeVariant: 'round',
      unlocked: true,
      unlockStage: 0,
      role: 'front',
      mutations: createStarterLoadout(),
      equipped: createEmptyEquipped(),
      equipSlotLevels: { ...DEFAULT_SLOT_LEVELS },
      lockedGeneSlots: [],
      activeHybridPaletteId: null,
    },
    {
      id: 'slime_2',
      name: '懶瞳',
      eyeVariant: 'sleepy',
      unlocked: false,
      unlockStage: 20,
      role: 'back',
      mutations: createStarterLoadout(),
      equipped: createEmptyEquipped(),
      equipSlotLevels: { ...DEFAULT_SLOT_LEVELS },
      lockedGeneSlots: [],
      activeHybridPaletteId: null,
    },
    {
      id: 'slime_3',
      name: '星瞳',
      eyeVariant: 'star',
      unlocked: false,
      unlockStage: 50,
      role: 'back',
      mutations: createStarterLoadout(),
      equipped: createEmptyEquipped(),
      equipSlotLevels: { ...DEFAULT_SLOT_LEVELS },
      lockedGeneSlots: [],
      activeHybridPaletteId: null,
    },
  ];
}

function createInitialSave(): GameSaveData {
  const starter = createStarterLoadout();
  const discovered = Object.values(starter).map((m) => m.geneId);
  const collection: GameSaveData['geneCollection'] = {};
  for (const m of Object.values(starter)) {
    collection[m.geneId] = { ...m };
  }
  return {
    version: 2,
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
    activeMemberId: 'slime_1',
    squad: createInitialSquad(),
    unlockedHybrids: [],
    inventory: [],
    discoveredGenes: discovered,
    geneCollection: collection,
    lastSavedAt: Date.now(),
  };
}

export function getActiveMember(save: GameSaveData): SlimeMember {
  return save.squad.find((m) => m.id === save.activeMemberId) ?? save.squad[0];
}

export function computeSquadSnapshot(save: GameSaveData): SquadComputedSnapshot {
  const unlocked = save.squad.filter((m) => m.unlocked);
  const primaryElements = unlocked.map((m) => getPrimaryElement(m.mutations));
  const teamReactions = computeTeamReactions(primaryElements);
  const teamBackAura = computeTeamBackAura(unlocked.map((m) => m.mutations));

  const memberResults: Record<string, ComputedStatsResult> = {};
  let totalDps = 0;
  let totalPower = 0;
  let totalLoot = 0;

  for (const m of save.squad) {
    const res = computeTotalStats(
      m.mutations,
      m.equipped,
      save.level,
      m.equipSlotLevels,
      m.activeHybridPaletteId,
      teamReactions,
      teamBackAura,
    );
    memberResults[m.id] = res;
    if (m.unlocked) {
      totalDps += res.dps;
      totalPower += res.power;
      totalLoot = Math.max(totalLoot, res.stats.loot);
    }
  }

  return { memberResults, teamReactions, totalDps, totalPower, totalLoot };
}

let floatingIdCounter = 1;
let burstIdCounter = 1;
let saveTimer: number | null = null;

interface GameStoreState {
  save: GameSaveData;
  hydrated: boolean;
  showCodeHints: boolean;
  memberHp: Record<string, number>;
  memberMaxHp: Record<string, number>;
  memberReviveTimer: Record<string, number>;
  enemy: EnemyEntity;
  pendingDevour: DevourChoice[] | null;
  offlineReward: OfflineReward | null;
  lastBanner: string | null;
  events: CombatEvents;
  memberAttackAcc: Record<string, number>;
  enemyAttackAcc: number;
  bossRotateAcc: number;
  regenAcc: number;

  hydrate: () => Promise<void>;
  tick: (dt: number) => void;
  toggleCodeHints: () => void;
  setActiveMember: (id: string) => void;
  toggleMemberRole: (id: string) => void;
  jumpToStage: (stage: number) => void;
  unlockAllMembers: () => void;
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
const initialSnap = computeSquadSnapshot(initialSave);
const initialHpMap: Record<string, number> = {};
const initialMaxHpMap: Record<string, number> = {};
const initialReviveMap: Record<string, number> = {};
const initialAccMap: Record<string, number> = {};
for (const m of initialSave.squad) {
  const hp = initialSnap.memberResults[m.id].stats.hp;
  initialHpMap[m.id] = hp;
  initialMaxHpMap[m.id] = hp;
  initialReviveMap[m.id] = 0;
  initialAccMap[m.id] = 0;
}

function emptyEvents(): CombatEvents {
  return {
    playerLunge: 0,
    enemyLunge: 0,
    enemyEnter: 0,
    playerHurt: 0,
    enemyHurt: 0,
    transformFlash: 0,
    screenShake: 0,
    deathBurst: null,
    floatingTexts: [],
  };
}

function updateActiveMember(
  save: GameSaveData,
  updater: (m: SlimeMember) => SlimeMember,
): GameSaveData {
  return {
    ...save,
    squad: save.squad.map((m) => (m.id === save.activeMemberId ? updater(m) : m)),
  };
}

function syncMemberHpCaps(
  save: GameSaveData,
  prevHp: Record<string, number>,
  prevMax: Record<string, number>,
  healRatio = false,
): { memberHp: Record<string, number>; memberMaxHp: Record<string, number> } {
  const snap = computeSquadSnapshot(save);
  const memberHp: Record<string, number> = {};
  const memberMaxHp: Record<string, number> = {};
  for (const m of save.squad) {
    const maxHp = Math.max(1, snap.memberResults[m.id].stats.hp);
    memberMaxHp[m.id] = maxHp;
    if (healRatio) {
      memberHp[m.id] = maxHp;
    } else {
      const oldMax = prevMax[m.id] ?? maxHp;
      const delta = Math.max(0, maxHp - oldMax);
      memberHp[m.id] = Math.min(maxHp, Math.max(0, (prevHp[m.id] ?? maxHp) + delta));
    }
  }
  return { memberHp, memberMaxHp };
}

export const useGameStore = create<GameStoreState>((setState, getState) => ({
  save: initialSave,
  hydrated: false,
  showCodeHints: loadInitialCodeHints(),
  memberHp: initialHpMap,
  memberMaxHp: initialMaxHpMap,
  memberReviveTimer: initialReviveMap,
  enemy: spawnEnemy(1, 1, false),
  pendingDevour: null,
  offlineReward: null,
  lastBanner: null,
  events: emptyEvents(),
  memberAttackAcc: initialAccMap,
  enemyAttackAcc: 0,
  bossRotateAcc: 0,
  regenAcc: 0,

  scheduleSave: () => {
    if (saveTimer !== null) window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      const current = getState().save;
      const payload = { ...current, lastSavedAt: Date.now() };
      set(SAVE_KEY, payload).catch(() => {});
      saveTimer = null;
    }, 500);
  },

  triggerTransformFlash: (banner) => {
    setState((st) => ({
      lastBanner: banner ?? st.lastBanner,
      events: {
        ...st.events,
        transformFlash: 1,
      },
    }));
  },

  hydrate: async () => {
    try {
      const raw = await get<unknown>(SAVE_KEY);
      if (!raw) {
        setState({ hydrated: true });
        return;
      }
      const parsed = GameSaveDataSchema.safeParse(raw);
      if (!parsed.success) {
        // v2 schema mismatch => clean reset
        setState({ hydrated: true });
        return;
      }
      const save = parsed.data;
      setAudioPrefs({ soundEnabled: save.soundEnabled, vibrateEnabled: save.vibrateEnabled });
      const snap = computeSquadSnapshot(save);
      const reward = calcOfflineRewards(
        save.lastSavedAt,
        Date.now(),
        save.stage,
        snap.totalDps,
        snap.totalLoot,
      );
      const { memberHp, memberMaxHp } = syncMemberHpCaps(save, {}, {}, true);
      setState({
        save,
        hydrated: true,
        memberHp,
        memberMaxHp,
        enemy: spawnEnemy(save.stage, save.wave, false),
        offlineReward: reward,
      });
    } catch {
      setState({ hydrated: true });
    }
  },

  toggleCodeHints: () => {
    const next = !getState().showCodeHints;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(CODE_HINTS_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
    }
    setState({ showCodeHints: next });
  },

  setActiveMember: (id) => {
    const st = getState();
    const target = st.save.squad.find((m) => m.id === id);
    if (!target || !target.unlocked) return;
    setState({ save: { ...st.save, activeMemberId: id } });
    getState().scheduleSave();
  },

  toggleMemberRole: (id) => {
    const st = getState();
    const target = st.save.squad.find((m) => m.id === id);
    if (!target || !target.unlocked) return;
    const nextRole = target.role === 'front' ? 'back' : 'front';
    const nextSave: GameSaveData = {
      ...st.save,
      squad: st.save.squad.map((m) => (m.id === id ? { ...m, role: nextRole } : m)),
    };
    setState({
      save: nextSave,
      lastBanner: `${target.name} 改為 ${nextRole === 'front' ? '前排坦傷' : '後排輸出'}`,
    });
    getState().scheduleSave();
  },

  jumpToStage: (stage) => {
    const safeStage = Math.max(1, Math.floor(stage));
    const st = getState();
    const nextSave: GameSaveData = {
      ...st.save,
      stage: safeStage,
      wave: 1,
      highestStage: Math.max(st.save.highestStage, safeStage),
    };
    const { memberHp, memberMaxHp } = syncMemberHpCaps(nextSave, st.memberHp, st.memberMaxHp, true);
    setState({
      save: nextSave,
      memberHp,
      memberMaxHp,
      enemy: spawnEnemy(safeStage, 1, false),
      pendingDevour: null,
      lastBanner: `測試跳至第 ${safeStage} 關`,
    });
    getState().scheduleSave();
  },

  unlockAllMembers: () => {
    const st = getState();
    const nextSave: GameSaveData = {
      ...st.save,
      squad: st.save.squad.map((m) => ({ ...m, unlocked: true })),
    };
    const { memberHp, memberMaxHp } = syncMemberHpCaps(nextSave, st.memberHp, st.memberMaxHp, true);
    setState({
      save: nextSave,
      memberHp,
      memberMaxHp,
      lastBanner: '已解鎖全部 3 位史萊姆夥伴！',
    });
    getState().scheduleSave();
  },

  tick: (rawDt) => {
    const dt = Math.min(0.1, Math.max(0, rawDt));
    const st = getState();
    if (!st.hydrated || st.pendingDevour || st.offlineReward) return;

    let { save, enemy, enemyAttackAcc, bossRotateAcc, regenAcc } = st;
    const memberHp = { ...st.memberHp };
    const memberMaxHp = { ...st.memberMaxHp };
    const memberReviveTimer = { ...st.memberReviveTimer };
    const memberAttackAcc = { ...st.memberAttackAcc };
    let lastBanner = st.lastBanner;
    const events: CombatEvents = {
      playerLunge: Math.max(0, st.events.playerLunge - dt * 4.5),
      enemyLunge: Math.max(0, st.events.enemyLunge - dt * 4.5),
      enemyEnter: Math.max(0, st.events.enemyEnter - dt * 3.8),
      playerHurt: Math.max(0, st.events.playerHurt - dt * 3.6),
      enemyHurt: Math.max(0, st.events.enemyHurt - dt * 4.2),
      transformFlash: Math.max(0, st.events.transformFlash - dt * 2.4),
      screenShake: Math.max(0, st.events.screenShake - dt * 5),
      deathBurst: st.events.deathBurst,
      floatingTexts: st.events.floatingTexts
        .map((t) => ({ ...t, y: t.y - dt * 0.24, ttl: t.ttl - dt }))
        .filter((t) => t.ttl > 0),
    };

    const snap = computeSquadSnapshot(save);
    const unlocked = save.squad.filter((m) => m.unlocked);

    // Revive timer tick (6s jelly reformation)
    for (const m of unlocked) {
      if ((memberHp[m.id] ?? 0) <= 0) {
        const nextT = (memberReviveTimer[m.id] ?? 0) - dt;
        if (nextT <= 0) {
          memberReviveTimer[m.id] = 0;
          memberHp[m.id] = Math.round((memberMaxHp[m.id] ?? 100) * 0.75);
          events.floatingTexts.push({
            id: floatingIdCounter++,
            text: `${m.name}重組完成`,
            x: 0.26,
            y: 0.42,
            color: '#9cf5ff',
            ttl: 0.9,
          });
        } else {
          memberReviveTimer[m.id] = nextT;
        }
      }
    }

    // Regen every 1s
    regenAcc += dt;
    if (regenAcc >= 1) {
      regenAcc -= 1;
      for (const m of unlocked) {
        if ((memberHp[m.id] ?? 0) <= 0) continue;
        const regen = snap.memberResults[m.id].stats.regen;
        if (regen > 0) {
          memberHp[m.id] = Math.min(memberMaxHp[m.id] ?? 100, (memberHp[m.id] ?? 0) + regen);
        }
      }
    }

    // Stage 50+ Boss elemental weakness rotation (every 8s)
    if (enemy.isBoss && enemy.rotatingElements && enemy.rotatingElements.length > 1) {
      bossRotateAcc += dt;
      if (bossRotateAcc >= 8) {
        bossRotateAcc -= 8;
        const curIdx = enemy.rotatingElements.indexOf(enemy.shieldElement ?? enemy.family);
        const nextElem = enemy.rotatingElements[(curIdx + 1) % enemy.rotatingElements.length];
        enemy = {
          ...enemy,
          shieldElement: nextElem,
          shield: enemy.maxShield > 0 && enemy.shield <= 0 ? Math.round(enemy.maxShield * 0.4) : enemy.shield,
        };
        events.floatingTexts.push({
          id: floatingIdCounter++,
          text: `弱點切換!`,
          x: 0.72,
          y: 0.26,
          color: '#ffe45e',
          ttl: 1.0,
        });
      }
    }

    // Alive slime attacks
    let killed = false;
    for (let idx = 0; idx < unlocked.length; idx += 1) {
      const m = unlocked[idx];
      if ((memberHp[m.id] ?? 0) <= 0 || killed) continue;

      const res = snap.memberResults[m.id];
      const interval = 1 / Math.max(0.4, res.stats.spd);
      memberAttackAcc[m.id] = (memberAttackAcc[m.id] ?? 0) + dt;
      if (memberAttackAcc[m.id] >= interval) {
        memberAttackAcc[m.id] -= interval;
        const hit = calcPlayerHit(res.stats, enemy, Math.random, res.primaryElement);
        let nextShield = enemy.shield;
        if (hit.shieldDamage > 0) {
          nextShield = Math.max(0, enemy.shield - hit.shieldDamage);
        }
        enemy = { ...enemy, hp: Math.max(0, enemy.hp - hit.damage), shield: nextShield };
        if (hit.healed > 0) {
          memberHp[m.id] = Math.min(memberMaxHp[m.id] ?? 100, (memberHp[m.id] ?? 0) + hit.healed);
        }
        events.playerLunge = 1;
        events.enemyHurt = 1;
        if (hit.isCrit) {
          events.screenShake = Math.max(events.screenShake, 0.5);
          playCrit();
        } else {
          playAttack();
        }

        const labelSuffix =
          hit.matchup?.label && hit.matchup.label.length > 0 ? ` ${hit.matchup.label}` : '';
        const textColor = hit.isCrit
          ? '#ffe94f'
          : hit.matchup?.kind === 'advantage' || hit.matchup?.kind === 'mutual'
            ? '#7ef0ff'
            : hit.matchup?.kind === 'cancel'
              ? '#c5ff5e'
              : hit.matchup?.kind === 'resist'
                ? '#c4b8d1'
                : '#ffffff';

        events.floatingTexts.push({
          id: floatingIdCounter++,
          text: `${hit.isCrit ? '💥' : ''}-${hit.damage}${labelSuffix}`,
          x: 0.7 + (Math.random() - 0.5) * 0.14,
          y: 0.34 - idx * 0.05 + (Math.random() - 0.5) * 0.06,
          color: textColor,
          isCrit: hit.isCrit,
          ttl: 0.78,
        });

        if (enemy.hp <= 0) {
          killed = true;
          break;
        }
      }
    }

    // Enemy attacks
    if (!killed && enemy.hp > 0) {
      enemyAttackAcc += dt;
      const eInterval = enemy.isBoss ? 1.3 : 1.55;
      if (enemyAttackAcc >= eInterval) {
        enemyAttackAcc -= eInterval;
        const alive = unlocked.filter((m) => (memberHp[m.id] ?? 0) > 0);
        if (alive.length > 0) {
          const frontAlive = alive.filter((m) => m.role === 'front');
          const targets =
            enemy.isBoss && enemy.stage >= 50
              ? alive // Stage 50+ Boss AoE!
              : [frontAlive[0] ?? alive[0]];

          events.enemyLunge = 1;
          events.playerHurt = 1;

          for (const target of targets) {
            const res = snap.memberResults[target.id];
            const hit = calcEnemyHit(res.stats, enemy, Math.random, res.primaryElement);
            const dmg = targets.length > 1 ? Math.max(1, Math.round(hit.damage * 0.65)) : hit.damage;
            memberHp[target.id] = Math.max(0, (memberHp[target.id] ?? 0) - dmg);
            events.floatingTexts.push({
              id: floatingIdCounter++,
              text: `-${dmg}`,
              x: 0.25 + (Math.random() - 0.5) * 0.1,
              y: 0.36 + (Math.random() - 0.5) * 0.08,
              color: '#ff6b8f',
              ttl: 0.75,
            });
            if (hit.thornsDamage > 0) {
              enemy = { ...enemy, hp: Math.max(0, enemy.hp - hit.thornsDamage) };
            }
            if (memberHp[target.id] <= 0) {
              memberReviveTimer[target.id] = 6;
            }
          }

          if (enemy.hp <= 0) {
            killed = true;
          }

          // Check total party wipe
          const stillAlive = unlocked.some((m) => (memberHp[m.id] ?? 0) > 0);
          if (!stillAlive && !killed) {
            save = { ...save, wave: 1 };
            enemy = spawnEnemy(save.stage, 1, false);
            bossRotateAcc = 0;
            for (const m of unlocked) {
              memberHp[m.id] = memberMaxHp[m.id] ?? 100;
              memberReviveTimer[m.id] = 0;
            }
            lastBanner = '全隊重組！滿血再戰第 1 波';
            events.floatingTexts.push({
              id: floatingIdCounter++,
              text: '滿血重組！',
              x: 0.28,
              y: 0.3,
              color: '#6ce8b7',
              ttl: 1.1,
            });
          }
        }
      }
    }

    // Handle enemy defeat
    if (killed) {
      events.deathBurst = {
        id: burstIdCounter++,
        mutations: enemy.mutations,
        isBoss: enemy.isBoss,
      };
      const leadStats = snap.memberResults[save.activeMemberId]?.stats ?? snap.memberResults.slime_1.stats;
      const rewards = calcKillRewards(enemy, { ...leadStats, loot: snap.totalLoot });
      let gold = save.gold + rewards.gold;
      let dna = save.dna + rewards.dna;
      let xp = save.xp + rewards.xp;
      let level = save.level;

      while (xp >= getXpToNextLevel(level)) {
        xp -= getXpToNextLevel(level);
        level += 1;
      }

      const inventory = [...save.inventory];
      if (rewards.droppedItem && inventory.length < 36) {
        inventory.push(rewards.droppedItem);
        playDrop();
        events.floatingTexts.push({
          id: floatingIdCounter++,
          text: `掉落 ${rewards.droppedItem.name}!`,
          x: 0.65,
          y: 0.25,
          color: '#ffd43b',
          ttl: 1.1,
        });
      }

      events.floatingTexts.push({
        id: floatingIdCounter++,
        text: `+${rewards.gold}G${rewards.dna > 0 ? ` +${rewards.dna}DNA` : ''}`,
        x: 0.68,
        y: 0.45,
        color: '#ffe94f',
        ttl: 0.9,
      });

      const wasBoss = enemy.isBoss;
      let stage = save.stage;
      let wave = save.wave;
      let highestStage = save.highestStage;
      let squad = save.squad;
      let pendingDevour: DevourChoice[] | null = st.pendingDevour;

      if (wasBoss) {
        // Check Stage 20 / 50 partner unlock!
        if (stage >= 20 && !squad[1].unlocked) {
          squad = squad.map((m, i) => (i === 1 ? { ...m, unlocked: true } : m));
          lastBanner = '🎉 新夥伴「懶瞳」加入小隊！';
        }
        if (stage >= 50 && !squad[2].unlocked) {
          squad = squad.map((m, i) => (i === 2 ? { ...m, unlocked: true } : m));
          lastBanner = '🎉 新夥伴「星瞳」加入小隊！';
        }
        pendingDevour = rollDevourChoices(enemy, save.geneCollection);
        stage += 1;
        wave = 1;
        highestStage = Math.max(highestStage, stage);
        enemy = spawnEnemy(stage, wave, false);
        bossRotateAcc = 0;
        events.enemyEnter = 1;
        for (const m of squad) {
          if (m.unlocked) {
            memberHp[m.id] = memberMaxHp[m.id] ?? 100;
            memberReviveTimer[m.id] = 0;
          }
        }
      } else {
        wave += 1;
        if (wave > WAVES_PER_STAGE && save.autoBoss) {
          wave = WAVES_PER_STAGE;
          enemy = spawnEnemy(stage, wave, true);
        } else {
          if (wave > WAVES_PER_STAGE) wave = WAVES_PER_STAGE;
          enemy = spawnEnemy(stage, wave, false);
        }
        bossRotateAcc = 0;
        events.enemyEnter = 1;
        // Revive downed slimes on wave clear
        for (const m of squad) {
          if (m.unlocked && (memberHp[m.id] ?? 0) <= 0) {
            memberHp[m.id] = Math.round((memberMaxHp[m.id] ?? 100) * 0.6);
            memberReviveTimer[m.id] = 0;
          }
        }
      }

      save = {
        ...save,
        stage,
        wave,
        highestStage,
        gold,
        dna,
        xp,
        level,
        kills: save.kills + 1,
        bossKills: save.bossKills + (wasBoss ? 1 : 0),
        squad,
        inventory,
      };

      const synced = syncMemberHpCaps(save, memberHp, memberMaxHp, wasBoss);
      setState({
        save,
        enemy,
        pendingDevour,
        memberHp: synced.memberHp,
        memberMaxHp: synced.memberMaxHp,
        memberReviveTimer,
        memberAttackAcc,
        enemyAttackAcc,
        bossRotateAcc,
        regenAcc,
        lastBanner,
        events,
      });
      getState().scheduleSave();
      return;
    }

    setState({
      save,
      enemy,
      memberHp,
      memberMaxHp,
      memberReviveTimer,
      memberAttackAcc,
      enemyAttackAcc,
      bossRotateAcc,
      regenAcc,
      lastBanner,
      events,
    });
  },

  challengeBoss: () => {
    const st = getState();
    setState({
      enemy: spawnEnemy(st.save.stage, WAVES_PER_STAGE, true),
      bossRotateAcc: 0,
      events: { ...st.events, enemyEnter: 1 },
      lastBanner: `挑戰第 ${st.save.stage} 關 BOSS！`,
    });
  },

  toggleAutoBoss: () => {
    const st = getState();
    setState({ save: { ...st.save, autoBoss: !st.save.autoBoss } });
    getState().scheduleSave();
  },

  toggleShowEquipVisual: () => {
    const st = getState();
    setState({ save: { ...st.save, showEquipVisual: !st.save.showEquipVisual } });
    getState().scheduleSave();
  },

  toggleSound: () => {
    const st = getState();
    const soundEnabled = !st.save.soundEnabled;
    setAudioPrefs({ soundEnabled, vibrateEnabled: st.save.vibrateEnabled });
    setState({ save: { ...st.save, soundEnabled } });
    getState().scheduleSave();
  },

  toggleVibrate: () => {
    const st = getState();
    const vibrateEnabled = !st.save.vibrateEnabled;
    setAudioPrefs({ soundEnabled: st.save.soundEnabled, vibrateEnabled });
    setState({ save: { ...st.save, vibrateEnabled } });
    getState().scheduleSave();
  },

  selectDevourChoice: (choice) => {
    const st = getState();
    const def = getGeneDef(choice.geneId);
    const active = getActiveMember(st.save);
    const isLocked = active.lockedGeneSlots.includes(def.slot);

    const prevCol = st.save.geneCollection[choice.geneId];
    const nextTier = prevCol ? Math.min(3, Math.max(prevCol.tier, choice.nextTier)) : choice.nextTier;
    const geneCollection = {
      ...st.save.geneCollection,
      [choice.geneId]: {
        geneId: choice.geneId,
        tier: nextTier,
        xp: 0,
        seed: choice.seed,
      },
    };
    const discoveredGenes = st.save.discoveredGenes.includes(choice.geneId)
      ? st.save.discoveredGenes
      : [...st.save.discoveredGenes, choice.geneId];

    let nextSave: GameSaveData = {
      ...st.save,
      geneCollection,
      discoveredGenes,
    };

    if (!isLocked) {
      nextSave = updateActiveMember(nextSave, (m) => ({
        ...m,
        mutations: {
          ...m.mutations,
          [def.slot]: { geneId: choice.geneId, tier: nextTier, xp: 0, seed: choice.seed },
        },
      }));
    }

    const synced = syncMemberHpCaps(nextSave, st.memberHp, st.memberMaxHp, false);
    playTransform();
    setState({
      save: nextSave,
      memberHp: synced.memberHp,
      memberMaxHp: synced.memberMaxHp,
      pendingDevour: null,
      lastBanner: isLocked
        ? `已收入基因庫：「${def.name}」T${nextTier}`
        : `${active.name} 突變了「${def.name}」T${nextTier}！`,
      events: { ...st.events, transformFlash: 1 },
    });
    getState().scheduleSave();
  },

  skipDevour: () => {
    const st = getState();
    setState({
      save: { ...st.save, dna: st.save.dna + 12 },
      pendingDevour: null,
      lastBanner: '放棄吞噬，分解為 +12 DNA',
    });
    getState().scheduleSave();
  },

  equipGeneFromCollection: (geneId) => {
    const st = getState();
    const state = st.save.geneCollection[geneId];
    if (!state) return;
    const def = getGeneDef(geneId);
    const active = getActiveMember(st.save);
    if (active.lockedGeneSlots.includes(def.slot)) {
      setState({ lastBanner: `該部位已鎖定，請先解鎖！` });
      return;
    }
    const nextSave = updateActiveMember(st.save, (m) => ({
      ...m,
      mutations: { ...m.mutations, [def.slot]: { ...state } },
    }));
    const synced = syncMemberHpCaps(nextSave, st.memberHp, st.memberMaxHp, false);
    playTransform();
    setState({
      save: nextSave,
      memberHp: synced.memberHp,
      memberMaxHp: synced.memberMaxHp,
      lastBanner: `${active.name} 裝配「${def.name}」T${state.tier}`,
      events: { ...st.events, transformFlash: 1 },
    });
    getState().scheduleSave();
  },

  upgradeActiveGene: (slot) => {
    const st = getState();
    const active = getActiveMember(st.save);
    const cur = active.mutations[slot];
    if (cur.tier >= 3) return;
    const cost = cur.tier === 1 ? 15 : 40;
    if (st.save.dna < cost) return;
    const nextTier = cur.tier + 1;
    const nextSlot = { ...cur, tier: nextTier };
    const nextSave = updateActiveMember(
      {
        ...st.save,
        dna: st.save.dna - cost,
        geneCollection: {
          ...st.save.geneCollection,
          [cur.geneId]: nextSlot,
        },
      },
      (m) => ({ ...m, mutations: { ...m.mutations, [slot]: nextSlot } }),
    );
    const synced = syncMemberHpCaps(nextSave, st.memberHp, st.memberMaxHp, false);
    playTransform();
    setState({
      save: nextSave,
      memberHp: synced.memberHp,
      memberMaxHp: synced.memberMaxHp,
      lastBanner: `「${getGeneDef(cur.geneId).name}」進化至 T${nextTier}！`,
      events: { ...st.events, transformFlash: 1 },
    });
    getState().scheduleSave();
  },

  equipItem: (uid) => {
    const st = getState();
    const item = st.save.inventory.find((i) => i.uid === uid);
    if (!item) return;
    const active = getActiveMember(st.save);
    const prev = active.equipped[item.slot];
    const inventory = st.save.inventory.filter((i) => i.uid !== uid);
    if (prev) inventory.push(prev);
    const nextSave = updateActiveMember({ ...st.save, inventory }, (m) => ({
      ...m,
      equipped: { ...m.equipped, [item.slot]: item },
    }));
    const synced = syncMemberHpCaps(nextSave, st.memberHp, st.memberMaxHp, false);
    playUpgrade();
    setState({
      save: nextSave,
      memberHp: synced.memberHp,
      memberMaxHp: synced.memberMaxHp,
      lastBanner: `${active.name} 裝備「${item.name}」`,
      events: { ...st.events, transformFlash: 0.7 },
    });
    getState().scheduleSave();
  },

  toggleEquipLock: (uid) => {
    const st = getState();
    setState({
      save: {
        ...st.save,
        inventory: st.save.inventory.map((i) =>
          i.uid === uid ? { ...i, locked: !i.locked } : i,
        ),
      },
    });
    getState().scheduleSave();
  },

  toggleGeneSlotLock: (slot) => {
    const st = getState();
    const nextSave = updateActiveMember(st.save, (m) => ({
      ...m,
      lockedGeneSlots: m.lockedGeneSlots.includes(slot)
        ? m.lockedGeneSlots.filter((s) => s !== slot)
        : [...m.lockedGeneSlots, slot],
    }));
    setState({ save: nextSave });
    getState().scheduleSave();
  },

  upgradeEquipSlot: (slot, count) => {
    const st = getState();
    const active = getActiveMember(st.save);
    const curLv = active.equipSlotLevels[slot] ?? 1;
    const cost = getSlotUpgradeBulkCost(curLv, count);
    if (st.save.gold < cost) return;
    const nextSave = updateActiveMember(
      { ...st.save, gold: st.save.gold - cost },
      (m) => ({
        ...m,
        equipSlotLevels: { ...m.equipSlotLevels, [slot]: curLv + count },
      }),
    );
    const synced = syncMemberHpCaps(nextSave, st.memberHp, st.memberMaxHp, false);
    playUpgrade();
    setState({
      save: nextSave,
      memberHp: synced.memberHp,
      memberMaxHp: synced.memberMaxHp,
      lastBanner: `${active.name} 槽位強化至 Lv.${curLv + count}`,
    });
    getState().scheduleSave();
  },

  fuseHybridPalette: (hybridId) => {
    const st = getState();
    const def = HYBRID_PALETTE_MAP[hybridId];
    if (!def || st.save.unlockedHybrids.includes(hybridId)) return;
    const eligible = getEligibleHybridFamilies(st.save.geneCollection);
    if (!eligible.includes(def.families[0]) || !eligible.includes(def.families[1])) return;
    if (st.save.gold < def.goldCost || st.save.dna < def.dnaCost) return;

    const nextSave = updateActiveMember(
      {
        ...st.save,
        gold: st.save.gold - def.goldCost,
        dna: st.save.dna - def.dnaCost,
        unlockedHybrids: [...st.save.unlockedHybrids, hybridId],
      },
      (m) => ({ ...m, activeHybridPaletteId: hybridId }),
    );
    const synced = syncMemberHpCaps(nextSave, st.memberHp, st.memberMaxHp, false);
    playTransform();
    setState({
      save: nextSave,
      memberHp: synced.memberHp,
      memberMaxHp: synced.memberMaxHp,
      lastBanner: `解鎖混種光暈「${def.name}」！`,
      events: { ...st.events, transformFlash: 1 },
    });
    getState().scheduleSave();
  },

  selectHybridPalette: (hybridId) => {
    const st = getState();
    if (hybridId && !st.save.unlockedHybrids.includes(hybridId)) return;
    const nextSave = updateActiveMember(st.save, (m) => ({
      ...m,
      activeHybridPaletteId: hybridId,
    }));
    const synced = syncMemberHpCaps(nextSave, st.memberHp, st.memberMaxHp, false);
    playTransform();
    setState({
      save: nextSave,
      memberHp: synced.memberHp,
      memberMaxHp: synced.memberMaxHp,
      events: { ...st.events, transformFlash: 0.7 },
    });
    getState().scheduleSave();
  },

  salvageItem: (uid) => {
    const st = getState();
    const item = st.save.inventory.find((i) => i.uid === uid);
    if (!item || item.locked) return;
    const goldGain = Math.round(10 * item.level * (item.rarity === 'legendary' ? 4 : item.rarity === 'epic' ? 2.4 : item.rarity === 'rare' ? 1.5 : 1));
    setState({
      save: {
        ...st.save,
        gold: st.save.gold + goldGain,
        inventory: st.save.inventory.filter((i) => i.uid !== uid),
      },
      lastBanner: `分解「${item.name}」+${goldGain}G`,
    });
    getState().scheduleSave();
  },

  salvageAllWeaker: () => {
    const st = getState();
    const score = (i: EquipItem) =>
      i.stats.atk * 3 + i.stats.hp * 0.5 + i.stats.def * 2 + i.stats.crit * 60 + i.stats.spd * 20;
    const active = getActiveMember(st.save);
    let goldGain = 0;
    const keep: EquipItem[] = [];
    for (const item of st.save.inventory) {
      const cur = active.equipped[item.slot];
      if (!item.locked && cur && score(item) < score(cur)) {
        goldGain += Math.round(8 * item.level);
      } else {
        keep.push(item);
      }
    }
    setState({
      save: { ...st.save, gold: st.save.gold + goldGain, inventory: keep },
      lastBanner: `一鍵分解較弱裝備 +${goldGain}G`,
    });
    getState().scheduleSave();
  },

  dismissOfflineReward: () => {
    const st = getState();
    if (!st.offlineReward) return;
    const r = st.offlineReward;
    const inventory = [...st.save.inventory, ...r.itemsFound].slice(0, 36);
    setState({
      save: {
        ...st.save,
        gold: st.save.gold + r.goldEarned,
        dna: st.save.dna + r.dnaEarned,
        kills: st.save.kills + r.kills,
        inventory,
      },
      offlineReward: null,
    });
    getState().scheduleSave();
  },

  resetSave: async () => {
    const fresh = createInitialSave();
    const snap = computeSquadSnapshot(fresh);
    const memberHp: Record<string, number> = {};
    const memberMaxHp: Record<string, number> = {};
    for (const m of fresh.squad) {
      memberHp[m.id] = snap.memberResults[m.id].stats.hp;
      memberMaxHp[m.id] = snap.memberResults[m.id].stats.hp;
    }
    await set(SAVE_KEY, fresh);
    setState({
      save: fresh,
      memberHp,
      memberMaxHp,
      enemy: spawnEnemy(1, 1, false),
      pendingDevour: null,
      offlineReward: null,
      lastBanner: '存檔已重置（v2）',
    });
  },
}));
