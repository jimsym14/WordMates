/**
 * WordMates sound synthesis.
 *
 * Everything here is generated with Web Audio: no files, no decode lag, and every
 * note lands on the audio clock (not setTimeout), so tile notes stay in step with
 * the flip animation even on a busy main thread.
 *
 * Musical rules that keep it pleasant on the 500th game:
 *  - Every pitch comes from a major pentatonic scale, so any combination is consonant.
 *  - Soft attacks (≥4 ms) and exponential decays: no clicks, no harsh edges.
 *  - Quiet by default; a gentle compressor keeps stacked notes from clipping.
 *  - Each mode has its own instrument and key, so a co-op win never sounds like a ranked win.
 */

export type TileMark = 'correct' | 'present' | 'absent';
export type FxMode = 'solo' | 'pvp' | 'coop' | 'daily' | 'speed' | 'ranked';

export type Cue =
  | { kind: 'reveal'; marks: TileMark[]; mode?: FxMode; intensity?: number; staggerMs?: number; flipMs?: number }
  | { kind: 'invalid' }
  | { kind: 'type'; index?: number }
  | { kind: 'erase' }
  | { kind: 'cursor' }
  | { kind: 'roundWin'; mode?: FxMode; intensity?: number }
  | { kind: 'roundLoss'; mode?: FxMode }
  | { kind: 'roundDraw' }
  | { kind: 'gameWin'; mode?: FxMode }
  | { kind: 'gameLoss'; mode?: FxMode }
  | { kind: 'gameDraw' }
  | { kind: 'opening'; mode?: FxMode }
  | { kind: 'countdown'; step: number }
  | { kind: 'combo'; level: number }
  | { kind: 'clockWarn' }
  | { kind: 'coin'; count?: number }
  | { kind: 'levelUp' }
  | { kind: 'unlock' }
  | { kind: 'secret' }
  | { kind: 'diceShake' }
  | { kind: 'diceRoll' }
  | { kind: 'diceWin' }
  | { kind: 'diceLoss' }
  | { kind: 'diceTie' }
  | { kind: 'tilePick'; step?: number }
  | { kind: 'tileReturn' }
  | { kind: 'pairMatch'; pairIndex: number }
  | { kind: 'lessonCorrect'; streak: number }
  | { kind: 'lessonWrong' }
  | { kind: 'lessonFanfare'; perfect?: boolean };

type Wave = OscillatorType;

interface Voice {
  wave: Wave;
  /** Second partial (ratio to the fundamental) and its level. */
  partial?: [ratio: number, level: number];
  attack: number;
  decay: number;
  /** Low-pass cutoff as a multiple of the fundamental (bright = high). */
  brightness: number;
  level: number;
}

/** Major pentatonic, in semitones. */
const PENTA = [0, 2, 4, 7, 9];

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** Scale degree (can exceed 4 or go negative) → MIDI note from a root. */
const degree = (root: number, step: number) => {
  const octave = Math.floor(step / PENTA.length);
  const idx = ((step % PENTA.length) + PENTA.length) % PENTA.length;
  return root + octave * 12 + PENTA[idx];
};

/** Each mode: key (MIDI root) + instrument. */
const MODES: Record<FxMode, { root: number; lead: Voice; pad: Voice }> = {
  // Marimba-ish: sine with a woody 4th partial.
  solo: {
    root: 72,
    lead: { wave: 'sine', partial: [3.99, 0.22], attack: 0.004, decay: 0.42, brightness: 8, level: 0.5 },
    pad: { wave: 'triangle', attack: 0.02, decay: 1.4, brightness: 4, level: 0.22 },
  },
  // Glassy bell, inharmonic partial: newsroom bell at dawn.
  daily: {
    root: 69,
    lead: { wave: 'sine', partial: [2.76, 0.35], attack: 0.003, decay: 0.9, brightness: 10, level: 0.42 },
    pad: { wave: 'sine', partial: [2, 0.3], attack: 0.03, decay: 1.8, brightness: 5, level: 0.2 },
  },
  // Warm, round: two people humming the same tune.
  coop: {
    root: 65,
    lead: { wave: 'triangle', partial: [2, 0.18], attack: 0.008, decay: 0.55, brightness: 5, level: 0.5 },
    pad: { wave: 'triangle', partial: [1.003, 0.6], attack: 0.05, decay: 2, brightness: 3, level: 0.24 },
  },
  // Brassy and punchy.
  pvp: {
    root: 74,
    lead: { wave: 'sawtooth', attack: 0.006, decay: 0.32, brightness: 3.2, level: 0.26 },
    pad: { wave: 'sawtooth', partial: [1.005, 0.7], attack: 0.04, decay: 1.4, brightness: 2.4, level: 0.14 },
  },
  // Same brass, lower and heavier; the gold-medal key.
  ranked: {
    root: 67,
    lead: { wave: 'sawtooth', partial: [2, 0.2], attack: 0.006, decay: 0.38, brightness: 3, level: 0.26 },
    pad: { wave: 'sawtooth', partial: [1.5, 0.35], attack: 0.05, decay: 1.8, brightness: 2.2, level: 0.15 },
  },
  // Chiptune square: bright, fast, climbs with the combo.
  speed: {
    root: 76,
    lead: { wave: 'square', attack: 0.003, decay: 0.2, brightness: 4, level: 0.16 },
    pad: { wave: 'square', partial: [2, 0.25], attack: 0.01, decay: 0.8, brightness: 3, level: 0.1 },
  },
};

export class Synth {
  private ctx: AudioContext;
  private master: GainNode;
  private dry: GainNode;
  private wet: GainNode;
  private noise: AudioBuffer;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(comp).connect(ctx.destination);

    this.dry = ctx.createGain();
    this.dry.connect(this.master);

    // Small room: a short generated impulse adds air without washing notes out.
    const verb = ctx.createConvolver();
    verb.buffer = this.makeImpulse(1.6, 3.2);
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.22;
    this.wet.connect(verb).connect(this.master);

    this.noise = this.makeNoise(1);
  }

  setVolume(v: number) {
    this.master.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), this.ctx.currentTime, 0.02);
  }

  private makeImpulse(seconds: number, decay: number) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  private makeNoise(seconds: number) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  /** One enveloped note. `send` is the reverb amount (0–1). */
  private note(t: number, hz: number, v: Voice, opts: { gain?: number; send?: number; bendTo?: number; length?: number; pan?: number } = {}) {
    const { ctx } = this;
    const gain = (opts.gain ?? 1) * v.level;
    const length = opts.length ?? v.decay;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(gain, t + v.attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + v.attack + length);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.min(16000, hz * v.brightness);
    lp.Q.value = 0.4;

    const panner = ctx.createStereoPanner?.();
    let out: AudioNode = env;
    if (panner) {
      panner.pan.value = opts.pan ?? 0;
      env.connect(panner);
      out = panner;
    }
    lp.connect(env);
    out.connect(this.dry);
    if (opts.send) {
      const s = ctx.createGain();
      s.gain.value = opts.send;
      out.connect(s).connect(this.wet);
    }

    const stop = t + v.attack + length + 0.05;
    const osc = ctx.createOscillator();
    osc.type = v.wave;
    osc.frequency.setValueAtTime(hz, t);
    if (opts.bendTo) osc.frequency.exponentialRampToValueAtTime(opts.bendTo, t + length * 0.8);
    osc.connect(lp);
    osc.start(t);
    osc.stop(stop);

    if (v.partial) {
      const [ratio, level] = v.partial;
      const o2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      o2.type = 'sine';
      o2.frequency.value = hz * ratio;
      g2.gain.setValueAtTime(level, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.05, length * 0.35));
      o2.connect(g2).connect(lp);
      o2.start(t);
      o2.stop(stop);
    }
  }

  /** Filtered noise burst: paper, whoosh, tick. */
  private hiss(t: number, dur: number, opts: { from: number; to: number; q?: number; gain?: number; type?: BiquadFilterType; send?: number }) {
    const { ctx } = this;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = opts.type ?? 'bandpass';
    f.Q.value = opts.q ?? 1.2;
    f.frequency.setValueAtTime(opts.from, t);
    f.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    const g = ctx.createGain();
    const peak = opts.gain ?? 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.min(0.05, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.dry);
    if (opts.send) {
      const s = ctx.createGain();
      s.gain.value = opts.send;
      g.connect(s).connect(this.wet);
    }
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  /** Soft low thump: a sine dropping in pitch. */
  private thump(t: number, hz = 120, gain = 0.5, dur = 0.22) {
    this.note(t, hz, { wave: 'sine', attack: 0.004, decay: dur, brightness: 6, level: gain }, { bendTo: hz * 0.55 });
  }

  play(cue: Cue) {
    const { ctx } = this;
    const now = ctx.currentTime + 0.01;
    switch (cue.kind) {
      case 'type': {
        // A felt-tipped tick, a hair higher per square so a word "walks" upward.
        const i = cue.index ?? 0;
        this.hiss(now, 0.035, { from: 3200 + i * 260, to: 2200, q: 2.5, gain: 0.06, type: 'bandpass' });
        this.note(now, midiToHz(84 + PENTA[i % 5]), { wave: 'sine', attack: 0.002, decay: 0.05, brightness: 4, level: 0.05 });
        return;
      }
      case 'erase':
        this.hiss(now, 0.06, { from: 1800, to: 900, q: 1.5, gain: 0.07 });
        return;
      case 'cursor':
        this.note(now, midiToHz(91), { wave: 'sine', attack: 0.002, decay: 0.04, brightness: 4, level: 0.05 });
        return;

      case 'reveal': {
        const mode = MODES[cue.mode ?? 'solo'];
        const lift = Math.round(cue.intensity ?? 0);
        const stagger = (cue.staggerMs ?? 160) / 1000;
        // Colour shows at the flip's midpoint, so the note does too.
        const half = (cue.flipMs ?? 520) / 2000;
        const allCorrect = cue.marks.every((m) => m === 'correct');
        cue.marks.forEach((mark, i) => {
          const t = now + half + i * stagger;
          const pan = cue.marks.length > 1 ? -0.35 + (0.7 * i) / (cue.marks.length - 1) : 0;
          if (mark === 'correct') {
            // Bright, singing: climbs the scale tile by tile.
            const m = degree(mode.root + lift, i + (allCorrect ? 0 : 0));
            this.note(t, midiToHz(m), mode.lead, { gain: 0.9, send: 0.35, pan });
            this.note(t, midiToHz(m + 12), mode.lead, { gain: 0.18, send: 0.4, pan, length: mode.lead.decay * 0.6 });
          } else if (mark === 'present') {
            // Same step, a sixth lower and rounder: "close, not quite".
            const m = degree(mode.root + lift - 9, i);
            this.note(t, midiToHz(m), { ...mode.lead, wave: 'triangle', brightness: mode.lead.brightness * 0.7 }, { gain: 0.65, send: 0.25, pan });
          } else {
            // A soft wooden knock under the flip: present, never punishing.
            this.thump(t, 170 + i * 6, 0.16, 0.09);
            this.hiss(t, 0.03, { from: 900, to: 600, q: 3, gain: 0.03 });
          }
        });
        return;
      }

      case 'invalid': {
        // "Hm-mm": two soft notes, a step down, with a felt mute. Polite, not a buzzer.
        const v: Voice = { wave: 'triangle', attack: 0.01, decay: 0.16, brightness: 2.5, level: 0.34 };
        this.note(now, midiToHz(64), v);
        this.note(now + 0.12, midiToHz(61), v, { bendTo: midiToHz(60), length: 0.2 });
        this.hiss(now, 0.12, { from: 700, to: 350, q: 0.8, gain: 0.04 });
        return;
      }

      case 'roundWin': {
        const key = cue.mode ?? 'solo';
        const mode = MODES[key];
        const lift = Math.min(14, Math.round(cue.intensity ?? 0));
        const n = 4 + Math.min(4, Math.floor((cue.intensity ?? 0) / 2));
        const step = key === 'speed' ? 0.055 : 0.075;
        for (let i = 0; i < n; i++) {
          this.note(now + i * step, midiToHz(degree(mode.root + lift, i * 2)), mode.lead, { gain: 0.8, send: 0.4, pan: -0.3 + (0.6 * i) / n });
        }
        // Resolve on a chord.
        const end = now + n * step;
        [0, 4, 7, 12].forEach((s, j) => this.note(end, midiToHz(mode.root + lift + s), mode.pad, { gain: 0.9 - j * 0.12, send: 0.5 }));
        if (key === 'speed') this.hiss(now, 0.35 + lift * 0.02, { from: 1500, to: 9000, q: 0.6, gain: 0.05 + lift * 0.006, send: 0.3 });
        return;
      }
      case 'roundLoss': {
        const mode = MODES[cue.mode ?? 'solo'];
        const v = { ...mode.pad, decay: 0.7 };
        this.note(now, midiToHz(mode.root - 5), v, { send: 0.4 });
        this.note(now + 0.16, midiToHz(mode.root - 8), v, { send: 0.45 });
        this.note(now + 0.32, midiToHz(mode.root - 12), { ...v, decay: 1 }, { send: 0.5, gain: 0.8 });
        return;
      }
      case 'roundDraw': {
        const v = MODES.solo.pad;
        this.note(now, midiToHz(67), v, { send: 0.4 });
        this.note(now + 0.14, midiToHz(67), v, { send: 0.4 });
        return;
      }

      case 'gameWin': {
        const key = cue.mode ?? 'solo';
        const mode = MODES[key];
        const r = mode.root;
        // Pickup → arpeggio over two octaves → held chord → sparkle on top.
        this.thump(now, 90, 0.5, 0.4);
        const arp = [0, 2, 4, 5, 7, 9];
        arp.forEach((d, i) => this.note(now + 0.06 + i * 0.07, midiToHz(degree(r, d)), mode.lead, { gain: 0.85, send: 0.4, pan: -0.4 + i * 0.16 }));
        const hold = now + 0.06 + arp.length * 0.07;
        [-12, 0, 4, 7, 12, 16].forEach((s) => this.note(hold, midiToHz(r + s), { ...mode.pad, decay: 2.4 }, { gain: 0.75, send: 0.55 }));
        for (let i = 0; i < 7; i++) {
          this.note(hold + 0.12 + i * 0.09, midiToHz(degree(r + 24, (i * 3) % 7)), { wave: 'sine', attack: 0.002, decay: 0.3, brightness: 8, level: 0.12 }, { send: 0.7, pan: Math.sin(i) * 0.6 });
        }
        if (key === 'coop') {
          // The second voice answers a third above.
          arp.forEach((d, i) => this.note(now + 0.1 + i * 0.07, midiToHz(degree(r + 4, d)), mode.lead, { gain: 0.5, send: 0.4, pan: 0.4 - i * 0.16 }));
        }
        if (key === 'pvp' || key === 'ranked') this.hiss(now, 0.5, { from: 400, to: 6000, q: 0.5, gain: 0.08, send: 0.3 });
        if (key === 'daily') this.note(hold + 0.6, midiToHz(r + 31), { wave: 'sine', partial: [2.76, 0.4], attack: 0.002, decay: 1.6, brightness: 10, level: 0.14 }, { send: 0.8 });
        return;
      }
      case 'gameLoss': {
        // Consoling, not mocking: falls gently, then lands on a warm major chord.
        const mode = MODES[cue.mode ?? 'solo'];
        const r = mode.root - 12;
        const v = { ...mode.pad, decay: 1.1, brightness: Math.min(3, mode.pad.brightness) };
        [7, 5, 4, 2].forEach((s, i) => this.note(now + i * 0.2, midiToHz(r + s), v, { gain: 0.8, send: 0.5 }));
        [0, 4, 7].forEach((s) => this.note(now + 0.85, midiToHz(r + s), { ...v, decay: 2.2 }, { gain: 0.6, send: 0.6 }));
        this.thump(now + 0.85, 70, 0.3, 0.5);
        return;
      }
      case 'gameDraw': {
        const v = { ...MODES.solo.pad, decay: 1.2 };
        [0, 7].forEach((s, i) => this.note(now + i * 0.18, midiToHz(67 + s), v, { send: 0.5 }));
        [0, 5, 7].forEach((s) => this.note(now + 0.45, midiToHz(60 + s), { ...v, decay: 1.8 }, { send: 0.5, gain: 0.7 }));
        return;
      }

      case 'opening': {
        // Two searchlights sweep in (left, right), meet, and strike.
        const key = cue.mode ?? 'pvp';
        const mode = MODES[key];
        this.hiss(now, 0.9, { from: 300, to: 5000, q: 2, gain: 0.08, send: 0.4 });
        this.hiss(now + 0.15, 0.8, { from: 500, to: 7000, q: 2, gain: 0.06, send: 0.4 });
        const chord = key === 'coop' ? [0, 4, 7, 11] : [0, 7, 12, 15];
        chord.forEach((s, i) => this.note(now + 0.2 + i * 0.12, midiToHz(mode.root - 12 + s), { ...mode.pad, attack: 0.3, decay: 1.1 }, { send: 0.5, gain: 0.7, pan: i % 2 ? 0.5 : -0.5 }));
        const hit = now + 0.95;
        this.thump(hit, 70, 0.8, 0.5);
        this.hiss(hit, 0.6, { from: 8000, to: 1200, q: 0.4, gain: 0.12, type: 'highpass', send: 0.6 });
        [0, 7, 12, 16].forEach((s) => this.note(hit, midiToHz(mode.root + s), { ...mode.lead, decay: 1.3 }, { send: 0.6, gain: 0.7 }));
        return;
      }
      case 'countdown': {
        const go = cue.step <= 0;
        if (go) {
          [0, 4, 7, 12].forEach((s) => this.note(now, midiToHz(76 + s), { wave: 'triangle', attack: 0.004, decay: 0.5, brightness: 6, level: 0.3 }, { send: 0.4 }));
        } else {
          this.note(now, midiToHz(71), { wave: 'sine', partial: [3, 0.2], attack: 0.003, decay: 0.12, brightness: 6, level: 0.3 });
          this.hiss(now, 0.03, { from: 2500, to: 1500, q: 3, gain: 0.05 });
        }
        return;
      }
      case 'combo': {
        // Each solve in a row sits a whole step higher and adds a voice.
        const lvl = Math.min(12, cue.level);
        const base = 76 + lvl * 2;
        const voices = 1 + Math.min(3, Math.floor(lvl / 2));
        for (let v = 0; v < voices; v++) {
          this.note(now + v * 0.04, midiToHz(base + [0, 7, 12, 16][v]), MODES.speed.lead, { gain: 0.9, send: 0.4 + lvl * 0.03 });
        }
        this.hiss(now, 0.25, { from: 2000 + lvl * 400, to: 10000, q: 0.7, gain: 0.03 + lvl * 0.006 });
        return;
      }
      case 'clockWarn':
        this.note(now, midiToHz(81), { wave: 'sine', attack: 0.002, decay: 0.08, brightness: 4, level: 0.18 });
        this.note(now + 0.11, midiToHz(81), { wave: 'sine', attack: 0.002, decay: 0.08, brightness: 4, level: 0.12 });
        return;
      case 'coin': {
        const n = Math.min(6, cue.count ?? 1);
        for (let i = 0; i < n; i++) {
          const t = now + i * 0.07;
          this.note(t, midiToHz(95), { wave: 'square', attack: 0.002, decay: 0.06, brightness: 3, level: 0.08 });
          this.note(t + 0.055, midiToHz(100), { wave: 'square', attack: 0.002, decay: 0.24, brightness: 3, level: 0.08 }, { send: 0.3 });
        }
        return;
      }
      case 'levelUp': {
        const v: Voice = { wave: 'triangle', partial: [2, 0.2], attack: 0.004, decay: 0.35, brightness: 6, level: 0.35 };
        [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => this.note(now + i * 0.06, midiToHz(72 + s), v, { send: 0.45 }));
        [0, 4, 7, 12].forEach((s) => this.note(now + 0.45, midiToHz(72 + s), { ...v, decay: 1.4 }, { send: 0.6, gain: 0.7 }));
        return;
      }
      case 'unlock':
        this.hiss(now, 0.25, { from: 600, to: 4000, q: 1, gain: 0.05 });
        [0, 7, 16].forEach((s, i) => this.note(now + 0.12 + i * 0.08, midiToHz(79 + s), MODES.daily.lead, { send: 0.6, gain: 0.8 }));
        return;
      case 'secret': {
        // A little music box waltz.
        const v = MODES.daily.lead;
        [0, 4, 7, 12, 11, 7, 9, 12].forEach((s, i) => this.note(now + i * 0.13, midiToHz(77 + s), v, { send: 0.7, gain: 0.7 }));
        [0, 4, 9].forEach((s) => this.note(now + 1.05, midiToHz(65 + s), { ...MODES.coop.pad, decay: 2.4 }, { send: 0.7 }));
        return;
      }
      case 'diceShake': {
        // Quick wooden cup rattle.
        [0, 0.055, 0.11].forEach((d, i) => {
          this.hiss(now + d, 0.032, { from: 2600 + i * 320, to: 1100, q: 2.8, gain: 0.08 });
          this.thump(now + d, 210 + i * 35, 0.12, 0.045);
        });
        return;
      }
      case 'diceRoll': {
        // Cascading wooden clatter matching the 3D tumble and bounce on the table.
        const hits = [0, 0.085, 0.16, 0.25, 0.35, 0.47, 0.61, 0.76];
        hits.forEach((d, i) => {
          const decay = Math.pow(0.84, i);
          const pan = (i % 2 === 0 ? -0.25 : 0.25) * decay;
          this.hiss(now + d, 0.04, { from: 2400 - i * 140, to: 900, q: 2.2, gain: 0.1 * decay, send: 0.18 });
          this.note(now + d, midiToHz(62 + (i % 4) * 3), { wave: 'triangle', attack: 0.002, decay: 0.055, brightness: 4, level: 0.14 * decay }, { pan });
        });
        this.thump(now + 0.62, 135, 0.28, 0.16);
        return;
      }
      case 'diceWin': {
        const v: Voice = { wave: 'triangle', partial: [2, 0.22], attack: 0.004, decay: 0.32, brightness: 6, level: 0.42 };
        [0, 4, 7, 12].forEach((s, i) => this.note(now + i * 0.065, midiToHz(72 + s), v, { send: 0.45, pan: -0.2 + i * 0.14 }));
        this.note(now + 0.3, midiToHz(96), { wave: 'sine', attack: 0.002, decay: 0.45, brightness: 8, level: 0.16 }, { send: 0.6 });
        return;
      }
      case 'diceLoss': {
        const v: Voice = { wave: 'triangle', attack: 0.008, decay: 0.42, brightness: 3, level: 0.32 };
        this.note(now, midiToHz(67), v, { send: 0.4 });
        this.note(now + 0.16, midiToHz(62), { ...v, decay: 0.65 }, { send: 0.45 });
        return;
      }
      case 'diceTie': {
        const v: Voice = { wave: 'sine', partial: [2.5, 0.16], attack: 0.004, decay: 0.18, brightness: 5, level: 0.32 };
        this.note(now, midiToHz(74), v, { bendTo: midiToHz(76), send: 0.35 });
        this.note(now + 0.14, midiToHz(74), v, { bendTo: midiToHz(71), send: 0.35 });
        return;
      }
      case 'tilePick': {
        const step = Math.max(0, Math.min(8, cue.step ?? 0));
        this.hiss(now, 0.028, { from: 2900 + step * 180, to: 1800, q: 2.8, gain: 0.065, type: 'bandpass' });
        this.note(now, midiToHz(degree(76, step)), { wave: 'sine', partial: [3.99, 0.16], attack: 0.002, decay: 0.09, brightness: 6, level: 0.18 }, { send: 0.15 });
        return;
      }
      case 'tileReturn': {
        this.hiss(now, 0.032, { from: 1900, to: 1000, q: 2, gain: 0.055, type: 'bandpass' });
        this.note(now, midiToHz(72), { wave: 'triangle', attack: 0.002, decay: 0.075, brightness: 4, level: 0.14 }, { bendTo: midiToHz(64) });
        return;
      }
      case 'pairMatch': {
        const idx = Math.max(0, Math.min(3, Math.round(cue.pairIndex)));
        const base = degree(72, idx * 2);
        const marimba: Voice = { wave: 'sine', partial: [3.99, 0.24], attack: 0.003, decay: 0.28, brightness: 8, level: 0.36 };
        const pan = -0.25 + idx * 0.16;
        this.note(now, midiToHz(base), marimba, { gain: 0.85, send: 0.3, pan });
        this.note(now + 0.065, midiToHz(base + 4), { ...marimba, decay: 0.36 }, { gain: 0.95, send: 0.38, pan });
        if (idx === 3) {
          this.note(now + 0.13, midiToHz(base + 12), { wave: 'sine', partial: [2.76, 0.22], attack: 0.003, decay: 0.55, brightness: 10, level: 0.24 }, { send: 0.5 });
        }
        return;
      }
      case 'lessonCorrect': {
        const streak = Math.max(1, Math.min(10, Math.round(cue.streak)));
        const lift = Math.min(7, streak - 1);
        const root = 72 + lift;
        const lead: Voice = { wave: 'sine', partial: [2.76, 0.24], attack: 0.003, decay: 0.36, brightness: 9, level: 0.38 };
        // Gentle paper stamp thump + crisp rising two-note interval
        this.thump(now, 118, 0.22, 0.14);
        this.hiss(now, 0.04, { from: 2600, to: 1400, q: 2.2, gain: 0.05 });
        this.note(now + 0.015, midiToHz(root), lead, { gain: 0.85, send: 0.32, pan: -0.15 });
        this.note(now + 0.105, midiToHz(root + 7), { ...lead, decay: 0.5 }, { gain: 0.95, send: 0.44, pan: 0.15 });
        if (streak >= 3) {
          this.note(now + 0.19, midiToHz(root + 12), { wave: 'sine', partial: [2, 0.2], attack: 0.003, decay: 0.42, brightness: 10, level: 0.18 }, { send: 0.52 });
        }
        return;
      }
      case 'lessonWrong': {
        const soft: Voice = { wave: 'triangle', attack: 0.008, decay: 0.17, brightness: 2.8, level: 0.28 };
        this.note(now, midiToHz(64), soft, { send: 0.2 });
        this.note(now + 0.115, midiToHz(60), { ...soft, decay: 0.24 }, { bendTo: midiToHz(58), send: 0.22 });
        this.hiss(now, 0.09, { from: 680, to: 360, q: 1, gain: 0.035 });
        return;
      }
      case 'lessonFanfare': {
        const lead: Voice = { wave: 'sine', partial: [3.99, 0.2], attack: 0.004, decay: 0.45, brightness: 9, level: 0.38 };
        const pad: Voice = { wave: 'triangle', partial: [2, 0.16], attack: 0.03, decay: 1.9, brightness: 4.5, level: 0.22 };
        this.thump(now, 96, 0.34, 0.3);
        const steps = [0, 2, 4, 5, 7];
        steps.forEach((s, i) => {
          this.note(now + 0.05 + i * 0.068, midiToHz(degree(72, s)), lead, { gain: 0.85, send: 0.4, pan: -0.32 + i * 0.16 });
        });
        const hold = now + 0.05 + steps.length * 0.068;
        [0, 4, 7, 12].forEach((semi, i) => {
          this.note(hold, midiToHz(72 + semi), pad, { gain: 0.85 - i * 0.08, send: 0.55 });
        });
        const sparkles = cue.perfect ? 6 : 3;
        for (let i = 0; i < sparkles; i++) {
          this.note(
            hold + 0.1 + i * 0.085,
            midiToHz(degree(cue.perfect ? 96 : 84, (i * 2) % 6)),
            { wave: 'sine', partial: [2.76, 0.28], attack: 0.002, decay: 0.38, brightness: 10, level: cue.perfect ? 0.16 : 0.11 },
            { send: 0.68, pan: Math.sin(i * 1.4) * 0.5 }
          );
        }
        return;
      }
    }
  }
}
