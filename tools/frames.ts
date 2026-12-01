/**
 * Render a sheet's frames from art/ side by side, on a dark (Server room) and a light (grass) background, for
 * judging hand-pixelled art without running the game.
 *
 * Usage: bun tools/frames.ts NAME OUT.png [--zoom N] [--only rest,worried-rest]
 */
import { parseArgs } from "node:util";
import type { Art } from "../art/grid";
import { rgb } from "../src/framebuffer";
import { encodePng } from "./png";

const { values, positionals } = parseArgs({
  args: Bun.argv.slice(2),
  allowPositionals: true,
  options: { zoom: { type: "string", default: "4" }, only: { type: "string", default: "" } },
});
const [name, out] = positionals;
if (!name || !out) throw new Error("usage: bun tools/frames.ts NAME OUT.png [--zoom N] [--only a,b]");

const camel = name.replace(/_(.)/g, (_, c: string) => c.toUpperCase());
const art: Art = (await import(`../art/${name}.ts`))[camel];
const only = values.only ? values.only.split(",") : Object.keys(art.frames);
const grids = only.map((frame) => {
  const grid = art.frames[frame];
  if (!grid) throw new Error(`no frame ${frame} in ${name}: ${Object.keys(art.frames).join(", ")}`);
  return grid;
});
const fw = Math.max(...grids.map((g) => g[0]?.length ?? 0)) + 2;
const fh = Math.max(...grids.map((g) => g.length)) + 2;
const backgrounds = [rgb(0x26, 0x2c, 0x3c), rgb(0x70, 0x90, 0x60)];
const width = fw * grids.length;
const height = fh * backgrounds.length;
const pixels = new Uint32Array(width * height);
backgrounds.forEach((bg, row) => {
  grids.forEach((grid, i) => {
    for (let y = 0; y < fh; y++) {
      for (let x = 0; x < fw; x++) pixels[(row * fh + y) * width + i * fw + x] = grid[y - 1]?.[x - 1] ?? bg;
    }
  });
});
await Bun.write(out, encodePng({ width, height, pixels }, Number(values.zoom)));
console.log(`wrote ${out}: ${only.join(" ")}`);
