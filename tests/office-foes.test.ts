import { expect, test } from "bun:test";
import type { OpponentId } from "../src/content";
import type { Game } from "../src/game";
import type { Command } from "../src/input";
import { OBJECTS, type OfficeObject, reach, START } from "../src/overworld/office";
import { SeededRandom } from "../src/rng";
import type { BattleScene } from "../src/scenes/battle";
import {
  BLINK_GAP,
  BUBBLE_SECONDS,
  COPY_SECONDS,
  type Dir,
  ENCOUNTER_SECONDS,
  OverworldScene,
  TURN_SECONDS,
  talkFrame,
  WALK_SECONDS,
} from "../src/scenes/overworld";
import { advance, FRAME, headlessGame, render } from "../tools/headless";

function office(game: Game): OverworldScene {
  if (!(game.scene instanceof OverworldScene)) throw new Error("not in the office");
  return game.scene;
}

/** A seeded office with only one Opponent left, standing still on a chosen tile; the player stands at (px, py). */
async function lone(id: OpponentId, at: [number, number], facing: Dir, player: [number, number], seed = 1) {
  const game = await headlessGame({ overworld: true, officeRng: new SeededRandom(seed) });
  const o = office(game);
  for (const other of o.objects.filter((thing) => thing.foe && thing.foe !== id)) {
    o.objects.splice(o.objects.indexOf(other), 1);
    o.motion.delete(other);
  }
  const foe = o.objects.find((thing) => thing.foe === id) as OfficeObject;
  [foe.x, foe.y] = at;
  foe.facing = facing;
  const motion = o.motion.get(foe);
  if (!motion) throw new Error("no motion");
  motion.timer = Number.POSITIVE_INFINITY;
  [o.x, o.y] = player;
  o.facing = "up";
  return { game, o, foe, motion };
}

function walk(game: Game, command: Command): void {
  game.held.add(command);
  game.input({ command });
  advance(game, TURN_SECONDS + WALK_SECONDS * 0.5);
  game.held.delete(command);
  advance(game, 1);
}

/** Play on, keeping every Opponent calm so that wandering is never interrupted by a spotting. */
function run(game: Game, seconds: number, each?: () => void): void {
  const o = office(game);
  for (let t = 0; t < seconds; t += FRAME) {
    for (const m of o.motion.values()) m.calm = true;
    game.update(FRAME);
    each?.();
  }
}

// the Bug stands at (12, 7) facing left: it sees (11..8, 7)
const SIGHT_LINE: [number, number] = [12, 7];

test("walking into an Opponent's sight: '!', a sound, it walks up, its lines type, then the Battle", async () => {
  const { game, o, foe } = await lone("bug", SIGHT_LINE, "left", [8, 8]);
  walk(game, "up");
  advance(game, 1);
  expect(o.spot).toBeNull();
  expect(game.audio.played).toContain("spotted");
  expect(o.dialog?.foe).toBe(foe);
  expect([o.x, o.y, o.facing]).toEqual([8, 7, "right"]);
  expect([foe.x, foe.y]).toEqual([9, 7]);
  expect(o.dialog?.pages[0]?.[0]).toContain("skitters");
});

test("the '!' shows for half a second, the player ignores keys meanwhile", async () => {
  const { game, o, foe } = await lone("bug", SIGHT_LINE, "left", [8, 8]);
  game.held.add("up");
  game.input({ command: "up" });
  advance(game, WALK_SECONDS + 0.05);
  expect(o.spot?.phase).toBe("bubble");
  expect(game.audio.played).toEqual(["spotted"]);
  game.input({ command: "left" });
  advance(game, BUBBLE_SECONDS - 0.1);
  expect(o.spot?.phase).toBe("bubble");
  expect([o.x, o.y]).toEqual([8, 7]);
  advance(game, 0.2);
  expect(o.spot?.phase).toBe("walk");
  advance(game, WALK_SECONDS * 3 + 0.2);
  expect(o.spot).toBeNull();
  expect([foe.x, foe.y]).toEqual([9, 7]);
  expect(o.dialog).not.toBeNull();
  expect([o.x, o.y]).toEqual([8, 7]);
  game.held.delete("up");

  for (let i = 0; i < 20 && o.dialog; i++) {
    advance(game, 1);
    game.input({ command: "confirm" });
  }
  expect(o.encounter?.foe).toBe(foe);
  advance(game, ENCOUNTER_SECONDS + FRAME);
  expect((game.scene as BattleScene).battle.opponent.id).toBe("bug");
});

test("anything solid in the line blocks the sight", async () => {
  const { game, o } = await lone("bug", SIGHT_LINE, "left", [8, 8]);
  o.objects.push({ kind: "plant", x: 10, y: 7 });
  walk(game, "up");
  expect(o.spot).toBeNull();
  expect(o.dialog).toBeNull();
  expect([o.x, o.y]).toEqual([8, 7]);
});

test("beyond four tiles, or beside the line, nothing happens", async () => {
  const { game, o } = await lone("bug", SIGHT_LINE, "left", [7, 8]);
  walk(game, "up");
  expect([o.x, o.y]).toEqual([7, 7]);
  expect(o.spot).toBeNull();
  walk(game, "down");
  walk(game, "right");
  expect([o.x, o.y]).toEqual([8, 8]);
  expect(o.spot).toBeNull();
  expect(o.dialog).toBeNull();
});

test("after a Battle the Opponent is calm until the player has left its sight", async () => {
  const { game, o, motion } = await lone("bug", SIGHT_LINE, "left", [8, 7]);
  o.afterBattle("bug", "fled");
  motion.timer = Number.POSITIVE_INFINITY;
  game.input({ command: "confirm" });
  advance(game, 1);
  game.input({ command: "confirm" });
  expect(o.dialog).toBeNull();
  walk(game, "right");
  expect([o.x, o.y]).toEqual([9, 7]);
  expect(o.spot).toBeNull();
  expect(o.dialog).toBeNull();
  walk(game, "down");
  walk(game, "up");
  advance(game, 2);
  expect(o.dialog?.pages[0]?.[0]).toContain("skitters");
});

test("reading an Opponent from the side turns it to face the player", async () => {
  const { game, o, foe } = await lone("bug", SIGHT_LINE, "down", [12, 9]);
  o.facing = "up";
  foe.y = 8;
  game.input({ command: "confirm" });
  expect(foe.facing).toBe("down");
  expect(o.dialog?.foe).toBe(foe);
});

test("over 120 s of wandering: the Bug moves, the Server doesn't, nobody stands on the player or START, the office stays whole", async () => {
  const game = await headlessGame({ overworld: true, officeRng: new SeededRandom(5) });
  const o = office(game);
  const foes = o.objects.filter((thing) => thing.foe);
  const server = foes.find((f) => f.foe === "unpatched_server") as OfficeObject;
  const serverAt = [server.x, server.y, server.facing];
  const bugs = new Set<string>();
  const base = reach(OBJECTS).tiles;
  const bug = foes.find((f) => f.foe === "bug") as OfficeObject;
  let seconds = 0;
  run(game, 120, () => {
    bugs.add(`${bug.x},${bug.y}`);
    for (const f of foes) {
      expect([f.x, f.y]).not.toEqual([o.x, o.y]);
      expect([f.x, f.y]).not.toEqual([START.x, START.y]);
    }
    if (Math.floor(o.clock) > seconds) {
      seconds = Math.floor(o.clock);
      const { tiles, readable } = reach(o.objects);
      expect(tiles).toBe(base - foes.length);
      expect(o.objects.filter((thing) => thing.says && !readable.has(thing))).toEqual([]);
    }
  });
  expect(bugs.size).toBeGreaterThan(5);
  expect([server.x, server.y, server.facing]).toEqual(serverAt);
});

test("the Heisenbug blinks away when approached, then not again within 8 s", async () => {
  const { game, o, foe, motion } = await lone("heisenbug", [12, 7], "up", [10, 8]);
  run(game, 0.1);
  expect(motion.blink).not.toBeNull();
  run(game, 0.7);
  expect(motion.blink).toBeNull();
  expect(Math.abs(foe.x - o.x) + Math.abs(foe.y - o.y)).toBeGreaterThanOrEqual(5);

  o.x = foe.x - 1;
  o.y = foe.y;
  let blinked = false;
  run(game, BLINK_GAP - 1.5, () => {
    if (motion.blink !== null) blinked = true;
    o.x = foe.x - 1;
  });
  expect(blinked).toBe(false);
  run(game, 2);
  expect(motion.lastBlink).toBeGreaterThan(8);
});

test("a Fork Bomb leaves a copy that vanishes after 2 s", async () => {
  const { game, o, motion } = await lone("fork_bomb", [12, 7], "down", [3, 3]);
  for (let i = 0; i < 30 && o.copies.length === 0; i++) {
    motion.timer = 0;
    advance(game, 0.3);
  }
  const copy = o.copies[0];
  if (!copy) throw new Error("no copy");
  advance(game, COPY_SECONDS - 0.3);
  expect(o.copies).toContain(copy);
  advance(game, 0.4);
  expect(o.copies).not.toContain(copy);
});

test("the intern turns to face the player while she talks, and back when it closes", async () => {
  const game = await headlessGame({ overworld: true, officeRng: new SeededRandom(1) });
  const o = office(game);
  o.x = 21;
  o.y = 14;
  o.facing = "up";
  const before = render(game).pixels.slice();
  game.input({ command: "confirm" });
  expect(o.dialog?.npc?.dir).toBe("down");
  expect(talkFrame("intern", "down")?.name).toBe("intern-down");
  expect(talkFrame("dev", "down")).toBeNull();
  const during = render(game).pixels;
  expect(during.some((c, i) => c !== before[i])).toBe(true);
  for (let i = 0; i < 20 && o.dialog; i++) {
    advance(game, 1);
    game.input({ command: "confirm" });
  }
  expect(o.dialog).toBeNull();
  expect(render(game).pixels.some((c, i) => c !== during[i])).toBe(true);
});

test("an Opponent's own turn or step that puts a standing player in sight spots them", async () => {
  const { game, o, foe, motion } = await lone("bug", SIGHT_LINE, "up", [8, 7]);
  for (let i = 0; i < 100 && !o.spot; i++) {
    foe.x = SIGHT_LINE[0];
    foe.y = SIGHT_LINE[1];
    foe.facing = "up";
    motion.step = null;
    motion.timer = 0;
    advance(game, 0.3);
  }
  expect(o.spot?.foe).toBe(foe);
  expect(foe.facing).toBe("left");
});

test("an Opponent may not step into the tile the player is stepping into", async () => {
  const { o, foe } = await lone("bug", [8, 8], "left", [6, 8]);
  const legal = (x: number, y: number) =>
    (o as unknown as { legal(f: OfficeObject, x: number, y: number): boolean }).legal(foe, x, y);
  expect(legal(7, 8)).toBe(true);
  o.moving = "right";
  o.bumping = false;
  expect(legal(7, 8)).toBe(false);
});

test("the Expired Cert walks a tile in 0.5 s", async () => {
  const { game, motion } = await lone("expired_cert", [12, 7], "down", [3, 3]);
  for (let i = 0; i < 30 && !motion.step; i++) {
    motion.timer = 0;
    advance(game, FRAME);
  }
  expect(motion.step?.seconds).toBe(0.5);
  advance(game, 0.45);
  expect(motion.step).not.toBeNull();
  advance(game, 0.1);
  expect(motion.step).toBeNull();
});

test("an Opponent can't be read mid-blink or mid-step", async () => {
  const { game, o, foe, motion } = await lone("bug", [9, 7], "left", [8, 7]);
  o.facing = "right";
  motion.blink = 0.1;
  game.input({ command: "confirm" });
  expect(o.dialog).toBeNull();
  motion.blink = null;
  motion.step = { dir: "left", progress: 0.5, seconds: 0.25 };
  game.input({ command: "confirm" });
  expect(o.dialog).toBeNull();
  motion.step = null;
  game.input({ command: "confirm" });
  expect(o.dialog?.foe).toBe(foe);
});

test("the security engineer turns to the player while talking, and back after", async () => {
  const { game, o } = await lone("bug", [12, 7], "left", [15, 3]);
  o.facing = "left";
  const before = render(game).pixels.slice();
  game.input({ command: "confirm" });
  expect(o.dialog?.npc?.dir).toBe("right");
  expect(talkFrame("sec", "right")).toEqual({ name: "sec-left", flip: true });
  expect(render(game).pixels.some((c, i) => c !== before[i])).toBe(true);
  for (let i = 0; i < 20 && o.dialog; i++) {
    advance(game, 1);
    game.input({ command: "confirm" });
  }
  expect(o.dialog).toBeNull();
});

test("other Opponents finish their steps during a spot", async () => {
  const { game, o } = await lone("bug", SIGHT_LINE, "left", [8, 8]);
  const other: OfficeObject = { kind: "opponent", foe: "fork_bomb", x: 3, y: 12, facing: "down", says: [] };
  o.objects.push(other);
  const m = {
    timer: Number.POSITIVE_INFINITY,
    step: null,
    calm: true,
    blink: null,
    lastBlink: Number.NEGATIVE_INFINITY,
  };
  o.motion.set(other, m);
  walk(game, "up");
  expect(o.spot).not.toBeNull();
  (m as { step: unknown }).step = { dir: "down", progress: 0.2, seconds: 0.25 };
  advance(game, 0.3);
  expect(m.step).toBeNull();
});
