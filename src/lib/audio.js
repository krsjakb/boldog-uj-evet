// All sound is synthesised here: a music box, bells, fireworks and one very loud surprise.
const MELODY = [ // Auld Lang Syne (traditional): [semitones from F4, beats]
  [-5, 1], [0, 1.5], [0, 0.5], [0, 1], [4, 1], [2, 1.5], [0, 0.5], [2, 1], [4, 1], [0, 1.5], [0, 0.5], [4, 1], [7, 1], [9, 3],
  [9, 1], [7, 1.5], [4, 0.5], [4, 1], [0, 1], [2, 1.5], [0, 0.5], [2, 1], [4, 0.5], [2, 0.5], [0, 1.5], [-3, 0.5], [-3, 1], [-5, 1], [0, 3],
];
const F4 = 349.23, hz = (n) => F4 * Math.pow(2, n / 12);

export function createAudio() {
  let ctx = null, master, music, effects, wet, noise, timer = null, note = 0, nextAt = 0, tempo = 96, muted = false;

  function build() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    ctx = new Ctx();
    const limiter = ctx.createDynamicsCompressor();
    Object.assign(limiter.threshold, { value: -8 }); limiter.ratio.value = 16; limiter.attack.value = 0.001; limiter.release.value = 0.12;
    master = gain(muted ? 0 : 0.95); master.connect(limiter); limiter.connect(ctx.destination);
    music = gain(0.3); effects = gain(0.75); music.connect(master); effects.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const room = ctx.createConvolver(), ir = ctx.createBuffer(2, ctx.sampleRate * 2.4, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); }
    room.buffer = ir; wet = gain(0.34); wet.connect(room); room.connect(master);
    music.connect(wet); effects.connect(wet);
    return true;
  }
  const gain = (value) => { const g = ctx.createGain(); g.gain.value = value; return g; };
  function envelope(at, peak, attack, decay) {
    const g = gain(0); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    return g;
  }
  function tone(type, f, at, dur, out) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); o.connect(out); o.start(at); o.stop(at + dur); return o; }
  function hiss(at, dur, filter, f, q, out) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; b.type = filter; b.frequency.setValueAtTime(f, at); b.Q.value = q;
    s.connect(b); b.connect(out); s.start(at, Math.random()); s.stop(at + dur); return b.frequency;
  }

  function pluck(f, at, level = 0.5) {
    [[2, 1, 1.5], [4.01, 0.34, 0.7], [6.27, 0.16, 0.32], [1, 0.22, 1.1]].forEach(([m, k, decay]) => { const e = envelope(at, level * k, 0.003, decay); e.connect(music); tone('sine', f * m, at, decay + 0.1, e); });
  }
  function schedule() {
    while (nextAt < ctx.currentTime + 0.25) {
      const [n, beats] = MELODY[note], beat = 60 / tempo;
      pluck(hz(n), nextAt);
      if (beats >= 1) pluck(hz(n <= 0 ? -5 : 0) / 2, nextAt + 0.012, 0.2);
      nextAt += beats * beat; note = (note + 1) % MELODY.length;
      if (note === 0) nextAt += beat * 2;
    }
  }
  const safe = (fn) => (...args) => { if (ctx && ctx.state !== 'closed') fn(ctx.currentTime + 0.01, ...args); };

  const startMusic = safe((t) => { clearInterval(timer); nextAt = t + 0.1; note = 0; tempo = 96; music.gain.cancelScheduledValues(t); music.gain.setValueAtTime(0.3, t); schedule(); timer = setInterval(schedule, 90); });

  return {
    startMusic,
    ensureMusic() { if (timer === null) startMusic(); },
    // Browsers only allow sound after a tap, so this runs inside the first click.
    unlock() { if (!ctx && !build()) return; ctx.resume?.().catch(() => {}); },
    pause(hidden) { if (ctx) (hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); },
    setMuted(value) { muted = value; if (ctx) master.gain.setTargetAtTime(value ? 0 : 0.95, ctx.currentTime, 0.03); },
    hushMusic: safe((t, seconds) => { music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(0.09, t, seconds / 3); tempo = 66; }),
    stopMusic: safe((t) => { clearInterval(timer); timer = null; music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(0, t, 0.04); }),
    whoosh: safe((t) => { const e = envelope(t, 0.32, 0.5, 1.7); e.connect(effects); hiss(t, 2.4, 'bandpass', 500, 1.4, e).exponentialRampToValueAtTime(3400, t + 1.8); }),
    tick: safe((t) => { const e = envelope(t, 0.4, 0.002, 0.14); e.connect(effects); tone('triangle', 880, t, 0.2, e); tone('sine', 1760, t, 0.2, e); }),
    bell: safe((t) => { [[1, 0.5, 4], [2, 0.32, 3], [2.4, 0.22, 2.4], [3, 0.16, 1.8], [4.5, 0.09, 1.1], [0.5, 0.3, 4.4]].forEach(([m, k, d]) => { const e = envelope(t, k * 0.6, 0.004, d); e.connect(effects); tone('sine', 262 * m, t, d + 0.1, e); }); }),
    boom: safe((t) => {
      const k = 0.16 + Math.random() * 0.16, e = envelope(t, k, 0.004, 0.75); e.connect(effects); hiss(t, 0.9, 'lowpass', 520, 0.6, e).exponentialRampToValueAtTime(90, t + 0.7);
      if (Math.random() < 0.55) for (let i = 0; i < 14; i++) { const c = t + 0.3 + Math.random() * 0.9, g = envelope(c, 0.05 * Math.random() + 0.01, 0.001, 0.035); g.connect(effects); hiss(c, 0.06, 'highpass', 3600, 0.7, g); }
    }),
    puff: safe((t) => { const e = envelope(t, 0.2, 0.02, 0.35); e.connect(effects); hiss(t, 0.5, 'bandpass', 900, 0.8, e); }),
    scream: safe((t) => {
      const D = 1.45, out = gain(0.5), shape = ctx.createWaveShaper(), rough = gain(0.62), curve = new Float32Array(513).map((_, i) => Math.tanh((i / 256 - 1) * 3.4));
      shape.curve = curve; shape.connect(rough); rough.connect(out); out.connect(master); out.connect(wet);
      out.gain.setValueAtTime(0.5, t + D - 0.06); out.gain.linearRampToValueAtTime(0.0001, t + D);
      const am = ctx.createOscillator(), amDepth = gain(0.38); am.type = 'square'; am.frequency.setValueAtTime(58, t); am.frequency.linearRampToValueAtTime(88, t + D); am.connect(amDepth); amDepth.connect(rough.gain); am.start(t); am.stop(t + D);
      const formants = [[950, 3, 0.9], [1700, 4, 0.8], [3100, 5, 0.75]].map(([f, q, k]) => { const b = ctx.createBiquadFilter(), g = gain(k); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; b.connect(g); g.connect(shape); return b; });
      [430, 452, 641, 873].forEach((f, i) => {
        const o = ctx.createOscillator(), wob = ctx.createOscillator(), depth = gain(f * 0.05); o.type = 'sawtooth';
        o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.35, t + 0.17); o.frequency.linearRampToValueAtTime(f * 2.05, t + 0.8); o.frequency.exponentialRampToValueAtTime(f * 1.35, t + D);
        wob.frequency.value = 19 + i * 5; wob.connect(depth); depth.connect(o.frequency); formants.forEach((b) => o.connect(b)); o.start(t); wob.start(t); o.stop(t + D); wob.stop(t + D);
      });
      const breath = gain(0.75); breath.connect(shape); hiss(t, D, 'bandpass', 2100, 0.8, breath);
      [1244, 1318, 1397, 1480].forEach((f) => { const e = envelope(t, 0.13, 0.004, 1.2); e.connect(out); tone('sawtooth', f, t, D, e).frequency.linearRampToValueAtTime(f * 1.07, t + D); });
      const thud = envelope(t, 1.1, 0.003, 0.7); thud.connect(out); tone('sine', 105, t, 0.8, thud).frequency.exponentialRampToValueAtTime(34, t + 0.5);
    }),
  };
}
