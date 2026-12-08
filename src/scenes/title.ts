/** The Title screen: Tux, the TUXBATTLE logo and a blinking PRESS START. Any key, click or tap starts. */

import { ARENAS, type Arena } from "../arenas";
import { blit, drawText, fillRect, hex, textWidth, tintRect } from "../draw";
import { idlePose } from "../field";
import type { Framebuffer } from "../framebuffer";
import type { Game, Scene } from "../game";
import type { Input } from "../input";
import { PANEL_Y } from "../menu";
import { BLACK, DARK_TEXT, TEXT, WHITE } from "../palette";
import { frame } from "../sprites";

const LOGO = "TUXBATTLE";
const LOGO_SCALE = 3;

export class TitleScene implements Scene {
  private clock = 0;
  private readonly arena: Arena = ARENAS[0] as Arena;

  constructor(private readonly game: Game) {}

  update(dt: number): void {
    this.clock += dt;
  }

  draw(fb: Framebuffer): void {
    const t = this.clock;
    this.arena.draw(fb, { t, alarm: false, low: false, spike: 0, weather: false });
    fillRect(fb, 0, PANEL_Y, fb.width, fb.height - PANEL_Y, hex("#1a2638"));
    tintRect(fb, 0, 0, fb.width, fb.height, hex("#05070c"), 0.55);
    this.arena.platform(fb, 120, 128, 50, 9, "RESPONDER");
    const sheet = this.game.sheets.tux;
    const { name, bob } = idlePose("tux", t);
    blit(fb, frame(sheet, name), 120 - sheet.anchor[0], 130 - sheet.anchor[1] + bob);
    const logoX = (fb.width - textWidth(LOGO) * LOGO_SCALE) / 2;
    drawText(fb, LOGO, logoX, 18, hex("#ffd040"), hex("#a04010"), LOGO_SCALE);
    const subtitle = "Tux vs. trouble in production";
    drawText(fb, subtitle, (fb.width - textWidth(subtitle)) / 2, 50, TEXT, BLACK);
    if (t % 1 < 0.6) {
      const prompt = "PRESS START";
      drawText(fb, prompt, (fb.width - textWidth(prompt)) / 2, 146, WHITE, DARK_TEXT);
    }
  }

  input(input: Input): void {
    if ("pointer" in input && input.pointer.kind === "hover") return;
    this.game.start();
  }
}
