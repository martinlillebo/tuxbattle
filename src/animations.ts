/** The Event animations: small scripts that move the Field's actors, boxes and effects. Each takes the Stage it plays on. */

import type { AudioOutput } from "./audio/output";
import { hex } from "./draw";
import type { ActorView, Field } from "./field";
import type { Color } from "./framebuffer";
import type { BattleEvent, Combatant, Side } from "./model";
import { all, easeIn, easeOut, type Script, sleep, tween } from "./script";

/** A Move's projectile, waiting for the next Event to say whether it hits. */
export type Strike = (hits: boolean) => Script;

/** What an animation may touch: the Field, the audio, the idle clock, the hit-stop, and the pending projectile. */
export interface Stage {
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

export const HIT_FLASH = hex("#ffffff");
/** How far above the straight line the Bug Tracker flies at the top of its arc. */
const THROW_ARC = 34;
const DAMAGE_TEXT = hex("#ff6a5a");
const HEAL_TEXT = hex("#70ff90");
export const MISS_TEXT = hex("#e8eef8");
const CRIT_TEXT = hex("#ffe040");
export const TINTS = {
  heal: hex("#6dff6d"),
  attack: hex("#ff8a30"),
  defense: hex("#6fb8ff"),
  evasion: hex("#c8b8ff"),
  weak: hex("#80808a"),
  converge: hex("#c8f0ff"),
  caught: hex("#fff4a0"),
};

const DUST = hex("#c8b89a");
const SPARK = hex("#ffd860");
const SPARK_COLORS: Record<string, Color> = {
  attack: hex("#ff9a40"),
  defense: hex("#6fb8ff"),
  evasion: hex("#c8b8ff"),
};

function centre(stage: Stage, side: Side): { x: number; y: number } {
  const r = stage.field.bounds(side);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

export function sparkle(stage: Stage, side: Side, color: Color): void {
  stage.field.effects.sparkle(stage.field.bounds(side), color);
}

export function* statUp(stage: Stage, side: Side, stat: string): Script {
  const a = stage.field.actors[side];
  const color = SPARK_COLORS[stat] ?? TINTS.defense;
  const area = stage.field.bounds(side);
  if (stat === "attack") sparkle(stage, side, color);
  if (stat === "defense") {
    const c = centre(stage, side);
    sparkle(stage, side, color);
    stage.field.effects.ring(c.x, c.y, Math.max(area.w, area.h) * 0.6, color, 0.7, 0.8);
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

export function* statDown(stage: Stage, side: Side, stat: string): Script {
  const a = stage.field.actors[side];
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

export function* lunge(stage: Stage, side: Side): Script {
  const a = stage.field.actors[side];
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

export function* hop(a: ActorView): Script {
  yield* tween(0.25, (p) => {
    a.dy = -5 * Math.sin(p * Math.PI);
  });
}

export function* dodge(stage: Stage, side: Side): Script {
  const a = stage.field.actors[side];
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

export function* slideBox(stage: Stage, side: Side): Script {
  const box = stage.field.boxes[side];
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
export function* hit(stage: Stage, side: Side, event: BattleEvent, weight: HitWeight): Script {
  const { field } = stage;
  const a = field.actors[side];
  if (weight === "crit") {
    yield* tween(0.08, (p) => {
      field.flash = 0.8 * (1 - p);
    });
    field.flash = 0;
  }
  a.solid = HIT_FLASH;
  field.spike = 1;
  stage.freeze(true);
  stage.audio.effect(weight === "crit" ? "critical" : "hit");
  yield* sleep(HIT_STOP[weight]);
  stage.freeze(false);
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
  floatChange(stage, side, event);
  const shake = weight === "normal" ? undefined : shakeScreen(stage);
  const blink = tween(0.45, (p) => {
    a.visible = Math.floor(p * 6) % 2 === 1 || p === 1;
    a.dx = (side === "RESPONDER" ? -1 : 1) * Math.round(2 * Math.sin(p * Math.PI * 4));
  });
  yield* all(blink, drain(stage, side, event), ...(shake ? [shake] : []));
  a.visible = true;
  a.dx = 0;
}

export function* shakeScreen(stage: Stage): Script {
  yield* tween(0.3, (p) => {
    const k = 1 - p;
    stage.field.shake = { x: Math.round(3 * k * Math.sin(p * 40)), y: Math.round(2 * k * Math.cos(p * 33)) };
  });
  stage.field.shake = { x: 0, y: 0 };
}

/** Float the HP change ("-27", "+42"); critical hits get "!" and their own colour. */
export function floatChange(stage: Stage, side: Side, event: BattleEvent): void {
  const after = side === "RESPONDER" ? event.responder.hp : event.opponent.hp;
  const change = Math.round(after - stage.field.boxes[side].hp);
  if (!change) return;
  const color = event.crit ? CRIT_TEXT : change > 0 ? HEAL_TEXT : DAMAGE_TEXT;
  stage.field.float(side, `${change > 0 ? "+" : ""}${change}${event.crit ? "!" : ""}`, color);
}

/** The HP bar drains (or fills) smoothly to the Event's snapshot. */
export function* drain(stage: Stage, side: Side, event: BattleEvent): Script {
  const box = stage.field.boxes[side];
  const target: Combatant = side === "RESPONDER" ? event.responder : event.opponent;
  const from = box.hp;
  const seconds = 0.3 + (0.7 * Math.abs(target.hp - from)) / target.maxHp;
  yield* tween(seconds, (p) => {
    box.hp = from + (target.hp - from) * p;
  });
}

/** From the Responder's head in an arc to the Opponent, which whitens and vanishes into it; the ticket drops and bounces. */
export function* throwTracker(stage: Stage): Script {
  const { field } = stage;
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
export function* rockTracker(stage: Stage): Script {
  const t = stage.field.tracker;
  yield* tween(0.7, (p) => {
    t.dx = p < 0.75 ? -Math.round(2 * Math.sin((p / 0.75) * Math.PI * 2)) : 0;
  });
  t.dx = 0;
}

export function* caught(stage: Stage): Script {
  const t = stage.field.tracker;
  stage.field.effects.stars(t.home.x + t.dx, t.home.y + t.dy - 8, TINTS.caught, 14);
  yield* pulse(t, TINTS.caught);
}

export function* brokeFree(stage: Stage): Script {
  stage.field.tracker.visible = false;
  yield* popOut(stage.field.actors.OPPONENT);
}

export function* fled(stage: Stage, side: Side): Script {
  const { field } = stage;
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

export function* fainted(stage: Stage, side: Side): Script {
  const a = stage.field.actors[side];
  stage.field.effects.dust(stage.field.bounds(side), DUST, 16);
  yield* tween(0.6, (p) => {
    a.sink = Math.round(a.sheet.height * easeIn(p));
  });
  a.visible = false;
}
