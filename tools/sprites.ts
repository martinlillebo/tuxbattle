/**
 * Writes every sprite sheet, pixelled by hand in art/ (ADR 0005), as a palette-indexed PNG plus `sheets.json`
 * (frame names, frame size and anchor) to src/sprites/.
 *
 * Usage: bun tools/sprites.ts
 */
import { join } from "node:path";
import { ART } from "../art";
import type { SheetInfo } from "../src/sprites";
import { writeSheet } from "./sheet";

const out = join(import.meta.dir, "..", "src", "sprites");
const meta: Record<string, SheetInfo> = {};
for (const [name, art] of Object.entries(ART)) meta[name] = await writeSheet(out, name, art.frames, art.anchor);
await Bun.write(join(out, "sheets.json"), `${JSON.stringify(meta, null, 2)}\n`);
