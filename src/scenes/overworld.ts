/**
 * The overworld experiment (`?overworld`): the Responder walks around an open office, Gen 3 style, and reads
 * what's there. Tile-based steps, a following camera, and a dialog box.
 */

import { drawBox, PROMPT_BOX } from "../chrome";
import { COMBATANTS, type OpponentId, type ResponderId } from "../content";
import { blit, CHAR_WIDTH, drawText, fillRect, hex, textWidth, tintRect, wrap } from "../draw";
import { type Framebuffer, HEIGHT, WIDTH } from "../framebuffer";
import type { Game, Scene } from "../game";
import type { Command, Input, Pointer } from "../input";
import type { Outcome } from "../model";
import { lookAt, MAP_H, MAP_W, type OfficeObject, placeFoes, START, solid, tileAt } from "../overworld/office";
import { drawObject, drawTile, TILE } from "../overworld/tiles";
import { BLACK, DARK_TEXT, PURE_WHITE } from "../palette";
import type { Random } from "../rng";
import { HOLD_PAUSE } from "../settings";
import { frame } from "../sprites";

export type Dir = "up" | "down" | "left" | "right";
const DIRS: readonly Dir[] = ["up", "down", "left", "right"];
const DELTA: Record<Dir, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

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

/** The player is drawn at this tile of the 15×10-tile screen, unless the map's edge stops the camera. */
const VIEW_X = 7;
const VIEW_Y = 4;

const BOX = { x: 2, y: 116, w: 236, h: 42 };
const COLUMNS = Math.floor((BOX.w - 20) / CHAR_WIDTH);
const LINE_YS = [124, 140];
const TEXT_SHADOW = hex("#d0d0c8");
const MORE = hex("#ff7a6a");

interface Dialog {
  pages: string[][];
  page: number;
  typed: number;
  finishedAt: number;
  /** The Opponent whose lines these are: the Battle starts when they close. */
  foe?: OfficeObject;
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
  /** The tile a tap asked to walk to. */
  target: { x: number; y: number } | null = null;
  /** When the office last came back from a Battle, for the fade in. */
  fadeInAt = Number.NEGATIVE_INFINITY;
  /** The direction pressed last, which wins while several are held. */
  private lastDir: Dir | null = null;
  /** Whether a step just ended, so a new direction walks on without turning first. */
  private walking = false;

  constructor(
    private readonly game: Game,
    readonly responder: ResponderId,
    rng: Random,
  ) {
    this.objects = placeFoes(rng);
  }

  update(dt: number): void {
    this.clock += dt;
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
    let left = dt;
    while (left > 0) {
      if (this.moving) {
        const seconds = this.bumping ? BUMP_SECONDS : this.running ? RUN_SECONDS : WALK_SECONDS;
        const used = Math.min(left, (1 - this.progress) * seconds);
        this.progress += used / seconds;
        left -= used;
        if (this.progress < 1 - 1e-9) return;
        this.finishStep();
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
    this.game.click();
    this.say(thing.says, thing.foe ? thing : undefined);
  }

  private say(texts: readonly string[], foe?: OfficeObject): void {
    const pages = texts.flatMap((text) => {
      const wrapped = wrap(text, COLUMNS);
      const chunks: string[][] = [];
      for (let i = 0; i < wrapped.length; i += 2) chunks.push(wrapped.slice(i, i + 2));
      return chunks;
    });
    this.dialog = { pages, page: 0, typed: 0, finishedAt: 0, ...(foe ? { foe } : {}) };
  }

  /** Back from a Battle against the Opponent last met: a fixed or filed one is gone; losing reboots at the start. */
  afterBattle(foe: OpponentId, outcome: Outcome | null): void {
    this.standStill();
    this.fadeInAt = this.clock;
    if (outcome === "won" || outcome === "caught") {
      const index = this.objects.findIndex((o) => o.foe === foe);
      if (index >= 0) this.objects.splice(index, 1);
    }
    if (outcome === "lost") {
      this.x = START.x;
      this.y = START.y;
      this.facing = "up";
    }
    if (outcome) this.say([AFTERMATH[outcome].replace("{foe}", COMBATANTS[foe].name.toUpperCase())]);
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
    } else {
      this.dialog = null;
      if (d.foe) this.encounter = { foe: d.foe, at: this.clock };
    }
  }

  input(input: Input): void {
    if ("pointer" in input) {
      this.pointer(input.pointer);
      return;
    }
    const c: Command = input.command;
    if (this.encounter) return;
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

  private pointer({ kind, x, y }: Pointer): void {
    if (kind === "hover" || this.encounter) return;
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
    const things: { base: number; draw: () => void }[] = this.objects.map((o) => ({
      base: (o.y + 1) * TILE + (o.kind === "npc" || o.kind === "opponent" ? 0.5 : 0),
      draw: () => this.drawThing(fb, o, o.x * TILE - cam.x, o.y * TILE - cam.y, t),
    }));
    things.push({ base: p.y + TILE + 0.25, draw: () => this.drawPlayer(fb, p.x - cam.x, p.y - cam.y) });
    things.sort((a, b) => a.base - b.base);
    for (const thing of things) thing.draw();

    if (this.dialog) this.drawDialog(fb, this.dialog);
    if (this.encounter) drawFlashes(fb, this.clock - this.encounter.at);
    const fading = (this.clock - this.fadeInAt) / FADE_IN_SECONDS;
    if (fading < 1) tintRect(fb, 0, 0, fb.width, fb.height, BLACK, 1 - fading);
  }

  private drawThing(fb: Framebuffer, o: OfficeObject, x: number, y: number, t: number): void {
    if (o.kind === "opponent") {
      const sheet = this.game.sheets.office_foes;
      const name = Math.floor(t / 0.4) % 2 ? `${o.foe}-2` : (o.foe ?? "");
      blit(fb, frame(sheet, name), x + 8 - sheet.anchor[0], y + TILE - sheet.anchor[1]);
      return;
    }
    if (o.kind !== "npc") {
      drawObject(fb, o, x, y, t);
      return;
    }
    const sheet = this.game.sheets.coworkers;
    const name = o.variant ?? "";
    blit(fb, frame(sheet, npcFrame(name, t)), x + 8 - sheet.anchor[0], y + TILE - sheet.anchor[1], { flip: o.flip });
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
