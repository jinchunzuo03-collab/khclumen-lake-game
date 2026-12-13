// Moonpool sound: every noise is synthesised, no audio files ship.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, filterFreq, gain = 0.1, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  cast() { noise(0.32, 1400, 0.07); tone(520, 0.3, 'sine', 0.03, 180); },
  plop() { tone(340, 0.16, 'sine', 0.14, 90); noise(0.12, 700, 0.08); },
  nibble() { tone(880, 0.07, 'triangle', 0.05); },
  bite() { tone(1175, 0.14, 'triangle', 0.16); tone(1568, 0.2, 'triangle', 0.14, null, 0.09); },
  hook() { noise(0.18, 2200, 0.1); tone(660, 0.16, 'triangle', 0.1, 990); },
  reelTick() { tone(1900, 0.03, 'square', 0.018); },
  splash() { noise(0.28, 900, 0.12); },
  snap() { noise(0.1, 3200, 0.16); tone(220, 0.3, 'sawtooth', 0.05, 70); },
  escape() { tone(440, 0.35, 'sine', 0.09, 196); },
  catchJingle(rarity) {
    const base = 523 + rarity * 40;
    [0, 4, 7, 12].forEach((step, i) =>
      tone(base * Math.pow(2, step / 12), 0.34, 'triangle', 0.11, null, i * 0.11));
  },
  coin() { tone(1568, 0.1, 'square', 0.05); tone(2093, 0.22, 'square', 0.05, null, 0.08); },
  buy() { sfx.coin(); tone(784, 0.2, 'triangle', 0.09, null, 0.05); },
  denied() { tone(196, 0.18, 'square', 0.06); },
  dayEnd() { [392, 330, 262].forEach((f, i) => tone(f, 0.5, 'sine', 0.1, null, i * 0.22)); },
};
