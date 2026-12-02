import { expect, test } from "bun:test";
import { BOX_WIDTH, BOXES, ICONS } from "../src/field";
import { CONSOLE_COLUMNS, CONSOLE_ROWS, kernelPanic, leds, PanicConsole, StampCard } from "../src/finales";
import { Framebuffer } from "../src/framebuffer";
import type { BattleEvent, Outcome } from "../src/model";
import { SeededRandom } from "../src/rng";
import type { BattleScene } from "../src/scenes/battle";
import { advance, headlessGame, settle } from "../tools/headless";

async function ended(outcome: Outcome, instant = false) {
  const game = await headlessGame({ rng: new SeededRandom(1), opponent: "bug", instant });
  settle(game);
  const s = game.scene as BattleScene;
  s.battle.outcome = outcome;
  const event = {
    text: "x",
    subject: "RESPONDER",
    responder: s.battle.responder,
    opponent: s.battle.opponent,
    kind: "fled",
  } as BattleEvent;
  (s as unknown as { play(e: BattleEvent[]): void }).play([event]);
  return { game, s, console: () => s.field.finale as PanicConsole };
}

function untilBanner(game: Awaited<ReturnType<typeof headlessGame>>, s: BattleScene): void {
  for (let i = 0; i < 600 && !(s.field.banner && !s.menu.typing); i++) {
    advance(game, 1 / 60);
    if (s.menu.waiting && !s.menu.typing) game.input({ command: "confirm" });
  }
}

test("Won: confetti drifts down after the banner", async () => {
  const { game, s } = await ended("won");
  untilBanner(game, s);
  advance(game, 0.2);
  expect(s.field.effects.particleCount).toBeGreaterThan(60);
  expect(s.field.alarm).toBe(false);
});

test("Caught: the stamp lands on the ticket in three shrinking frames", async () => {
  const { game, s } = await ended("caught");
  untilBanner(game, s);
  expect(s.field.finale).toBeInstanceOf(StampCard);
  const sizes: number[] = [];
  for (let i = 0; i < 60; i++) {
    advance(game, 1 / 60);
    const scale = (s.field.finale as StampCard).scale;
    if (scale && sizes.at(-1) !== scale) sizes.push(scale);
  }
  expect(sizes.length).toBe(3);
  expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
});

test("Lost: the console prints, wraps at 40 columns and scrolls", async () => {
  const { game, s, console } = await ended("lost");
  untilBanner(game, s);
  advance(game, 0.3);
  expect(console().fade).toBeLessThan(1);
  expect(console().printed.length).toBe(0);
  advance(game, 0.5);
  expect(console().printed.length).toBeGreaterThan(0);
  const early = console().printed.length;
  advance(game, 0.3);
  expect(console().printed.length).toBeGreaterThan(early);
  advance(game, 3);
  const all = console().printed;
  expect(all.every((l) => [...l].length <= CONSOLE_COLUMNS)).toBe(true);
  expect(all.length).toBeGreaterThan(kernelPanic("tux").length);
  expect(console().visible).toEqual(all.slice(-CONSOLE_ROWS));
  expect(console().visible.length).toBe(CONSOLE_ROWS);
  expect(console().visible.at(-1)).toContain("exitcode=0x0000000b ]---".slice(-CONSOLE_COLUMNS % 25));
  expect(s.field.alarm).toBe(false);
});

test("the keyboard LEDs blink Caps and Scroll Lock together every 0.2 s, Num Lock stays off", () => {
  const seen = new Set<boolean>();
  for (let t = 0; t < 2; t += 0.05) {
    const l = leds(t);
    expect(l.num).toBe(false);
    expect(l.caps).toBe(l.scroll);
    seen.add(l.caps);
  }
  expect(seen.size).toBe(2);
  expect(leds(0.1).caps).not.toBe(leds(0.3).caps);
  expect(leds(0.05).caps).toBe(leds(0.45).caps);
});

test("the console draws over the field but leaves the lines readable", () => {
  const c = new PanicConsole();
  c.fade = 1;
  c.print("hello");
  const fb = new Framebuffer();
  c.draw(fb, 0);
  expect(fb.pixels.some((p) => p !== 0xff000000)).toBe(true);
});

test("Fled: the alarm holds after the banner; Won and Lost have none", async () => {
  const fled = await ended("fled");
  untilBanner(fled.game, fled.s);
  advance(fled.game, 3);
  expect(fled.s.field.alarm).toBe(true);
  // held steady, not pulsing like the low-HP alarm
  expect(fled.s.field.moment(0).alarm && fled.s.field.moment(0.3).alarm).toBe(true);
  const lost = await ended("lost");
  untilBanner(lost.game, lost.s);
  expect(lost.s.field.alarm).toBe(false);
});

test("instant mode finishes every Finale at once", async () => {
  const lost = await ended("lost", true);
  untilBanner(lost.game, lost.s);
  expect(lost.console().printed.length).toBeGreaterThan(kernelPanic("tux").length);
  expect(lost.console().fade).toBe(1);
  const won = await ended("won", true);
  untilBanner(won.game, won.s);
  expect(won.s.field.effects.particleCount).toBeGreaterThan(0);
});

test("a new Battle starts clean after each Finale, and a Finale doesn't block it", async () => {
  for (const outcome of ["won", "caught", "lost", "fled"] as const) {
    const { game, s } = await ended(outcome);
    untilBanner(game, s);
    advance(game, 0.4);
    game.input({ command: "restart" });
    const next = game.scene as BattleScene;
    expect(next).not.toBe(s);
    expect(next.field.finale).toBeNull();
    expect(next.field.alarm).toBe(false);
    expect(next.field.effects.count).toBe(0);
    advance(game, 0.5);
    expect(next.field.alarm).toBe(false);
  }
});

test("Caught: the resting ticket keeps clear of the banner, both status boxes and the icons", async () => {
  const { game, s } = await ended("caught");
  untilBanner(game, s);
  const { x, y, w, h } = (s.field.finale as StampCard).rect;
  const hits = (r: { x: number; y: number; w: number; h: number }) =>
    x < r.x + r.w && r.x < x + w && y < r.y + r.h && r.y < y + h;
  expect(y + h).toBeLessThanOrEqual(BOXES.OPPONENT.y + BOXES.OPPONENT.h);
  expect(hits({ ...BOXES.RESPONDER, w: BOX_WIDTH + 8 })).toBe(false);
  expect(hits({ ...BOXES.OPPONENT, w: BOX_WIDTH + 8 })).toBe(false);
  for (const icon of Object.values(ICONS)) expect(hits(icon)).toBe(false);
  expect(x + w).toBeLessThanOrEqual(240);
});

test("the START menu pauses a Finale", async () => {
  const { game, s, console } = await ended("lost");
  untilBanner(game, s);
  advance(game, 0.8);
  const printed = console().printed.length;
  game.input({ command: "back" });
  expect(s.startMenu.open).toBe(true);
  advance(game, 1);
  expect(console().printed.length).toBe(printed);
  game.input({ command: "back" });
  advance(game, 0.3);
  expect(console().printed.length).toBeGreaterThan(printed);
});
