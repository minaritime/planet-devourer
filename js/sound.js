/** 소리 파일 없이 그때그때 만들어 낸다 */
export function createSound() {
  let ctx = null;
  let master = null;
  let muted = false;
  let drone = null;
  let lastEat = 0;

  const ready = () => ctx && ctx.state === 'running' && !muted;
  function tone(freq, dur, { type = 'sine', gain = 0.2, to = freq, delay = 0 } = {}) {
    if (!ready()) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const a = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.02, dur / 4));
    a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(a).connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function noise(dur, { gain = 0.2, from = 800, to = 200, q = 1 } = {}) {
    if (!ready()) return;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / n) * Math.PI);
    const s = ctx.createBufferSource();
    s.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(from, ctx.currentTime);
    f.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + dur);
    const a = ctx.createGain();
    a.gain.value = gain;
    s.connect(f).connect(a).connect(master);
    s.start();
  }

  return {
    /** 브라우저는 사용자가 한 번 눌러야 소리를 허락한다 */
    unlock() {
      if (!ctx) {
        const AC = window.AudioContext ?? window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.55;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
    },
    setMuted(v) { muted = v; if (master) master.gain.value = v ? 0 : 0.55; },
    pause() { if (ctx?.state === 'running') ctx.suspend(); },
    /** 지역마다 깔리는 낮은 울림 */
    region(index) {
      if (!ctx) return;
      drone?.stop();
      const base = [41, 49, 44, 52, 55, 46, 37, 33, 31][index] ?? 40;
      const out = ctx.createGain();
      out.gain.value = 0.0001;
      out.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 3);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260;
      const oscs = [1, 1.5, 2.01, 3].map((k, i) => {
        const o = ctx.createOscillator();
        o.type = i % 2 ? 'triangle' : 'sawtooth';
        o.frequency.value = base * k;
        o.detune.value = i * 5 - 7;
        o.connect(filter);
        o.start();
        return o;
      });
      filter.connect(out).connect(master);
      drone = { stop() { out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4); oscs.forEach((o) => o.stop(ctx.currentTime + 2)); } };
    },
    silence() { drone?.stop(); drone = null; },
    eat(combo) {
      if (!ctx || ctx.currentTime - lastEat < 0.04) return;
      lastEat = ctx.currentTime;
      const f = 210 * 2 ** (Math.min(combo, 14) / 12);
      tone(f, 0.12, { type: 'triangle', gain: 0.24, to: f * 1.9 });
      tone(f * 0.5, 0.09, { gain: 0.2, to: f * 0.3 });
    },
    hurt() { noise(0.3, { gain: 0.5, from: 900, to: 90 }); tone(170, 0.3, { type: 'sawtooth', gain: 0.18, to: 50 }); },
    pop() { tone(620, 0.15, { type: 'triangle', to: 170 }); },
    heal() { tone(520, 0.16, { gain: 0.12 }); tone(780, 0.22, { gain: 0.12, delay: 0.08 }); },
    die() { tone(260, 1.4, { type: 'sawtooth', gain: 0.22, to: 32 }); noise(1.2, { gain: 0.35, from: 500, to: 60 }); },
    grow(tier) { [0, 4, 7, 12].forEach((s, i) => tone(196 * 2 ** ((s + tier * 2) / 12), 0.5, { type: 'triangle', gain: 0.16, delay: i * 0.07 })); },
    swallow() { noise(1.5, { gain: 0.6, from: 120, to: 1100, q: 2 }); tone(60, 1.6, { type: 'sawtooth', gain: 0.25, to: 180 }); },
    cocoon() { [0, 7, 12, 19].forEach((s, i) => tone(98 * 2 ** (s / 12), 2.2, { gain: 0.12, delay: i * 0.28 })); },
    ability(id) {
      if (id === 'amoeba') noise(1.5, { gain: 0.4, from: 220, to: 900, q: 3 });
      if (id === 'flagellate') { noise(0.4, { gain: 0.5, from: 2200, to: 300 }); tone(330, 0.35, { type: 'sawtooth', gain: 0.14, to: 90 }); }
      if (id === 'colony') [0, 3, 7, 10, 14].forEach((s, i) => tone(330 * 2 ** (s / 12), 0.14, { type: 'triangle', gain: 0.14, delay: i * 0.045 }));
    },
    shot() { tone(900, 0.08, { type: 'square', gain: 0.035, to: 240 }); },
    siren() { [0, 1, 2, 3].forEach((i) => tone(i % 2 ? 620 : 820, 0.2, { type: 'square', gain: 0.05, delay: i * 0.2 })); },
    wave() { noise(3.6, { gain: 0.4, from: 180, to: 620 }); },
  };
}
