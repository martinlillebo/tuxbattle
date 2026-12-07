import { expect, test } from "bun:test";
import { CHOOSER_OPPONENTS, type OpponentId } from "../src/content";
import { Framebuffer } from "../src/framebuffer";
import { ITEM_ANIMATIONS } from "../src/item-animations";
import {
  drawPizzaBox,
  drawRecap,
  drawRetro,
  drawRevert,
  drawRewindStrip,
  drawViewfinder,
  PIZZA_SIZE,
  RECAP_SIZE,
  RETRO_SIZE,
  REVERT_SIZE,
  REWIND_SIZE,
} from "../src/item-props";
import { SeededRandom } from "../src/rng";
import type { BattleScene } from "../src/scenes/battle";
import { advance, FRAME, headlessGame, settle } from "../tools/headless";

const painted = (fb: Framebuffer) => fb.pixels.filter((p) => p !== 0).length;

function within(fb: Framebuffer, x: number, y: number, w: number, h: number): boolean {
  for (let py = 0; py < fb.height; py++) {
    for (let px = 0; px < fb.width; px++) {
      if (fb.pixels[py * fb.width + px] !== 0 && (px < x || px >= x + w || py < y || py >= y + h)) return false;
    }
  }
  return true;
}

function draw(f: (fb: Framebuffer) => void): Framebuffer {
  const fb = new Framebuffer();
  f(fb);
  return fb;
}

test("each prop draws, and only inside its box", () => {
  const strip = draw((fb) => drawRewindStrip(fb, 90, 44, 0));
  expect(painted(strip)).toBeGreaterThan(REWIND_SIZE.width);
  expect(within(strip, 90, 44, REWIND_SIZE.width, REWIND_SIZE.height)).toBe(true);
  expect(strip.pixels).not.toEqual(draw((fb) => drawRewindStrip(fb, 90, 44, 1)).pixels);

  const recap = draw((fb) => drawRecap(fb, 90, 41, 3));
  expect(within(recap, 90, 41, RECAP_SIZE.width, RECAP_SIZE.height)).toBe(true);

  const row = draw((fb) => drawRevert(fb, 90, 44, 4, 0));
  expect(within(row, 90, 44, REVERT_SIZE.width, REVERT_SIZE.height)).toBe(true);

  for (const [lid, eaten] of [
    [0, 0],
    [1, 0],
    [2, 0],
    [2, 7],
  ] as const) {
    const box = draw((fb) => drawPizzaBox(fb, 90, 44, lid, eaten, 1));
    expect(painted(box)).toBeGreaterThan(0);
    expect(within(box, 90, 44, PIZZA_SIZE.width, PIZZA_SIZE.height)).toBe(true);
  }
  for (const [notes, none] of [
    [0, false],
    [5, false],
    [5, true],
  ] as const) {
    const card = draw((fb) => drawRetro(fb, 90, 44, notes, none));
    expect(within(card, 90, 44, RETRO_SIZE.width, RETRO_SIZE.height)).toBe(true);
  }

  const finder = draw((fb) => drawViewfinder(fb, 30, 50, 40, 40));
  expect(painted(finder)).toBe(4 * 9);
  expect(within(finder, 30, 50, 40, 40)).toBe(true);
});

test("the recap prints its rows one by one", () => {
  const frames = [0, 1, 2, 3].map((n) => draw((fb) => drawRecap(fb, 90, 41, n)).pixels);
  for (let i = 1; i < frames.length; i++) expect(frames[i]).not.toEqual(frames[i - 1]);
});

test("etckeeper's HEAD steps back and the drift fades away", () => {
  const at = (head: number, fade: number) => draw((fb) => drawRevert(fb, 90, 44, head, fade)).pixels;
  expect(at(4, 0)).not.toEqual(at(3, 0));
  expect(at(3, 0)).not.toEqual(at(2, 0));
  expect(at(2, 0)).not.toEqual(at(2, 0.5));
  expect(at(2, 0.5)).not.toEqual(at(2, 1));
});

test("the pizza loses slices one by one, and the retro fills up", () => {
  const eaten = [0, 1, 2, 7].map((n) => draw((fb) => drawPizzaBox(fb, 90, 44, 2, n, 0)).pixels);
  for (let i = 1; i < eaten.length; i++) expect(eaten[i]).not.toEqual(eaten[i - 1]);
  expect(painted(draw((fb) => drawPizzaBox(fb, 90, 44, 2, 7, 0)))).toBeGreaterThan(0);
  const lids = [0, 1, 2].map((n) => draw((fb) => drawPizzaBox(fb, 90, 44, n, 0, 0)).pixels);
  expect(lids[0]).not.toEqual(lids[1]);
  expect(lids[1]).not.toEqual(lids[2]);
  const notes = [0, 1, 2, 5].map((n) => draw((fb) => drawRetro(fb, 90, 44, n, false)).pixels);
  for (let i = 1; i < notes.length; i++) expect(notes[i]).not.toEqual(notes[i - 1]);
  expect(notes[3]).not.toEqual(draw((fb) => drawRetro(fb, 90, 44, 5, true)).pixels);
});

type Who = "tux" | "sysadmin" | "product_owner";

async function useItem(who: Who, pick: "pick1" | "pick2", instant = false, opponent: OpponentId = "bug") {
  const game = await headlessGame({ rng: new SeededRandom(1), opponent, responder: who, instant });
  settle(game);
  const s = game.scene as BattleScene;
  s.battle.responder.hp = 90;
  s.battle.responder.confusedTurns = 3;
  const seen: number[] = [];
  let reach = -1;
  let opponentActed = false;
  for (const command of ["pick2", pick] as const) {
    game.input({ command });
    if (instant) continue;
    advance(game, FRAME);
    while (s.menu.pressed !== null) advance(game, FRAME);
  }
  for (let i = 0; i < 3000 && s.screen === "busy" && !instant; i++) {
    advance(game, FRAME);
    if (s.menu.waiting && !s.menu.typing) game.input({ command: "confirm" });
    const page = (s.menu as unknown as { page: { text: string }[] }).page;
    if (page.some((line) => line.text.startsWith(`${s.battle.opponent.name.toUpperCase()} used`))) opponentActed = true;
    if (opponentActed) continue;
    seen.push(s.field.props.length);
    const fb = new Framebuffer();
    for (const prop of s.field.props) prop(fb);
    for (let y = 0; y < fb.height; y++) {
      for (let x = 0; x < fb.width; x++) if (fb.pixels[y * fb.width + x] !== 0) reach = Math.max(reach, x);
    }
  }
  return { s, seen, reach };
}

test("VM Snapshot, Playbook and etckeeper show props during the Item and leave none", async () => {
  for (const [who, pick] of [
    ["tux", "pick1"],
    ["tux", "pick2"],
    ["sysadmin", "pick2"],
    ["product_owner", "pick1"],
    ["product_owner", "pick2"],
  ] as const) {
    const { s, seen } = await useItem(who, pick);
    expect(Math.max(...seen)).toBeGreaterThan(0);
    expect(s.field.props).toHaveLength(0);
    expect(s.field.actors.RESPONDER.ghosts ?? []).toHaveLength(0);
    expect(s.field.actors.RESPONDER.dx).toBe(0);
    expect(s.field.actors.RESPONDER.solid).toBeUndefined();
    expect(s.screen).toBe("actions");
  }
});

test("instant mode finishes such a Turn at once, leaving no prop", async () => {
  for (const [who, pick] of [
    ["tux", "pick1"],
    ["tux", "pick2"],
    ["sysadmin", "pick2"],
  ] as const) {
    const { s } = await useItem(who, pick, true);
    expect(s.screen).toBe("actions");
    expect(s.field.props).toHaveLength(0);
  }
});

test("only the Items with their own animation have an entry; others hop", () => {
  expect(Object.keys(ITEM_ANIMATIONS).sort()).toEqual([
    "coffee",
    "etckeeper",
    "playbook",
    "retro",
    "team_pizza",
    "vm_snapshot",
  ]);
});

test("no Item prop comes within 3 px of any Opponent", async () => {
  for (const opponent of CHOOSER_OPPONENTS) {
    for (const [who, pick] of [
      ["tux", "pick1"],
      ["tux", "pick2"],
      ["sysadmin", "pick2"],
      ["product_owner", "pick1"],
      ["product_owner", "pick2"],
    ] as const) {
      const { s, reach } = await useItem(who, pick, false, opponent);
      expect(reach).toBeGreaterThan(0);
      expect(reach).toBeLessThanOrEqual(s.field.bounds("OPPONENT").x - 3);
    }
  }
});
