/** The Event animations: small scripts that move the Field's actors, boxes and effects, through an AnimationContext. */

import type { AudioOutput } from "./audio/output";
import { hex } from "./draw";
import type { ActorView, Field } from "./field";
import type { Color } from "./framebuffer";
import { COIN_STEP, GEAR_TICK, miniCoin } from "./marks";
import type { BattleEvent, Combatant, Side } from "./model";
import { PURE_WHITE, TEXT } from "./palette";
import { drawZap, type Prop } from "./props";
import { all, easeIn, easeOut, type Script, sleep, tween } from "./script";

/** A Move's projectile, waiting for the next Event to say whether it hits. */
export type Strike = (hits: boolean) => Script;

/** What an animation may touch: the Field, the audio, the idle clock, the hit-stop, and the pending projectile. */
export interface AnimationContext {
  readonly field: Field;
  readonly audio: AudioOutput;
  /** Seconds of idle animation, which stop during a hit-stop. */
  readonly clock: number;
  freeze(on: boolean): void;
  strike: Strike | undefined;
}

export const BIG_HIT_POWER = 80;
/** The hit-stop: how long the scene freezes as a hit lands. */
const HIT_STOP = { normal: 0.1, big: 0.15, crit: 0.2 };
export type HitWeight = keyof typeof HIT_STOP;

export const HIT_FLASH = PURE_WHITE;
/** How far above the straight line the Bug Tracker flies at the top of its arc. */
const THROW_ARC = 34;
const DAMAGE_TEXT = hex("#ff6a5a");
const HEAL_TEXT = hex("#70ff90");
export const MISS_TEXT = TEXT;
const CRIT_TEXT = hex("#ffe040");
export const TINTS = {
  heal: hex("#6dff6d"),
  attack: hex("#ff8a30"),
  defense: hex("#6fb8ff"),
  evasion: hex("#c8b8ff"),
  weak: hex("#80808a"),
  converge: hex("#c8f0ff"),
  caught: hex("#fff4a0"),
  automation: hex("#5ef0e0"),
  coffee: hex("#c0804a"),
  scope: hex("#ffe060"),
  miner: hex("#ffb030"),
};
/** The dark half of a Coffee's sparkle. */
export const ESPRESSO = hex("#2e1a10");

const DUST = hex("#c8b89a");
const SPARK = hex("#ffd860");
const SPARK_COLORS: Record<string, Color> = {
  attack: hex("#ff9a40"),
  defense: hex("#6fb8ff"),
  evasion: hex("#c8b8ff"),
};

function centre(ctx: AnimationContext, side: Side): { x: number; y: number } {
  const r = ctx.field.bounds(side);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

export function sparkle(ctx: AnimationContext, side: Side, color: Color): void {
  ctx.field.effects.sparkle(ctx.field.bounds(side), color);
}

export function* statUp(ctx: AnimationContext, side: Side, stat: string): Script {
  const a = ctx.field.actors[side];
  const color = SPARK_COLORS[stat] ?? TINTS.defense;
  const area = ctx.field.bounds(side);
  if (stat === "attack") sparkle(ctx, side, color);
  if (stat === "defense") {
    const c = centre(ctx, side);
    sparkle(ctx, side, color);
    ctx.field.effects.ring(c.x, c.y, Math.max(area.w, area.h) * 0.6, color, 0.7, 0.8);
  }
  if (stat === "evasion") {
    a.tint = TINTS.evasion;
    yield* tween(0.6, (p) => {
      a.dx = (side === "RESPONDER" ? 1 : -1) * Math.round(8 * Math.sin(p * Math.PI));
      a.visible = Math.floor(p * 8) % 2 === 0;
      a.tintAmount = 0.4 * Math.sin(p * Math.PI);
    });
    a.dx = 0;
    a.visible = true;
    a.tint = undefined;
    a.tintAmount = 0;
    return;
  }
  yield* all(pulse(a, TINTS[stat as keyof typeof TINTS] ?? TINTS.defense), hop(a));
}

export function* statDown(ctx: AnimationContext, side: Side, stat: string): Script {
  const a = ctx.field.actors[side];
  if (stat === "defense") {
    yield* all(
      pulse(a, TINTS.weak),
      tween(0.6, (p) => {
        a.dx = Math.round(4 * Math.sin(p * Math.PI * 2) * (1 - p));
        a.dy = Math.round(2 * Math.sin(p * Math.PI));
      }),
    );
    a.dx = 0;
    a.dy = 0;
    return;
  }
  yield* all(pulse(a, TINTS.weak), sag(a));
}

export function* lunge(ctx: AnimationContext, side: Side): Script {
  const a = ctx.field.actors[side];
  const toward = side === "RESPONDER" ? 1 : -1;
  yield* tween(0.12, (p) => {
    a.dx = toward * 12 * easeOut(p);
    a.dy = -toward * 4 * easeOut(p);
  });
  yield* tween(0.18, (p) => {
    a.dx = toward * 12 * (1 - p);
    a.dy = -toward * 4 * (1 - p);
  });
}

export function* hop(a: ActorView, seconds = 0.25): Script {
  yield* tween(seconds, (p) => {
    a.dy = -5 * Math.sin(p * Math.PI);
  });
}

/** A hop at 45° towards the other side, leaning into it: an attacker winding up. */
export function* leap(ctx: AnimationContext, side: Side, seconds = 0.4): Script {
  const a = ctx.field.actors[side];
  const toward = side === "RESPONDER" ? 1 : -1;
  yield* tween(seconds, (p) => {
    const arc = Math.sin(p * Math.PI);
    a.dx = toward * 6 * arc;
    a.dy = -6 * arc;
    a.tilt = toward * 0.2 * arc;
  });
  a.dx = 0;
  a.dy = 0;
  a.tilt = 0;
}

export function* dodge(ctx: AnimationContext, side: Side): Script {
  const a = ctx.field.actors[side];
  const away = side === "RESPONDER" ? -1 : 1;
  yield* tween(0.35, (p) => {
    a.dx = away * 10 * Math.sin(p * Math.PI);
  });
}

export function* wobble(a: ActorView): Script {
  yield* tween(0.5, (p) => {
    a.dx = Math.round(3 * Math.sin(p * Math.PI * 6) * (1 - p));
  });
}

export function* sag(a: ActorView): Script {
  yield* tween(0.4, (p) => {
    a.dy = 3 * Math.sin(p * Math.PI);
  });
}

export function* pulse(a: ActorView, color: Color): Script {
  a.tint = color;
  yield* tween(0.5, (p) => {
    a.tintAmount = 0.6 * Math.sin(p * Math.PI * 2) ** 2;
  });
  a.tint = undefined;
  a.tintAmount = 0;
}

/** Drinking a Coffee: the mug comes up, he sips, and it goes back down. Combatants without sip frames hop instead. */
export function* sip(ctx: AnimationContext, side: Side): Script {
  const a = ctx.field.actors[side];
  if (!a.sheet.frames.has("sip1") || !a.sheet.frames.has("sip2")) {
    yield* hop(a);
    return;
  }
  for (const [pose, seconds] of [
    ["sip1", 0.2],
    ["sip2", 0.7],
    ["sip1", 0.2],
  ] as const) {
    a.pose = pose;
    yield* sleep(seconds);
  }
  a.pose = undefined;
}

export function* slideBox(ctx: AnimationContext, side: Side): Script {
  const box = ctx.field.boxes[side];
  box.visible = true;
  const from = side === "RESPONDER" ? 130 : -130;
  yield* tween(0.35, (p) => {
    box.dx = from * (1 - easeOut(p));
  });
  box.dx = 0;
}

export function* popOut(actor: ActorView): Script {
  actor.visible = true;
  actor.solid = HIT_FLASH;
  yield* tween(0.2, (p) => {
    actor.dy = -6 * Math.sin(p * Math.PI);
  });
  actor.solid = undefined;
  actor.dy = 0;
}

/** A hit lands: hit-stop (the target white, everything frozen), the impact sound, then blinking and draining. */
export function* hit(ctx: AnimationContext, side: Side, event: BattleEvent, weight: HitWeight): Script {
  const { field } = ctx;
  const a = field.actors[side];
  if (weight === "crit") {
    yield* tween(0.08, (p) => {
      field.flash = 0.8 * (1 - p);
    });
    field.flash = 0;
  }
  a.solid = HIT_FLASH;
  field.spike = 1;
  ctx.freeze(true);
  ctx.audio.effect(weight === "crit" ? "critical" : "hit");
  yield* sleep(HIT_STOP[weight]);
  ctx.freeze(false);
  a.solid = undefined;
  const r = field.bounds(side);
  const toward = side === "RESPONDER" ? 1 : -1;
  const edge = toward > 0 ? r.x + r.w - 4 : r.x + 4;
  field.effects.sparks(
    edge,
    r.y + r.h * 0.4,
    SPARK,
    weight === "normal" ? 18 : 32,
    weight === "normal" ? 130 : 170,
    toward,
  );
  floatChange(ctx, side, event);
  const shake = weight === "normal" ? undefined : shakeScreen(ctx);
  const blink = tween(0.45, (p) => {
    a.visible = Math.floor(p * 6) % 2 === 1 || p === 1;
    a.dx = (side === "RESPONDER" ? -1 : 1) * Math.round(2 * Math.sin(p * Math.PI * 4));
  });
  yield* all(blink, drain(ctx, side, event), ...(shake ? [shake] : []));
  a.visible = true;
  a.dx = 0;
}

/** How long an Automation's gear spins up before it zaps, and how many half-tooth ticks it turns meanwhile. */
const SPIN_UP = 0.3;
const SPIN_TICKS = 8;
const ZAP_SECONDS = 0.12;

/** An Automation runs: its gear swells and spins up, then zaps the Combatant it runs against, which flashes cyan as its HP drains. No hit-stop: nobody attacked. */
export function* automationTick(ctx: AnimationContext, side: Side, event: BattleEvent): Script {
  const { field } = ctx;
  const a = field.actors[side];
  const start = ctx.clock;
  yield* tween(SPIN_UP, (p) => {
    a.gear = { scale: 2, t: start + GEAR_TICK * SPIN_TICKS * p * p };
  });
  const spun = start + GEAR_TICK * SPIN_TICKS;
  const from = field.gearSpot(side);
  const r = field.bounds(side);
  const to = { x: r.x + r.w / 2, y: r.y + r.h * 0.55 };
  const props = field.props;
  yield* tween(ZAP_SECONDS, (p) => {
    const phase = Math.floor(p * 4) % 2;
    field.props = [...props, (fb) => drawZap(fb, from.x, from.y, to.x, to.y, phase)];
  });
  field.props = props;
  a.gear = { scale: 1, t: spun };
  const toward = side === "RESPONDER" ? 1 : -1;
  field.effects.sparks(to.x, to.y, TINTS.automation, 12, 100, toward);
  floatChange(ctx, side, event);
  a.tint = TINTS.automation;
  const jolt = tween(0.35, (p) => {
    a.tintAmount = 0.7 * Math.sin(p * Math.PI);
    a.dx = toward * Math.round(Math.sin(p * Math.PI * 4) * (1 - p));
  });
  yield* all(jolt, drain(ctx, side, event));
  a.tint = undefined;
  a.tintAmount = 0;
  a.dx = 0;
  a.gear = undefined;
}

/** A Cryptominer is planted: its coin pops in with an amber sparkle while the host pulses and wobbles. */
export function* minePlanted(ctx: AnimationContext, side: Side): Script {
  const a = ctx.field.actors[side];
  sparkle(ctx, side, TINTS.miner);
  const start = ctx.clock;
  const pop = tween(0.25, (p) => {
    a.miner = { size: easeOut(p), t: start };
  });
  yield* all(pop, pulse(a, TINTS.miner), wobble(a));
  a.miner = undefined;
}

/** How long a Cryptominer's coin spins before its coins hop out, how many widths it turns meanwhile, and how long each tiny coin flies. */
const MINE_SPIN = 0.3;
const MINE_STEPS = 10;
const MINE_COINS = 4;
const MINE_FLIGHT = 0.45;
const MINE_STAGGER = 0.08;

/** A Cryptominer runs: its coin spins fast, tiny coins hop out of the host and arc over to the other Combatant, and the host flashes amber, shudders and loses HP while the other gains it. No hit-stop. */
export function* minerTick(ctx: AnimationContext, side: Side, event: BattleEvent): Script {
  const { field } = ctx;
  const a = field.actors[side];
  const foe: Side = side === "RESPONDER" ? "OPPONENT" : "RESPONDER";
  const start = ctx.clock;
  yield* tween(MINE_SPIN, (p) => {
    a.miner = { size: 1, t: start + COIN_STEP * MINE_STEPS * p * p };
  });
  const spun = start + COIN_STEP * MINE_STEPS;
  a.miner = { size: 1, t: spun };
  const from = centre(ctx, side);
  const to = centre(ctx, foe);
  const props = field.props;
  let elapsed = 0;
  const coins = (fb: Parameters<Prop>[0]) => {
    for (let i = 0; i < MINE_COINS; i++) {
      const p = (elapsed - i * MINE_STAGGER) / MINE_FLIGHT;
      if (p <= 0 || p >= 1) continue;
      const lift = 26 + i * 4;
      const x = from.x + (to.x - from.x) * p + (i - 1.5) * 3 * (1 - p);
      const y = from.y + (to.y - from.y) * p - lift * 4 * p * (1 - p);
      for (const d of miniCoin(x, y)) fb.set(d.x, d.y, d.color);
    }
  };
  field.props = [...props, coins];
  floatChange(ctx, side, event);
  a.tint = TINTS.miner;
  const toward = side === "RESPONDER" ? 1 : -1;
  const total = MINE_FLIGHT + MINE_STAGGER * (MINE_COINS - 1);
  const flight = tween(total, (p) => {
    elapsed = p * total;
  });
  const shudder = tween(0.4, (p) => {
    a.tintAmount = 0.6 * Math.sin(p * Math.PI);
    a.dx = toward * Math.round(Math.sin(p * Math.PI * 6) * (1 - p) * 1.5);
  });
  yield* all(flight, shudder, drain(ctx, side, event), cashIn(ctx, foe, event));
  field.props = props;
  a.tint = undefined;
  a.tintAmount = 0;
  a.dx = 0;
  a.miner = undefined;
}

/** As the first mined coin lands, the Combatant running the Cryptominer pulses amber and its HP fills. */
function* cashIn(ctx: AnimationContext, side: Side, event: BattleEvent): Script {
  yield* sleep(MINE_FLIGHT);
  if ((side === "RESPONDER" ? event.responder.hp : event.opponent.hp) === ctx.field.boxes[side].hp) return;
  floatChange(ctx, side, event);
  yield* all(pulse(ctx.field.actors[side], TINTS.miner), drain(ctx, side, event));
}

export function* shakeScreen(ctx: AnimationContext): Script {
  yield* tween(0.3, (p) => {
    const k = 1 - p;
    ctx.field.shake = { x: Math.round(3 * k * Math.sin(p * 40)), y: Math.round(2 * k * Math.cos(p * 33)) };
  });
  ctx.field.shake = { x: 0, y: 0 };
}

/** Float the HP change ("-27", "+42"); critical hits get "!" and their own colour. */
export function floatChange(ctx: AnimationContext, side: Side, event: BattleEvent): void {
  const after = side === "RESPONDER" ? event.responder.hp : event.opponent.hp;
  const change = Math.round(after - ctx.field.boxes[side].hp);
  if (!change) return;
  const color = event.crit ? CRIT_TEXT : change > 0 ? HEAL_TEXT : DAMAGE_TEXT;
  ctx.field.float(side, `${change > 0 ? "+" : ""}${change}${event.crit ? "!" : ""}`, color);
}

/** The HP bar drains (or fills) smoothly to the Event's snapshot. */
export function* drain(ctx: AnimationContext, side: Side, event: BattleEvent): Script {
  const box = ctx.field.boxes[side];
  const target: Combatant = side === "RESPONDER" ? event.responder : event.opponent;
  const from = box.hp;
  const seconds = 0.3 + (0.7 * Math.abs(target.hp - from)) / target.maxHp;
  yield* tween(seconds, (p) => {
    box.hp = from + (target.hp - from) * p;
  });
}

/** From the Responder's head in an arc to the Opponent, which whitens and vanishes into it; the ticket drops and bounces. */
export function* throwTracker(ctx: AnimationContext): Script {
  const { field } = ctx;
  const t = field.tracker;
  const foe = field.actors.OPPONENT;
  const me = field.bounds("RESPONDER");
  const target = field.bounds("OPPONENT");
  const size = t.sheet.height;
  const from = { x: me.x + me.w / 2 - t.home.x, y: me.y + size - t.home.y };
  const to = { x: target.x + target.w / 2 - t.home.x, y: target.y + (target.h + size) / 2 - t.home.y };
  t.visible = true;
  yield* tween(0.7, (p) => {
    t.dx = Math.round(from.x + (to.x - from.x) * p);
    t.dy = Math.round(from.y + (to.y - from.y) * p - THROW_ARC * 4 * p * (1 - p));
  });
  foe.tint = HIT_FLASH;
  yield* tween(0.2, (p) => {
    foe.tintAmount = Math.min(1, 0.4 + 0.9 * p);
  });
  foe.tint = undefined;
  foe.tintAmount = 0;
  foe.visible = false;
  yield* tween(0.2, (p) => {
    t.dx = Math.round(to.x * (1 - p));
    t.dy = Math.round(to.y * (1 - p * p));
  });
  t.dx = 0;
  yield* tween(0.3, (p) => {
    t.dy = -Math.round(p < 0.6 ? 3 * Math.sin((p / 0.6) * Math.PI) : Math.sin(((p - 0.6) / 0.4) * Math.PI));
  });
  t.dy = 0;
}

/** One rock of the ticket, left then right, and a pause, as a Gen 3 ball does before each click. */
export function* rockTracker(ctx: AnimationContext): Script {
  const t = ctx.field.tracker;
  yield* tween(0.7, (p) => {
    t.dx = p < 0.75 ? -Math.round(2 * Math.sin((p / 0.75) * Math.PI * 2)) : 0;
  });
  t.dx = 0;
}

export function* caught(ctx: AnimationContext): Script {
  const t = ctx.field.tracker;
  ctx.field.effects.stars(t.home.x + t.dx, t.home.y + t.dy - 8, TINTS.caught, 14);
  yield* pulse(t, TINTS.caught);
}

export function* brokeFree(ctx: AnimationContext): Script {
  ctx.field.tracker.visible = false;
  yield* popOut(ctx.field.actors.OPPONENT);
}

export function* fled(ctx: AnimationContext, side: Side): Script {
  const { field } = ctx;
  const a = field.actors[side];
  field.effects.dust(field.bounds(side), DUST);
  let next = 0.05;
  yield* tween(0.5, (p) => {
    a.dx = -140 * easeIn(p);
    if (p >= next && p < 0.6) {
      field.effects.dust(field.bounds(side), DUST, 3);
      next += 0.05;
    }
  });
  a.visible = false;
}

export function* fainted(ctx: AnimationContext, side: Side): Script {
  const a = ctx.field.actors[side];
  ctx.field.effects.dust(ctx.field.bounds(side), DUST, 16);
  yield* tween(0.6, (p) => {
    a.sink = Math.round(a.sheet.height * easeIn(p));
  });
  a.visible = false;
}
