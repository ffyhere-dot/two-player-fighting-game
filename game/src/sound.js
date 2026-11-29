// Synthesized sound effects with the Web Audio API: no audio files, no network.
// The context is created on the first user gesture (a key press or a click), so
// autoplay rules never block it; every call before that is a silent no-op.

export function createSound() {
  let context = null;

  function ensureContext() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** Unlock the audio context from a user gesture. */
  function unlock() {
    const ctx = ensureContext();
    if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(frequency, duration, type, volume, slideTo) {
    const ctx = ensureContext();
    if (ctx === null) return;
    try {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
      if (slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + duration);
    } catch {
      // A closed or busy context just means silence this time.
    }
  }

  function noise(duration, volume, lowpass) {
    const ctx = ensureContext();
    if (ctx === null) return;
    try {
      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();
    } catch {
      // Silence on failure, as above.
    }
  }

  return {
    unlock,
    /** A short thump when a jab or heavy lands. */
    playHit(heavy) {
      tone(heavy ? 90 : 140, heavy ? 0.22 : 0.12, 'sine', 0.5, 45);
      noise(heavy ? 0.18 : 0.08, heavy ? 0.4 : 0.25, 900);
    },
    /** A metallic clink when a hit lands on a block. */
    playBlock() {
      tone(620, 0.09, 'square', 0.16, 420);
      noise(0.05, 0.12, 3200);
    },
    /** A whoosh when a special leaves the hand. */
    playProjectile() {
      noise(0.22, 0.3, 1400);
      tone(520, 0.18, 'sine', 0.12, 180);
    },
    /** A low boom for a knockout. */
    playKo() {
      tone(70, 0.5, 'sine', 0.6, 30);
      noise(0.45, 0.5, 500);
    },
    /** A rising blip for the round bell. */
    playBell() {
      tone(880, 0.12, 'sine', 0.25);
      setTimeout(() => tone(880, 0.2, 'sine', 0.25), 130);
    },
    /** A soft hop sound. */
    playJump() {
      tone(280, 0.1, 'sine', 0.1, 520);
    },
  };
}
