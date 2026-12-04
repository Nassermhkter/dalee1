import { NotificationTone } from '../types/daleel.ts';

let sharedAudioCtx: AudioContext | null = null;
let unlockBound = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function initSoundUnlockListener() {
  if (typeof window === 'undefined' || unlockBound) return;
  unlockBound = true;
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

export function isSoundMutedLocally(mode: 'customer' | 'admin'): boolean {
  try {
    return localStorage.getItem(`daleel_sound_muted_${mode}`) === 'true';
  } catch {
    return false;
  }
}

export function setSoundMutedLocally(mode: 'customer' | 'admin', muted: boolean) {
  try {
    localStorage.setItem(`daleel_sound_muted_${mode}`, muted ? 'true' : 'false');
  } catch {
    // ignore storage restriction
  }
}

export function playNotificationSound(tone: NotificationTone = 'chime'): boolean {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const playNote = (freq: number, startOffset: number, duration: number, volume: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = tone === 'bell' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);

      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(volume, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (tone === 'bell') {
      playNote(784, 0, 0.25, 0.2);
      playNote(1046.5, 0.14, 0.38, 0.18);
    } else if (tone === 'soft') {
      playNote(523.25, 0, 0.22, 0.14);
      playNote(659.25, 0.12, 0.28, 0.14);
    } else {
      playNote(659.25, 0, 0.18, 0.18);
      playNote(880, 0.11, 0.22, 0.18);
      playNote(1174.66, 0.22, 0.3, 0.14);
    }
    return true;
  } catch {
    return false;
  }
}
