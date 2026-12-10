import { expect, test } from "bun:test";
import type { Game } from "../src/game";
import { BattleScene } from "../src/scenes/battle";
import { ChooserScene } from "../src/scenes/chooser";
import { type OverworldScene, WALK_SECONDS } from "../src/scenes/overworld";
import { advance, headlessGame } from "../tools/headless";

const RIGHT = [40, 134] as const;
const UP = [26, 120] as const;
const A = [218, 130] as const;
const B = [196, 142] as const;

async function open(touch = true): Promise<{ game: Game; o: OverworldScene }> {
  const game = await headlessGame({ overworld: true });
  const o = game.scene as OverworldScene;
  o.objects.splice(0, o.objects.length, ...o.objects.filter((thing) => !thing.foe));
  o.motion.clear();
  game.touch = touch;
  return { game, o };
}

const down = (game: Game, id: number, [x, y]: readonly [number, number], touch = true) =>
  game.pointerDown(id, x, y, touch);

test("without touch the pad claims nothing and a tap still walks", async () => {
  const { game, o } = await open(false);
  const { x, y } = o;
  down(game, 1, RIGHT, false);
  expect(game.held.has("right")).toBe(false);
  expect(o.target).not.toBeNull();
  advance(game, 1);
  expect(o.x !== x || o.y !== y).toBe(true);
});

test("a touch pointerdown turns the pad on", async () => {
  const { game, o } = await open(false);
  expect(o.padShowing).toBe(false);
  game.pointerDown(1, 120, 20, true);
  expect(o.padShowing).toBe(true);
});

test("holding the right arm walks right until lifted", async () => {
  const { game, o } = await open();
  const x = o.x;
  down(game, 1, RIGHT);
  expect(game.held.has("right")).toBe(true);
  advance(game, WALK_SECONDS * 2.5);
  expect(o.x).toBeGreaterThanOrEqual(x + 2);
  game.pointerUp(1);
  expect(game.held.has("right")).toBe(false);
  advance(game, 1);
  const at = o.x;
  advance(game, 1);
  expect(o.x).toBe(at);
});

test("sliding from right to up turns and walks up", async () => {
  const { game, o } = await open();
  down(game, 1, RIGHT);
  advance(game, 0.3);
  game.pointerMove(1, UP[0], UP[1]);
  expect(game.held.has("right")).toBe(false);
  expect(game.held.has("up")).toBe(true);
  const y = o.y;
  advance(game, WALK_SECONDS * 2.5);
  expect(o.facing).toBe("up");
  expect(o.y).toBeLessThan(y);
});

test("sliding off the pad lets go", async () => {
  const { game } = await open();
  down(game, 1, RIGHT);
  game.pointerMove(1, 120, 40);
  expect(game.held.size).toBe(0);
});

test("a second finger on B runs while the first walks", async () => {
  const { game, o } = await open();
  down(game, 1, RIGHT);
  down(game, 2, B);
  expect(game.held.has("right") && game.held.has("back")).toBe(true);
  const x = o.x;
  advance(game, 1);
  const running = o.x - x;
  game.pointerUp(2);
  expect(game.held.has("right")).toBe(true);
  const x2 = o.x;
  advance(game, 1);
  expect(running).toBeGreaterThan(o.x - x2);
});

test("A reads what the player faces", async () => {
  const { game, o } = await open();
  down(game, 1, UP);
  advance(game, 3);
  game.pointerUp(1);
  advance(game, 1);
  expect(o.facing).toBe("up");
  expect(o.dialog).toBeNull();
  down(game, 2, A);
  game.pointerUp(2);
  expect(o.dialog).not.toBeNull();
});

test("the pad hides during a dialog, claims nothing, and a touch advances it", async () => {
  const { game, o } = await open();
  down(game, 8, UP);
  advance(game, 3);
  game.pointerUp(8);
  advance(game, 1);
  down(game, 9, A);
  game.pointerUp(9);
  expect(o.dialog).not.toBeNull();
  expect(o.padShowing).toBe(false);
  down(game, 1, RIGHT);
  expect(game.held.has("right")).toBe(false);
  expect(o.dialog).not.toBeNull();
  expect(game.pointers.has(1)).toBe(true);
  const typed = o.dialog?.typed ?? 0;
  game.pointerUp(1);
  expect(typed).toBeGreaterThan(0);
});

test("pointercancel and blur let go", async () => {
  const { game } = await open();
  down(game, 1, RIGHT);
  down(game, 2, B);
  game.pointerUp(1);
  expect(game.held.has("right")).toBe(false);
  expect(game.held.has("back")).toBe(true);
  game.releaseAll();
  expect(game.held.size).toBe(0);
  game.pointerUp(2);
  expect(game.held.size).toBe(0);
});

test("the Chooser and the Battle take touches as before", async () => {
  const chooser = await headlessGame({ overworld: true, responder: undefined });
  expect(chooser.scene).toBeInstanceOf(ChooserScene);
  down(chooser, 1, RIGHT);
  expect(chooser.held.size).toBe(0);
  expect(chooser.pointers.has(1)).toBe(true);
  const battle = await headlessGame({ opponent: "bug" });
  expect(battle.scene).toBeInstanceOf(BattleScene);
  down(battle, 1, A);
  expect(battle.held.size).toBe(0);
  expect(battle.pointers.has(1)).toBe(true);
});

test("a finger left on the pad lets go when a Battle takes over, and a mouse never presses the pad", async () => {
  const { game, o } = await open();
  game.pointerDown(9, RIGHT[0], RIGHT[1], false);
  game.pointerUp(9);
  expect(game.held.has("right")).toBe(false);
  game.pointerDown(1, A[0], A[1], true);
  expect(game.held.has("confirm")).toBe(true);
  game.startOfficeBattle(o, "bug");
  expect(game.held.size).toBe(0);
});
