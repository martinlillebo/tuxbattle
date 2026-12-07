import { expect, test } from "bun:test";
import { BOX_WIDTH, BOXES, ICONS } from "../src/field";
import { Framebuffer } from "../src/framebuffer";
import { chevrons, dull, dullAmount, GEAR, GEAR_TICK, gear, glint, sag, shimmering } from "../src/marks";
import type { BattleScene } from "../src/scenes/battle";
import { headlessGame, settle } from "../tools/headless";

const O = 0xff0000ff;
const pic = (rows: string[]) => ({
  width: rows[0]?.length ?? 0,
  height: rows.length,
  pixels: Uint32Array.from(
    rows
      .join("")
      .split("")
      .map((ch) => (ch === "#" ? O : 0)),
  ),
});

test("fade grows 0.15 per stage down and stops at -3", () => {
  expect(dullAmount(0)).toBe(0);
  expect(dullAmount(2)).toBe(0);
  expect(dullAmount(-1)).toBeCloseTo(0.15);
  expect(dullAmount(-3)).toBeCloseTo(0.45);
  expect(dullAmount(-6)).toBeCloseTo(0.45);
  expect(dull(O, 1)).toBe(O);
  expect(dull(O, -3)).not.toBe(O);
});

test("sag repeats bottom edges downward, at most 3 pixels, only into empty cells", () => {
  const p = pic(["...", "...", "...", "...", "...", "...", "#.#", "#.#", "...", "...", "...", "...", "...", "..."]);
  expect(sag(p, 0, 0, 0)).toEqual([]);
  expect(sag(p, 0, 0, -1).length).toBe(2);
  expect(sag(p, 0, 0, -9).length).toBe(2 * 3);
  const gap = pic(["#", "#", "#", "#", "#", "#", "#", ".", "#", "#"]);
  expect(sag(gap, 0, 0, -3).map((d) => d.y)).toEqual([7, 10, 11, 12]);
});

test("glint and chevrons only show inside their windows, half a period apart", () => {
  expect(glint(10, 10, 0.2).length).toBeGreaterThan(1);
  expect(glint(10, 10, 0.5)).toEqual([]);
  expect(glint(10, 10, 2.5 + 0.2).length).toBeGreaterThan(1);
  expect(chevrons(10, 10, 20, 1.25 + 0.3).length).toBeGreaterThan(0);
  expect(chevrons(10, 10, 20, 0.3)).toEqual([]);
  expect(chevrons(10, 10, 20, 1.25 + 0.7)).toEqual([]);
});

test("shimmer lasts 0.3 s every 1.6 s", () => {
  expect(shimmering(0.1)).toBe(true);
  expect(shimmering(0.5)).toBe(false);
  expect(shimmering(1.6 + 0.1)).toBe(true);
});

test("the Automation's gear ticks between two poses, outlined, with a hole in the middle", () => {
  const a = gear(10, 10, 0);
  const b = gear(10, 10, GEAR_TICK);
  expect(a).not.toEqual(b);
  expect(gear(10, 10, 2 * GEAR_TICK)).toEqual(a);
  const body = a.filter((d) => d.color === GEAR);
  expect(body.length).toBeGreaterThan(0);
  expect(a.length).toBeGreaterThan(body.length);
  expect(a.some((d) => d.x === 10 && d.y === 10)).toBe(false);
});

test("an automated Opponent shows a gear beside it", async () => {
  const plain = await render(() => {});
  const automated = await render((scene) => {
    scene.field.shown.OPPONENT.automation = 0.06;
  });
  expect(differences(plain, automated, BOXES.OPPONENT.y + BOXES.OPPONENT.h, 112)).toBeGreaterThan(20);
});

async function render(setup: (scene: BattleScene) => void, t = 0.1): Promise<Framebuffer> {
  const game = await headlessGame();
  settle(game);
  const scene = game.scene as BattleScene;
  setup(scene);
  const fb = new Framebuffer();
  scene.field.draw(fb, t, false);
  return fb;
}

function differences(a: Framebuffer, b: Framebuffer, y0: number, y1: number): number {
  let n = 0;
  for (let i = y0 * a.width; i < y1 * a.width; i++) if (a.pixels[i] !== b.pixels[i]) n++;
  return n;
}

test("a confused Combatant has ? pixels above its head", async () => {
  const plain = await render(() => {});
  const confused = await render((s) => {
    s.field.shown.RESPONDER.confusedTurns = 2;
  });
  const game = await headlessGame();
  settle(game);
  const r = (game.scene as BattleScene).field.bounds("RESPONDER");
  expect(differences(plain, confused, 0, r.y + 1)).toBeGreaterThan(0);
});

test("Evasion raised shows the Arena through the sprite during a shimmer", async () => {
  const plain = await render(() => {});
  const shimmer = await render((s) => {
    s.field.shown.OPPONENT.stages.evasion = 1;
  });
  expect(differences(plain, shimmer, 0, 160)).toBeGreaterThan(50);
});

test("? pixels show for Tux and the Unpatched Server but never cover the icons or the Opponent's status box", async () => {
  for (const opponent of ["bug", "unpatched_server"] as const) {
    for (const side of ["RESPONDER", "OPPONENT"] as const) {
      const game = await headlessGame({ opponent });
      settle(game);
      const field = (game.scene as BattleScene).field;
      let seen = 0;
      for (let t = 0.05; t < 1.4; t += 0.1) {
        const plain = new Framebuffer();
        field.draw(plain, t, false);
        field.shown[side].confusedTurns = 2;
        const fb = new Framebuffer();
        field.draw(fb, t, false);
        field.shown[side].confusedTurns = 0;
        const box = BOXES.OPPONENT;
        // its own status box gains a CONF tag, so only Tux's `?`s are checked against the Opponent's box
        const rects = [
          ...Object.values(ICONS),
          ...(side === "RESPONDER" ? [{ x: box.x, y: box.y, w: BOX_WIDTH, h: box.h }] : []),
        ];
        for (let y = 0; y < fb.height; y++) {
          for (let x = 0; x < fb.width; x++) {
            if (fb.pixels[y * fb.width + x] === plain.pixels[y * fb.width + x]) continue;
            seen++;
            for (const r of rects) {
              expect(x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h).toBe(false);
            }
          }
        }
      }
      expect(seen).toBeGreaterThan(0);
    }
  }
});

test("a hit flash stays solid: no checkerboard holes, no ?, chevrons or glint over it", async () => {
  const flash = async (marks: boolean) => {
    const game = await headlessGame({ opponent: "bug" });
    settle(game);
    const field = (game.scene as BattleScene).field;
    field.actors.OPPONENT.solid = 0xffffffff;
    if (marks) {
      const c = field.shown.OPPONENT;
      c.confusedTurns = 2;
      c.stages.evasion = 1;
      c.stages.attack = 1;
      c.stages.defense = 1;
      c.automation = 0.06;
    }
    const fb = new Framebuffer();
    field.draw(fb, 0.1, false);
    return fb;
  };
  const plain = await flash(false);
  const marked = await flash(true);
  let n = 0;
  for (let i = 0; i < plain.pixels.length; i++) if (plain.pixels[i] !== marked.pixels[i]) n++;
  // only the Opponent's own status box (tags) may differ
  const box = BOXES.OPPONENT;
  let outside = 0;
  for (let i = 0; i < plain.pixels.length; i++) {
    const x = i % plain.width;
    const y = Math.floor(i / plain.width);
    const inBox = x >= box.x && x < box.x + BOX_WIDTH && y >= box.y && y < box.y + box.h;
    if (!inBox && plain.pixels[i] !== marked.pixels[i]) outside++;
  }
  expect(n).toBeGreaterThan(0);
  expect(outside).toBe(0);
});

test("the Cryptominer's coin shows while miner > 0 and never covers the icons or the Responder's status box", async () => {
  for (const responder of ["tux", "sysadmin"] as const) {
    for (const side of ["RESPONDER", "OPPONENT"] as const) {
      const game = await headlessGame({ opponent: "unpatched_server", responder });
      settle(game);
      const field = (game.scene as BattleScene).field;
      let seen = 0;
      for (let t = 0.05; t < 0.7; t += 0.05) {
        const plain = new Framebuffer();
        field.draw(plain, t, false);
        field.shown[side].miner = 0.04;
        const fb = new Framebuffer();
        field.draw(fb, t, false);
        field.shown[side].miner = 0;
        const own = BOXES[side];
        // its own status box gains a MINE tag in its tag row
        const rects = [...Object.values(ICONS), { x: own.x, y: own.y, w: BOX_WIDTH, h: own.h }];
        const other = BOXES.RESPONDER;
        if (side === "OPPONENT") rects.push({ x: other.x, y: other.y, w: BOX_WIDTH, h: other.h });
        for (let y = 0; y < fb.height; y++) {
          for (let x = 0; x < fb.width; x++) {
            if (fb.pixels[y * fb.width + x] === plain.pixels[y * fb.width + x]) continue;
            if (x >= own.x && x < own.x + BOX_WIDTH && y >= own.y + 26 && y < own.y + 34) continue;
            seen++;
            for (const r of rects) expect(x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h).toBe(false);
          }
        }
      }
      expect(seen).toBeGreaterThan(0);
    }
  }
});
