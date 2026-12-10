/** Furniture and wall things of the office, drawn by code. (x, y) is a footprint's top-left. */
import { drawTiny, fillEllipse, fillRect, hex, hline, isOpaque, mix, strokeRect, TRANSPARENT, vline } from "../draw";
import { type Color, Framebuffer } from "../framebuffer";
import type { OfficeObject } from "./office";

const TILE = 16;

const c = hex;
const OUT = c("#2a2236");

function dot(fb: Framebuffer, x: number, y: number, color: Color): void {
  fillRect(fb, x, y, 1, 1, color);
}

/** A box with a 1 px outline, light on top and left, darker below. */
function box(fb: Framebuffer, x: number, y: number, w: number, h: number, fill: Color, outline = OUT): void {
  fillRect(fb, x, y, w, h, fill);
  strokeRect(fb, x, y, w, h, outline);
  hline(fb, x + 1, y + 1, w - 2, mix(fill, c("#ffffff"), 0.35));
  vline(fb, x + 1, y + 1, h - 2, mix(fill, c("#ffffff"), 0.2));
}

function hash(n: number): number {
  let h = Math.imul(n + 1, 0x9e3779b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  return (h ^ (h >>> 13)) >>> 0;
}

function line(fb: Framebuffer, x0: number, y0: number, x1: number, y1: number, color: Color): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++)
    dot(fb, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), color);
}

function screen(fb: Framebuffer, x: number, y: number, variant: string, t: number): void {
  // monitor: 13 wide, y-8 .. y+3, facing the viewer
  box(fb, x + 3, y - 8, 13, 11, c("#d8d8d0"));
  const sx = x + 5;
  const sy = y - 6;
  fillRect(fb, sx, sy, 9, 7, c("#0c1018"));
  if (variant === "term") {
    const step = Math.floor(t / 0.3);
    for (let i = 0; i < 4; i++) {
      const len = 2 + (hash(step + i) % 6);
      const colour = hash(step + i + 99) % 5 === 0 ? c("#b8f8a0") : c("#38d858");
      hline(fb, sx + 1, sy + 1 + i * 2, len, colour);
    }
  } else if (variant === "alert") {
    const on = Math.floor(t * 2.5) % 2 === 0;
    fillRect(fb, sx, sy, 9, 7, on ? c("#e02828") : c("#701418"));
    const m = on ? c("#ffffff") : c("#e08080");
    vline(fb, sx + 4, sy + 1, 3, m);
    dot(fb, sx + 4, sy + 5, m);
  } else if (variant === "locked") {
    fillRect(fb, sx, sy, 9, 7, c("#1c3c9c"));
    fillRect(fb, sx + 3, sy + 3, 3, 3, c("#f0d048"));
    hline(fb, sx + 3, sy + 1, 3, c("#d0d8e8"));
    vline(fb, sx + 3, sy + 1, 2, c("#d0d8e8"));
    vline(fb, sx + 5, sy + 1, 2, c("#d0d8e8"));
  } else {
    fillRect(fb, sx, sy, 9, 7, c("#1c2028"));
    line(fb, sx + 1, sy + 1, sx + 3, sy + 1, c("#3c4452"));
  }
  fillRect(fb, x + 8, y + 3, 3, 2, c("#a8a8a0"));
  hline(fb, x + 6, y + 4, 7, OUT);
}

function desk(fb: Framebuffer, o: OfficeObject, x: number, y: number, t: number): void {
  fillRect(fb, x, y + 1, 32, 13, OUT);
  fillRect(fb, x + 1, y + 2, 30, 9, c("#ecd4a0"));
  hline(fb, x + 1, y + 2, 30, c("#f8ecc8"));
  fillRect(fb, x + 1, y + 11, 30, 3, c("#b88850"));
  hline(fb, x + 1, y + 11, 30, c("#8c6038"));
  fillRect(fb, x + 2, y + 14, 2, 2, OUT);
  fillRect(fb, x + 28, y + 14, 2, 2, OUT);
  screen(fb, x, y, o.variant ?? "off", t);
  box(fb, x + 4, y + 6, 11, 4, c("#c8c8c0"));
  for (let i = 0; i < 4; i++) dot(fb, x + 6 + i * 2, y + 8, c("#686870"));
  // clutter
  fillRect(fb, x + 19, y + 3, 6, 6, c("#f8f8f8"));
  strokeRect(fb, x + 19, y + 3, 6, 6, c("#a0a0a8"));
  hline(fb, x + 20, y + 5, 4, c("#8090b0"));
  hline(fb, x + 20, y + 7, 3, c("#8090b0"));
  fillRect(fb, x + 27, y + 5, 3, 4, c("#d03838"));
  hline(fb, x + 27, y + 5, 3, c("#f08080"));
  dot(fb, x + 30, y + 6, c("#d03838"));
  fillRect(fb, x + 16, y + 3, 3, 3, c("#f8e848"));
  if (o.variant === "term" && o.x === 2 && o.y === 9) {
    fillRect(fb, x + 17, y + 7, 4, 3, c("#f8d020"));
    dot(fb, x + 20, y + 6, c("#f8d020"));
    dot(fb, x + 21, y + 7, c("#e87818"));
  }
}

const LEAF = c("#2c9c40");
const LEAF_LIGHT = c("#68d460");
const LEAF_DARK = c("#1c6a34");
const LEAF_EDGE = c("#123a22");
/** Foliage is drawn here first, its footprint's top at row FOLIAGE_TOP, then sheared into place by the wind. */
const FOLIAGE_TOP = 16;
const foliage = new Framebuffer(TILE, FOLIAGE_TOP + TILE);
const POT_TOP = 8;

/** A round leafy bush: a monstera, a rubber plant. */
function bush(f: Framebuffer, y: number): void {
  fillEllipse(f, 5, y + 2, 3.5, 5, LEAF);
  fillEllipse(f, 11, y + 2, 3.5, 5, LEAF);
  fillEllipse(f, 8, y - 4, 4, 7, LEAF);
  fillEllipse(f, 8, y - 5, 2, 4, LEAF_LIGHT);
  fillEllipse(f, 4, y + 2, 2, 2, LEAF_LIGHT);
  fillEllipse(f, 11, y + 1, 1.5, 2, LEAF_LIGHT);
  dot(f, 8, y + 1, LEAF_DARK);
  dot(f, 11, y + 4, LEAF_DARK);
  dot(f, 6, y - 1, LEAF_DARK);
}

/** Upright blades: a snake plant, bamboo, a yucca. */
function blades(f: Framebuffer, y: number): void {
  const blade = (bx: number, h: number, lean: number) => {
    for (let i = 0; i < h; i++) {
      const px = bx + Math.round((lean * i) / h);
      const w = i < h - 2 ? 2 : 1;
      fillRect(f, px, y + POT_TOP - i, w, 1, LEAF);
      if (w === 2) dot(f, px, y + POT_TOP - i, i % 4 === 1 ? LEAF_DARK : LEAF_LIGHT);
    }
  };
  blade(4, 13, -2);
  blade(10, 14, 2);
  blade(6, 19, -1);
  blade(8, 17, 1);
  blade(7, 10, 0);
}

/** Arching fronds: a fern, a spider plant, a palm. */
function fronds(f: Framebuffer, y: number): void {
  const frond = (dir: number, reach: number, rise: number) => {
    for (let i = 0; i <= reach; i++) {
      const px = 8 + dir * i;
      const py = Math.round(y + POT_TOP - 1 - rise * Math.sin((Math.PI * i) / (reach * 1.3)));
      dot(f, px, py, LEAF);
      if (i % 2 === 0 && i > 1) {
        dot(f, px, py - 1, LEAF_LIGHT);
        dot(f, px, py + 1, LEAF_DARK);
      }
    }
  };
  frond(-1, 7, 9);
  frond(1, 7, 9);
  frond(-1, 5, 13);
  frond(1, 5, 13);
  for (let i = 0; i < 12; i++)
    dot(f, 8 + (i % 2 ? 0 : -1 + (i % 4 === 0 ? 2 : 0)), y + POT_TOP - 1 - i, i % 3 ? LEAF : LEAF_LIGHT);
}

/** How far the wind bends a plant's top this moment: a wave rolling across the room in gusts, -1 to 1. */
export function windAt(mapX: number, t: number): number {
  const gust = 0.55 + 0.45 * Math.sin(t * 0.6 - mapX * 0.15);
  return Math.sin(t * 2.2 - mapX * 0.5) * gust;
}

/** A potted plant whose leaves sway in the wind, bending more the higher they are; the pot stays put. */
function plant(fb: Framebuffer, o: OfficeObject, x: number, y: number, t: number): void {
  foliage.fill(TRANSPARENT);
  const shape = o.variant === "tall" ? blades : o.variant === "fern" ? fronds : bush;
  shape(foliage, FOLIAGE_TOP);
  outline(foliage, LEAF_EDGE);
  const sway = windAt(o.x, t) * (o.variant === "bush" || !o.variant ? 1.5 : 2.2);
  const base = FOLIAGE_TOP + POT_TOP;
  for (let r = 0; r < foliage.height; r++) {
    const lean = r < base ? Math.round((sway * (base - r)) / base) : 0;
    for (let px = 0; px < foliage.width; px++) {
      const color = foliage.get(px, r);
      if (isOpaque(color)) fb.set(x + px + lean, y - FOLIAGE_TOP + r, color);
    }
  }
  box(fb, x + 4, y + POT_TOP, 8, 7, c("#c8683c"));
  hline(fb, x + 4, y + POT_TOP, 8, c("#e08850"));
  hline(fb, x + 5, y + POT_TOP + 1, 6, c("#4c3020"));
}

/** A dark edge around everything opaque, Gen 3 style. */
function outline(f: Framebuffer, color: Color): void {
  const edge: number[] = [];
  for (let y = 0; y < f.height; y++) {
    for (let x = 0; x < f.width; x++) {
      if (isOpaque(f.get(x, y))) continue;
      const near = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => {
        const nx = x + (dx ?? 0);
        const ny = y + (dy ?? 0);
        return nx >= 0 && ny >= 0 && nx < f.width && ny < f.height && isOpaque(f.get(nx, ny));
      });
      if (near) edge.push(y * f.width + x);
    }
  }
  for (const i of edge) f.pixels[i] = color;
}

function rack(fb: Framebuffer, x: number, y: number, t: number): void {
  box(fb, x + 1, y - 14, 14, 30, c("#454c5c"));
  fillRect(fb, x + 3, y - 12, 10, 26, c("#242a36"));
  for (let i = 0; i < 5; i++) {
    const uy = y - 12 + i * 5;
    fillRect(fb, x + 3, uy, 10, 4, c("#586070"));
    hline(fb, x + 3, uy, 10, c("#7c8698"));
    hline(fb, x + 4, uy + 2, 4, c("#242a36"));
    const k = Math.floor(t * 3) + i * 7;
    const r = hash(k);
    dot(fb, x + 10, uy + 1, r % 3 === 0 ? c("#f8b020") : c("#38e858"));
    dot(fb, x + 12, uy + 1, hash(k + 50) % 4 === 0 ? c("#2a3a2a") : c("#38e858"));
    dot(fb, x + 10, uy + 3, hash(k + 9) % 5 === 0 ? c("#f8b020") : c("#1c6a34"));
  }
  fillRect(fb, x + 2, y + 15, 2, 1, OUT);
  fillRect(fb, x + 12, y + 15, 2, 1, OUT);
}

function printer(fb: Framebuffer, x: number, y: number, t: number): void {
  box(fb, x + 1, y - 2, 14, 16, c("#dcdcd4"));
  fillRect(fb, x + 2, y + 1, 12, 4, c("#a8b0b8"));
  fillRect(fb, x + 3, y - 4, 10, 3, c("#f8f8f8"));
  strokeRect(fb, x + 3, y - 4, 10, 3, c("#9090a0"));
  fillRect(fb, x + 3, y + 8, 10, 3, c("#686a74"));
  fillRect(fb, x + 4, y + 11, 8, 2, c("#f8f8f8"));
  dot(fb, x + 12, y + 6, Math.floor(t * 2) % 2 === 0 ? c("#ff9020") : c("#7c4410"));
  fillRect(fb, x + 3, y + 14, 2, 2, OUT);
  fillRect(fb, x + 11, y + 14, 2, 2, OUT);
}

function table(fb: Framebuffer, x: number, y: number): void {
  fillRect(fb, x + 1, y + 28, 46, 3, c("#00000030"));
  fillRect(fb, x, y + 1, 48, 29, OUT);
  fillRect(fb, x + 1, y + 2, 46, 22, c("#d8a870"));
  hline(fb, x + 1, y + 2, 46, c("#f0c890"));
  for (let i = 0; i < 4; i++) hline(fb, x + 4 + i * 11, y + 8 + (i % 2) * 7, 8, c("#c89860"));
  fillRect(fb, x + 1, y + 24, 46, 5, c("#a07040"));
  hline(fb, x + 1, y + 24, 46, c("#785028"));
  // laptop
  fillRect(fb, x + 8, y + 5, 10, 7, c("#c0c4cc"));
  strokeRect(fb, x + 8, y + 5, 10, 7, OUT);
  fillRect(fb, x + 10, y + 7, 6, 3, c("#4878d8"));
  fillRect(fb, x + 7, y + 12, 12, 3, c("#98a0ac"));
  // conference phone
  fillEllipse(fb, x + 30, y + 11, 5, 3.5, c("#3c4050"));
  dot(fb, x + 30, y + 11, c("#38e858"));
  dot(fb, x + 27, y + 11, c("#8890a0"));
  dot(fb, x + 33, y + 11, c("#8890a0"));
  // papers
  fillRect(fb, x + 38, y + 14, 5, 5, c("#f8f8f8"));
  strokeRect(fb, x + 38, y + 14, 5, 5, c("#a0a0a8"));
}

function counter(fb: Framebuffer, o: OfficeObject, x: number, y: number, t: number): void {
  box(fb, x, y + 4, 16, 12, c("#e8e8e0"));
  fillRect(fb, x + 1, y + 4, 14, 4, c("#c8ccd0"));
  hline(fb, x + 1, y + 4, 14, c("#f0f4f8"));
  hline(fb, x + 1, y + 8, 14, c("#8890a0"));
  vline(fb, x + 8, y + 9, 6, c("#a0a4a8"));
  dot(fb, x + 6, y + 11, c("#585860"));
  dot(fb, x + 10, y + 11, c("#585860"));
  const v = o.variant;
  if (v === "sink") {
    fillRect(fb, x + 3, y + 5, 8, 2, c("#6890b8"));
    fillRect(fb, x + 12, y - 1, 2, 5, c("#a8b0b8"));
    hline(fb, x + 9, y - 1, 5, c("#a8b0b8"));
    dot(fb, x + 9, y, c("#a8b0b8"));
    fillRect(fb, x + 3, y + 2, 3, 3, c("#f8f8f8"));
    fillRect(fb, x + 6, y + 3, 3, 2, c("#d89030"));
  } else if (v === "coffee") {
    box(fb, x + 3, y - 8, 10, 12, c("#383c48"));
    fillRect(fb, x + 5, y - 6, 6, 3, c("#8890a0"));
    fillRect(fb, x + 5, y, 6, 4, c("#e8e8e8"));
    fillRect(fb, x + 6, y + 1, 4, 3, c("#5c3418"));
    dot(fb, x + 11, y - 5, c("#f84030"));
    for (let i = 0; i < 3; i++) {
      const ph = (t * 6 + i * 2) % 6;
      const sx = x + 7 + Math.round(Math.sin(t * 3 + i) * 1.2) + i;
      dot(fb, sx, y - 10 - Math.floor(ph / 2), c("#f0f4f8"));
    }
  } else if (v === "microwave") {
    box(fb, x + 1, y - 5, 14, 9, c("#d0d4d8"));
    fillRect(fb, x + 3, y - 3, 7, 5, c("#2c3440"));
    vline(fb, x + 11, y - 3, 5, c("#a0a8b0"));
    fillRect(fb, x + 12, y - 3, 2, 2, Math.floor(t) % 2 === 0 ? c("#38f870") : c("#104020"));
    dot(fb, x + 12, y, c("#686870"));
    dot(fb, x + 13, y, c("#686870"));
  }
}

function fridge(fb: Framebuffer, x: number, y: number): void {
  box(fb, x + 1, y - 12, 14, 28, c("#e4ecf0"));
  hline(fb, x + 1, y - 2, 14, c("#8890a0"));
  vline(fb, x + 12, y - 9, 4, c("#808898"));
  vline(fb, x + 12, y + 1, 7, c("#808898"));
  fillRect(fb, x + 4, y + 3, 4, 4, c("#f8e848"));
  dot(fb, x + 5, y + 4, c("#a09020"));
  dot(fb, x + 4, y + 8, c("#e03838"));
  dot(fb, x + 8, y - 6, c("#3868d8"));
  fillRect(fb, x + 3, y + 15, 10, 1, c("#9098a8"));
}

function cooler(fb: Framebuffer, x: number, y: number, t: number): void {
  fillRect(fb, x + 4, y - 8, 8, 11, c("#58b8f0"));
  strokeRect(fb, x + 4, y - 8, 8, 11, c("#2868b0"));
  vline(fb, x + 5, y - 7, 8, c("#a8e0ff"));
  hline(fb, x + 5, y - 5 + (Math.floor(t * 2) % 2), 6, c("#e0f4ff"));
  hline(fb, x + 6, y - 9, 4, c("#2868b0"));
  box(fb, x + 3, y + 3, 10, 13, c("#dce4ec"));
  fillRect(fb, x + 5, y + 6, 2, 2, c("#3070e0"));
  fillRect(fb, x + 9, y + 6, 2, 2, c("#e04040"));
  fillRect(fb, x + 6, y + 10, 4, 2, c("#6c7480"));
}

function sofa(fb: Framebuffer, x: number, y: number): void {
  const col = c("#d8684c");
  box(fb, x + 1, y, 30, 7, mix(col, c("#000000"), 0.2));
  box(fb, x, y + 2, 5, 12, mix(col, c("#000000"), 0.1));
  box(fb, x + 27, y + 2, 5, 12, mix(col, c("#000000"), 0.1));
  box(fb, x + 5, y + 6, 11, 8, col);
  box(fb, x + 16, y + 6, 11, 8, col);
  fillRect(fb, x + 2, y + 14, 2, 2, OUT);
  fillRect(fb, x + 28, y + 14, 2, 2, OUT);
}

function pingpong(fb: Framebuffer, x: number, y: number, t: number): void {
  fillRect(fb, x + 2, y + 28, 44, 3, c("#00000030"));
  fillRect(fb, x, y + 1, 48, 29, OUT);
  fillRect(fb, x + 1, y + 2, 46, 22, c("#2c64c0"));
  hline(fb, x + 1, y + 2, 46, c("#4c84e0"));
  strokeRect(fb, x + 3, y + 4, 42, 18, c("#f0f4f8"));
  hline(fb, x + 4, y + 13, 40, c("#f0f4f8"));
  fillRect(fb, x + 1, y + 24, 46, 5, c("#1c4088"));
  fillRect(fb, x + 3, y + 29, 3, 2, OUT);
  fillRect(fb, x + 42, y + 29, 3, 2, OUT);
  // net
  fillRect(fb, x + 23, y, 2, 25, c("#f8f8f8"));
  for (let i = 1; i < 25; i += 2) dot(fb, x + 23, y + i, c("#889098"));
  // paddles and ball
  fillEllipse(fb, x + 10, y + 9, 2.5, 2.5, c("#e03838"));
  vline(fb, x + 10, y + 12, 2, c("#a07040"));
  fillEllipse(fb, x + 37, y + 17, 2.5, 2.5, c("#202028"));
  vline(fb, x + 37, y + 20, 2, c("#a07040"));
  const bx = x + 28 + Math.round(Math.sin(t * 2) * 6);
  dot(fb, bx, y + 8, c("#f8f8f8"));
  dot(fb, bx, y + 9, c("#f8b848"));
}

function beanbag(fb: Framebuffer, o: OfficeObject, x: number, y: number): void {
  const col = (o.x + o.y) % 2 === 0 ? c("#7c58c8") : c("#e8a030");
  fillEllipse(fb, x + 8, y + 10, 7.5, 5.5, OUT);
  fillEllipse(fb, x + 8, y + 9, 6.5, 5, col);
  fillEllipse(fb, x + 7, y + 7, 3.5, 2, mix(col, c("#ffffff"), 0.35));
  fillEllipse(fb, x + 8, y + 5, 3.5, 3, mix(col, c("#000000"), 0.15));
  fillEllipse(fb, x + 8, y + 4, 2.5, 2, mix(col, c("#ffffff"), 0.2));
  hline(fb, x + 4, y + 13, 8, mix(col, c("#000000"), 0.35));
}

function windowObj(fb: Framebuffer, x: number, y: number, t: number): void {
  box(fb, x + 1, y + 3, 30, 26, c("#f4f4f0"));
  for (let j = 0; j < 20; j++) {
    hline(fb, x + 3, y + 5 + j, 26, mix(c("#58a8f0"), c("#c0e4ff"), j / 19));
  }
  const cx = ((t * 1.5) % 40) - 8;
  for (const [ox, oy] of [
    [0, 6],
    [20, 11],
  ] as const) {
    const px = x + 3 + ((cx + ox) % 34);
    fillEllipse(fb, px + 4, y + 5 + oy, 4, 2, c("#ffffff"));
    fillEllipse(fb, px + 8, y + 6 + oy, 3, 1.5, c("#ffffff"));
  }
  // clip clouds to the pane: repaint the frame
  fillRect(fb, x + 29, y + 3, 3, 26, c("#f4f4f0"));
  fillRect(fb, x, y + 3, 3, 26, c("#f4f4f0"));
  fillRect(fb, x + 1, y + 3, 1, 26, OUT);
  fillRect(fb, x + 30, y + 3, 1, 26, OUT);
  vline(fb, x + 15, y + 5, 20, c("#f4f4f0"));
  vline(fb, x + 16, y + 5, 20, c("#c8c8c0"));
  hline(fb, x + 3, y + 14, 26, c("#f4f4f0"));
  hline(fb, x + 3, y + 15, 26, c("#c8c8c0"));
  fillRect(fb, x + 3, y + 25, 26, 4, c("#f4f4f0"));
  strokeRect(fb, x + 1, y + 3, 30, 26, OUT);
  fillRect(fb, x, y + 28, 32, 3, c("#d8d0b8"));
  hline(fb, x, y + 28, 32, c("#fffff0"));
  hline(fb, x, y + 30, 32, c("#8c7a60"));
}

function kanban(fb: Framebuffer, x: number, y: number): void {
  box(fb, x + 1, y + 3, 30, 26, c("#f8f8f4"), c("#505868"));
  for (const cx of [11, 21]) vline(fb, x + cx, y + 4, 24, c("#b0b8c4"));
  const heads = [c("#e05050"), c("#e8a828"), c("#48b858")];
  for (const [i, h] of heads.entries()) fillRect(fb, x + 3 + i * 10, y + 5, 7, 2, h);
  const cols = [c("#f8e858"), c("#f898c8"), c("#68c8f8"), c("#a8e868"), c("#f8b868")];
  for (let i = 0; i < 18; i++) {
    const sx = x + 12 + (i % 3) * 3 + ((hash(i) % 2) as number) - 1;
    const sy = y + 8 + Math.floor(i / 3) * 3 + ((hash(i + 40) % 2) as number);
    fillRect(fb, sx, sy, 3, 3, cols[i % cols.length] ?? cols[0] ?? 0);
  }
  fillRect(fb, x + 4, y + 9, 5, 3, cols[3] ?? 0);
  fillRect(fb, x + 23, y + 9, 5, 3, cols[0] ?? 0);
  fillRect(fb, x + 23, y + 13, 5, 3, cols[2] ?? 0);
}

function clock(fb: Framebuffer, x: number, y: number): void {
  fillEllipse(fb, x + 8, y + 9, 6.5, 6.5, OUT);
  fillEllipse(fb, x + 8, y + 9, 5.5, 5.5, c("#fcfcf4"));
  for (const [dx, dy] of [
    [0, -4],
    [4, 0],
    [0, 4],
    [-4, 0],
  ] as const)
    dot(fb, x + 8 + dx, y + 9 + dy, c("#5c5c68"));
  line(fb, x + 8, y + 9, x + 5, y + 5, c("#202028"));
  line(fb, x + 8, y + 9, x + 10, y + 12, c("#202028"));
  dot(fb, x + 8, y + 9, c("#d83030"));
}

function poster(fb: Framebuffer, x: number, y: number): void {
  box(fb, x + 1, y + 2, 14, 12, c("#14182c"), c("#d8d0b8"));
  strokeRect(fb, x + 2, y + 3, 12, 10, c("#c8c0a0"));
  fillRect(fb, x + 3, y + 4, 10, 8, c("#14182c"));
  drawTiny(fb, "127", x + 3, y + 6, c("#48e868"));
  hline(fb, x + 3, y + 11, 10, c("#38a858"));
}

function door(fb: Framebuffer, x: number, y: number, t: number): void {
  box(fb, x, y + 2, 16, 30, c("#9aa2ae"));
  fillRect(fb, x + 3, y + 5, 10, 8, c("#838b98"));
  fillRect(fb, x + 3, y + 16, 10, 12, c("#838b98"));
  hline(fb, x + 3, y + 5, 10, c("#b4bcc8"));
  hline(fb, x + 3, y + 16, 10, c("#b4bcc8"));
  box(fb, x + 3, y + 1 - 1, 10, 5, c("#2850a8"));
  drawTiny(fb, "SRV", x + 3, y + 1, c("#f8f8f8"));
  box(fb, x + 10, y + 14, 4, 6, c("#3c424e"));
  dot(fb, x + 11, y + 16, c("#8890a0"));
  dot(fb, x + 13, y + 16, c("#8890a0"));
  dot(fb, x + 11, y + 18, c("#8890a0"));
  dot(fb, x + 13, y + 18, c("#8890a0"));
  dot(fb, x + 12, y + 14, Math.floor(t * 1.5) % 2 === 0 ? c("#ff2828") : c("#702020"));
  fillRect(fb, x + 3, y + 21, 2, 4, c("#d8dce4"));
  hline(fb, x, y + 31, 16, OUT);
}

function whiteboard(fb: Framebuffer, x: number, y: number): void {
  box(fb, x + 2, y + 3, 44, 25, c("#fcfcfc"), c("#707888"));
  fillRect(fb, x + 4, y + 28, 40, 2, c("#a0a8b4"));
  fillRect(fb, x + 8, y + 28, 3, 1, c("#d83030"));
  fillRect(fb, x + 13, y + 28, 3, 1, c("#2858d8"));
  const ink = c("#2858d8");
  const red = c("#d83030");
  const bx = [
    [5, 6],
    [5, 13],
    [5, 20],
    [17, 6],
    [17, 20],
  ] as const;
  for (const [px, py] of bx) {
    strokeRect(fb, x + px, y + py, 9, 5, ink);
    hline(fb, x + px + 2, y + py + 2, 5, c("#8aa0e0"));
  }
  strokeRect(fb, x + 31, y + 11, 13, 8, red);
  strokeRect(fb, x + 32, y + 12, 11, 6, red);
  drawTiny(fb, "DNS", x + 33, y + 13, red);
  line(fb, x + 14, y + 8, x + 17, y + 8, ink);
  line(fb, x + 14, y + 15, x + 30, y + 14, ink);
  line(fb, x + 14, y + 22, x + 30, y + 17, ink);
  line(fb, x + 26, y + 8, x + 34, y + 11, ink);
  line(fb, x + 26, y + 22, x + 34, y + 19, ink);
  dot(fb, x + 29, y + 13, ink);
  dot(fb, x + 29, y + 18, ink);
  dot(fb, x + 33, y + 10, ink);
  dot(fb, x + 33, y + 20, ink);
}

/**
 * A piece of furniture (or something on the wall), its footprint's top-left at (x, y) on screen. Tall things
 * (plants, racks, monitors) may reach up above the footprint, never below or beside it. NPCs are sprites, not drawn here.
 */
export function drawObject(fb: Framebuffer, o: OfficeObject, x: number, y: number, t: number): void {
  switch (o.kind) {
    case "desk":
      desk(fb, o, x, y, t);
      break;
    case "plant":
      plant(fb, o, x, y, t);
      break;
    case "rack":
      rack(fb, x, y, t);
      break;
    case "printer":
      printer(fb, x, y, t);
      break;
    case "table":
      table(fb, x, y);
      break;
    case "counter":
      counter(fb, o, x, y, t);
      break;
    case "fridge":
      fridge(fb, x, y);
      break;
    case "cooler":
      cooler(fb, x, y, t);
      break;
    case "sofa":
      sofa(fb, x, y);
      break;
    case "pingpong":
      pingpong(fb, x, y, t);
      break;
    case "beanbag":
      beanbag(fb, o, x, y);
      break;
    case "window":
      windowObj(fb, x, y, t);
      break;
    case "kanban":
      kanban(fb, x, y);
      break;
    case "clock":
      clock(fb, x, y);
      break;
    case "poster":
      poster(fb, x, y);
      break;
    case "door":
      door(fb, x, y, t);
      break;
    case "whiteboard":
      whiteboard(fb, x, y);
      break;
    case "npc":
    case "opponent":
      break;
  }
}
