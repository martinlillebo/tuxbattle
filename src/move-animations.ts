/** Move animations: a table from Move id to the script that plays when the Move is used. */

import { type AnimationContext, hop, lunge } from "./animations";
import type { MoveId } from "./content";
import { isTargeted, type Move, type Side } from "./model";
import {
  CARD_SIZE,
  COMMIT,
  COMMIT_BAD,
  COMMIT_GOOD,
  CONTROLS,
  commitRow,
  DOT,
  drawCalendarPage,
  drawChecklist,
  drawCommit,
  drawCommits,
  drawDiffHunk,
  drawPushArrow,
  FIRST_BAD,
  HUNK_SIZE,
  PAGE_HEIGHT,
  PAGE_SIZE,
  PROBE,
  PUSH_EDGE,
} from "./props";
import { all, easeIn, easeOut, type Script, sleep, tween } from "./script";

export interface MoveAnimation {
  play(ctx: AnimationContext, user: Side, move: Move): Script;
  /** The animation plays the Move's sound itself, when it is time. */
  cuesOwnSound?: boolean;
}

/** git bisect's row: eight commits, the sixth the first bad one. */
const BISECT_COMMITS = 8;
const FIRST_BAD_COMMIT = 5;

/** Patch: a diff hunk appears beside the user row by row, the red lines are struck out, and it folds into the user as applied. */
function* patch(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const me = f.bounds(user);
  let left = Math.round(user === "RESPONDER" ? me.x + me.w + 28 - HUNK_SIZE.width : me.x - 28);
  const top = 42;
  let shown = 0;
  let wiped = 0;
  let fold = 0;
  f.props = [(fb) => drawDiffHunk(fb, left, top, shown, wiped, fold)];
  yield* all(
    tween(0.3, (p) => {
      a.dy = -5 * Math.sin(p * Math.PI);
    }),
    tween(0.25, (p) => {
      shown = Math.ceil(p * 5);
    }),
  );
  a.dy = 0;
  yield* tween(0.15, (p) => {
    wiped = p;
  });
  const toward = me.x + me.w / 2 - HUNK_SIZE.width / 2 - left;
  const from = left;
  yield* tween(0.2, (p) => {
    fold = easeIn(p);
    left = Math.round(from + toward * easeIn(p));
  });
  f.props = [];
}

/** CIS Hardening: a benchmark checklist card appears beside the user, its boxes tick one by one, then it drops away. */
function* hardening(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const me = f.bounds(user);
  const left = Math.round(user === "RESPONDER" ? me.x + me.w + 28 - CARD_SIZE.width : me.x - 28);
  const top = 42;
  let ticks = 0;
  let drop = 0;
  f.props = [(fb) => drawChecklist(fb, left, top + drop, ticks)];
  const tick = function* (): Script {
    yield* sleep(0.06);
    for (let i = 1; i <= CONTROLS.length; i++) {
      ticks = i;
      yield* sleep(0.12);
    }
  };
  yield* all(
    tween(0.4, (p) => {
      a.dy = -5 * Math.sin(p * Math.PI);
    }),
    tick(),
  );
  a.dy = 0;
  yield* tween(0.12, (p) => {
    drop = Math.round(30 * easeIn(p));
  });
  f.props = [];
}

/** git bisect: a short row of commits beside Tux halves towards the first bad one, which glows red (with the sound's chime) and waits. */
function* bisect(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const foe: Side = user === "RESPONDER" ? "OPPONENT" : "RESPONDER";
  const near = f.bounds("RESPONDER");
  // beside his head, clear of his status box below
  const y = near.y + 10;
  const xs = commitRow(near.x + near.w - 6, near.x + near.w + 42, BISECT_COMMITS);
  const colors = Array.from({ length: BISECT_COMMITS }, () => COMMIT);
  f.props = [(fb) => drawCommits(fb, xs, y, colors)];
  const hop = tween(0.35, (p) => {
    a.dy = -5 * Math.sin(p * Math.PI);
  });
  const search = function* (): Script {
    yield* sleep(0.03);
    let [lo, hi] = [0, BISECT_COMMITS - 1];
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      colors[mid] = PROBE;
      yield* sleep(0.08);
      if (mid >= FIRST_BAD_COMMIT) {
        colors.fill(COMMIT_BAD, mid, hi + 1);
        hi = mid;
      } else {
        colors.fill(COMMIT_GOOD, lo, mid + 1);
        lo = mid + 1;
      }
      yield* sleep(0.03);
    }
    for (const color of [FIRST_BAD, COMMIT, FIRST_BAD, COMMIT]) {
      colors[lo] = color;
      yield* sleep(0.025);
    }
    colors[lo] = FIRST_BAD;
  };
  yield* all(hop, search());
  a.dy = 0;
  const x = xs[FIRST_BAD_COMMIT] ?? 0;
  f.props = [(fb) => drawCommit(fb, x, y, FIRST_BAD)];
  ctx.strike = (hits) => fly(ctx, x, y, foe, hits);
}

/** The first bad commit flies at the target trailing two ghosts: into it on a hit, past it on a miss. */
function* fly(ctx: AnimationContext, x: number, y: number, target: Side, hits: boolean): Script {
  const f = ctx.field;
  const r = f.bounds(target);
  const tx = (hits ? r.x + r.w / 2 : r.x + r.w + 10) - DOT / 2;
  const ty = (hits ? r.y + r.h / 2 : r.y + r.h * 0.1) - DOT / 2;
  const at = (t: number) => ({
    x: Math.round(x + (tx - x) * Math.max(0, t)),
    y: Math.round(y + (ty - y) * Math.max(0, t)),
  });
  yield* tween(0.16, (p) => {
    const t = easeIn(p);
    f.props = [
      (fb) => {
        for (const [lag, color] of [
          [0.24, COMMIT_BAD],
          [0.12, COMMIT_BAD],
          [0, FIRST_BAD],
        ] as const) {
          const g = at(t - lag);
          drawCommit(fb, g.x, g.y, color);
        }
      },
    ];
  });
  f.props = [];
}

/** Friday hotfix: a tear-off calendar page drops in beside the user, FRI 16:55, its colon ticking; it waits. */
function* fridayHotfix(ctx: AnimationContext, user: Side, sound: string): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const foe: Side = user === "RESPONDER" ? "OPPONENT" : "RESPONDER";
  const me = f.bounds(user);
  const left = Math.round(user === "RESPONDER" ? me.x + me.w + 2 : me.x - PAGE_SIZE.width - 2);
  const top = Math.round(Math.min(me.y + me.h * 0.3, 66 - PAGE_HEIGHT));
  let drop = -10;
  f.props = [(fb) => drawCalendarPage(fb, left, top + drop, Math.floor(ctx.clock / 0.25) % 2 === 0)];
  yield* tween(0.3, (p) => {
    a.dy = -5 * Math.sin(p * Math.PI);
    drop = Math.round(-10 * (1 - easeOut(p)));
  });
  a.dy = 0;
  ctx.strike = (hits) => forcePush(ctx, user, foe, sound, hits, (d) => (drop = d));
}

/** The page drops away and `git push --force` goes off: a flaming arrow into the target, or over its head. */
function* forcePush(
  ctx: AnimationContext,
  user: Side,
  target: Side,
  sound: string,
  hits: boolean,
  setDrop: (dy: number) => void,
): Script {
  const f = ctx.field;
  yield* tween(0.14, (p) => setDrop(Math.round(28 * easeIn(p))));
  f.props = [];
  if (sound) ctx.audio.effect(sound);
  const me = f.bounds(user);
  const sx = me.x + me.w * (user === "RESPONDER" ? 0.75 : 0.25);
  const sy = me.y + me.h * 0.4;
  const r = f.bounds(target);
  const tx = hits ? r.x + r.w / 2 : r.x + r.w + 4;
  const ty = hits ? r.y + r.h / 2 : r.y - 8;
  const angle = Math.atan2(ty - sy, tx - sx);
  f.effects.ring(sx, sy, 18, PUSH_EDGE, 0.5, 0.7);
  f.effects.sparks(sx, sy, PUSH_EDGE, 14, 80);
  const at = (t: number) => ({ x: sx + (tx - sx) * Math.max(0, t), y: sy + (ty - sy) * Math.max(0, t) });
  yield* tween(0.25, (p) => {
    const t = easeIn(0.15 + 0.85 * p);
    f.props = [
      (fb) => {
        for (const lag of [0.24, 0.12]) {
          const g = at(t - lag);
          drawPushArrow(fb, g.x, g.y, angle, true);
        }
        const g = at(t);
        drawPushArrow(fb, g.x, g.y, angle);
      },
    ];
  });
  f.props = [];
}

export const MOVE_ANIMATIONS: Partial<Record<MoveId, MoveAnimation>> = {
  zero_day: {
    *play(ctx, user, move) {
      ctx.field.effects.glitch(ctx.field.bounds(user), 0.4);
      yield* sleep(0.4);
      yield* playDefault(ctx, user, move);
    },
  },
  patch: { play: (ctx, user) => patch(ctx, user) },
  cis_hardening: { play: (ctx, user) => hardening(ctx, user) },
  git_bisect: { play: (ctx, user) => bisect(ctx, user) },
  friday_hotfix: { play: (ctx, user, move) => fridayHotfix(ctx, user, move.sound), cuesOwnSound: true },
};

/** Move.id is a plain string for now. */
export function moveAnimation(id: string): MoveAnimation | undefined {
  return (MOVE_ANIMATIONS as Partial<Record<string, MoveAnimation>>)[id];
}

/** Moves without an entry lunge at their target, or hop when they have none. */
function* playDefault(ctx: AnimationContext, user: Side, move: Move): Script {
  if (isTargeted(move.effect)) yield* lunge(ctx, user);
  else yield* hop(ctx.field.actors[user]);
}

export function* playMove(ctx: AnimationContext, user: Side, move: Move | undefined): Script {
  if (!move) {
    yield* hop(ctx.field.actors[user]);
    return;
  }
  const entry = moveAnimation(move.id);
  if (entry) yield* entry.play(ctx, user, move);
  else yield* playDefault(ctx, user, move);
}
