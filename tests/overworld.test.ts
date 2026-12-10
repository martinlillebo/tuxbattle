import { expect, test } from "bun:test";
import type { Game } from "../src/game";
import type { Command } from "../src/input";
import { OBJECTS, objectAt, PLAN, START, solid } from "../src/overworld/office";
import { ChooserScene } from "../src/scenes/chooser";
import { OverworldScene, TURN_SECONDS, WALK_SECONDS } from "../src/scenes/overworld";
import { advance, FRAME, headlessGame } from "../tools/headless";

function office(game: Game): OverworldScene {
  if (!(game.scene instanceof OverworldScene)) throw new Error("not in the office");
  return game.scene;
}

/** Hold a key for `seconds`, then let go. */
function hold(game: Game, command: Command, seconds: number): void {
  game.held.add(command);
  game.input({ command });
  advance(game, seconds);
  game.held.delete(command);
}

/** Let go and play on until the step under way ends. */
function stop(game: Game): void {
  advance(game, 1);
}

const open = () => headlessGame({ overworld: true });

test("?overworld: choosing the Responder walks into the office instead of the Opponent step", async () => {
  const game = await headlessGame({ overworld: true, responder: undefined });
  expect(game.scene).toBeInstanceOf(ChooserScene);
  game.input({ command: "pick2" });
  expect(office(game).responder).toBe("sysadmin");
});

test("holding a direction walks a tile per step; a new direction turns on the spot first", async () => {
  const game = await open();
  const o = office(game);
  expect([o.x, o.y, o.facing]).toEqual([START.x, START.y, "up"]);
  hold(game, "up", WALK_SECONDS * 2 - FRAME);
  stop(game);
  expect([o.x, o.y]).toEqual([START.x, START.y - 2]);

  // a quick tap only turns
  game.held.add("down");
  game.input({ command: "down" });
  game.held.delete("down");
  stop(game);
  expect([o.x, o.y, o.facing]).toEqual([START.x, START.y - 2, "down"]);

  hold(game, "down", TURN_SECONDS / 2);
  stop(game);
  expect([o.x, o.y]).toEqual([START.x, START.y - 1]);
});

test("walls and furniture block; bumping stays put", async () => {
  const game = await open();
  const o = office(game);
  hold(game, "up", 3);
  stop(game);
  expect(o.y).toBe(3);
  expect(PLAN[2]?.[o.x]).toBe("W");
});

test("the map's furniture sits on floor, inside the walls", () => {
  for (const thing of OBJECTS) {
    const onWall = PLAN[thing.y]?.[thing.x] === "W";
    if (!onWall) expect(PLAN[thing.y]?.[thing.x], `${thing.kind} at ${thing.x},${thing.y}`).not.toBe("#");
  }
  expect(solid(START.x, START.y)).toBe(false);
});

test("confirm reads what the player faces, page by page, and the dialog stops walking", async () => {
  const game = await open();
  const o = office(game);
  // the developer sits at (5, 6): stand right of them, face left
  const dev = objectAt(5, 6);
  expect(dev?.variant).toBe("dev");
  hold(game, "left", TURN_SECONDS + WALK_SECONDS * 0.5);
  stop(game);
  hold(game, "up", TURN_SECONDS + WALK_SECONDS * 0.5);
  stop(game);
  hold(game, "left", TURN_SECONDS + WALK_SECONDS * 0.5);
  stop(game);
  expect([o.x, o.y, o.facing]).toEqual([6, 6, "left"]);

  game.input({ command: "confirm" });
  expect(o.dialog?.pages).toEqual([["It works on my machine."], ["(They don't look up.)"]]);
  hold(game, "right", 1);
  expect(o.x).toBe(6);
  game.input({ command: "confirm" });
  expect(o.dialog?.page).toBe(1);
  game.input({ command: "confirm" });
  expect(o.dialog?.typed).toBe("(They don't look up.)".length);
  game.input({ command: "confirm" });
  expect(o.dialog).toBeNull();
});

test("facing a wall reads what hangs on it in that column", async () => {
  const game = await open();
  const o = office(game);
  hold(game, "up", 3);
  stop(game);
  expect(o.x).toBe(8);
  game.input({ command: "confirm" });
  expect(o.dialog?.pages[0]?.[0]).toContain("16:55");
});

test("a tap walks to the tapped tile", async () => {
  const game = await open();
  const o = office(game);
  const cam = o.camera();
  const to = { x: START.x + 2, y: START.y + 1 };
  game.input({ pointer: { kind: "tap", x: to.x * 16 - cam.x + 4, y: to.y * 16 - cam.y + 4 } });
  advance(game, 2);
  expect([o.x, o.y]).toEqual([to.x, to.y]);
});
