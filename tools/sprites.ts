/**
 * Writes every sprite sheet, pixelled by hand in art/ (ADR 0005), as a palette-indexed PNG plus `sheets.json`
 * (frame names, frame size and anchor) to src/sprites/.
 *
 * Usage: bun tools/sprites.ts
 */
import { join } from "node:path";
import { bug } from "../art/bug";
import { dns } from "../art/dns";
import { expiredCert } from "../art/expired_cert";
import { forkBomb } from "../art/fork_bomb";
import type { Art } from "../art/grid";
import { heisenbug } from "../art/heisenbug";
import { tracker } from "../art/tracker";
import { tux } from "../art/tux";
import type { SheetInfo } from "../src/sprites";
import { writeSheet } from "./sheet";

const sheets: Record<string, Art> = {
  tux,
  bug,
  heisenbug,
  fork_bomb: forkBomb,
  expired_cert: expiredCert,
  dns,
  tracker,
};

const out = join(import.meta.dir, "..", "src", "sprites");
const meta: Record<string, SheetInfo> = {};
for (const [name, art] of Object.entries(sheets)) meta[name] = await writeSheet(out, name, art.frames, art.anchor);
await Bun.write(join(out, "sheets.json"), `${JSON.stringify(meta, null, 2)}\n`);
