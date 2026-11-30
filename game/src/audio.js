// Tiny synthesised sound effects: no audio files, no network. Every sound
// is a short oscillator blip, and nothing plays until the player has pressed
// a key or clicked (the browser's autoplay rule).

let audio = null;
let muted = false;

function ensureAudio() {
  if (audio) return audio;
  try {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    audio = new Ctor();
  } catch {
    audio = null;
  }
  return audio;
}

function blip(frequency, seconds, type, volume, slideTo) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx || ctx.state === 'suspended') return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  } catch {
    // Sound is garnish: a failure here must never break the game.
  }
}

export const SOUNDS = {
  chop() { blip(180, 0.09, 'square', 0.12, 90); },
  gather() { blip(660, 0.1, 'sine', 0.14, 990); },
  eat() { blip(520, 0.12, 'sine', 0.14, 340); },
  build() { blip(392, 0.16, 'triangle', 0.16, 784); },
  hurt() { blip(140, 0.22, 'sawtooth', 0.16, 60); },
  wolf() { blip(90, 0.4, 'sawtooth', 0.1, 55); },
  slain() { blip(300, 0.2, 'triangle', 0.14, 120); },
  win() { blip(523, 0.18, 'triangle', 0.15, 784); blip(659, 0.3, 'triangle', 0.15, 988); },
  dawn() { blip(440, 0.25, 'sine', 0.1, 660); },
};

export function toggleMute() {
  muted = !muted;
  return muted;
}

/** Call from the first key or click so later sounds are allowed to play. */
export function unlockAudio() {
  const ctx = ensureAudio();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}
