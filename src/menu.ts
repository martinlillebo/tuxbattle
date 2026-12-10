/** The bottom panel, Gen 3 style: battle text typed into a dialog box, the Action buttons, and the lists. */

import { BUTTONS, type ButtonStyle, buttonFace, DIALOG_BOX, drawBox, drawButton, MENU_BOX, PROMPT_BOX } from "./chrome";
import { CHAR_WIDTH, drawName, drawText, hex, textWidth, wrap } from "./draw";
import { type Color, type Framebuffer, WIDTH } from "./framebuffer";
import { contains, type Rect } from "./input";
import { DARK_TEXT, WHITE } from "./palette";

export const PANEL_Y = 112;
export const PANEL_HEIGHT = 48;
/** Characters per line of battle text. */
export const COLUMNS = 36;
const LINES_PER_PAGE = 3;
const LINE_YS = [118, 131, 144];
const TEXT_X = 10;
export const CHARS_PER_SECOND = 90;
const MORE_PERIOD = 0.8;
const MORE_SHOWN = 0.5;
export const NUDGE_PERIOD = 0.8;
export const NUDGE_AT = 0.55;

export const TEXT_SHADOW = hex("#18303c");
const DARK_SHADOW = hex("#d0d0c8");
const DISABLED = hex("#b8b8b8");
const MORE = hex("#ff7a6a");
export const INFO = hex("#ffe08a");
export const FLAVOR = hex("#9fd0e8");

/** One line of battle text and its colour. */
export interface Line {
  text: string;
  color: Color;
}

export interface Entry {
  label: string;
  enabled: boolean;
  /** Shown in the panel while highlighted; " · " separates its parts, which go on lines of their own. */
  info: string;
  flavor?: string;
}

export interface Action {
  label: string;
  style: ButtonStyle;
}

export const ACTIONS: readonly Action[] = [
  { label: "FIGHT", style: BUTTONS.fight },
  { label: "BAG", style: BUTTONS.bag },
  { label: "PARTY", style: BUTTONS.party },
  { label: "RUN", style: BUTTONS.run },
];

const PANEL: Rect = { x: 0, y: PANEL_Y, w: WIDTH, h: PANEL_HEIGHT };
const BUTTON_RECTS: Rect[] = [0, 1, 2, 3].map((i) => ({
  x: 122 + (i % 2) * 59,
  y: 115 + Math.floor(i / 2) * 22,
  w: 56,
  h: 20,
}));
/** The longest entry a list fits: "systemctl restart". */
export const LIST_CHARS = 17;
/** Lists sit in the panel's right part, wide enough for LIST_CHARS; the info box fills the rest. */
const LIST_W = 8 + 10 + LIST_CHARS * CHAR_WIDTH + 4;
const LIST_BOX: Rect = { x: WIDTH - LIST_W, y: PANEL_Y, w: LIST_W, h: PANEL_HEIGHT };
/** The teal box beside an open list, with the highlighted entry's info and the list's button. */
export const INFO_BOX: Rect = { x: 0, y: PANEL_Y, w: WIDTH - LIST_W, h: PANEL_HEIGHT };
const ENTRY_RECTS: Rect[] = [0, 1, 2, 3].map((i) => ({ x: LIST_BOX.x + 4, y: 114 + i * 10, w: LIST_W - 8, h: 10 }));

/** The YES / NO box above the panel's right end, clear of the icons. */
const YES_NO_BOX: Rect = { x: WIDTH - 52, y: PANEL_Y - 30, w: 52, h: 30 };
const YES_NO_RECTS: Rect[] = [0, 1].map((i) => ({
  x: YES_NO_BOX.x + 4,
  y: YES_NO_BOX.y + 5 + i * 10,
  w: YES_NO_BOX.w - 8,
  h: 10,
}));
const YES_NO_LABELS = ["YES", "NO"];

/** The row of the YES / NO box a point is on, or -1. */
export function yesNoHit(x: number, y: number): number {
  return YES_NO_RECTS.findIndex((r) => contains(r, x, y));
}

export function drawYesNo(fb: Framebuffer, cursor: number, nudged: boolean): void {
  drawBox(fb, YES_NO_BOX.x, YES_NO_BOX.y, YES_NO_BOX.w, YES_NO_BOX.h, PROMPT_BOX);
  YES_NO_RECTS.forEach((r, i) => {
    const y = r.y + 2;
    if (i === cursor) drawText(fb, "▶", r.x + 2 + (nudged ? 1 : 0), y, DARK_TEXT, DARK_SHADOW);
    drawText(fb, YES_NO_LABELS[i] ?? "", r.x + 10, y, DARK_TEXT, DARK_SHADOW);
  });
}

/** A small pill button with a label, e.g. USE in a list's info box. */
export function drawPill(fb: Framebuffer, r: Rect, label: string, style: ButtonStyle = BUTTONS.fight): void {
  drawButton(fb, r.x, r.y, r.w, r.h, style, false, false);
  drawText(
    fb,
    label,
    r.x + (r.w - textWidth(label)) / 2,
    r.y + Math.floor((r.h - 7) / 2) + 1,
    hex("#282828"),
    style.fill,
  );
}

/** The pill in a list's info box, bottom-right. */
export function infoButtonRect(label: string, box: Rect): Rect {
  const w = textWidth(label) + 10;
  return { x: box.x + box.w - w - 4, y: box.y + box.h - 17, w, h: 13 };
}

/** A pill's touch target: the drawn pill plus 3 px on every side. */
export function padded(r: Rect): Rect {
  return { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 };
}

export type Mode = "message" | "actions" | "list";

export class Menu {
  mode: Mode = "message";
  clock = 0;

  // ---- battle text ----
  /** The page being typed: up to three lines. */
  private page: Line[] = [];
  /** Characters of the page shown so far. */
  typed = 0;
  /** The time the page finished typing, for the ▼ blink. */
  private finishedAt = 0;
  /** Whether the ▼ shows: the page is typed and waits for the player. */
  waiting = false;

  // ---- choosing ----
  entries: Entry[] = [];
  cursor = 0;
  private cursorAt = 0;
  /** The Action button shown pushed in. */
  pressed: number | null = null;
  /** The Responder the Actions prompt asks about. */
  private asking = "";
  /** A one-off remark replacing the info line ("It won't have any effect."). */
  note = "";
  /** The label of the pill button in the info box while a list is open. */
  buttonLabel = "USE";

  /** Battle text split into pages of three lines: each line wrapped, keeping its colour. */
  static pages(lines: readonly Line[]): Line[][] {
    const wrapped = lines.flatMap((line) => wrap(line.text, COLUMNS).map((text) => ({ text, color: line.color })));
    const pages: Line[][] = [];
    for (let i = 0; i < wrapped.length; i += LINES_PER_PAGE) pages.push(wrapped.slice(i, i + LINES_PER_PAGE));
    return pages.length ? pages : [[]];
  }

  /** Start typing a page of battle text. */
  show(page: Line[]): void {
    this.mode = "message";
    this.page = page;
    this.typed = 0;
    this.waiting = false;
  }

  get pageLength(): number {
    return this.page.reduce((n, line) => n + [...line.text].length, 0);
  }

  get typing(): boolean {
    return this.mode === "message" && this.typed < this.pageLength;
  }

  /** Show the rest of the page at once. */
  finishTyping(): void {
    if (this.typing) this.finishedAt = this.clock;
    this.typed = this.pageLength;
  }

  /** Seconds since the page finished typing. */
  get sinceTyped(): number {
    return this.clock - this.finishedAt;
  }

  clear(): void {
    this.show([]);
  }

  /** "What will NAME do?", over the four Action buttons. */
  showActions(name: string, cursor = 0): void {
    this.mode = "actions";
    this.asking = name.toUpperCase();
    this.entries = ACTIONS.map((a) => ({ label: a.label, enabled: true, info: "", flavor: "" }));
    this.pressed = null;
    this.setCursor(cursor);
  }

  showList(entries: Entry[], cursor = 0): void {
    this.mode = "list";
    this.entries = entries;
    this.note = "";
    const first = entries.findIndex((e) => e.enabled);
    this.setCursor(entries[cursor]?.enabled ? cursor : Math.max(0, first));
  }

  setCursor(index: number): void {
    if (index !== this.cursor) this.cursorAt = this.clock;
    this.cursor = index;
    this.note = "";
  }

  /** Move the cursor: a 2×2 grid of buttons, or a column of list entries. */
  move(dx: number, dy: number): void {
    if (this.mode === "actions") {
      const col = Math.max(0, Math.min(1, (this.cursor % 2) + dx));
      const row = Math.max(0, Math.min(1, Math.floor(this.cursor / 2) + dy));
      this.setCursor(row * 2 + col);
    } else if (this.mode === "list" && dy) {
      this.setCursor(Math.max(0, Math.min(this.entries.length - 1, this.cursor + dy)));
    }
  }

  /** What a point hits: an entry's index, "panel" (the dialog box), or "outside". */
  hit(x: number, y: number): number | "button" | "panel" | "outside" {
    if (this.mode === "list" && contains(padded(infoButtonRect(this.buttonLabel, INFO_BOX)), x, y)) return "button";
    const rects = this.mode === "actions" ? BUTTON_RECTS : this.mode === "list" ? ENTRY_RECTS : [];
    const index = rects.slice(0, this.entries.length).findIndex((r) => contains(r, x, y));
    if (index >= 0) return index;
    if (this.mode === "list" && contains(LIST_BOX, x, y)) return "panel";
    if (this.mode !== "list" && contains(PANEL, x, y)) return "panel";
    return "outside";
  }

  update(dt: number, speed = CHARS_PER_SECOND): void {
    this.clock += dt;
    if (this.typing) {
      this.typed = Math.min(this.pageLength, this.typed + dt * speed);
      if (!this.typing) this.finishedAt = this.clock;
    }
  }

  draw(fb: Framebuffer): void {
    if (this.mode === "actions") this.drawActions(fb);
    else if (this.mode === "list") this.drawList(fb);
    else this.drawMessage(fb);
  }

  private drawMessage(fb: Framebuffer): void {
    drawBox(fb, PANEL.x, PANEL.y, PANEL.w, PANEL.h, DIALOG_BOX);
    let left = Math.floor(this.typed);
    let end = { x: TEXT_X, y: LINE_YS[0] ?? 0 };
    this.page.forEach((line, i) => {
      const chars = [...line.text];
      const shown = chars.slice(0, Math.max(0, left)).join("");
      left -= chars.length;
      const y = LINE_YS[i] ?? 0;
      drawText(fb, shown, TEXT_X, y, line.color, TEXT_SHADOW);
      if (shown.length || i === 0) end = { x: TEXT_X + textWidth(shown), y };
    });
    const blinkOn = (this.clock - this.finishedAt) % MORE_PERIOD < MORE_SHOWN;
    if (this.waiting && !this.typing && blinkOn) drawText(fb, "▼", end.x + CHAR_WIDTH / 2, end.y, MORE, TEXT_SHADOW);
  }

  private nudged(): boolean {
    return (this.clock - this.cursorAt) % NUDGE_PERIOD >= NUDGE_AT;
  }

  private drawActions(fb: Framebuffer): void {
    fillPanel(fb);
    drawBox(fb, 0, PANEL_Y, 120, PANEL_HEIGHT, PROMPT_BOX);
    drawText(fb, "What will", 10, 122, DARK_TEXT, DARK_SHADOW);
    drawText(fb, `${this.asking} do?`, 10, 137, DARK_TEXT, DARK_SHADOW);
    ACTIONS.forEach((action, i) => {
      const r = BUTTON_RECTS[i] as Rect;
      const selected = i === this.cursor;
      const pressed = i === this.pressed;
      drawButton(fb, r.x, r.y, r.w, r.h, action.style, selected, pressed);
      const x = r.x + (r.w - textWidth(action.label)) / 2 + (pressed ? 1 : 0);
      const y = r.y + 7 + (pressed ? 1 : 0);
      drawText(fb, action.label, x, y, hex("#282828"), buttonFace(action.style, pressed));
    });
  }

  private drawList(fb: Framebuffer): void {
    const entry = this.entries[this.cursor];
    drawInfoPanel(fb, entry?.info ?? "", entry?.flavor ?? "", this.note, INFO_BOX);
    drawEntryList(fb, LIST_BOX, ENTRY_RECTS, this.entries, this.cursor, this.nudged());
    drawPill(fb, infoButtonRect(this.buttonLabel, INFO_BOX), this.buttonLabel);
  }
}

/** The teal info box of a list (the whole panel by default): the highlighted entry's info (or a note), then its flavour. */
export function drawInfoPanel(fb: Framebuffer, info: string, flavor: string, note = "", box: Rect = PANEL): void {
  drawBox(fb, box.x, box.y, box.w, box.h, DIALOG_BOX);
  const columns = Math.floor((box.w - 2 * TEXT_X) / CHAR_WIDTH);
  const lines: Line[] = [];
  if (note) lines.push(...wrap(note, columns).map((text) => ({ text, color: WHITE })));
  else if (info)
    lines.push(...info.split(" · ").flatMap((part) => wrap(part, columns).map((text) => ({ text, color: INFO }))));
  if (flavor) lines.push(...wrap(flavor, columns).map((text) => ({ text, color: FLAVOR })));
  // four tighter lines when an entry's info and flavour need them
  const ys = lines.length > LINES_PER_PAGE ? [116, 126, 136, 146] : LINE_YS;
  lines.slice(0, ys.length).forEach((line, i) => {
    drawText(fb, line.text, box.x + TEXT_X, ys[i] ?? 0, line.color, TEXT_SHADOW);
  });
}

/** A lavender list box with one row per entry and the ▶ cursor (which nudges when `nudged`). */
export function drawEntryList(
  fb: Framebuffer,
  box: Rect,
  rects: readonly Rect[],
  entries: readonly Entry[],
  cursor: number,
  nudged: boolean,
): void {
  drawBox(fb, box.x, box.y, box.w, box.h, MENU_BOX);
  entries.forEach((e, i) => {
    const r = rects[i] as Rect;
    const y = r.y + 2;
    if (i === cursor) drawText(fb, "▶", r.x + 2 + (nudged ? 1 : 0), y, DARK_TEXT, DARK_SHADOW);
    const room = box.x + box.w - 2 - (r.x + 10);
    const [color, shadow] = e.enabled ? [DARK_TEXT, DARK_SHADOW] : [DISABLED, undefined];
    // a label too wide for its row wraps onto a second line if the row is tall enough, else it shrinks
    const lines = r.h >= 2 * ENTRY_LINE ? wrap(e.label, Math.floor(room / CHAR_WIDTH)) : [e.label];
    if (lines.length === 2) {
      lines.forEach((line, n) => {
        drawText(fb, line, r.x + 10, y + n * ENTRY_LINE, color, shadow);
      });
    } else drawName(fb, e.label, r.x + 10, y, room, color, shadow);
  });
}

/** The height of a line in an entry list. */
export const ENTRY_LINE = 10;

const PANEL_BACKGROUND = hex("#101418");

function fillPanel(fb: Framebuffer): void {
  for (let y = PANEL_Y; y < PANEL_Y + PANEL_HEIGHT; y++)
    fb.pixels.fill(PANEL_BACKGROUND, y * fb.width, (y + 1) * fb.width);
}
