import { expect, test } from "bun:test";
import { ARENAS } from "../src/arenas";
import { CHOOSER_OPPONENTS, type OpponentId } from "../src/content";
import type { Game, GameOptions } from "../src/game";
import type { Command } from "../src/input";
import { SeededRandom } from "../src/rng";
import { BattleScene } from "../src/scenes/battle";
import { CHOOSER_ROWS, ChooserScene } from "../src/scenes/chooser";
import { TitleScene } from "../src/scenes/title";
import { advance, FRAME, headlessGame, settle } from "../tools/headless";

function chooser(game: Game): ChooserScene {
  if (!(game.scene instanceof ChooserScene)) throw new Error("not in the Chooser");
  return game.scene;
}

function press(game: Game, ...commands: Command[]): void {
  for (const command of commands) {
    game.input({ command });
    advance(game, FRAME);
  }
}

const open = (options: Partial<GameOptions> = {}) =>
  headlessGame({ responder: undefined, rng: new SeededRandom(1), ...options });

function battleOf(game: Game): BattleScene {
  if (!(game.scene instanceof BattleScene)) throw new Error("not in a Battle");
  return game.scene;
}

test("Title, Responder step, Opponent step with the cursor on RANDOM, then the Battle", async () => {
  const game = await open({ title: true });
  expect(game.scene).toBeInstanceOf(TitleScene);
  press(game, "confirm");
  expect(chooser(game).step).toBe("responder");
  expect(chooser(game).entries.map((e) => e.label)).toEqual(["TUX", "SYSADMIN", "PRODUCT OWNER"]);
  press(game, "confirm");
  expect(chooser(game).step).toBe("opponent");
  expect(chooser(game).cursor).toBe(0);
  expect(chooser(game).entries[0]?.label).toBe("RANDOM");
  press(game, "down", "confirm");
  const b = battleOf(game).battle;
  expect(b.responder.id).toBe("tux");
  expect(b.opponent.id).toBe("bug");
});

test("RANDOM gives a Battle against some Opponent", async () => {
  const game = await open();
  press(game, "confirm", "confirm");
  expect(CHOOSER_OPPONENTS).toContain(battleOf(game).battle.opponent.id as OpponentId);
});

test("pick keys choose entries directly", async () => {
  const game = await open();
  press(game, "pick1", "pick3");
  expect(battleOf(game).battle.opponent.id).toBe("heisenbug");
});

test("back returns to the Responder step; in the Responder step it does nothing", async () => {
  const game = await open();
  press(game, "back");
  expect(chooser(game).step).toBe("responder");
  press(game, "confirm", "back");
  expect(chooser(game).step).toBe("responder");
  press(game, "confirm");
  game.input({ pointer: { kind: "secondary", x: 5, y: 5 } });
  expect(chooser(game).step).toBe("responder");
});

test("a fixed Opponent skips the Opponent step", async () => {
  const game = await open({ opponent: "unpatched_server" });
  press(game, "confirm");
  expect(battleOf(game).battle.opponent.id).toBe("unpatched_server");
});

test("a fixed Responder skips the Responder step, and back does nothing", async () => {
  const game = await open({ responder: "tux" });
  expect(chooser(game).step).toBe("opponent");
  press(game, "back");
  expect(chooser(game).step).toBe("opponent");
});

test("both fixed goes straight to the Battle", async () => {
  const game = await open({ responder: "tux", opponent: "bug" });
  expect(game.scene).toBeInstanceOf(BattleScene);
});

test("a new Battle goes back to the Chooser with the remembered cursors", async () => {
  const game = await open();
  press(game, "confirm", "down", "down", "confirm");
  expect(battleOf(game).battle.opponent.id).toBe("heisenbug");
  press(game, "restart");
  expect(chooser(game).step).toBe("responder");
  press(game, "confirm");
  expect(chooser(game).cursor).toBe(2);
});

test("taps and hovers on entries", async () => {
  const game = await open();
  press(game, "confirm");
  const row = (i: number) => ({ x: (CHOOSER_ROWS[i]?.x ?? 0) + 5, y: (CHOOSER_ROWS[i]?.y ?? 0) + 5 });
  game.input({ pointer: { kind: "hover", ...row(3) } });
  expect(chooser(game).cursor).toBe(3);
  expect(chooser(game).step).toBe("opponent");
  game.input({ pointer: { kind: "tap", ...row(5) } });
  expect(battleOf(game).battle.opponent.id).toBe("unpatched_server");
});

test("a tap outside the list goes back", async () => {
  const game = await open();
  press(game, "confirm");
  game.input({ pointer: { kind: "tap", x: 20, y: 40 } });
  expect(chooser(game).step).toBe("responder");
});

test("b changes the Arena with a Toast; restart and help do nothing", async () => {
  const game = await open();
  press(game, "arena");
  expect(game.settings.arena).toBe(1 % ARENAS.length);
  expect(chooser(game).field.arena).toBe(ARENAS[game.settings.arena]);
  expect(chooser(game).field.toast?.text).toContain("Arena");
  press(game, "restart", "help");
  expect(chooser(game).step).toBe("responder");
});

test("a Battle started from the Chooser plays", async () => {
  const game = await open({ instant: true });
  press(game, "confirm", "pick2");
  settle(game);
  expect(battleOf(game).choosing).toBe(true);
});

test("the Track restarts when the Battle starts, not when the Chooser opens", async () => {
  const game = await open();
  const audio = game.audio;
  press(game, "confirm");
  expect(audio.restarts).toBe(0);
  press(game, "confirm");
  expect(audio.restarts).toBe(1);
  battleOf(game).battle.outcome = "fled";
  press(game, "restart");
  expect(game.scene).toBeInstanceOf(ChooserScene);
  expect(audio.restarts).toBe(1);
});

test("with a fixed Opponent, the Responder step shows it on its platform", async () => {
  const game = await open({ opponent: "unpatched_server" });
  advance(game, FRAME);
  expect(chooser(game).field.actors.OPPONENT.visible).toBe(true);
  expect(chooser(game).field.shown.OPPONENT.id).toBe("unpatched_server");
});
