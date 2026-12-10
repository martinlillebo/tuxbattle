/** Interface chrome in the Gen 3 style: framed boxes, status boxes, pill buttons, HP bars and icons. */

import { drawTiny, fillRect, hex, hline, mix, vline } from "./draw";
import type { Color, Framebuffer } from "./framebuffer";
import { TEXT, WHITE } from "./palette";

export interface BoxStyle {
  outline: Color;
  light: Color;
  dark: Color;
  fill: Color;
}

/** Battle text: teal with a gold frame. */
export const DIALOG_BOX: BoxStyle = {
  outline: hex("#18181c"),
  light: hex("#ecc878"),
  dark: hex("#a87c34"),
  fill: hex("#2b5672"),
};
/** Lists: lavender frame, white inside. */
export const MENU_BOX: BoxStyle = {
  outline: hex("#1e1a2c"),
  light: hex("#b4aae0"),
  dark: hex("#6a60a0"),
  fill: WHITE,
};
/** "What will TUX do?" (the Responder's name): grey frame, white inside. */
export const PROMPT_BOX: BoxStyle = {
  outline: hex("#383840"),
  light: hex("#c8c8d0"),
  dark: hex("#80808c"),
  fill: WHITE,
};
export const STATUS_BOX: BoxStyle = {
  outline: hex("#18181c"),
  light: hex("#fcfcf4"),
  dark: hex("#8a907c"),
  fill: hex("#f4f4dc"),
};

/** A framed box: an outline with cut corners, then a bevel `band` pixels wide (lit top and left), then the fill. */
export function drawBox(fb: Framebuffer, x: number, y: number, w: number, h: number, style: BoxStyle, band = 2): void {
  fillRect(fb, x + 1, y, w - 2, h, style.outline);
  fillRect(fb, x, y + 1, w, h - 2, style.outline);
  fillRect(fb, x + 1, y + 1, w - 2, h - 2, style.dark);
  fillRect(fb, x + 1, y + 1, w - 2 - band, h - 2 - band, style.light);
  fillRect(fb, x + 1 + band, y + 1 + band, w - 2 - 2 * band, h - 2 - 2 * band, style.fill);
}

/**
 * A Gen 3 status box: rounded corners and a pointed tail along the bottom, pointing towards its Combatant
 * ("left" or "right"). The tail is `TAIL` pixels wide, outside the given width.
 */
export const TAIL = 8;
export function drawStatusBox(fb: Framebuffer, x: number, y: number, w: number, h: number, tail: "left" | "right") {
  const s = STATUS_BOX;
  fillRect(fb, x + 2, y, w - 4, h, s.outline);
  fillRect(fb, x + 1, y + 1, w - 2, h - 2, s.outline);
  fillRect(fb, x, y + 2, w, h - 4, s.outline);
  fillRect(fb, x + 2, y + 1, w - 4, h - 2, s.dark);
  fillRect(fb, x + 1, y + 2, w - 2, h - 4, s.dark);
  fillRect(fb, x + 2, y + 1, w - 4, h - 3, s.light);
  fillRect(fb, x + 1, y + 2, w - 3, h - 5, s.light);
  fillRect(fb, x + 2, y + 2, w - 4, h - 4, s.fill);
  // the tail: a wedge along the bottom edge, thinning towards its tip
  for (let i = 0; i < TAIL; i++) {
    const height = Math.ceil(((TAIL - i) * 4) / TAIL);
    const tx = tail === "right" ? x + w + i : x - 1 - i;
    vline(fb, tx, y + h - height, height, s.outline);
    if (height > 2) vline(fb, tx, y + h - height + 1, height - 2, s.dark);
  }
  if (tail === "right") {
    vline(fb, x + w - 1, y + h - 4, 3, s.dark);
    vline(fb, x + w - 2, y + h - 4, 3, s.dark);
  } else {
    vline(fb, x, y + h - 4, 3, s.dark);
    vline(fb, x + 1, y + h - 4, 3, s.fill);
  }
}

// ---- HP and UPTIME bars ----

const BAR_FRAME = hex("#404a40");
const BAR_EMPTY = hex("#58645a");
const HP_LABEL = hex("#f8b030");
export const HP_COLORS = {
  high: [hex("#9cf8a8"), hex("#38c058")],
  mid: [hex("#fff08a"), hex("#e0b010")],
  low: [hex("#ffb0a0"), hex("#e04828")],
} as const;

/** The HP bar's colour band: green above half, yellow above a fifth, then red. */
export function hpLevel(ratio: number): keyof typeof HP_COLORS {
  return ratio > 0.5 ? "high" : ratio > 0.2 ? "mid" : "low";
}

/** Gen 3's HP bar: a dark frame with an "HP" label, and a bevelled bar (lit top row) `w` pixels long. */
export function drawHpBar(fb: Framebuffer, x: number, y: number, w: number, ratio: number): void {
  fillRect(fb, x, y, w + 16, 7, BAR_FRAME);
  drawTiny(fb, "HP", x + 2, y + 1, HP_LABEL);
  fillRect(fb, x + 13, y + 2, w, 3, BAR_EMPTY);
  const [light, base] = HP_COLORS[hpLevel(ratio)];
  let filled = Math.round(ratio * w);
  if (ratio > 0 && filled === 0) filled = 1;
  hline(fb, x + 13, y + 2, filled, light);
  fillRect(fb, x + 13, y + 3, filled, 2, base);
}

const UPTIME = hex("#48b8f8");
/** Decorative: the UPTIME bar never moves. */
export const UPTIME_SHARE = 0.9;

export function drawUptimeBar(fb: Framebuffer, x: number, y: number, w: number): void {
  fillRect(fb, x, y, w, 2, BAR_FRAME);
  fillRect(fb, x, y, Math.round(w * UPTIME_SHARE), 2, UPTIME);
}

// ---- Action buttons ----

export interface ButtonStyle {
  outline: Color;
  light: Color;
  fill: Color;
  dark: Color;
}

export const BUTTONS: Record<"fight" | "bag" | "party" | "run", ButtonStyle> = {
  fight: { outline: hex("#a82840"), light: hex("#ffd0d8"), fill: hex("#f8a0b0"), dark: hex("#d06078") },
  bag: { outline: hex("#a05810"), light: hex("#ffd898"), fill: hex("#f0a848"), dark: hex("#c87820") },
  party: { outline: hex("#2c6c2c"), light: hex("#c0f0a8"), fill: hex("#80c860"), dark: hex("#4c9838") },
  run: { outline: hex("#244888"), light: hex("#a8d0ff"), fill: hex("#5098e8"), dark: hex("#2c68b8") },
};
const SELECTED_OUTLINE = hex("#fff4a0");

/** The colour behind a button's label: darker while it's pushed in. */
export function buttonFace(style: ButtonStyle, pressed: boolean): Color {
  return pressed ? mix(style.fill, style.dark, 0.35) : style.fill;
}

/** A pill-shaped, bevelled button. Selected: a thick pale outline. Pressed: the bevel flips and the face darkens. */
export function drawButton(
  fb: Framebuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  style: ButtonStyle,
  selected: boolean,
  pressed: boolean,
): void {
  const r = h / 2;
  const outline = selected ? SELECTED_OUTLINE : style.outline;
  const thickness = selected ? 2 : 1;
  const [top, bottom] = pressed ? [style.dark, style.light] : [style.light, style.dark];
  const face = buttonFace(style, pressed);
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const cx = px + 0.5;
      const cy = py + 0.5;
      const nearest = Math.min(Math.max(cx, r), w - r);
      const d = Math.hypot(cx - nearest, cy - r);
      if (d > r) continue;
      let c = face;
      if (d > r - thickness || py < thickness || py >= h - thickness) c = outline;
      else if (py < thickness + 2) c = top;
      else if (py >= h - thickness - 2) c = bottom;
      fb.set(x + px, y + py, c);
    }
  }
}

// ---- icons ----

const ICON_COLORS: Record<string, Color> = {
  S: TEXT,
  s: hex("#8898b0"),
  W: hex("#7cf0a0"),
  X: hex("#ff5a5a"),
  n: hex("#7cf0a0"),
  o: hex("#5a6a80"),
};

function drawTemplate(fb: Framebuffer, rows: readonly string[], x: number, y: number, override?: Color): void {
  rows.forEach((row, py) => {
    for (let px = 0; px < row.length; px++) {
      const c = ICON_COLORS[row[px] ?? "."];
      if (c !== undefined) fb.set(x + px, y + py, override ?? c);
    }
  });
}

const SPEAKER_ON = [
  "....ss......",
  "...sss...WW.",
  "SSssss.W...W",
  "SSssss.W...W",
  "SSssss.W...W",
  "SSssss.W...W",
  "...sss...WW.",
  "....ss......",
];
const SPEAKER_OFF = [
  "....ss......",
  "...sss......",
  "SSssss.X..X.",
  "SSssss..XX..",
  "SSssss..XX..",
  "SSssss.X..X.",
  "...sss......",
  "....ss......",
];
const NOTE = [
  "...nnnnnnn..",
  "...n.....n..",
  "...n.....n..",
  "...n.....n..",
  ".nnn...nnn..",
  "nnnn..nnnn..",
  ".nn....nn...",
  "............",
];
export const ICON_SIZE = { w: 12, h: 8 };

/** The speaker: sound waves when effects are on, a red cross when off. */
export function drawSpeaker(fb: Framebuffer, x: number, y: number, on: boolean): void {
  drawTemplate(fb, on ? SPEAKER_ON : SPEAKER_OFF, x, y);
}

/** The ♪ icon: grey and struck through when the music is off; green with a level bar (1 to 3) when on. */
export function drawMusicNote(fb: Framebuffer, x: number, y: number, level: number): void {
  drawTemplate(fb, NOTE, x, y, level ? ICON_COLORS.n : ICON_COLORS.o);
  if (!level) {
    for (let i = 0; i < 12; i++) fb.set(x + i, y + Math.round(7 * (1 - i / 11)), ICON_COLORS.X ?? 0);
    return;
  }
  const bar = [0, 2, 4, 7][Math.min(level, 3)] ?? 0;
  vline(fb, x + 11, y + 7 - bar, bar, ICON_COLORS.n ?? 0);
}

const MENU_FACE = hex("#5a6a80");
const MENU_TEXT = TEXT;

/** The MENU icon: a small grey pill, like a handheld's START button. */
export function drawMenuIcon(fb: Framebuffer, x: number, y: number, lit: boolean): void {
  const face = lit ? hex("#8898b0") : MENU_FACE;
  fillRect(fb, x + 1, y, 22, 8, face);
  fillRect(fb, x, y + 1, 24, 6, face);
  drawTiny(fb, "MENU", x + 5, y + 2, MENU_TEXT);
}
