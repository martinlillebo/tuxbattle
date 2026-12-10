/** The shift card, after the last Opponent is cleared in the office: the time, what happened to each, and the counts. Any key, click or tap goes to the Title screen. */

import { COMBATANTS, type OpponentId } from "../content";
import { drawText, fillRect, hex, textWidth, tintRect } from "../draw";
import type { Framebuffer } from "../framebuffer";
import type { Game, Scene } from "../game";
import type { Input } from "../input";
import type { Outcome } from "../model";
import { BLACK, TEXT } from "../palette";

export interface Shift {
  /** Seconds since entering the office, Battles included. */
  seconds: number;
  /** The Opponents Won or Caught, in the order they were cleared. */
  cleared: { foe: OpponentId; outcome: Outcome }[];
  reboots: number;
  walkedAway: number;
}

const TITLE = "INCIDENT RESOLVED";
const FADE_IN = 0.4;

export function shiftTime(seconds: number): string {
  const total = Math.floor(seconds);
  const mm = String(Math.floor(total / 60)).padStart(2, "0");
  return `${mm}:${String(total % 60).padStart(2, "0")}`;
}

/** The line for a cleared Opponent: "BUG fixed" or "BUG filed". */
export function clearedLine(foe: OpponentId, outcome: Outcome): string {
  return `${COMBATANTS[foe].name.toUpperCase()} ${outcome === "won" ? "fixed" : "filed"}`;
}

export class ShiftEndScene implements Scene {
  private clock = 0;

  constructor(
    private readonly game: Game,
    readonly shift: Shift,
  ) {}

  /** The lines the card shows below its title, top to bottom. */
  get lines(): string[] {
    const { shift } = this;
    return [
      `Shift: ${shiftTime(shift.seconds)}`,
      ...shift.cleared.map((c) => clearedLine(c.foe, c.outcome)),
      `Reboots: ${shift.reboots}  Walked away: ${shift.walkedAway}`,
    ];
  }

  update(dt: number): void {
    this.clock += dt;
  }

  draw(fb: Framebuffer): void {
    fillRect(fb, 0, 0, fb.width, fb.height, hex("#141c2a"));
    fillRect(fb, 0, 0, fb.width, 4, hex("#202c40"));
    fillRect(fb, 0, fb.height - 4, fb.width, 4, hex("#202c40"));
    const scale = textWidth(TITLE) * 2 <= fb.width - 8 ? 2 : 1;
    drawText(fb, TITLE, (fb.width - textWidth(TITLE) * scale) / 2, 18, hex("#ffd040"), hex("#a04010"), scale);
    const [time, ...rest] = this.lines;
    const counts = rest.pop() ?? "";
    const centred = (text: string, y: number): void =>
      drawText(fb, text, (fb.width - textWidth(text)) / 2, y, TEXT, BLACK);
    centred(time ?? "", 46);
    rest.forEach((line, i) => {
      centred(line, 64 + i * 12);
    });
    centred(counts, 64 + rest.length * 12 + 10);
    if (this.clock < FADE_IN) tintRect(fb, 0, 0, fb.width, fb.height, BLACK, 1 - this.clock / FADE_IN);
  }

  input(input: Input): void {
    if ("pointer" in input && input.pointer.kind === "hover") return;
    this.game.toTitle();
  }
}
