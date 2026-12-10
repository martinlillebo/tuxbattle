/**
 * The battle music, Battle in Production: an intro that plays once, then a loop of sections.
 *
 * Four voices, like the Game Boy: two pulse waves (the lead, and an arpeggio or an echo of the lead), the 4-bit wave
 * channel for the bass, and noise (with a pitched kick and toms) for drums. Each section has its own melody and
 * chords, and says how the other voices back them.
 */
import { decay, hz, midi, mixInto, noise, SAMPLE_RATE, silence, sweep, tone } from "./synth";

export const STEPS_PER_BAR = 16;

const CHORD_QUALITIES: Record<string, number[]> = {
  "": [0, 4, 7],
  m: [0, 3, 7],
  "7": [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  dim: [0, 3, 6],
  maj7: [0, 4, 7, 11],
};

/**
 * The second pulse voice, one character per sixteenth: an index into the chord's tones (root, third, fifth, and the
 * octave or seventh), "." for a rest. ECHO is not a pattern: the voice plays the lead again a dotted eighth later.
 */
export const ARPS: Record<string, string> = {
  up: "0123012301230123",
  down: "3210321032103210",
  updown: "0123210123210123",
  stab: "..0...1...2...1.",
  soft: "0.1.2.1.0.1.2.1.",
  lilt: "0.12.12.0.12.12.",
  off: "................",
};
export const ECHO = "echo";
const ECHO_STEPS = 3;

/** The bass: r root, t third, f fifth, o octave, "." holds. Each note lasts 80% of the way to the next. */
export const BASS: Record<string, string> = {
  octaves: "r.o.r.o.r.o.r.o.",
  drive: "r.r.r.r.r.r.r.o.",
  gallop: "r.rrr.rrr.rrr.rr",
  walk: "r...t...f...o...",
  long: "r.......f.......",
  bounce: "r.....f.r...t.f.",
  off: "................",
};

/** k kick, s snare, r rimshot, x both, h hi-hat, t tom, c crash. Longer patterns alternate bar by bar. */
export const DRUMS: Record<string, string> = {
  beat: "k.h.s.h.k.hks.h." + "k.h.s.h.k.h.s.hh",
  busy: "k.hhs.hkk.hhs.hh" + "k.hhs.hkk.hhsshh",
  half: "k.h.h.h.s.h.h.h." + "k.h.h.hks.h.h.hh",
  four: "k.h.x.h.k.h.x.h." + "k.h.x.h.k.h.x.hh",
  march: "k.ssk.s.k.ssk.s." + "k.ssk.s.k.sssss.",
  none: "................",
  lounge: "k...r...h...r.h." + "k...r...h..kr.h.",
  roll: "k...s...s.s.ssss",
  build: "k.k.k.k.kkkkssss",
  toms: "k.t.t.t.ttttssss",
};

export interface Section {
  /** One bar per line: NOTE:sixteenths, "-" for a rest. */
  lead: string;
  /** One chord per bar, such as "Am F G E". */
  chords: string;
  arp: string;
  bass: string;
  drums: string;
  /** A drum pattern for the last bar instead. */
  fill: string;
  /** A crash cymbal on the first beat. */
  crash: boolean;
  /** The lead's pulse width: 0.125 thin, 0.25 bright, 0.5 hollow. */
  duty: number;
}

export function section(lead: string, chords: string, backing: Partial<Section> = {}): Section {
  return { lead, chords, arp: "up", bass: "octaves", drums: "beat", fill: "", crash: true, duty: 0.25, ...backing };
}

export const bars = (s: Section): number => s.chords.split(/\s+/).filter(Boolean).length;

export interface Track {
  title: string;
  bpm: number;
  intro: readonly Section[];
  loop: readonly Section[];
}

export const stepSeconds = (track: Track): number => 60 / track.bpm / 4;

export function seconds(track: Track, sections: readonly Section[]): number {
  return sections.reduce((n, s) => n + bars(s), 0) * STEPS_PER_BAR * stepSeconds(track);
}

/** (MIDI note or null for a rest, start step, length in steps) for each melody note. */
export function parseLead(text: string): [number | null, number, number][] {
  const notes: [number | null, number, number][] = [];
  let step = 0;
  for (const bar of text.trim().split("\n")) {
    const barStart = step;
    for (const token of bar.trim().split(/\s+/)) {
      const [name = "", length = "0"] = token.split(":");
      notes.push([name === "-" ? null : midi(name), step, Number(length)]);
      step += Number(length);
    }
    if (step - barStart !== STEPS_PER_BAR) throw new Error(`bar "${bar}" is ${step - barStart} steps long`);
  }
  return notes;
}

/** A chord's tones stacked upwards from its root in the given octave ("Am", "F#", "Bb", "E7"). */
export function chordMidis(chord: string, octave: number): number[] {
  const root = chord.length > 1 && "#b".includes(chord[1] ?? "") ? chord.slice(0, 2) : chord.slice(0, 1);
  const quality = CHORD_QUALITIES[chord.slice(root.length)];
  if (!quality) throw new Error(`unknown chord ${chord}`);
  const base = midi(root + octave);
  return quality.map((interval) => base + interval);
}

type Hit = (buf: Float32Array, t: number) => void;
const kick: Hit = (buf, t) => {
  tone(buf, t, 0.12, (x) => 160 * Math.exp(-x * 18) + 45, { volume: decay(1.4, 30) });
  noise(buf, t, 0.12, 2500, decay(0.4, 30));
};
const snare: Hit = (buf, t) => noise(buf, t, 0.16, 9000, decay(1, 22));
const HITS: Record<string, Hit> = {
  k: kick,
  s: snare,
  r: (buf, t) => noise(buf, t, 0.03, 6000, decay(0.45, 90)),
  h: (buf, t) => noise(buf, t, 0.04, 20000, decay(0.5, 80)),
  t: (buf, t) => tone(buf, t, 0.16, sweep(220, 90, 0.14), { volume: decay(1.1, 16), shape: "wave" }),
  c: (buf, t) => noise(buf, t, 0.9, 14000, decay(0.55, 4.5)),
  x: (buf, t) => {
    kick(buf, t);
    snare(buf, t);
  },
};

const withLateVibrato = (freq: number) => (t: number) =>
  t > 0.18 ? freq * (1 + 0.006 * Math.sin(2 * Math.PI * 6 * t)) : freq;
const leadEnvelope = (t: number) => Math.max(0.35, 1 - 0.5 * t);

/** Samples mixed between two yields of `renderSteps`. */
const MIX_CHUNK = 20000;

/** Render sections of a track (or their first `limitBars` bars) as samples in -1..1. */
export function render(track: Track, sections: readonly Section[], limitBars?: number): Float32Array {
  const steps = renderSteps(track, sections, limitBars);
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
  }
}

/** The same as `render`, in small steps: yields after each bar's notes and every `MIX_CHUNK` samples of the mixdown. */
export function* renderSteps(
  track: Track,
  sections: readonly Section[],
  limitBars?: number,
): Generator<void, Float32Array> {
  const total = limitBars ?? sections.reduce((n, s) => n + bars(s), 0);
  const step = stepSeconds(track);
  const limit = total * STEPS_PER_BAR;
  const [lead, harmony, bass, drums] = [0, 1, 2, 3].map(() => silence(limit * step)) as [
    Float32Array,
    Float32Array,
    Float32Array,
    Float32Array,
  ];
  yield;
  let firstBar = 0;
  for (const s of sections) {
    const origin = firstBar * STEPS_PER_BAR;
    for (const [n, start, length] of parseLead(s.lead)) {
      if (n === null || origin + start >= limit) continue;
      const t = (origin + start) * step;
      const secs = length * step;
      tone(lead, t, secs * 0.94, secs > 0.3 ? withLateVibrato(hz(n)) : hz(n), { volume: leadEnvelope, duty: s.duty });
      if (s.arp === ECHO) {
        tone(harmony, t + ECHO_STEPS * step, secs * 0.94, hz(n), { volume: (x) => 0.9 * leadEnvelope(x), duty: 0.125 });
      }
      yield;
    }
    const chords = s.chords.split(/\s+/).filter(Boolean);
    for (const [i, chord] of chords.entries()) {
      const bar = firstBar + i;
      if (bar >= total) break;
      const t0 = bar * STEPS_PER_BAR * step;
      const tones = chordMidis(chord, 4);
      const arp = [...tones, (tones[0] ?? 0) + 12].slice(0, 4);
      if (s.arp !== ECHO) {
        [...(ARPS[s.arp] ?? "")].forEach((index, k) => {
          if (index === ".") return;
          tone(harmony, t0 + k * step, step * 0.9, hz(arp[Number(index)] ?? 0), {
            volume: (x) => Math.max(0.35, 1 - 3 * x),
            duty: 0.125,
          });
        });
      }
      const root = chordMidis(chord, 2)[0] ?? 0;
      const intervals = tones.map((m) => m - (tones[0] ?? 0));
      const pitch: Record<string, number> = {
        r: root,
        t: root + (intervals[1] ?? 0),
        f: root + (intervals[2] ?? 0),
        o: root + 12,
      };
      const pattern = BASS[s.bass] ?? "";
      const hits = [...pattern].flatMap((ch, k) => (ch === "." ? [] : [k]));
      hits.push(STEPS_PER_BAR);
      for (let h = 0; h + 1 < hits.length; h++) {
        const k = hits[h] ?? 0;
        const next = hits[h + 1] ?? STEPS_PER_BAR;
        tone(bass, t0 + k * step, (next - k) * step * 0.8, hz(pitch[pattern[k] ?? "r"] ?? root), { shape: "wave" });
      }
      const all = (s.fill && i === chords.length - 1 ? DRUMS[s.fill] : DRUMS[s.drums]) ?? "";
      let beats = all.slice((i % (all.length / STEPS_PER_BAR)) * STEPS_PER_BAR).slice(0, STEPS_PER_BAR);
      if (s.crash && i === 0 && ".h".includes(beats[0] ?? "")) beats = `c${beats.slice(1)}`;
      [...beats].forEach((hit, k) => {
        if (hit !== ".") HITS[hit]?.(drums, t0 + k * step);
      });
      yield;
    }
    firstBar += bars(s);
    if (firstBar >= total) break;
  }
  // Mixed in place into the lead buffer: each sample reads all four voices before it is overwritten.
  const voices: [Float32Array, number][] = [
    [lead, 0.17],
    [harmony, 0.07],
    [bass, 0.24],
    [drums, 0.14],
  ];
  for (let from = 0; from < lead.length; from += MIX_CHUNK) {
    mixInto(lead, voices, from, Math.min(lead.length, from + MIX_CHUNK));
    yield;
  }
  return lead;
}

// ---- Battle in Production: A minor, the original theme, grown into a whole track ----

const A = section(
  `
A4:2 C5:2 E5:4 D5:2 C5:2 B4:2 C5:2
A4:6 F4:2 A4:2 C5:2 F5:4
G5:2 F5:2 E5:2 D5:2 B4:4 G4:4
G#4:4 B4:4 E5:4 D5:2 B4:2
A4:2 C5:2 E5:4 A5:4 G5:2 E5:2
F5:4 E5:2 C5:2 A4:4 C5:4
D5:2 E5:2 F5:2 G5:2 F5:2 E5:2 D5:2 B4:2
E5:8 G#4:4 B4:4
D5:4 F5:4 A5:4 G5:2 F5:2
E5:6 C5:2 A4:4 E5:4
F5:2 D5:2 Bb4:4 D5:2 F5:2 Bb5:4
A5:2 G#5:2 E5:4 B4:4 G#4:4
D5:2 E5:2 F5:4 A5:4 D6:4
C6:4 B5:2 A5:2 E5:8
F5:2 G5:2 A5:2 F5:2 C5:4 A4:4
B4:4 D5:4 E5:4 G#5:4
`,
  "Am F G E Am F G E Dm Am Bb E Dm Am F E",
);

const B = section(
  `
A5:6 G5:2 F5:4 C5:4
D5:6 E5:2 F5:4 G5:4
E5:4 B4:4 G5:4 E5:4
A5:8 C6:4 A5:4
A5:6 G5:2 F5:4 C5:4
D5:4 G5:4 B5:4 D6:4
C6:6 B5:2 A5:4 E5:4
A5:12 -:4
F5:4 A5:4 D6:4 C6:2 A5:2
B5:4 G5:4 D5:4 B4:2 D5:2
E5:6 G5:2 C6:4 B5:2 C6:2
A5:6 F5:2 C5:4 F5:4
D5:2 F5:2 A5:2 D6:2 C6:2 A5:2 F5:2 D5:2
D5:2 F5:2 Bb5:2 D6:2 C6:2 Bb5:2 F5:2 D5:2
E5:4 G#5:4 B5:4 D6:4
E6:8 D6:2 C6:2 B5:2 G#5:2
`,
  "F G Em Am F G Am Am Dm G C F Dm Bb E E",
  { arp: "updown", bass: "walk", drums: "four", fill: "roll", duty: 0.5 },
);

const C = section(
  `
A4:4 D5:4 F5:8
E5:4 D5:4 A4:8
Bb4:4 D5:4 F5:6 E5:2
D5:16
A4:4 D5:4 A5:8
G5:4 F5:4 E5:4 D5:4
E5:4 G#5:4 B5:8
-:16
`,
  "Dm Dm Bb Bb Dm Dm E E",
  { arp: "stab", bass: "long", drums: "half", fill: "roll", duty: 0.125 },
);

export const BATTLE_IN_PRODUCTION: Track = {
  title: "Battle in Production",
  bpm: 152,
  intro: [
    section(
      `
E6:1 D#6:1 D6:1 C#6:1 C6:1 B5:1 A#5:1 A5:1 G#5:1 G5:1 F#5:1 F5:1 E5:1 D#5:1 D5:1 C#5:1
C5:1 B4:1 A#4:1 A4:1 G#4:2 B4:2 E5:2 G#5:2 B5:4
`,
      "E E",
      { arp: "off", bass: "long", drums: "none", crash: false },
    ),
    section(
      `
E5:2 -:2 E5:2 -:2 E5:2 E5:2 F5:2 E5:2
G#5:4 F5:4 E5:4 D5:2 B4:2
`,
      "E E",
      { bass: "drive", fill: "build" },
    ),
  ],
  loop: [
    A,
    B,
    { ...A, arp: ECHO, bass: "drive", drums: "busy", fill: "toms" },
    C,
    { ...B, arp: "up", bass: "octaves", drums: "busy", fill: "build", duty: 0.25 },
  ],
};

// ---- Open Plan: F major, a calm office loop ----

const OPEN_A = section(
  `
A4:4 C5:4 A4:2 C5:2 F5:4
D5:4 C5:2 A4:2 F4:4 A4:4
Bb4:4 D5:4 F5:4 E5:2 D5:2
C5:6 Bb4:2 G4:4 -:4
A4:4 C5:4 A5:4 G5:2 F5:2
E5:4 F5:2 E5:2 C5:4 A4:4
D5:4 F5:4 D5:2 C5:2 Bb4:4
C5:4 E5:4 G5:2 E5:2 D5:2 -:2
`,
  "F Dm Bbmaj7 C7 F Am Bbmaj7 C7",
  { arp: "soft", bass: "bounce", drums: "lounge", crash: false, duty: 0.5 },
);

const OPEN_B = section(
  `
F5:6 E5:2 D5:4 F5:4
E5:4 C5:4 E5:4 G5:4
D5:6 Bb4:2 D5:4 G5:4
E5:8 -:4 C5:4
F5:4 A5:4 G5:4 F5:4
E5:6 C5:2 A4:4 C5:4
D5:4 F5:4 A5:4 F5:2 D5:2
E5:4 D5:2 C5:2 Bb4:4 G4:4
`,
  "Bbmaj7 Am7 Gm7 C7 Bbmaj7 Am7 Dm C7",
  { arp: "lilt", bass: "walk", drums: "lounge", crash: false, duty: 0.5 },
);

export const OPEN_PLAN: Track = {
  title: "Open Plan",
  bpm: 96,
  intro: [],
  loop: [OPEN_A, OPEN_B, { ...OPEN_A, arp: ECHO, bass: "walk", duty: 0.25 }],
};

export { SAMPLE_RATE };
