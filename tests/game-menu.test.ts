import { expect, test } from "bun:test";
import type { Game } from "../src/game";
import type { Command } from "../src/input";
import { SeededRandom } from "../src/rng";
import { BattleScene } from "../src/scenes/battle";
import { advance, FRAME, headlessGame, settle } from "../tools/headless";

function scene(game: Game): BattleScene {
  if (!(game.scene instanceof BattleScene)) throw new Error("not in a Battle");
  return game.scene;
}

function press(game: Game, ...commands: Command[]): void {
  for (const command of commands) {
    game.input({ command });
    advance(game, FRAME);
    while (scene(game).menu.pressed !== null) advance(game, FRAME);
  }
}

async function battle() {
  const game = await headlessGame({ rng: new SeededRandom(1), opponent: "bug" });
  settle(game);
  return game;
}

test("Esc at the Actions opens the Menu, and Esc closes it with the cursor kept", async () => {
  const game = await battle();
  press(game, "right", "down");
  const cursor = scene(game).menu.cursor;
  press(game, "back", "down", "down");
  expect(scene(game).gameMenu.open).toBe(true);
  press(game, "back");
  expect(scene(game).gameMenu.open).toBe(false);
  expect(scene(game).screen).toBe("actions");
  expect(scene(game).menu.cursor).toBe(cursor);
  press(game, "back");
  expect(scene(game).gameMenu.cursor).toBe(2);
});

test("back in a list still returns to the Actions", async () => {
  const game = await battle();
  press(game, "pick1", "back");
  expect(scene(game).screen).toBe("actions");
  expect(scene(game).gameMenu.open).toBe(false);
});

test("the MENU icon toggles the Menu instead of starting a new Battle", async () => {
  const game = await battle();
  const before = game.scene;
  game.input({ pointer: { kind: "tap", x: 220, y: 5 } });
  expect(game.scene).toBe(before);
  expect(scene(game).gameMenu.open).toBe(true);
  expect(scene(game).field.menuLit).toBe(true);
  game.input({ pointer: { kind: "tap", x: 220, y: 5 } });
  expect(scene(game).gameMenu.open).toBe(false);
});

test("choosing ARENA changes the Arena, stays open and shows no toast", async () => {
  const game = await battle();
  press(game, "back", "pick1");
  expect(game.settings.arena).toBe(1);
  expect(scene(game).gameMenu.open).toBe(true);
  expect(scene(game).field.toast).toBeNull();
});

test("NEW BATTLE in the Menu starts a new Battle scene", async () => {
  const game = await battle();
  const before = game.scene;
  press(game, "back");
  scene(game).gameMenu.setCursor(5);
  game.input({ command: "confirm" });
  expect(game.scene).not.toBe(before);
  expect(game.scene).toBeInstanceOf(BattleScene);
});

test("HELP returns to the Menu; ? from the Actions returns to the Actions", async () => {
  const game = await battle();
  press(game, "back");
  scene(game).gameMenu.setCursor(6);
  game.input({ command: "confirm" });
  expect(scene(game).gameMenu.help).toBe(true);
  game.input({ command: "confirm" });
  expect(scene(game).gameMenu.help).toBe(false);
  expect(scene(game).gameMenu.open).toBe(true);
  press(game, "back");
  game.input({ command: "help" });
  expect(scene(game).gameMenu.help).toBe(true);
  game.input({ pointer: { kind: "tap", x: 5, y: 5 } });
  expect(scene(game).gameMenu.active).toBe(false);
  expect(scene(game).screen).toBe("actions");
});

test("a Turn does not progress while the Menu is open", async () => {
  const game = await battle();
  press(game, "pick1", "pick1");
  advance(game, 0.3);
  const s = scene(game);
  s.gameMenu.show();
  const typed = s.menu.typed;
  advance(game, 1);
  expect(s.menu.typed).toBe(typed);
  s.gameMenu.close();
  advance(game, 0.3);
  expect(s.menu.typed).toBeGreaterThan(typed);
});

test("Esc after the Outcome opens the Menu", async () => {
  const game = await headlessGame({ rng: new SeededRandom(2), opponent: "bug" });
  settle(game);
  press(game, "pick4");
  settle(game);
  expect(scene(game).screen).toBe("over");
  game.input({ command: "back" });
  expect(scene(game).gameMenu.open).toBe(true);
});

test("the Menu opened during a hit-stop lets the field keep moving", async () => {
  const game = await battle();
  const s = scene(game);
  (s as unknown as { frozen: boolean }).frozen = true;
  const before = s.clock;
  advance(game, 0.2);
  expect(s.clock).toBe(before);
  s.gameMenu.show();
  advance(game, 0.2);
  expect(s.clock).toBeGreaterThan(before);
});

test("typing stops while the Menu is open and resumes; a pending ▼ stays", async () => {
  const game = await battle();
  press(game, "pick1", "pick1");
  advance(game, 0.2);
  const s = scene(game);
  expect(s.menu.typing).toBe(true);
  press(game, "back");
  expect(s.screen).toBe("busy");
  s.gameMenu.show();
  const typed = s.menu.typed;
  advance(game, 1);
  expect(s.menu.typed).toBe(typed);
  s.gameMenu.close();
  advance(game, 0.2);
  expect(s.menu.typed).toBeGreaterThan(typed);
  advance(game, 1);
  expect(s.menu.waiting).toBe(true);
  s.gameMenu.show();
  s.gameMenu.close();
  expect(s.menu.waiting).toBe(true);
});

test("a tap outside the box and a right-click close the Menu", async () => {
  const game = await battle();
  press(game, "back");
  game.input({ pointer: { kind: "tap", x: 60, y: 60 } });
  expect(scene(game).gameMenu.open).toBe(false);
  press(game, "back");
  game.input({ pointer: { kind: "secondary", x: 60, y: 60 } });
  expect(scene(game).gameMenu.open).toBe(false);
});

test("? while the Menu is open returns to the Menu, still lit", async () => {
  const game = await battle();
  press(game, "back");
  game.input({ command: "help" });
  expect(scene(game).gameMenu.help).toBe(true);
  game.input({ command: "confirm" });
  expect(scene(game).gameMenu.open).toBe(true);
  expect(scene(game).field.menuLit).toBe(true);
});

test("after the Outcome the Menu works without leaking a new Battle", async () => {
  const game = await headlessGame({ rng: new SeededRandom(2), opponent: "bug" });
  settle(game);
  press(game, "pick4");
  settle(game);
  const before = game.scene;
  game.input({ command: "back" });
  game.input({ command: "confirm" });
  expect(game.scene).toBe(before);
  expect(game.settings.arena).toBe(1);
  scene(game).gameMenu.setCursor(5);
  game.input({ command: "confirm" });
  expect(game.scene).not.toBe(before);
});

test("a toast is held back while the Menu is open and shown when closed", async () => {
  const game = await battle();
  press(game, "back");
  game.input({ command: "arena" });
  expect(scene(game).field.toast).toBeNull();
  press(game, "back");
  game.input({ command: "arena" });
  expect(scene(game).field.toast).not.toBeNull();
});

test("m while Help is open changes the music and Help stays open", async () => {
  const game = await battle();
  game.input({ command: "help" });
  const level = game.settings.musicLevel;
  game.input({ command: "music" });
  expect(game.settings.musicLevel).not.toBe(level);
  expect(scene(game).gameMenu.help).toBe(true);
});

test("choosing TEXT SPEED cycles slow, mid, fast, stays open and shows no toast", async () => {
  const game = await battle();
  press(game, "back");
  scene(game).gameMenu.setCursor(4);
  press(game, "confirm");
  expect(game.settings.textSpeed).toBe(2);
  expect(scene(game).gameMenu.open).toBe(true);
  expect(scene(game).field.toast).toBeNull();
  press(game, "confirm");
  expect(game.settings.textSpeed).toBe(0);
  press(game, "confirm");
  expect(game.settings.textSpeed).toBe(1);
  expect(scene(game).gameMenu.entries(game.settings, 0)[4]?.info).toBe("Now: mid");
});
