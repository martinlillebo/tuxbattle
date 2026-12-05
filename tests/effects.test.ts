import { expect, test } from "bun:test";
import { MOVES } from "../src/content";
import { Effects } from "../src/effects";
import { Framebuffer, rgb } from "../src/framebuffer";
import type { BattleEvent } from "../src/model";
import { SeededRandom } from "../src/rng";
import { BattleScene } from "../src/scenes/battle";
import { advance, FRAME, headlessGame, settle } from "../tools/headless";

const RED = rgb(255, 0, 0);
const AREA = { x: 100, y: 40, w: 30, h: 30 };

function snapshot(seed: number): Uint32Array {
  const fx = new Effects(new SeededRandom(seed));
  fx.sparks(50, 50, RED);
  fx.sparkle(AREA, RED);
  fx.ring(60, 60, 20, RED);
  fx.stars(80, 50, RED);
  fx.dust(AREA, RED);
  const fb = new Framebuffer();
  for (let i = 0; i < 10; i++) fx.update(FRAME);
  fx.draw(fb);
  return fb.pixels;
}

test("effects expire after their life", () => {
  const fx = new Effects();
  fx.sparks(50, 50, RED);
  fx.sparkle(AREA, RED);
  fx.ring(60, 60, 20, RED);
  fx.stars(80, 50, RED);
  fx.dust(AREA, RED);
  fx.glitch(AREA, 0.3);
  expect(fx.particleCount).toBeGreaterThan(30);
  expect(fx.ringCount).toBe(1);
  expect(fx.glitchCount).toBe(1);
  for (let i = 0; i < 120; i++) fx.update(FRAME);
  expect(fx.count).toBe(0);
});

test("a fixed seed draws the same pixels, and effects draw something", () => {
  expect(snapshot(3)).toEqual(snapshot(3));
  expect(snapshot(3).some((p) => p !== 0)).toBe(true);
});

test("nothing is drawn below the battlefield or outside the framebuffer", () => {
  const fx = new Effects();
  fx.sparks(-5, 200, RED, 30);
  fx.sparks(250, 130, RED, 30);
  const fb = new Framebuffer();
  fx.draw(fb);
  fx.update(0.1);
  fx.draw(fb);
  expect(fb.pixels.every((p) => p === 0)).toBe(true);
});

test("a glitch shifts rows inside its rectangle only", () => {
  const fx = new Effects(new SeededRandom(2));
  fx.glitch(AREA, 1);
  fx.update(0.01);
  const fb = new Framebuffer();
  for (let y = 0; y < fb.height; y++) for (let x = 0; x < fb.width; x++) fb.set(x, y, rgb(x, y, 7));
  const before = fb.pixels.slice();
  fx.draw(fb);
  let changed = 0;
  for (let y = 0; y < fb.height; y++) {
    for (let x = 0; x < fb.width; x++) {
      if (fb.get(x, y) === before[y * fb.width + x]) continue;
      changed++;
      expect(x >= AREA.x && x < AREA.x + AREA.w && y >= AREA.y && y < AREA.y + AREA.h).toBe(true);
    }
  }
  expect(changed).toBeGreaterThan(0);
});

async function battle() {
  const game = await headlessGame({ rng: new SeededRandom(1), opponent: "bug" });
  settle(game);
  return game;
}

function scene(game: Awaited<ReturnType<typeof battle>>): BattleScene {
  if (!(game.scene instanceof BattleScene)) throw new Error("not in a Battle");
  return game.scene;
}

function choose(game: Awaited<ReturnType<typeof battle>>, ...commands: ("pick1" | "pick2" | "pick4")[]) {
  for (const command of commands) {
    game.input({ command });
    advance(game, FRAME);
    while (scene(game).menu.pressed !== null) advance(game, FRAME);
  }
}

function step(game: Awaited<ReturnType<typeof battle>>): void {
  advance(game, FRAME);
  const s = scene(game);
  if (s.menu.waiting && !s.menu.typing) game.input({ command: "confirm" });
}

test("a hit throws sparks after the hit-stop, not during it", async () => {
  const game = await battle();
  const fx = scene(game).field.effects;
  choose(game, "pick1", "pick4");
  let hitAt = -1;
  let sparksAt = -1;
  for (let i = 0; i < 1200 && sparksAt < 0; i++) {
    step(game);
    if (hitAt < 0 && game.audio.played.some((n) => n === "hit" || n === "critical")) hitAt = i;
    if (hitAt >= 0 && fx.particleCount > 0) sparksAt = i;
  }
  expect(hitAt).toBeGreaterThanOrEqual(0);
  expect((sparksAt - hitAt) * FRAME).toBeGreaterThanOrEqual(0.099);
});

test("an Automation's tick spins its gear up and zaps, with its own sound and no hit", async () => {
  const game = await headlessGame({ rng: new SeededRandom(1), opponent: "bug", responder: "sysadmin" });
  settle(game);
  choose(game, "pick1", "pick4");
  settle(game);
  choose(game, "pick1", "pick2");
  const field = scene(game).field;
  const gear = () => field.actors.OPPONENT.gear;
  let from = -1;
  let swelled = false;
  let flashed = false;
  let zapped = false;
  for (let i = 0; i < 3000 && !scene(game).choosing; i++) {
    const before = game.audio.played.length;
    step(game);
    if (from < 0 && gear()) from = before;
    if (gear()?.scale === 2) swelled = true;
    if (from >= 0 && field.actors.OPPONENT.solid !== undefined) flashed = true;
    if (from >= 0 && field.props.length > 0) zapped = true;
  }
  expect(from).toBeGreaterThanOrEqual(0);
  expect(game.audio.played[from]).toBe("cron");
  expect(swelled).toBe(true);
  expect(zapped).toBe(true);
  expect(flashed).toBe(false);
  expect(game.audio.played.slice(from)).not.toContain("hit");
  expect(field.props).toEqual([]);
  expect(gear()).toBeUndefined();
});

test("the SysAdmin sips a Coffee: the mug comes up, then the idle comes back", async () => {
  const game = await headlessGame({ rng: new SeededRandom(1), opponent: "bug", responder: "sysadmin" });
  settle(game);
  choose(game, "pick1", "pick1");
  settle(game);
  choose(game, "pick2", "pick1");
  const me = scene(game).field.actors.RESPONDER;
  const poses = new Set<string>();
  for (let i = 0; i < 3000 && !scene(game).choosing; i++) {
    step(game);
    if (me.pose) poses.add(me.pose);
  }
  expect([...poses]).toEqual(["sip1", "sip2"]);
  expect(me.pose).toBeUndefined();
});

test("CIS Hardening leaves a ring and sparkles", async () => {
  const game = await battle();
  const fx = scene(game).field.effects;
  choose(game, "pick1", "pick2");
  let ring = 0;
  let particles = 0;
  for (let i = 0; i < 1500; i++) {
    step(game);
    ring = Math.max(ring, fx.ringCount);
    particles = Math.max(particles, fx.particleCount);
  }
  expect(ring).toBeGreaterThan(0);
  expect(particles).toBeGreaterThan(5);
});

// ---- scene level: crafted Events replayed through the Battle scene ----

type Game = Awaited<ReturnType<typeof battle>>;
type Counts = {
  particles: number;
  rings: number;
  glitches: number;
  firstParticle: number;
  firstGlitch: number;
  lungeAt: number;
};

async function replay(
  events: Partial<BattleEvent> & { kind: BattleEvent["kind"] },
  tweak?: (s: BattleScene) => void,
  seconds = 3,
): Promise<{ game: Game; counts: Counts }> {
  const game = await battle();
  const s = scene(game);
  tweak?.(s);
  const event = {
    text: "x",
    subject: "RESPONDER",
    responder: s.battle.responder,
    opponent: s.battle.opponent,
    ...events,
  } as BattleEvent;
  (s as unknown as { play(e: BattleEvent[]): void }).play([event]);
  const counts: Counts = { particles: 0, rings: 0, glitches: 0, firstParticle: -1, firstGlitch: -1, lungeAt: -1 };
  const a = s.field.actors[event.subject ?? "RESPONDER"];
  for (let i = 0; i < seconds / FRAME; i++) {
    step(game);
    const fx = s.field.effects;
    counts.particles = Math.max(counts.particles, fx.particleCount);
    counts.rings = Math.max(counts.rings, fx.ringCount);
    counts.glitches = Math.max(counts.glitches, fx.glitchCount);
    if (counts.firstParticle < 0 && fx.particleCount) counts.firstParticle = i;
    if (counts.firstGlitch < 0 && fx.glitchCount) counts.firstGlitch = i;
    if (counts.lungeAt < 0 && Math.abs(a.dx) > 0.5) counts.lungeAt = i;
  }
  return { game, counts };
}

function atRest(s: BattleScene, side: "RESPONDER" | "OPPONENT"): void {
  expect(s.field.actors[side]).toMatchObject({ dx: 0, dy: 0, visible: true, tint: undefined, tintAmount: 0 });
}

test("a Bug's 0-day exploit glitches its sprite before it lunges", async () => {
  const { counts } = await replay({ kind: "move_used", subject: "OPPONENT", move: MOVES.zero_day });
  expect(counts.glitches).toBe(1);
  expect(counts.lungeAt).toBeGreaterThanOrEqual(counts.firstGlitch + 0.35 / FRAME);
});

test("a catch bursts into stars", async () => {
  const { counts } = await replay({ kind: "caught", subject: "OPPONENT" });
  expect(counts.particles).toBeGreaterThanOrEqual(10);
});

test("fleeing and fainting raise dust", async () => {
  for (const kind of ["fled", "fainted"] as const) {
    const { counts } = await replay({ kind, subject: "OPPONENT" });
    expect(counts.particles).toBeGreaterThanOrEqual(10);
  }
});

test("healing and reconverging sparkle", async () => {
  for (const kind of ["healed", "reconverged"] as const) {
    const { counts, game } = await replay({ kind, subject: "RESPONDER" });
    expect(counts.particles).toBeGreaterThanOrEqual(10);
    atRest(scene(game), "RESPONDER");
  }
});

test("raising Defense adds a shield ring and sparkles; Evasion and Defense down end at rest", async () => {
  const up = await replay({ kind: "stat_rose", subject: "RESPONDER", stat: "defense" });
  expect(up.counts.rings).toBe(1);
  expect(up.counts.particles).toBeGreaterThanOrEqual(10);
  atRest(scene(up.game), "RESPONDER");
  const eva = await replay({ kind: "stat_rose", subject: "RESPONDER", stat: "evasion" });
  atRest(scene(eva.game), "RESPONDER");
  const down = await replay({ kind: "stat_fell", subject: "OPPONENT", stat: "defense" });
  atRest(scene(down.game), "OPPONENT");
});

test("a damaged Event throws sparks only after the hit-stop", async () => {
  const { counts } = await replay({ kind: "damaged", subject: "OPPONENT" });
  expect(counts.particles).toBeGreaterThanOrEqual(10);
  expect(counts.firstParticle * FRAME).toBeGreaterThanOrEqual(0.099);
});
