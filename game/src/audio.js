// Sound, synthesized with WebAudio (no files): blips, hits, misses, heals, relay chimes, fanfares; M toggles mute (remembered).

const MUTE_KEY = 'relay-rangers.muted';

export function createAudio() {
  let ctx = null;
  let muted = false;
  try {
    muted = window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    muted = false;
  }

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, start, dur, type = 'square', gain = 0.08, slideTo = null) {
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + start;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(start, dur, gain = 0.12, freq = 900) {
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + start;
    const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t0);
  }

  const SOUNDS = {
    select: () => tone(660, 0, 0.06, 'square', 0.05),
    cursor: () => tone(520, 0, 0.03, 'square', 0.025),
    move: () => { tone(330, 0, 0.07, 'triangle', 0.08); tone(440, 0.07, 0.07, 'triangle', 0.08); },
    hit: () => { noise(0, 0.18, 0.2, 1400); tone(140, 0, 0.18, 'sawtooth', 0.09, 60); },
    crit: () => { noise(0, 0.25, 0.25, 2400); tone(880, 0, 0.12, 'square', 0.08, 1320); },
    miss: () => { noise(0, 0.22, 0.08, 500); tone(500, 0, 0.18, 'sine', 0.05, 250); },
    heal: () => [523, 659, 784].forEach((f, i) => tone(f, i * 0.07, 0.12, 'triangle', 0.08)),
    guard: () => { tone(220, 0, 0.15, 'square', 0.06); tone(330, 0.05, 0.2, 'triangle', 0.06); },
    relay: () => [784, 988, 1175].forEach((f, i) => tone(f, i * 0.05, 0.1, 'sine', 0.07)),
    ko: () => { noise(0, 0.35, 0.22, 700); tone(200, 0, 0.35, 'sawtooth', 0.08, 50); },
    enemy: () => tone(180, 0, 0.08, 'square', 0.05),
    victory: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.2, 'square', 0.07)),
    defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.18, 0.3, 'triangle', 0.08)),
    error: () => tone(120, 0, 0.12, 'square', 0.05),
  };

  return {
    play(name) {
      if (muted || !SOUNDS[name]) return;
      try {
        SOUNDS[name]();
      } catch {
        // Audio can be blocked before the first gesture: the game stays silent rather than failing.
      }
    },
    toggleMute() {
      muted = !muted;
      try {
        window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
      } catch {
        // Storage off: the setting lasts this visit only.
      }
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
