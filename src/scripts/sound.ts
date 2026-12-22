/** Sonido del televisor sintetizado con WebAudio (sin archivos): zumbido del
 *  tubo, estática al cambiar de canal, clic del control y encendido/apagado.
 *  Apagado por defecto; la preferencia se guarda en localStorage. */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let hum: { stop(): void } | null = null;
let noiseBuf: AudioBuffer | null = null;
let enabled = false;

try {
  enabled = localStorage.getItem('fv-sound') === '1';
} catch {}

function ensure() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noise(dur: number, freq: number, q: number, gain: number, at = 0) {
  const c = ensure();
  const t = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master!);
  src.start(t, Math.random());
  src.stop(t + dur + 0.05);
}

function tone(type: OscillatorType, f0: number, f1: number, dur: number, gain: number, at = 0) {
  const c = ensure();
  const t = c.currentTime + at;
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function startHum() {
  if (hum) return;
  const c = ensure();
  const g = c.createGain();
  g.gain.value = 0;
  g.gain.linearRampToValueAtTime(0.035, c.currentTime + 1.2);
  const a = c.createOscillator();
  a.frequency.value = 60;
  const b = c.createOscillator();
  b.frequency.value = 120;
  const bg = c.createGain();
  bg.gain.value = 0.35;
  const n = c.createBufferSource();
  n.buffer = noiseBuf;
  n.loop = true;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 700;
  const ng = c.createGain();
  ng.gain.value = 0.25;
  a.connect(g);
  b.connect(bg).connect(g);
  n.connect(lp).connect(ng).connect(g);
  g.connect(master!);
  a.start();
  b.start();
  n.start();
  hum = {
    stop() {
      const t = c.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0, t + 0.3);
      [a, b, n].forEach((s) => s.stop(t + 0.35));
    },
  };
}

export const sound = {
  get enabled() {
    return enabled;
  },
  /** Debe llamarse desde un gesto del usuario (clic). */
  toggle() {
    enabled = !enabled;
    try {
      localStorage.setItem('fv-sound', enabled ? '1' : '0');
    } catch {}
    if (enabled) {
      ensure();
      this.powerOn();
      startHum();
    } else {
      hum?.stop();
      hum = null;
    }
    return enabled;
  },
  /** Reanuda tras una navegación si estaba activo y ya hubo un gesto. */
  resume() {
    if (enabled && ctx) startHum();
  },
  zap() {
    if (!enabled) return;
    noise(0.32, 2200, 0.6, 0.5);
    noise(0.22, 600, 1.2, 0.25, 0.04);
    tone('square', 1400, 900, 0.03, 0.08);
  },
  click() {
    if (!enabled) return;
    tone('square', 1800, 1200, 0.018, 0.06);
  },
  powerOn() {
    if (!enabled) return;
    tone('sine', 40, 160, 0.25, 0.35);
    noise(0.5, 3000, 0.5, 0.2, 0.05);
    tone('sine', 15000, 15600, 1.4, 0.012, 0.1);
  },
  powerOff() {
    if (!enabled) return;
    hum?.stop();
    hum = null;
    tone('sine', 900, 30, 0.45, 0.3);
    noise(0.18, 1500, 0.7, 0.25);
  },
  restartHum() {
    if (enabled) startHum();
  },
};
