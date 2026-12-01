/** 3 AM: the on-call engineer's dark bedroom, where the phone pages at 03:14. */
import { fillEllipse, fillRect, hex } from "../draw";
import type { Framebuffer } from "../framebuffer";
import { type Arena, FIELD_HEIGHT, FIELD_WIDTH } from "./common";

export class Bedroom implements Arena {
  readonly name = "3 AM";
  readonly weather = "";

  draw(fb: Framebuffer): void {
    fillRect(fb, 0, 0, FIELD_WIDTH, FIELD_HEIGHT, hex("#0a1028"));
  }

  platform(fb: Framebuffer, cx: number, cy: number, rx: number, ry: number): void {
    fillEllipse(fb, cx, cy, rx, ry, hex("#808080"));
  }
}
