import { expect, test } from "bun:test";
import {
  ARPS,
  BASS,
  bars,
  chordMidis,
  DRUMS,
  ECHO,
  OPEN_PLAN,
  parseLead,
  render,
  renderSteps,
  STEPS_PER_BAR,
  seconds,
  stepSeconds,
  BATTLE_IN_PRODUCTION as TRACK,
} from "../src/audio/music";
import { SilentAudio } from "../src/audio/output";
import { EFFECTS } from "../src/audio/sfx";
import { SAMPLE_RATE } from "../src/audio/synth";
import { ITEMS, MOVES } from "../src/content";

const peak = (samples: Float32Array) => samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

test("every section has full bars, one chord per bar, and known patterns", () => {
  for (const s of [...TRACK.intro, ...TRACK.loop]) {
    expect(s.lead.trim().split("\n").length).toBe(bars(s));
    parseLead(s.lead);
    for (const chord of s.chords.split(" ")) chordMidis(chord, 4);
    expect([...Object.keys(ARPS), ECHO]).toContain(s.arp);
    expect(Object.keys(BASS)).toContain(s.bass);
    expect(Object.keys(DRUMS)).toContain(s.drums);
    expect(["", ...Object.keys(DRUMS)]).toContain(s.fill);
  }
});

test("Battle in Production: a 6.3 s intro, then a loop of 1:54", () => {
  expect(seconds(TRACK, TRACK.intro)).toBeCloseTo(6.32, 2);
  expect(seconds(TRACK, TRACK.loop)).toBeCloseTo(113.7, 1);
});

test("the music renders audibly and the same every time", () => {
  for (const sections of [TRACK.intro, TRACK.loop]) {
    const samples = render(TRACK, sections, 1);
    expect(Math.abs(samples.length - STEPS_PER_BAR * stepSeconds(TRACK) * SAMPLE_RATE)).toBeLessThanOrEqual(1);
    expect(peak(samples)).toBeGreaterThan(0.1);
    expect(peak(samples)).toBeLessThanOrEqual(1);
    expect(render(TRACK, sections, 1)).toEqual(samples);
  }
});

test("chord tones stack upwards", () => {
  expect(chordMidis("Am", 4)).toEqual([69, 72, 76]);
  expect(chordMidis("E", 4)).toEqual([64, 68, 71]);
  expect(chordMidis("Bb", 4)).toEqual([70, 74, 77]);
  expect(chordMidis("F#", 4)).toEqual([66, 70, 73]);
  expect(chordMidis("E7", 2)).toEqual([40, 44, 47, 50]);
});

test("all 35 effects render audible sound", () => {
  expect(Object.keys(EFFECTS).length).toBe(35);
  for (const [name, recipe] of Object.entries(EFFECTS)) {
    const samples = recipe();
    expect(samples.length, name).toBeGreaterThan(0);
    expect(peak(samples), name).toBeGreaterThan(0.05);
  }
});

test("every sound the game asks for exists", () => {
  const asked = [
    ...Object.values(MOVES).map((m) => m.sound),
    ...Object.values(ITEMS).map((i) => i.sound),
    ...["hit", "critical", "whiff", "wobble", "gotcha", "pop", "doom", "fled", "cron", "cling"],
  ];
  for (const name of asked) expect(Object.keys(EFFECTS)).toContain(name);
});

const checksum = (samples: Float32Array) => {
  const bits = new Uint32Array(samples.buffer, samples.byteOffset, samples.length);
  let h = 2166136261;
  for (const b of bits) h = Math.imul(h ^ b, 16777619) >>> 0;
  return `${samples.length}:${h}`;
};

test("the intro and loop samples are bit-identical to the pinned output", () => {
  expect(checksum(render(TRACK, TRACK.intro))).toBe("139263:2619662533");
  expect(checksum(render(TRACK, TRACK.loop))).toBe("2506736:1630594445");
});

test("renderSteps yields many times and returns the same samples as render", () => {
  const steps = renderSteps(TRACK, TRACK.intro);
  let yields = 0;
  for (;;) {
    const next = steps.next();
    if (next.done) {
      expect(next.value).toEqual(render(TRACK, TRACK.intro));
      break;
    }
    yields++;
  }
  expect(yields).toBeGreaterThan(10);
});

const rms = (samples: Float32Array) => Math.sqrt(samples.reduce((n, x) => n + x * x, 0) / samples.length);

test("Open Plan: 16-step bars, 45-70 s, no intro, no louder than Battle in Production", () => {
  expect(OPEN_PLAN.intro).toHaveLength(0);
  const length = seconds(OPEN_PLAN, OPEN_PLAN.loop);
  expect(length).toBeGreaterThanOrEqual(45);
  expect(length).toBeLessThanOrEqual(70);
  for (const s of OPEN_PLAN.loop) {
    expect(s.lead.trim().split("\n").length).toBe(bars(s));
    parseLead(s.lead);
    for (const chord of s.chords.split(" ")) chordMidis(chord, 4);
    expect([...Object.keys(ARPS), ECHO]).toContain(s.arp);
    expect(Object.keys(BASS)).toContain(s.bass);
    expect(Object.keys(DRUMS)).toContain(s.drums);
  }
  const open = render(OPEN_PLAN, OPEN_PLAN.loop);
  const battle = render(TRACK, TRACK.loop);
  expect(peak(open)).toBeGreaterThan(0.1);
  expect(peak(open)).toBeLessThanOrEqual(peak(battle));
  expect(rms(open)).toBeLessThanOrEqual(rms(battle));
});

test("SilentAudio remembers the selected Track", () => {
  const audio = new SilentAudio();
  expect(audio.current).toBe("battle");
  audio.track("office");
  expect(audio.current).toBe("office");
});
