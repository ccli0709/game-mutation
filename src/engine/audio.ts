// Zero-asset Web Audio API synthesizer + optional phone haptics

let ctx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
const lastPlayedAt = new Map<string, number>();

export interface AudioPrefs {
  soundEnabled: boolean;
  vibrateEnabled: boolean;
}

const prefs: AudioPrefs = {
  soundEnabled: true,
  vibrateEnabled: true,
};

export function setAudioPrefs(next: Partial<AudioPrefs>): void {
  if (typeof next.soundEnabled === 'boolean') prefs.soundEnabled = next.soundEnabled;
  if (typeof next.vibrateEnabled === 'boolean') prefs.vibrateEnabled = next.vibrateEnabled;
}

export function unlockAudio(): void {
  if (typeof window === 'undefined') return;
  if (!ctx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      ctx = new AudioCtx();
    } catch {
      return;
    }
  }
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

function canPlay(key: string, minIntervalMs: number): boolean {
  if (!prefs.soundEnabled || !ctx || ctx.state !== 'running') return false;
  const now = performance.now();
  const prev = lastPlayedAt.get(key) ?? 0;
  if (now - prev < minIntervalMs) return false;
  lastPlayedAt.set(key, now);
  return true;
}

function getNoiseBuffer(): AudioBuffer | null {
  if (!ctx) return null;
  if (noiseBuffer) return noiseBuffer;
  const len = Math.floor(ctx.sampleRate * 0.12);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buf;
  return buf;
}

function jitter(base: number, pct = 0.08): number {
  return base * (1 + (Math.random() * 2 - 1) * pct);
}

export function triggerVibrate(pattern: number | number[]): void {
  if (!prefs.vibrateEnabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore silently on unsupported devices
    }
  }
}

/** Cute squishy normal attack "puiu" */
export function playAttack(): void {
  if (!canPlay('attack', 120) || !ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(jitter(260), now);
  osc.frequency.exponentialRampToValueAtTime(jitter(92), now + 0.065);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.075);
}

/** Crisp double-blip + noise burst crit "crunch" */
export function playCrit(): void {
  if (!canPlay('crit', 100) || !ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(jitter(520), now);
  osc.frequency.setValueAtTime(jitter(880), now + 0.032);
  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.1);

  const nb = getNoiseBuffer();
  if (nb) {
    const src = ctx.createBufferSource();
    src.buffer = nb;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.045, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    src.connect(nGain);
    nGain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.065);
  }

  triggerVibrate(18);
}

/** Boss devour / mutation / hybrid evolution arpeggio */
export function playTransform(): void {
  if (!canPlay('transform', 140) || !ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const start = now + i * 0.055;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.09, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.19);
  });
  triggerVibrate([30, 40, 60]);
}

/** Bright chime for slot upgrade / equip drop */
export function playUpgrade(): void {
  if (!canPlay('upgrade', 90) || !ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(880, now);
  osc.frequency.setValueAtTime(1318.5, now + 0.045);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.15);
  triggerVibrate(12);
}

/** Light loot drop sparkle */
export function playDrop(): void {
  if (!canPlay('drop', 180) || !ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(jitter(1046.5, 0.04), now);
  osc.frequency.exponentialRampToValueAtTime(1568, now + 0.09);
  gain.gain.setValueAtTime(0.05, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.13);
}
