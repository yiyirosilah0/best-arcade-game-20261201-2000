// Every sound is synthesized with WebAudio: no audio files, no network. The context is made
// on the first user gesture (browsers block sound before one); in screenshot mode nothing ever
// creates it, so the staged frames stay silent and deterministic.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx !== null) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  /** A short oscillator blip that slides from `fromHz` to `toHz`. */
  function blip(fromHz, toHz, seconds, type, gainValue, when = 0) {
    const ac = ensure();
    if (ac === null || muted) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fromHz, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), t0 + seconds);
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  /** A filtered noise burst, for explosions and hits. */
  function noise(seconds, gainValue, cutoffHz, when = 0) {
    const ac = ensure();
    if (ac === null || muted) return;
    const t0 = ac.currentTime + when;
    const length = Math.max(1, Math.floor(ac.sampleRate * seconds));
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoffHz;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t0);
  }

  return {
    /** Call from any user gesture so later sounds are allowed to play. */
    unlock() {
      ensure();
    },
    setMuted(value) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      blip(920, 380, 0.07, 'square', 0.05);
    },
    explosion() {
      noise(0.28, 0.22, 900);
      blip(160, 40, 0.3, 'sine', 0.2);
    },
    pickup() {
      blip(660, 660, 0.07, 'sine', 0.12);
      blip(990, 990, 0.09, 'sine', 0.12, 0.07);
    },
    powerup() {
      blip(523, 523, 0.08, 'triangle', 0.12);
      blip(659, 659, 0.08, 'triangle', 0.12, 0.08);
      blip(784, 784, 0.12, 'triangle', 0.12, 0.16);
    },
    hit() {
      noise(0.2, 0.25, 500);
      blip(220, 55, 0.25, 'sawtooth', 0.16);
    },
    wave() {
      blip(392, 392, 0.1, 'triangle', 0.12);
      blip(523, 523, 0.1, 'triangle', 0.12, 0.1);
      blip(659, 659, 0.16, 'triangle', 0.12, 0.2);
    },
    gameover() {
      blip(330, 330, 0.18, 'triangle', 0.14);
      blip(262, 262, 0.18, 'triangle', 0.14, 0.18);
      blip(196, 130, 0.4, 'triangle', 0.14, 0.36);
    },
  };
}
