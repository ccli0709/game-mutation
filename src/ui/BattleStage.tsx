import { EyeOff, Shirt } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { EquippedGear } from '../core/schemas.ts';
import { getStageTheme } from '../engine/enemies.ts';
import { getCreatureSprite } from '../renderer/creatureCache.ts';
import { useGameStore } from '../store/gameStore.ts';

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
  const playerHp = useGameStore((s) => s.playerHp);
  const playerMaxHp = useGameStore((s) => s.playerMaxHp);
  const lastBanner = useGameStore((s) => s.lastBanner);
  const toggleShowEquipVisual = useGameStore((s) => s.toggleShowEquipVisual);
  const theme = getStageTheme(save.stage);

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

          // Prepare sprites (respect showEquipVisual toggle without affecting stats!)
          const { canvas: pSprite, appearance: pApp } = getCreatureSprite(
            st.save.mutations,
            st.save.showEquipVisual ? st.save.equipped : EMPTY_GEAR,
            false,
            st.save.activeHybridPaletteId,
            st.save.equipSlotLevels,
          );
          const { canvas: eSprite } = getCreatureSprite(
            st.enemy.mutations,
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

          const groundY = h * 0.76;

          // PLAYER transform & animation
          const pSize = Math.round(Math.min(w * 0.42, h * 0.56));
          const pBob = Math.sin(t * 5.2) * 4;
          const pSquashX = 1 + Math.sin(t * 5.2) * 0.03 + ev.playerLunge * 0.14;
          const pSquashY = 1 - Math.sin(t * 5.2) * 0.03 - ev.playerLunge * 0.08;
          const pX = w * 0.27 + Math.sin(ev.playerLunge * Math.PI) * 34;

          // Player shadow
          ctx.fillStyle = 'rgba(20, 8, 36, 0.32)';
          ctx.beginPath();
          ctx.ellipse(pX, groundY + 2, pSize * 0.34, 9, 0, 0, Math.PI * 2);
          ctx.fill();

          // Synergy aura rings under player
          if (pApp.auraColors.length > 0) {
            pApp.auraColors.slice(0, 2).forEach((color, idx) => {
              const pulse = 1 + Math.sin(t * 4 + idx * 2) * 0.08;
              ctx.strokeStyle = `${color}cc`;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.ellipse(
                pX,
                groundY + 2,
                pSize * (0.38 + idx * 0.09) * pulse,
                11 + idx * 3,
                0,
                0,
                Math.PI * 2,
              );
              ctx.stroke();
            });
          }

          // Equipment slot milestone glow ring (Lv.10 blue / Lv.25 gold / Lv.50 rainbow)
          if (pApp.equipGlowColor) {
            const gRad = pSize * (0.46 + Math.sin(t * 6) * 0.03);
            ctx.save();
            ctx.strokeStyle = `${pApp.equipGlowColor}aa`;
            ctx.lineWidth = 4;
            ctx.setLineDash([8, 6]);
            ctx.beginPath();
            ctx.arc(pX, groundY - pSize * 0.44, gRad, t * 1.4, t * 1.4 + Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Hybrid palette sparkles!
          if (pApp.hybridActive) {
            for (let i = 0; i < 6; i += 1) {
              const a = t * 1.8 + (i * Math.PI * 2) / 6;
              const sx = pX + Math.cos(a) * (pSize * 0.44);
              const sy = groundY - pSize * 0.44 + Math.sin(a * 1.7) * (pSize * 0.3);
              ctx.fillStyle = i % 2 === 0 ? pApp.palette.accent : '#ffffff';
              ctx.fillRect(sx - 2, sy - 2, 4, 4);
            }
          }

          // Transform burst ring when mutating or equipping!
          if (ev.transformFlash > 0.02) {
            const rad = (1 - ev.transformFlash) * pSize * 0.85 + 16;
            ctx.strokeStyle = `rgba(255, 240, 100, ${ev.transformFlash})`;
            ctx.lineWidth = 6 * ev.transformFlash;
            ctx.beginPath();
            ctx.arc(pX, groundY - pSize * 0.45, rad, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Draw player sprite (smooth die-cut vinyl sticker!)
          ctx.save();
          ctx.imageSmoothingEnabled = true;
          ctx.translate(pX, groundY + pBob);
          ctx.scale(pSquashX, pSquashY);
          // Chimera RGB glitch jitter
          if (pApp.chimeraGlitch && Math.sin(t * 19) > 0.86) {
            ctx.globalAlpha = 0.55;
            ctx.drawImage(pSprite, -pSize / 2 - 4, -pSize + 8, pSize, pSize);
            ctx.drawImage(pSprite, -pSize / 2 + 4, -pSize + 8, pSize, pSize);
            ctx.globalAlpha = 1;
          }
          if (ev.playerHurt > 0.3) {
            ctx.filter = 'brightness(1.8) saturate(0.4)';
          } else if (ev.transformFlash > 0.4) {
            ctx.filter = 'brightness(1.6)';
          }
          ctx.drawImage(pSprite, -pSize / 2, -pSize + 8, pSize, pSize);
          ctx.filter = 'none';
          ctx.restore();

          // Orbiting floating void/chimera eyes!
          if (pApp.floatingEyes > 0) {
            for (let i = 0; i < Math.min(4, pApp.floatingEyes); i += 1) {
              const ang = t * 2.4 + (i * Math.PI * 2) / Math.min(4, pApp.floatingEyes);
              const ex = pX + Math.cos(ang) * (pSize * 0.42);
              const ey = groundY - pSize * 0.5 + Math.sin(ang * 1.4) * 18;
              ctx.fillStyle = '#9bff3b';
              ctx.beginPath();
              ctx.arc(ex, ey, 5.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#120821';
              ctx.beginPath();
              ctx.arc(ex + 1, ey, 2.8, 0, Math.PI * 2);
              ctx.fill();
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

  const pRatio = Math.max(0, Math.min(1, playerHp / Math.max(1, playerMaxHp)));
  const eRatio = Math.max(0, Math.min(1, enemy.hp / Math.max(1, enemy.maxHp)));

  return (
    <div className="battle-stage">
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
            <span>Lv.{save.level} 怪寶</span>
            <span>
              {Math.ceil(playerHp)}/{Math.ceil(playerMaxHp)}
            </span>
          </div>
          <div className="hp-track">
            <div className="hp-fill player" style={{ width: `${pRatio * 100}%` }} />
          </div>
        </div>

        <div className="hp-box right">
          <div className="hp-label">
            <span className={enemy.isBoss ? 'boss-name' : ''}>{enemy.name}</span>
            <span>
              {Math.ceil(enemy.hp)}/{Math.ceil(enemy.maxHp)}
            </span>
          </div>
          <div className="hp-track">
            <div className={`hp-fill ${enemy.isBoss ? 'boss' : 'enemy'}`} style={{ width: `${eRatio * 100}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}
