import { useEffect, useRef } from 'react';
import { getStageTheme } from '../engine/enemies.ts';
import { getCreatureSprite } from '../renderer/creatureCache.ts';
import { useGameStore } from '../store/gameStore.ts';

export function BattleStage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const save = useGameStore((s) => s.save);
  const enemy = useGameStore((s) => s.enemy);
  const playerHp = useGameStore((s) => s.playerHp);
  const playerMaxHp = useGameStore((s) => s.playerMaxHp);
  const lastBanner = useGameStore((s) => s.lastBanner);
  const theme = getStageTheme(save.stage);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();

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

          // Decorative drifting candy blobs / clouds / stars
          for (let i = 0; i < 6; i += 1) {
            const bx = ((i * 78 + t * (10 + i * 3)) % (w + 60)) - 30;
            const by = 28 + (i % 3) * 34 + Math.sin(t * 1.6 + i) * 6;
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.beginPath();
            ctx.arc(bx, by, 10 + (i % 2) * 8, 0, Math.PI * 2);
            ctx.fill();
          }

          // Rolling hills silhouette
          ctx.fillStyle = 'rgba(0,0,0,0.12)';
          ctx.beginPath();
          ctx.moveTo(0, h * 0.72);
          for (let x = 0; x <= w; x += 24) {
            ctx.lineTo(x, h * 0.67 + Math.sin(x * 0.025 + st.save.stage) * 12);
          }
          ctx.lineTo(w, h);
          ctx.lineTo(0, h);
          ctx.closePath();
          ctx.fill();

          // Ground strip
          ctx.fillStyle = curTheme.ground;
          ctx.fillRect(0, h * 0.74, w, h * 0.26);
          ctx.fillStyle = curTheme.groundTop;
          ctx.fillRect(0, h * 0.74, w, 8);

          // Ground sparkles
          for (let i = 0; i < 8; i += 1) {
            const gx = (i * 58 + 18) % w;
            const gy = h * 0.8 + (i % 2) * 16;
            ctx.fillStyle = `${curTheme.accent}66`;
            ctx.fillRect(gx, gy, 8, 4);
          }

          // Prepare sprites
          const { canvas: pSprite, appearance: pApp } = getCreatureSprite(
            st.save.mutations,
            st.save.equipped,
            false,
            st.save.activeHybridPaletteId,
            st.save.equipSlotLevels,
          );
          const { canvas: eSprite } = getCreatureSprite(
            st.enemy.mutations,
            { weapon: null, armor: null, relic: null },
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

          // Draw player sprite
          ctx.save();
          ctx.imageSmoothingEnabled = false;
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

          // ENEMY transform & animation
          const isBoss = st.enemy.isBoss;
          const eSize = Math.round(pSize * (isBoss ? 1.24 : 0.92));
          const eBob = Math.sin(t * 4.4 + 1.5) * (isBoss ? 6 : 4);
          const eX = w * 0.74 - Math.sin(ev.enemyLunge * Math.PI) * 32;

          // Enemy shadow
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
          ctx.imageSmoothingEnabled = false;
          ctx.translate(eX, groundY + eBob);
          if (ev.enemyHurt > 0.25) {
            ctx.filter = 'brightness(2.1)';
          }
          ctx.drawImage(eSprite, -eSize / 2, -eSize + 8, eSize, eSize);
          ctx.filter = 'none';
          ctx.restore();

          // Floating damage/loot texts
          ctx.textAlign = 'center';
          for (const ft of ev.floatingTexts) {
            ctx.save();
            ctx.globalAlpha = Math.min(1, ft.ttl * 1.6);
            ctx.font = ft.isCrit ? '900 22px system-ui, sans-serif' : '800 16px system-ui, sans-serif';
            ctx.strokeStyle = '#1b0e2e';
            ctx.lineWidth = 4;
            ctx.strokeText(ft.text, ft.x * w, ft.y * h);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, ft.x * w, ft.y * h);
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
