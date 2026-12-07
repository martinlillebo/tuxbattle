/** Item animations: a table from Item id to the script that plays when the Item is used. */

import { type AnimationContext, hop, sip, throwTracker } from "./animations";
import type { ItemId } from "./content";
import { hex } from "./draw";
import type { ActorView } from "./field";
import {
  drawPizzaBox,
  drawRecap,
  drawRetro,
  drawRevert,
  drawRewindStrip,
  drawViewfinder,
  PIZZA_EATEN,
  PIZZA_SIZE,
  RECAP_ROWS,
  RECAP_SIZE,
  RETRO_NOTES,
  RETRO_SIZE,
  REVERT_COMMITS,
  REVERT_SIZE,
  REVERT_TARGET,
  REWIND_SIZE,
} from "./item-props";
import type { Item, Side } from "./model";
import { PURE_WHITE } from "./palette";
import { all, easeIn, easeOut, type Script, sleep, tween } from "./script";

export type ItemAnimation = (ctx: AnimationContext, user: Side) => Script;

const GHOST_COLD = hex("#5ae0ff");
const GHOST_HOT = hex("#ff5ac8");
const CARD_TOP = 44;
const RECAP_TOP = 41;

function beside(ctx: AnimationContext, user: Side, width: number): number {
  const me = ctx.field.bounds(user);
  const foe = ctx.field.bounds(user === "RESPONDER" ? "OPPONENT" : "RESPONDER");
  if (user === "RESPONDER") return Math.round(Math.min(me.x + me.w + 2, foe.x - 3 - width));
  return Math.round(Math.max(me.x - width - 2, foe.x + foe.w + 3));
}

/** VM Snapshot: viewfinder brackets close on the user and the shutter fires (a white flash), then a ◀◀ strip beside it while the user flickers through two ghost frames; the strip drops away. */
function* snapshot(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const me = f.bounds(user);
  const left = beside(ctx, user, REWIND_SIZE.width);
  let margin = 10;
  let brackets = true;
  let strip = false;
  let phase = 0;
  let drop = 0;
  f.props = [
    (fb) => {
      if (brackets) drawViewfinder(fb, me.x - margin, me.y - margin, me.w + 2 * margin, me.h + 2 * margin);
      if (strip) drawRewindStrip(fb, left, CARD_TOP + drop, phase);
    },
  ];
  yield* tween(0.15, (p) => {
    margin = Math.round(10 - 9 * easeOut(p));
  });
  a.solid = PURE_WHITE;
  brackets = false;
  yield* sleep(0.05);
  brackets = true;
  yield* sleep(0.05);
  brackets = false;
  a.solid = undefined;
  strip = true;
  yield* tween(0.5, (p) => {
    phase = Math.floor(p * 10) % 2;
    const step = Math.floor(p * 8) % 2;
    a.dx = step === 0 ? 1 : -1;
    a.ghosts =
      step === 0
        ? [{ dx: -5, dy: 0, tint: GHOST_COLD, tintAmount: 0.6, checker: true }]
        : [{ dx: 5, dy: 1, tint: GHOST_HOT, tintAmount: 0.6, checker: true }];
  });
  a.dx = 0;
  a.ghosts = [];
  yield* tween(0.12, (p) => {
    drop = Math.round(30 * easeIn(p));
  });
  f.props = [];
}

/** Playbook: a PLAY RECAP card prints OK, CHANGED and FAILED one by one while the user hops; it drops away. */
function* playbook(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const left = beside(ctx, user, RECAP_SIZE.width);
  let shown = 0;
  let drop = 0;
  f.props = [(fb) => drawRecap(fb, left, RECAP_TOP + drop, shown)];
  const rows = function* (): Script {
    for (let i = 1; i <= RECAP_ROWS.length; i++) {
      yield* sleep(0.14);
      shown = i;
    }
    yield* sleep(0.2);
  };
  yield* all(hop(a, 0.5), rows());
  a.dy = 0;
  yield* tween(0.12, (p) => {
    drop = Math.round(30 * easeIn(p));
  });
  f.props = [];
}

/** etckeeper: a commit row with the newest two drifted; HEAD steps back to the green commit and the drift fades; the row drops away. */
function* etckeeper(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const left = beside(ctx, user, REVERT_SIZE.width);
  const last = REVERT_COMMITS - 1;
  let head = last;
  let fade = 0;
  let drop = 0;
  f.props = [(fb) => drawRevert(fb, left, CARD_TOP + drop, head, fade)];
  yield* sleep(0.25);
  for (let h = last - 1; h >= REVERT_TARGET; h--) {
    const from = head;
    yield* tween(0.15, (p) => {
      head = from + (h - from) * easeOut(p);
    });
    yield* sleep(0.05);
  }
  yield* tween(0.2, (p) => {
    fade = p;
  });
  yield* sleep(0.1);
  yield* tween(0.12, (p) => {
    drop = Math.round(30 * easeIn(p));
  });
  f.props = [];
}

function* hops(a: ActorView, times: number, seconds: number): Script {
  for (let i = 0; i < times; i++) yield* hop(a, seconds);
}

/** Team pizza: a box flips open beside the user, the Team eats the pizza slice by slice (one is always left over) while it hops; the box drops away. */
function* teamPizza(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const left = beside(ctx, user, PIZZA_SIZE.width);
  let lid = 0;
  let eaten = 0;
  let steam = 0;
  let drop = 0;
  f.props = [(fb) => drawPizzaBox(fb, left, CARD_TOP + drop, lid, eaten, steam)];
  yield* sleep(0.12);
  lid = 1;
  yield* sleep(0.1);
  lid = 2;
  yield* tween(0.2, (p) => {
    steam = Math.floor(p * 4) % 2;
  });
  const eat = function* (): Script {
    for (let i = 1; i <= PIZZA_EATEN; i++) {
      yield* sleep(0.08);
      eaten = i;
    }
    yield* sleep(0.2);
  };
  yield* all(hops(a, 3, 0.25), eat());
  a.dy = 0;
  yield* tween(0.12, (p) => {
    drop = Math.round(30 * easeIn(p));
  });
  f.props = [];
}

/** Retro: a whiteboard with WELL, BAD and TODO; sticky notes pop in under the first two while the user hops, TODO stays empty until NONE blinks in; the board drops away. */
function* retro(ctx: AnimationContext, user: Side): Script {
  const f = ctx.field;
  const a = f.actors[user];
  const left = beside(ctx, user, RETRO_SIZE.width);
  let notes = 0;
  let none = false;
  let drop = 0;
  f.props = [(fb) => drawRetro(fb, left, CARD_TOP + drop, notes, none)];
  const board = function* (): Script {
    for (let i = 1; i <= RETRO_NOTES.length; i++) {
      yield* sleep(0.12);
      notes = i;
    }
    yield* sleep(0.05);
    for (const on of [true, false, true, false, true]) {
      none = on;
      yield* sleep(on ? 0.1 : 0.07);
    }
    yield* sleep(0.05);
  };
  yield* all(hops(a, 5, 0.22), board());
  a.dy = 0;
  yield* tween(0.12, (p) => {
    drop = Math.round(30 * easeIn(p));
  });
  f.props = [];
}

export const ITEM_ANIMATIONS: Partial<Record<ItemId, ItemAnimation>> = {
  coffee: sip,
  vm_snapshot: snapshot,
  playbook,
  etckeeper,
  team_pizza: teamPizza,
  retro,
};

/** A catch throws the Bug Tracker; Items without an entry hop. */
export function* playItem(ctx: AnimationContext, user: Side, item: Item | undefined): Script {
  if (item?.effect === "catch") {
    yield* throwTracker(ctx);
    return;
  }
  const entry = item && (ITEM_ANIMATIONS as Partial<Record<string, ItemAnimation>>)[item.id];
  if (entry) yield* entry(ctx, user);
  else yield* hop(ctx.field.actors[user]);
}
