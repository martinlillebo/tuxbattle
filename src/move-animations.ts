/** Move animations: a table from Move id to the script that plays when the Move is used. */

import { type AnimationContext, hop, leap, lunge } from "./animations";
import type { MoveId } from "./content";
import { hex } from "./draw";
import { type ActorGhost, BOXES, TAIL } from "./field";
import { coin, gear } from "./marks";
import { isTargeted, type Move, type Side } from "./model";
import {
  ATTACHMENT_SIZE,
  CI_SIZE,
  CLOCK_DIM,
  CLOCK_GREEN,
  CLOCK_RED,
  CLOCK_SIZE,
  CLOCK_TIMES,
  CLOUD_SIZE,
  drawAttachment,
  drawCiStrip,
  drawClockStrip,
  drawCrackedLock,
  drawCross,
  drawHaikuCard,
  drawHand,
  drawInjectionCard,
  drawLaptop,
  drawLoadStrip,
  drawLockedPadlock,
  drawLoopArrow,
  drawMagnifier,
  drawMinerTerm,
  drawMiniBomb,
  drawPadlock,
  drawPage,
  drawPortScan,
  drawProcTable,
  drawSelfSigned,
  drawSshdConfig,
  drawStormCloud,
  drawThread,
  drawUpdateCard,
  drawWarningCard,
  drawWaxSeal,
  forkSlots,
  HAIKU_CHARS,
  HAIKU_SIZE,
  HAND_SIZE,
  INJECT_CHARS,
  INJECT_SIZE,
  LAPTOP_SIZE,
  LOAD_SIZE,
  LOCK_SIZE,
  LOOP_WIDTH,
  MINER_TERM_SIZE,
  MINER_TEXT,
  OPEN_PORT,
  PADLOCK_SIZE,
  PORT_SIZE,
  PORTS,
  PROC_COLS,
  PROC_ROWS,
  procSlot,
  SELF_SIGNED_SIZE,
  SSHD_SIZE,
  sealSpot,
  THREAD_COLORS,
  UPDATE_SIZE,
  updateButtons,
  WARNING_SIZE,
  warningButton,
} from "./opponent-props";
import { GOLD } from "./palette";
import {
  BOLT_SIZE,
  CARD_SIZE,
  CLOCK_FACE,
  COMMIT,
  COMMIT_BAD,
  COMMIT_GOOD,
  CONTROLS,
  CRON_LINE,
  CRON_SIZE,
  CTO_SIZE,
  commitRow,
  DOT,
  drawCalendarPage,
  drawChecklist,
  drawClockFace,
  drawCommit,
  drawCommits,
  drawCronStrip,
  drawCrosshair,
  drawCtoBadge,
  drawDiffHunk,
  drawEnvelope,
  drawFishingLine,
  drawImpactFlash,
  drawInviteCard,
  drawKillStrip,
  drawOrgChart,
  drawPriorityCard,
  drawPushArrow,
  drawServiceCard,
  drawSignalBolt,
  drawTicketCard,
  drawViPane,
  drawWontfixStamp,
  ENVELOPE_SIZE,
  FIRST_BAD,
  HUNK_SIZE,
  INVITE_SIZE,
  KILL_CHARS,
  KILL_SIZE,
  LINE_COLOR,
  LINE_SAG,
  ORG_BOX_SIZE,
  ORG_SIZE,
  orgBoxAt,
  PAGE_HEIGHT,
  PAGE_SIZE,
  PRIORITY_SIZE,
  PROBE,
  PUSH_EDGE,
  SERVICE_SIZE,
  TICKET_CARD,
  VI_COMMAND,
  VI_HEIGHT,
  VI_SIZE,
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
    hop(a, 0.3),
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
  yield* all(hop(a, 0.4), tick());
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
  const jump = hop(a, 0.35);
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
  yield* all(jump, search());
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
  yield* all(
    hop(a, 0.3),
    tween(0.3, (p) => {
      drop = Math.round(-10 * (1 - easeOut(p)));
    }),
  );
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

/** Where a terminal prop goes beside the user, clear of both status boxes. */
function termSpot(ctx: AnimationContext, user: Side, width: number, top = 44): { left: number; top: number } {
  const me = ctx.field.bounds(user);
  return { left: Math.round(user === "RESPONDER" ? me.x + me.w + 2 : me.x - width - 2), top };
}

/** kill -9: `kill -9 42` is typed on a terminal strip while the user leaps forward, a red crosshair locks onto the target, and on the strike the signal flies in. */
function* kill9(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const foe: Side = user === "RESPONDER" ? "OPPONENT" : "RESPONDER";
  const { left, top } = termSpot(ctx, user, KILL_SIZE.width);
  let typed = 0;
  let lock = 0;
  const r = f.bounds(foe);
  const [cx, cy] = [r.x + r.w / 2, r.y + r.h / 2];
  f.props = [
    (fb) => {
      drawKillStrip(fb, left, top, typed, Math.floor(ctx.clock / 0.15) % 2 === 0);
      if (lock > 0) drawCrosshair(fb, cx, cy, 24 - 18 * easeOut(lock));
    },
  ];
  yield* all(
    leap(ctx, user),
    tween(0.4, (p) => {
      typed = Math.ceil(p * KILL_CHARS);
    }),
  );
  yield* tween(0.25, (p) => {
    lock = Math.max(p, 0.001);
  });
  ctx.strike = (hits) => signal(ctx, left + KILL_SIZE.width, top + KILL_SIZE.height / 2, foe, hits, cx, cy);
}

/** The strip is gone and the signal flies at the target (reticle still on it): into it on a hit, past it on a miss. */
function* signal(
  ctx: AnimationContext,
  x: number,
  y: number,
  target: Side,
  hits: boolean,
  cx: number,
  cy: number,
): Script {
  const f = ctx.field;
  const r = f.bounds(target);
  const tx = (hits ? cx : r.x + r.w + 10) - BOLT_SIZE.width / 2;
  const ty = (hits ? cy : r.y + r.h * 0.1) - BOLT_SIZE.height / 2;
  const at = (t: number) => ({
    x: Math.round(x + (tx - x) * Math.max(0, t)),
    y: Math.round(y + (ty - y) * Math.max(0, t)),
  });
  yield* tween(0.18, (p) => {
    const t = easeIn(p);
    f.props = [
      (fb) => {
        drawCrosshair(fb, cx, cy, 6);
        for (const lag of [0.24, 0.12]) {
          const g = at(t - lag);
          drawSignalBolt(fb, g.x, g.y, true);
        }
        const g = at(t);
        drawSignalBolt(fb, g.x, g.y);
      },
    ];
  });
  f.props = [];
}

/** systemctl restart: a status card beside the user goes failed, activating, active while he hops, then drops away. */
function* restart(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const { left, top } = termSpot(ctx, user, SERVICE_SIZE.width);
  let state: 0 | 1 | 2 = 0;
  let drop = 0;
  f.props = [(fb) => drawServiceCard(fb, left, top + drop, state)];
  const steps = function* (): Script {
    yield* sleep(0.18);
    state = 1;
    yield* sleep(0.22);
    state = 2;
    yield* sleep(0.2);
  };
  yield* all(hop(a, 0.5), steps());
  a.dy = 0;
  yield* tween(0.12, (p) => {
    drop = Math.round(30 * easeIn(p));
  });
  f.props = [];
}

/** Ad-hoc fix: a vi pane fills with `~` rows and `:wq!` is typed while the user leaps forward; it glitches away, then the user lunges. */
function* adhocFix(ctx: AnimationContext, user: Side, move: Move): Script {
  const f = ctx.field;
  const { left, top } = termSpot(ctx, user, VI_SIZE.width, 42);
  let rows = 0;
  let typed = 0;
  let jitter = 0;
  f.props = [(fb) => drawViPane(fb, left + jitter, top, rows, typed)];
  const fill = function* (): Script {
    for (let i = 1; i < VI_SIZE.rows; i++) {
      rows = i;
      yield* sleep(0.06);
    }
    yield* tween(0.3, (p) => {
      typed = Math.ceil(p * VI_COMMAND.length);
    });
  };
  yield* all(leap(ctx, user), fill());
  f.effects.glitch({ x: left, y: top, w: VI_SIZE.width, h: VI_HEIGHT }, 0.25);
  yield* tween(0.25, (p) => {
    jitter = Math.floor(p * 10) % 2 === 0 ? 1 : -1;
  });
  f.props = [];
  yield* playDefault(ctx, user, move);
}

/** Automate: a crontab line is typed on a strip, a gear pops out of it and arcs over to where the Automation's gear will sit by the target. */
function* automate(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const foe: Side = user === "RESPONDER" ? "OPPONENT" : "RESPONDER";
  const { left, top } = termSpot(ctx, user, CRON_SIZE.width, 46);
  let typed = 0;
  let drop = 0;
  f.props = [(fb) => drawCronStrip(fb, left, top + drop, typed)];
  yield* all(
    hop(a, 0.4),
    tween(0.4, (p) => {
      typed = Math.ceil(p * CRON_LINE.length);
    }),
  );
  a.dy = 0;
  const [sx, sy] = [left + CRON_SIZE.width / 2, top + CRON_SIZE.height / 2];
  const { x: tx, y: ty } = f.gearSpot(foe);
  yield* tween(0.4, (p) => {
    const t = easeOut(p);
    drop = Math.round(6 * easeIn(Math.min(1, p * 2)));
    const x = sx + (tx - sx) * t;
    const y = sy + (ty - sy) * t - Math.sin(Math.PI * t) * 16;
    f.props = [
      (fb) => {
        drawCronStrip(fb, left, top + drop, typed);
        for (const d of gear(x, y, ctx.clock)) fb.set(d.x, d.y, d.color);
      },
    ];
  });
  f.props = [];
}

/** Phishing: a line is cast from the user's front, the URGENT envelope lands dangling by the target's head and bobs; it waits for the strike. */
function* phishing(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const foe: Side = user === "RESPONDER" ? "OPPONENT" : "RESPONDER";
  const { width: ew, height: eh } = ENVELOPE_SIZE;
  const me = f.bounds(user);
  const r = f.bounds(foe);
  const toward = user === "RESPONDER" ? 1 : -1;
  const rod = { x: me.x + me.w / 2 + toward * (me.w / 2 - 4), y: me.y + me.h * 0.3 };
  // in front of the target, at face height, between the two status boxes
  const top = Math.min(Math.max(r.y + 8, 46), 66 - eh);
  const hang = { x: r.x + r.w + 2 + ew / 2, y: top - 3 };
  // the hook's position, where the envelope hangs from it
  const hook = { x: rod.x, y: rod.y, sag: LINE_SAG, bob: true };
  f.props = [
    (fb) => {
      const bob = hook.bob ? Math.round(Math.sin(ctx.clock * 12)) : 0;
      const [x, y] = [Math.round(hook.x), Math.round(hook.y) + bob];
      drawFishingLine(fb, Math.round(rod.x), Math.round(rod.y), x, y, hook.sag);
      drawEnvelope(fb, x - Math.floor(ew / 2), y + 3);
      fb.set(x, y + 1, LINE_COLOR);
      fb.set(x, y + 2, LINE_COLOR);
    },
  ];
  yield* all(
    hop(a, 0.25),
    tween(0.27, (p) => {
      // drop first, then out, so it never passes behind the Opponent's status box
      hook.x = rod.x + (hang.x - rod.x) * easeIn(p);
      hook.y = rod.y + (hang.y - rod.y) * easeOut(p);
      hook.sag = LINE_SAG * (1 - 0.5 * p);
    }),
  );
  a.dy = 0;
  yield* sleep(0.2);
  const [hx, hy] = [hook.x, hook.y];
  ctx.strike = (hits) => reel(ctx, hook, hx, hy, r, ew, hits);
}

/** On a hit the envelope drops onto the target's head and the line jerks taut and up; on a miss it swings past, behind the target, and dangles. */
function* reel(
  ctx: AnimationContext,
  hook: { x: number; y: number; sag: number; bob: boolean },
  hx: number,
  hy: number,
  r: { x: number; y: number; w: number; h: number },
  ew: number,
  hits: boolean,
): Script {
  const f = ctx.field;
  hook.bob = false;
  if (hits) {
    const into = r.x + r.w * 0.6;
    yield* tween(0.1, (p) => {
      hook.x = hx + (into - hx) * easeIn(p);
      hook.y = hy + 2 * p;
      hook.sag = LINE_SAG * 0.5 * (1 - p);
    });
    hook.sag = 0;
    const [ix, iy] = [hook.x, hook.y];
    yield* tween(0.1, (p) => {
      hook.x = ix + 14 * easeOut(p);
      hook.y = iy - 26 * easeOut(p);
    });
  } else {
    const away = Math.max(ew / 2 + 2, r.x - 2);
    yield* tween(0.25, (p) => {
      const t = easeOut(p);
      hook.x = hx + (away - hx) * t;
      hook.y = hy + 6 * Math.sin(Math.PI * t);
      hook.sag = LINE_SAG * 0.5 + 4 * Math.sin(Math.PI * t);
    });
    yield* sleep(0.15);
  }
  f.props = [];
}

/** Fork: copies of the user burst out in three beats, 2, 4, then 8, fanning out; then they all zip back in while it hops. */
function* fork(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const me = f.bounds(user);
  const [cx, cy] = [me.x + me.w / 2, me.y + me.h / 2];
  const slots = forkSlots(me);
  let bombs: { x: number; y: number }[] = [];
  f.props = [
    (fb) => {
      const flicker = Math.floor(ctx.clock / 0.06) % 2 === 0;
      for (const b of bombs) drawMiniBomb(fb, b.x, b.y, flicker);
    },
  ];
  const burst = function* (): Script {
    for (let n = 2; n <= 8; n *= 2) {
      const old = bombs.length;
      const start = slots.slice(0, n).map((_, i) => bombs[i - old < 0 ? i : i - n / 2] ?? { x: cx, y: cy });
      yield* tween(0.18, (p) => {
        const e = easeOut(p);
        bombs = slots.slice(0, n).map((end, i) => {
          const s0 = i < old ? end : (start[i] ?? { x: cx, y: cy });
          return { x: s0.x + (end.x - s0.x) * e, y: s0.y + (end.y - s0.y) * e };
        });
      });
      yield* sleep(0.04);
    }
    yield* sleep(0.1);
    const out = bombs;
    yield* tween(0.2, (p) => {
      const e = easeIn(p);
      bombs = out.map((b) => ({ x: b.x + (cx - b.x) * e, y: b.y + (cy - b.y) * e }));
    });
    bombs = [];
  };
  yield* all(hop(a, 0.9), burst());
  a.dy = 0;
  f.props = [];
}

/** Load average: a strip beside the user counts its three load averages up to 512 256 128 (green to red, bars filling) as the user shudders and reddens; the strip drops away and it lunges. */
function* loadAverage(ctx: AnimationContext, user: Side, move: Move): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const me = f.bounds(user);
  const box = BOXES[user];
  const left = Math.round(me.x - 2 - LOAD_SIZE.width);
  const top = box.y + box.h + 2;
  let progress = 0;
  let drop = 0;
  f.props = [(fb) => drawLoadStrip(fb, left, top + drop, progress)];
  a.tint = hex("#ff5030");
  yield* tween(0.9, (p) => {
    progress = p;
    const shake = 0.5 + 2 * p;
    a.dx = Math.round(Math.sin(ctx.clock * 70) * shake);
    a.dy = Math.round(Math.cos(ctx.clock * 55) * shake * 0.6);
    a.tintAmount = 0.45 * p * p * (0.6 + 0.4 * Math.sin(ctx.clock * 30) ** 2);
  });
  a.dx = 0;
  a.dy = 0;
  a.tint = undefined;
  a.tintAmount = 0;
  yield* sleep(0.1);
  yield* tween(0.12, (p) => {
    drop = Math.round(30 * easeIn(p));
  });
  f.props = [];
  yield* playDefault(ctx, user, move);
}

/** Resource exhaustion: a process table fills with mini Fork Bombs, one by one; one more bounces off and a red EAGAIN stamp pops on the table (with the Move's sound); the table drops away and the user lunges. */
function* resourceExhaustion(ctx: AnimationContext, user: Side, move: Move): Script {
  const f = ctx.field;
  const me = f.bounds(user);
  const slots = PROC_COLS * PROC_ROWS;
  const left = Math.round(me.x + me.w + 2);
  const top = 12;
  let filled = 0;
  let stamp = false;
  let drop = 0;
  const extra = { x: 0, y: 0, shown: false };
  const start = { x: me.x + me.w * 0.7, y: me.y + me.h * 0.45 };
  f.props = [
    (fb) => {
      drawProcTable(fb, left, top + drop, filled, stamp);
      if (extra.shown) drawMiniBomb(fb, extra.x, extra.y, Math.floor(ctx.clock / 0.06) % 2 === 0, false);
    },
  ];
  for (; filled < slots; filled++) yield* sleep(0.09);
  const last = procSlot(left, top, slots - 1);
  const wall = left - 7;
  extra.shown = true;
  yield* tween(0.14, (p) => {
    const e = easeIn(p);
    extra.x = start.x + (wall - start.x) * e;
    extra.y = start.y + (last.y - start.y) * e;
  });
  stamp = true;
  if (move.sound) ctx.audio.effect(move.sound);
  yield* tween(0.18, (p) => {
    extra.x = wall - 16 * Math.sin(p * Math.PI) * (1 - p);
    extra.y = last.y + 16 * easeOut(p);
  });
  extra.shown = false;
  yield* sleep(0.35);
  yield* tween(0.12, (p) => {
    drop = Math.round(60 * easeIn(p));
  });
  f.props = [];
  yield* playDefault(ctx, user, move);
}

/** Swap storm: a grey SWAP cloud gathers over the target's head and rains tiny pages onto it while some fly back up into the cloud, its disk LED flickering; it clears while the user hops. */
function* swapStorm(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const foe: Side = user === "RESPONDER" ? "OPPONENT" : "RESPONDER";
  const r = f.bounds(foe);
  const left = Math.round(r.x + r.w / 2 - CLOUD_SIZE.width / 2);
  const top = BOXES.OPPONENT.y + BOXES.OPPONENT.h + 2;
  const mouth = top + CLOUD_SIZE.height - 3;
  const floor = r.y + r.h * 0.62;
  let size = 0;
  let t = -1;
  let lift = 0;
  const pages = Array.from({ length: 14 }, (_, i) => ({
    x: r.x + 8 + ((i * 23) % Math.max(1, r.w - 16)),
    start: i * 0.06,
    up: i % 3 === 2,
  }));
  f.props = [
    (fb) => {
      for (const pg of pages) {
        const p = ((t - pg.start) % 0.4) / 0.4;
        if (t < pg.start || p < 0 || t > 1) continue;
        const y = mouth + (floor - mouth) * (pg.up ? 1 - easeOut(p) : easeIn(p));
        drawPage(fb, pg.x, y, pg.up);
      }
      drawStormCloud(fb, left, top - lift, size, Math.floor(ctx.clock / 0.07) % 3 !== 0);
    },
  ];
  yield* all(
    hop(f.actors[user], 1.2),
    (function* (): Script {
      yield* tween(0.2, (p) => {
        size = easeOut(p);
      });
      size = 1;
      yield* tween(1, (p) => {
        t = p;
      });
      t = 2;
      yield* tween(0.15, (p) => {
        lift = Math.round(20 * easeIn(p));
      });
    })(),
  );
  f.actors[user].dy = 0;
  f.props = [];
}

/** Observer effect: a magnifying glass slides in and centres on the user, who blinks away to the side just then; the lens shows nothing, drops away, and the user lunges. */
function* observerEffect(ctx: AnimationContext, user: Side, move: Move): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const me = f.bounds(user);
  const toward = user === "RESPONDER" ? 1 : -1;
  const [cx, cy] = [me.x + me.w / 2, me.y + me.h / 2];
  // in from the Responder's side, low, through the gap between the status boxes
  const lens = { x: cx + toward * 60, y: cy + 14 };
  f.props = [(fb) => drawMagnifier(fb, lens.x, lens.y)];
  yield* tween(0.35, (p) => {
    const e = easeOut(p);
    lens.x = cx + toward * 60 * (1 - e);
    lens.y = cy + 14 * (1 - e);
  });
  a.visible = false;
  yield* sleep(0.12);
  const side = toward * 24;
  a.dx = side;
  a.visible = true;
  yield* tween(0.3, (p) => {
    lens.x = cx - side / 6 + 3 * Math.sin(p * 4 * Math.PI);
    lens.y = cy + 2 * Math.cos(p * 4 * Math.PI) - 2;
  });
  yield* tween(0.15, (p) => {
    lens.y = cy + 70 * easeIn(p);
  });
  f.props = [];
  if (isTargeted(move.effect)) {
    yield* tween(0.12, (p) => {
      a.dx = side + toward * 12 * easeOut(p);
      a.dy = -toward * 4 * easeOut(p);
    });
    yield* tween(0.18, (p) => {
      a.dx = side + toward * 12 * (1 - p);
      a.dy = -toward * 4 * (1 - p);
    });
  } else yield* hop(a);
  yield* tween(0.15, (p) => {
    a.dx = side * (1 - easeOut(p));
  });
  a.dx = 0;
}

/** Midnight UTC: a clock strip ticks 23:59:58, 23:59:59, 00:00:00 (red, blinking) beside the user and a padlock snaps open; both drop away, then the user lunges. */
function* midnightUtc(ctx: AnimationContext, user: Side, move: Move): Script {
  const f = ctx.field;
  const gap = 3;
  const { left, top } = termSpot(ctx, user, CLOCK_SIZE.width + gap + PADLOCK_SIZE.width, 46);
  let time = 0;
  let open = 0;
  let drop = 0;
  f.props = [
    (fb) => {
      const blink = Math.floor(ctx.clock / 0.1) % 2 === 0;
      const color = time < 2 ? CLOCK_GREEN : blink ? CLOCK_RED : CLOCK_DIM;
      drawClockStrip(fb, left, top + drop, CLOCK_TIMES[time] ?? "", color);
      drawPadlock(fb, left + CLOCK_SIZE.width + gap, top - 2 + drop, open);
    },
  ];
  for (time = 0; time < 3; time++) {
    if (time === 2) {
      open = 1;
      f.effects.sparks(left + CLOCK_SIZE.width + gap + PADLOCK_SIZE.width / 2, top + 2, GOLD, 10, 60);
    }
    yield* sleep(time === 2 ? 0.45 : 0.25);
  }
  time = 2;
  yield* tween(0.12, (p) => {
    drop = Math.round(30 * easeIn(p));
  });
  f.props = [];
  yield* playDefault(ctx, user, move);
}

/** It's always DNS: the haiku is typed on a dark card, the last line red; it holds a beat, drops away, and the user lunges. */
function* alwaysDns(ctx: AnimationContext, user: Side, move: Move): Script {
  const f = ctx.field;
  const box = BOXES.RESPONDER;
  const left = box.x - 3 - HAIKU_SIZE.width;
  const top = box.y;
  let typed = 0;
  let drop = 0;
  f.props = [(fb) => drawHaikuCard(fb, left, top + drop, typed)];
  yield* tween(0.75, (p) => {
    typed = Math.ceil(p * HAIKU_CHARS);
  });
  yield* sleep(0.25);
  yield* tween(0.12, (p) => {
    drop = Math.round(30 * easeIn(p));
  });
  f.props = [];
  yield* playDefault(ctx, user, move);
}

/** Set up a meeting: an invite card pops up by the target, gets accepted, a clock spins an hour past, and the card drops away. */
function* setUpMeeting(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const foe: Side = user === "RESPONDER" ? "OPPONENT" : "RESPONDER";
  const { left, top } = termSpot(ctx, foe, INVITE_SIZE.width, 43);
  let shown = 0;
  let accepted = false;
  let turn = -1;
  let drop = 0;
  f.props = [
    (fb) => {
      if (shown === 0) return;
      const y = top + drop;
      drawInviteCard(fb, left, y, accepted);
      if (turn >= 0) drawClockFace(fb, left + INVITE_SIZE.width - CLOCK_FACE - 2, y + 1, turn);
    },
  ];
  yield* all(
    hop(f.actors[user], 0.4),
    (function* (): Script {
      yield* sleep(0.15);
      shown = 1;
      yield* sleep(0.3);
      accepted = true;
      yield* sleep(0.2);
      yield* tween(0.4, (p) => {
        turn = p;
      });
    })(),
  );
  yield* tween(0.15, (p) => {
    drop = Math.round(40 * easeIn(p));
  });
  f.props = [];
}

/** Out of scope: a ticket appears by the user, a red WONTFIX stamp slams onto it, and the ticket drops away. */
function* outOfScope(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const { left, top } = termSpot(ctx, user, TICKET_CARD.width, 44);
  let shown = false;
  let scale = 0;
  let drop = 0;
  f.props = [
    (fb) => {
      if (!shown) return;
      drawTicketCard(fb, left, top + drop);
      if (scale > 0) drawWontfixStamp(fb, left + TICKET_CARD.width / 2, top + drop + 16, scale);
    },
  ];
  const a = f.actors[user];
  yield* all(
    hop(a, 0.4),
    (function* (): Script {
      yield* sleep(0.1);
      shown = true;
      yield* sleep(0.25);
      for (const s of [2, 1]) {
        scale = s;
        yield* sleep(0.12);
      }
      yield* sleep(0.3);
    })(),
  );
  a.dy = 0;
  yield* tween(0.12, (p) => {
    drop = Math.round(40 * easeIn(p));
  });
  f.props = [];
}

/** Reprioritise: a ticket pops up by the target and ticks P3 to P0, a siren lights on it, and it slams into the target. */
function* reprioritise(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const foe: Side = user === "RESPONDER" ? "OPPONENT" : "RESPONDER";
  const { left, top } = termSpot(ctx, foe, PRIORITY_SIZE.width, 35);
  const r = f.bounds(foe);
  const [cx, cy] = [r.x + r.w / 2, r.y + r.h / 2];
  let shown = false;
  let level = 0;
  let beacon: number | null = null;
  let slam = -1;
  let flash = -1;
  const pos = () => {
    const t = Math.max(0, slam);
    const s = 1 - 0.4 * t;
    const w = PRIORITY_SIZE.width;
    const h = PRIORITY_SIZE.height;
    return {
      x: Math.round(left + (cx - w / 2 - left) * t + (w * (1 - s)) / 2),
      y: Math.round(top + (cy - h / 2 - top) * t),
    };
  };
  f.props = [
    (fb) => {
      if (flash >= 0) drawImpactFlash(fb, cx, cy, flash);
      if (!shown || flash >= 0) return;
      const p = pos();
      drawPriorityCard(fb, p.x, p.y, level, beacon);
    },
  ];
  yield* all(
    hop(f.actors[user], 0.4),
    (function* (): Script {
      yield* sleep(0.1);
      shown = true;
      for (level = 0; level < 3; ) {
        yield* sleep(0.15);
        level++;
      }
      beacon = 0;
      yield* tween(0.4, (p) => {
        beacon = p;
      });
    })(),
  );
  yield* tween(0.15, (p) => {
    slam = easeIn(p);
  });
  slam = -1;
  yield* tween(0.15, (p) => {
    flash = p;
  });
  f.props = [];
}

/** Escalate: an org chart climbs MGR, VP, CTO and the CTO lights gold; on the strike the CTO box flies into the target, or past it. */
function* escalate(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const foe: Side = user === "RESPONDER" ? "OPPONENT" : "RESPONDER";
  const me = f.bounds(user);
  const fr = f.bounds(foe);
  const left = Math.round(Math.min(me.x + me.w + 2, fr.x - ORG_SIZE.width - 2));
  const top = BOXES[user].y - 7 - ORG_SIZE.height;
  let shown = 0;
  let marker: number | null = null;
  let lit = false;
  f.props = [(fb) => drawOrgChart(fb, left, top, shown, marker, lit)];
  yield* all(
    hop(f.actors[user], 0.4),
    (function* (): Script {
      for (shown = 1; shown <= 3; shown++) {
        yield* sleep(0.15);
      }
      shown = 3;
      yield* tween(0.35, (p) => {
        marker = p * 2;
      });
      lit = true;
    })(),
  );
  f.actors[user].dy = 0;
  yield* sleep(0.2);
  const r = f.bounds(foe);
  const cto = orgBoxAt(left, top, 2);
  ctx.strike = (hits) => ctoStrike(ctx, foe, hits, cto, r.x + r.w / 2, r.y + r.h / 2);
}

/** The lit CTO box leaves the chart (now gone), growing to double size, and flies into the target, or past it on a miss. */
function* ctoStrike(
  ctx: AnimationContext,
  target: Side,
  hits: boolean,
  from: { x: number; y: number },
  cx: number,
  cy: number,
): Script {
  const f = ctx.field;
  const r = f.bounds(target);
  const { width, height } = CTO_SIZE;
  const x0 = from.x + ORG_BOX_SIZE.width / 2 - width / 2;
  const y0 = from.y + ORG_BOX_SIZE.height / 2 - height / 2;
  const x1 = (hits ? cx : r.x + r.w + width) - width / 2;
  const y1 = (hits ? cy : r.y + r.h * 0.3) - height / 2;
  const at = (t: number) => ({
    x: Math.round(x0 + (x1 - x0) * Math.max(0, t)),
    y: Math.round(y0 + (y1 - y0) * Math.max(0, t)),
  });
  yield* tween(0.22, (p) => {
    const t = easeIn(p);
    f.props = [
      (fb) => {
        for (const lag of [0.3, 0.15]) {
          const g = at(t - lag);
          drawCtoBadge(fb, g.x, g.y, true);
        }
        const g = at(t);
        drawCtoBadge(fb, g.x, g.y);
      },
    ];
  });
  f.props = [];
}

/** Invoice.pdf.exe: an email attachment pops up beside the user, `PDF` glitches into `EXE`, and it waits for the strike. */
function* invoice(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const foe: Side = user === "RESPONDER" ? "OPPONENT" : "RESPONDER";
  const { left, top } = termSpot(ctx, user, ATTACHMENT_SIZE.width, 38);
  let shown = false;
  let drop = -8;
  let label = "PDF";
  let glitch = 0;
  f.props = [
    (fb) => {
      if (shown) drawAttachment(fb, left, top + drop, label, glitch);
    },
  ];
  yield* all(
    hop(a, 0.35),
    (function* (): Script {
      yield* sleep(0.1);
      shown = true;
      yield* tween(0.1, (p) => {
        drop = Math.round(-8 * (1 - easeOut(p)));
      });
      yield* sleep(0.4);
      for (const g of [1, 2, 1]) {
        glitch = g;
        yield* sleep(0.05);
      }
      glitch = 0;
      label = "EXE";
    })(),
  );
  a.dy = 0;
  ctx.strike = (hits) => attach(ctx, left, top, foe, hits);
}

/** The attachment flies at the target with two ghosts: into it, where a padlock flashes over it as the hit lands, or past it on a miss. */
function* attach(ctx: AnimationContext, x: number, y: number, target: Side, hits: boolean): Script {
  const f = ctx.field;
  const r = f.bounds(target);
  const { width, height } = ATTACHMENT_SIZE;
  const tx = (hits ? r.x + r.w / 2 : r.x - width - 12) - width / 2;
  const ty = (hits ? r.y + r.h / 2 : r.y + r.h * 0.1) - height / 2;
  const at = (t: number) => ({
    x: Math.round(x + (tx - x) * Math.max(0, t)),
    y: Math.round(y + (ty - y) * Math.max(0, t)),
  });
  yield* tween(0.2, (p) => {
    const t = easeIn(p);
    f.props = [
      (fb) => {
        for (const lag of [0.3, 0.15]) {
          const g = at(t - lag);
          drawAttachment(fb, g.x, g.y, "EXE", 0, true);
        }
        const g = at(t);
        drawAttachment(fb, g.x, g.y, "EXE");
      },
    ];
  });
  f.props = [];
  if (!hits) return;
  const born = ctx.clock;
  const cx = Math.round(r.x + r.w / 2 - PADLOCK_SIZE.width / 2);
  const cy = Math.round(r.y + r.h / 2 - PADLOCK_SIZE.height / 2);
  f.props = [
    (fb) => {
      const age = ctx.clock - born;
      if (age < 0.4) drawLockedPadlock(fb, cx, cy, Math.floor(age / 0.1) % 2 === 1);
    },
  ];
}

/** Cryptominer: `$ ./XMRIG` is typed on a strip beside the user, a CPU bar fills to 100% as it shudders, and the strip waits for the strike. */
function* cryptominer(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const foe: Side = user === "RESPONDER" ? "OPPONENT" : "RESPONDER";
  const { left, top } = termSpot(ctx, user, MINER_TERM_SIZE.width, 44);
  let typed = 0;
  let cpu = 0;
  f.props = [(fb) => drawMinerTerm(fb, left, top, typed, cpu)];
  yield* tween(0.35, (p) => {
    typed = Math.ceil(p * MINER_TEXT.length);
  });
  const toward = user === "RESPONDER" ? 1 : -1;
  yield* tween(0.5, (p) => {
    cpu = p;
    a.dx = toward * Math.round(Math.sin(p * Math.PI * 12) * 1.5);
  });
  a.dx = 0;
  ctx.strike = (hits) => mineCoin(ctx, user, foe, left, top, hits);
}

/** A gold coin arcs from the user to where the Cryptominer's mark will sit on the target, as the strip drops away; on a miss it falls short and bounces off. */
function* mineCoin(ctx: AnimationContext, user: Side, target: Side, left: number, top: number, hits: boolean): Script {
  const f = ctx.field;
  const from = { x: f.bounds(user).x + f.bounds(user).w / 2, y: f.bounds(user).y + f.bounds(user).h * 0.4 };
  const spot = f.minerSpot(target);
  const toward = target === "RESPONDER" ? 1 : -1;
  const to = hits ? spot : { x: from.x + (spot.x - from.x) * 0.55, y: spot.y + 14 };
  let drop = 0;
  let p = 0;
  let bounce = -1;
  const pos = () => {
    if (bounce < 0) return { x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p - 30 * 4 * p * (1 - p) };
    return { x: to.x + toward * 22 * bounce, y: to.y - 12 * 4 * bounce * (1 - bounce) - 6 * bounce };
  };
  f.props = [
    (fb) => {
      drawMinerTerm(fb, left, top + drop, MINER_TEXT.length, 1);
      const c = pos();
      for (const d of coin(c.x, c.y, ctx.clock, 1)) fb.set(d.x, d.y, d.color);
    },
  ];
  yield* tween(0.45, (t) => {
    p = easeIn(t) * 0.4 + t * 0.6;
    drop = Math.round(30 * Math.max(0, t - 0.7) * 3.3);
  });
  p = 1;
  if (!hits) {
    yield* tween(0.35, (t) => {
      bounce = t;
    });
  }
  f.props = [];
}

/** Skip reboot: an update-reminder card pops up beside the user, a pointer moves onto LATER and presses it, and the card drops away. */
function* skipReboot(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const { left, top } = termSpot(ctx, user, UPDATE_SIZE.width, 43);
  const later = updateButtons(left, top).later;
  const start = { x: left + UPDATE_SIZE.width / 2 - 8, y: top + 3 };
  const end = { x: later.x + later.w / 2 - 1, y: later.y + 3 };
  let shown = false;
  let drop = -8;
  let move = 0;
  let pressed = false;
  f.props = [
    (fb) => {
      if (!shown) return;
      const pointer = { x: start.x + (end.x - start.x) * move, y: start.y + (end.y - start.y) * move };
      drawUpdateCard(fb, left, top + drop, drop === -8 ? null : { x: pointer.x, y: pointer.y + drop }, pressed);
    },
  ];
  yield* all(
    hop(f.actors[user], 0.3),
    (function* (): Script {
      yield* sleep(0.05);
      shown = true;
      yield* tween(0.1, (p) => {
        drop = Math.round(-8 * (1 - easeOut(p)));
      });
      yield* sleep(0.15);
      yield* tween(0.4, (p) => {
        move = easeOut(p);
      });
      yield* sleep(0.1);
      pressed = true;
      yield* sleep(0.15);
    })(),
  );
  yield* tween(0.15, (p) => {
    drop = Math.round(30 * easeIn(p));
  });
  f.props = [];
}

/** Port scan: a card lists ports 22, 80, 443 and 3389; a probe steps down them, each turning CLOSED except 443, which is OPEN; the card drops away and the user lunges. */
function* portScan(ctx: AnimationContext, user: Side, move: Move): Script {
  const f = ctx.field;
  const box = BOXES.RESPONDER;
  const left = box.x - 3 - PORT_SIZE.width;
  const top = box.y;
  let probe: number | null = null;
  let drop = 0;
  const results: ("closed" | "open" | undefined)[] = [];
  f.props = [(fb) => drawPortScan(fb, left, top + drop, probe, results)];
  for (let i = 0; i < PORTS.length; i++) {
    probe = i;
    yield* sleep(0.15);
    results[i] = i === OPEN_PORT ? "open" : "closed";
  }
  probe = null;
  yield* sleep(0.15);
  yield* tween(0.12, (p) => {
    drop = Math.round(30 * easeIn(p));
  });
  f.props = [];
  yield* playDefault(ctx, user, move);
}

/** Where a card beside the Responder goes: left of its status box, level with it (Port scan's spot). */
function responderSpot(width: number): { left: number; top: number } {
  return { left: BOXES.RESPONDER.x - TAIL - 1 - width, top: BOXES.RESPONDER.y };
}

/** Drops a card `dy` pixels (for a fall) over `seconds`. */
function* fall(seconds: number, set: (dy: number) => void): Script {
  yield* tween(seconds, (p) => set(Math.round(40 * easeIn(p))));
}

/** Prompt injection: a SYSTEM card beside the target gets a green IGNORE PREVIOUS line slid in between its rules; the rules garble into red noise, the card glitches out and drops, and the user hops (the confusion follows). */
function* promptInjection(ctx: AnimationContext, user: Side, move: Move): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const { left, top } = responderSpot(INJECT_SIZE.width);
  let shown = false;
  let slide = 0;
  let typed = 0;
  let garble = 0;
  let seed = 0;
  let drop = 0;
  f.props = [
    (fb) => {
      if (shown) drawInjectionCard(fb, left, top + drop, slide, typed, garble, seed);
    },
  ];
  yield* all(
    hop(a, 0.35),
    (function* (): Script {
      yield* sleep(0.05);
      shown = true;
      yield* sleep(0.1);
      yield* tween(0.2, (p) => {
        slide = easeOut(p);
      });
      yield* tween(0.3, (p) => {
        typed = Math.ceil(p * INJECT_CHARS);
      });
    })(),
  );
  a.dy = 0;
  yield* sleep(0.05);
  f.effects.glitch({ x: left, y: top, w: INJECT_SIZE.width, h: INJECT_SIZE.height }, 0.3);
  yield* tween(0.3, (p) => {
    garble = Math.min(1, p * 2);
    seed = Math.floor(p * 12);
  });
  yield* fall(0.12, (dy) => (drop = dy));
  f.props = [];
  yield* playDefault(ctx, user, move);
}

/** Configuration drift: an SSHD_CONFIG card beside the target has a cursor edit each NO to a red YES; the card drifts sideways, slanting, and drops away before the sag. */
function* configDrift(ctx: AnimationContext, user: Side, move: Move): Script {
  const f = ctx.field;
  const { left, top } = responderSpot(SSHD_SIZE.width);
  let edited = 0;
  let cursor: number | null = null;
  let drift = 0;
  let drop = 0;
  f.props = [
    (fb) => {
      const blink = Math.floor(ctx.clock / 0.07) % 2 === 0;
      drawSshdConfig(fb, left, top + drop, edited, blink ? cursor : null, drift);
    },
  ];
  yield* hop(f.actors[user], 0.3);
  for (let i = 0; i < 2; i++) {
    cursor = i;
    yield* sleep(0.2);
    edited = i + 1;
    yield* sleep(0.12);
  }
  cursor = null;
  yield* tween(0.3, (p) => {
    drift = easeIn(p);
  });
  yield* fall(0.12, (dy) => (drop = dy));
  f.props = [];
  yield* playDefault(ctx, user, move);
}

/** Cannot reproduce: a laptop pops up beside the user showing a red bug that flickers out and a green tick; it drops away and the user blinks (Evasion up). */
function* cannotReproduce(ctx: AnimationContext, user: Side, move: Move): Script {
  const f = ctx.field;
  const { left, top } = termSpot(ctx, user, LAPTOP_SIZE.width, 44);
  let screen: "bug" | "blank" | "ok" = "bug";
  let pop = -8;
  let drop = 0;
  f.props = [(fb) => drawLaptop(fb, left, top + pop + drop, screen)];
  yield* all(
    hop(f.actors[user], 0.3),
    tween(0.1, (p) => {
      pop = Math.round(-8 * (1 - easeOut(p)));
    }),
  );
  pop = 0;
  yield* sleep(0.2);
  for (const s of ["blank", "bug", "blank", "bug", "blank"] as const) {
    screen = s;
    yield* sleep(0.07);
  }
  screen = "ok";
  yield* sleep(0.4);
  yield* fall(0.12, (dy) => (drop = dy));
  f.props = [];
  yield* playDefault(ctx, user, move);
}

/** Race condition: two thread lanes run at one padlock slipping out of step, reach it together, and it cracks; then the user's dithered copy lunges a beat ahead of the user. */
function* raceCondition(ctx: AnimationContext, user: Side, move: Move): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const me = f.bounds(user);
  const toward = user === "RESPONDER" ? 1 : -1;
  const lockX = Math.round(toward < 0 ? me.x - 4 - LOCK_SIZE.width : me.x + me.w + 4);
  const lockY = 46;
  const reach = 40;
  const labels = ["T1", "T2"] as const;
  const ys = [lockY + 3, lockY + 10] as const;
  let t = 0;
  let crack = 0;
  let drop = 0;
  const head = (lane: number) => {
    const lead = 0.1 * Math.sin(4 * Math.PI * t) * (lane === 0 ? 1 : -1);
    const p = Math.min(1, Math.max(0, t + lead));
    return lockX - 2 - reach * (1 - p);
  };
  f.props = [
    (fb) => {
      drawCrackedLock(fb, lockX, lockY + drop, crack);
      if (drop > 0) return;
      labels.forEach((label, i) => {
        drawThread(fb, lockX - 2 - reach - 10, ys[i] ?? 0, label, head(i), THREAD_COLORS[i] ?? 0);
      });
    },
  ];
  yield* tween(0.6, (p) => {
    t = p;
  });
  t = 1;
  crack = 1;
  f.effects.sparks(lockX + LOCK_SIZE.width / 2, lockY + 9, GOLD, 10, 60);
  yield* sleep(0.25);
  yield* fall(0.12, (dy) => (drop = dy));
  f.props = [];
  const copy = { x: toward * 4, y: 0 };
  const ghost: ActorGhost = { dx: copy.x, dy: 0, tint: hex("#a0c8ff"), tintAmount: 0.5, checker: true };
  a.ghosts = [ghost];
  const lungeCopy = function* (): Script {
    yield* tween(0.12, (p) => {
      ghost.dx = copy.x + toward * 12 * easeOut(p) - a.dx;
      ghost.dy = -toward * 4 * easeOut(p) - a.dy;
    });
    yield* tween(0.18, (p) => {
      ghost.dx = copy.x + toward * 12 * (1 - p) - a.dx;
      ghost.dy = -toward * 4 * (1 - p) - a.dy;
    });
  };
  yield* all(
    lungeCopy(),
    (function* (): Script {
      yield* sleep(0.1);
      yield* playDefault(ctx, user, move);
    })(),
  );
  a.ghosts = [];
}

/** Flaky test: a CI strip beside the target flips its test dots and PASS/FAIL badge at random, retries, settles on a green PASSED and a purple MERGED, then drops away before the confusion. */
function* flakyTest(ctx: AnimationContext, user: Side, move: Move): Script {
  const f = ctx.field;
  const { left, top } = responderSpot(CI_SIZE.width);
  const state = { seed: 0, settled: false, retry: false, merged: false };
  let drop = 0;
  f.props = [(fb) => drawCiStrip(fb, left, top + drop, state)];
  yield* all(
    hop(f.actors[user], 0.3),
    (function* (): Script {
      for (let i = 0; i < 6; i++) {
        state.seed = i + 1;
        yield* sleep(0.07);
      }
    })(),
  );
  state.retry = true;
  for (let i = 0; i < 4; i++) {
    state.seed = i + 11;
    yield* sleep(0.08);
  }
  state.settled = true;
  yield* sleep(0.2);
  state.merged = true;
  yield* sleep(0.25);
  yield* fall(0.12, (dy) => (drop = dy));
  f.props = [];
  yield* playDefault(ctx, user, move);
}

/** Untrusted: a NOT PRIVATE warning card by the target, a pointer moves onto BACK TO SAFETY and presses it; the card drops away and the user lunges (the Attack-down grey follows). */
function* untrusted(ctx: AnimationContext, user: Side, move: Move): Script {
  const f = ctx.field;
  const { left, top } = responderSpot(WARNING_SIZE.width);
  const button = warningButton(left, top);
  const start = { x: left + WARNING_SIZE.width - 14, y: top + 10 };
  const end = { x: button.x + button.w / 2 - 1, y: button.y + 3 };
  let shown = false;
  let pop = -8;
  let drop = 0;
  let move_ = 0;
  let pressed = false;
  f.props = [
    (fb) => {
      if (!shown) return;
      const x = start.x + (end.x - start.x) * move_;
      const y = start.y + (end.y - start.y) * move_;
      drawWarningCard(fb, left, top + pop + drop, pop === -8 ? null : { x, y: y + pop + drop }, pressed);
    },
  ];
  yield* all(
    hop(f.actors[user], 0.3),
    (function* (): Script {
      yield* sleep(0.05);
      shown = true;
      yield* tween(0.1, (p) => {
        pop = Math.round(-8 * (1 - easeOut(p)));
      });
      yield* sleep(0.1);
    })(),
  );
  pop = 0;
  yield* tween(0.35, (p) => {
    move_ = easeOut(p);
  });
  yield* sleep(0.1);
  pressed = true;
  yield* sleep(0.15);
  yield* fall(0.12, (dy) => (drop = dy));
  f.props = [];
  yield* playDefault(ctx, user, move);
}

/** Self-signed: a certificate card beside the user, ISSUER: CERT and SUBJECT: CERT; its wax seal arcs onto the card and squashes, a loop arrow back to the user flashes, and the card drops away. */
function* selfSigned(ctx: AnimationContext, user: Side, move: Move): Script {
  const f = ctx.field;
  const me = f.bounds(user);
  const spot = termSpot(ctx, user, SELF_SIGNED_SIZE.width + LOOP_WIDTH, 44);
  const left = Math.max(80, spot.left);
  const top = 43;
  const land = sealSpot(left, top);
  const from = { x: me.x + me.w * 0.1, y: me.y + me.h * 0.74 };
  let flying = 0;
  let sealed = false;
  let squash = 0;
  let loop = 0;
  let drop = 0;
  const seal = { x: from.x, y: from.y };
  f.props = [
    (fb) => {
      drawSelfSigned(fb, left, top + drop, sealed, squash);
      if (flying > 0 && !sealed) drawWaxSeal(fb, seal.x, seal.y, 0, true);
      if (loop > 0) drawLoopArrow(fb, left + SELF_SIGNED_SIZE.width, top + drop + 17, loop);
    },
  ];
  yield* sleep(0.25);
  yield* tween(0.3, (p) => {
    flying = 1;
    seal.x = from.x + (land.x - from.x) * p;
    seal.y = from.y + (land.y - from.y) * p - 16 * 4 * p * (1 - p);
  });
  sealed = true;
  squash = 1;
  yield* sleep(0.08);
  squash = 0;
  yield* sleep(0.12);
  yield* tween(0.2, (p) => {
    loop = Math.max(0.01, p);
  });
  yield* sleep(0.15);
  loop = 0;
  yield* fall(0.12, (dy) => (drop = dy));
  f.props = [];
  yield* playDefault(ctx, user, move);
}

/** Handshake failure: a white-gloved hand and the user's cuffed hand reach for each other and miss twice (one too high, one too low, then the other way round); a red ✕ pops up between them, both drop away, and the user lunges. */
function* handshakeFailure(ctx: AnimationContext, user: Side, move: Move): Script {
  const f = ctx.field;
  const lane = [44, 59] as const;
  const left = { x: 82, y: 70 };
  const right = { x: 136, y: 36 };
  let cross = false;
  let drop = 0;
  f.props = [
    (fb) => {
      drawHand(fb, left.x, left.y + drop, true, false);
      drawHand(fb, right.x, right.y + drop, false, true);
      if (cross) drawCross(fb, 103, 57 + drop);
    },
  ];
  const reach = function* (from: number, to: number, ly: number, ry: number, seconds: number): Script {
    left.y = ly;
    right.y = ry;
    yield* tween(seconds, (p) => {
      const u = from + (to - from) * easeOut(p);
      left.x = 82 + 15 * u;
      right.x = 136 - 48 * u;
    });
  };
  yield* all(
    hop(f.actors[user], 0.3),
    tween(0.2, (p) => {
      left.y = 70 + (lane[1] - 70) * easeOut(p);
      right.y = 36 + (lane[0] - 36) * easeOut(p);
    }),
  );
  yield* reach(0, 1, lane[1], lane[0], 0.25);
  yield* reach(1, 0.4, lane[1], lane[0], 0.1);
  yield* tween(0.06, (p) => {
    left.y = lane[1] + (lane[0] - lane[1]) * p;
    right.y = lane[0] + (lane[1] - lane[0]) * p;
  });
  yield* reach(0.4, 1, lane[0], lane[1], 0.2);
  cross = true;
  yield* sleep(0.3);
  yield* fall(0.12, (dy) => (drop = dy));
  f.props = [];
  yield* playDefault(ctx, user, move);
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
  kill_9: { play: (ctx, user) => kill9(ctx, user) },
  systemctl_restart: { play: (ctx, user) => restart(ctx, user) },
  adhoc_fix: { play: (ctx, user, move) => adhocFix(ctx, user, move) },
  phishing: { play: (ctx, user) => phishing(ctx, user) },
  fork: { play: (ctx, user) => fork(ctx, user) },
  load_average: { play: (ctx, user, move) => loadAverage(ctx, user, move) },
  resource_exhaustion: { play: (ctx, user, move) => resourceExhaustion(ctx, user, move), cuesOwnSound: true },
  swap_storm: { play: (ctx, user) => swapStorm(ctx, user) },
  observer_effect: { play: (ctx, user, move) => observerEffect(ctx, user, move) },
  midnight_utc: { play: (ctx, user, move) => midnightUtc(ctx, user, move) },
  always_dns: { play: (ctx, user, move) => alwaysDns(ctx, user, move) },
  set_up_meeting: { play: (ctx, user) => setUpMeeting(ctx, user) },
  out_of_scope: { play: (ctx, user) => outOfScope(ctx, user) },
  reprioritise: { play: (ctx, user) => reprioritise(ctx, user) },
  escalate: { play: (ctx, user) => escalate(ctx, user) },
  automate: { play: (ctx, user) => automate(ctx, user) },
  cryptominer: { play: (ctx, user) => cryptominer(ctx, user) },
  skip_reboot: { play: (ctx, user) => skipReboot(ctx, user) },
  port_scan: { play: (ctx, user, move) => portScan(ctx, user, move) },
  invoice_exe: { play: (ctx, user) => invoice(ctx, user) },
  prompt_injection: { play: (ctx, user, move) => promptInjection(ctx, user, move) },
  config_drift: { play: (ctx, user, move) => configDrift(ctx, user, move) },
  cannot_reproduce: { play: (ctx, user, move) => cannotReproduce(ctx, user, move) },
  race_condition: { play: (ctx, user, move) => raceCondition(ctx, user, move) },
  flaky_test: { play: (ctx, user, move) => flakyTest(ctx, user, move) },
  untrusted: { play: (ctx, user, move) => untrusted(ctx, user, move) },
  self_signed: { play: (ctx, user, move) => selfSigned(ctx, user, move) },
  handshake_failure: { play: (ctx, user, move) => handshakeFailure(ctx, user, move) },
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
