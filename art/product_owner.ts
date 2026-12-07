/** The Product Owner: a placeholder until the hand-pixelled sheet lands (ADR 0005). */

import type { Grid } from "../tools/sheet";
import { type Art, frame } from "./grid";

const PALETTE: Record<string, string> = { O: "#0c0c14", K: "#33364a", Y: "#ffe060" };

const BASE = [
  ...Array.from({ length: 20 }, () => ".".repeat(60)),
  ...Array.from(
    { length: 34 },
    (_, i) =>
      `${".".repeat(10)}${i % 6 === 0 ? "O".repeat(20) : `O${"K".repeat(18)}O`}${".".repeat(4)}${i < 24 ? `O${"Y".repeat(20)}O` : ".".repeat(22)}${".".repeat(4)}`,
  ),
];

const frames: Record<string, Grid> = {};
for (const name of ["rest", "move1", "rest2", "move2", "rest3"]) {
  frames[name] = frame(BASE, PALETTE);
  frames[`worried-${name}`] = frame(BASE, PALETTE);
}

export const productOwner: Art = { frames, anchor: [20, 53] };
