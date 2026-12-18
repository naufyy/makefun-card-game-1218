// Tiny WebAudio synth: paper slides, drum hits, chimes. No audio files.
let ctx = null;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.08, delay = 0) {
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1800;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  deal() { noiseBurst(0.09, 0.05); },
  play() { noiseBurst(0.14, 0.09); tone(520, 0.12, 'triangle', 0.06, 760); },
  hit() { tone(150, 0.22, 'sine', 0.22, 55); noiseBurst(0.16, 0.12); },
  shield() { tone(340, 0.25, 'triangle', 0.1, 520); tone(680, 0.3, 'sine', 0.05, null, 0.05); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.28, 'sine', 0.07, null, i * 0.09)); },
  combo() { [660, 880, 1320].forEach((f, i) => tone(f, 0.2, 'triangle', 0.09, null, i * 0.07)); },
  hurt() { tone(220, 0.3, 'sawtooth', 0.09, 110); },
  turn() { tone(440, 0.16, 'triangle', 0.07); tone(587, 0.2, 'triangle', 0.07, null, 0.1); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, null, i * 0.14)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.55, 'sine', 0.1, null, i * 0.2)); },
};
