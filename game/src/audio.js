// Charge Pass — every sound is synthesized with WebAudio: no audio files,
// no network. A kick thump, a referee's whistle, a crowd swell on goals,
// and a short horn at full time. Silent when there is no AudioContext.
let ctx = null;
let crowdGain = null;

export function unlockAudio() {
  try {
    if (typeof AudioContext === 'undefined') return;
    if (!ctx) {
      ctx = new AudioContext();
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.0;
      crowdGain.connect(ctx.destination);
      startCrowdBed();
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch (err) {
    ctx = null;
  }
}

function startCrowdBed() {
  if (!ctx) return;
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * 0.5;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.value = 0.012;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(crowdGain);
  src.start();
}

export function playKick() {
  if (!ctx) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.1);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.13);
  } catch (err) { /* silent */ }
}

export function playWhistle(blasts) {
  if (!ctx) return;
  try {
    for (let b = 0; b < blasts; b += 1) {
      const t = ctx.currentTime + b * 0.28;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, t);
      osc.frequency.linearRampToValueAtTime(2150, t + 0.2);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    }
  } catch (err) { /* silent */ }
}

export function playCheer(intensity) {
  if (!ctx || !crowdGain) return;
  try {
    const t = ctx.currentTime;
    crowdGain.gain.cancelScheduledValues(t);
    crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
    crowdGain.gain.linearRampToValueAtTime(0.25 * intensity, t + 0.15);
    crowdGain.gain.exponentialRampToValueAtTime(0.02, t + 2.2);
  } catch (err) { /* silent */ }
}

export function playHorn() {
  if (!ctx) return;
  try {
    const t = ctx.currentTime;
    [220, 277, 330].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.08, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.95);
    });
  } catch (err) { /* silent */ }
}
