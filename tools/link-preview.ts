/**
 * Write the images a link to the game shows: `public/favicon.png` (Tux's face, from his sprite) and `public/og.png`
 * (a Battle screenshot for link previews, at 5×).
 *
 * Usage: bun tools/link-preview.ts
 */
import { join } from "node:path";
import { frame, loadSheets } from "../src/sprites";
import { readFile } from "./headless";
import { encodeIndexedPng } from "./png";

const root = join(import.meta.dir, "..");
const FACE = { x: 14, y: 2, size: 32, zoom: 2 };

const tux = frame((await loadSheets(readFile)).tux, "rest");
const side = FACE.size * FACE.zoom;
const pixels = new Uint32Array(side * side);
for (let y = 0; y < side; y++) {
  for (let x = 0; x < side; x++) {
    const sx = FACE.x + Math.floor(x / FACE.zoom);
    const sy = FACE.y + Math.floor(y / FACE.zoom);
    pixels[y * side + x] = tux.pixels[sy * tux.width + sx] ?? 0;
  }
}
await Bun.write(join(root, "public/favicon.png"), encodeIndexedPng({ width: side, height: side, pixels }));

// Tux's git bisect halving towards the Unpatched Server's first bad commit, in the Server room.
const preview = Bun.spawnSync(
  [
    "bun",
    join(root, "tools/preview.ts"),
    join(root, "public/og.png"),
    "--opponent",
    "unpatched_server",
    "--seed",
    "3",
    "--keys",
    "wait 1 4 @0.7",
    "--zoom",
    "5",
  ],
  { stdout: "inherit", stderr: "inherit" },
);
if (preview.exitCode !== 0) process.exit(preview.exitCode);
console.log("wrote public/favicon.png");
