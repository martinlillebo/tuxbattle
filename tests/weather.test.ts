import { expect, test } from "bun:test";
import { Cloud, lastStrike, strikeTime } from "../src/arenas/cloud";
import type { Moment } from "../src/arenas/common";
import { Route } from "../src/arenas/route";
import { Framebuffer } from "../src/framebuffer";
import { SeededRandom } from "../src/rng";
import type { BattleScene } from "../src/scenes/battle";
import { advance, headlessGame } from "../tools/headless";

const FRAME = 1 / 60;
const at = (t: number, weather = true): Moment => ({ t, alarm: false, low: false, spike: 0, weather });

function strikesIn(seconds: number, weather: boolean): number[] {
  const cloud = new Cloud();
  const found: number[] = [];
  let prev = at(0, weather);
  for (let i = 1; i * FRAME < seconds; i++) {
    const next = at(i * FRAME, weather);
    if (cloud.cue(prev, next) === "thunder") found.push(next.t);
    prev = next;
  }
  return found;
}

test("strikes fall 7 to 15 seconds apart", () => {
  for (let n = 0; n < 500; n++) {
    const gap = strikeTime(n + 1) - strikeTime(n);
    expect(gap).toBeGreaterThanOrEqual(7);
    expect(gap).toBeLessThanOrEqual(15);
  }
});

test("lastStrike names the latest strike at or before t", () => {
  for (let t = 0; t < 200; t += 0.37) {
    const s = lastStrike(t);
    expect(s.at).toBeLessThanOrEqual(t);
    expect(strikeTime(s.n + 1)).toBeGreaterThan(t);
  }
});

test("cue gives thunder exactly once per strike, frame by frame", () => {
  const found = strikesIn(120, true);
  const expected: number[] = [];
  for (let n = 0; strikeTime(n) < 120 - FRAME; n++) if (strikeTime(n) > 0) expected.push(strikeTime(n));
  expect(found.length).toBe(expected.length);
  found.forEach((t, i) => {
    expect(t - (expected[i] as number)).toBeLessThan(FRAME + 1e-9);
  });
});

test("no thunder without Weather", () => {
  expect(strikesIn(60, false)).toEqual([]);
});

function lit(cloud: Cloud, t: number): boolean {
  const plain = new Framebuffer(240, 160);
  const flash = new Framebuffer(240, 160);
  cloud.draw(plain, at(strikeTime(3) + 5));
  cloud.draw(flash, at(t));
  return flash.get(2, 100) >>> 0 > plain.get(2, 100) >>> 0 && (flash.get(2, 100) & 0xff) > 0xc0;
}

test("the flash lasts 0.2 seconds and comes once per strike", () => {
  const cloud = new Cloud();
  const s = strikeTime(3);
  let frames = 0;
  let runs = 0;
  let was = false;
  for (let t = s - 2; t < s + 8; t += FRAME) {
    const now = lit(cloud, t);
    if (now) frames++;
    if (now && !was) runs++;
    was = now;
  }
  expect(runs).toBe(1);
  expect(frames * FRAME).toBeGreaterThan(0.2 - 2 * FRAME);
  expect(frames * FRAME).toBeLessThan(0.2 + 2 * FRAME);
});

function rainPixels(weather: boolean): number {
  const fb = new Framebuffer(240, 160);
  fb.pixels.fill(0xff000000);
  new Route().front?.(fb, at(3.3, weather));
  return fb.pixels.filter((c) => c !== 0xff000000).length;
}

test("rain falls only with Weather", () => {
  expect(rainPixels(false)).toBe(0);
  expect(rainPixels(true)).toBeGreaterThan(100);
});

test("in a Battle on The Cloud, the first strike plays thunder", async () => {
  const game = await headlessGame({
    opponent: "bug",
    settings: { musicLevel: 0, sound: true, textSpeed: 1, arena: 4, weather: true },
  });
  expect(game.audio.played).not.toContain("thunder");
  advance(game, strikeTime(0) + 1);
  expect(game.audio.played).toContain("thunder");
});

test("hit-stops hold back the storm's clock, and every strike still thunders exactly once", async () => {
  const game = await headlessGame({
    rng: new SeededRandom(5),
    opponent: "expired_cert",
    settings: { musicLevel: 0, sound: true, textSpeed: 1, arena: 4, weather: true },
  });
  const scene = game.scene as BattleScene;
  for (let i = 0; i < 4000 && !scene.battle.over; i++) {
    if (scene.screen === "actions") game.input({ command: "pick1" });
    else if (scene.screen === "fight") game.input({ command: "pick4" });
    else if (scene.menu.waiting && !scene.menu.typing) game.input({ command: "confirm" });
    advance(game, FRAME * 6);
  }
  const hits = game.audio.played.filter((name) => name === "hit" || name === "critical").length;
  expect(hits).toBeGreaterThan(3);
  let strikes = 0;
  for (let n = 0; strikeTime(n) <= scene.clock; n++) if (strikeTime(n) > 0) strikes++;
  expect(strikes).toBeGreaterThan(1);
  expect(game.audio.played.filter((name) => name === "thunder").length).toBe(strikes);
});
