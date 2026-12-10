/** Sound effects, synthesised with the same Game Boy-style voices as the music. Names are those the content uses. */
import { SeededRandom } from "../rng";
import { concatSamples, decay, hz, midi, mixdown, noise, note, silence, sweep, tone } from "./synth";

type Recipe = () => Float32Array;

/** Patch: a rising, shimmering sweep. */
const schwoom: Recipe = () => {
  const [a, b, air] = [silence(0.8), silence(0.8), silence(0.8)];
  const swell = (t: number) => Math.min(1, t * 8) * Math.max(0, 1 - t / 0.55);
  tone(a, 0, 0.55, sweep(180, 1400, 0.45), { volume: swell });
  tone(b, 0.03, 0.55, sweep(270, 2100, 0.45), { volume: swell, duty: 0.25 });
  noise(air, 0, 0.5, sweep(2000, 14000, 0.45), (t) => 0.4 * swell(t));
  ["C7", "E7", "G7"].forEach((n, i) => {
    tone(b, 0.5 + i * 0.05, 0.08, note(n), { volume: decay(0.8, 25), duty: 0.125 });
  });
  return mixdown([a, 0.3], [b, 0.2], [air, 0.12]);
};

/** CIS Hardening (and Self-signed): a metallic clank and a rising chime. */
const shield: Recipe = () => {
  const [chime, clank] = [silence(0.7), silence(0.7)];
  noise(clank, 0, 0.12, 12000, decay(1, 30), true);
  ["E5", "G#5", "B5", "E6"].forEach((n, i) => {
    tone(chime, 0.06 + i * 0.06, i < 3 ? 0.18 : 0.4, note(n), {
      volume: decay(1, 8),
      duty: 0.125,
      vibrato: i === 3 ? 0.01 : 0,
    });
  });
  return mixdown([chime, 0.3], [clank, 0.2]);
};

/** Friday hotfix: a long, falling blast. */
const explosion: Recipe = () => {
  const [blast, thump] = [silence(1), silence(1)];
  noise(blast, 0, 1, sweep(6000, 400, 0.8), decay(1, 3.5));
  tone(thump, 0, 0.4, sweep(120, 35, 0.35), { volume: decay(1.2, 6) });
  return mixdown([blast, 0.45], [thump, 0.35]);
};

/** git bisect: probes that halve the range until they hit the bad commit, then a struck chime. */
const bisect: Recipe = () => {
  const [probes, found] = [silence(0.8), silence(0.8)];
  let [low, high] = [220, 1760];
  const culprit = note("A5");
  for (let i = 0; i < 6; i++) {
    const probe = (low + high) / 2;
    tone(probes, i * 0.07, 0.05, probe, { volume: decay(0.9, 25), duty: 0.25 });
    if (probe < culprit) low = probe;
    else high = probe;
  }
  noise(found, 0.45, 0.05, 12000, decay(1, 30), true);
  tone(found, 0.45, 0.3, culprit, { volume: decay(1, 8), duty: 0.125 });
  return mixdown([probes, 0.3], [found, 0.3]);
};

/** 0-day exploit: rapid random bleeps and a falling zap. */
const glitch: Recipe = () => {
  const buf = silence(0.55);
  const rng = new SeededRandom(1337);
  for (let i = 0; i < 14; i++) {
    tone(buf, i * 0.025, 0.022, rng.choice([220, 330, 990, 1480, 2200, 3100]), { volume: 0.9 });
  }
  tone(buf, 0.36, 0.17, sweep(2000, 200, 0.15), { volume: decay(1, 8) });
  return mixdown([buf, 0.3]);
};

/** Phishing: a line cast with a whoosh, a plip, and a reel. */
const phish: Recipe = () => {
  const [cast, plip, reel] = [silence(0.75), silence(0.75), silence(0.75)];
  noise(cast, 0, 0.25, sweep(3000, 12000, 0.25), (t) => Math.min(1, t * 6) * 0.7);
  tone(plip, 0.27, 0.07, sweep(900, 1500, 0.06), { volume: decay(1, 20) });
  for (let i = 0; i < 7; i++) noise(reel, 0.38 + i * 0.045, 0.02, 18000, 0.8, true);
  return mixdown([cast, 0.25], [plip, 0.3], [reel, 0.2]);
};

/** Prompt injection (and the other confusing Moves): a woozy, wobbling tone. */
const warble: Recipe = () => {
  const [a, b] = [silence(0.7), silence(0.7)];
  const wobble = (t: number) => 0.8 * (0.6 + 0.4 * Math.sin(2 * Math.PI * 7 * t));
  tone(a, 0, 0.65, 520, { volume: wobble, vibrato: 0.25, vibratoHz: 9 });
  tone(b, 0.05, 0.6, 780, { volume: wobble, duty: 0.25, vibrato: 0.2, vibratoHz: 6 });
  return mixdown([a, 0.25], [b, 0.15]);
};

/** Configuration drift: two voices slowly sliding out of tune. */
const drift: Recipe = () => {
  const [a, b] = [silence(1), silence(1)];
  const fade = (t: number) => Math.min(1, t * 10) * Math.max(0, 1 - t / 0.95);
  tone(a, 0, 0.95, 440, { volume: fade, duty: 0.25, vibrato: 0.01, vibratoHz: 3 });
  tone(b, 0, 0.95, sweep(440, 370, 0.8), { volume: fade });
  return mixdown([a, 0.22], [b, 0.22]);
};

const hit: Recipe = () => {
  const [buf, thump] = [silence(0.2), silence(0.2)];
  noise(buf, 0, 0.12, 8000, decay(1, 25));
  tone(thump, 0, 0.08, sweep(150, 60, 0.08), { volume: decay(1, 20) });
  return mixdown([buf, 0.35], [thump, 0.35]);
};

const critical: Recipe = () => {
  const [buf, thump, ding] = [silence(0.4), silence(0.4), silence(0.4)];
  noise(buf, 0, 0.25, 12000, decay(1, 12));
  tone(thump, 0, 0.15, sweep(200, 50, 0.12), { volume: decay(1.3, 14) });
  tone(ding, 0.02, 0.3, 1760, { volume: decay(0.9, 10), duty: 0.125 });
  return mixdown([buf, 0.4], [thump, 0.4], [ding, 0.2]);
};

/** A miss. */
const whiff: Recipe = () => {
  const buf = silence(0.2);
  noise(buf, 0, 0.18, sweep(8000, 2000, 0.15), (t) => 0.6 * Math.sin(Math.PI * Math.min(1, t / 0.18)));
  return mixdown([buf, 0.3]);
};

/** VM Snapshot: a bright rising arpeggio. */
const restore: Recipe = () => {
  const buf = silence(0.6);
  ["C5", "E5", "G5", "C6"].forEach((n, i) => {
    tone(buf, i * 0.08, i < 3 ? 0.2 : 0.3, note(n), { volume: decay(1, 7), duty: 0.25 });
  });
  return mixdown([buf, 0.3]);
};

/** Playbook: a chord resolving into place. */
const converge: Recipe = () => {
  const [a, b] = [silence(0.7), silence(0.7)];
  tone(a, 0, 0.25, note("G4"), { volume: decay(1, 5), duty: 0.25 });
  tone(b, 0, 0.25, note("B4"), { volume: decay(1, 5), duty: 0.125 });
  tone(a, 0.25, 0.4, note("C5"), { volume: decay(1, 4), duty: 0.25 });
  tone(b, 0.25, 0.4, note("E5"), { volume: decay(1, 4), duty: 0.125 });
  return mixdown([a, 0.25], [b, 0.2]);
};

/** Bug Tracker: thrown in an arc, then a snap as it opens. */
const toss: Recipe = () => {
  const [arc, snap] = [silence(0.6), silence(0.6)];
  tone(arc, 0, 0.45, (t) => 500 + 700 * Math.sin(Math.PI * Math.min(1, t / 0.45)), { volume: 0.7, duty: 0.25 });
  noise(snap, 0.45, 0.1, 16000, decay(1, 30), true);
  return mixdown([arc, 0.22], [snap, 0.3]);
};

/** The ticket wobbles. */
const wobble: Recipe = () => {
  const buf = silence(0.2);
  noise(buf, 0, 0.03, 14000, 0.9, true);
  tone(buf, 0.03, 0.05, 300, { volume: decay(1, 30) });
  noise(buf, 0.1, 0.03, 14000, 0.6, true);
  return mixdown([buf, 0.3]);
};

/** A caught Opponent: a short fanfare. */
const gotcha: Recipe = () => {
  const [lead, bass] = [silence(1.2), silence(1.2)];
  ["G5", "C6", "E6", "G6"].forEach((n, i) => {
    tone(lead, i * 0.09, 0.09, note(n), { volume: 0.9, duty: 0.25 });
  });
  tone(lead, 0.36, 0.6, note("C7"), { volume: decay(1, 3), duty: 0.25, vibrato: 0.01 });
  tone(bass, 0.36, 0.6, note("C4"), { volume: decay(1, 3), shape: "wave" });
  return mixdown([lead, 0.25], [bass, 0.3]);
};

/** The Opponent breaking out of its ticket, or Tux popping out. */
const pop: Recipe = () => {
  const buf = silence(0.35);
  noise(buf, 0, 0.12, 10000, decay(1, 25));
  tone(buf, 0.02, 0.25, sweep(1200, 300, 0.2), { volume: decay(0.9, 8) });
  return mixdown([buf, 0.3]);
};

/** Somebody lost: doom, dooom, doooooom. */
const doom: Recipe = () => {
  const [low, high, rumble] = [silence(3.3), silence(3.3), silence(3.3)];
  let t = 0;
  for (const [n, length] of [
    ["G2", 0.35],
    ["D#2", 0.6],
    ["C2", 2],
  ] as const) {
    const last = n === "C2";
    const power = last ? 0.6 : 1.5;
    const env = (x: number) => Math.min(1, x * 30) * Math.max(0, 1 - x / length) ** power;
    const vibrato = last ? 0.015 : 0;
    tone(low, t, length, hz(midi(n)), { volume: env, shape: "wave", vibrato, vibratoHz: 4 });
    tone(high, t, length, hz(midi(n) + 12), { volume: env, duty: 0.25, vibrato, vibratoHz: 4 });
    t += length + 0.12;
  }
  noise(rumble, 1.2, 2, 600, (x) => 0.4 * Math.max(0, 1 - x / 2));
  return mixdown([low, 0.45], [high, 0.18], [rumble, 0.12]);
};

/** Running away: scurrying blips, then the doom anyway. */
const fled: Recipe = () => {
  const blips = silence(0.5);
  for (let i = 0; i < 6; i++) tone(blips, i * 0.07, 0.05, 1600 - i * 180, { volume: 0.9, duty: 0.25 });
  return concatSamples(mixdown([blips, 0.3]), doom());
};

/** Lightning in The Cloud: a sharp crack, then a rumble that rolls away in waves. */
const thunder: Recipe = () => {
  const [crack, rumble, boom] = [silence(2.4), silence(2.4), silence(2.4)];
  noise(crack, 0, 0.25, sweep(9000, 1500, 0.2), decay(1, 14));
  const rolling = (t: number) => 0.9 * Math.min(1, t * 6) * Math.exp(-t * 1.4) * (0.65 + 0.35 * Math.sin(t * 9));
  noise(rumble, 0.15, 2.2, sweep(700, 180, 2), rolling);
  tone(boom, 0.12, 0.8, sweep(70, 32, 0.7), { volume: decay(1, 3.5), shape: "wave" });
  return mixdown([crack, 0.35], [rumble, 0.35], [boom, 0.4]);
};

/** Cannot reproduce: a shimmer that thins out into nothing. */
const vanish: Recipe = () => {
  const [a, b] = [silence(0.7), silence(0.7)];
  const fading = (t: number) => Math.min(1, t * 20) * Math.max(0, 1 - t / 0.65) ** 2;
  tone(a, 0, 0.65, sweep(1200, 2400, 0.6), { volume: fading, duty: 0.125, vibrato: 0.04, vibratoHz: 17 });
  tone(b, 0.02, 0.6, sweep(1800, 3600, 0.6), {
    volume: (t) => 0.6 * fading(t),
    duty: 0.25,
    vibrato: 0.05,
    vibratoHz: 11,
  });
  return mixdown([a, 0.22], [b, 0.18]);
};

/** Race condition: two voices running the same riff, slipping out of step. */
const race: Recipe = () => {
  const [a, b] = [silence(0.6), silence(0.6)];
  ["C5", "E5", "G5", "C6", "G5", "E5"].forEach((n, i) => {
    tone(a, i * 0.08, 0.06, note(n), { volume: 0.9, duty: 0.25 });
    tone(b, i * 0.08 + i * 0.013, 0.06, note(n) * 1.02, { volume: 0.8 });
  });
  return mixdown([a, 0.2], [b, 0.18]);
};

/** Observer effect: a camera shutter, then a quick zip as it moves. */
const shutter: Recipe = () => {
  const [click, zip] = [silence(0.4), silence(0.4)];
  noise(click, 0, 0.03, 16000, decay(1, 60), true);
  noise(click, 0.06, 0.04, 12000, decay(0.8, 50), true);
  tone(zip, 0.12, 0.2, sweep(400, 2400, 0.18), { volume: decay(0.8, 6), duty: 0.25 });
  return mixdown([click, 0.35], [zip, 0.2]);
};

/** Fork: one blip, then two, then four, then eight, faster and faster. */
const fork: Recipe = () => {
  const buf = silence(0.8);
  let t = 0;
  for (let generation = 0; generation < 4; generation++) {
    const count = 2 ** generation;
    for (let i = 0; i < count; i++) {
      const pitch = hz(midi("C5") + 7 * generation + (i % 2) * 12);
      tone(buf, t + (i * 0.12) / count, 0.1 / count, pitch, { volume: 0.8, duty: 0.25 });
    }
    t += 0.16;
  }
  return mixdown([buf, 0.25]);
};

/** Load average: a buzz that climbs as the run queue fills up. */
const overload: Recipe = () => {
  const [buzz, hiss] = [silence(0.8), silence(0.8)];
  const swell = (t: number) => Math.min(1, t * 5) * Math.max(0, 1 - t / 0.78);
  tone(buzz, 0, 0.75, sweep(80, 320, 0.7), { volume: swell, duty: 0.125 });
  noise(hiss, 0, 0.75, sweep(1000, 6000, 0.7), (t) => 0.4 * Math.min(1, t * 2) * Math.max(0, 1 - t / 0.78));
  return mixdown([buzz, 0.3], [hiss, 0.12]);
};

/** An error: two low, flat buzzes, like a browser refusing a page. */
const denied: Recipe = () => {
  const buf = silence(0.5);
  for (const start of [0, 0.2]) {
    tone(buf, start, 0.15, 140, { volume: decay(1, 4) });
    tone(buf, start, 0.15, 148, { volume: decay(0.6, 4), duty: 0.25 });
  }
  return mixdown([buf, 0.25]);
};

/** Handshake failure: a rising hello answered by the wrong one, then a buzz. */
const handshake: Recipe = () => {
  const [hello, reply] = [silence(0.7), silence(0.7)];
  ["C5", "E5", "G5"].forEach((n, i) => {
    tone(hello, i * 0.06, 0.06, note(n), { volume: 0.8, duty: 0.25 });
  });
  ["F#5", "A#5", "C#6"].forEach((n, i) => {
    tone(reply, 0.2 + i * 0.06, 0.06, note(n), { volume: 0.8, duty: 0.25 });
  });
  tone(reply, 0.42, 0.22, 110, { volume: decay(1, 6) });
  return mixdown([hello, 0.22], [reply, 0.22]);
};

/** Midnight UTC: a clock striking, its last stroke ringing on. */
const chime: Recipe = () => {
  const bell = silence(1.3);
  for (let i = 0; i < 3; i++) {
    const last = i === 2;
    tone(bell, i * 0.32, last ? 0.9 : 0.3, note("E5"), { volume: decay(1, last ? 3 : 9), shape: "wave" });
    tone(bell, i * 0.32, last ? 0.9 : 0.3, note("E5") * 2.76, { volume: decay(0.5, last ? 6 : 14), duty: 0.125 });
  }
  return mixdown([bell, 0.4]);
};

/** Propagation delay: a ping that comes back late, and later, and fainter. */
const ping: Recipe = () => {
  const buf = silence(1.2);
  [
    [0, 1],
    [0.35, 0.55],
    [0.7, 0.3],
    [0.95, 0.15],
  ].forEach(([delay = 0, level = 0], i) => {
    tone(buf, delay, 0.25, note("A5") * (1 - i * 0.01), { volume: decay(level, 12), duty: 0.125 });
  });
  return mixdown([buf, 0.3]);
};

/** It's always DNS: everything powers down at once, with a thud. */
const outage: Recipe = () => {
  const [whine, thud, hiss] = [silence(1.1), silence(1.1), silence(1.1)];
  tone(whine, 0, 0.9, sweep(1600, 60, 0.85), { volume: (t) => Math.max(0, 1 - t / 0.9), duty: 0.25 });
  tone(thud, 0.05, 0.4, sweep(110, 35, 0.35), { volume: decay(1.2, 6), shape: "wave" });
  noise(hiss, 0, 0.5, sweep(8000, 500, 0.45), decay(0.8, 7));
  return mixdown([whine, 0.25], [thud, 0.4], [hiss, 0.2]);
};

/** An Automation runs: a gear ratchets round faster and faster, then an electric zap. */
const cron: Recipe = () => {
  const [ratchet, zap, crackle] = [silence(0.5), silence(0.5), silence(0.5)];
  [0, 0.1, 0.17, 0.22, 0.26, 0.29].forEach((at, i) => {
    noise(ratchet, at, 0.02, 14000, decay(0.6 + i * 0.08, 60), true);
  });
  tone(zap, 0.3, 0.15, sweep(2400, 500, 0.14), { volume: decay(1, 12), duty: 0.125 });
  noise(crackle, 0.3, 0.12, sweep(12000, 3000, 0.12), decay(0.8, 18), true);
  return mixdown([ratchet, 0.35], [zap, 0.2], [crackle, 0.15]);
};

/** Port scan: knock knock, two hard raps on a door, each a woody crack over a buzzing low thud. */
const knock: Recipe = () => {
  const [crack, thud] = [silence(0.45), silence(0.45)];
  for (const start of [0, 0.17]) {
    noise(crack, start, 0.05, 6000, decay(1, 60));
    tone(thud, start, 0.09, sweep(220, 90, 0.08), { volume: decay(1, 30), duty: 0.25 });
    tone(thud, start, 0.09, sweep(233, 95, 0.08), { volume: decay(0.7, 30), duty: 0.125 });
  }
  return mixdown([crack, 0.45], [thud, 0.4]);
};

/** A press that sets off no other sound: a light, bright cling. */
const cling: Recipe = () => {
  const [tick, bell] = [silence(0.18), silence(0.18)];
  noise(tick, 0, 0.015, 16000, decay(0.6, 120), true);
  tone(bell, 0, 0.16, note("E7"), { volume: decay(1, 28), duty: 0.125 });
  tone(bell, 0.025, 0.14, note("B7"), { volume: decay(0.6, 32), duty: 0.125 });
  return mixdown([tick, 0.1], [bell, 0.14]);
};

/** The overworld: walking into something, a dull low thud. */
const bump: Recipe = () => {
  const thud = silence(0.14);
  tone(thud, 0, 0.12, sweep(150, 70, 0.1), { volume: decay(1, 28), duty: 0.5 });
  return mixdown([thud, 0.5]);
};

/** The overworld: an Opponent spots you, a quick rising two-note blip. */
const spotted: Recipe = () => {
  const blip = silence(0.2);
  tone(blip, 0, 0.06, note("E6"), { volume: decay(1, 12), duty: 0.25 });
  tone(blip, 0.07, 0.09, note("B6"), { volume: decay(1, 16), duty: 0.25 });
  return mixdown([blip, 0.18]);
};

export const EFFECTS: Readonly<Record<string, Recipe>> = {
  spotted,
  schwoom,
  shield,
  explosion,
  bisect,
  glitch,
  phish,
  warble,
  drift,
  hit,
  critical,
  whiff,
  restore,
  converge,
  throw: toss,
  wobble,
  gotcha,
  pop,
  doom,
  fled,
  thunder,
  vanish,
  race,
  shutter,
  fork,
  overload,
  denied,
  handshake,
  chime,
  ping,
  outage,
  cron,
  cling,
  knock,
  bump,
};
