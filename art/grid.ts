/** Hand-pixelled sprites (ADR 0005): frames as strings, one character per pixel, `.` transparent. */
import { rgb } from "../src/framebuffer";
import type { Grid } from "../tools/sheet";

/** A sheet's frames by name, and the point that stands on the platform (the middle of the feet). */
export interface Art {
  frames: Record<string, Grid>;
  anchor: [number, number];
}

/** Rows drawn over the base at (x, y); spaces leave the base showing. */
export type Patch = [x: number, y: number, rows: string[]];

/** A frame: `base` with `patches` drawn over it in order, coloured by `palette` (character → `#rrggbb`). */
export function frame(base: readonly string[], palette: Record<string, string>, ...patches: Patch[]): Grid {
  const rows = base.map((row) => [...row]);
  for (const [x, y, lines] of patches) {
    lines.forEach((line, dy) => {
      [...line].forEach((ch, dx) => {
        if (ch !== " ") (rows[y + dy] as string[])[x + dx] = ch;
      });
    });
  }
  return rows.map((row) =>
    row.map((ch) => {
      if (ch === ".") return null;
      const hex = palette[ch];
      if (!hex) throw new Error(`no colour for ${ch}`);
      const n = Number.parseInt(hex.slice(1), 16);
      return rgb((n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff);
    }),
  );
}
