import { EyeOff, Shirt } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { FAMILY_META } from '../core/genes.ts';
import type { EquippedGear } from '../core/schemas.ts';
import { getStageTheme } from '../engine/enemies.ts';
import { getCreatureSprite } from '../renderer/creatureCache.ts';
import { getActiveMember, useGameStore } from '../store/gameStore.ts';
import { CodeTag } from './CodeTag.tsx';

const EMPTY_GEAR: EquippedGear = {
  weapon: null,
  armor: null,
  relic: null,
  hat: null,
  cape: null,
  shoes: null,
};

interface PixelParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
}

interface PopRing {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  maxRadius: number;
}

function spawnSpritePixelBurst(
  sprite: HTMLCanvasElement,
  cx: number,
  groundY: number,
  drawSize: number,
): PixelParticle[] {
  const sampleGrid = 14;
  const off = document.createElement('canvas');
  off.width = sampleGrid;
  off.height = sampleGrid;
  const octx = off.getContext('2d');
  if (!octx) return [];

  octx.drawImage(sprite, 0, 0, sampleGrid, sampleGrid);
  const data = octx.getImageData(0, 0, sampleGrid, sampleGrid).data;
  const cellPx = drawSize / sampleGrid;
  const particles: PixelParticle[] = [];

  for (let gy = 0; gy < sampleGrid; gy += 1) {
    for (let gx = 0; gx < sampleGrid; gx += 1) {
      const idx = (gy * sampleGrid + gx) * 4;
      const a = data[idx + 3];
      if (a < 140) continue;

      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      const px = cx - drawSize / 2 + (gx + 0.5) * cellPx;
      const py = groundY - drawSize + 8 + (gy + 0.5) * cellPx;
      const dx = px - cx;
      const dy = py - (groundY - drawSize * 0.45);
      const dist = Math.max(8, Math.hypot(dx, dy));
      const speed = 110 + Math.random() * 190;

      particles.push({
        x: px,
        y: py,
        vx: (dx / dist) * speed + (Math.random() - 0.5) * 90,
        vy: (dy / dist) * speed - 95 - Math.random() * 110,
        size: cellPx * (0.78 + Math.random() * 0.45),
        color: `rgb(${r},${g},${b})`,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 14,
        life: 0.56 + Math.random() * 0.24,
        maxLife: 0.56 + Math.random() * 0.24,
      });
    }
  }
  return particles;
}

export function BattleStage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const save = useGameStore((s) => s.save);
  const enemy = useGameStore((s) => s.enemy);
  const memberHp = useGameStore((s) => s.memberHp);
  const memberMaxHp = useGameStore((s) => s.memberMaxHp);
  const lastBanner = useGameStore((s) => s.lastBanner);
  const toggleShowEquipVisual = useGameStore((s) => s.toggleShowEquipVisual);
  const theme = getStageTheme(save.stage);
  const activeMember = getActiveMember(save);
  const activeHp = memberHp[activeMember.id] ?? 0;
  const activeMaxHp = memberMaxHp[activeMember.id] ?? 1;

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastBurstId = 0;
    let particles: PixelParticle[] = [];
    let popRings: PopRing[] = [];

    const frame = (now: number) => {
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;

      const store = useGameStore.getState();
      store.tick(dt);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const t = now / 1000;
          const st = useGameStore.getState();
          const curTheme = getStageTheme(st.save.stage);
          const ev = st.events;

          ctx.save();
          // Subtle hit/transform screen shake
          if (ev.screenShake > 0.01) {
            const amp = ev.screenShake * 6;
            ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
          }

          // Sky gradient
          const sky = ctx.createLinearGradient(0, 0, 0, h * 0.78);
          sky.addColorStop(0, curTheme.skyTop);
          sky.addColorStop(1, curTheme.skyBottom);
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, w, h);

          // Pop-art rotating sunburst rays!
          ctx.save();
          ctx.translate(w * 0.5, h * 0.58);
          ctx.rotate(t * 0.08);
          for (let i = 0; i < 16; i += 1) {
            ctx.rotate(Math.PI / 8);
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0)';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(-28, -w);
            ctx.lineTo(28, -w);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          // Subtle comic halftone dot strip across upper sky
          ctx.fillStyle = 'rgba(28, 18, 41, 0.08)';
          for (let y = 10; y < h * 0.52; y += 14) {
            for (let x = 8; x < w; x += 14) {
              const r = Math.max(0.8, 2.2 - (y / (h * 0.52)) * 1.6);
              ctx.beginPath();
              ctx.arc(x + ((y / 14) % 2) * 7, y, r, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Decorative drifting candy puffs
          for (let i = 0; i < 5; i += 1) {
            const bx = ((i * 92 + t * (9 + i * 2.5)) % (w + 70)) - 35;
            const by = 32 + (i % 3) * 28 + Math.sin(t * 1.5 + i) * 5;
            ctx.fillStyle = 'rgba(255,253,247,0.72)';
            ctx.strokeStyle = '#1c1229';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(bx, by, 10 + (i % 2) * 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          // Rolling hills silhouette with bold comic ink line
          ctx.fillStyle = 'rgba(28,18,41,0.12)';
          ctx.beginPath();
          ctx.moveTo(0, h * 0.74);
          for (let x = 0; x <= w; x += 24) {
            ctx.lineTo(x, h * 0.68 + Math.sin(x * 0.025 + st.save.stage) * 11);
          }
          ctx.lineTo(w, h);
          ctx.lineTo(0, h);
          ctx.closePath();
          ctx.fill();

          // Ground strip with bold comic border
          ctx.fillStyle = curTheme.ground;
          ctx.fillRect(0, h * 0.74, w, h * 0.26);
          ctx.fillStyle = curTheme.groundTop;
          ctx.fillRect(0, h * 0.74, w, 10);
          ctx.fillStyle = '#1c1229';
          ctx.fillRect(0, h * 0.74, w, 3);

          // Ground sticker dashes
          for (let i = 0; i < 7; i += 1) {
            const gx = (i * 64 + 14) % w;
            const gy = h * 0.82 + (i % 2) * 14;
            ctx.fillStyle = `${curTheme.accent}`;
            ctx.strokeStyle = '#1c1229';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(gx, gy, 16, 6, 3);
            ctx.fill();
            ctx.stroke();
          }

          const groundY = h * 0.76;
          const basePSize = Math.round(Math.min(w * 0.42, h * 0.56));
          const unlockedSquad = st.save.squad.filter((m) => m.unlocked);
          const pSize = unlockedSquad.length === 1 ? basePSize : Math.round(basePSize * (unlockedSquad.length === 2 ? 0.8 : 0.7));

          // Triangle / front-back formation positions
          const getSlotPos = (idx: number, role: 'front' | 'back') => {
            if (unlockedSquad.length === 1) return { x: w * 0.27, y: groundY };
            if (unlockedSquad.length === 2) {
              return role === 'front' || idx === 0
                ? { x: w * 0.34, y: groundY + 4 }
                : { x: w * 0.16, y: groundY - 10 };
            }
            if (idx === 0) return { x: w * 0.36, y: groundY + 6 };
            if (idx === 1) return { x: w * 0.18, y: groundY - 18 };
            return { x: w * 0.14, y: groundY + 12 };
          };

          const { canvas: eSprite } = getCreatureSprite(
            st.enemy.mutations,
            EMPTY_GEAR,
            true,
            null,
            undefined,
            'round',
            false,
          );

          // Draw unlocked slimes back-to-front
          const orderedSquad = [...unlockedSquad].sort((a, b) => (a.role === 'back' ? -1 : 1) - (b.role === 'back' ? -1 : 1));
          for (const member of orderedSquad) {
            const origIdx = unlockedSquad.findIndex((m) => m.id === member.id);
            const pos = getSlotPos(origIdx, member.role);
            const isEditing = member.id === st.save.activeMemberId;
            const hpVal = st.memberHp[member.id] ?? 0;
            const maxVal = Math.max(1, st.memberMaxHp[member.id] ?? 1);
            const isDown = hpVal <= 0;
            const bob = Math.sin(t * 5.2 + origIdx * 1.4) * 4;
            const squashX = 1 + Math.sin(t * 5.2 + origIdx * 1.4) * 0.03 + ev.playerLunge * 0.12;
            const squashY = 1 - Math.sin(t * 5.2 + origIdx * 1.4) * 0.03 - ev.playerLunge * 0.07;
            const mx = pos.x + (isDown ? 0 : Math.sin(ev.playerLunge * Math.PI) * (member.role === 'front' ? 28 : 16));
            const my = pos.y;

            const { canvas: mSprite, appearance: mApp } = getCreatureSprite(
              member.mutations,
              st.save.showEquipVisual ? member.equipped : EMPTY_GEAR,
              false,
              member.activeHybridPaletteId,
              member.equipSlotLevels,
              member.eyeVariant,
              true,
            );

            // Ground shadow
            ctx.fillStyle = 'rgba(20, 8, 36, 0.28)';
            ctx.beginPath();
            ctx.ellipse(mx, my + 2, pSize * 0.34, 8, 0, 0, Math.PI * 2);
            ctx.fill();

            // Active editing highlight ring
            if (isEditing) {
              ctx.strokeStyle = 'rgba(255, 226, 106, 0.92)';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.ellipse(mx, my + 2, pSize * 0.44 + Math.sin(t * 5) * 2, 11, 0, 0, Math.PI * 2);
              ctx.stroke();
            }

            // Synergy aura ring
            if (mApp.auraColors.length > 0 && !isDown) {
              ctx.strokeStyle = `${mApp.auraColors[0]}aa`;
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.ellipse(mx, my + 2, pSize * 0.38, 9, 0, 0, Math.PI * 2);
              ctx.stroke();
            }

            // Transform flash on active member
            if (isEditing && ev.transformFlash > 0.02) {
              const rad = (1 - ev.transformFlash) * pSize * 0.85 + 14;
              ctx.strokeStyle = `rgba(255, 240, 100, ${ev.transformFlash})`;
              ctx.lineWidth = 5 * ev.transformFlash;
              ctx.beginPath();
              ctx.arc(mx, my - pSize * 0.45, rad, 0, Math.PI * 2);
              ctx.stroke();
            }

            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.globalAlpha = isDown ? 0.35 : 1;
            ctx.translate(mx, my + (isDown ? 0 : bob));
            ctx.scale(squashX, isDown ? 0.55 : squashY);
            if (mApp.chimeraGlitch && Math.sin(t * 19 + origIdx) > 0.88) {
              ctx.globalAlpha = 0.5;
              ctx.drawImage(mSprite, -pSize / 2 - 3, -pSize + 8, pSize, pSize);
              ctx.drawImage(mSprite, -pSize / 2 + 3, -pSize + 8, pSize, pSize);
              ctx.globalAlpha = isDown ? 0.35 : 1;
            }
            if (ev.playerHurt > 0.3 && member.role === 'front') {
              ctx.filter = 'brightness(1.7) saturate(0.5)';
            } else if (isEditing && ev.transformFlash > 0.4) {
              ctx.filter = 'brightness(1.5)';
            }
            ctx.drawImage(mSprite, -pSize / 2, -pSize + 8, pSize, pSize);
            ctx.filter = 'none';
            ctx.restore();

            // Mini HP bar when squad > 1
            if (unlockedSquad.length > 1) {
              const bw = 40;
              const bx = mx - bw / 2;
              const by = my + 9;
              ctx.fillStyle = 'rgba(20, 8, 36, 0.72)';
              ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
              ctx.fillStyle = isDown ? '#8a8298' : '#52e698';
              ctx.fillRect(bx, by, Math.round(bw * Math.max(0, Math.min(1, hpVal / maxVal))), 4);
            }

            // Orbiting floating eyes
            if (mApp.floatingEyes > 0 && !isDown) {
              const eyeCount = Math.min(3, mApp.floatingEyes);
              for (let i = 0; i < eyeCount; i += 1) {
                const ang = t * 2.4 + origIdx + (i * Math.PI * 2) / eyeCount;
                const ex = mx + Math.cos(ang) * (pSize * 0.4);
                const ey = my - pSize * 0.48 + Math.sin(ang * 1.4) * 12;
                ctx.fillStyle = '#9bff3b';
                ctx.beginPath();
                ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#120821';
                ctx.beginPath();
                ctx.arc(ex + 1, ey, 2.2, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }

          // ENEMY transform & animation (slides in smoothly from the right!)
          const isBoss = st.enemy.isBoss;
          const eSize = Math.round(pSize * (isBoss ? 1.24 : 0.92));
          const eBob = Math.sin(t * 4.4 + 1.5) * (isBoss ? 6 : 4);
          const enterT = Math.max(0, Math.min(1, ev.enemyEnter));
          const easeOut = 1 - Math.pow(1 - enterT, 3);
          const baseEX = w * 0.74;
          const eX = baseEX + w * 0.44 * enterT - Math.sin(ev.enemyLunge * Math.PI) * 32;
          const enterAlpha = enterT > 0.7 ? (1 - enterT) / 0.3 : 1;
          const enterScaleX = 1 + Math.sin(easeOut * Math.PI) * 0.08 * (enterT > 0 ? 1 : 0);
          const enterScaleY = 1 - Math.sin(easeOut * Math.PI) * 0.06 * (enterT > 0 ? 1 : 0);

          // Spawn pixel-shatter particles whenever a new enemy defeat occurs
          if (ev.deathBurst && ev.deathBurst.id !== lastBurstId) {
            lastBurstId = ev.deathBurst.id;
            const { canvas: deadSprite } = getCreatureSprite(
              ev.deathBurst.mutations,
              {
                weapon: null,
                armor: null,
                relic: null,
                hat: null,
                cape: null,
                shoes: null,
              },
              true,
            );
            const deadSize = Math.round(pSize * (ev.deathBurst.isBoss ? 1.24 : 0.92));
            particles = particles.concat(
              spawnSpritePixelBurst(deadSprite, baseEX, groundY, deadSize),
            );
            popRings.push({
              x: baseEX,
              y: groundY - deadSize * 0.44,
              life: 0.38,
              maxLife: 0.38,
              maxRadius: deadSize * 0.85,
            });
            if (particles.length > 320) {
              particles = particles.slice(particles.length - 320);
            }
          }

          // Enemy shadow
          ctx.save();
          ctx.globalAlpha = enterAlpha;
          ctx.fillStyle = 'rgba(20, 8, 36, 0.32)';
          ctx.beginPath();
          ctx.ellipse(eX, groundY + 2, eSize * 0.35, 9, 0, 0, Math.PI * 2);
          ctx.fill();

          if (isBoss) {
            ctx.strokeStyle = 'rgba(255, 82, 130, 0.85)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.ellipse(eX, groundY + 2, eSize * 0.46 + Math.sin(t * 5) * 4, 14, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.save();
          ctx.imageSmoothingEnabled = true;
          ctx.translate(eX, groundY + eBob);
          ctx.scale(enterScaleX, enterScaleY);
          if (ev.enemyHurt > 0.25) {
            ctx.filter = 'brightness(2.1)';
          }
          ctx.drawImage(eSprite, -eSize / 2, -eSize + 8, eSize, eSize);
          ctx.filter = 'none';
          ctx.restore();
          ctx.restore();

          // Update & draw expanding defeat pop rings
          for (let i = popRings.length - 1; i >= 0; i -= 1) {
            const ring = popRings[i];
            ring.life -= dt;
            if (ring.life <= 0) {
              popRings.splice(i, 1);
              continue;
            }
            const progress = 1 - ring.life / ring.maxLife;
            ctx.save();
            ctx.globalAlpha = (1 - progress) * 0.85;
            ctx.strokeStyle = '#fffdf7';
            ctx.lineWidth = 5 * (1 - progress);
            ctx.beginPath();
            ctx.arc(ring.x, ring.y, 14 + ring.maxRadius * progress, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Update & draw pixel-burst shatter particles fading out!
          for (let i = particles.length - 1; i >= 0; i -= 1) {
            const pt = particles[i];
            pt.life -= dt;
            if (pt.life <= 0) {
              particles.splice(i, 1);
              continue;
            }
            pt.vy += 460 * dt;
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.rot += pt.vrot * dt;

            const ratio = pt.life / pt.maxLife;
            const s = pt.size * (0.4 + 0.6 * ratio);
            ctx.save();
            ctx.globalAlpha = Math.max(0, ratio);
            ctx.translate(pt.x, pt.y);
            ctx.rotate(pt.rot);
            ctx.fillStyle = pt.color;
            ctx.fillRect(-s / 2, -s / 2, s, s);
            ctx.strokeStyle = 'rgba(28, 18, 41, 0.55)';
            ctx.lineWidth = 1;
            ctx.strokeRect(-s / 2, -s / 2, s, s);
            ctx.restore();
          }

          // Floating comic pop damage/loot texts
          ctx.textAlign = 'center';
          for (const ft of ev.floatingTexts) {
            ctx.save();
            ctx.globalAlpha = Math.min(1, ft.ttl * 1.6);
            ctx.translate(ft.x * w, ft.y * h);
            ctx.rotate(ft.isCrit ? -0.11 : 0.04);
            ctx.font = ft.isCrit ? '900 24px system-ui, sans-serif' : '900 17px system-ui, sans-serif';
            ctx.strokeStyle = '#1c1229';
            ctx.lineWidth = 5;
            ctx.lineJoin = 'round';
            ctx.strokeText(ft.text, 0, 0);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, 0, 0);
            ctx.restore();
          }

          ctx.restore();
        }
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const pRatio = Math.max(0, Math.min(1, activeHp / Math.max(1, activeMaxHp)));
  const eRatio = Math.max(0, Math.min(1, enemy.hp / Math.max(1, enemy.maxHp)));
  const shieldRatio = enemy.maxShield > 0 ? Math.max(0, Math.min(1, enemy.shield / enemy.maxShield)) : 0;
  const enemyElemMeta = FAMILY_META[enemy.shieldElement ?? enemy.family];

  return (
    <div className="battle-stage">
      <div style={{ position: 'absolute', top: 34, left: 8, zIndex: 25 }}>
        <CodeTag file="src/ui/BattleStage.tsx" label="戰鬥舞台" />
      </div>
      <canvas ref={canvasRef} width={420} height={260} className="battle-canvas" />

      <div className="stage-top-pill">
        <span className="stage-name">{theme.name}</span>
        <span className="stage-num">
          {save.stage}-{save.wave}
        </span>
      </div>

      <button
        type="button"
        className={`stage-equip-toggle ${save.showEquipVisual ? 'on' : 'off'}`}
        onClick={toggleShowEquipVisual}
        aria-label={save.showEquipVisual ? '隱藏裝備外觀' : '顯示裝備外觀'}
        title={save.showEquipVisual ? '點擊隱藏裝備外觀（屬性保留）' : '點擊顯示裝備外觀'}
      >
        {save.showEquipVisual ? <Shirt size={13} /> : <EyeOff size={13} />}
        <span>{save.showEquipVisual ? '裝備開' : '裝備關'}</span>
      </button>

      {lastBanner && <div className="stage-banner">{lastBanner}</div>}

      <div className="stage-hp-overlay">
        <div className="hp-box">
          <div className="hp-label">
            <span>Lv.{save.level} {activeMember.name}</span>
            <span>
              {Math.ceil(activeHp)}/{Math.ceil(activeMaxHp)}
            </span>
          </div>
          <div className="hp-track">
            <div className="hp-fill player" style={{ width: `${pRatio * 100}%` }} />
          </div>
        </div>

        <div className="hp-box right">
          <div className="hp-label">
            <span className={enemy.isBoss ? 'boss-name' : ''}>
              <span
                className="fam-badge"
                style={{
                  background: enemyElemMeta.color,
                  fontSize: 9,
                  padding: '0 4px',
                  marginRight: 4,
                }}
              >
                {enemyElemMeta.badge}
              </span>
              {enemy.name}
            </span>
            <span>
              {Math.ceil(enemy.hp)}/{Math.ceil(enemy.maxHp)}
            </span>
          </div>
          <div className="hp-track">
            <div className={`hp-fill ${enemy.isBoss ? 'boss' : 'enemy'}`} style={{ width: `${eRatio * 100}%` }} />
          </div>
          {enemy.maxShield > 0 && enemy.shield > 0 && (
            <div className="hp-track" style={{ marginTop: 2, height: 5 }}>
              <div
                className="hp-fill"
                style={{ width: `${shieldRatio * 100}%`, background: enemyElemMeta.color }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
