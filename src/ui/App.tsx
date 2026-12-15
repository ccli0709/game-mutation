import {
  ArrowUpCircle,
  BookOpen,
  Coins,
  Dna,
  Download,
  FlaskConical,
  Lock,
  Monitor,
  RotateCcw,
  Settings2,
  Shield,
  Sparkles,
  Sword,
  Swords,
  Trash2,
  Unlock,
  Vibrate,
  VibrateOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { NON_STARTER_ELEMENTS } from '../core/elements.ts';
import { RARITY_COLOR, RARITY_LABEL } from '../core/equips.ts';
import { FAMILY_META, GENE_DEFS, getGeneDef } from '../core/genes.ts';
import { HYBRID_PALETTES } from '../core/hybrids.ts';
import {
  computeTeamBackAura,
  computeTotalStats,
  getEligibleHybridFamilies,
  getSlotUpgradeBulkCost,
  getSlotUpgradeMult,
  resolveAppearance,
} from '../core/rules.ts';
import type {
  EquipItem,
  EquipSlot,
  EquippedGear,
  GeneFamily,
  GeneSlot,
  Stats,
} from '../core/schemas.ts';
import { unlockAudio } from '../engine/audio.ts';
import { WAVES_PER_STAGE } from '../engine/enemies.ts';
import { exportCreatureCardDataUrl } from '../renderer/creatureCache.ts';
import { computeSquadSnapshot, getActiveMember, useGameStore } from '../store/gameStore.ts';
import { BattleStage } from './BattleStage.tsx';
import { CodeTag } from './CodeTag.tsx';
import { CreaturePreview } from './CreaturePreview.tsx';
import { DevourModal } from './DevourModal.tsx';
import { OfflineModal } from './OfflineModal.tsx';

const AdminView = lazy(() => import('../admin/AdminView.tsx'));

function isDesktopAdminAllowed(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(min-width: 1024px) and (pointer: fine)').matches;
}

type TabKey = 'mutation' | 'equip' | 'fusion' | 'codex';

const SLOT_ORDER: GeneSlot[] = ['head', 'torso', 'arms', 'legs', 'back', 'tail', 'skin'];
const SLOT_LABEL: Record<GeneSlot, string> = {
  head: '頭部',
  torso: '軀幹',
  arms: '手臂',
  legs: '雙腿',
  back: '背部',
  tail: '尾巴',
  skin: '表皮',
};

const EQUIP_LABEL: Record<EquipSlot, string> = {
  hat: '帽子',
  cape: '披風',
  weapon: '武器',
  armor: '護甲',
  shoes: '鞋子',
  relic: '聖物',
};

const EQUIP_SLOT_ORDER: EquipSlot[] = ['hat', 'cape', 'weapon', 'armor', 'shoes', 'relic'];

const EMPTY_EQUIPPED_GEAR: EquippedGear = {
  hat: null,
  cape: null,
  weapon: null,
  armor: null,
  shoes: null,
  relic: null,
};

function formatStatsShort(stats: Stats): string {
  const parts: string[] = [];
  if (stats.atk > 0) parts.push(`攻+${Math.round(stats.atk)}`);
  if (stats.hp > 0) parts.push(`血+${Math.round(stats.hp)}`);
  if (stats.def > 0) parts.push(`防+${Math.round(stats.def)}`);
  if (stats.spd > 0) parts.push(`速+${Math.round(stats.spd * 100)}%`);
  if (stats.crit > 0) parts.push(`暴+${Math.round(stats.crit * 100)}%`);
  if (stats.critDmg > 0) parts.push(`傷+${Math.round(stats.critDmg * 100)}%`);
  if (stats.thorns > 0) parts.push(`刺+${Math.round(stats.thorns)}`);
  if (stats.regen > 0) parts.push(`回+${stats.regen}`);
  if (stats.lifesteal > 0) parts.push(`吸+${Math.round(stats.lifesteal * 100)}%`);
  if (stats.loot > 0) parts.push(`寶+${Math.round(stats.loot * 100)}%`);
  if (stats.elemDmg > 0) parts.push(`元+${Math.round(stats.elemDmg * 100)}%`);
  return parts.join(' ');
}

function formatEquipEffects(stats: Stats): string {
  const parts: string[] = [];
  if (stats.hp > 0) parts.push(`血+${Math.round(stats.hp)}`);
  if (stats.spd > 0) parts.push(`速+${Math.round(stats.spd * 100)}%`);
  if (stats.crit > 0) parts.push(`暴+${Math.round(stats.crit * 100)}%`);
  if (stats.critDmg > 0) parts.push(`傷+${Math.round(stats.critDmg * 100)}%`);
  if (stats.thorns > 0) parts.push(`刺+${Math.round(stats.thorns)}`);
  if (stats.regen > 0) parts.push(`回+${Number(stats.regen.toFixed(1))}`);
  if (stats.lifesteal > 0) parts.push(`吸+${Math.round(stats.lifesteal * 100)}%`);
  if (stats.loot > 0) parts.push(`寶+${Math.round(stats.loot * 100)}%`);
  if (stats.elemDmg > 0) parts.push(`元+${Math.round(stats.elemDmg * 100)}%`);
  return parts.length > 0 ? parts.join(' ') : '無';
}

export function App() {
  const [tab, setTab] = useState<TabKey>('mutation');
  const [codexFamily, setCodexFamily] = useState<GeneFamily | 'all'>('all');
  const [showAdmin, setShowAdmin] = useState(false);
  const [showMobileAdminWarn, setShowMobileAdminWarn] = useState(false);

  const save = useGameStore((s) => s.save);
  const enemy = useGameStore((s) => s.enemy);
  const hydrate = useGameStore((s) => s.hydrate);
  const setActiveMember = useGameStore((s) => s.setActiveMember);
  const toggleMemberRole = useGameStore((s) => s.toggleMemberRole);
  const challengeBoss = useGameStore((s) => s.challengeBoss);
  const toggleAutoBoss = useGameStore((s) => s.toggleAutoBoss);
  const toggleSound = useGameStore((s) => s.toggleSound);
  const toggleVibrate = useGameStore((s) => s.toggleVibrate);
  const upgradeActiveGene = useGameStore((s) => s.upgradeActiveGene);
  const equipGeneFromCollection = useGameStore((s) => s.equipGeneFromCollection);
  const equipItem = useGameStore((s) => s.equipItem);
  const toggleEquipLock = useGameStore((s) => s.toggleEquipLock);
  const toggleGeneSlotLock = useGameStore((s) => s.toggleGeneSlotLock);
  const upgradeEquipSlot = useGameStore((s) => s.upgradeEquipSlot);
  const fuseHybridPalette = useGameStore((s) => s.fuseHybridPalette);
  const selectHybridPalette = useGameStore((s) => s.selectHybridPalette);
  const salvageItem = useGameStore((s) => s.salvageItem);
  const salvageAllWeaker = useGameStore((s) => s.salvageAllWeaker);
  const resetSave = useGameStore((s) => s.resetSave);

  useEffect(() => {
    void hydrate();
    if (typeof window !== 'undefined' && window.location.search.includes('dev=1')) {
      if (isDesktopAdminAllowed()) {
        setShowAdmin(true);
      } else {
        setShowMobileAdminWarn(true);
      }
    }
  }, [hydrate]);

  const handleOpenAdmin = () => {
    if (isDesktopAdminAllowed()) {
      setShowAdmin(true);
    } else {
      setShowMobileAdminWarn(true);
    }
  };

  const activeMember = getActiveMember(save);
  const squadSnap = useMemo(() => computeSquadSnapshot(save), [save]);
  const computed = squadSnap.memberResults[activeMember.id];
  const appearance = useMemo(
    () =>
      resolveAppearance(
        activeMember.mutations,
        activeMember.equipped,
        activeMember.activeHybridPaletteId,
        activeMember.equipSlotLevels,
        activeMember.eyeVariant,
        true,
      ),
    [activeMember],
  );
  const eligibleFamilies = useMemo(
    () => getEligibleHybridFamilies(save.geneCollection),
    [save.geneCollection],
  );

  const teamBackAura = useMemo(
    () => computeTeamBackAura(save.squad.filter((m) => m.unlocked).map((m) => m.mutations)),
    [save.squad],
  );

  const equipSummary = useMemo(() => {
    const totals: Stats = {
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
    };
    for (const eqSlot of EQUIP_SLOT_ORDER) {
      const item = activeMember.equipped[eqSlot];
      if (!item) continue;
      const mult = getSlotUpgradeMult(activeMember.equipSlotLevels[eqSlot] ?? 1);
      totals.hp += item.stats.hp * mult;
      totals.atk += item.stats.atk * mult;
      totals.def += item.stats.def * mult;
      totals.spd += item.stats.spd * mult;
      totals.crit += item.stats.crit * mult;
      totals.critDmg += item.stats.critDmg * mult;
      totals.thorns += item.stats.thorns * mult;
      totals.regen += item.stats.regen * mult;
      totals.lifesteal += item.stats.lifesteal * mult;
      totals.loot += item.stats.loot * mult;
      totals.elemDmg += item.stats.elemDmg * mult;
    }

    const bare = computeTotalStats(
      activeMember.mutations,
      EMPTY_EQUIPPED_GEAR,
      save.level,
      activeMember.equipSlotLevels,
      activeMember.activeHybridPaletteId,
      squadSnap.teamReactions,
      teamBackAura,
    );
    return {
      power: Math.max(0, computed.power - bare.power),
      atk: Math.round(totals.atk),
      def: Math.round(totals.def),
      effectsText: formatEquipEffects(totals),
    };
  }, [activeMember, computed.power, save.level, squadSnap.teamReactions, teamBackAura]);

  const itemPowerDeltas = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of save.inventory) {
      const nextEquipped: EquippedGear = {
        ...activeMember.equipped,
        [item.slot]: item,
      };
      const nextRes = computeTotalStats(
        activeMember.mutations,
        nextEquipped,
        save.level,
        activeMember.equipSlotLevels,
        activeMember.activeHybridPaletteId,
        squadSnap.teamReactions,
        teamBackAura,
      );
      map[item.uid] = nextRes.power - computed.power;
    }
    return map;
  }, [
    activeMember,
    computed.power,
    save.inventory,
    save.level,
    squadSnap.teamReactions,
    teamBackAura,
  ]);

  const canChallengeBoss = !enemy.isBoss && save.wave >= WAVES_PER_STAGE;

  const handleExportCard = () => {
    const url = exportCreatureCardDataUrl(activeMember.mutations, activeMember.equipped, {
      power: squadSnap.totalPower,
      stage: save.highestStage,
      synergyNames: computed.synergies.map((s) => `${s.name}(${s.count})`),
      activeHybridPaletteId: activeMember.activeHybridPaletteId,
      equipSlotLevels: activeMember.equipSlotLevels,
    });
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `gene-slime-${activeMember.id}-power-${squadSnap.totalPower}.png`;
    a.click();
  };

  const renderEquipItemCard = (item: EquipItem) => {
    const color = RARITY_COLOR[item.rarity];
    const delta = itemPowerDeltas[item.uid] ?? 0;
    const deltaClass = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
    const deltaText = delta > 0 ? `+${delta.toLocaleString()}` : delta < 0 ? delta.toLocaleString() : '±0';
    return (
      <div key={item.uid} className="item-card" style={{ borderColor: `${color}88` }}>
        <div className="item-main">
          <div className="item-title-row">
            <span className="rarity-dot" style={{ background: color }} />
            <span className="item-name" style={{ color }}>
              {item.name}
            </span>
            <span className="item-slot-tag">{EQUIP_LABEL[item.slot]}</span>
            <span className={`item-power-delta ${deltaClass}`} title="裝上後的戰力變化">
              {deltaText}
            </span>
          </div>
          <div className="item-stats">
            {RARITY_LABEL[item.rarity]} · {formatStatsShort(item.stats)}
          </div>
        </div>
        <div className="item-actions">
          <button
            type="button"
            className={`btn-mini ${item.locked ? 'gold-outline' : ''}`}
            onClick={() => toggleEquipLock(item.uid)}
            aria-label={item.locked ? '解鎖' : '鎖定'}
            title={item.locked ? '已鎖定（不會被分解）' : '點擊鎖定'}
          >
            {item.locked ? <Lock size={13} /> : <Unlock size={13} />}
          </button>
          <button type="button" className="btn-mini primary" onClick={() => equipItem(item.uid)}>
            裝備
          </button>
          <button
            type="button"
            className={`btn-mini danger ${item.locked ? 'disabled' : ''}`}
            disabled={Boolean(item.locked)}
            onClick={() => salvageItem(item.uid)}
            aria-label="分解"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    );
  };

  const filteredCodex = GENE_DEFS.filter(
    (g) => codexFamily === 'all' || g.family === codexFamily,
  );

  if (showAdmin) {
    return (
      <Suspense
        fallback={
          <div style={{ display: 'grid', placeItems: 'center', height: '100dvh', color: '#ffd84f' }}>
            載入電腦版後台管理中...
          </div>
        }
      >
        <AdminView onClose={() => setShowAdmin(false)} />
      </Suspense>
    );
  }

  return (
    <div className="app-viewport" onPointerDown={unlockAudio}>
      <div className="phone-shell">
        {/* TOP: Always-running idle battle stage */}
        <BattleStage />

        {/* MIDDLE: Compact HUD bar */}
        <section className="hud-strip">
          <CodeTag file="src/ui/App.tsx" label="HUD資源與控制列" />
          <div className="hud-row">
            <div className="res-group">
              <span className="res-pill gold">
                <Coins size={13} /> {save.gold.toLocaleString()}
              </span>
              <span className="res-pill dna">
                <Dna size={13} /> {save.dna.toLocaleString()}
              </span>
              <span className="res-pill power">總戰力 {squadSnap.totalPower.toLocaleString()}</span>
            </div>

            <div className="boss-controls">
              <button
                type="button"
                className={`auto-boss-btn ${save.autoBoss ? 'on' : ''}`}
                onClick={toggleAutoBoss}
              >
                自動王
              </button>
              <button
                type="button"
                className={`boss-btn ${canChallengeBoss ? 'ready' : ''}`}
                onClick={challengeBoss}
                disabled={enemy.isBoss}
              >
                <Swords size={13} />
                {enemy.isBoss ? '激戰中' : '挑戰BOSS'}
              </button>
            </div>
          </div>

          <div className="synergy-row">
            <div className="hud-util-btns">
              <button
                type="button"
                className={`util-icon-btn ${save.soundEnabled ? 'on' : ''}`}
                onClick={toggleSound}
                aria-label="音效開關"
                title={save.soundEnabled ? '音效：開' : '音效：關'}
              >
                {save.soundEnabled ? <Volume2 size={12} /> : <VolumeX size={12} />}
              </button>
              <button
                type="button"
                className={`util-icon-btn ${save.vibrateEnabled ? 'on' : ''}`}
                onClick={toggleVibrate}
                aria-label="震動開關"
                title={save.vibrateEnabled ? '震動：開' : '震動：關'}
              >
                {save.vibrateEnabled ? <Vibrate size={12} /> : <VibrateOff size={12} />}
              </button>
              <button
                type="button"
                className="util-icon-btn admin-entry-btn"
                onClick={handleOpenAdmin}
                title="後台管理（僅限電腦瀏覽器）"
              >
                <Settings2 size={12} /> 後台
              </button>
            </div>
            {squadSnap.teamReactions.map((rx) => (
              <span
                key={rx.id}
                className="synergy-chip"
                style={{ borderColor: rx.color, color: rx.color, background: 'rgba(255,255,255,0.08)' }}
                title={rx.description}
              >
                ⚡ {rx.name}
              </span>
            ))}
            {computed.synergies.length === 0 && squadSnap.teamReactions.length === 0 ? (
              <span className="synergy-empty">湊滿 2 件同屬性或雙人元素組合解鎖反應！</span>
            ) : (
              computed.synergies.map((syn) => (
                <span
                  key={syn.id}
                  className="synergy-chip"
                  style={{ borderColor: syn.color, color: syn.color }}
                  title={syn.description}
                >
                  {syn.family === 'chimera' ? '🌈' : '●'} {syn.name} {syn.count}
                </span>
              ))
            )}
          </div>
        </section>

        {/* SQUAD SWITCHER: 3 transparent slimes */}
        <div>
          <div style={{ padding: '0 10px', background: '#221536' }}>
            <CodeTag file="src/ui/App.tsx" label="三人小隊切換列" />
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 6,
              padding: '6px 10px',
              background: '#221536',
              borderBottom: '2px solid #140b21',
            }}
          >
          {save.squad.map((m) => {
            const isSel = m.id === activeMember.id;
            const elem = squadSnap.memberResults[m.id]?.primaryElement ?? 'starter';
            const meta = FAMILY_META[elem];
            const elemCounts = (() => {
              if (!m.unlocked) return [];
              const counts = new Map<GeneFamily, number>();
              for (const slot of SLOT_ORDER) {
                const fam = getGeneDef(m.mutations[slot].geneId).family;
                if (fam === 'starter') continue;
                counts.set(fam, (counts.get(fam) ?? 0) + 1);
              }
              return Array.from(counts.entries()).sort(
                (a, b) => b[1] - a[1] || (a[0] === elem ? -1 : b[0] === elem ? 1 : 0),
              );
            })();
            return (
              <button
                key={m.id}
                type="button"
                disabled={!m.unlocked}
                onClick={() => setActiveMember(m.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 6px',
                  borderRadius: 10,
                  border: `2px solid ${isSel ? '#ffe26a' : m.unlocked ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.08)'}`,
                  background: isSel ? '#39225e' : '#1a102b',
                  color: m.unlocked ? '#fffdf7' : '#8a7ca3',
                  cursor: m.unlocked ? 'pointer' : 'not-allowed',
                  textAlign: 'left',
                }}
              >
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    background: m.unlocked ? 'rgba(195,242,255,0.25)' : 'rgba(255,255,255,0.06)',
                    border: `2px solid ${m.unlocked ? meta.color : '#4b3f61'}`,
                    fontSize: 11,
                    fontWeight: 900,
                  }}
                >
                  {m.unlocked ? (m.eyeVariant === 'round' ? 'OO' : m.eyeVariant === 'sleepy' ? '--' : '★★') : '🔒'}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span>{m.name}</span>
                    {m.unlocked && (
                      <span
                        className="fam-badge"
                        style={{ background: meta.color, fontSize: 9, padding: '0 4px' }}
                      >
                        {meta.badge}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 10, opacity: 0.85 }}>
                    {m.unlocked ? (
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleMemberRole(m.id);
                        }}
                        style={{ textDecoration: 'underline' }}
                      >
                        {m.role === 'front' ? '前排坦' : '後排攻'}
                      </span>
                    ) : (
                      `第${m.unlockStage}關`
                    )}
                  </div>
                  {elemCounts.length > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 3,
                        marginTop: 2,
                      }}
                    >
                      {elemCounts.map(([fam, cnt]) => {
                        const fm = FAMILY_META[fam];
                        const isPrimary = fam === elem;
                        return (
                          <span
                            key={fam}
                            style={{
                              fontSize: 8.5,
                              lineHeight: '12px',
                              fontWeight: isPrimary ? 900 : 700,
                              padding: '0 3px',
                              borderRadius: 4,
                              color: fm.color,
                              border: `1px solid ${fm.color}${isPrimary ? '' : '80'}`,
                              background: isPrimary ? `${fm.color}26` : 'transparent',
                            }}
                            title={`${fm.name}：${cnt} 件${isPrimary ? '（主屬性）' : ''}`}
                          >
                            {fm.badge}
                            {cnt}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
          </div>
        </div>

        {/* BOTTOM: Tabbed management panel */}
        <section className="bottom-panel">
          <CodeTag file="src/ui/App.tsx" label="下方頁籤列" />
          <nav className="tab-bar tab-bar-4">
            <button
              type="button"
              className={`tab-btn ${tab === 'mutation' ? 'active' : ''}`}
              onClick={() => setTab('mutation')}
            >
              <Dna size={15} />
              <span>突變</span>
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'equip' ? 'active' : ''}`}
              onClick={() => setTab('equip')}
            >
              <Sword size={15} />
              <span>裝備 ({save.inventory.length})</span>
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'fusion' ? 'active' : ''}`}
              onClick={() => setTab('fusion')}
            >
              <FlaskConical size={15} />
              <span>融合 ({save.unlockedHybrids.length}/10)</span>
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'codex' ? 'active' : ''}`}
              onClick={() => setTab('codex')}
            >
              <BookOpen size={15} />
              <span>
                圖鑑 ({save.discoveredGenes.length}/{GENE_DEFS.length})
              </span>
            </button>
          </nav>

          <div className="tab-content">
            {tab === 'mutation' && (
              <div className="mutation-tab">
                <CodeTag file="src/ui/App.tsx" label="突變頁籤" />
                <div className="stat-summary">
                  <span>攻 {computed.stats.atk}</span>
                  <span>血 {computed.stats.hp}</span>
                  <span>防 {computed.stats.def}</span>
                  <span>速 {computed.stats.spd}</span>
                  <span>暴 {Math.round(computed.stats.crit * 100)}%</span>
                  <span>DPS {computed.dps}</span>
                </div>

                {SLOT_ORDER.map((slot) => {
                  const active = activeMember.mutations[slot];
                  const def = getGeneDef(active.geneId);
                  const fam = FAMILY_META[def.family];
                  const upgradeCost = active.tier === 1 ? 15 : 40;
                  const canUpgrade = active.tier < 3 && save.dna >= upgradeCost;
                  const isLocked = activeMember.lockedGeneSlots.includes(slot);

                  return (
                    <div
                      key={slot}
                      className={`gene-slot-card ${isLocked ? 'locked-slot' : ''}`}
                      style={{ borderLeftColor: fam.color }}
                    >
                      <div className="gene-slot-head">
                        <span className="slot-pill">{SLOT_LABEL[slot]}</span>
                        <span className="fam-badge" style={{ background: fam.color }}>
                          {fam.badge}
                        </span>
                        <span className="gene-name">{def.name}</span>
                        <span className="tier-badge">T{active.tier}</span>
                        <button
                          type="button"
                          className={`lock-icon-btn ${isLocked ? 'on' : ''}`}
                          onClick={() => toggleGeneSlotLock(slot)}
                          aria-label={isLocked ? '解鎖槽位' : '鎖定槽位'}
                          title={isLocked ? '已鎖定保護' : '點擊鎖定'}
                        >
                          {isLocked ? <Lock size={13} /> : <Unlock size={13} />}
                        </button>
                      </div>
                      <div className="gene-slot-sub">{def.description}</div>
                      {def.overridesEquipVisual && (
                        <div className="override-note">
                          <Shield size={11} /> {def.overrideReason}
                        </div>
                      )}
                      <div className="gene-slot-foot">
                        <span className="gene-stats">{formatStatsShort(def.stats)}</span>
                        {active.tier < 3 ? (
                          <button
                            type="button"
                            className={`btn-mini ${canUpgrade ? 'dna' : 'disabled'}`}
                            disabled={!canUpgrade}
                            onClick={() => upgradeActiveGene(slot)}
                          >
                            <Sparkles size={11} /> 進化 ({upgradeCost} DNA)
                          </button>
                        ) : (
                          <span className="max-badge">已滿階 MAX</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === 'equip' && (
              <div className="equip-tab">
                <CodeTag file="src/ui/App.tsx" label="裝備頁籤" />
                <div className="paperdoll-box">
                  <div className="equip-summary-box">
                    <div className="equip-summary-head">
                      <span>裝備總戰力</span>
                      <strong className="equip-summary-power">
                        +{equipSummary.power.toLocaleString()}
                      </strong>
                    </div>
                    <div className="equip-summary-stats">
                      <span className="equip-stat-chip atk">攻 +{equipSummary.atk}</span>
                      <span className="equip-stat-chip def">防 +{equipSummary.def}</span>
                      <span className="equip-stat-chip fx">效果 {equipSummary.effectsText}</span>
                    </div>
                  </div>
                  <div className="equipped-slots">
                    {EQUIP_SLOT_ORDER.map((eqSlot) => {
                      const eq = activeMember.equipped[eqSlot];
                      const slotLv = activeMember.equipSlotLevels[eqSlot] ?? 1;
                      const slotMultPct = Math.round((getSlotUpgradeMult(slotLv) - 1) * 100);
                      const cost1 = getSlotUpgradeBulkCost(slotLv, 1);
                      const cost10 = getSlotUpgradeBulkCost(slotLv, 10);
                      const hidden = appearance.hiddenEquips.find((h) => h.slot === eqSlot);
                      return (
                        <div key={eqSlot} className="eq-slot-card">
                          <div className="eq-slot-row">
                            <span className="slot-pill">
                              {EQUIP_LABEL[eqSlot]} Lv.{slotLv}
                            </span>
                            <span className="slot-mult-chip">+{slotMultPct}%</span>
                            <div className="slot-up-btns">
                              <button
                                type="button"
                                className={`btn-xs ${save.gold >= cost1 ? 'gold' : 'disabled'}`}
                                disabled={save.gold < cost1}
                                onClick={() => upgradeEquipSlot(eqSlot, 1)}
                                title={`消耗 ${cost1} 金幣`}
                              >
                                <ArrowUpCircle size={11} /> +1 ({cost1})
                              </button>
                              <button
                                type="button"
                                className={`btn-xs ${save.gold >= cost10 ? 'gold' : 'disabled'}`}
                                disabled={save.gold < cost10}
                                onClick={() => upgradeEquipSlot(eqSlot, 10)}
                                title={`消耗 ${cost10} 金幣`}
                              >
                                +10
                              </button>
                            </div>
                          </div>
                          {eq ? (
                            <div className="eq-slot-meta">
                              <span style={{ color: RARITY_COLOR[eq.rarity], fontWeight: 700 }}>
                                {eq.name}
                              </span>
                              <span className="eq-slot-stats">{formatStatsShort(eq.stats)}</span>
                              {hidden && (
                                <span className="hidden-chip">外觀被基因覆蓋（強化與屬性生效）</span>
                              )}
                            </div>
                          ) : (
                            <span className="eq-empty">尚未裝備（強化等級會保留）</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="inv-header">
                  <span>背包戰利品 ({save.inventory.length}/36)</span>
                  <button
                    type="button"
                    className="btn-mini danger"
                    onClick={salvageAllWeaker}
                    disabled={save.inventory.length === 0}
                  >
                    一鍵分解較弱
                  </button>
                </div>

                {save.inventory.length === 0 ? (
                  <div className="empty-box">打怪會自動掉落各種怪裝備，繼續放置吧～</div>
                ) : (
                  <div className="inv-list">{save.inventory.map(renderEquipItemCard)}</div>
                )}
              </div>
            )}

            {tab === 'fusion' && (
              <div className="fusion-tab">
                <CodeTag file="src/ui/App.tsx" label="融合頁籤" />
                <div className="fusion-header-box">
                  <div className="fusion-title">交叉混種色盤（全屬性 +5%）</div>
                  <div className="fusion-sub">
                    門檻：兩族皆擁有至少 1 個 <strong>T2+</strong> 基因。目前已符合資格族群：
                  </div>
                  <div className="eligible-row">
                    {eligibleFamilies.length === 0 ? (
                      <span className="synergy-empty">尚未有 T2 以上基因（打 BOSS 或花 DNA 進化）</span>
                    ) : (
                      eligibleFamilies.map((f) => (
                        <span
                          key={f}
                          className="synergy-chip"
                          style={{ borderColor: FAMILY_META[f].color, color: FAMILY_META[f].color }}
                        >
                          {FAMILY_META[f].name} ✓
                        </span>
                      ))
                    )}
                    {activeMember.activeHybridPaletteId && (
                      <button
                        type="button"
                        className="btn-xs"
                        onClick={() => selectHybridPalette(null)}
                      >
                        恢復原透明體
                      </button>
                    )}
                  </div>
                </div>

                <div className="fusion-grid">
                  {HYBRID_PALETTES.map((hyb) => {
                    const unlocked = save.unlockedHybrids.includes(hyb.id);
                    const active = activeMember.activeHybridPaletteId === hyb.id;
                    const readyFam =
                      eligibleFamilies.includes(hyb.families[0]) &&
                      eligibleFamilies.includes(hyb.families[1]);
                    const canAfford = save.gold >= hyb.goldCost && save.dna >= hyb.dnaCost;

                    return (
                      <div
                        key={hyb.id}
                        className={`fusion-card ${unlocked ? 'unlocked' : ''} ${active ? 'active' : ''}`}
                        style={{ borderColor: unlocked ? hyb.palette.accent : undefined }}
                      >
                        <div className="fusion-preview">
                          <CreaturePreview
                            mutations={activeMember.mutations}
                            equipped={activeMember.equipped}
                            activeHybridPaletteId={hyb.id}
                            equipSlotLevels={activeMember.equipSlotLevels}
                            eyeVariant={activeMember.eyeVariant}
                            size={68}
                          />
                        </div>
                        <div className="fusion-meta">
                          <div className="fusion-name">{hyb.name}</div>
                          <div className="fusion-fams">
                            {FAMILY_META[hyb.families[0]].name} × {FAMILY_META[hyb.families[1]].name}
                          </div>
                          <div className="fusion-desc">{hyb.desc}</div>
                          <div className="fusion-foot">
                            {unlocked ? (
                              <button
                                type="button"
                                className={`btn-mini ${active ? 'gold-outline' : 'primary'}`}
                                onClick={() => selectHybridPalette(active ? null : hyb.id)}
                              >
                                {active ? '套用中（點取消）' : '套用此色盤'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                className={`btn-mini ${readyFam && canAfford ? 'dna' : 'disabled'}`}
                                disabled={!readyFam || !canAfford}
                                onClick={() => fuseHybridPalette(hyb.id)}
                              >
                                {readyFam
                                  ? `融合 ${hyb.goldCost}金+${hyb.dnaCost}DNA`
                                  : '需雙族 T2+'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'codex' && (
              <div className="codex-tab">
                <CodeTag file="src/ui/App.tsx" label="圖鑑頁籤" />
                <div className="codex-actions">
                  <button type="button" className="btn-mini primary" onClick={handleExportCard}>
                    <Download size={13} /> 匯出怪物卡 PNG
                  </button>
                  <button
                    type="button"
                    className="btn-mini danger"
                    onClick={() => {
                      if (window.confirm('確定要重置整隻怪寶與進度嗎？')) {
                        void resetSave();
                      }
                    }}
                  >
                    <RotateCcw size={13} /> 重置存檔
                  </button>
                </div>

                <div className="fam-filter">
                  {(['all', ...NON_STARTER_ELEMENTS, 'starter'] as const).map(
                    (f) => (
                      <button
                        key={f}
                        type="button"
                        className={`filter-chip ${codexFamily === f ? 'active' : ''}`}
                        onClick={() => setCodexFamily(f)}
                      >
                        {f === 'all' ? '全部' : FAMILY_META[f].name}
                      </button>
                    ),
                  )}
                </div>

                <div className="codex-grid">
                  {filteredCodex.map((gene) => {
                    const owned = save.geneCollection[gene.id];
                    const isEquipped = activeMember.mutations[gene.slot].geneId === gene.id;
                    const fam = FAMILY_META[gene.family];
                    return (
                      <button
                        key={gene.id}
                        type="button"
                        className={`codex-card ${owned ? 'owned' : 'locked'} ${isEquipped ? 'equipped' : ''}`}
                        disabled={!owned}
                        onClick={() => equipGeneFromCollection(gene.id)}
                        style={{ borderColor: owned ? fam.color : undefined }}
                      >
                        <div className="codex-card-top">
                          <span className="fam-badge" style={{ background: owned ? fam.color : '#444' }}>
                            {fam.badge}
                          </span>
                          <span className="slot-pill">{SLOT_LABEL[gene.slot]}</span>
                          {owned && <span className="tier-badge">T{owned.tier}</span>}
                        </div>
                        <div className="codex-name">{owned ? gene.name : '？？？未吞噬'}</div>
                        <div className="codex-hint">
                          {isEquipped ? '目前裝配中' : owned ? '點擊裝回此部位' : '擊敗對應 BOSS 獲取'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        <DevourModal />
        <OfflineModal />
        {showMobileAdminWarn && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div className="modal-title">
                <Monitor size={20} />
                <span>請改用電腦瀏覽器操作</span>
              </div>
              <p className="modal-sub">
                後台管理與錨點預覽器需要滿版桌面畫面（寬度 ≥ 1024px 且使用滑鼠指標），手機瀏覽器無法切換進入。
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setShowMobileAdminWarn(false)}
              >
                知道了
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
