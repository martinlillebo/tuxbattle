/** How the office looks: floor tiles and furniture, drawn by code at 16×16 pixels a tile. */
import { fillRect, hex, hline, mix, vline } from "../draw";
import type { Color, Framebuffer } from "../framebuffer";
import { drawObject as drawFurniture } from "./furniture";

export const TILE = 16;

/** The plan's character at a tile (`#` outside the map). */
export type TileAt = (tx: number, ty: number) => string;

const c = hex;

function dot(fb: Framebuffer, x: number, y: number, color: Color): void {
  fillRect(fb, x, y, 1, 1, color);
}

function carpet(fb: Framebuffer, x: number, y: number, base: Color, dark: Color, light: Color, warm: boolean): void {
  fillRect(fb, x, y, TILE, TILE, base);
  if (warm) {
    for (let i = 0; i < TILE; i += 4) {
      dot(fb, x + i, y + i, dark);
      dot(fb, x + ((i + 8) % 16), y + i, light);
      dot(fb, x + i + 1, y + i, dark);
    }
  } else {
    for (const [px, py] of [
      [3, 3],
      [11, 11],
    ] as const)
      dot(fb, x + px, y + py, dark);
    for (const [px, py] of [
      [11, 3],
      [3, 11],
    ] as const)
      dot(fb, x + px, y + py, light);
  }
}

function wall(fb: Framebuffer, x: number, y: number, upper: boolean): void {
  fillRect(fb, x, y, TILE, TILE, c("#ece0c4"));
  if (upper) {
    fillRect(fb, x, y, TILE, 3, c("#d4c4a0"));
    hline(fb, x, y + 3, TILE, c("#f8f0dc"));
    hline(fb, x, y + 2, TILE, c("#b8a880"));
    for (let i = 0; i < TILE; i += 8) dot(fb, x + i + 3, y + 8, c("#e0d2b0"));
  } else {
    fillRect(fb, x, y + 12, TILE, 4, c("#8c7a60"));
    hline(fb, x, y + 12, TILE, c("#b8a47c"));
    hline(fb, x, y + 15, TILE, c("#5c4c3c"));
    for (let i = 0; i < TILE; i += 8) dot(fb, x + i + 3, y + 5, c("#e0d2b0"));
  }
}

function glass(fb: Framebuffer, at: TileAt, tx: number, ty: number, x: number, y: number, t: number): void {
  const isG = (a: number, b: number) => at(a, b) === "g";
  const vert = isG(tx, ty - 1) || isG(tx, ty + 1);
  const horiz = isG(tx - 1, ty) || isG(tx + 1, ty);
  const meet = horiz && !vert;
  carpet(fb, x, y, ...(meet ? MEET : OFFICE), meet);
  const frame = c("#8896a4");
  const frameDark = c("#4c5866");
  const pane = c("#bfeaf6");
  const streak = c("#eaffff");
  const shade = c("#8cc8e0");
  const glint = Math.floor(t * 6) % 24;
  if (vert) {
    fillRect(fb, x + 4, y, 8, TILE, pane);
    vline(fb, x + 4, y, TILE, frame);
    vline(fb, x + 11, y, TILE, frame);
    vline(fb, x + 5, y, TILE, frameDark);
    vline(fb, x + 10, y, TILE, shade);
    for (let i = 0; i < TILE; i++) if ((i + glint) % 8 < 3) dot(fb, x + 6 + ((i >> 2) & 1), y + i, streak);
    if (!isG(tx, ty - 1)) hline(fb, x + 4, y, 8, frameDark);
    if (!isG(tx, ty + 1) && !horiz) hline(fb, x + 4, y + 14, 8, frameDark);
  }
  if (horiz) {
    const l = isG(tx - 1, ty) || vert;
    const r = isG(tx + 1, ty);
    const x0 = l ? x : x + 2;
    const x1 = r ? x + TILE : x + 14;
    fillRect(fb, x0, y + 4, x1 - x0, 9, pane);
    hline(fb, x0, y + 3, x1 - x0, frame);
    hline(fb, x0, y + 4, x1 - x0, c("#a8b4c0"));
    hline(fb, x0, y + 13, x1 - x0, frame);
    hline(fb, x0, y + 14, x1 - x0, frameDark);
    hline(fb, x0, y + 12, x1 - x0, shade);
    for (let i = 0; i < TILE; i++) if ((i + glint) % 8 < 3) dot(fb, x + i, y + 6 + ((i >> 2) & 1), streak);
    if (!l) vline(fb, x0, y + 3, 12, frameDark);
    if (!r) vline(fb, x1 - 1, y + 3, 12, frameDark);
    if (vert) {
      fillRect(fb, x + 4, y + 3, 8, 12, frame);
      vline(fb, x + 5, y + 4, 10, pane);
      vline(fb, x + 4, y + 3, 12, frameDark);
    }
  }
}

const OFFICE = [c("#b4c4d8"), c("#a0b2c8"), c("#c8d6e6")] as const;
const MEET = [c("#d0a888"), c("#bc9474"), c("#e0bca0")] as const;

/** The floor or wall tile at (tx, ty), its top-left at (x, y) on screen; `t` is the clock in seconds. */
export function drawTile(fb: Framebuffer, at: TileAt, tx: number, ty: number, x: number, y: number, t: number): void {
  switch (at(tx, ty)) {
    case "#": {
      fillRect(fb, x, y, TILE, TILE, c("#10121e"));
      const e = c("#242a44");
      if (at(tx, ty + 1) !== "#") hline(fb, x, y + 15, TILE, e);
      if (at(tx + 1, ty) !== "#") vline(fb, x + 15, y, TILE, e);
      if (at(tx - 1, ty) !== "#") vline(fb, x, y, TILE, e);
      if (at(tx, ty - 1) !== "#") hline(fb, x, y, TILE, e);
      return;
    }
    case "W":
      wall(fb, x, y, at(tx, ty - 1) !== "W");
      return;
    case ".":
      carpet(fb, x, y, ...OFFICE, false);
      return;
    case ":":
      carpet(fb, x, y, ...MEET, true);
      return;
    case ",": {
      const a = c("#ecece0");
      const b = c("#c8d4cc");
      for (let i = 0; i < 4; i++) {
        const cx = x + (i & 1) * 8;
        const cy = y + (i >> 1) * 8;
        const odd = ((tx + (i & 1) + ty + (i >> 1)) & 1) === 1;
        fillRect(fb, cx, cy, 8, 8, odd ? b : a);
        dot(fb, cx + 1, cy + 1, mix(odd ? b : a, c("#ffffff"), 0.6));
      }
      return;
    }
    case "g":
      glass(fb, at, tx, ty, x, y, t);
      return;
    default:
      fillRect(fb, x, y, TILE, TILE, c("#ff00ff"));
  }
}

export const drawObject = drawFurniture;
