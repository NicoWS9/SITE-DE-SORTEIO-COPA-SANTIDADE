// Sons sintetizados na hora, sem arquivos.
let ctx, master, noiseBuf;
export const audio = { on: true };

export function unlock() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp).connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      setSound(audio.on);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
export function setSound(on) {
  audio.on = on;
  if (ctx) master.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.03);
}
function env(peak, attack, decay, at = 0) {
  const g = ctx.createGain(), t = ctx.currentTime + at;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(master);
  return g;
}
function tone(type, f0, f1, peak, attack, decay, at = 0) {
  const o = ctx.createOscillator(), t = ctx.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + attack + decay);
  o.connect(env(peak, attack, decay, at));
  o.start(t); o.stop(t + attack + decay + 0.05);
}
function noise(type, f0, f1, q, peak, attack, decay, at = 0) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = ctx.currentTime + at;
  s.buffer = noiseBuf; s.loop = true;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + attack + decay);
  s.connect(f).connect(env(peak, attack, decay, at));
  s.start(t, Math.random()); s.stop(t + attack + decay + 0.05);
}
const safe = (fn) => (...a) => { if (ctx) fn(...a); };

export const sfx = {
  tick: safe(() => tone('triangle', 900, 600, 0.18, 0.002, 0.05)),
  clack: safe((v) => noise('bandpass', 1800 + Math.random() * 900, 900, 3, 0.05 + v * 0.2, 0.001, 0.05)),
  pop: safe(() => { tone('sine', 240, 620, 0.5, 0.004, 0.13); noise('highpass', 1500, 3000, 1, 0.14, 0.002, 0.07); }),
  whoosh: safe(() => noise('bandpass', 350, 2200, 1.2, 0.4, 0.16, 0.35)),
  heart: safe(() => { tone('sine', 78, 40, 1, 0.01, 0.2); tone('sine', 66, 36, 0.7, 0.01, 0.22, 0.2); }),
  count: safe(() => { tone('sine', 110, 48, 1, 0.005, 0.5); tone('triangle', 440, 438, 0.25, 0.005, 0.3); }),
  land: safe((i = 0) => {
    const f = [392, 440, 523, 587, 659, 784][i % 6];
    tone('triangle', f, f * 0.995, 0.3, 0.004, 0.26); tone('sine', 130, 60, 0.4, 0.003, 0.12);
  }),
  reveal: safe((big) => {
    tone('sine', 130, 36, 1, 0.004, 0.6);
    noise('highpass', 5000, 2500, 0.5, 0.25, 0.003, 0.9);
    [261.6, 329.6, 392, 523.3].forEach((f, i) => tone('sawtooth', f, f * 1.001, big ? 0.11 : 0.06, 0.02, big ? 1.3 : 0.5, i * 0.03));
    if (big) noise('bandpass', 800, 1250, 0.7, 0.5, 0.35, 2.2);
  }),
  finale: safe(() => {
    [[392, 0], [392, 0.16], [392, 0.32], [523.3, 0.48], [659.3, 0.48], [784, 0.48]].forEach(([f, at]) =>
      tone('sawtooth', f, f * 1.001, 0.13, 0.015, at < 0.4 ? 0.14 : 1.6, at));
    noise('bandpass', 750, 1300, 0.6, 0.7, 0.6, 3.6, 0.4);
  }),
  /** Rufar de tambores; devolve a função que para. */
  roll(seconds) {
    if (!ctx) return () => {};
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), am = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = noiseBuf; s.loop = true;
    f.type = 'lowpass'; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(1100, t + seconds);
    lfo.type = 'triangle'; lfo.frequency.setValueAtTime(15, t); lfo.frequency.linearRampToValueAtTime(25, t + seconds);
    am.gain.value = 0.5; depth.gain.value = 0.5; lfo.connect(depth).connect(am.gain);
    g.gain.setValueAtTime(0.1, t); g.gain.linearRampToValueAtTime(0.8, t + seconds);
    s.connect(f).connect(am).connect(g).connect(master);
    s.start(); lfo.start();
    return () => {
      const n = ctx.currentTime;
      g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, 0.03);
      s.stop(n + 0.3); lfo.stop(n + 0.3);
    };
  },
};
