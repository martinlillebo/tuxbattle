import { expect, test } from "bun:test";
import type { Game } from "../src/game";
import type { Command } from "../src/input";
import { SeededRandom } from "../src/rng";
import { BattleScene } from "../src/scenes/battle";
import { ChooserScene } from "../src/scenes/chooser";
import { GoodbyeScene } from "../src/scenes/goodbye";
import { TitleScene } from "../src/scenes/title";
import { MUSIC_VOLUMES } from "../src/settings";
import { advance, FRAME, headlessGame, settle } from "../tools/headless";

const ROW = { yes: { x: 205, y: 91 }, no: { x: 205, y: 101 } };

async function asked(chooser = false) {
  const game = await headlessGame({
    rng: new SeededRandom(1),
    opponent: "bug",
    ...(chooser ? { responder: undefined } : {}),
  });
  if (chooser) press2(game, "confirm", "confirm");
  settle(game);
  press(game, "pick4");
  settle(game);
  press(game, "confirm");
  advance(game, 2);
  return game;
}

function press2(game: Game, ...commands: Command[]) {
  for (const command of commands) game.input({ command });
}

function press(game: Game, ...commands: Command[]) {
  for (const command of commands) {
    game.input({ command });
    advance(game, FRAME);
    while (game.scene instanceof BattleScene && game.scene.menu.pressed !== null) advance(game, FRAME);
  }
}

const screen = (game: Game) => (game.scene as BattleScene).screen;
const tap = (game: Game, p: { x: number; y: number }, touch = false) =>
  game.input({ pointer: { kind: "tap", x: p.x, y: p.y, touch } });

test("Enter after the Outcome asks the question, without a new Battle", async () => {
  const game = await asked();
  const s = game.scene as BattleScene;
  expect(s.screen).toBe("again");
  expect(game.scene).toBe(s);
  expect(game.audio.restarts).toBe(0);
});

test("YES starts the Chooser: Enter, 1, click", async () => {
  for (const answer of [
    (g: Game) => press(g, "confirm"),
    (g: Game) => press(g, "pick1"),
    (g: Game) => tap(g, ROW.yes),
  ]) {
    const game = await asked();
    answer(game);
    expect(game.scene).toBeInstanceOf(BattleScene);
    expect(screen(game)).toBe("intro");
  }
  const game = await asked(true);
  press(game, "confirm");
  expect(game.scene).toBeInstanceOf(ChooserScene);
});

test("NO says goodbye and stops the music: down+Enter, 2, back, click", async () => {
  for (const answer of [
    (g: Game) => press(g, "down", "confirm"),
    (g: Game) => press(g, "pick2"),
    (g: Game) => press(g, "back"),
    (g: Game) => tap(g, ROW.no),
  ]) {
    const game = await asked();
    game.audio.music(0.5);
    answer(game);
    expect(game.scene).toBeInstanceOf(GoodbyeScene);
    expect(game.audio.volume).toBe(0);
  }
});

test("any key on the goodbye card goes to the Title screen, then on to the Chooser", async () => {
  const game = await asked(true);
  press(game, "pick2");
  game.input({ pointer: { kind: "hover", x: 5, y: 5 } });
  expect(game.scene).toBeInstanceOf(GoodbyeScene);
  game.input({ command: "left" });
  expect(game.scene).toBeInstanceOf(TitleScene);
  game.input({ command: "confirm" });
  expect(game.scene).toBeInstanceOf(ChooserScene);
  expect(game.audio.volume).toBe(MUSIC_VOLUMES[game.settings.musicLevel] ?? 0);
});

test("r at the Outcome and at the question starts a new Battle directly", async () => {
  const game = await asked();
  press(game, "restart");
  expect(screen(game)).toBe("intro");
  const other = await headlessGame({ rng: new SeededRandom(1), opponent: "bug" });
  settle(other);
  press(other, "pick4");
  settle(other);
  press(other, "restart");
  expect(screen(other)).toBe("intro");
});

test("touch: the first tap on NO highlights, the second chooses; taps elsewhere do nothing", async () => {
  const game = await asked();
  tap(game, { x: 20, y: 20 }, true);
  tap(game, ROW.no, true);
  expect(game.scene).toBeInstanceOf(BattleScene);
  expect(screen(game)).toBe("again");
  tap(game, ROW.no, true);
  expect(game.scene).toBeInstanceOf(GoodbyeScene);
});

test("hover highlights a row, and a mouse click on NO chooses at once", async () => {
  const game = await asked();
  game.input({ pointer: { kind: "hover", x: ROW.no.x, y: ROW.no.y } });
  press(game, "confirm");
  expect(game.scene).toBeInstanceOf(GoodbyeScene);
});

test("the Menu opens from its icon at the question, and NEW BATTLE skips it", async () => {
  const game = await asked();
  tap(game, { x: 220, y: 5 });
  const s = game.scene as BattleScene;
  expect(s.gameMenu.open).toBe(true);
  s.gameMenu.setCursor(5);
  press(game, "confirm");
  expect(game.scene).not.toBe(s);
  expect(screen(game)).toBe("intro");
});

test("NO leaves the Settings as they were", async () => {
  const game = await asked();
  press(game, "music", "music");
  const before = { ...game.settings };
  press(game, "pick2");
  expect(game.scene).toBeInstanceOf(GoodbyeScene);
  expect(game.settings).toEqual(before);
});
