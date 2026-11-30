/**
 * Candidate Tux sheet, drawn by code: shapes are signed-distance fields, rasterised to a region map, cleaned of
 * stray pixels, then shaded with 2–3 tone ramps lit from the top left and coloured (selective) outlines.
 *
 * Usage: bun art/tux-script.ts   (writes art/tux-script.png and art/tux-script.json)
 */
import { rgb } from "../src/framebuffer";
import { type Grid, writeSheet } from "../tools/sheet";

const hex = (code: string) => {
  const n = Number.parseInt(code.slice(1), 16);
  return rgb((n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff);
};

const P = {
  ink: hex("#0a0a14"),
  black: hex("#1a1a26"),
  sheen: hex("#2e3044"),
  rim: hex("#5a6280"),
  white: hex("#f8f8f8"),
  whiteShade: hex("#c4c8dc"),
  whiteDeep: hex("#8a8ea8"),
  gold: hex("#ffd858"),
  orange: hex("#f8a028"),
  orangeShade: hex("#d06818"),
  orangeInk: hex("#7a3410"),
  sweat: hex("#a0d8ff"),
  sweatInk: hex("#3c78c0"),
};

type SDF = (x: number, y: number) => number;
type Mat = "black" | "white" | "orange" | "eye" | "pupil" | "shine" | "sweat";
type Layer = { mat: Mat; sdf: SDF };

const ellipse =
  (cx: number, cy: number, rx: number, ry: number, angle = 0): SDF =>
  (x, y) => {
    const [dx, dy] = [x - cx, y - cy];
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const u = (dx * c + dy * s) / rx;
    const v = (-dx * s + dy * c) / ry;
    return (Math.hypot(u, v) - 1) * Math.min(rx, ry);
  };
const smooth =
  (k: number, ...fs: SDF[]): SDF =>
  (x, y) =>
    fs
      .map((f) => f(x, y))
      .reduce((a, b) => {
        const h = Math.max(k - Math.abs(a - b), 0) / k;
        return Math.min(a, b) - (h * h * k) / 4;
      });
const both =
  (...fs: SDF[]): SDF =>
  (x, y) =>
    Math.max(...fs.map((f) => f(x, y)));
const inset =
  (f: SDF, d: number): SDF =>
  (x, y) =>
    f(x, y) + d;

const W = 72;
const H = 64;
const OX = 6;
const LIGHT = [-0.6, -0.8] as const;

function flipper(px: number, py: number, angle: number): SDF {
  const len = 11.5;
  const [dx, dy] = [Math.sin(angle), Math.cos(angle)];
  return ellipse(px + dx * len, py + dy * len, 4.2, len + 1.5, -angle);
}

function tux(blink: boolean, flap: boolean, worried: boolean): Grid {
  const body = smooth(10, ellipse(36, 17.5, 15, 13.5), ellipse(31.5, 43, 22, 18.5));
  const belly = both(
    inset(body, 1.6),
    smooth(7, ellipse(37, 44.5, 16, 15.5), ellipse(40.5, 31, 9.5, 6)),
    (_x, y) => y - 59.5,
  );
  const eyes = [
    { cx: 35, cy: 14, rx: 5, ry: 6.6, px: 1.5 },
    { cx: 45, cy: 14, rx: 3.9, ry: 6.2, px: 1.2 },
  ];
  const layers: Layer[] = [
    { mat: "black", sdf: flipper(50, 31, 0.32) },
    { mat: "black", sdf: body },
    { mat: "white", sdf: belly },
    { mat: "orange", sdf: ellipse(43, 59.4, 9.5, 3.6, 0.05) },
    { mat: "orange", sdf: ellipse(24.5, 60.4, 10.5, 3.6, -0.04) },
    { mat: "black", sdf: flap ? flipper(15, 33, -2.15) : flipper(14, 31, -0.2) },
  ];
  for (const e of eyes) {
    if (blink) continue;
    layers.push({ mat: "eye", sdf: ellipse(e.cx, e.cy, e.rx, e.ry) });
    layers.push({ mat: "pupil", sdf: ellipse(e.cx + e.px, e.cy + 1, e.rx * 0.5, e.ry * 0.55) });
  }
  const beak = layers.length;
  layers.push({ mat: "orange", sdf: ellipse(44.5, 24.8, 7, 2.7) });
  layers.push({ mat: "orange", sdf: ellipse(45.5, 21.9, 9.6, 3.4, -0.05) });
  if (worried) layers.push({ mat: "sweat", sdf: smooth(2, ellipse(19, 11, 3, 3.2), ellipse(19, 7, 0.9, 2.4)) });

  const label: number[][] = Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x) => layers.findLastIndex((l) => l.sdf(x + 0.5 - OX, y + 0.5) < 0)),
  );
  const at = (x: number, y: number) => label[y]?.[x] ?? -1;
  const N4 = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const me = at(x, y);
        const around = N4.map(([dx, dy]) => at(x + dx, y + dy));
        const same = around.filter((n) => n === me).length;
        if (same >= 2) continue;
        const counts = new Map<number, number>();
        for (const n of around) counts.set(n, (counts.get(n) ?? 0) + 1);
        const [best, count] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? [me, 0];
        const mat = layers[me]?.mat;
        if (count >= 3 && mat !== "pupil" && mat !== "shine" && label[y]) label[y][x] = best;
      }
    }
  }

  const grid: Grid = Array.from({ length: H }, () => Array<number | null>(W).fill(null));
  const dark = (i: number) => i >= 0 && (layers[i]?.mat === "black" || layers[i]?.mat === "pupil");
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = at(x, y);
      const layer = layers[i];
      if (!layer) continue;
      const [cx, cy] = [x + 0.5 - OX, y + 0.5];
      const d = -layer.sdf(cx, cy);
      const gx = layer.sdf(cx + 0.5, cy) - layer.sdf(cx - 0.5, cy);
      const gy = layer.sdf(cx, cy + 0.5) - layer.sdf(cx, cy - 0.5);
      const g = Math.hypot(gx, gy) || 1;
      const lit = (gx * LIGHT[0] + gy * LIGHT[1]) / g;
      const n = N4.map(([dx, dy]) => at(x + dx, y + dy));
      const outside = n.some((j) => j < 0);
      const overBlack = n.some((j) => j < i && dark(j));
      const edgeBehind = n.some((j) => j >= 0 && j < i);
      let c: number;
      switch (layer.mat) {
        case "black":
          if (outside || (edgeBehind && overBlack)) c = outside && lit > 0.55 ? P.sheen : P.ink;
          else if (d < 2.2 && lit > 0.35 && i > 0) c = P.rim;
          else if (d < 4.5 && lit > 0.1 && i > 0) c = P.sheen;
          else c = P.black;
          break;
        case "white":
          c = d < 2.6 && lit < -0.25 ? P.whiteShade : P.white;
          break;
        case "eye":
          c = d < 1.6 && lit < -0.1 ? P.whiteShade : P.white;
          break;
        case "orange":
          if (outside || (edgeBehind && !overBlack)) c = P.orangeInk;
          else if (d < 1.6 && lit > 0.3) c = P.gold;
          else if (d < 1.8 && lit < -0.2) c = P.orangeShade;
          else c = P.orange;
          break;
        case "pupil":
          c = P.ink;
          break;
        case "shine":
          c = P.white;
          break;
        case "sweat":
          c = outside || lit < -0.2 ? P.sweatInk : P.sweat;
      }
      grid[y]?.splice(x, 1, c);
    }
  }
  const put = (x: number, y: number, c: number) => grid[y]?.splice(x + OX, 1, c);
  const get = (x: number, y: number) => grid[y]?.[x + OX];

  // mouth between the mandibles, then the lower mandible a shade darker
  const mouth = (x: number) => {
    const u = (x - 45) / 8.5;
    return Math.round(worried ? 22.7 + 1.6 * u * u : 24.2 - 1.4 * u * u);
  };
  for (let x = 37; x <= 54; x++) {
    const m = mouth(x + 0.5);
    for (let y = m + 1; y < m + 6; y++) {
      if (at(x + OX, y) >= beak && (get(x, y) === P.orange || get(x, y) === P.gold)) put(x, y, P.orangeShade);
    }
    const own = get(x, m);
    if (own === P.orange || own === P.gold || own === P.orangeShade) put(x, m, P.orangeInk);
  }
  put(47, 19, P.orangeShade);
  put(50, 19, P.orangeShade);

  for (const [k, e] of eyes.entries()) {
    if (blink) {
      for (let x = Math.ceil(e.cx - e.rx); x < e.cx + e.rx; x++) {
        const u = (x + 0.5 - e.cx) / e.rx;
        put(x, Math.round(e.cy + 0.8 + 1.6 * (1 - u * u)), P.whiteShade);
      }
    } else {
      put(Math.round(e.cx + e.px - 1.2), Math.round(e.cy - 1.4), P.white);
      if (k === 0) put(Math.round(e.cx + e.px - 1.2), Math.round(e.cy - 0.4), P.white);
    }
    if (worried) {
      const inner = k === 0 ? 1 : -1;
      for (let x = Math.floor(e.cx - e.rx); x <= e.cx + e.rx; x++) {
        const t = ((x + 0.5 - e.cx) / e.rx) * inner;
        const lid = Math.round(e.cy - e.ry * 0.55 - 1.8 * t);
        for (let y = lid - 4; y < lid; y++) if (get(x, y) === P.white || get(x, y) === P.whiteShade) put(x, y, P.black);
        if (get(x, lid) === P.white) put(x, lid, P.ink);
        if (Math.abs(t) < 0.85) put(x, lid - 2, P.whiteShade);
      }
    }
  }
  if (worried) put(18, 10, P.white);
  return grid;
}

const frames = {
  rest: tux(false, false, false),
  blink: tux(true, false, false),
  flap: tux(false, true, false),
  "blink-flap": tux(true, true, false),
  "worried-rest": tux(false, false, true),
  "worried-blink": tux(true, false, true),
};
await writeSheet(import.meta.dir, "tux-script", frames, [34 + OX, 63], true);
