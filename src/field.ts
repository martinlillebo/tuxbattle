/** The battlefield: Arena, platforms, Combatants, status boxes, floating text and the Outcome banner. */

import { ALARM_PERIOD, ALARM_TINT, ARENAS, type Arena, FIELD_HEIGHT, FIELD_WIDTH, type Moment } from "./arenas";
import {
  drawBox,
  drawHpBar,
  drawMenuIcon,
  drawMusicNote,
  drawSpeaker,
  drawStatusBox,
  drawUptimeBar,
  hpLevel,
  ICON_SIZE,
  STATUS_BOX,
  TAIL,
} from "./chrome";
import type { CombatantId } from "./content";
import { blit, drawName, drawText, drawTiny, fillRect, hex, rotated, textWidth, tintRect, tinyWidth } from "./draw";
import { Effects } from "./effects";
import type { Finale } from "./finales";
import { type Color, type Framebuffer, WIDTH } from "./framebuffer";
import type { Rect } from "./input";
import {
  chevrons,
  coin,
  confusion,
  DULL,
  dullAmount,
  gear,
  glint,
  headTop,
  question,
  sag,
  scopeNote,
  shimmering,
} from "./marks";
import type { Combatant, Side } from "./model";
import { BLACK, DARK_TEXT, PANEL_FILL, SILHOUETTE, TEXT } from "./palette";
import type { Prop } from "./props";
import { frame, type Sheet, type Sheets, sheetFor } from "./sprites";
import { statusTags } from "./text";

export interface ActorView {
  sheet: Sheet;
  /** Where its anchor (the middle of its feet) stands at rest. */
  home: { x: number; y: number };
  /** Animation offsets from home. */
  dx: number;
  dy: number;
  visible: boolean;
  /** Draw every pixel in this colour: a hit flash, or the intro's silhouette. */
  solid?: Color;
  /** Move its colours towards this one by `tintAmount`. */
  tint?: Color;
  tintAmount: number;
  /** Pixels sunk into the ground (fainting). */
  sink: number;
  /** Turned this many radians about its anchor, clockwise on screen (a leap). */
  tilt?: number;
  /** The Automation's gear beside it, swollen and spun on while its tick plays; otherwise it ticks with the idle clock. */
  gear?: { scale: number; t: number };
  /** The Cryptominer's coin, shown while a Cryptominer's Event plays (it popping in, or spinning fast) whatever the snapshot says: `size` 0 to 1, `t` the spin clock. */
  miner?: { size: number; t: number };
  /** A frame an animation holds instead of the idle one (its Mood's variant where the sheet has one), such as the SysAdmin's `sip1`. */
  pose?: string;
  /** Faded copies drawn behind it, offset from it (a rewind's ghost frames). */
  ghosts?: ActorGhost[];
}

export interface ActorGhost {
  dx: number;
  dy: number;
  tint: Color;
  tintAmount: number;
  checker?: boolean;
}

export interface BoxView {
  visible: boolean;
  /** Slide offset while it comes in. */
  dx: number;
  /** The HP the bar shows, which drains smoothly towards the snapshot's. */
  hp: number;
}

export interface Floater {
  text: string;
  x: number;
  y: number;
  color: Color;
  age: number;
}

export interface Banner {
  title: string;
  subtitle: string;
  color: Color;
  over: Side;
}

/** Each Combatant's idle animation: the pose (frame name without the Mood) and the bob at idle time `t`. */
type Idle = (t: number, worried: boolean) => { pose: string; bob: number };
const withBlink = (pose: string, blink: boolean) => [pose, blink && "blink"].filter(Boolean).join("-") || "rest";
/** Seconds between the SysAdmin's typing bursts, repeating: irregular, 4–7 s apart. */
const TYPING_GAPS = [4.6, 6.3, 4.1, 5.5, 6.9, 4.8];
const TYPING_CYCLE = TYPING_GAPS.reduce((a, b) => a + b, 0);
const TYPING_SECONDS = 1;
/** The typing pose (1 or 2, alternating) at idle time `t`, or 0 between bursts. */
function typingAt(t: number): number {
  let since = t % TYPING_CYCLE;
  for (const gap of TYPING_GAPS) {
    if (since < gap) return since < TYPING_SECONDS ? (Math.floor(since / 0.12) % 2) + 1 : 0;
    since -= gap;
  }
  return 0;
}
/** Every Combatant has one: a new Combatant without an idle fails to compile. */
const IDLES: Record<CombatantId, Idle> = {
  tux: (t, worried) => {
    const flap = !worried && (t % 6.7 < 0.2 || (t % 6.7 >= 0.4 && t % 6.7 < 0.6));
    const pose = [t % 4.3 < 0.15 && "blink", flap && "flap"].filter(Boolean).join("-") || "rest";
    return { pose, bob: t % 1.2 < 0.6 ? -1 : 0 };
  },
  // seated at a desk, so no bob: the mug steams all the time, and he types in bursts at irregular times
  sysadmin: (t) => {
    const steam = Math.floor(t / 0.4) % 3;
    const typing = typingAt(t);
    const pose = [typing && `type${typing}`, steam && `steam${steam}`].filter(Boolean).join("-") || "rest";
    return { pose, bob: 0 };
  },
  // standing at his Kanban board: every few seconds he moves a sticky note one column on, and a new one arrives
  product_owner: (t) => {
    const at = t % 13.5;
    const pose = at < 4.3 ? "rest" : at < 4.7 ? "move1" : at < 8.8 ? "rest2" : at < 9.2 ? "move2" : "rest3";
    return { pose, bob: t % 1.6 < 0.8 ? -1 : 0 };
  },
  bug: (t) => ({
    pose: t % 3.1 < 0.2 ? "blink" : Math.floor(t / 0.3) % 2 ? "wiggle" : "rest",
    bob: (t + 0.4) % 0.9 < 0.45 ? -1 : 0,
  }),
  heisenbug: (t) => ({
    pose: withBlink(t % 2.3 < 0.5 || (t % 2.3 >= 1.1 && t % 2.3 < 1.3) ? "phase" : "", t % 3.4 < 0.2),
    bob: (t + 0.2) % 1.1 < 0.55 ? -1 : 0,
  }),
  fork_bomb: (t) => ({
    pose: withBlink(Math.floor(t / 0.2) % 2 ? "spark" : "", t % 3.7 < 0.15),
    bob: t % 0.6 < 0.3 ? -1 : 0,
  }),
  expired_cert: (t) => ({
    pose: withBlink(Math.floor(t / 0.45) % 2 ? "flutter" : "", t % 4.1 < 0.2),
    bob: t % 1.6 < 0.8 ? -1 : 0,
  }),
  dns: (t) => ({ pose: withBlink(`spin${Math.floor(t / 0.35) % 4}`, t % 4.7 < 0.2), bob: t % 1.4 < 0.7 ? -1 : 0 }),
  // the HDD light flickers in uneven bursts and the side fan turns
  unpatched_server: (t) => ({
    pose: withBlink(
      [0.1, 0.25, 0.6, 0.75, 0.85].some((at) => Math.abs((t % 1.3) - at) < 0.05) ? "hdd" : "",
      t % 4.3 < 0.2,
    ),
    bob: t % 1.8 < 0.9 ? -1 : 0,
  }),
};

export type Mood = "" | "worried" | "gloat";

/** A Combatant's frame name and bob at idle time `t`, in a Mood. */
export function idlePose(id: CombatantId, t: number, mood: Mood = ""): { name: string; bob: number } {
  const { pose, bob } = IDLES[id](t, mood === "worried");
  return { name: mood ? `${mood}-${pose}` : pose, bob };
}

const ICONS_BOTTOM = 2 + ICON_SIZE.h;
/** Room a tilted sprite gets around its sheet: a 64-pixel sheet turned 0.2 radians swings about 13 pixels. */
const TILT_MARGIN = 14;
const BOX_WIDTH = 112;
/** The space between words of a name in a status box, narrower than monogram's so EXPIRED CERT clears its Level. */
const NAME_SPACE = 4;
const BOXES: Record<Side, { x: number; y: number; h: number; tail: "left" | "right" }> = {
  OPPONENT: { x: 4, y: 6, h: 36, tail: "right" },
  RESPONDER: { x: 124, y: 68, h: 40, tail: "left" },
};
const PLATFORMS: Record<Side, { x: number; y: number; rx: number; ry: number }> = {
  OPPONENT: { x: 176, y: 62, rx: 46, ry: 9 },
  RESPONDER: { x: 64, y: 106, rx: 56, ry: 10 },
};
const NAME = DARK_TEXT;
const NAME_SHADOW = hex("#d0d0b8");
/** Lowest a `?` may start: its outline stays below the Opponent's status box (Responder) or the icons (Opponent). */
const RESPONDER_QUESTION_MIN = BOXES.OPPONENT.y + BOXES.OPPONENT.h + 2;
const ICON_QUESTION_MIN = ICONS_BOTTOM + 2;
const TAG = hex("#7060a0");
const FLOAT_SECONDS = 0.9;
/** How long an Arena's reaction to a hit (the NOC's spiking graphs) takes to fade. */
const SPIKE_SECONDS = 1.2;
const TOAST_SECONDS = 2;
export const ICONS: Record<"music" | "sound" | "menu", Rect> = {
  music: { x: 184, y: 2, w: ICON_SIZE.w, h: ICON_SIZE.h },
  sound: { x: 199, y: 2, w: ICON_SIZE.w, h: ICON_SIZE.h },
  menu: { x: 214, y: 2, w: 24, h: 8 },
};

export class Field {
  menuLit = false;
  arena: Arena = ARENAS[0] as Arena;
  readonly actors: Record<Side, ActorView>;
  readonly tracker: ActorView;
  readonly boxes: Record<Side, BoxView> = {
    RESPONDER: { visible: false, dx: 0, hp: 0 },
    OPPONENT: { visible: false, dx: 0, hp: 0 },
  };
  /** The Combatants as the latest replayed Event left them. */
  shown: Record<Side, Combatant>;
  /** Platforms' slide offsets during the intro. */
  platformDx: Record<Side, number> = { RESPONDER: 0, OPPONENT: 0 };
  /** Black blinds over the field during the intro: 1 closed, 0 open. */
  blinds = 0;
  /** A white flash over everything (critical hits). */
  flash = 0;
  shake = { x: 0, y: 0 };
  alarm = false;
  /** Weather is switched on: a Setting, like the Arena. */
  weather = false;
  /** 1 the moment a hit lands, fading to 0. */
  spike = 0;
  floaters: Floater[] = [];
  readonly effects = new Effects();
  /** What a Move animation draws over the Combatants, such as git bisect's commits. */
  props: Prop[] = [];
  banner: Banner | null = null;
  /** What a Finale draws over the field: the stamp, the console. */
  finale: Finale | null = null;
  /** A short note about a changed Setting ("Arena: NOC"), shown for a moment. */
  toast: { text: string; age: number } | null = null;
  musicLevel = 0;
  soundOn = true;

  constructor(sheets: Sheets, responder: Combatant, opponent: Combatant) {
    const actor = (sheet: Sheet, side: Side): ActorView => ({
      sheet,
      home: { x: PLATFORMS[side].x, y: PLATFORMS[side].y + 2 },
      dx: 0,
      dy: 0,
      visible: false,
      tintAmount: 0,
      sink: 0,
    });
    this.actors = {
      RESPONDER: actor(sheetFor(sheets, responder.id), "RESPONDER"),
      OPPONENT: actor(sheetFor(sheets, opponent.id), "OPPONENT"),
    };
    this.tracker = { ...actor(sheets.tracker, "OPPONENT"), home: { x: 176, y: 62 } };
    this.shown = { RESPONDER: responder, OPPONENT: opponent };
    this.boxes.RESPONDER.hp = responder.hp;
    this.boxes.OPPONENT.hp = opponent.hp;
  }

  /** Where a side's sprite is drawn now, as a rectangle. */
  bounds(side: Side): Rect {
    const a = this.actors[side];
    return {
      x: Math.round(a.home.x + a.dx - a.sheet.anchor[0]),
      y: Math.round(a.home.y + a.dy - a.sheet.anchor[1]),
      w: a.sheet.width,
      h: a.sheet.height,
    };
  }

  /** The middle of the Automation's gear: low beside the sprite whose top left is (x, y), on the side facing the other Combatant. */
  gearSpot(side: Side, x = this.bounds(side).x, y = this.bounds(side).y): { x: number; y: number } {
    const r = this.bounds(side);
    const facing = side === "RESPONDER" ? 1 : -1;
    return { x: x + r.w / 2 + facing * (r.w / 2 + 5), y: y + r.h * 0.8 };
  }

  /** The middle of the Cryptominer's coin: beside the sprite whose top left is (x, y), facing the other Combatant, between the Out of scope note above and the gear below. */
  minerSpot(side: Side, x = this.bounds(side).x, y = this.bounds(side).y): { x: number; y: number } {
    const r = this.bounds(side);
    const facing = side === "RESPONDER" ? 1 : -1;
    return { x: x + r.w / 2 + facing * (r.w / 2 + 5), y: y + r.h * 0.63 };
  }

  /** The frame for an idle time `t`, in the side's Mood: the Opponent gloats while the Responder's bar is red. */
  private pose(side: Side, t: number): { name: string; bob: number } {
    const low = (s: Side) => hpLevel(this.boxes[s].hp / this.shown[s].maxHp) === "low";
    const mood = low(side) ? "worried" : side === "OPPONENT" && low("RESPONDER") ? "gloat" : "";
    const held = this.actors[side].pose;
    if (held) return { name: mood ? `${mood}-${held}` : held, bob: 0 };
    return idlePose(this.shown[side].id, t, mood);
  }

  /** What the Arena reacts to at idle time `t`. */
  moment(t: number): Moment {
    const pulse = this.alarm && (this.banner !== null || t % ALARM_PERIOD < ALARM_PERIOD / 2);
    const low = hpLevel(this.boxes.RESPONDER.hp / this.shown.RESPONDER.maxHp) === "low";
    return { t, alarm: pulse, low, spike: this.spike, weather: this.weather };
  }

  draw(fb: Framebuffer, t: number, frozen: boolean): void {
    const moment = this.moment(t);
    const pulse = moment.alarm;
    this.arena.draw(fb, moment);
    for (const side of ["OPPONENT", "RESPONDER"] as const) {
      const p = PLATFORMS[side];
      this.arena.platform(fb, p.x + this.platformDx[side], p.y, p.rx, p.ry, side);
    }
    this.drawActor(fb, "OPPONENT", t, frozen);
    this.drawActor(fb, "RESPONDER", t, frozen);
    if (this.tracker.visible) {
      const a = this.tracker;
      blit(fb, frame(a.sheet, "rest"), a.home.x + a.dx - a.sheet.anchor[0], a.home.y + a.dy - a.sheet.anchor[1]);
    }
    this.arena.front?.(fb, moment);
    for (const prop of this.props) prop(fb);
    this.effects.draw(fb);
    if (pulse) tintRect(fb, 0, 0, FIELD_WIDTH, FIELD_HEIGHT, ALARM_TINT, this.banner ? 0.28 : 0.18);
    for (const side of ["OPPONENT", "RESPONDER"] as const) this.drawStatus(fb, side);
    for (const f of this.floaters) {
      const rise = Math.min(1, f.age / 0.3) * 8;
      const x = Math.round(f.x - tinyWidth(f.text) / 2);
      drawTiny(fb, f.text, x, Math.round(f.y - rise), f.color, SILHOUETTE);
    }
    if (this.banner) this.drawBanner(fb, this.banner);
    this.finale?.draw(fb, t);
    if (this.toast) this.drawToast(fb, this.toast.text);
    this.drawIcons(fb);
    if (this.blinds > 0) {
      const half = Math.round((FIELD_HEIGHT / 2) * this.blinds);
      fillRect(fb, 0, 0, WIDTH, half, 0xff000000);
      fillRect(fb, 0, FIELD_HEIGHT - half, WIDTH, half, 0xff000000);
    }
  }

  private drawActor(fb: Framebuffer, side: Side, t: number, frozen: boolean): void {
    const a = this.actors[side];
    if (!a.visible) return;
    const { name, bob } = this.pose(side, t);
    const r = this.bounds(side);
    const pic = frame(a.sheet, frozen ? "rest" : name);
    const c = this.shown[side];
    const x = r.x;
    const y = r.y + (frozen ? 0 : bob) + a.sink;
    const marked = a.sink === 0;
    const overlay = marked && a.solid === undefined;
    const dots = (list: { x: number; y: number; color: Color }[]) => {
      for (const d of list) fb.set(d.x, d.y, d.color);
    };
    const orbit =
      overlay && c.confusedTurns > 0
        ? confusion(
            x + r.w / 2,
            y + headTop(pic),
            r.w,
            t,
            side === "RESPONDER" ? RESPONDER_QUESTION_MIN : ICON_QUESTION_MIN,
          )
        : [];
    const drawOrbit = (front: boolean) => {
      for (const o of orbit) if (o.front === front) dots(question(o.x, o.y, o.color));
    };
    if (marked) dots(sag(pic, x, y, c.stages.defense));
    drawOrbit(false);
    const tilted = a.tilt ? rotated(pic, a.tilt, a.sheet.anchor[0], a.sheet.anchor[1], TILT_MARGIN) : pic;
    const margin = a.tilt ? TILT_MARGIN : 0;
    for (const g of a.ghosts ?? []) {
      blit(fb, tilted, x - margin + g.dx, y - margin + g.dy, {
        tint: g.tint,
        tintAmount: g.tintAmount,
        checker: g.checker,
      });
    }
    blit(fb, tilted, x - margin, y - margin, {
      solid: a.solid,
      tint: a.tint,
      tintAmount: a.tintAmount,
      fade: DULL,
      fadeAmount: dullAmount(c.stages.attack),
      checker: overlay && c.stages.evasion > 0 && shimmering(t),
      clipBottom: a.sheet.height - a.sink + margin,
    });
    drawOrbit(true);
    if (!overlay) return;
    const facing = side === "RESPONDER" ? 1 : -1;
    if (c.stages.attack > 0) dots(chevrons(x + r.w / 2 - facing * (r.w / 2 + 5), y + r.h * 0.6, r.h * 0.4, t));
    if (c.stages.defense > 0) dots(glint(x + r.w / 2 + facing * r.w * 0.22, y + r.h * 0.3, t));
    if (c.automation > 0) {
      const g = this.gearSpot(side, x, y);
      dots(gear(g.x, g.y, a.gear?.t ?? t, a.gear?.scale ?? 1));
    }
    if (c.miner > 0 || a.miner) {
      const m = this.minerSpot(side, x, y);
      dots(coin(m.x, m.y, a.miner?.t ?? t, a.miner?.size ?? 1));
    }
    if (c.outOfScope) dots(scopeNote(x + r.w / 2 + facing * (r.w / 2 + 5), y + r.h * 0.45, t));
  }

  private drawStatus(fb: Framebuffer, side: Side): void {
    const view = this.boxes[side];
    if (!view.visible) return;
    const c = this.shown[side];
    const b = BOXES[side];
    const x = Math.round(b.x + view.dx);
    drawStatusBox(fb, x, b.y, BOX_WIDTH, b.h, b.tail);
    const nameRoom = BOX_WIDTH - 7 - textWidth(c.level) - 4 - 6;
    drawName(fb, c.name.toUpperCase(), x + 6, b.y + 5, nameRoom, NAME, NAME_SHADOW, NAME_SPACE);
    drawText(fb, c.level, x + BOX_WIDTH - 7 - textWidth(c.level), b.y + 5, NAME, NAME_SHADOW);
    drawHpBar(fb, x + BOX_WIDTH - 7 - 80, b.y + 16, 64, Math.max(0, view.hp) / c.maxHp);
    const numbers = `${Math.max(0, Math.round(view.hp))}/${c.maxHp}`;
    drawText(fb, numbers, x + BOX_WIDTH - 7 - textWidth(numbers), b.y + 25, NAME, NAME_SHADOW);
    drawTiny(fb, statusTags(c, 12), x + 7, b.y + 27, TAG);
    if (side === "RESPONDER") drawUptimeBar(fb, x + BOX_WIDTH - 7 - 64, b.y + 35, 64);
  }

  /** The Outcome banner, over the side it's about, in the strip between the two status boxes. */
  private drawBanner(fb: Framebuffer, banner: Banner): void {
    const w = Math.max(textWidth(banner.title), textWidth(banner.subtitle)) + 16;
    const h = 26;
    const center = PLATFORMS[banner.over].x;
    const x = Math.max(2, Math.min(WIDTH - w - 2, Math.round(center - w / 2)));
    const y = BOXES.OPPONENT.y + BOXES.OPPONENT.h;
    drawBox(fb, x, y, w, h, { ...STATUS_BOX, fill: PANEL_FILL }, 1);
    drawText(fb, banner.title, x + (w - textWidth(banner.title)) / 2, y + 4, banner.color, BLACK);
    drawText(fb, banner.subtitle, x + (w - textWidth(banner.subtitle)) / 2, y + 15, TEXT, BLACK);
  }

  /** A toast: a small dark box centred on the field, just below the Opponent's status box. */
  private drawToast(fb: Framebuffer, text: string): void {
    const w = textWidth(text) + 10;
    const x = Math.round((WIDTH - w) / 2);
    const y = BOXES.OPPONENT.y + BOXES.OPPONENT.h + 2;
    drawBox(fb, x, y, w, 13, { ...STATUS_BOX, fill: PANEL_FILL }, 1);
    drawText(fb, text, x + 5, y + 2, TEXT, BLACK);
  }

  private drawIcons(fb: Framebuffer): void {
    drawMusicNote(fb, ICONS.music.x, ICONS.music.y, this.musicLevel);
    drawSpeaker(fb, ICONS.sound.x, ICONS.sound.y, this.soundOn);
    drawMenuIcon(fb, ICONS.menu.x, ICONS.menu.y, this.menuLit);
  }

  /** Float text over a side, on the edge facing the other side. */
  float(side: Side, text: string, color: Color): void {
    const r = this.bounds(side);
    const x = side === "OPPONENT" ? r.x - 6 : r.x + r.w + 4;
    this.floaters.push({ text, x, y: r.y + r.h * 0.35, color, age: 0 });
  }

  /** Show a toast for a moment, replacing any earlier one. */
  say(text: string): void {
    this.toast = { text, age: 0 };
  }

  /** Advance the idle clock `t` by `dt` and update; returns the sound the Arena cues across that step. */
  advance(t: number, dt: number): string | undefined {
    const before = this.moment(t);
    this.update(dt);
    return this.arena.cue?.(before, this.moment(t + dt));
  }

  update(dt: number): void {
    this.spike = Math.max(0, this.spike - dt / SPIKE_SECONDS);
    this.effects.update(dt);
    if (this.toast) {
      this.toast.age += dt;
      if (this.toast.age >= TOAST_SECONDS) this.toast = null;
    }
    for (const f of this.floaters) f.age += dt;
    this.floaters = this.floaters.filter((f) => f.age < FLOAT_SECONDS);
  }
}

export { BOX_WIDTH, BOXES, PLATFORMS, TAIL };
