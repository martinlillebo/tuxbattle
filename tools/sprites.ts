/**
 * Draws the slice's placeholder sprite sheets from the reference's designs (art.py and opponents.py), and writes
 * them as palette-indexed PNGs plus `sheets.json` (frame names, frame size and anchor) to src/sprites/.
 * Throwaway: the art direction is decided after the slice.
 *
 * Usage: bun tools/sprites.ts
 */
import { join } from "node:path";
import type { Picture } from "../src/draw";
import { rgb } from "../src/framebuffer";
import { encodeIndexedPng } from "./png";

type RGB = number;
type Grid = (RGB | null)[][];

const hex = (code: string): RGB => {
  const n = Number.parseInt(code.slice(1), 16);
  return rgb((n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff);
};

class Canvas {
  px: Grid;
  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.px = Array.from({ length: height }, () => Array<RGB | null>(width).fill(null));
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && x < this.width && y >= 0 && y < this.height;
  }

  get(x: number, y: number): RGB | null {
    return this.px[y]?.[x] ?? null;
  }

  put(x: number, y: number, color: RGB | null): void {
    const row = this.px[y];
    if (row && x >= 0 && x < this.width) row[x] = color;
  }

  plot(x: number, y: number, color: RGB, brush = 1): void {
    for (let dy = 0; dy < brush; dy++) for (let dx = 0; dx < brush; dx++) this.put(x + dx, y + dy, color);
  }

  /** A filled (optionally rotated) ellipse, optionally shaded as if lit from the top left. */
  ellipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    color: RGB,
    o: { light?: RGB; dark?: RGB; angle?: number; onlyOn?: Grid } = {},
  ): void {
    const reach = Math.max(rx, ry);
    const cos = Math.cos(o.angle ?? 0);
    const sin = Math.sin(o.angle ?? 0);
    for (let y = Math.floor(cy - reach); y <= Math.ceil(cy + reach); y++) {
      for (let x = Math.floor(cx - reach); x <= Math.ceil(cx + reach); x++) {
        if (!this.inside(x, y)) continue;
        const ux = x + 0.5 - cx;
        const uy = y + 0.5 - cy;
        const nx = (ux * cos + uy * sin) / rx;
        const ny = (-ux * sin + uy * cos) / ry;
        if (nx * nx + ny * ny > 1) continue;
        if (o.onlyOn && o.onlyOn[y]?.[x] == null) continue;
        const lit = -0.6 * (ux / reach) - 0.8 * (uy / reach);
        this.put(
          x,
          y,
          o.light !== undefined && lit > 0.5 ? o.light : o.dark !== undefined && lit < -0.45 ? o.dark : color,
        );
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, color: RGB, brush = 1, behind = false): void {
    const steps = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = Math.round(x0 + (x1 - x0) * t - (brush - 1) / 2);
      const y = Math.round(y0 + (y1 - y0) * t - (brush - 1) / 2);
      for (let dy = 0; dy < brush; dy++) {
        for (let dx = 0; dx < brush; dx++) {
          if (this.inside(x + dx, y + dy) && !(behind && this.get(x + dx, y + dy) !== null)) {
            this.put(x + dx, y + dy, color);
          }
        }
      }
    }
  }

  /** Recolour pixels of `region` whose neighbour towards (dx, dy) lies outside it. */
  rim(region: RGB[], color: RGB, dx: number, dy: number, depth = 1): void {
    const hits: [number, number][] = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (!region.includes(this.get(x, y) as RGB)) continue;
        for (let d = 1; d <= depth; d++) {
          const nx = x + dx * d;
          const ny = y + dy * d;
          if (!this.inside(nx, ny) || !region.includes(this.get(nx, ny) as RGB)) {
            hits.push([x, y]);
            break;
          }
        }
      }
    }
    for (const [x, y] of hits) this.put(x, y, color);
  }

  outline(color: RGB, thickness = 1): void {
    for (let i = 0; i < thickness; i++) {
      const edge: [number, number][] = [];
      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) {
          if (this.get(x, y) !== null) continue;
          const near = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([dx = 0, dy = 0]) => this.inside(x + dx, y + dy) && this.get(x + dx, y + dy) !== null);
          if (near) edge.push([x, y]);
        }
      }
      for (const [x, y] of edge) this.put(x, y, color);
    }
  }

  snapshot(): Grid {
    return this.px.map((row) => [...row]);
  }
}

// ---- Tux ----

const TUX_BLACK = hex("#121216");
const TUX_RIM = hex("#4c4c5e");
const TUX_DEEP = hex("#000000");
const TUX_WHITE = hex("#ffffff");
const TUX_WHITE_SHADE = hex("#c9cbd6");
const TUX_FLIPPER_LINE = hex("#d8dae4");
const TUX_BROW = hex("#9a9aac");
const BEAK = hex("#f99a2b");
const BEAK_LIGHT = hex("#ffc265");
const BEAK_LOWER = hex("#e5801c");
const BEAK_LINE = hex("#7c3a06");
const FEET = hex("#ffbf00");
const FEET_LIGHT = hex("#ffda5c");
const FEET_DARK = hex("#cf8a00");
const PUPIL = hex("#000000");
const SWEAT = hex("#8fd8ff");
const SWEAT_LIGHT = hex("#ffffff");

function sweatDrop(c: Canvas, x: number, y: number, r: number): void {
  c.ellipse(x, y, r, r * 1.15, SWEAT);
  for (let i = 1; i <= Math.max(2, Math.round(r * 1.6)); i++) {
    const half = r * (1 - i / (r * 1.6 + 1));
    c.line(x - half, y - r * 0.6 - i, x + half, y - r * 0.6 - i, SWEAT);
  }
  c.plot(Math.round(x - r * 0.35), Math.round(y - r * 0.1), SWEAT_LIGHT, Math.max(1, Math.round(r / 3)));
}

function tux(s: number, blink: boolean, flap: boolean, worried: boolean): Canvas {
  const w = Math.round(s * 0.95);
  const pad = 2;
  const c = new Canvas(w + 2 * pad + Math.round(w * 0.25), s + 2 * pad);
  const X = (f: number) => pad + f * w;
  const Y = (f: number) => pad + f * s;
  const thick = s < 44 ? 1 : 2;

  c.ellipse(X(0.13), Y(0.6), w * 0.085, s * 0.22, TUX_BLACK, { angle: 0.35 });
  c.ellipse(X(0.5), Y(0.66), w * 0.4, s * 0.31, TUX_BLACK);
  c.ellipse(X(0.52), Y(0.47), w * 0.35, s * 0.2, TUX_BLACK);
  c.ellipse(X(0.55), Y(0.27), w * 0.29, s * 0.25, TUX_BLACK);
  c.rim([TUX_BLACK], TUX_RIM, -1, -1, thick);
  const body = c.snapshot();
  c.ellipse(X(0.62), Y(0.69), w * 0.28, s * 0.27, TUX_WHITE, { onlyOn: body });
  c.ellipse(X(0.655), Y(0.55), w * 0.19, s * 0.11, TUX_WHITE, { onlyOn: body });
  c.rim([TUX_WHITE], TUX_WHITE_SHADE, -1, 1, thick + 1);
  if (flap) {
    const lift = 0.6;
    const dx = Math.cos(lift);
    const dy = -Math.sin(lift);
    const length = s * 0.22;
    c.ellipse(X(0.8) + dx * length, Y(0.45) + dy * length, w * 0.085, length, TUX_BLACK, {
      angle: Math.atan2(-dx, dy),
    });
  } else {
    c.ellipse(X(0.87), Y(0.6), w * 0.085, s * 0.22, TUX_BLACK, { angle: -0.3 });
    c.line(X(0.82), Y(0.47), X(0.86), Y(0.72), TUX_FLIPPER_LINE);
  }
  for (const [ex, ey, erx, ery] of [
    [0.5, 0.245, 0.068, 0.1],
    [0.7, 0.24, 0.085, 0.112],
  ] as const) {
    if (worried) {
      const inward = ex < 0.6 ? 1 : -1;
      c.line(X(ex - inward * erx), Y(ey - ery * 1.15), X(ex + inward * erx), Y(ey - ery * 1.5), TUX_BROW, thick);
    }
    if (blink) {
      const lid = Y(ey + ery * 0.45);
      const belowLid: Grid = Array.from({ length: c.height }, (_, y) => Array(c.width).fill(y + 0.5 >= lid ? 1 : null));
      c.ellipse(X(ex), Y(ey), w * erx, s * ery, TUX_WHITE_SHADE, { onlyOn: belowLid });
      continue;
    }
    c.ellipse(X(ex), Y(ey), w * erx, s * ery, TUX_WHITE);
    const pcx = ex + erx * 0.22;
    const pcy = ey + ery * 0.22;
    const prx = erx * 0.52;
    const pry = ery * 0.58;
    c.ellipse(X(pcx), Y(pcy), w * prx, s * pry, PUPIL);
    if (s >= 50) c.plot(Math.round(X(pcx - prx * 0.3)), Math.round(Y(pcy - pry * 0.45)), TUX_WHITE, thick);
  }
  c.ellipse(X(0.7), Y(0.435), w * 0.165, s * 0.06, BEAK);
  c.ellipse(X(0.715), Y(0.372), w * 0.2, s * 0.078, BEAK, { light: BEAK_LIGHT });
  const [left, right, top, depth] = [0.56, 0.87, 0.378, 0.05];
  const smile = s < 60 ? 1 : 2;
  const smileY = (fx: number) => {
    const u = (fx - (left + right) / 2) / ((right - left) / 2);
    return worried ? top + depth * (0.25 + 0.75 * u * u) : top + depth * (1 - u * u);
  };
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      const fx = (x + 0.5 - pad) / w;
      const fy = (y + 0.5 - pad) / s;
      const p = c.get(x, y);
      if ((p === BEAK || p === BEAK_LIGHT) && fx >= left && fx <= right && fy > smileY(fx)) c.put(x, y, BEAK_LOWER);
    }
  }
  const steps = Math.max(8, Math.round(w * (right - left)));
  let points: [number, number][] = Array.from({ length: steps + 1 }, (_, i) => {
    const fx = left + ((right - left) * i) / steps;
    return [fx, smileY(fx)];
  });
  if (!worried) points = [[left - 0.025, top - 0.035], ...points, [right + 0.025, top - 0.035]];
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, ay] = points[i] as [number, number];
    const [bx, by] = points[i + 1] as [number, number];
    c.line(X(ax), Y(ay), X(bx), Y(by), BEAK_LINE, smile);
  }
  for (const nx of [0.665, 0.775]) c.plot(Math.round(X(nx)), Math.round(Y(0.335)), BEAK_LINE, smile);
  const feet = { light: FEET_LIGHT, dark: FEET_DARK };
  c.ellipse(X(0.3), Y(0.95), w * 0.18, s * 0.07, FEET, { ...feet, angle: -0.12 });
  c.ellipse(X(0.7), Y(0.955), w * 0.22, s * 0.08, FEET, { ...feet, angle: 0.12 });
  if (worried) sweatDrop(c, X(0.15), Y(0.17), Math.max(1.5, w * 0.045));
  c.outline(TUX_DEEP, thick);
  return c;
}

// ---- the Bug ----

const BUG_WHITE = hex("#f2f2f2");
const RED = hex("#e03030");
const BUG_PALETTE = [hex("#3cc24a"), hex("#8af27a"), hex("#1d7a2c"), hex("#0f4a1a")] as const;

function bug(size: number, wiggle: boolean, blink: boolean, mood: string): Canvas {
  const c = new Canvas(Math.round(size * 1.25) + 4, size + 4);
  const s = size;
  const cx = c.width / 2;
  const w = Math.round(s * 1.25);
  const brush = Math.max(1, Math.round(s / 26));
  const [body, light, dark, deep] = BUG_PALETTE;
  const tipDx = wiggle ? 0.05 : 0;
  for (const side of [-1, 1]) {
    const tipX = cx + side * w * (0.27 + tipDx);
    c.line(cx + side * w * 0.08, s * 0.16, tipX, s * 0.04, deep, brush);
    c.ellipse(tipX, s * 0.05, 1.2 * brush, 1.2 * brush, light);
  }
  c.ellipse(cx, s * 0.65, w * 0.3, s * 0.33, body, { light, dark });
  c.line(cx, s * 0.45, cx, s * 0.96, dark, brush);
  for (const [sx, sy] of [
    [-0.14, 0.6],
    [0.15, 0.64],
    [-0.1, 0.8],
    [0.12, 0.84],
  ] as const) {
    c.ellipse(cx + sx * w, s * sy, Math.max(1, w * 0.04), Math.max(1, s * 0.035), dark);
  }
  c.ellipse(cx, s * 0.3, w * 0.24, s * 0.19, body, { light, dark });
  const eyeR = Math.max(1.5, s * 0.075);
  for (const side of [-1, 1]) {
    const ex = cx + side * Math.max(2.6, w * 0.1);
    const ey = s * 0.27;
    if (blink) {
      c.line(ex - eyeR, ey, ex + eyeR, ey, PUPIL, brush);
    } else {
      c.ellipse(ex, ey, eyeR, eyeR, BUG_WHITE);
      const r = Math.max(0.6, eyeR * 0.45);
      c.ellipse(ex - eyeR * 0.35, ey + eyeR * 0.3, r, r, PUPIL);
    }
    const [inner, outer] = mood === "worried" ? [1.7, 1.0] : [1.0, 1.7];
    c.line(ex - side * eyeR * 1.2, ey - eyeR * inner, ex + side * eyeR * 1.1, ey - eyeR * outer, deep, brush);
  }
  const mouthY = s * 0.39;
  if (mood === "gloat") {
    const lip = mouthY - brush;
    const lowerHalf: Grid = Array.from({ length: c.height }, (_, y) => Array(c.width).fill(y + 0.5 >= lip ? 1 : null));
    c.ellipse(cx, lip, w * 0.11, Math.max(2, s * 0.08), RED, { onlyOn: lowerHalf });
    for (const fang of [-0.05, 0.05]) c.plot(Math.round(cx + w * fang), Math.round(lip), BUG_WHITE, brush);
  } else if (mood === "worried") {
    for (let i = 0; i < 6; i++) {
      const x0 = cx - w * 0.08 + (w * 0.16 * i) / 6;
      const x1 = cx - w * 0.08 + (w * 0.16 * (i + 1)) / 6;
      c.line(x0, mouthY + (i % 2 ? brush : 0), x1, mouthY + (i % 2 ? 0 : brush), RED, brush);
    }
  } else {
    c.line(cx - w * 0.09, mouthY - brush, cx - w * 0.06, mouthY, RED, brush);
    c.line(cx - w * 0.06, mouthY, cx + w * 0.06, mouthY, RED, brush);
    c.line(cx + w * 0.06, mouthY, cx + w * 0.09, mouthY - brush, RED, brush);
    c.plot(Math.round(cx + w * 0.04), Math.round(mouthY) + brush, BUG_WHITE, brush);
  }
  if (mood === "worried") sweatDrop(c, cx + w * 0.3, s * 0.22, Math.max(1.5, s * 0.05));
  c.outline(deep, brush);
  [0.52, 0.66, 0.8].forEach((ly, i) => {
    const up = (i % 2 === 0) === wiggle;
    const kneeY = s * (ly - (up ? 0.1 : 0.03));
    const footY = s * (ly + (up ? 0.03 : 0.13));
    for (const side of [-1, 1]) {
      const hip = cx + side * w * 0.28;
      const knee = cx + side * w * 0.42;
      const foot = cx + side * w * (up ? 0.49 : 0.47);
      c.line(hip, s * ly, knee, kneeY, deep, brush, true);
      c.line(knee, kneeY, foot, footY, deep, brush, true);
    }
  });
  return c;
}

// ---- the Bug Tracker ----

function tracker(size: number): Canvas {
  const [top, topLight, bottom, bottomDark, band] = ["#3a7be0", "#8cc0ff", "#f2f2f2", "#b8bcc8", "#18181c"].map(
    hex,
  ) as [RGB, RGB, RGB, RGB, RGB];
  const c = new Canvas(size + 2, size + 2);
  const r = size / 2;
  const cx = size / 2 + 1;
  const cy = cx;
  c.ellipse(cx, cy, r, r, top, { light: topLight });
  const lower = new Canvas(size + 2, size + 2);
  lower.ellipse(cx, cy, r, r, bottom, { dark: bottomDark });
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) if (y + 0.5 > cy && lower.get(x, y) !== null) c.put(x, y, lower.get(x, y));
  }
  const thick = Math.max(1, Math.round(size / 10));
  for (let y = Math.round(cy - thick / 2); y < Math.round(cy + thick / 2); y++) {
    for (let x = 0; x < c.width; x++) if (c.get(x, y) !== null) c.put(x, y, band);
  }
  c.ellipse(cx, cy, Math.max(1.2, size * 0.16), Math.max(1.2, size * 0.16), band);
  c.ellipse(cx, cy, Math.max(0.7, size * 0.09), Math.max(0.7, size * 0.09), bottom);
  c.outline(band);
  return c;
}

// ---- sheets ----

interface Sheet {
  frames: string[];
  width: number;
  height: number;
  /** The point that stands on the platform: the middle of the feet. */
  anchor: [number, number];
}

/** All frames cropped to their common bounding box, so the body never jumps between frames. */
function sheet(frames: Record<string, Canvas>, anchor: [number, number]): { picture: Picture; meta: Sheet } {
  const canvases = Object.values(frames);
  let [x0, y0, x1, y1] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, -1, -1];
  for (const c of canvases) {
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        if (c.get(x, y) === null) continue;
        [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
      }
    }
  }
  const width = x1 - x0 + 1;
  const height = y1 - y0 + 1;
  const picture = { width: width * canvases.length, height, pixels: new Uint32Array(width * canvases.length * height) };
  canvases.forEach((c, i) => {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) picture.pixels[y * picture.width + i * width + x] = c.get(x0 + x, y0 + y) ?? 0;
    }
  });
  const meta = {
    frames: Object.keys(frames),
    width,
    height,
    anchor: [anchor[0] - x0, anchor[1] - y0] as [number, number],
  };
  return { picture, meta };
}

const TUX_SIZE = 60;
const BUG_SIZE = 50;
const TRACKER_SIZE = 12;

const tuxW = Math.round(TUX_SIZE * 0.95);
const sheets = {
  tux: sheet(
    {
      rest: tux(TUX_SIZE, false, false, false),
      blink: tux(TUX_SIZE, true, false, false),
      flap: tux(TUX_SIZE, false, true, false),
      "blink-flap": tux(TUX_SIZE, true, true, false),
      "worried-rest": tux(TUX_SIZE, false, false, true),
      "worried-blink": tux(TUX_SIZE, true, false, true),
    },
    [Math.round(2 + 0.5 * tuxW), TUX_SIZE + 2],
  ),
  bug: sheet(
    Object.fromEntries(
      ["", "worried", "gloat"].flatMap((mood) =>
        [
          ["rest", false, false],
          ["blink", false, true],
          ["wiggle", true, false],
        ].map(([pose, wiggle, blink]) => [
          mood ? `${mood}-${pose}` : String(pose),
          bug(BUG_SIZE, wiggle as boolean, blink as boolean, mood),
        ]),
      ),
    ),
    [Math.round((Math.round(BUG_SIZE * 1.25) + 4) / 2), Math.round(BUG_SIZE * 0.95)],
  ),
  tracker: sheet({ rest: tracker(TRACKER_SIZE) }, [TRACKER_SIZE / 2 + 1, TRACKER_SIZE + 2]),
};

const out = join(import.meta.dir, "..", "src", "sprites");
const meta: Record<string, Sheet> = {};
for (const [name, { picture, meta: m }] of Object.entries(sheets)) {
  await Bun.write(join(out, `${name}.png`), encodeIndexedPng(picture));
  meta[name] = m;
  console.log(`${name}.png: ${m.frames.length} frames of ${m.width}×${m.height}, anchor ${m.anchor.join(",")}`);
}
await Bun.write(join(out, "sheets.json"), `${JSON.stringify(meta, null, 2)}\n`);
