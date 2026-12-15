import { Dna, Sparkles } from 'lucide-react';
import { FAMILY_META, getGeneDef } from '../core/genes.ts';
import type { DevourChoice, MutationLoadout } from '../core/schemas.ts';
import { getActiveMember, useGameStore } from '../store/gameStore.ts';
import { CodeTag } from './CodeTag.tsx';
import { CreaturePreview } from './CreaturePreview.tsx';

export function DevourModal() {
  const choices = useGameStore((s) => s.pendingDevour);
  const save = useGameStore((s) => s.save);
  const selectDevourChoice = useGameStore((s) => s.selectDevourChoice);
  const skipDevour = useGameStore((s) => s.skipDevour);

  if (!choices) return null;
  const active = getActiveMember(save);

  const slotLabel: Record<string, string> = {
    head: '頭部',
    torso: '軀幹',
    arms: '手臂',
    legs: '雙腿',
    back: '背部',
    tail: '尾巴',
    skin: '表皮',
  };

  const handlePreview = (choice: DevourChoice): MutationLoadout => {
    const gene = getGeneDef(choice.geneId);
    return {
      ...active.mutations,
      [gene.slot]: {
        geneId: gene.id,
        tier: choice.nextTier,
        xp: 0,
        seed: choice.seed,
      },
    };
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card devour-modal">
        <CodeTag file="src/ui/DevourModal.tsx" label="BOSS吞噬彈窗" />
        <div className="modal-title">
          <Dna size={20} />
          <span>BOSS 基因吞噬！（裝給「{active.name}」／全隊共享庫）</span>
        </div>
        <p className="modal-sub">下方為吞噬後的即時外觀預覽，重複基因直接升階！</p>

        <div className="devour-grid">
          {choices.map((choice) => {
            const gene = getGeneDef(choice.geneId);
            const fam = FAMILY_META[gene.family];
            const isSlotLocked = active.lockedGeneSlots.includes(gene.slot);
            const previewMut = handlePreview(choice);
            return (
              <button
                key={choice.id}
                type="button"
                className="devour-option"
                onClick={() => selectDevourChoice(choice)}
                style={{ borderColor: fam.color }}
              >
                <div className="devour-preview-wrap">
                  <CreaturePreview
                    mutations={previewMut}
                    equipped={active.equipped}
                    activeHybridPaletteId={active.activeHybridPaletteId}
                    equipSlotLevels={active.equipSlotLevels}
                    eyeVariant={active.eyeVariant}
                    size={76}
                  />
                  {choice.isUpgrade && (
                    <span className="upgrade-chip">
                      <Sparkles size={11} /> 進化 T{choice.nextTier}
                    </span>
                  )}
                </div>
                <div className="devour-info">
                  <div className="devour-name-row">
                    <span className="fam-badge" style={{ background: fam.color }}>
                      {fam.badge}
                    </span>
                    <span className="devour-gene-name">{gene.name}</span>
                  </div>
                  <div className="devour-slot-row">
                    部位：{slotLabel[gene.slot] ?? gene.slot} · T{choice.nextTier}
                    {isSlotLocked && (
                      <span style={{ color: '#ffd43b', marginLeft: 6 }}>🔒 僅收進共享庫</span>
                    )}
                  </div>
                  <div className="devour-desc">{gene.description}</div>
                </div>
              </button>
            );
          })}
        </div>

        <button type="button" className="btn-ghost" onClick={skipDevour}>
          先不吞噬，直接分解成 +12 DNA
        </button>
      </div>
    </div>
  );
}
