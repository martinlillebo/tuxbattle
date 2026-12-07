import { expect, test } from "bun:test";
import { MOVES } from "../src/content";
import { drawTiny } from "../src/draw";
import { BOX_WIDTH, BOXES, ICONS, TAIL } from "../src/field";
import { Framebuffer } from "../src/framebuffer";
import { moveAnimation } from "../src/move-animations";
import {
  BOMB_RADIUS,
  CLOCK_GREEN,
  CLOCK_SIZE,
  drawClockStrip,
  drawHaikuCard,
  drawMagnifier,
  drawMiniBomb,
  drawPadlock,
  forkSlots,
  HAIKU_CHARS,
  HAIKU_SIZE,
  PADLOCK_SIZE,
} from "../src/opponent-props";
import { SeededRandom } from "../src/rng";
import type { BattleScene } from "../src/scenes/battle";
import { Task } from "../src/script";
import { FRAME, headlessGame, settle } from "../tools/headless";

function inked(draw: (fb: Framebuffer) => void): { x0: number; x1: number; y0: number; y1: number } {
  const fb = new Framebuffer();
  draw(fb);
  const b = { x0: 999, x1: -1, y0: 999, y1: -1 };
  for (let y = 0; y < fb.height; y++) {
    for (let x = 0; x < fb.width; x++) {
      if (fb.get(x, y) === 0) continue;
      b.x0 = Math.min(b.x0, x);
      b.x1 = Math.max(b.x1, x);
      b.y0 = Math.min(b.y0, y);
      b.y1 = Math.max(b.y1, y);
    }
  }
  return b;
}

test("the apostrophe renders as a two-pixel mark", () => {
  const b = inked((fb) => drawTiny(fb, "'", 10, 10, 0xffffffff));
  expect(b).toEqual({ x0: 11, x1: 11, y0: 10, y1: 11 });
});

test("the props draw inside their sizes", () => {
  const clock = inked((fb) => drawClockStrip(fb, 20, 20, "23:59:58", CLOCK_GREEN));
  expect(clock).toEqual({ x0: 20, x1: 20 + CLOCK_SIZE.width - 1, y0: 20, y1: 20 + CLOCK_SIZE.height - 1 });
  for (const open of [0, 1]) {
    const lock = inked((fb) => drawPadlock(fb, 20, 20, open));
    expect(lock.x1).toBeLessThanOrEqual(20 + PADLOCK_SIZE.width);
    expect(lock.y1).toBe(20 + PADLOCK_SIZE.height - 1);
  }
  const card = inked((fb) => drawHaikuCard(fb, 20, 20, HAIKU_CHARS));
  expect(card).toEqual({ x0: 20, x1: 20 + HAIKU_SIZE.width - 1, y0: 20, y1: 20 + HAIKU_SIZE.height - 1 });
  expect(inked((fb) => drawMiniBomb(fb, 50, 50, true)).x1).toBeLessThan(62);
  expect(inked((fb) => drawMagnifier(fb, 50, 50)).x0).toBeGreaterThan(25);
});

test("the Fork copies stay in the open space, clear of both status boxes and the icons", async () => {
  const game = await headlessGame({ rng: new SeededRandom(1), opponent: "fork_bomb" });
  settle(game);
  const s = game.scene as BattleScene;
  const r = BOMB_RADIUS;
  const boxes = [
    { x: BOXES.OPPONENT.x, y: BOXES.OPPONENT.y, w: BOX_WIDTH + TAIL, h: BOXES.OPPONENT.h },
    { x: BOXES.RESPONDER.x - TAIL, y: BOXES.RESPONDER.y, w: BOX_WIDTH + TAIL, h: BOXES.RESPONDER.h },
    ...Object.values(ICONS),
  ];
  for (const slot of forkSlots(s.field.bounds("OPPONENT"))) {
    expect(slot.y - r).toBeGreaterThanOrEqual(0);
    for (const b of boxes) {
      const apart =
        slot.x + r + 2 < b.x || slot.x - r - 2 > b.x + b.w || slot.y + r + 2 < b.y || slot.y - r - 2 > b.y + b.h;
      expect(apart).toBe(true);
    }
  }
});

for (const [id, opponent] of [
  ["fork", "fork_bomb"],
  ["load_average", "fork_bomb"],
  ["resource_exhaustion", "fork_bomb"],
  ["swap_storm", "fork_bomb"],
  ["observer_effect", "heisenbug"],
  ["midnight_utc", "expired_cert"],
  ["always_dns", "dns"],
  ["invoice_exe", "unpatched_server"],
  ["cryptominer", "unpatched_server"],
  ["skip_reboot", "unpatched_server"],
  ["port_scan", "unpatched_server"],
] as const) {
  test(`${id} shows props during its Move animation and leaves none`, async () => {
    const game = await headlessGame({ rng: new SeededRandom(1), opponent });
    settle(game);
    const s = game.scene as BattleScene;
    const ctx = (s as unknown as { ctx: Parameters<NonNullable<ReturnType<typeof moveAnimation>>["play"]>[0] }).ctx;
    const task = new Task(moveAnimation(id)?.play(ctx, "OPPONENT", { ...MOVES[id], id }) as never);
    let max = 0;
    let seconds = 0;
    for (; seconds < 600 && !task.done; seconds++) {
      task.step(FRAME);
      max = Math.max(max, s.field.props.length);
    }
    expect(task.done).toBe(true);
    const strike = (s as unknown as { strike?: (hits: boolean) => never }).strike;
    if (strike) {
      const flight = new Task(strike(false));
      for (; seconds < 600 && !flight.done; seconds++) flight.step(FRAME);
      expect(flight.done).toBe(true);
    }
    expect(max).toBeGreaterThan(0);
    expect(s.field.props).toHaveLength(0);
    expect(s.field.actors.OPPONENT.visible).toBe(true);
    expect(s.field.actors.OPPONENT.dx + 0).toBe(0);
    expect(seconds * FRAME).toBeLessThan(2);
  });
}
