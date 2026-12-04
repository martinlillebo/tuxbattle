/** What the Finales draw over the field: the FILED stamp on its ticket, and the kernel panic's text console. */

import { type AnimationContext, shakeScreen } from "./animations";
import { FIELD_HEIGHT, FIELD_WIDTH } from "./arenas";
import { TAIL } from "./chrome";
import { drawText, drawTiny, fillRect, hex, hline, strokeRect, tintRect } from "./draw";
import { BOX_WIDTH, BOXES, ICONS } from "./field";
import { type Color, type Framebuffer, WIDTH } from "./framebuffer";
import type { Rect } from "./input";
import type { Outcome } from "./model";
import { LED_GREEN } from "./palette";
import { type Script, sleep, tween } from "./script";

/** Drawn over the field after the banner, under the toast and the icons. */
export interface Finale {
  draw(fb: Framebuffer, t: number): void;
}

export const STAMP_TEXT = "FILED";
/** The stamp's text scales: slammed on big, then smaller, then flat on the ticket. */
export const STAMP_SCALES = [4, 3, 2] as const;
const STAMP_INK = hex("#e8202c");
const TICKET_PAPER = hex("#f6eed8");
const TICKET_EDGE = hex("#b8a888");
const TICKET_TEXT = hex("#8a7e68");
export const TICKET = { w: 84, h: 30 };

/** A cream ticket at `rect`, with the red FILED stamp on it once `scale` is set. Bigger slam frames may overflow it. */
export class StampCard implements Finale {
  /** 0 while the stamp hasn't landed yet. */
  scale = 0;

  constructor(readonly rect: Rect) {}

  draw(fb: Framebuffer): void {
    const { x: left, y: top, w: tw, h: th } = this.rect;
    fillRect(fb, left, top, tw, th, TICKET_PAPER);
    strokeRect(fb, left, top, tw, th, TICKET_EDGE);
    drawTiny(fb, "BUG-1337", left + 4, top + 3, TICKET_TEXT);
    hline(fb, left + 4, top + 9, tw - 8, TICKET_EDGE);
    if (this.scale === 0) return;
    const s = this.scale;
    const w = STAMP_TEXT.length * 6 * s - s;
    const h = 7 * s;
    const pad = 2;
    const cx = Math.round(left + tw / 2);
    const cy = Math.round(top + 10 + (th - 10) / 2);
    const x = cx - Math.round(w / 2);
    const y = cy - Math.round(h / 2);
    drawText(fb, STAMP_TEXT, x, y, STAMP_INK, undefined, s);
    strokeRect(fb, x - pad, y - pad, w + 2 * pad, h + 2 * pad, STAMP_INK);
    strokeRect(fb, x - pad - 1, y - pad - 1, w + 2 * pad + 2, h + 2 * pad + 2, STAMP_INK);
  }
}

// ---- the kernel panic ----

/** The panic when the Responder, running as PID 1 under its content id, segfaults. */
export const kernelPanic = (comm: string): string[] => [
  `[ 1337.042001] ${comm}[1]: segfault at 0 ip 000055d0deadbeef sp 00007ffc0ffee010 error 4 in ${comm}[55d0deadb000+2000]`,
  "[ 1337.042117] Kernel panic - not syncing: Attempted to kill init! exitcode=0x0000000b",
  `[ 1337.042203] CPU: 0 PID: 1 Comm: ${comm} Not tainted 6.12.0-tux #1`,
  "[ 1337.042288] Hardware name: Tuxbattle Server Room/Rack 42, BIOS 1.0 11/03/2026",
  "[ 1337.042371] Call Trace:",
  "[ 1337.042402]  <TASK>",
  "[ 1337.042455]  dump_stack_lvl+0x5d/0x80",
  "[ 1337.042512]  panic+0x118/0x2e0",
  "[ 1337.042570]  do_exit.cold+0x15/0x15",
  "[ 1337.042631]  do_group_exit+0x2d/0x80",
  "[ 1337.042688]  get_signal+0x8a3/0x8b0",
  "[ 1337.042741]  </TASK>",
  "[ 1337.042902] Kernel Offset: disabled",
  "[ 1337.043011] ---[ end Kernel panic - not syncing: Attempted to kill init! exitcode=0x0000000b ]---",
];

export const CONSOLE_COLUMNS = 40;
const LINE_HEIGHT = 9;
/** Pixels at the top the console leaves to the icons. */
const TOP = 12;
const KEYS_HEIGHT = 12;
const KEYS_Y = FIELD_HEIGHT - KEYS_HEIGHT;
export const CONSOLE_ROWS = Math.floor((KEYS_Y - 1 - TOP) / LINE_HEIGHT);
export const LED_SECONDS = 0.2;
const CONSOLE_TEXT = hex("#aaaaaa");
const KEYS_BG = hex("#1c1c22");
const KEYS_LABEL = hex("#8a8a94");
const LED_ON = LED_GREEN;
const LED_OFF = hex("#2c3a30");
const BLACK = 0xff000000;

export interface Leds {
  num: boolean;
  caps: boolean;
  scroll: boolean;
}

/** The keyboard LEDs at time `t`: Linux blinks Caps and Scroll Lock together while it hangs. */
export function leds(t: number): Leds {
  const on = Math.floor(t / LED_SECONDS) % 2 === 0;
  return { num: false, caps: on, scroll: on };
}

export class PanicConsole implements Finale {
  /** How far the field has faded to black, 0 to 1. */
  fade = 0;
  private lines: string[] = [];
  private shown: string[] = [];

  /** Print a line, hard-wrapped at the screen's width. */
  print(line: string): void {
    const chars = [...line];
    for (let i = 0; i < Math.max(1, chars.length); i += CONSOLE_COLUMNS) {
      this.lines.push(chars.slice(i, i + CONSOLE_COLUMNS).join(""));
    }
    this.shown = this.lines.slice(-CONSOLE_ROWS);
  }

  /** Every row printed so far, wrapped. */
  get printed(): readonly string[] {
    return this.lines;
  }

  /** The rows still on screen: the last ones, as the console scrolls. */
  get visible(): readonly string[] {
    return this.shown;
  }

  draw(fb: Framebuffer, t: number): void {
    if (this.fade < 1) {
      tintRect(fb, 0, 0, FIELD_WIDTH, FIELD_HEIGHT, BLACK, this.fade);
      return;
    }
    fillRect(fb, 0, 0, FIELD_WIDTH, FIELD_HEIGHT, BLACK);
    for (let row = 0; row < this.shown.length; row++) {
      drawText(fb, this.shown[row] ?? "", 0, TOP + row * LINE_HEIGHT, CONSOLE_TEXT);
    }
    this.drawKeys(fb, t);
  }

  private drawKeys(fb: Framebuffer, t: number): void {
    fillRect(fb, 0, KEYS_Y, FIELD_WIDTH, KEYS_HEIGHT, KEYS_BG);
    const state = leds(t);
    let x = 4;
    const key = (label: string, lit: boolean) => {
      drawTiny(fb, label, x, KEYS_Y + 3, KEYS_LABEL);
      x += label.length * 4 + 2;
      drawLed(fb, x, KEYS_Y + 3, lit ? LED_ON : LED_OFF);
      x += 12;
    };
    key("NUM", state.num);
    key("CAPS", state.caps);
    key("SCROLL", state.scroll);
  }
}

function drawLed(fb: Framebuffer, x: number, y: number, color: Color): void {
  fillRect(fb, x, y, 5, 5, color);
}

const CONFETTI = ["#ff5a6a", "#ffd040", "#5ad86a", "#5aa8ff", "#ff9ad8", "#ffffff"].map(hex);

/** What plays after the banner: confetti, the FILED stamp, or the kernel panic. */
export function* playFinale(ctx: AnimationContext, outcome: Outcome, responderId: string): Script {
  const field = ctx.field;
  switch (outcome) {
    case "won":
      field.effects.confetti(WIDTH, CONFETTI);
      break;
    case "caught": {
      const top = ICONS.menu.y + ICONS.menu.h + 2;
      const bannerTop = BOXES.OPPONENT.y + BOXES.OPPONENT.h;
      const left = BOXES.OPPONENT.x + BOX_WIDTH + TAIL;
      const w = TICKET.w;
      const x = Math.max(left, Math.min(WIDTH - w - 2, Math.round(field.tracker.home.x - w / 2)));
      const card = new StampCard({ x, y: top, w, h: Math.min(TICKET.h, bannerTop - top) });
      field.finale = card;
      for (const scale of STAMP_SCALES) {
        card.scale = scale;
        yield* sleep(0.1);
      }
      yield* shakeScreen(ctx);
      yield* sleep(0.3);
      break;
    }
    case "lost": {
      const console = new PanicConsole();
      field.finale = console;
      yield* tween(0.5, (p) => {
        console.fade = p;
      });
      for (const line of kernelPanic(responderId)) {
        console.print(line);
        yield* sleep(0.08);
      }
      break;
    }
    case "fled":
      break;
  }
}
