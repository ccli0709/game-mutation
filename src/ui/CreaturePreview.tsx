import { useEffect, useRef } from 'react';
import type {
  EquipSlotLevels,
  EquippedGear,
  EyeVariant,
  MutationLoadout,
} from '../core/schemas.ts';
import { getCreatureSprite } from '../renderer/creatureCache.ts';

interface CreaturePreviewProps {
  mutations: MutationLoadout;
  equipped?: EquippedGear;
  activeHybridPaletteId?: string | null;
  equipSlotLevels?: EquipSlotLevels;
  eyeVariant?: EyeVariant;
  translucentBody?: boolean;
  size?: number;
  flipX?: boolean;
  className?: string;
}

export function CreaturePreview({
  mutations,
  equipped,
  activeHybridPaletteId = null,
  equipSlotLevels,
  eyeVariant = 'round',
  translucentBody = true,
  size = 84,
  flipX = false,
  className,
}: CreaturePreviewProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { canvas: sprite } = getCreatureSprite(
      mutations,
      equipped,
      flipX,
      activeHybridPaletteId,
      equipSlotLevels,
      eyeVariant,
      translucentBody,
    );
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sprite, 0, 0, canvas.width, canvas.height);
  }, [
    mutations,
    equipped,
    flipX,
    activeHybridPaletteId,
    equipSlotLevels,
    eyeVariant,
    translucentBody,
  ]);

  return (
    <canvas
      ref={ref}
      width={192}
      height={192}
      className={className}
      style={{
        width: size,
        height: size,
        display: 'block',
      }}
    />
  );
}
