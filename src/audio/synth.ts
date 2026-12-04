/**
 * Game Boy-style sound primitives: pulse, 4-bit wave and LFSR noise voices, added into float buffers and mixed down.
 * Pure: no Web Audio here, so tests and tools can render sound too.
 */
export const SAMPLE_RATE = 22050;

/** A constant, or a function of the seconds since the voice started. */
export type Curve = number | ((t: number) => number);

const at = (curve: Curve, t: number): number => (typeof curve === "function" ? curve(t) : curve);

export function silence(seconds: number): Float32Array {
  return new Float32Array(Math.floor(seconds * SAMPLE_RATE));
}

/** An exponential glide from `start` to `end` over `seconds`, then holding `end`. */
export function sweep(start: number, end: number, seconds: number): (t: number) => number {
  const ratio = end / start;
  return (t) => start * ratio ** Math.min(1, t / seconds);
}

export function decay(level: number, rate: number, floor = 0): (t: number) => number {
  return (t) => Math.max(floor, level * Math.exp(-t * rate));
}

export interface ToneOptions {
  volume?: Curve;
  shape?: "pulse" | "wave";
  /** The pulse's width: 0.125 thin, 0.25 bright, 0.5 hollow. */
  duty?: number;
  vibrato?: number;
  vibratoHz?: number;
}

/** Add a pulse or 4-bit triangle ("wave") voice to `buf`. */
export function tone(buf: Float32Array, start: number, seconds: number, freq: Curve, o: ToneOptions = {}): void {
  const { volume = 1, shape = "pulse", duty = 0.5, vibrato = 0, vibratoHz = 6 } = o;
  const first = Math.floor(start * SAMPLE_RATE);
  const count = Math.min(Math.floor(seconds * SAMPLE_RATE), buf.length - first);
  const release = Math.max(1, Math.floor(0.006 * SAMPLE_RATE));
  let phase = 0;
  for (let i = 0; i < count; i++) {
    const t = i / SAMPLE_RATE;
    let f = at(freq, t);
    if (vibrato) f *= 1 + vibrato * Math.sin(2 * Math.PI * vibratoHz * t);
    phase = (phase + f / SAMPLE_RATE) % 1;
    let env = at(volume, t);
    if (count - i < release) env *= (count - i) / release;
    const sample = shape === "wave" ? Math.round((4 * Math.abs(phase - 0.5) - 1) * 7.5) / 7.5 : phase < duty ? 1 : -1;
    buf[first + i] = (buf[first + i] ?? 0) + env * sample;
  }
}

/** Add LFSR noise. A higher clock sounds brighter; `short` gives the metallic 7-bit mode. */
export function noise(
  buf: Float32Array,
  start: number,
  seconds: number,
  clock: Curve,
  volume: Curve = 1,
  short = false,
) {
  const first = Math.floor(start * SAMPLE_RATE);
  const count = Math.min(Math.floor(seconds * SAMPLE_RATE), buf.length - first);
  let lfsr = 0x7fff;
  let acc = 0;
  let out = 1;
  for (let i = 0; i < count; i++) {
    const t = i / SAMPLE_RATE;
    acc += at(clock, t) / SAMPLE_RATE;
    while (acc >= 1) {
      acc -= 1;
      const bit = (lfsr ^ (lfsr >> 1)) & 1;
      lfsr = (lfsr >> 1) | (bit << 14);
      if (short) lfsr = (lfsr & ~0x40) | (bit << 6);
      out = lfsr & 1 ? 1 : -1;
    }
    buf[first + i] = (buf[first + i] ?? 0) + at(volume, t) * out;
  }
}

/** Mix (buffer, gain) pairs into `out` over [from, to), with `mixdown`'s maths. `out` may be one of the voices. */
export function mixInto(out: Float32Array, voices: [Float32Array, number][], from: number, to: number): void {
  for (let i = from; i < to; i++) {
    let sum = 0;
    for (const [buf, gain] of voices) sum += (buf[i] ?? 0) * gain;
    out[i] = Math.tanh(sum * 1.3);
  }
}

/** Mix (buffer, gain) pairs into one buffer in -1..1, with gentle saturation. */
export function mixdown(...voices: [Float32Array, number][]): Float32Array {
  const length = Math.max(...voices.map(([buf]) => buf.length));
  const out = new Float32Array(length);
  mixInto(out, voices, 0, length);
  return out;
}

export function concatSamples(...parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

const NOTE_INDEX: Record<string, number> = {
  C: 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
};

/** A note name such as "A4" or "C#5" as a MIDI number. */
export function midi(note: string): number {
  const index = NOTE_INDEX[note.slice(0, -1)];
  if (index === undefined) throw new Error(`unknown note ${note}`);
  return 12 * (Number(note.slice(-1)) + 1) + index;
}

export function hz(midiNote: number): number {
  return 440 * 2 ** ((midiNote - 69) / 12);
}

export const note = (name: string): number => hz(midi(name));
