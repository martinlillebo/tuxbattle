import { expect, test } from "bun:test";
import { textWidth } from "../src/draw";
import type { Game } from "../src/game";
import { INFO_BOX, infoButtonRect } from "../src/menu";
import { SeededRandom } from "../src/rng";
import type { BattleScene } from "../src/scenes/battle";
import { CHOOSER_ROWS, type ChooserScene } from "../src/scenes/chooser";
import { advance, headlessGame, settle } from "../tools/headless";

const tap = (game: Game, x: number, y: number, touch = true) => game.input({ pointer: { kind: "tap", x, y, touch } });
const chooser = (game: Game) => game.scene as ChooserScene;
const battle = (game: Game) => game.scene as BattleScene;
const row = (i: number) => ({ x: (CHOOSER_ROWS[i]?.x ?? 0) + 5, y: (CHOOSER_ROWS[i]?.y ?? 0) + 5 });
const BUTTON = { x: 110, y: 12 };

test("Chooser: a touch tap highlights, the second touch tap chooses", async () => {
  const game = await headlessGame({ responder: undefined, rng: new SeededRandom(1) });
  game.input({ command: "confirm" });
  tap(game, row(3).x, row(3).y);
  expect(chooser(game).step).toBe("opponent");
  expect(chooser(game).cursor).toBe(3);
  tap(game, row(3).x, row(3).y);
  expect(battle(game).battle.opponent.id).toBe("fork_bomb");
});

test("Chooser: a mouse click chooses at once", async () => {
  const game = await headlessGame({ responder: undefined, rng: new SeededRandom(1) });
  game.input({ command: "confirm" });
  tap(game, row(2).x, row(2).y, false);
  expect(battle(game).battle.opponent.id).toBe("heisenbug");
});

test("Chooser: the button goes NEXT, then FIGHT!, and beats the outside rule", async () => {
  const game = await headlessGame({ responder: undefined, rng: new SeededRandom(1) });
  tap(game, BUTTON.x, BUTTON.y);
  expect(chooser(game).step).toBe("opponent");
  game.input({ command: "down" });
  tap(game, BUTTON.x + 10, BUTTON.y);
  expect(battle(game).battle.opponent.id).toBe("bug");
});

test("Battle: touch highlights a Move, a second tap uses it; the USE button uses the highlighted one", async () => {
  const game = await headlessGame({ rng: new SeededRandom(1), opponent: "bug" });
  settle(game);
  game.input({ command: "pick1" });
  advance(game, 0.2);
  tap(game, 180, 150);
  expect(battle(game).screen).toBe("fight");
  expect(battle(game).menu.cursor).toBe(3);
  tap(game, 180, 150);
  expect(battle(game).screen).toBe("busy");
  expect(game.audio.played).toContain("bisect");

  const other = await headlessGame({ rng: new SeededRandom(1), opponent: "bug" });
  settle(other);
  other.input({ command: "pick1" });
  advance(other, 0.2);
  other.input({ command: "down" });
  const use = infoButtonRect("USE", INFO_BOX);
  tap(other, use.x + use.w / 2, use.y + use.h / 2);
  expect(battle(other).screen).toBe("busy");
});

test("Battle: a tap outside an open list goes back; Action buttons act on one touch tap", async () => {
  const game = await headlessGame({ rng: new SeededRandom(1), opponent: "bug" });
  settle(game);
  tap(game, 140, 120);
  advance(game, 0.2);
  expect(battle(game).screen).toBe("fight");
  tap(game, 60, 80);
  expect(battle(game).screen).toBe("actions");
});

test("the pills' touch targets reach 3 px past the drawn pill", async () => {
  const game = await headlessGame({ responder: undefined, rng: new SeededRandom(1) });
  const left = 4 + textWidth("WHO'S ON CALL?") + 10 + 4;
  tap(game, left - 2, 6 - 2);
  expect(chooser(game).step).toBe("opponent");

  const b = await headlessGame({ rng: new SeededRandom(1), opponent: "bug" });
  settle(b);
  b.input({ command: "pick1" });
  advance(b, 0.2);
  const r = infoButtonRect("USE", INFO_BOX);
  tap(b, r.x - 2, r.y - 2);
  expect(battle(b).screen).toBe("busy");
});

test("each list gets its own button label, and the button refuses a Move without PP", async () => {
  const game = await headlessGame({ rng: new SeededRandom(1), opponent: "bug" });
  settle(game);
  const s = battle(game);
  const pill = (label: string) => infoButtonRect(label, INFO_BOX);
  game.input({ command: "pick3" });
  advance(game, 0.2);
  expect(s.menu.buttonLabel).toBe("SHIFT");
  tap(game, pill("SHIFT").x + 2, pill("SHIFT").y + 2);
  expect(s.menu.note).toBe("TUX is already in battle!");
  game.input({ command: "back" });
  game.input({ command: "pick2" });
  advance(game, 0.2);
  expect(s.menu.buttonLabel).toBe("USE");
  game.input({ command: "back" });
  s.battle.responder.pp.patch = 0;
  game.input({ command: "pick1" });
  advance(game, 0.2);
  expect(s.menu.entries[0]?.enabled).toBe(false);
  s.menu.setCursor(0);
  tap(game, pill("USE").x + 2, pill("USE").y + 2);
  expect(s.screen).toBe("fight");
});
