import { expect, test } from "bun:test";
import { MOVES } from "../src/content";
import { Framebuffer } from "../src/framebuffer";
import type { BattleEvent } from "../src/model";
import {
  CARD_HEIGHT,
  CARD_SIZE,
  COMMIT,
  commitRow,
  DOT,
  drawCalendarPage,
  drawChecklist,
  drawCommit,
  drawCommits,
  drawDiffHunk,
  drawPushArrow,
  HUNK_HEIGHT,
  HUNK_SIZE,
  PAGE_HEIGHT,
  PAGE_SIZE,
  TICK,
} from "../src/props";
import { SeededRandom } from "../src/rng";
import { type BattleScene, soundFor } from "../src/scenes/battle";
import { advance, FRAME, headlessGame, settle } from "../tools/headless";

const painted = (fb: Framebuffer) => fb.pixels.filter((p) => p !== 0).length;

test("a commit row spreads evenly inside its room, and draws only there", () => {
  const xs = commitRow(90, 150, 8);
  expect(xs).toHaveLength(8);
  expect(xs[0]).toBeGreaterThanOrEqual(90);
  expect((xs[7] ?? 0) + DOT).toBeLessThanOrEqual(150);
  const gaps = xs.slice(1).map((x, i) => x - (xs[i] ?? 0));
  expect(new Set(gaps).size).toBe(1);
  expect(Math.min(...gaps)).toBeGreaterThan(DOT);

  const fb = new Framebuffer();
  drawCommits(
    fb,
    xs,
    50,
    xs.map(() => COMMIT),
  );
  expect(painted(fb)).toBeGreaterThan(0);
  for (let y = 0; y < fb.height; y++) {
    for (let x = 0; x < fb.width; x++) {
      if (fb.get(x, y) !== 0) expect(x >= 85 && x < 155 && y >= 49 && y <= 56).toBe(true);
    }
  }
});

test("a commit is a rounded square", () => {
  const fb = new Framebuffer();
  drawCommit(fb, 10, 10, COMMIT);
  expect(painted(fb)).toBe(DOT * DOT - 4);
});

test("the calendar page is about 20×24 and its colon ticks", () => {
  expect(PAGE_SIZE.width).toBeGreaterThanOrEqual(20);
  expect(PAGE_SIZE.width).toBeLessThanOrEqual(22);
  expect(PAGE_HEIGHT).toBe(24);
  const [on, off] = [true, false].map((colon) => {
    const fb = new Framebuffer();
    drawCalendarPage(fb, 20, 20, colon);
    return fb;
  });
  expect(on?.pixels).not.toEqual(off?.pixels);
  expect(painted(on as Framebuffer)).toBe(PAGE_SIZE.width * PAGE_HEIGHT);
});

test("the push arrow draws, and its ghost has other colours", () => {
  const [a, b] = [false, true].map((ghost) => {
    const fb = new Framebuffer();
    drawPushArrow(fb, 100, 60, -0.4, ghost);
    return fb;
  });
  expect(painted(a as Framebuffer)).toBeGreaterThan(40);
  expect(painted(a as Framebuffer)).toBe(painted(b as Framebuffer));
  expect(a?.pixels).not.toEqual(b?.pixels);
});

test("Friday hotfix's explosion is cued by the animation, not by its Event", () => {
  const event = (id: keyof typeof MOVES) => ({ kind: "move_used", move: MOVES[id] }) as unknown as BattleEvent;
  expect(soundFor(event("friday_hotfix"))).toBeUndefined();
  expect(soundFor(event("git_bisect"))).toBe("bisect");
});

test("the diff hunk grows row by row, wipes its red rows and folds away", () => {
  const draw = (shown: number, wiped = 0, fold = 0) => {
    const fb = new Framebuffer();
    drawDiffHunk(fb, 20, 20, shown, wiped, fold);
    return fb;
  };
  const [one, five, wiped, folded] = [draw(1), draw(5), draw(5, 1), draw(5, 0, 1)];
  expect(painted(five)).toBe(HUNK_SIZE.width * HUNK_HEIGHT);
  expect(five.pixels).not.toEqual(one.pixels);
  expect(wiped.pixels).not.toEqual(five.pixels);
  expect(painted(folded)).toBe(0);
  for (let y = 0; y < 160; y++) {
    for (let x = 0; x < 240; x++) {
      if (five.get(x, y) !== 0)
        expect(x >= 20 && x < 20 + HUNK_SIZE.width && y >= 20 && y < 20 + HUNK_HEIGHT).toBe(true);
    }
  }
});

test("the checklist ticks its boxes one by one", () => {
  const draw = (ticks: number) => {
    const fb = new Framebuffer();
    drawChecklist(fb, 20, 20, ticks);
    return fb;
  };
  const ticked = (fb: Framebuffer) => fb.pixels.filter((p) => p === TICK).length;
  expect(ticked(draw(0))).toBe(0);
  expect(ticked(draw(2))).toBe(2 * ticked(draw(1)));
  expect(painted(draw(3))).toBe(CARD_SIZE.width * CARD_HEIGHT);
});

async function turn(seed: number, key: "pick3" | "pick4") {
  const game = await headlessGame({ rng: new SeededRandom(seed), opponent: "bug" });
  settle(game);
  const s = game.scene as BattleScene;
  for (const command of ["pick1", key] as const) {
    game.input({ command });
    advance(game, FRAME);
    while (s.menu.pressed !== null) advance(game, FRAME);
  }
  const log = { propsAtMove: 0, firstSound: [] as string[], propsAtHit: -1, maxProps: 0, soundsAtMove: [] as string[] };
  for (let i = 0; i < 3000 && s.screen === "busy"; i++) {
    advance(game, FRAME);
    if (s.menu.waiting && !s.menu.typing) game.input({ command: "confirm" });
    log.maxProps = Math.max(log.maxProps, s.field.props.length);
    if (i === 20) {
      log.propsAtMove = s.field.props.length;
      log.soundsAtMove = [...game.audio.played];
    }
    if (log.propsAtHit < 0 && game.audio.played.some((n) => n === "hit" || n === "critical")) {
      log.propsAtHit = s.field.props.length;
    }
  }
  return { game, s, log };
}

test("git bisect's commits appear with the Move, are gone before the hit-stop, and never outlive the Turn", async () => {
  const { s, log, game } = await turn(1, "pick4");
  expect(log.propsAtMove).toBeGreaterThan(0);
  expect(game.audio.played).toContain("bisect");
  expect(log.propsAtHit).toBe(0);
  expect(s.screen).toBe("actions");
  expect(s.field.props).toHaveLength(0);
});

test("Friday hotfix: the page waits, the explosion goes off at the push, before the hit", async () => {
  let hit = 0;
  let miss = 0;
  for (let seed = 1; seed < 40 && (!hit || !miss); seed++) {
    const { game, s, log } = await turn(seed, "pick3");
    const played = game.audio.played;
    expect(log.propsAtMove).toBeGreaterThan(0);
    expect(log.soundsAtMove).not.toContain("explosion");
    expect(played).toContain("explosion");
    const missed = played.includes("whiff");
    if (missed) {
      miss++;
      expect(played.indexOf("explosion")).toBeLessThan(played.indexOf("whiff"));
    } else {
      hit++;
      const impact = played.findIndex((n) => n === "hit" || n === "critical");
      expect(played.indexOf("explosion")).toBeLessThan(impact);
      expect(log.propsAtHit).toBe(0);
    }
    expect(s.field.props).toHaveLength(0);
  }
  expect(hit).toBeGreaterThan(0);
  expect(miss).toBeGreaterThan(0);
});

test("instant mode finishes a git bisect, Patch or CIS Hardening Turn at once, leaving no prop", async () => {
  for (const key of ["pick4", "pick1", "pick2"] as const) {
    const game = await headlessGame({ rng: new SeededRandom(3), opponent: "bug", instant: true });
    settle(game);
    const s = game.scene as BattleScene;
    for (const command of ["pick1", key] as const) game.input({ command });
    expect(s.screen).toBe("actions");
    expect(s.field.props).toHaveLength(0);
  }
});

for (const [id, key] of [
  ["Patch", "pick1"],
  ["CIS Hardening", "pick2"],
] as const) {
  test(`${id} shows a prop with the Move and leaves none behind`, async () => {
    const game = await headlessGame({ rng: new SeededRandom(1), opponent: "bug" });
    settle(game);
    const s = game.scene as BattleScene;
    for (const command of ["pick1", key] as const) {
      game.input({ command });
      advance(game, FRAME);
      while (s.menu.pressed !== null) advance(game, FRAME);
    }
    let max = 0;
    for (let i = 0; i < 3000 && s.screen === "busy"; i++) {
      advance(game, FRAME);
      if (s.menu.waiting && !s.menu.typing) game.input({ command: "confirm" });
      max = Math.max(max, s.field.props.length);
    }
    expect(max).toBeGreaterThan(0);
    expect(s.field.props).toHaveLength(0);
  });
}
