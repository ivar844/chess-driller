let kidsAudioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  try {
    if (!kidsAudioCtx) {
      kidsAudioCtx = new AudioContext();
    }
    if (kidsAudioCtx.state === 'suspended') {
      void kidsAudioCtx.resume();
    }
    return kidsAudioCtx;
  } catch {
    return null;
  }
}

function note(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.11,
  endFreq?: number,
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export type KidsSoundKind = 'move' | 'capture' | 'star' | 'win' | 'oops' | 'chest';

export function playKidsSound(kind: KidsSoundKind, muted = false): void {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;

  switch (kind) {
    case 'move':
      note(ctx, 290, 0, 0.07, 'triangle', 0.09, 200);
      break;
    case 'capture':
      note(ctx, 240, 0, 0.08, 'triangle', 0.11, 420);
      note(ctx, 480, 0.04, 0.08, 'sine', 0.08, 360);
      break;
    case 'star':
      note(ctx, 523.25, 0, 0.12, 'sine', 0.11);
      note(ctx, 659.25, 0.07, 0.12, 'sine', 0.11);
      note(ctx, 783.99, 0.14, 0.18, 'sine', 0.12);
      break;
    case 'win':
      note(ctx, 523.25, 0, 0.12, 'triangle', 0.11);
      note(ctx, 659.25, 0.1, 0.12, 'triangle', 0.11);
      note(ctx, 783.99, 0.2, 0.14, 'triangle', 0.11);
      note(ctx, 1046.5, 0.32, 0.32, 'sine', 0.13);
      break;
    case 'chest':
      note(ctx, 523.25, 0, 0.1, 'sine', 0.12);
      note(ctx, 659.25, 0.09, 0.1, 'sine', 0.12);
      note(ctx, 783.99, 0.18, 0.1, 'sine', 0.12);
      note(ctx, 1046.5, 0.27, 0.15, 'sine', 0.13);
      note(ctx, 1318.5, 0.4, 0.35, 'triangle', 0.13);
      break;
    case 'oops':
      // Playful cartoon boing — gentle, never harsh
      note(ctx, 290, 0, 0.13, 'sine', 0.09, 175);
      note(ctx, 210, 0.11, 0.14, 'sine', 0.07, 150);
      break;
  }
}
