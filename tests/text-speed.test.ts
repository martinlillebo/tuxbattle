import { expect, test } from "bun:test";
import type { Game } from "../src/game";
import { SeededRandom } from "../src/rng";
import { BattleScene } from "../src/scenes/battle";
import { OverworldScene } from "../src/scenes/overworld";
import { HOLD_PAUSE } from "../src/settings";
import { advance, FRAME, headlessGame, settle } from "../tools/headless";

function battle(game: Game): BattleScene {
  if (!(game.scene instanceof BattleScene)) throw new Error("not in a Battle");
  return game.scene;
}

async function typingGame() {
  const game = await headlessGame({ rng: new SeededRandom(1), opponent: "bug" });
  const s = battle(game);
  for (let i = 0; i < 600 && !(s.menu.typing && s.menu.typed > 0); i++) advance(game, FRAME);
  return game;
}

test("holding confirm types about 4× faster", async () => {
  const slow = await typingGame();
  const fast = await typingGame();
  const a = battle(slow).menu.typed;
  const b = battle(fast).menu.typed;
  fast.held.add("confirm");
  advance(slow, 0.05);
  advance(fast, 0.05);
  const ratio = (battle(fast).menu.typed - b) / (battle(slow).menu.typed - a);
  expect(ratio).toBeGreaterThan(3.5);
  expect(ratio).toBeLessThan(4.5);
});

test("a held pointer fast-forwards too", async () => {
  const game = await typingGame();
  const base = game.textSpeed;
  game.pointers.add(1);
  expect(game.textSpeed).toBe(base * 4);
  game.pointers.delete(1);
  expect(game.textSpeed).toBe(base);
});

function untilWaiting(game: Game): void {
  const s = battle(game);
  for (let i = 0; i < 3000 && !(s.menu.waiting && !s.menu.typing); i++) advance(game, FRAME);
  expect(s.menu.waiting && !s.menu.typing).toBe(true);
}

test("a finished page goes on by itself after HOLD_PAUSE while confirm is held, not without", async () => {
  const idle = await typingGame();
  untilWaiting(idle);
  const page = battle(idle).menu.typed;
  advance(idle, 2);
  expect(battle(idle).menu.waiting).toBe(true);
  expect(battle(idle).menu.typed).toBe(page);

  const held = await typingGame();
  untilWaiting(held);
  held.held.add("confirm");
  advance(held, HOLD_PAUSE - 0.1);
  expect(battle(held).menu.waiting).toBe(true);
  advance(held, 0.2);
  expect(battle(held).menu.waiting && !battle(held).menu.typing).toBe(false);
});

test("the Outcome screen and the play-again question don't auto-advance", async () => {
  const game = await headlessGame({ rng: new SeededRandom(1), opponent: "bug" });
  settle(game);
  const s = battle(game);
  s.screen = "over";
  s.menu.show([{ text: "Press R", color: 0xffffffff }]);
  game.held.add("confirm");
  advance(game, 5);
  expect(s.screen).toBe("over");
});

async function dialog() {
  const game = await headlessGame({ overworld: true });
  const o = game.scene;
  if (!(o instanceof OverworldScene)) throw new Error("not in the office");
  (o as unknown as { say(t: string[]): void }).say(["Hello there, this is a long dialog line to type.", "Second."]);
  return { game, o };
}

test("the overworld dialog fast-forwards and advances while held", async () => {
  const slow = await dialog();
  const fast = await dialog();
  advance(slow.game, 0.05);
  fast.game.held.add("confirm");
  advance(fast.game, 0.05);
  expect(fast.o.dialog?.typed).toBeGreaterThan((slow.o.dialog?.typed ?? 0) * 3);
  advance(fast.game, 0.45);
  expect(fast.o.dialog?.page).toBe(1);
  advance(fast.game, 3);
  expect(fast.o.dialog).toBeNull();
  advance(slow.game, 3);
  expect(slow.o.dialog?.page).toBe(0);
});
