/** Drawing into the framebuffer: shapes, images, and the two fonts (monogram and our own 3×5). */
import monogram from "./fonts/monogram.json";
import { type Color, type Framebuffer, rgb } from "./framebuffer";

/** A picture to blit: colours as in the framebuffer, with alpha 0 meaning transparent. */
export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint32Array;
}

export const TRANSPARENT = 0;

export function isOpaque(color: Color): boolean {
  return color >>> 24 !== 0;
}

/** `a` moved `t` of the way towards `b` (0 gives a, 1 gives b). */
export function mix(a: Color, b: Color, t: number): Color {
  const ch = (shift: number) => {
    const x = (a >>> shift) & 0xff;
    const y = (b >>> shift) & 0xff;
    return Math.round(x + (y - x) * t);
  };
  return rgb(ch(0), ch(8), ch(16));
}

/** A colour from "#rrggbb". */
export function hex(code: string): Color {
  const n = Number.parseInt(code.slice(1), 16);
  return rgb((n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff);
}

export function fillRect(fb: Framebuffer, x: number, y: number, w: number, h: number, color: Color): void {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(fb.width, Math.round(x + w));
  const y1 = Math.min(fb.height, Math.round(y + h));
  for (let py = y0; py < y1; py++) fb.pixels.fill(color, py * fb.width + x0, py * fb.width + Math.max(x0, x1));
}

export function hline(fb: Framebuffer, x: number, y: number, w: number, color: Color): void {
  fillRect(fb, x, y, w, 1, color);
}

export function vline(fb: Framebuffer, x: number, y: number, h: number, color: Color): void {
  fillRect(fb, x, y, 1, h, color);
}

export function strokeRect(fb: Framebuffer, x: number, y: number, w: number, h: number, color: Color): void {
  hline(fb, x, y, w, color);
  hline(fb, x, y + h - 1, w, color);
  vline(fb, x, y, h, color);
  vline(fb, x + w - 1, y, h, color);
}

/** A filled ellipse centred on (cx, cy), testing pixel centres. */
export function fillEllipse(fb: Framebuffer, cx: number, cy: number, rx: number, ry: number, color: Color): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      if (nx * nx + ny * ny <= 1) fb.set(x, y, color);
    }
  }
}

/** Every pixel of a rectangle moved `t` of the way towards `color`. */
export function tintRect(fb: Framebuffer, x: number, y: number, w: number, h: number, color: Color, t: number): void {
  for (let py = Math.max(0, y); py < Math.min(fb.height, y + h); py++) {
    for (let px = Math.max(0, x); px < Math.min(fb.width, x + w); px++) {
      fb.pixels[py * fb.width + px] = mix(fb.get(px, py), color, t);
    }
  }
}

export interface BlitOptions {
  /** Mirror left to right. */
  flip?: boolean;
  /** Replace every opaque pixel with this colour (a hit flash, a silhouette). */
  solid?: Color;
  /** Move every opaque pixel `tintAmount` of the way towards this colour. */
  tint?: Color;
  tintAmount?: number;
  /** Move every opaque pixel `fadeAmount` of the way towards this colour, before `tint` (a `solid` overrides it). */
  fade?: Color;
  fadeAmount?: number;
  /** Draw only every other pixel, like a checkerboard. */
  checker?: boolean;
  /** Draw only rows above this one (for sinking into the ground). */
  clipBottom?: number;
}

export function blit(fb: Framebuffer, pic: Picture, x: number, y: number, options: BlitOptions = {}): void {
  const ox = Math.round(x);
  const oy = Math.round(y);
  const rows = Math.min(pic.height, options.clipBottom ?? pic.height);
  for (let py = 0; py < rows; py++) {
    for (let px = 0; px < pic.width; px++) {
      let color = pic.pixels[py * pic.width + (options.flip ? pic.width - 1 - px : px)] ?? 0;
      if (!isOpaque(color)) continue;
      if (options.checker && (ox + px + oy + py) % 2 !== 0) continue;
      if (options.fade !== undefined && options.fadeAmount) color = mix(color, options.fade, options.fadeAmount);
      if (options.solid !== undefined) color = options.solid;
      else if (options.tint !== undefined) color = mix(color, options.tint, options.tintAmount ?? 1);
      fb.set(ox + px, oy + py, color);
    }
  }
}

/**
 * `pic` turned by `angle` radians (clockwise on screen) about the pivot (px, py), sampled nearest-neighbour like the
 * GBA's affine sprites, on a canvas `margin` pixels larger on every side: blit it `margin` up and left of `pic`.
 */
export function rotated(pic: Picture, angle: number, px: number, py: number, margin: number): Picture {
  const width = pic.width + 2 * margin;
  const height = pic.height + 2 * margin;
  const pixels = new Uint32Array(width * height);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const rx = x - margin + 0.5 - px;
      const ry = y - margin + 0.5 - py;
      const sx = Math.floor(px + rx * cos + ry * sin);
      const sy = Math.floor(py - rx * sin + ry * cos);
      if (sx < 0 || sy < 0 || sx >= pic.width || sy >= pic.height) continue;
      pixels[y * width + x] = pic.pixels[sy * pic.width + sx] ?? TRANSPARENT;
    }
  }
  return { width, height, pixels };
}

// ---- monogram ----

const GLYPHS = monogram as Record<string, number[]>;
/** Our own glyphs, in monogram's format: 12 rows, bit 0 the leftmost column. */
const EXTRA_GLYPHS: Record<string, number[]> = {
  "▼": [0, 0, 0, 0, 0, 0, 31, 14, 4, 0, 0, 0],
  "▶": [0, 0, 0, 1, 3, 7, 15, 7, 3, 1, 0, 0],
  "♪": [0, 0, 0, 12, 20, 4, 4, 7, 7, 3, 0, 0],
  "·": [0, 0, 0, 0, 0, 0, 4, 0, 0, 0, 0, 0],
  "✔": [0, 0, 0, 0, 16, 16, 8, 9, 6, 4, 0, 0],
  "✖": [0, 0, 0, 0, 17, 10, 4, 10, 17, 0, 0, 0],
};
/** Every character is this many pixels wide, gap included. */
export const CHAR_WIDTH = 6;
/** Pixels from the top of a capital letter to the bottom of a descender. */
export const TEXT_HEIGHT = 9;
/** Rows of the glyph cell above the top of a capital (room for accents). */
const ASCENT_PAD = 3;

function glyph(ch: string): number[] {
  return EXTRA_GLYPHS[ch] ?? GLYPHS[ch] ?? GLYPHS["?"] ?? [];
}

export function textWidth(text: string): number {
  return [...text].length * CHAR_WIDTH;
}

function eachPixel(text: string, x: number, y: number, plot: (px: number, py: number) => void, scale = 1): void {
  let cx = Math.round(x);
  const top = Math.round(y) - ASCENT_PAD * scale;
  for (const ch of text) {
    const rows = glyph(ch);
    for (let r = 0; r < rows.length; r++) {
      const bits = rows[r] ?? 0;
      for (let c = 0; bits >> c; c++) {
        if (!((bits >> c) & 1)) continue;
        for (let dy = 0; dy < scale; dy++)
          for (let dx = 0; dx < scale; dx++) plot(cx + c * scale + dx, top + r * scale + dy);
      }
    }
    cx += CHAR_WIDTH * scale;
  }
}

/**
 * Text in monogram, (x, y) being the top left of its capitals. With a `shadow`, Gen 3 style: the shadow
 * colour sits right of, below, and below-right of every pixel.
 */
export function drawText(
  fb: Framebuffer,
  text: string,
  x: number,
  y: number,
  color: Color,
  shadow?: Color,
  scale = 1,
): void {
  if (shadow !== undefined) {
    eachPixel(
      text,
      x,
      y,
      (px, py) => {
        for (let d = 1; d <= scale; d++) {
          fb.set(px + d, py, shadow);
          fb.set(px, py + d, shadow);
          fb.set(px + d, py + d, shadow);
        }
      },
      scale,
    );
  }
  eachPixel(text, x, y, (px, py) => fb.set(px, py, color), scale);
}

/** Words wrapped to lines of at most `columns` characters; "\n" forces a break. Over-long words are cut. */
export function wrap(text: string, columns: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const indent = /^ */.exec(paragraph)?.[0] ?? "";
    let line = indent;
    for (const word of paragraph.slice(indent.length).split(" ")) {
      const candidate = line.length > indent.length ? `${line} ${word}` : line + word;
      if ([...candidate].length <= columns) {
        line = candidate;
        continue;
      }
      if (line.length > indent.length) lines.push(line);
      line = word;
      while ([...line].length > columns) {
        lines.push([...line].slice(0, columns).join(""));
        line = [...line].slice(columns).join("");
      }
    }
    lines.push(line);
  }
  return lines;
}

// ---- the 3×5 font, for floating numbers and tiny labels ----

// biome-ignore format: each glyph reads as five rows of three pixels
const TINY_GLYPHS: Record<string, string> = {
  "0": "###,#.#,#.#,#.#,###", "1": ".#.,##.,.#.,.#.,###", "2": "##.,..#,.#.,#..,###", "3": "##.,..#,.#.,..#,##.",
  "4": "#.#,#.#,###,..#,..#", "5": "###,#..,##.,..#,##.", "6": ".##,#..,###,#.#,###", "7": "###,..#,.#.,.#.,.#.",
  "8": "###,#.#,###,#.#,###", "9": "###,#.#,###,..#,##.",
  A: ".#.,#.#,###,#.#,#.#", B: "##.,#.#,##.,#.#,##.", C: ".##,#..,#..,#..,.##", D: "##.,#.#,#.#,#.#,##.",
  E: "###,#..,##.,#..,###", F: "###,#..,##.,#..,#..", G: ".##,#..,#.#,#.#,.##", H: "#.#,#.#,###,#.#,#.#",
  I: "###,.#.,.#.,.#.,###", J: "..#,..#,..#,#.#,.#.", K: "#.#,#.#,##.,#.#,#.#", L: "#..,#..,#..,#..,###",
  M: "#.#,###,###,#.#,#.#", N: "##.,#.#,#.#,#.#,#.#", O: ".#.,#.#,#.#,#.#,.#.", P: "##.,#.#,##.,#..,#..",
  Q: ".#.,#.#,#.#,##.,.##", R: "##.,#.#,##.,#.#,#.#", S: ".##,#..,.#.,..#,##.", T: "###,.#.,.#.,.#.,.#.",
  U: "#.#,#.#,#.#,#.#,###", V: "#.#,#.#,#.#,#.#,.#.", W: "#.#,#.#,###,###,#.#", X: "#.#,#.#,.#.,#.#,#.#",
  Y: "#.#,#.#,.#.,.#.,.#.", Z: "###,..#,.#.,#..,###",
  ":": "...,.#.,...,.#.,...", ".": "...,...,...,...,.#.", "%": "#.#,..#,.#.,#..,#.#", "-": "...,...,###,...,...",
  "+": "...,.#.,###,.#.,...", "!": ".#.,.#.,.#.,...,.#.", "/": "..#,..#,.#.,#..,#..", "?": "##.,..#,.#.,...,.#.",
  "'": ".#.,.#.,...,...,...",
  "*": "#.#,.#.,#.#,...,...", $: ".#.,.##,##.,.##,.#.", "~": "...,##.,.##,...,...", _: "...,...,...,...,###", " ": "...,...,...,...,...",
};
export const TINY_WIDTH = 4;
export const TINY_HEIGHT = 5;

export function tinyWidth(text: string): number {
  return Math.max(0, text.length * TINY_WIDTH - 1);
}

/** Text in the 3×5 font (upper case only), (x, y) being its top left. */
export function drawTiny(fb: Framebuffer, text: string, x: number, y: number, color: Color, shadow?: Color): void {
  const plot = (dx: number, dy: number, c: Color) => {
    let cx = Math.round(x) + dx;
    for (const ch of text.toUpperCase()) {
      const rows = (TINY_GLYPHS[ch] ?? TINY_GLYPHS["?"] ?? "").split(",");
      rows.forEach((row, r) => {
        for (let col = 0; col < row.length; col++) if (row[col] === "#") fb.set(cx + col, Math.round(y) + dy + r, c);
      });
      cx += TINY_WIDTH;
    }
  };
  if (shadow !== undefined) plot(1, 1, shadow);
  plot(0, 0, color);
}

/** How wide a name is in monogram, its words `space` pixels apart. */
export function nameWidth(name: string, space = CHAR_WIDTH): number {
  const words = name.split(" ");
  return words.reduce((w, word) => w + textWidth(word), 0) + (words.length - 1) * space;
}

/**
 * A name in monogram, (x, y) being the top left of its capitals, its words `space` pixels apart; a name wider than
 * `width` is drawn in the 3×5 font instead, its bottom level with monogram's capitals (UNPATCHED SERVER).
 */
export function drawName(
  fb: Framebuffer,
  name: string,
  x: number,
  y: number,
  width: number,
  color: Color,
  shadow?: Color,
  space = CHAR_WIDTH,
): void {
  if (nameWidth(name, space) > width) {
    drawTiny(fb, name, x, y + 2, color, shadow);
    return;
  }
  let at = x;
  for (const word of name.split(" ")) {
    drawText(fb, word, at, y, color, shadow);
    at += textWidth(word) + space;
  }
}
