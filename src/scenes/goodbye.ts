/** The goodbye card after NO to "play again": the Arena, the Responder just played, a thank-you. Any key, click or tap goes to the Title screen. */

import { ARENAS } from "../arenas";
import type { CombatantId } from "../content";
import { blit, drawText, fillRect, hex, textWidth, tintRect } from "../draw";
import { idlePose } from "../field";
import type { Framebuffer } from "../framebuffer";
import type { Game, Scene } from "../game";
import type { Input } from "../input";
import { PANEL_Y } from "../menu";
import { BLACK, TEXT } from "../palette";
import { frame, sheetFor } from "../sprites";

const THANKS = "Thanks for playing!";
const SLEEP = "The pager is quiet. Go to sleep.";

export class GoodbyeScene implements Scene {
  private clock = 0;

  constructor(
    private readonly game: Game,
    private readonly responder: CombatantId,
  ) {}

  update(dt: number): void {
    this.clock += dt;
  }

  draw(fb: Framebuffer): void {
    const t = this.clock;
    const arena = ARENAS[this.game.arenaShowing] ?? ARENAS[0];
    arena?.draw(fb, { t, alarm: false, low: false, spike: 0, weather: false });
    fillRect(fb, 0, PANEL_Y, fb.width, fb.height - PANEL_Y, hex("#1a2638"));
    tintRect(fb, 0, 0, fb.width, fb.height, hex("#05070c"), 0.55);
    arena?.platform(fb, 120, 128, 50, 9, "RESPONDER");
    const sheet = sheetFor(this.game.sheets, this.responder);
    const { name, bob } = idlePose(this.responder, t);
    blit(fb, frame(sheet, name), 120 - sheet.anchor[0], 130 - sheet.anchor[1] + bob);
    const scale = textWidth(THANKS) * 2 <= fb.width - 8 ? 2 : 1;
    drawText(fb, THANKS, (fb.width - textWidth(THANKS) * scale) / 2, 22, hex("#ffd040"), hex("#a04010"), scale);
    drawText(fb, SLEEP, (fb.width - textWidth(SLEEP)) / 2, 50, TEXT, BLACK);
  }

  input(input: Input): void {
    if ("pointer" in input && input.pointer.kind === "hover") return;
    this.game.toTitle();
  }
}
