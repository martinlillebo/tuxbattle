/** Writing sprite sheets: frames cropped to one common box, saved as a palette-indexed PNG plus its layout. */
import { join } from "node:path";
import type { Picture } from "../src/draw";
import type { SheetInfo } from "../src/sprites";
import { encodeIndexedPng } from "./png";

/** A frame's pixels as packed colours (see `rgb()`), `null` where transparent. */
export type Grid = (number | null)[][];

/**
 * All frames cropped to their common bounding box, so the body never jumps between frames. `anchor` (the point
 * that stands on the platform: the middle of the feet) is given in the frames' uncropped coordinates.
 */
export function buildSheet(
  frames: Record<string, Grid>,
  anchor: [number, number],
): { picture: Picture; info: SheetInfo } {
  const grids = Object.values(frames);
  let [x0, y0, x1, y1] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, -1, -1];
  for (const grid of grids) {
    grid.forEach((row, y) => {
      row.forEach((p, x) => {
        if (p !== null) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
      });
    });
  }
  const width = x1 - x0 + 1;
  const height = y1 - y0 + 1;
  const picture = { width: width * grids.length, height, pixels: new Uint32Array(width * grids.length * height) };
  grids.forEach((grid, i) => {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) picture.pixels[y * picture.width + i * width + x] = grid[y0 + y]?.[x0 + x] ?? 0;
    }
  });
  const info = { frames: Object.keys(frames), width, height, anchor: [anchor[0] - x0, anchor[1] - y0] };
  return { picture, info };
}

/** Writes `DIR/NAME.png`, and returns the layout for `sheets.json` (or for `NAME.json`, with `standalone`). */
export async function writeSheet(
  dir: string,
  name: string,
  frames: Record<string, Grid>,
  anchor: [number, number],
  standalone = false,
): Promise<SheetInfo> {
  const { picture, info } = buildSheet(frames, anchor);
  await Bun.write(join(dir, `${name}.png`), encodeIndexedPng(picture));
  if (standalone) await Bun.write(join(dir, `${name}.json`), `${JSON.stringify(info, null, 2)}\n`);
  console.log(
    `${name}.png: ${info.frames.length} frames of ${info.width}×${info.height}, anchor ${info.anchor.join(",")}`,
  );
  return info;
}
