/** The Bug Tracker, the capture ball, pixelled by hand (ADR 0005). */
import { type Art, frame } from "./grid";

const PALETTE: Record<string, string> = {
  O: "#18181c",
  H: "#ffffff",
  L: "#8cc0ff",
  B: "#3a7be0",
  b: "#2456a8",
  W: "#f2f2f2",
  g: "#b8bcc8",
  d: "#868a9a",
};

const BASE = [
  "....OOOOOO....",
  "..OOLLLBBBOO..",
  ".OLLHLBBBBBbO.",
  ".OLHLBBBBBBbO.",
  "OLLBBOOOOBBBbO",
  "OBBBOHWWWOBbbO",
  "OOOOOWWWWOOOOO",
  "OOOOOWWWgOOOOO",
  "OWWWOggggOWggO",
  "OWWWWOOOOWWggO",
  ".OWWWWWWWWggO.",
  ".OgWWWWWWggdO.",
  "..OOggggddOO..",
  "....OOOOOO....",
];

export const tracker: Art = { frames: { rest: frame(BASE, PALETTE) }, anchor: [7, 14] };
