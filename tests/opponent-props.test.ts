import { expect, test } from "bun:test";
import { MOVES } from "../src/content";
import { drawTiny } from "../src/draw";
import { BOX_WIDTH, BOXES, ICONS, TAIL } from "../src/field";
import { Framebuffer } from "../src/framebuffer";
import { moveAnimation } from "../src/move-animations";
import {
  BOMB_RADIUS,
  CI_SIZE,
  CLOCK_GREEN,
  CLOCK_SIZE,
  drawCiStrip,
  drawClockStrip,
  drawCrackedLock,
  drawHaikuCard,
  drawHand,
  drawInjectionCard,
  drawLaptop,
  drawLoopArrow,
  drawMagnifier,
  drawMiniBomb,
  drawPadlock,
  drawSelfSigned,
  drawSshdConfig,
  drawWarningCard,
  forkSlots,
  HAIKU_CHARS,
  HAIKU_SIZE,
  HAND_SIZE,
  INJECT_SIZE,
  LAPTOP_SIZE,
  LOCK_SIZE,
  LOOP_WIDTH,
  PADLOCK_SIZE,
  SELF_SIGNED_SIZE,
  SSHD_SIZE,
  WARNING_SIZE,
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
  const injection = inked((fb) => drawInjectionCard(fb, 20, 20, 1, 15, 1, 3));
  expect(injection).toEqual({ x0: 20, x1: 20 + INJECT_SIZE.width - 1, y0: 20, y1: 20 + INJECT_SIZE.height - 1 });
  const sshd = inked((fb) => drawSshdConfig(fb, 20, 20, 2, 1, 0));
  expect(sshd).toEqual({ x0: 20, x1: 20 + SSHD_SIZE.width - 1, y0: 20, y1: 20 + SSHD_SIZE.height - 1 });
  const drifted = inked((fb) => drawSshdConfig(fb, 40, 20, 2, null, 1));
  expect(drifted.x0).toBeGreaterThanOrEqual(40 - 18);
  expect(drifted.x1).toBeLessThan(40 + SSHD_SIZE.width);
  const cracked = inked((fb) => drawCrackedLock(fb, 20, 20, 1));
  expect(cracked.x0).toBeGreaterThanOrEqual(20 - 3);
  expect(cracked.x1).toBeLessThan(20 + LOCK_SIZE.width + 3);
  expect(cracked.y1).toBe(20 + LOCK_SIZE.height - 1);
  const arrow = inked((fb) => drawLoopArrow(fb, 20, 20, 1));
  expect(arrow.x0).toBe(20);
  expect(arrow.x1).toBe(20 + LOOP_WIDTH - 1);
  for (const screen of ["bug", "blank", "ok"] as const) {
    const laptop = inked((fb) => drawLaptop(fb, 20, 20, screen));
    expect(laptop).toEqual({ x0: 20, x1: 20 + LAPTOP_SIZE.width - 1, y0: 20, y1: 20 + LAPTOP_SIZE.height - 1 });
  }
  const warn = inked((fb) => drawWarningCard(fb, 20, 20, null, true));
  expect(warn).toEqual({ x0: 20, x1: 20 + WARNING_SIZE.width - 1, y0: 20, y1: 20 + WARNING_SIZE.height - 1 });
  const cert = inked((fb) => drawSelfSigned(fb, 20, 20, true, 1));
  expect(cert.x0).toBe(20);
  expect(cert.x1).toBe(20 + SELF_SIGNED_SIZE.width - 1);
  expect(cert.y0).toBe(20);
  expect(cert.y1).toBeLessThanOrEqual(20 + SELF_SIGNED_SIZE.height);
  for (const flip of [false, true]) {
    const hand = inked((fb) => drawHand(fb, 20, 20, flip, flip));
    expect(hand.x1 - hand.x0 + 1).toBeLessThanOrEqual(HAND_SIZE.width);
    expect(hand.y1 - hand.y0 + 1).toBe(HAND_SIZE.height);
  }
  const ci = inked((fb) => drawCiStrip(fb, 20, 20, { seed: 1, settled: true, retry: true, merged: true }));
  expect(ci).toEqual({ x0: 20, x1: 20 + CI_SIZE.width - 1, y0: 20, y1: 20 + CI_SIZE.height - 1 });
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
  ["prompt_injection", "bug"],
  ["config_drift", "bug"],
  ["cannot_reproduce", "heisenbug"],
  ["race_condition", "heisenbug"],
  ["flaky_test", "heisenbug"],
  ["untrusted", "expired_cert"],
  ["self_signed", "expired_cert"],
  ["handshake_failure", "expired_cert"],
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
