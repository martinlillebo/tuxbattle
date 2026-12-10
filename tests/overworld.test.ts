import { expect, test } from "bun:test";
import type { SilentAudio } from "../src/audio/output";
import { Battle } from "../src/battle";
import { CHOOSER_OPPONENTS, COMBATANTS, type OpponentId } from "../src/content";
import { ICONS } from "../src/field";
import type { Game } from "../src/game";
import type { Command } from "../src/input";
import type { Outcome } from "../src/model";
import { OBJECTS, objectAt, PLAN, placeFoes, reach, START, solid } from "../src/overworld/office";
import { SeededRandom } from "../src/rng";
import { BattleScene } from "../src/scenes/battle";
import { ChooserScene } from "../src/scenes/chooser";
import {
  type Dir,
  ENCOUNTER_SECONDS,
  FADE_IN_SECONDS,
  OverworldScene,
  SHIFT_FADE_SECONDS,
  TURN_SECONDS,
  WALK_SECONDS,
} from "../src/scenes/overworld";
import { ShiftEndScene } from "../src/scenes/shift-end";
import { TitleScene } from "../src/scenes/title";
import { advance, FRAME, headlessGame, render } from "../tools/headless";

const played = (game: Game) => (game.audio as SilentAudio).played;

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

/** The office with the Opponents cleared away, so they don't stand in the way of walking tests. */
async function open(): Promise<Game> {
  const game = await headlessGame({ overworld: true });
  const o = office(game);
  o.objects.splice(0, o.objects.length, ...o.objects.filter((thing) => !thing.foe));
  o.motion.clear();
  return game;
}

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

/** Read what the player faces and page through it to the end. */
function readAll(game: Game): void {
  game.input({ command: "confirm" });
  for (let i = 0; i < 20 && office(game).dialog; i++) {
    advance(game, 1);
    game.input({ command: "confirm" });
  }
}

/** Put the player on a free tile beside an Opponent, facing it; returns where it stands. */
function faceFoe(o: OverworldScene, id: OpponentId): { x: number; y: number } {
  const foe = o.objects.find((thing) => thing.foe === id);
  if (!foe) throw new Error(`no ${id} in the office`);
  const sides: [Dir, number, number][] = [
    ["up", 0, 1],
    ["down", 0, -1],
    ["left", 1, 0],
    ["right", -1, 0],
  ];
  const side = sides.find(([, dx, dy]) => !solid(foe.x + dx, foe.y + dy, o.objects));
  if (!side) throw new Error(`${id} is walled in`);
  o.x = foe.x + side[1];
  o.y = foe.y + side[2];
  o.facing = side[0];
  return { x: foe.x, y: foe.y };
}

const seeded = (seed: number) => headlessGame({ overworld: true, officeRng: new SeededRandom(seed) });

test("Space on an Opponent reads its lines, flashes, and starts its Battle; winning clears it from the office", async () => {
  const game = await seeded(1);
  const o = office(game);
  const at = faceFoe(o, "bug");

  readAll(game);
  expect(o.encounter?.foe.foe).toBe("bug");
  advance(game, ENCOUNTER_SECONDS + FRAME);
  expect(game.scene).toBeInstanceOf(BattleScene);
  const battle = (game.scene as BattleScene).battle;
  expect(battle.opponent.id).toBe("bug");
  expect(game.office?.scene).toBe(o);

  battle.outcome = "won";
  game.newBattle();
  expect(game.scene).toBe(o);
  expect(o.dialog?.pages[0]?.[0]).toContain("BUG is fixed");
  expect(objectAt(at.x, at.y, o.objects)).toBeUndefined();
});

test("losing in the office reboots at the start; the Opponent stays", async () => {
  const game = await seeded(2);
  const o = office(game);
  const at = faceFoe(o, "fork_bomb");
  readAll(game);
  advance(game, ENCOUNTER_SECONDS + FRAME);
  (game.scene as BattleScene).battle.outcome = "lost";
  game.newBattle();
  expect([o.x, o.y]).toEqual([START.x, START.y]);
  expect(objectAt(at.x, at.y, o.objects)?.foe).toBe("fork_bomb");
});

test("the office alone: every tile connected, everything readable", () => {
  const { readable } = reach(OBJECTS);
  expect(OBJECTS.filter((thing) => thing.says && !readable.has(thing))).toEqual([]);
});

test("each visit puts every Opponent somewhere new, once, walling nothing off", () => {
  const spots = new Set<string>();
  for (let seed = 0; seed < 40; seed++) {
    const objects = placeFoes(new SeededRandom(seed));
    const foes = objects.filter((thing) => thing.foe);
    expect(foes.map((f) => f.foe).sort()).toEqual([...CHOOSER_OPPONENTS].sort());
    const { readable, tiles } = reach(objects);
    expect(objects.filter((thing) => thing.says && !readable.has(thing))).toEqual([]);
    expect(tiles).toBe(reach(OBJECTS).tiles - foes.length);
    for (const f of foes) {
      expect(Math.abs(f.x - START.x) + Math.abs(f.y - START.y)).toBeGreaterThanOrEqual(3);
      spots.add(`${f.foe}@${f.x},${f.y}`);
    }
  }
  expect(spots.size).toBeGreaterThan(150);
});

test("an office Battle opens without the blinds, and the office fades back in from black", async () => {
  const game = await headlessGame({ overworld: true, officeRng: new SeededRandom(3), instant: false });
  const o = office(game);
  faceFoe(o, "heisenbug");
  readAll(game);
  advance(game, ENCOUNTER_SECONDS + FRAME);
  const scene = game.scene as BattleScene;
  advance(game, FRAME);
  expect(scene.field.blinds).toBe(0);

  scene.battle.outcome = "fled";
  game.newBattle();
  const brightness = () => {
    const px = render(game).pixels;
    let sum = 0;
    for (const c of px) sum += (c & 0xff) + ((c >> 8) & 0xff) + ((c >> 16) & 0xff);
    return sum;
  };
  const dark = brightness();
  advance(game, FADE_IN_SECONDS + FRAME);
  expect(dark).toBeLessThan(brightness() / 4);
});

test("the office plays its own Track, the Battle its own, and m and the ♪ icon work in the office", async () => {
  const game = await headlessGame({ overworld: true, officeRng: new SeededRandom(1) });
  const o = office(game);
  expect(game.audio.current).toBe("office");
  expect(game.audio.volume).toBeGreaterThan(0);
  game.input({ command: "music" });
  expect(game.settings.musicLevel).toBe(2);
  game.input({ pointer: { kind: "tap", x: ICONS.music.x + 2, y: ICONS.music.y + 2 } });
  expect(game.settings.musicLevel).toBe(3);
  game.input({ command: "sound" });
  expect(game.settings.sound).toBe(false);

  faceFoe(o, "bug");
  readAll(game);
  advance(game, ENCOUNTER_SECONDS + FRAME);
  expect(game.audio.current).toBe("battle");
  (game.scene as BattleScene).battle.outcome = "fled";
  game.newBattle();
  expect(game.audio.current).toBe("office");
});

test("responderHp starts the Battle at that HP, clamped to 1..max", () => {
  const start = (responderHp: number) => new Battle({ responder: "tux", responderHp }).responder;
  const max = COMBATANTS.tux.hp;
  expect(start(40).hp).toBe(40);
  expect(start(9999).hp).toBe(max);
  expect(start(0).hp).toBe(1);
  expect(new Battle({ responder: "tux" }).responder.hp).toBe(max);
});

/** Meet an Opponent, fight it, and come back with an Outcome and the Responder's HP at the end. */
function fight(game: Game, id: OpponentId, outcome: Outcome, hp?: number): BattleScene {
  const o = office(game);
  faceFoe(o, id);
  readAll(game);
  advance(game, ENCOUNTER_SECONDS + FRAME);
  const scene = game.scene as BattleScene;
  if (hp !== undefined) scene.battle.responder.hp = hp;
  scene.battle.outcome = outcome;
  game.newBattle();
  return scene;
}

test("HP carries from Battle to Battle; Lost resets to full", async () => {
  const game = await seeded(4);
  const o = office(game);
  const max = COMBATANTS.tux.hp;
  expect(o.hp).toBe(max);
  fight(game, "bug", "fled", 50);
  expect(o.hp).toBe(50);
  readAll(game);

  faceFoe(o, "heisenbug");
  readAll(game);
  advance(game, ENCOUNTER_SECONDS + FRAME);
  const scene = game.scene as BattleScene;
  expect(scene.battle.responder.hp).toBe(50);
  scene.battle.responder.hp = 20;
  scene.battle.outcome = "won";
  game.newBattle();
  expect(o.hp).toBe(20);
  readAll(game);

  fight(game, "fork_bomb", "lost", 0);
  expect(o.hp).toBe(max);
});

/** Stand at the coffee machine facing it. */
function faceCoffee(o: OverworldScene): void {
  const coffee = o.objects.find((t) => t.variant === "coffee");
  if (!coffee) throw new Error("no coffee machine");
  o.x = coffee.x;
  o.y = coffee.y + 1;
  o.facing = "up";
}

test("the coffee machine heals to full with `restore` on its third page", async () => {
  const game = await open();
  const o = office(game);
  o.hp = 30;
  faceCoffee(o);
  game.input({ command: "confirm" });
  expect(o.dialog?.pages.length).toBe(3);
  expect(o.hp).toBe(30);
  advance(game, 1);
  game.input({ command: "confirm" });
  game.input({ command: "confirm" });
  advance(game, 1);
  game.input({ command: "confirm" });
  expect(o.dialog?.page).toBe(2);
  expect(o.dialog?.pages[2]).toEqual(["TUX is fully caffeinated."]);
  expect(o.hp).toBe(COMBATANTS.tux.hp);
  expect(played(game)).toContain("restore");

  // full already: the other line, no sound
  o.dialog = null;
  played(game).length = 0;
  faceCoffee(o);
  readAll(game);
  expect(played(game)).not.toContain("restore");
  faceCoffee(o);
  game.input({ command: "confirm" });
  expect(office(game).dialog?.pages[2]).toEqual(["TUX is already fully caffeinated."]);
});

test("the SysAdmin's coffee machine adds his Coffee line", async () => {
  const game = await headlessGame({ overworld: true, responder: "sysadmin" });
  const o = office(game);
  faceCoffee(o);
  game.input({ command: "confirm" });
  expect(o.dialog?.pages.length).toBe(4);
  expect(o.dialog?.pages[3]).toEqual(["Coffee goes in, productivity comes", "out."]);
});

test("clearing all five Opponents shows the shift card; a key goes to the Title screen", async () => {
  const game = await seeded(5);
  const o = office(game);
  fight(game, "bug", "fled");
  readAll(game);
  fight(game, "bug", "lost");
  readAll(game);
  const order: [OpponentId, Outcome][] = [
    ["bug", "won"],
    ["heisenbug", "caught"],
    ["fork_bomb", "won"],
    ["expired_cert", "won"],
    ["unpatched_server", "caught"],
  ];
  for (const [id, outcome] of order) {
    expect(game.scene).toBe(o);
    fight(game, id, outcome);
    if (id !== "unpatched_server") readAll(game);
  }
  readAll(game);
  expect(game.scene).toBe(o);
  advance(game, SHIFT_FADE_SECONDS + FRAME);
  const card = game.scene as ShiftEndScene;
  expect(card).toBeInstanceOf(ShiftEndScene);
  expect(card.lines.slice(1)).toEqual([
    "BUG fixed",
    "HEISENBUG filed",
    "FORK BOMB fixed",
    "EXPIRED CERT fixed",
    "UNPATCHED SERVER filed",
    "Reboots: 1  Walked away: 1",
  ]);
  expect(card.lines[0]).toMatch(/^Shift: \d\d:\d\d$/);
  expect(game.audio.volume).toBe(0);
  render(game);

  game.input({ command: "confirm" });
  expect(game.scene).toBeInstanceOf(TitleScene);
});

test("leaving the Title screen selects the battle Track again", async () => {
  const game = await headlessGame({ overworld: true, responder: undefined });
  game.audio.track("office");
  game.start();
  expect(game.scene).toBeInstanceOf(ChooserScene);
  expect(game.audio.current).toBe("battle");
});
