import { expect, test } from "bun:test";
import { ARENAS } from "../src/arenas";
import { GameMenu } from "../src/game-menu";
import { SeededRandom } from "../src/rng";
import { BattleScene } from "../src/scenes/battle";
import { ChooserScene } from "../src/scenes/chooser";
import { DEFAULT_SETTINGS, RANDOM_ARENA } from "../src/settings";
import { headlessGame, settle } from "../tools/headless";
import { FixedRandom } from "./support";

function seq(...picks: number[]): FixedRandom {
  const rng = new FixedRandom();
  rng.choice = <T>(items: readonly T[]): T => items[picks.shift() ?? 0] as T;
  return rng;
}

const randomGame = (options = {}) => headlessGame({ settings: { ...DEFAULT_SETTINGS }, ...options });

test("the cycle runs RANDOM, the five Arenas, RANDOM", async () => {
  const game = await randomGame({ arenaRng: new SeededRandom(3) });
  expect(game.settings.arena).toBe(RANDOM_ARENA);
  const seen: number[] = [];
  for (let i = 0; i < ARENAS.length + 1; i++) {
    game.input({ command: "arena" });
    seen.push(game.settings.arena);
  }
  expect(seen).toEqual([0, 1, 2, 3, 4, RANDOM_ARENA]);
});

test("RANDOM picks an Arena when the Chooser opens, and the Battle keeps it", async () => {
  const game = await randomGame({ responder: undefined, arenaRng: seq(2) });
  expect(game.scene).toBeInstanceOf(ChooserScene);
  const shown = (game.scene as ChooserScene).field.arena;
  game.startBattle("tux", "bug");
  expect(game.scene).toBeInstanceOf(BattleScene);
  expect((game.scene as BattleScene).field.arena).toBe(shown);
});

test("a Battle started directly picks an Arena, a new Battle another pick", async () => {
  const game = await randomGame({ opponent: "bug", arenaRng: seq(2, 4) });
  expect(game.arenaShowing).toBe(2);
  expect((game.scene as BattleScene).field.arena).toBe(ARENAS[2]);
  game.newBattle();
  expect((game.scene as BattleScene).field.arena).toBe(ARENAS[4]);
});

test("switching to RANDOM changes the Arena showing, with a toast", async () => {
  const game = await randomGame({
    opponent: "bug",
    settings: { ...DEFAULT_SETTINGS, arena: 4 },
    arenaRng: new FixedRandom(),
  });
  settle(game);
  game.input({ command: "arena" });
  const scene = game.scene as BattleScene;
  expect(scene.field.arena.name).toBe("Server room");
  expect(scene.field.toast?.text).toBe("Random Arena: Server room");
  game.input({ command: "weather" });
  expect(scene.field.toast?.text).toBe("Weather on: none in Server room");
});

test("picking an Arena doesn't use game.rng", async () => {
  const play = async (settings: typeof DEFAULT_SETTINGS) => {
    const game = await headlessGame({ settings, rng: new SeededRandom(7), opponent: "bug", responder: "tux" });
    settle(game);
    game.input({ command: "pick1" });
    settle(game);
    const s = game.scene as BattleScene;
    return [s.battle.opponent.hp, s.battle.responder.hp];
  };
  expect(await play({ ...DEFAULT_SETTINGS })).toEqual(await play({ ...DEFAULT_SETTINGS, arena: 0 }));
});

test("the Menu says which Arena RANDOM picked", () => {
  const menu = new GameMenu();
  expect(menu.entries({ ...DEFAULT_SETTINGS }, 2)[0]?.info).toBe("Now: random (3 AM)");
  expect(menu.entries({ ...DEFAULT_SETTINGS, arena: 1 }, 2)[0]?.info).toBe("Now: NOC");
  expect(menu.entries({ ...DEFAULT_SETTINGS, weather: true }, 4)[1]?.info).toBe(`Now: ${ARENAS[4]?.weather}`);
});
