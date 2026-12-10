/**
 * The overworld experiment (`?overworld`): the Responder walks around an open office, Gen 3 style, and reads
 * what's there. Tile-based steps, a following camera, and a dialog box.
 */

import { drawBox, drawMusicNote, drawSpeaker, HP_COLORS, hpLevel, PROMPT_BOX } from "../chrome";
import { COMBATANTS, type OpponentId, type ResponderId } from "../content";
import {
  type BlitOptions,
  blit,
  CHAR_WIDTH,
  drawText,
  drawTiny,
  fillRect,
  hex,
  textWidth,
  tintRect,
  wrap,
} from "../draw";
import { ICONS } from "../field";
import { type Framebuffer, HEIGHT, WIDTH } from "../framebuffer";
import type { Game, Scene } from "../game";
import type { Command, Input, Pointer } from "../input";
import type { Outcome } from "../model";
import {
  DELTA,
  DIRS,
  type Dir,
  lookAt,
  MAP_H,
  MAP_W,
  type OfficeObject,
  placeFoes,
  reach,
  START,
  solid,
  tileAt,
} from "../overworld/office";
import { drawObject, drawTile, TILE } from "../overworld/tiles";
import { commandOf, drawTouchpad, type Part, partAt } from "../overworld/touchpad";
import { BLACK, DARK_TEXT, PURE_WHITE } from "../palette";
import { tapIcon } from "../picking";
import type { Random } from "../rng";
import { HOLD_PAUSE } from "../settings";
import { frame } from "../sprites";
import type { Shift } from "./shift-end";

export type { Dir };

const OPPOSITE: Record<Dir, Dir> = { up: "down", down: "up", left: "right", right: "left" };

/** Seconds per tile walking, and running (back held, like Gen 3's B button). */
export const WALK_SECONDS = 0.25;
export const RUN_SECONDS = 0.125;
/** Walking into something: a slower step on the spot, with a thud. */
const BUMP_SECONDS = 0.4;
/** A short press of a new direction turns on the spot; held this long, it walks. */
export const TURN_SECONDS = 0.1;
/** From an Opponent's lines closing to the Battle: two white flashes, then a fade to black. */
export const ENCOUNTER_SECONDS = 0.7;
/** Back from a Battle, the office fades in from black. */
export const FADE_IN_SECONDS = 0.4;
/** Clearing the last Opponent: the office fades to black this long, then the shift card. */
export const SHIFT_FADE_SECONDS = 0.6;

/** An Opponent sees this many tiles straight ahead, if nothing solid is in the way. */
export const SIGHT = 4;
/** The "!" over a spotting Opponent's head. */
export const BUBBLE_SECONDS = 0.5;
/** A Fork Bomb's copy lasts this long. */
export const COPY_SECONDS = 2;
/** The Heisenbug blinks when the player is this near, at most once in BLINK_GAP seconds; it lands this far away. */
const BLINK_NEAR = 3;
export const BLINK_GAP = 8;
const BLINK_FAR = 5;
/** A blink: this long fading out, then this long fading in. */
export const BLINK_HALF = 0.3;

/** How each Opponent wanders: seconds between moves, the chance a move is a step (else a turn), seconds per tile. */
const WANDER: Partial<Record<OpponentId, { every: readonly [number, number]; step: number; seconds: number }>> = {
  bug: { every: [1, 2.5], step: 0.7, seconds: WALK_SECONDS },
  heisenbug: { every: [3, 6], step: 0.15, seconds: WALK_SECONDS },
  fork_bomb: { every: [2, 4], step: 1, seconds: WALK_SECONDS },
  expired_cert: { every: [6, 10], step: 1, seconds: 0.5 },
};

/** The player is drawn at this tile of the 15×10-tile screen, unless the map's edge stops the camera. */
const VIEW_X = 7;
const VIEW_Y = 4;

const BOX = { x: 2, y: 116, w: 236, h: 42 };
const COLUMNS = Math.floor((BOX.w - 20) / CHAR_WIDTH);
const LINE_YS = [124, 140];
const TEXT_SHADOW = hex("#d0d0c8");
const MORE = hex("#ff7a6a");
const BUBBLE_RED = hex("#d02828");

interface Dialog {
  pages: string[][];
  page: number;
  typed: number;
  finishedAt: number;
  /** The Opponent whose lines these are: the Battle starts when they close. */
  foe?: OfficeObject;
  /** The page whose showing heals the Responder (the coffee machine). */
  heal?: number;
  /** The last Opponent's aftermath: the shift ends when this closes. */
  last?: boolean;
  /** The coworker talking, and the way they turned to face the player. */
  npc?: { thing: OfficeObject; dir: Dir };
}

/** What an Opponent does between the moments the player sees it. */
export interface Motion {
  /** Seconds until its next move. */
  timer: number;
  /** The step under way: its object already stands on the destination. */
  step: { dir: Dir; progress: number; seconds: number } | null;
  /** Just fought: it doesn't spot the player until they've been out of its sight once. */
  calm: boolean;
  /** Seconds into a blink (Heisenbug), or null. */
  blink: number | null;
  lastBlink: number;
}

/** A Fork Bomb's copy, left on the tile it stepped off. */
export interface Copy {
  foe: OfficeObject;
  x: number;
  y: number;
  facing: Dir;
  at: number;
}

/** An Opponent has spotted the player: the "!", then its walk up to them. */
export interface Spot {
  foe: OfficeObject;
  phase: "bubble" | "walk";
  t: number;
}

/** What the office says when a Battle against an Opponent comes back with an Outcome. */
const AFTERMATH: Record<Outcome, string> = {
  won: "{foe} is fixed. Ticket closed.",
  caught: "{foe} is filed. It's in the backlog now.",
  lost: "Kernel panic. Rebooted at the start.",
  fled: "You walked away. {foe} is still out there.",
};

export class OverworldScene implements Scene {
  clock = 0;
  x: number = START.x;
  y: number = START.y;
  facing: Dir = "up";
  /** The step under way, if any, and how far along (0–1). */
  moving: Dir | null = null;
  progress = 0;
  /** Whether the step under way walks on the spot into something. */
  bumping = false;
  /** Steps taken, so the feet alternate. */
  steps = 0;
  /** Seconds left of turning on the spot. */
  turning = 0;
  dialog: Dialog | null = null;
  /** Furniture, people and the Opponents still loose. */
  readonly objects: OfficeObject[];
  /** An Opponent's Battle about to start, and when the flashes began. */
  encounter: { foe: OfficeObject; at: number } | null = null;
  readonly motion = new Map<OfficeObject, Motion>();
  copies: Copy[] = [];
  spot: Spot | null = null;
  /** The tile a tap asked to walk to. */
  target: { x: number; y: number } | null = null;
  /** When the office last came back from a Battle, for the fade in. */
  fadeInAt = Number.NEGATIVE_INFINITY;
  /** The Responder's HP, carried from Battle to Battle. */
  hp: number;
  /** Seconds spent in Battles, which count towards the shift's time. */
  battleSeconds = 0;
  /** The Opponents cleared, in order, and how often Tux was rebooted or walked away. */
  readonly cleared: Shift["cleared"] = [];
  reboots = 0;
  walkedAway = 0;
  /** When the last Opponent's aftermath closed: the office is fading out to the shift card. */
  leavingAt: number | null = null;
  /** The touch controls' parts under a finger, by pointer id. */
  private readonly pad = new Map<number, Part>();
  /** The direction pressed last, which wins while several are held. */
  private lastDir: Dir | null = null;
  /** Whether a step just ended, so a new direction walks on without turning first. */
  private walking = false;

  constructor(
    private readonly game: Game,
    readonly responder: ResponderId,
    private readonly rng: Random,
  ) {
    this.hp = COMBATANTS[responder].hp;
    this.objects = placeFoes(rng);
    for (const foe of this.objects) {
      if (!foe.foe) continue;
      const wander = WANDER[foe.foe];
      const timer = wander ? rng.uniform(...wander.every) : Number.POSITIVE_INFINITY;
      this.motion.set(foe, { timer, step: null, calm: false, blink: null, lastBlink: Number.NEGATIVE_INFINITY });
    }
  }

  private get fading(): boolean {
    return this.clock - this.fadeInAt < FADE_IN_SECONDS;
  }

  update(dt: number): void {
    this.clock += dt;
    this.copies = this.copies.filter((c) => this.clock - c.at < COPY_SECONDS);
    if (this.leavingAt !== null) {
      if (this.clock - this.leavingAt >= SHIFT_FADE_SECONDS) {
        this.leavingAt = null;
        this.game.endShift({
          seconds: this.clock + this.battleSeconds,
          cleared: this.cleared,
          reboots: this.reboots,
          walkedAway: this.walkedAway,
        });
      }
      return;
    }
    const e = this.encounter;
    if (e) {
      if (this.clock - e.at >= ENCOUNTER_SECONDS && e.foe.foe) {
        this.encounter = null;
        this.game.startOfficeBattle(this, e.foe.foe);
      }
      return;
    }
    const d = this.dialog;
    if (d) {
      const length = d.pages[d.page]?.join("").length ?? 0;
      if (d.typed < length) {
        d.typed = Math.min(length, d.typed + dt * this.game.textSpeed);
        if (d.typed >= length) d.finishedAt = this.clock;
      } else if (this.game.holdingConfirm && this.clock - d.finishedAt >= HOLD_PAUSE) this.advance(false);
      return;
    }
    if (this.spot) {
      this.updateSpot(dt);
      if (this.spot) this.updateFoes(dt, true);
      return;
    }
    if (!this.fading) this.updateFoes(dt);
    if (this.spot) return;
    let left = dt;
    while (left > 0) {
      if (this.moving) {
        const seconds = this.bumping ? BUMP_SECONDS : this.running ? RUN_SECONDS : WALK_SECONDS;
        const used = Math.min(left, (1 - this.progress) * seconds);
        this.progress += used / seconds;
        left -= used;
        if (this.progress < 1 - 1e-9) return;
        this.finishStep();
        this.checkSight();
        if (this.spot) return;
        continue;
      }
      if (this.turning > 0) {
        const used = Math.min(left, this.turning);
        this.turning -= used;
        left -= used;
        if (this.turning > 0) return;
      }
      if (!this.startStep()) {
        this.walking = false;
        return;
      }
    }
  }

  private get running(): boolean {
    return this.game.held.has("back");
  }

  private heldDir(): Dir | null {
    if (this.lastDir && this.game.held.has(this.lastDir)) return this.lastDir;
    return DIRS.find((dir) => this.game.held.has(dir)) ?? null;
  }

  /** The way to a tapped tile: the longer axis first, the other if that's blocked; null once there or stuck. */
  private towardTarget(): Dir | null {
    const t = this.target;
    if (!t) return null;
    const dx = t.x - this.x;
    const dy = t.y - this.y;
    if (Math.abs(dx) + Math.abs(dy) === 1 && solid(t.x, t.y, this.objects)) {
      this.target = null;
      this.facing = dx > 0 ? "right" : dx < 0 ? "left" : dy > 0 ? "down" : "up";
      this.interact();
      return null;
    }
    const h: Dir | null = dx > 0 ? "right" : dx < 0 ? "left" : null;
    const v: Dir | null = dy > 0 ? "down" : dy < 0 ? "up" : null;
    const order = Math.abs(dx) >= Math.abs(dy) ? [h, v] : [v, h];
    const free = order.find((dir) => dir && !this.blocked(dir)) ?? null;
    if (!free) this.target = null;
    return free;
  }

  private blocked(dir: Dir): boolean {
    const [dx, dy] = DELTA[dir];
    return solid(this.x + dx, this.y + dy, this.objects);
  }

  /** Start the next step if a direction is held (or a tap is being walked to). */
  private startStep(): boolean {
    const held = this.heldDir();
    if (held) this.target = null;
    const dir = held ?? this.towardTarget();
    if (!dir) return false;
    if (dir !== this.facing && !this.walking && held) {
      this.facing = dir;
      this.turning = TURN_SECONDS;
      return true;
    }
    this.facing = dir;
    this.moving = dir;
    this.progress = 0;
    this.bumping = this.blocked(dir);
    if (this.bumping) this.game.audio.effect("bump");
    return true;
  }

  private finishStep(): void {
    const dir = this.moving;
    if (!dir) return;
    if (!this.bumping) {
      this.x += DELTA[dir][0];
      this.y += DELTA[dir][1];
    }
    this.moving = null;
    this.progress = 0;
    this.steps += 1;
    this.walking = !this.bumping;
    if (this.target && this.target.x === this.x && this.target.y === this.y) this.target = null;
  }

  /** Read whatever the player faces. */
  interact(): void {
    const [dx, dy] = DELTA[this.facing];
    const thing = lookAt(this.x + dx, this.y + dy, this.objects);
    if (!thing?.says) return;
    const m = this.motion.get(thing);
    if (m && (m.blink !== null || m.step)) return;
    this.game.click();
    if (thing.foe) thing.facing = OPPOSITE[this.facing];
    if (thing.kind === "counter" && thing.variant === "coffee") this.coffee(thing);
    else this.say(thing.says, thing);
  }

  private get maxHp(): number {
    return COMBATANTS[this.responder].hp;
  }

  /** The coffee machine: its two lines, then a third page that heals to full, and the SysAdmin's Coffee joke. */
  private coffee(thing: OfficeObject): void {
    const name = COMBATANTS[this.responder].name.toUpperCase();
    const full = this.hp >= this.maxHp;
    const lines = [...(thing.says ?? []), `${name} is ${full ? "already " : ""}fully caffeinated.`];
    if (this.responder === "sysadmin") lines.push("Coffee goes in, productivity comes out.");
    this.say(lines, thing, full ? undefined : (thing.says?.length ?? 0));
  }

  private heal(): void {
    this.hp = this.maxHp;
    this.game.audio.effect("restore");
  }

  /** Whether the player stands in the Opponent's sight: straight ahead, nothing solid between. */
  private sees(foe: OfficeObject): boolean {
    const [dx, dy] = DELTA[foe.facing ?? "down"];
    for (let i = 1; i <= SIGHT; i++) {
      const x = foe.x + dx * i;
      const y = foe.y + dy * i;
      if (x === this.x && y === this.y) return true;
      if (solid(x, y, this.objects)) return false;
    }
    return false;
  }

  /** Called when something has just ended its step or turn: the first Opponent that sees the player, and isn't calm, spots them. */
  private checkSight(): void {
    if (this.spot || this.dialog || this.encounter || this.fading || this.moving) return;
    const seeing: [OfficeObject, Motion][] = [];
    for (const [foe, m] of this.motion) {
      if (this.sees(foe)) seeing.push([foe, m]);
      else m.calm = false;
    }
    for (const [foe, m] of seeing) {
      if (m.calm || m.step || m.blink !== null) continue;
      this.standStill();
      this.spot = { foe, phase: "bubble", t: 0 };
      this.game.audio.effect("spotted");
      return;
    }
  }

  /** The "!" for half a second, then the Opponent walks up to the tile next to the player, and its lines type in. */
  private updateSpot(dt: number): void {
    const s = this.spot;
    const m = s && this.motion.get(s.foe);
    if (!s || !m) return;
    if (s.phase === "bubble") {
      s.t += dt;
      if (s.t >= BUBBLE_SECONDS) s.phase = "walk";
      return;
    }
    if (m.step) {
      if (this.advanceStep(m, dt)) this.updateSpot(0);
      return;
    }
    const dir = s.foe.facing ?? "down";
    if (Math.abs(s.foe.x - this.x) + Math.abs(s.foe.y - this.y) > 1) {
      this.beginStep(s.foe, m, dir, WALK_SECONDS);
      return;
    }
    this.spot = null;
    this.facing = OPPOSITE[dir];
    this.say(s.foe.says ?? [], s.foe);
  }

  /** Wandering: each Opponent's timer, steps, turns and blinks. Nothing here runs in a dialog, a spotting or an encounter. */
  private updateFoes(dt: number, finishOnly = false): void {
    for (const [foe, m] of this.motion) {
      if (finishOnly && foe === this.spot?.foe) continue;
      if (m.blink !== null) {
        this.updateBlink(foe, m, dt);
        if (this.spot && !finishOnly) return;
        continue;
      }
      if (m.step) {
        if (this.advanceStep(m, dt)) this.checkSight();
        if (this.spot && !finishOnly) return;
        continue;
      }
      if (finishOnly) continue;
      const near = Math.abs(foe.x - this.x) + Math.abs(foe.y - this.y) <= BLINK_NEAR;
      if (foe.foe === "heisenbug" && near && this.clock - m.lastBlink >= BLINK_GAP) {
        m.blink = 0;
        m.lastBlink = this.clock;
        continue;
      }
      m.timer -= dt;
      if (m.timer > 0) continue;
      this.wander(foe, m);
      this.checkSight();
      if (this.spot) return;
    }
  }

  private wander(foe: OfficeObject, m: Motion): void {
    const wander = foe.foe && WANDER[foe.foe];
    if (!wander) return;
    m.timer = this.rng.uniform(...wander.every);
    if (this.rng.random() < wander.step) {
      const dir = this.rng.choice(DIRS);
      const [dx, dy] = DELTA[dir];
      if (this.legal(foe, foe.x + dx, foe.y + dy)) {
        this.beginStep(foe, m, dir, wander.seconds);
        return;
      }
    }
    foe.facing = this.rng.choice(DIRS.filter((d) => d !== foe.facing));
  }

  /** Whether the Opponent may stand on a tile: free, clear of the player and START, and the office stays whole. */
  private legal(foe: OfficeObject, x: number, y: number): boolean {
    if (solid(x, y, this.objects) || (x === START.x && y === START.y) || (x === this.x && y === this.y)) return false;
    if (this.moving && !this.bumping) {
      const [dx, dy] = DELTA[this.moving];
      if (x === this.x + dx && y === this.y + dy) return false;
    }
    const before = reach(this.objects);
    const moved = { ...foe, x, y };
    const after = reach(this.objects.map((o) => (o === foe ? moved : o)));
    return (
      after.tiles === before.tiles &&
      after.readable.size === before.readable.size &&
      [...before.readable].every((thing) => after.readable.has(thing === foe ? moved : thing))
    );
  }

  private beginStep(foe: OfficeObject, m: Motion, dir: Dir, seconds: number): void {
    if (foe.foe === "fork_bomb") {
      this.copies.push({ foe, x: foe.x, y: foe.y, facing: dir, at: this.clock });
    }
    foe.x += DELTA[dir][0];
    foe.y += DELTA[dir][1];
    foe.facing = dir;
    m.step = { dir, progress: 0, seconds };
  }

  /** Slide the step along; true when it ends. */
  private advanceStep(m: Motion, dt: number): boolean {
    const step = m.step;
    if (!step) return false;
    step.progress += dt / step.seconds;
    if (step.progress < 1 - 1e-9) return false;
    m.step = null;
    return true;
  }

  /** A blink: fade out where it is, reappear far from the player, fade in. */
  private updateBlink(foe: OfficeObject, m: Motion, dt: number): void {
    const before = m.blink ?? 0;
    const now = before + dt;
    m.blink = now;
    if (before < BLINK_HALF && now >= BLINK_HALF) this.blinkAway(foe);
    if (now >= 2 * BLINK_HALF) {
      m.blink = null;
      this.checkSight();
    }
  }

  private blinkAway(foe: OfficeObject): void {
    const spots: [number, number][] = [];
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (Math.abs(x - this.x) + Math.abs(y - this.y) >= BLINK_FAR && !solid(x, y, this.objects)) spots.push([x, y]);
      }
    }
    while (spots.length) {
      const [x, y] = spots.splice(this.rng.int(0, spots.length - 1), 1)[0] as [number, number];
      if (!this.legal(foe, x, y)) continue;
      foe.x = x;
      foe.y = y;
      return;
    }
  }

  private say(texts: readonly string[], thing?: OfficeObject, healText?: number, last = false): void {
    let heal: number | undefined;
    const pages = texts.flatMap((text, i) => {
      const wrapped = wrap(text, COLUMNS);
      const chunks: string[][] = [];
      for (let j = 0; j < wrapped.length; j += 2) chunks.push(wrapped.slice(j, j + 2));
      if (i === healText) heal = texts.slice(0, i).reduce((n, t) => n + Math.ceil(wrap(t, COLUMNS).length / 2), 0);
      return chunks;
    });
    this.dialog = {
      pages,
      page: 0,
      typed: 0,
      finishedAt: 0,
      ...(heal !== undefined ? { heal } : {}),
      ...(last ? { last } : {}),
      ...(thing?.foe ? { foe: thing } : {}),
      ...(thing?.kind === "npc" ? { npc: { thing, dir: OPPOSITE[this.facing] } } : {}),
    };
  }

  /** Back from a Battle against the Opponent last met: a fixed or filed one is gone; losing reboots at the start. */
  afterBattle(foe: OpponentId, outcome: Outcome | null, hp?: number): void {
    this.standStill();
    this.fadeInAt = this.clock;
    if (outcome === "lost") {
      this.hp = this.maxHp;
      this.reboots += 1;
    } else if (outcome && hp !== undefined) this.hp = Math.max(1, Math.min(this.maxHp, hp));
    if (outcome === "fled") this.walkedAway += 1;
    if (outcome === "won" || outcome === "caught") {
      this.cleared.push({ foe, outcome });
      const index = this.objects.findIndex((o) => o.foe === foe);
      const gone = this.objects[index];
      if (gone) this.motion.delete(gone);
      if (index >= 0) this.objects.splice(index, 1);
    } else {
      const left = this.objects.find((o) => o.foe === foe);
      const m = left && this.motion.get(left);
      if (m && left) {
        m.calm = true;
        m.step = null;
        m.blink = null;
        const wander = foe && WANDER[foe];
        m.timer = wander ? this.rng.uniform(...wander.every) : Number.POSITIVE_INFINITY;
      }
    }
    if (outcome === "lost") {
      this.x = START.x;
      this.y = START.y;
      this.facing = "up";
    }
    const last = !this.objects.some((o) => o.foe);
    if (outcome)
      this.say([AFTERMATH[outcome].replace("{foe}", COMBATANTS[foe].name.toUpperCase())], undefined, undefined, last);
  }

  /** Stand still, as if every key had been let go. */
  private standStill(): void {
    this.moving = null;
    this.progress = 0;
    this.turning = 0;
    this.walking = false;
    this.target = null;
  }

  /** Confirm in a dialog: show the rest of the page, or the next page, or close it. */
  private advance(click = true): void {
    const d = this.dialog;
    if (!d) return;
    if (click) this.game.click();
    const length = d.pages[d.page]?.join("").length ?? 0;
    if (d.typed < length) {
      d.typed = length;
      d.finishedAt = this.clock;
    } else if (d.page + 1 < d.pages.length) {
      d.page += 1;
      d.typed = 0;
      if (d.heal === d.page) this.heal();
    } else {
      this.dialog = null;
      if (d.last) this.leavingAt = this.clock;
      if (d.foe) this.encounter = { foe: d.foe, at: this.clock };
    }
  }

  input(input: Input): void {
    if ("pointer" in input) {
      this.pointer(input.pointer);
      return;
    }
    const c: Command = input.command;
    if (this.encounter || this.spot || this.leavingAt !== null) return;
    if (this.dialog) {
      if (c === "confirm" || c === "back") this.advance();
      return;
    }
    if ((DIRS as readonly Command[]).includes(c)) {
      const dir = c as Dir;
      this.lastDir = dir;
      this.target = null;
      // a press quicker than a frame still turns
      if (!this.moving && this.turning <= 0 && !this.walking && dir !== this.facing) {
        this.facing = dir;
        this.turning = TURN_SECONDS;
      }
    } else if (c === "confirm" && !this.moving) {
      this.target = null;
      this.interact();
    }
  }

  /** Whether the touch controls show: on a touch device, outside a dialog, the encounter and the fades. */
  get padShowing(): boolean {
    return this.game.touch && !this.dialog && !this.encounter && !this.fading && this.leavingAt === null;
  }

  private press(id: number, part: Part): void {
    this.pad.set(id, part);
    this.game.held.add(commandOf(part));
    this.input({ command: commandOf(part) });
  }

  private lift(id: number): void {
    const part = this.pad.get(id);
    if (!part) return;
    this.pad.delete(id);
    if (![...this.pad.values()].includes(part)) this.game.held.delete(commandOf(part));
  }

  /** A finger lands: true if it landed on the controls, which then keep it. */
  padDown(id: number, x: number, y: number): boolean {
    if (!this.padShowing) return false;
    const part = partAt(x, y);
    if (!part) return false;
    this.press(id, part);
    return true;
  }

  /** A finger kept by the controls moves: sliding onto another part switches, sliding off lets go. */
  padMove(id: number, x: number, y: number): void {
    const now = this.pad.get(id);
    if (!now) return;
    if (!this.padShowing) {
      this.lift(id);
      return;
    }
    const next = partAt(x, y);
    if (next === now) return;
    this.lift(id);
    if (next) this.press(id, next);
  }

  padUp(id: number): void {
    this.lift(id);
  }

  padReleaseAll(): void {
    for (const id of [...this.pad.keys()]) this.lift(id);
  }

  private pointer({ kind, x, y }: Pointer): void {
    if (kind === "hover" || this.encounter || this.leavingAt !== null) return;
    if (kind === "tap" && tapIcon(this.game, x, y)) return;
    if (this.spot) return;
    if (this.dialog) {
      this.advance();
      return;
    }
    if (kind !== "tap") return;
    const cam = this.camera();
    const tx = Math.floor((x + cam.x) / TILE);
    const ty = Math.floor((y + cam.y) / TILE);
    if (tx === this.x && ty === this.y) return;
    this.target = { x: tx, y: ty };
  }

  /** The player's top-left in map pixels, mid-step included. */
  private position(): { x: number; y: number } {
    const along = this.moving && !this.bumping ? this.progress * TILE : 0;
    const [dx, dy] = this.moving ? DELTA[this.moving] : [0, 0];
    return { x: this.x * TILE + dx * along, y: this.y * TILE + dy * along };
  }

  /** The screen's top-left in map pixels: the player at the view tile, kept inside the map. */
  camera(width = WIDTH, height = HEIGHT): { x: number; y: number } {
    const p = this.position();
    const clamp = (v: number, max: number) => Math.round(Math.max(0, Math.min(max, v)));
    return {
      x: clamp(p.x - VIEW_X * TILE, MAP_W * TILE - width),
      y: clamp(p.y - VIEW_Y * TILE, MAP_H * TILE - height),
    };
  }

  /** The player's frame: a foot forward for the first half of a step (or while turning), else standing. */
  private playerFrame(): string {
    const dir = this.facing === "right" ? "left" : this.facing;
    const stepping = (this.moving && this.progress < 0.5) || this.turning > 0;
    return stepping ? `${dir}-step${(this.steps % 2) + 1}` : dir;
  }

  draw(fb: Framebuffer): void {
    fillRect(fb, 0, 0, fb.width, fb.height, BLACK);
    const cam = this.camera(fb.width, fb.height);
    const t = this.clock;
    const x0 = Math.floor(cam.x / TILE);
    const y0 = Math.floor(cam.y / TILE);
    for (let ty = y0; ty <= y0 + Math.ceil(fb.height / TILE); ty++) {
      for (let tx = x0; tx <= x0 + Math.ceil(fb.width / TILE); tx++)
        drawTile(fb, tileAt, tx, ty, tx * TILE - cam.x, ty * TILE - cam.y, t);
    }

    // furniture, people and the player, back to front by the row they stand on
    const p = this.position();
    const things: { base: number; draw: () => void }[] = this.objects.map((o) => {
      const at = this.pixelsOf(o);
      return {
        base: at.y + TILE + (o.kind === "npc" || o.kind === "opponent" ? 0.5 : 0),
        draw: () => this.drawThing(fb, o, at.x - cam.x, at.y - cam.y, t),
      };
    });
    for (const c of this.copies) {
      things.push({
        base: (c.y + 1) * TILE + 0.4,
        draw: () =>
          this.drawFoe(fb, c.foe, c.facing, false, c.x * TILE - cam.x, c.y * TILE - cam.y, t, { checker: true }),
      });
    }
    things.push({ base: p.y + TILE + 0.25, draw: () => this.drawPlayer(fb, p.x - cam.x, p.y - cam.y) });
    things.sort((a, b) => a.base - b.base);
    for (const thing of things) thing.draw();

    if (this.spot?.phase === "bubble") {
      const at = this.pixelsOf(this.spot.foe);
      drawBubble(fb, at.x - cam.x + TILE / 2 - 4, at.y - cam.y - 14);
    }
    // a dark backing, since the icons are drawn for the dark battlefield
    const { music, sound } = ICONS;
    tintRect(fb, music.x - 2, music.y - 1, sound.x + sound.w - music.x + 4, music.h + 2, BLACK, 0.55);
    drawMusicNote(fb, ICONS.music.x, ICONS.music.y, this.game.settings.musicLevel);
    drawSpeaker(fb, ICONS.sound.x, ICONS.sound.y, this.game.settings.sound);
    this.drawStatus(fb);
    if (this.padShowing) drawTouchpad(fb, new Set(this.pad.values()));
    if (this.dialog) this.drawDialog(fb, this.dialog);
    if (this.encounter) drawFlashes(fb, this.clock - this.encounter.at);
    const fading = (this.clock - this.fadeInAt) / FADE_IN_SECONDS;
    if (fading < 1) tintRect(fb, 0, 0, fb.width, fb.height, BLACK, 1 - fading);
    if (this.leavingAt !== null)
      tintRect(fb, 0, 0, fb.width, fb.height, BLACK, Math.min(1, (this.clock - this.leavingAt) / SHIFT_FADE_SECONDS));
  }

  /** The Responder's name, HP bar and HP, top left. */
  private drawStatus(fb: Framebuffer): void {
    const x = 2;
    const y = 2;
    const w = 80;
    fillRect(fb, x, y, w, 21, BLACK);
    fillRect(fb, x + 1, y + 1, w - 2, 19, hex("#243040"));
    drawTiny(fb, COMBATANTS[this.responder].name, x + 4, y + 3, PURE_WHITE);
    const ratio = this.hp / this.maxHp;
    const bar = w - 8;
    fillRect(fb, x + 4, y + 10, bar, 3, hex("#58645a"));
    const [light, base] = HP_COLORS[hpLevel(ratio)];
    const filled = Math.max(1, Math.round(ratio * bar));
    fillRect(fb, x + 4, y + 10, filled, 1, light);
    fillRect(fb, x + 4, y + 11, filled, 2, base);
    drawTiny(fb, `HP ${this.hp}/${this.maxHp}`, x + 4, y + 14, hex("#f8b030"));
  }

  /** Where a thing's top-left is in map pixels: an Opponent mid-step is still sliding in from the tile it left. */
  private pixelsOf(o: OfficeObject): { x: number; y: number } {
    const step = this.motion.get(o)?.step;
    const back = step ? (1 - step.progress) * TILE : 0;
    const [dx, dy] = step ? DELTA[step.dir] : [0, 0];
    return { x: o.x * TILE - dx * back, y: o.y * TILE - dy * back };
  }

  private drawFoe(
    fb: Framebuffer,
    o: OfficeObject,
    dir: Dir,
    stepping: boolean,
    x: number,
    y: number,
    t: number,
    options: BlitOptions = {},
  ): void {
    const sheet = this.game.sheets.office_foes;
    const name = foeFrame(o.foe ?? "", dir, stepping, t);
    blit(fb, frame(sheet, name), x + 8 - sheet.anchor[0], y + TILE - sheet.anchor[1], {
      flip: dir === "right",
      ...options,
    });
  }

  private drawThing(fb: Framebuffer, o: OfficeObject, x: number, y: number, t: number): void {
    if (o.kind === "opponent") {
      const m = this.motion.get(o);
      const blink = m?.blink ?? null;
      // a blink: dithered, gone for the last 0.1 s before it moves, dithered again for its first 0.2 s back
      if (blink !== null && blink >= BLINK_HALF - 0.1 && blink < BLINK_HALF) return;
      const dither = blink !== null && blink < 2 * BLINK_HALF - 0.1;
      const stepping = !!m?.step && m.step.progress < 0.5;
      this.drawFoe(fb, o, o.facing ?? "down", stepping, x, y, t, dither ? { checker: true } : {});
      return;
    }
    if (o.kind !== "npc") {
      drawObject(fb, o, x, y, t);
      return;
    }
    const sheet = this.game.sheets.coworkers;
    const name = o.variant ?? "";
    const dir = this.dialog?.npc?.thing === o ? this.dialog.npc.dir : null;
    // facing the player overrides the NPC's own mirroring: the talking frames are picked for the exact side
    const talk = dir && talkFrame(name, dir);
    blit(fb, frame(sheet, talk ? talk.name : npcFrame(name, t)), x + 8 - sheet.anchor[0], y + TILE - sheet.anchor[1], {
      flip: talk ? talk.flip : o.flip,
    });
  }

  private drawPlayer(fb: Framebuffer, x: number, y: number): void {
    const sheet = this.game.sheets[`${this.responder}_walk`];
    blit(fb, frame(sheet, this.playerFrame()), x + 8 - sheet.anchor[0], y + TILE - sheet.anchor[1], {
      flip: this.facing === "right",
    });
  }

  private drawDialog(fb: Framebuffer, d: Dialog): void {
    drawBox(fb, BOX.x, BOX.y, BOX.w, BOX.h, PROMPT_BOX);
    let left = Math.floor(d.typed);
    let end = { x: BOX.x + 10, y: LINE_YS[0] ?? 0 };
    (d.pages[d.page] ?? []).forEach((line, i) => {
      const shown = line.slice(0, Math.max(0, left));
      left -= line.length;
      const y = LINE_YS[i] ?? 0;
      drawText(fb, shown, BOX.x + 10, y, DARK_TEXT, TEXT_SHADOW);
      if (shown.length || i === 0) end = { x: BOX.x + 10 + textWidth(shown), y };
    });
    const length = d.pages[d.page]?.join("").length ?? 0;
    if (d.typed >= length && (this.clock - d.finishedAt) % 0.8 < 0.5) {
      drawText(fb, "▼", end.x + CHAR_WIDTH / 2, end.y, MORE, TEXT_SHADOW);
    }
  }
}

/** Gen 3's wild encounter: the screen flashes white twice, then fades to black. */
function drawFlashes(fb: Framebuffer, s: number): void {
  if (s < 0.4) {
    if (Math.floor(s / 0.1) % 2 === 0) tintRect(fb, 0, 0, fb.width, fb.height, PURE_WHITE, 0.8);
    return;
  }
  tintRect(fb, 0, 0, fb.width, fb.height, BLACK, Math.min(1, (s - 0.4) / (ENCOUNTER_SECONDS - 0.45)));
}

/** An NPC's idle: the dev types in bursts, the security engineer blinks, the intern sips. */
export function npcFrame(name: string, t: number): string {
  if (name === "dev") return t % 3 < 1.2 && Math.floor(t / 0.15) % 2 === 1 ? "dev-type" : "dev";
  if (name === "sec") return t % 3.5 < 0.15 ? "sec-blink" : "sec";
  if (name === "intern") return t % 4.5 < 0.8 ? "intern-sip" : "intern";
  return name;
}

/** An Opponent's frame: down is the plain name, right mirrors left; the first half of a step has its own. */
export function foeFrame(id: string, dir: Dir, stepping: boolean, t: number): string {
  const side = dir === "right" ? "left" : dir;
  if (stepping) return `${id}-${side}-step`;
  const base = side === "down" ? id : `${id}-${side}`;
  return Math.floor(t / 0.4) % 2 ? `${base}-2` : base;
}

/** The security engineer and the intern turn to the player while they talk (the developer never looks up). */
export function talkFrame(name: string, dir: Dir): { name: string; flip: boolean } | null {
  const flip = dir === "right";
  if (name === "sec") return { name: dir === "down" ? "sec" : dir === "up" ? "sec-up" : "sec-left", flip };
  if (name === "intern") return { name: dir === "up" || dir === "down" ? `intern-${dir}` : "intern", flip };
  return null;
}

/** A Gen 3 emotion bubble: white with a black rim, a red "!" and a tail. */
function drawBubble(fb: Framebuffer, x: number, y: number): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  fillRect(fb, rx + 1, ry, 7, 1, BLACK);
  fillRect(fb, rx + 1, ry + 8, 7, 1, BLACK);
  fillRect(fb, rx, ry + 1, 1, 7, BLACK);
  fillRect(fb, rx + 8, ry + 1, 1, 7, BLACK);
  fillRect(fb, rx + 1, ry + 1, 7, 7, PURE_WHITE);
  fillRect(fb, rx + 3, ry + 9, 3, 1, BLACK);
  fillRect(fb, rx + 4, ry + 9, 1, 1, PURE_WHITE);
  fillRect(fb, rx + 4, ry + 10, 1, 1, BLACK);
  fillRect(fb, rx + 4, ry + 2, 1, 3, BUBBLE_RED);
  fillRect(fb, rx + 4, ry + 6, 1, 1, BUBBLE_RED);
}
