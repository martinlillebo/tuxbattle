import { expect, test } from "bun:test";
import { OPPONENT_IDS } from "../src/content";
import type { Game } from "../src/game";
import type { Command } from "../src/input";
import { SeededRandom } from "../src/rng";
import { BattleScene } from "../src/scenes/battle";
import { ChooserScene } from "../src/scenes/chooser";
import { TitleScene } from "../src/scenes/title";
import { advance, FRAME, headlessGame, render, settle } from "../tools/headless";
import { FixedRandom } from "./support";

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

async function battle(seed = 1, opponent: (typeof OPPONENT_IDS)[number] = "bug") {
  const game = await headlessGame({ rng: new SeededRandom(seed), arenaRng: new FixedRandom(), opponent });
  settle(game);
  return game;
}

test("the Title screen waits for any key, which opens the Chooser and unlocks audio", async () => {
  const game = await headlessGame({ title: true, responder: undefined });
  expect(game.scene).toBeInstanceOf(TitleScene);
  game.input({ pointer: { kind: "hover", x: 10, y: 10 } });
  expect(game.scene).toBeInstanceOf(TitleScene);
  game.input({ command: "confirm" });
  expect(game.scene).toBeInstanceOf(ChooserScene);
});

test("the intro ends at the Actions with both Combatants and boxes in place", async () => {
  const game = await battle();
  const s = scene(game);
  expect(s.screen).toBe("actions");
  expect(s.field.blinds).toBe(0);
  for (const side of ["RESPONDER", "OPPONENT"] as const) {
    expect(s.field.actors[side]).toMatchObject({ visible: true, dx: 0, dy: 0, tintAmount: 0 });
    expect(s.field.boxes[side]).toMatchObject({ visible: true, dx: 0 });
  }
  expect(game.audio.played).toContain("pop");
});

test("the opening menu opens the lists, and Esc goes back", async () => {
  const game = await battle();
  press(game, "pick1");
  expect(scene(game).screen).toBe("fight");
  expect(scene(game).menu.entries.map((e) => e.label)).toEqual([
    "Patch",
    "CIS Hardening",
    "Friday hotfix",
    "git bisect",
  ]);
  press(game, "back", "right", "confirm");
  expect(scene(game).screen).toBe("bag");
  expect(scene(game).menu.entries.map((e) => e.label)).toEqual(["VM Snapshot ×1", "Playbook ×2", "Bug Tracker ×3"]);
  press(game, "pick1");
  expect(scene(game).menu.note).toBe("It won't have any effect.");
  press(game, "back", "pick3", "confirm");
  expect(scene(game).menu.note).toBe("TUX is already in battle!");
});

test("battle text waits for the player, and a press while typing shows the whole line", async () => {
  const game = await battle();
  press(game, "pick1", "pick4");
  const s = scene(game);
  expect(s.menu.typing).toBe(true);
  press(game, "confirm");
  expect(s.menu.typing).toBe(false);
  advance(game, 5);
  expect(s.menu.waiting).toBe(true);
  expect(s.screen).toBe("busy");
  press(game, "confirm");
  expect(s.menu.waiting).toBe(false);
});

test("a press clings unless it sets off a sound of its own; cursor moves are silent", async () => {
  const game = await headlessGame({ rng: new SeededRandom(1), arenaRng: new FixedRandom(), opponent: "bug" });
  const heard = (...commands: Command[]) => {
    const from = game.audio.played.length;
    for (const command of commands) {
      game.input({ command });
      advance(game, FRAME);
    }
    return game.audio.played.slice(from);
  };
  const untilWaiting = () => {
    while (!scene(game).menu.waiting) advance(game, FRAME);
  };
  untilWaiting();
  expect(heard("confirm")).toEqual(["pop"]);
  untilWaiting();
  expect(heard("confirm")).toEqual(["cling"]);
  expect(heard("down", "up")).toEqual([]);
  expect(heard("pick1")).toEqual(["cling"]);
  advance(game, 0.2);
  expect(heard("back")).toEqual(["cling"]);
  expect(heard("pick1")).toEqual(["cling"]);
  advance(game, 0.2);
  expect(heard("pick4")).toEqual(["bisect"]);
  expect(heard("confirm")).toEqual(["cling"]);
  expect(heard("music", "sound", "sound")).toEqual(["cling", "cling"]);
});

test("a fight Turn drains the Bug's HP bar and returns to the Actions", async () => {
  const game = await battle();
  press(game, "pick1", "pick4");
  settle(game);
  const s = scene(game);
  expect(s.screen).toBe("actions");
  expect(s.field.boxes.OPPONENT.hp).toBe(s.battle.opponent.hp);
  expect(s.battle.opponent.hp).toBeLessThan(s.battle.opponent.maxHp);
  expect(game.audio.played).toContain("bisect");
  expect(game.audio.played.some((name) => name === "hit" || name === "critical")).toBe(true);
});

test("input is ignored while a Turn plays out", async () => {
  const game = await battle();
  press(game, "pick1", "pick4");
  const hp = scene(game).battle.opponent.hp;
  press(game, "pick4", "pick4");
  expect(scene(game).battle.opponent.hp).toBe(hp);
});

test("running away ends the Battle with a banner, and r starts a new one", async () => {
  const game = await battle();
  press(game, "pick4");
  settle(game);
  const s = scene(game);
  expect(s.battle.outcome).toBe("fled");
  expect(s.screen).toBe("over");
  expect(s.field.banner?.title).toBe("✖ INFRASTRUCTURE LOST");
  game.input({ command: "restart" });
  expect(scene(game)).not.toBe(s);
  expect(scene(game).battle.over).toBe(false);
});

test("the mouse hovers and taps buttons, and right-click goes back", async () => {
  const game = await battle();
  game.input({ pointer: { kind: "hover", x: 200, y: 140 } });
  expect(scene(game).menu.cursor).toBe(3);
  game.input({ pointer: { kind: "tap", x: 140, y: 120 } });
  advance(game, 0.2);
  expect(scene(game).screen).toBe("fight");
  game.input({ pointer: { kind: "secondary", x: 0, y: 0 } });
  expect(scene(game).screen).toBe("actions");
});

test("the lists sit in the bottom panel: a tap on an entry chooses it, a tap above goes back", async () => {
  const game = await battle();
  press(game, "pick1");
  game.input({ pointer: { kind: "tap", x: 60, y: 80 } });
  expect(scene(game).screen).toBe("actions");
  press(game, "pick1");
  game.input({ pointer: { kind: "tap", x: 180, y: 150 } });
  expect(scene(game).screen).toBe("busy");
  expect(game.audio.played).toContain("bisect");
});

test("the ♪ and speaker icons and m and s change the Settings, which outlast the Battle", async () => {
  const game = await battle();
  game.input({ pointer: { kind: "tap", x: 188, y: 5 } });
  press(game, "music");
  expect(game.settings.musicLevel).toBe(3);
  expect(game.audio.volume).toBe(0.4);
  game.input({ pointer: { kind: "tap", x: 203, y: 5 } });
  expect(game.settings.sound).toBe(false);
  game.input({ command: "restart" });
  expect(scene(game).field.musicLevel).toBe(3);
  expect(scene(game).field.soundOn).toBe(false);
});

test("b cycles the Arenas and w switches Weather, with a toast; both outlast the Battle", async () => {
  const game = await battle();
  press(game, "arena", "arena", "arena");
  expect(scene(game).field.arena.name).toBe("Route 404");
  expect(scene(game).field.toast?.text).toBe("Arena: Route 404");
  press(game, "weather");
  expect(scene(game).field.weather).toBe(true);
  expect(scene(game).field.toast?.text).toBe("Weather: packet loss");
  game.input({ command: "restart" });
  expect(scene(game).field.arena.name).toBe("Route 404");
  expect(scene(game).field.weather).toBe(true);
  press(game, "arena");
  press(game, "arena");
  expect(scene(game).field.toast?.text).toBe("Random Arena: Server room");
  expect(scene(game).field.arena.name).toBe("Server room");
  press(game, "weather", "weather");
  expect(scene(game).field.toast?.text).toBe("Weather on: none in Server room");
  advance(game, 2.1);
  expect(scene(game).field.toast).toBeNull();
});

test("a hit spikes the Arena, and the spike fades", async () => {
  const game = await battle();
  press(game, "pick1", "pick4");
  const s = scene(game);
  let peak = 0;
  for (let t = 0; t < 10 && peak < 1; t += FRAME) {
    advance(game, FRAME);
    if (s.menu.waiting) press(game, "confirm");
    peak = Math.max(peak, s.field.spike);
  }
  expect(peak).toBe(1);
  advance(game, 1.5);
  expect(s.field.spike).toBe(0);
});

test("whole Battles play out against every Opponent, and sprites return to rest", async () => {
  for (const opponent of OPPONENT_IDS) {
    const game = await battle(3, opponent);
    for (let turn = 0; turn < 60 && scene(game).screen !== "over"; turn++) {
      press(game, "pick1", "pick4");
      settle(game);
      const s = scene(game);
      if (s.screen === "over") break;
      for (const side of ["RESPONDER", "OPPONENT"] as const) {
        expect(s.field.actors[side]).toMatchObject({ dx: 0, dy: 0, sink: 0, tintAmount: 0, solid: undefined });
      }
      expect(s.field.shake).toEqual({ x: 0, y: 0 });
      render(game);
    }
    expect(scene(game).screen).toBe("over");
  }
});

test("instant mode finishes a Turn in one step", async () => {
  const game = await headlessGame({ rng: new SeededRandom(2), opponent: "bug", instant: true });
  game.update(FRAME);
  expect(scene(game).screen).toBe("actions");
  game.input({ command: "pick4" });
  game.update(FRAME);
  expect(scene(game).screen).toBe("over");
});
