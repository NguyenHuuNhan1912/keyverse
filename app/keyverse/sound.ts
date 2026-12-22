// Keyboard sounds, synthesised with Web Audio: no sample files to load.
// Each press is a short filtered-noise burst (the switch) plus a pitched "body" (the case),
// with a quieter upstroke on release and a little random variation so it never sounds looped.

export type SoundProfile = "creamy" | "thock" | "marble" | "clicky" | "pop" | "off";

export interface SoundCfg {
  profile: SoundProfile;
  volume: number;
}

export const SOUND: SoundCfg = { profile: "creamy", volume: 0.6 };

export const SOUND_PROFILES: [SoundProfile, string, string][] = [
  ["creamy", "Creamy", "Smooth and lubed"],
  ["thock", "Thock", "Deep and muted"],
  ["marble", "Marble", "Bright, glassy clack"],
  ["clicky", "Clicky", "Crisp tactile click"],
  ["pop", "Bubble", "Soft and round"],
  ["off", "Off", "Silent"],
];

interface NoiseHit { type: BiquadFilterType; freq: number; q?: number; gain: number; attack?: number; decay: number; delay?: number }
interface ToneHit { f0: number; f1: number; gain: number; attack?: number; decay: number; wave?: OscillatorType; delay?: number }

/** Big keys sit on stabilisers: deeper, a touch louder, with a faint rattle. */
const BIG = new Set(["Space", "Enter", "Backspace", "ShiftLeft", "ShiftRight", "CapsLock", "Tab"]);

export class KeySound {
  cfg: SoundCfg = { ...SOUND };
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  set(cfg: Partial<SoundCfg>) {
    Object.assign(this.cfg, cfg);
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.cfg.volume, this.ctx.currentTime, 0.02);
  }

  down(code: string) { this.play(code, true); }
  up(code: string) { this.play(code, false); }

  /** A short sample of the current profile. */
  preview() {
    this.play("KeyA", true);
    setTimeout(() => this.play("KeyA", false), 95);
    setTimeout(() => this.play("KeyS", true), 190);
    setTimeout(() => this.play("KeyS", false), 270);
    setTimeout(() => this.play("Space", true), 380);
    setTimeout(() => this.play("Space", false), 480);
  }

  private ensure(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return this.ctx;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC({ latencyHint: "interactive" });
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.002;
    comp.release.value = 0.1;
    const master = ctx.createGain();
    master.gain.value = this.cfg.volume;
    master.connect(comp).connect(ctx.destination);
    const len = ctx.sampleRate;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.ctx = ctx;
    this.master = master;
    this.noise = buf;
    return ctx;
  }

  private noiseHit(t: number, h: NoiseHit) {
    const ctx = this.ctx!, start = t + (h.delay ?? 0), a = h.attack ?? 0.001;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = h.type;
    f.frequency.value = h.freq;
    f.Q.value = h.q ?? 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(h.gain, start + a);
    g.gain.exponentialRampToValueAtTime(0.0001, start + a + h.decay);
    src.connect(f).connect(g).connect(this.master!);
    src.start(start, Math.random() * 0.8);
    src.stop(start + a + h.decay + 0.02);
  }

  private toneHit(t: number, h: ToneHit) {
    const ctx = this.ctx!, start = t + (h.delay ?? 0), a = h.attack ?? 0.002;
    const o = ctx.createOscillator();
    o.type = h.wave ?? "sine";
    o.frequency.setValueAtTime(h.f0, start);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, h.f1), start + a + h.decay);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(h.gain, start + a);
    g.gain.exponentialRampToValueAtTime(0.0001, start + a + h.decay);
    o.connect(g).connect(this.master!);
    o.start(start);
    o.stop(start + a + h.decay + 0.02);
  }

  private play(code: string, down: boolean) {
    const p = this.cfg.profile;
    if (p === "off" || this.cfg.volume <= 0) return;
    const ctx = this.ensure();
    if (!ctx || !this.noise) return;
    const t = ctx.currentTime + 0.002;
    const big = BIG.has(code);
    const v = (1 + (Math.random() - 0.5) * 0.08) * (big ? 0.78 : 1);
    const loud = (big ? 1.12 : 1) * (0.9 + Math.random() * 0.2);
    const N = (h: NoiseHit) => this.noiseHit(t, { ...h, freq: h.freq * v, gain: h.gain * loud });
    const T = (h: ToneHit) => this.toneHit(t, { ...h, f0: h.f0 * v, f1: h.f1 * v, gain: h.gain * loud });

    switch (p) {
      case "creamy":
        if (down) {
          T({ f0: 250, f1: 165, gain: 0.32, decay: 0.05 });
          N({ type: "bandpass", freq: 1500, q: 0.9, gain: 0.5, decay: 0.032 });
          N({ type: "highpass", freq: 5200, q: 0.7, gain: 0.05, decay: 0.012 });
        } else {
          T({ f0: 330, f1: 240, gain: 0.12, decay: 0.03 });
          N({ type: "bandpass", freq: 2100, q: 0.9, gain: 0.18, decay: 0.02 });
        }
        break;
      case "thock":
        if (down) {
          T({ f0: 150, f1: 92, gain: 0.55, decay: 0.075 });
          N({ type: "lowpass", freq: 950, q: 0.7, gain: 0.6, decay: 0.042 });
          N({ type: "bandpass", freq: 2400, q: 1, gain: 0.08, decay: 0.015 });
        } else {
          T({ f0: 190, f1: 130, gain: 0.16, decay: 0.04 });
          N({ type: "lowpass", freq: 1300, q: 0.7, gain: 0.2, decay: 0.026 });
        }
        break;
      case "marble":
        if (down) {
          T({ f0: 880, f1: 700, gain: 0.16, decay: 0.03, wave: "triangle" });
          T({ f0: 1900, f1: 1750, gain: 0.05, decay: 0.06 });
          N({ type: "bandpass", freq: 3200, q: 1.4, gain: 0.5, decay: 0.022 });
        } else {
          T({ f0: 1100, f1: 920, gain: 0.07, decay: 0.025, wave: "triangle" });
          N({ type: "bandpass", freq: 3800, q: 1.2, gain: 0.22, decay: 0.016 });
        }
        break;
      case "clicky":
        if (down) {
          N({ type: "highpass", freq: 3600, q: 0.7, gain: 0.5, decay: 0.008 });
          T({ f0: 2700, f1: 2300, gain: 0.06, decay: 0.012 });
          T({ f0: 300, f1: 200, gain: 0.24, decay: 0.045, delay: 0.006 });
          N({ type: "bandpass", freq: 1500, q: 0.9, gain: 0.28, decay: 0.03, delay: 0.006 });
        } else {
          N({ type: "highpass", freq: 4000, q: 0.7, gain: 0.32, decay: 0.006 });
          T({ f0: 2400, f1: 2100, gain: 0.04, decay: 0.01 });
        }
        break;
      case "pop":
        if (down) {
          T({ f0: 820, f1: 320, gain: 0.36, attack: 0.003, decay: 0.05 });
          N({ type: "bandpass", freq: 1200, q: 0.6, gain: 0.1, decay: 0.02 });
        } else {
          T({ f0: 600, f1: 380, gain: 0.13, attack: 0.003, decay: 0.035 });
        }
        break;
    }
    if (big && down) N({ type: "bandpass", freq: 2600, q: 2, gain: 0.07, decay: 0.014, delay: 0.011 });
  }
}
