import {
  ArrowLeft,
  Dices,
  Download,
  RotateCcw,
  Save,
  Upload,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CatalogDataSchema,
  clearCatalogOverride,
  getDefaultCatalog,
  loadCatalogOverride,
  saveCatalogOverride,
  type CatalogData,
} from '../core/catalog.ts';
import { NON_STARTER_ELEMENTS } from '../core/elements.ts';
import { FAMILY_META, GENE_DEFS, createStarterLoadout } from '../core/genes.ts';
import { useGameStore } from '../store/gameStore.ts';
import { resolveAppearance } from '../core/rules.ts';
import type { GeneFamily, GeneSlot, MutationLoadout, Rarity, Stats } from '../core/schemas.ts';
import { getCreatureSprite } from '../renderer/creatureCache.ts';
import { CreaturePreview } from '../ui/CreaturePreview.tsx';
import { CodeTag } from '../ui/CodeTag.tsx';
import './admin.css';

type AdminTab = 'genes' | 'equips' | 'stages' | 'preview';

interface AdminViewProps {
  onClose: () => void;
}

const SLOTS: GeneSlot[] = ['head', 'torso', 'arms', 'legs', 'back', 'tail', 'skin'];

function randomLoadout(): MutationLoadout {
  const out = createStarterLoadout();
  for (const slot of SLOTS) {
    const pool = GENE_DEFS.filter((g) => g.slot === slot);
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? pool[0];
    out[slot] = {
      geneId: pick.id,
      tier: (1 + Math.floor(Math.random() * 3)) as 1 | 2 | 3,
      xp: 0,
      seed: Math.floor(Math.random() * 9999),
    };
  }
  return out;
}

export default function AdminView({ onClose }: AdminViewProps) {
  const showCodeHints = useGameStore((s) => s.showCodeHints);
  const toggleCodeHints = useGameStore((s) => s.toggleCodeHints);
  const [tab, setTab] = useState<AdminTab>('preview');
  const [catalog, setCatalog] = useState<CatalogData>(() => getDefaultCatalog());
  const [statusMsg, setStatusMsg] = useState<string>('已載入預設設定');
  const [famFilter, setFamFilter] = useState<GeneFamily | 'all'>('all');
  const [selectedGeneId, setSelectedGeneId] = useState<string>(GENE_DEFS[7]?.id ?? GENE_DEFS[0].id);
  const [selectedEquipId, setSelectedEquipId] = useState<string>(catalog.equips[0]?.id ?? '');
  const [previewMut, setPreviewMut] = useState<MutationLoadout>(() => randomLoadout());
  const [showSockets, setShowSockets] = useState(true);
  const socketCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void loadCatalogOverride().then((ov) => {
      if (ov) {
        setCatalog(ov);
        setStatusMsg('已載入本機 IndexedDB 覆寫資料');
      }
    });
  }, []);

  const selectedGene = catalog.genes.find((g) => g.id === selectedGeneId) ?? catalog.genes[0];
  const selectedEquip = catalog.equips.find((e) => e.id === selectedEquipId) ?? catalog.equips[0];

  const previewAppearance = useMemo(
    () =>
      resolveAppearance(previewMut, {
        weapon: null,
        armor: null,
        relic: null,
        hat: null,
        cape: null,
        shoes: null,
      }),
    [previewMut],
  );

  // Draw zoomed 64x64 sprite + socket crosshairs for anchor inspection
  useEffect(() => {
    if (tab !== 'preview') return;
    const canvas = socketCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { canvas: sprite } = getCreatureSprite(
      previewMut,
      {
        weapon: null,
        armor: null,
        relic: null,
        hat: null,
        cape: null,
        shoes: null,
      },
      false,
    );
    const scale = canvas.width / 64;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#180f2b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Pixel grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 64; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i * scale, 0);
      ctx.lineTo(i * scale, canvas.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * scale);
      ctx.lineTo(canvas.width, i * scale);
      ctx.stroke();
    }

    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sprite, 0, 0, canvas.width, canvas.height);

    if (showSockets) {
      Object.entries(catalog.sockets).forEach(([key, pt]) => {
        const sx = pt.x * scale;
        const sy = pt.y * scale;
        ctx.strokeStyle = '#ffe94f';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx - 7, sy);
        ctx.lineTo(sx + 7, sy);
        ctx.moveTo(sx, sy - 7);
        ctx.lineTo(sx, sy + 7);
        ctx.stroke();
        ctx.fillStyle = '#9bff3b';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(key, sx + 8, sy - 4);
      });
    }
  }, [tab, previewMut, catalog.sockets, showSockets]);

  const handleSaveIdb = async () => {
    await saveCatalogOverride(catalog);
    setStatusMsg('已儲存至 IndexedDB 覆寫層（Zod 驗證通過）');
  };

  const handleDevWriteback = async () => {
    try {
      const res = await fetch('/__dev/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(catalog),
      });
      const json = (await res.json()) as { ok: boolean; path?: string; error?: string };
      setStatusMsg(json.ok ? `已寫回 ${json.path}` : `寫回失敗：${json.error}`);
    } catch {
      setStatusMsg('僅限 npm run dev 開發伺服器支援直接寫回 JSON');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(catalog, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'catalog.override.json';
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('已匯出 catalog.override.json');
  };

  const handleImportJson = async (file: File) => {
    const text = await file.text();
    const raw = JSON.parse(text);
    const parsed = CatalogDataSchema.safeParse(raw);
    if (!parsed.success) {
      setStatusMsg('匯入失敗：JSON 格式不符合 CatalogData Schema');
      return;
    }
    setCatalog(parsed.data);
    await saveCatalogOverride(parsed.data);
    setStatusMsg('匯入成功並已儲存！');
  };

  const handleResetDefault = async () => {
    await clearCatalogOverride();
    setCatalog(getDefaultCatalog());
    setStatusMsg('已還原為預設 Catalog 資料');
  };

  const updateGeneStat = (key: keyof Stats, val: number) => {
    setCatalog((prev) => ({
      ...prev,
      genes: prev.genes.map((g) =>
        g.id === selectedGene.id ? { ...g, stats: { ...g.stats, [key]: val } } : g,
      ),
    }));
  };

  const updateEquipStat = (key: keyof Stats, val: number) => {
    setCatalog((prev) => ({
      ...prev,
      equips: prev.equips.map((e) =>
        e.id === selectedEquip.id ? { ...e, baseStats: { ...e.baseStats, [key]: val } } : e,
      ),
    }));
  };

  const filteredGenes = catalog.genes.filter(
    (g) => famFilter === 'all' || g.family === famFilter,
  );

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="admin-title-group">
          <button type="button" className="admin-btn" onClick={onClose}>
            <ArrowLeft size={16} /> 返回前台遊戲
          </button>
          <h1>突變小怪物｜後台管理與預覽工具（電腦版滿版）</h1>
        </div>
        <div className="admin-actions">
          <button type="button" className="admin-btn primary" onClick={() => void handleSaveIdb()}>
            <Save size={15} /> 存至本機
          </button>
          {import.meta.env.DEV && (
            <button type="button" className="admin-btn success" onClick={() => void handleDevWriteback()}>
              寫回專案 JSON
            </button>
          )}
          <button type="button" className="admin-btn" onClick={handleExportJson}>
            <Download size={15} /> 匯出
          </button>
          <button
            type="button"
            className="admin-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} /> 匯入
          </button>
          <button type="button" className="admin-btn danger" onClick={() => void handleResetDefault()}>
            <RotateCcw size={15} /> 還原預設
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportJson(file);
              e.target.value = '';
            }}
          />
        </div>
      </header>

      <div className="admin-subbar">
        <div className="admin-tabs">
          <button type="button" className={tab === 'preview' ? 'active' : ''} onClick={() => setTab('preview')}>
            錨點與外觀預覽 (?dev=1)
          </button>
          <button type="button" className={tab === 'genes' ? 'active' : ''} onClick={() => setTab('genes')}>
            基因編輯 ({catalog.genes.length})
          </button>
          <button type="button" className={tab === 'equips' ? 'active' : ''} onClick={() => setTab('equips')}>
            裝備編輯 ({catalog.equips.length})
          </button>
          <button type="button" className={tab === 'stages' ? 'active' : ''} onClick={() => setTab('stages')}>
            怪物與關卡
          </button>
        </div>
        <span className="admin-status">{statusMsg}</span>
        <div style={{ display: 'flex', gap: 6, marginLeft: 'auto', flexWrap: 'wrap' }}>
          {[19, 20, 49, 50].map((sNum) => (
            <button
              key={sNum}
              type="button"
              className="admin-chip"
              onClick={() => {
                useGameStore.getState().jumpToStage(sNum);
                setStatusMsg(`已跳至第 ${sNum} 關`);
              }}
            >
              跳第{sNum}關
            </button>
          ))}
          <button
            type="button"
            className="admin-chip active"
            onClick={() => {
              useGameStore.getState().unlockAllMembers();
              setStatusMsg('已解鎖全部 3 位史萊姆夥伴！');
            }}
          >
            解鎖全夥伴
          </button>
          <button
            type="button"
            className={`admin-chip ${showCodeHints ? 'active' : ''}`}
            onClick={() => {
              toggleCodeHints();
              setStatusMsg(!showCodeHints ? '已開啟畫面程式碼標籤（點擊可複製）' : '已關閉畫面程式碼標籤');
            }}
            title="切換顯示各畫面對應的程式碼檔案小標籤"
          >
            程式碼標籤: {showCodeHints ? '開' : '關'}
          </button>
        </div>
      </div>

      <main className="admin-main">
        <CodeTag file={`src/admin/AdminView.tsx`} label={`後台-${tab}`} />
        {tab === 'preview' && (
          <div className="admin-split">
            <section className="admin-pane admin-pane-wide">
              <div className="pane-head">
                <h2>全部基因 T1 / T2 / T3 矩陣預覽</h2>
                <div className="admin-filter-row">
                  {(['all', ...NON_STARTER_ELEMENTS, 'starter'] as const).map(
                    (f) => (
                      <button
                        key={f}
                        type="button"
                        className={`admin-chip ${famFilter === f ? 'active' : ''}`}
                        onClick={() => setFamFilter(f)}
                      >
                        {f === 'all' ? '全部' : FAMILY_META[f].name}
                      </button>
                    ),
                  )}
                </div>
              </div>
              <div className="admin-matrix">
                {filteredGenes.map((g) => (
                  <div key={g.id} className="matrix-card">
                    <div className="matrix-title">
                      <span
                        className="fam-badge"
                        style={{ background: FAMILY_META[g.family].color }}
                      >
                        {FAMILY_META[g.family].badge}
                      </span>
                      <strong>{g.name}</strong>
                      <small>({g.slot})</small>
                    </div>
                    <div className="matrix-tiers">
                      {([1, 2, 3] as const).map((tier) => {
                        const mut = createStarterLoadout();
                        mut[g.slot] = { geneId: g.id, tier, xp: 0, seed: 42 };
                        return (
                          <div key={tier} className="matrix-tier-cell">
                            <CreaturePreview mutations={mut} size={64} />
                            <span>T{tier}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="admin-pane admin-pane-side">
              <div className="pane-head">
                <h2>Socket 錨點與混種測試</h2>
                <button
                  type="button"
                  className="admin-btn primary"
                  onClick={() => setPreviewMut(randomLoadout())}
                >
                  <Dices size={15} /> 隨機混種
                </button>
              </div>
              <div className="socket-canvas-wrap">
                <canvas
                  ref={socketCanvasRef}
                  width={256}
                  height={256}
                  style={{ borderRadius: 12, border: '1px solid #4a3578' }}
                />
                <label className="admin-check">
                  <input
                    type="checkbox"
                    checked={showSockets}
                    onChange={(e) => setShowSockets(e.target.checked)}
                  />
                  顯示 Socket 錨點十字線
                </label>
              </div>

              <div className="socket-sliders">
                {Object.entries(catalog.sockets).map(([key, pt]) => (
                  <div key={key} className="socket-row">
                    <code>{key}</code>
                    <label>
                      X:{pt.x}
                      <input
                        type="range"
                        min={0}
                        max={64}
                        value={pt.x}
                        onChange={(e) =>
                          setCatalog((prev) => ({
                            ...prev,
                            sockets: {
                              ...prev.sockets,
                              [key]: { ...prev.sockets[key], x: Number(e.target.value) },
                            },
                          }))
                        }
                      />
                    </label>
                    <label>
                      Y:{pt.y}
                      <input
                        type="range"
                        min={0}
                        max={64}
                        value={pt.y}
                        onChange={(e) =>
                          setCatalog((prev) => ({
                            ...prev,
                            sockets: {
                              ...prev.sockets,
                              [key]: { ...prev.sockets[key], y: Number(e.target.value) },
                            },
                          }))
                        }
                      />
                    </label>
                  </div>
                ))}
              </div>

              <div className="zorder-box">
                <h3>Z-Order 圖層順序</h3>
                {previewAppearance.layers.map((l) => (
                  <div key={l.id} className="zorder-row">
                    <span>z:{l.zIndex}</span>
                    <code>{l.drawKind}</code>
                    <span>T{l.tier}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'genes' && (
          <div className="admin-split">
            <aside className="admin-list">
              {catalog.genes.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`admin-list-item ${g.id === selectedGene.id ? 'active' : ''}`}
                  onClick={() => setSelectedGeneId(g.id)}
                >
                  <span className="fam-badge" style={{ background: FAMILY_META[g.family].color }}>
                    {FAMILY_META[g.family].badge}
                  </span>
                  <span>{g.name}</span>
                  <small>{g.slot}</small>
                </button>
              ))}
            </aside>
            <section className="admin-form">
              <h2>編輯基因：{selectedGene.id}</h2>
              <div className="form-grid">
                <label>
                  名稱
                  <input
                    value={selectedGene.name}
                    onChange={(e) =>
                      setCatalog((prev) => ({
                        ...prev,
                        genes: prev.genes.map((g) =>
                          g.id === selectedGene.id ? { ...g, name: e.target.value } : g,
                        ),
                      }))
                    }
                  />
                </label>
                <label>
                  稀有度
                  <select
                    value={selectedGene.rarity}
                    onChange={(e) =>
                      setCatalog((prev) => ({
                        ...prev,
                        genes: prev.genes.map((g) =>
                          g.id === selectedGene.id
                            ? { ...g, rarity: e.target.value as Rarity }
                            : g,
                        ),
                      }))
                    }
                  >
                    <option value="common">common</option>
                    <option value="rare">rare</option>
                    <option value="epic">epic</option>
                    <option value="legendary">legendary</option>
                  </select>
                </label>
                <label className="full">
                  說明
                  <input
                    value={selectedGene.description}
                    onChange={(e) =>
                      setCatalog((prev) => ({
                        ...prev,
                        genes: prev.genes.map((g) =>
                          g.id === selectedGene.id ? { ...g, description: e.target.value } : g,
                        ),
                      }))
                    }
                  />
                </label>
                {(Object.keys(selectedGene.stats) as Array<keyof Stats>).map((k) => (
                  <label key={k}>
                    {k}
                    <input
                      type="number"
                      step="0.01"
                      value={selectedGene.stats[k]}
                      onChange={(e) => updateGeneStat(k, Number(e.target.value))}
                    />
                  </label>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'equips' && (
          <div className="admin-split">
            <aside className="admin-list">
              {catalog.equips.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className={`admin-list-item ${e.id === selectedEquip.id ? 'active' : ''}`}
                  onClick={() => setSelectedEquipId(e.id)}
                >
                  <span className="rarity-dot" style={{ background: e.color }} />
                  <span>{e.name}</span>
                  <small>{e.slot}</small>
                </button>
              ))}
            </aside>
            <section className="admin-form">
              <h2>編輯裝備：{selectedEquip.id}</h2>
              <div className="form-grid">
                <label>
                  名稱
                  <input
                    value={selectedEquip.name}
                    onChange={(e) =>
                      setCatalog((prev) => ({
                        ...prev,
                        equips: prev.equips.map((eq) =>
                          eq.id === selectedEquip.id ? { ...eq, name: e.target.value } : eq,
                        ),
                      }))
                    }
                  />
                </label>
                <label>
                  主色
                  <input
                    type="color"
                    value={selectedEquip.color}
                    onChange={(e) =>
                      setCatalog((prev) => ({
                        ...prev,
                        equips: prev.equips.map((eq) =>
                          eq.id === selectedEquip.id ? { ...eq, color: e.target.value } : eq,
                        ),
                      }))
                    }
                  />
                </label>
                <label>
                  強調色
                  <input
                    type="color"
                    value={selectedEquip.accent}
                    onChange={(e) =>
                      setCatalog((prev) => ({
                        ...prev,
                        equips: prev.equips.map((eq) =>
                          eq.id === selectedEquip.id ? { ...eq, accent: e.target.value } : eq,
                        ),
                      }))
                    }
                  />
                </label>
                {(Object.keys(selectedEquip.baseStats) as Array<keyof Stats>).map((k) => (
                  <label key={k}>
                    {k}
                    <input
                      type="number"
                      step="0.01"
                      value={selectedEquip.baseStats[k]}
                      onChange={(e) => updateEquipStat(k, Number(e.target.value))}
                    />
                  </label>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'stages' && (
          <section className="admin-form" style={{ maxWidth: 680 }}>
            <h2>怪物與關卡數值縮放</h2>
            <div className="form-grid">
              {(Object.keys(catalog.stageTuning) as Array<keyof CatalogData['stageTuning']>).map(
                (k) => (
                  <label key={k}>
                    {k}
                    <input
                      type="number"
                      step="0.05"
                      value={catalog.stageTuning[k]}
                      onChange={(e) =>
                        setCatalog((prev) => ({
                          ...prev,
                          stageTuning: {
                            ...prev.stageTuning,
                            [k]: Number(e.target.value),
                          },
                        }))
                      }
                    />
                  </label>
                ),
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
