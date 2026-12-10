import { afterEach, beforeEach, expect, test } from "bun:test";
import { OPEN_PLAN, seconds, BATTLE_IN_PRODUCTION as TRACK } from "../src/audio/music";
import { WebAudio } from "../src/audio/webaudio";

/** Just enough of an AudioContext to see which buffers are made and when sources start and stop. */
class FakeContext {
  static last: FakeContext;
  currentTime = 0;
  state = "running";
  readonly destination = {};
  readonly buffers: number[] = [];
  readonly sources: { buffer: { length: number } | null; loop: boolean; at?: number; stopped: boolean }[] = [];

  constructor() {
    FakeContext.last = this;
  }

  resume() {
    return Promise.resolve();
  }

  createGain() {
    return { gain: { value: 1 }, connect() {} };
  }

  createBuffer(_channels: number, length: number) {
    this.buffers.push(length);
    const data = new Float32Array(length);
    return { length, getChannelData: () => data };
  }

  createBufferSource() {
    const source = {
      buffer: null,
      loop: false,
      at: undefined as number | undefined,
      stopped: false,
      connect() {},
      start(at = 0) {
        source.at = at;
      },
      stop() {
        source.stopped = true;
      },
    };
    this.sources.push(source);
    return source;
  }
}

const original = globalThis.AudioContext;
beforeEach(() => {
  globalThis.AudioContext = FakeContext as unknown as typeof AudioContext;
});
afterEach(() => {
  globalThis.AudioContext = original;
});

const INTRO = seconds(TRACK, TRACK.intro);
const loops = (c: FakeContext) => c.sources.filter((s) => s.loop);
const loopRenders = (c: FakeContext) => c.buffers.filter((n) => n > 2_000_000).length;
const officeRenders = (c: FakeContext) => c.buffers.filter((n) => n > 1_000_000 && n < 2_000_000).length;

async function until(condition: () => boolean): Promise<void> {
  for (let i = 0; i < 400 && !condition(); i++) await Bun.sleep(10);
}

function playing(): [WebAudio, FakeContext] {
  const audio = new WebAudio();
  audio.unlock();
  audio.music(0.5);
  return [audio, FakeContext.last];
}

test("the loop starts exactly where the intro ends, rendered in the background", async () => {
  const [, c] = playing();
  expect(loops(c)).toHaveLength(0);
  await until(() => loops(c).length > 0);
  expect(loops(c)).toHaveLength(1);
  expect(loops(c)[0]?.at).toBeCloseTo(0.05 + INTRO, 6);
});

test("a loop that finishes rendering late starts at once", async () => {
  const [, c] = playing();
  c.currentTime = 100;
  await until(() => loops(c).length > 0);
  expect(loops(c)[0]?.at).toBe(100);
});

test("the loop renders once, and only the current playback gets it", async () => {
  const [audio, c] = playing();
  audio.restartMusic();
  audio.restartMusic();
  await until(() => loops(c).length > 0);
  await Bun.sleep(50);
  expect(loopRenders(c)).toBe(1);
  expect(loops(c)).toHaveLength(1);
  const intros = c.sources.filter((s) => !s.loop);
  expect(intros.map((s) => s.stopped)).toEqual([true, true, false]);
  audio.restartMusic();
  await until(() => loops(c).length > 1);
  expect(loopRenders(c)).toBe(1);
});

test("music switched off while the loop renders never starts it", async () => {
  const [audio, c] = playing();
  audio.music(0);
  await until(() => loopRenders(c) > 0);
  await Bun.sleep(50);
  expect(loops(c)).toHaveLength(0);
});

test("switching Track while playing stops the old one and starts the new one from its start", async () => {
  const [audio, c] = playing();
  await until(() => loops(c).length > 0);
  audio.track("office");
  expect(c.sources.every((s) => s.stopped)).toBe(true);
  await until(() => loops(c).length > 1);
  expect(loops(c)).toHaveLength(2);
  expect(loops(c)[1]?.stopped).toBe(false);
  expect(c.sources.filter((s) => !s.loop)).toHaveLength(1);
  expect(officeRenders(c)).toBe(1);
  audio.track("battle");
  await until(() => loops(c).length > 2);
  expect(loopRenders(c)).toBe(1);
});

test("the office Track has no intro: its loop starts straight away", async () => {
  const audio = new WebAudio();
  audio.unlock();
  const c = FakeContext.last;
  audio.track("office");
  audio.music(0.5);
  await until(() => loops(c).length > 0);
  expect(c.sources.filter((s) => !s.loop)).toHaveLength(0);
  expect(c.buffers.every((n) => n > 0)).toBe(true);
  expect(loops(c)[0]?.at).toBeCloseTo(0.05 + seconds(OPEN_PLAN, OPEN_PLAN.intro), 6);
});

test("a Track chosen while the music is off plays when it starts", async () => {
  const audio = new WebAudio();
  audio.unlock();
  const c = FakeContext.last;
  audio.track("office");
  expect(c.sources).toHaveLength(0);
  audio.music(0.5);
  await until(() => loops(c).length > 0);
  expect(officeRenders(c)).toBe(1);
  expect(loopRenders(c)).toBe(0);
});
