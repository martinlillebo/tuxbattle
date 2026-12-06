/** Props: what a Move animation draws on the field for a moment: git bisect's commits, a calendar page, an arrow. */

import { drawTiny, fillRect, hex, mix, tinyWidth } from "./draw";
import type { Color, Framebuffer } from "./framebuffer";
import { GOLD, TEXT } from "./palette";

/** Something drawn over the Combatants and under the effects. */
export type Prop = (fb: Framebuffer) => void;

export const COMMIT = TEXT;
export const COMMIT_GOOD = hex("#5ad86a");
export const COMMIT_BAD = hex("#9a3a44");
export const FIRST_BAD = hex("#ff3030");
export const PROBE = GOLD;
const GRAPH_LINE = hex("#8898b0");
const PANE = hex("#101418");

const BINDING = hex("#3a3a44");
export const PAGE_HEADER = hex("#d82828");
const PAGE_HEADER_TEXT = hex("#fff8f0");
const PAGE = hex("#f8f6ec");
const PAGE_TEXT = hex("#202028");
export const PUSH_EDGE = hex("#ff5a1a");
const PUSH_CORE = GOLD;
const PUSH_GHOST = hex("#a03010");

export const DAY = "FRI";
export const TIME = "16:55";
export const DOT = 4;

/** Where `count` commits go between `left` and `right`: evenly spread and centred. Returns each one's left edge. */
export function commitRow(left: number, right: number, count: number): number[] {
  const room = Math.floor((right - left - DOT) / Math.max(1, count - 1));
  const spacing = Math.max(DOT + 1, Math.min(8, room));
  const width = spacing * (count - 1) + DOT;
  const start = Math.round((left + right - width) / 2);
  return Array.from({ length: count }, (_, i) => start + i * spacing);
}

/** A round commit, DOT pixels across, its top left at (x, y). */
export function drawCommit(fb: Framebuffer, x: number, y: number, color: Color): void {
  for (let dy = 0; dy < DOT; dy++) {
    for (let dx = 0; dx < DOT; dx++) {
      if ((dx === 0 || dx === DOT - 1) && (dy === 0 || dy === DOT - 1)) continue;
      fb.set(x + dx, y + dy, color);
    }
  }
}

/** A `git log --graph` row on a dark terminal strip: commits joined by a line, the dots' top at `y`. */
export function drawCommits(fb: Framebuffer, xs: number[], y: number, colors: Color[]): void {
  const first = xs[0];
  const last = xs[xs.length - 1];
  if (first === undefined || last === undefined) return;
  fillRect(fb, first - 3, y - 1, last + DOT - first + 6, DOT + 2, PANE);
  fillRect(fb, first + DOT, y + Math.floor(DOT / 2), last - first - DOT, 1, GRAPH_LINE);
  xs.forEach((x, i) => {
    drawCommit(fb, x, y, colors[i] ?? COMMIT);
  });
}

export const PAGE_SIZE = { width: tinyWidth(TIME) + 2, binding: 2, header: 10, body: 12 };
export const PAGE_HEIGHT = PAGE_SIZE.binding + PAGE_SIZE.header + PAGE_SIZE.body;

/** A tear-off desk calendar page: a binding strip, a red FRI header, and 16:55 on white, its colon ticking. */
export function drawCalendarPage(fb: Framebuffer, left: number, top: number, colon: boolean): void {
  const { width, binding, header, body } = PAGE_SIZE;
  fillRect(fb, left, top, width, binding, BINDING);
  fillRect(fb, left, top + binding, width, header, PAGE_HEADER);
  fillRect(fb, left, top + binding + header, width, body, PAGE);
  const centre = (text: string) => left + Math.floor((width - tinyWidth(text)) / 2);
  drawTiny(fb, DAY, centre(DAY), top + binding + Math.floor((header - 5) / 2), PAGE_HEADER_TEXT);
  drawTiny(
    fb,
    colon ? TIME : TIME.replace(":", " "),
    centre(TIME),
    top + binding + header + Math.floor((body - 5) / 2),
    PAGE_TEXT,
  );
}

/** `git push --force` as a fat flaming arrow pointing along `angle` (radians), its tip at (tipX, tipY). */
export function drawPushArrow(fb: Framebuffer, tipX: number, tipY: number, angle: number, ghost = false): void {
  const [length, head, shaft, spread] = [20, 9, 2, 6];
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  const inside = (px: number, py: number): boolean => {
    const u = (px - tipX) * ux + (py - tipY) * uy;
    const v = Math.abs(-(px - tipX) * uy + (py - tipY) * ux);
    if (u >= -head && u <= 0) return v <= (spread * -u) / head;
    return u >= -length && u < -head && v <= shaft;
  };
  const reach = length + spread;
  for (let py = Math.floor(tipY - reach); py <= Math.ceil(tipY + reach); py++) {
    for (let px = Math.floor(tipX - reach); px <= Math.ceil(tipX + reach); px++) {
      const [cx, cy] = [px + 0.5, py + 0.5];
      if (!inside(cx, cy)) continue;
      const edge = ![
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].every(([dx, dy]) => inside(cx + (dx ?? 0), cy + (dy ?? 0)));
      const color = edge ? PUSH_EDGE : PUSH_CORE;
      fb.set(px, py, ghost ? mix(color, PUSH_GHOST, 0.6) : color);
    }
  }
}

const HUNK_HEADER = hex("#6ab4ff");
const HUNK_DEL = hex("#e85a5a");
const HUNK_ADD = hex("#5ad86a");

/** Each diff row's code as bar lengths in pixels: `@@`, two removed lines, two added. */
const HUNK_ROWS: { marker: "@" | "-" | "+"; bars: number[] }[] = [
  { marker: "@", bars: [10, 5] },
  { marker: "-", bars: [6, 8, 4] },
  { marker: "-", bars: [10, 5] },
  { marker: "+", bars: [6, 8, 5] },
  { marker: "+", bars: [8, 5, 3] },
];
export const HUNK_SIZE = { width: 32, row: 6, pad: 2 };
export const HUNK_HEIGHT = HUNK_ROWS.length * HUNK_SIZE.row + HUNK_SIZE.pad * 2;

/**
 * A diff hunk on a dark pane: a light-blue `@@` header, two red `-` rows, two green `+` rows, each code line a few bars.
 * `shown` rows are drawn (fractions don't count); `wiped` (0..1) blanks the red rows left to right; `fold` (0..1) shrinks the pane towards its centre, hiding the rows once past 0.4.
 */
export function drawDiffHunk(fb: Framebuffer, left: number, top: number, shown: number, wiped = 0, fold = 0): void {
  const { width, row, pad } = HUNK_SIZE;
  if (fold > 0.4) {
    const squash = (fold - 0.4) / 0.6;
    const w = Math.max(0, Math.round(width * (1 - squash)));
    const h = Math.max(0, Math.round(HUNK_HEIGHT * (1 - squash)));
    fillRect(fb, left + (width - w) / 2, top + (HUNK_HEIGHT - h) / 2, w, h, PANE);
    return;
  }
  fillRect(fb, left, top, width, HUNK_HEIGHT, PANE);
  const rows = Math.min(HUNK_ROWS.length, Math.floor(shown));
  for (let i = 0; i < rows; i++) {
    const { marker, bars } = HUNK_ROWS[i] ?? { marker: "@" as const, bars: [] };
    const y = top + pad + i * row;
    const color = marker === "@" ? HUNK_HEADER : marker === "-" ? HUNK_DEL : HUNK_ADD;
    if (marker !== "@") fillRect(fb, left + 2, y + 2, 3, 1, color);
    if (marker === "+") fillRect(fb, left + 3, y + 1, 1, 3, color);
    if (marker === "@") fillRect(fb, left + 2, y + 2, 2, 1, color);
    let x = left + 7;
    const wipeTo = left + 7 + Math.round((width - 9) * wiped);
    for (const bar of bars) {
      fillRect(fb, x, y + 1, bar, 3, color);
      x += bar + 2;
    }
    if (marker === "-" && wiped > 0) {
      fillRect(fb, left + 7, y + 1, wipeTo - left - 7, 3, PANE);
      fillRect(fb, left + 2, y + 2, wipeTo - left - 2, 1, HUNK_DEL);
    }
  }
}

const CARD = hex("#f8f6ec");
const CARD_HEADER = hex("#2a4a7a");
const CARD_HEADER_TEXT = hex("#f8f6ec");
const CARD_TEXT = hex("#202028");
const BOX_EDGE = hex("#6a7488");
export const TICK = hex("#1fae3a");

export const CONTROLS = ["1.1.1", "5.2.4", "6.1.10"];
export const CARD_SIZE = { width: tinyWidth("6.1.10") + 13, header: 8, row: 8, pad: 2, box: 5 };
export const CARD_HEIGHT = CARD_SIZE.header + CONTROLS.length * CARD_SIZE.row + CARD_SIZE.pad;

/** A CIS benchmark checklist card: a `CIS L2` header and three controls, each with a box that is ticked once `ticks` (0..3) reaches it. */
export function drawChecklist(fb: Framebuffer, left: number, top: number, ticks: number): void {
  const { width, header, row, pad, box } = CARD_SIZE;
  fillRect(fb, left, top, width, CARD_HEIGHT, CARD);
  fillRect(fb, left, top, width, header, CARD_HEADER);
  drawTiny(fb, "CIS L2", left + Math.floor((width - tinyWidth("CIS L2")) / 2), top + 1, CARD_HEADER_TEXT);
  CONTROLS.forEach((id, i) => {
    const y = top + header + pad + i * row - 1;
    const x = left + 3;
    fillRect(fb, x, y, box, box, BOX_EDGE);
    fillRect(fb, x + 1, y + 1, box - 2, box - 2, CARD);
    if (ticks >= i + 1) {
      for (const [dx, dy] of [
        [0, 2],
        [1, 3],
        [2, 2],
        [3, 1],
        [4, 0],
      ] as const) {
        fb.set(x + dx, y + dy, TICK);
        fb.set(x + dx, y + dy + 1, TICK);
      }
    }
    drawTiny(fb, id, x + box + 3, y, CARD_TEXT);
  });
}

const TERM_EDGE = hex("#2e3a48");
const TERM_TEXT = hex("#d8e0e8");
const TERM_GREEN = hex("#5ad86a");
const TERM_RED = hex("#e85a5a");
const TERM_BLUE = hex("#6a9cff");
const SIGNAL = hex("#ff3030");
const SIGNAL_GHOST = hex("#8a2028");

/** The few glyphs the terminal props need that the 3×5 font lacks. */
const TERM_GLYPHS: Record<string, string> = {
  "*": "#.#,.#.,#.#,...,...",
  $: ".#.,.##,##.,.##,.#.",
  "~": "...,##.,.##,...,...",
};

/** Tiny text with a few extra glyphs (`*`, `$`, `~`). */
function termText(fb: Framebuffer, text: string, x: number, y: number, color: Color): void {
  [...text].forEach((ch, i) => {
    const glyph = TERM_GLYPHS[ch];
    if (!glyph) {
      drawTiny(fb, ch, x + i * 4, y, color);
      return;
    }
    glyph.split(",").forEach((row, r) => {
      for (let c = 0; c < row.length; c++) if (row[c] === "#") fb.set(x + i * 4 + c, y + r, color);
    });
  });
}

function termPane(fb: Framebuffer, left: number, top: number, width: number, height: number): void {
  fillRect(fb, left, top, width, height, TERM_EDGE);
  fillRect(fb, left + 1, top + 1, width - 2, height - 2, PANE);
}

/** The first `count` characters of each line (a command typed across lines). */
function typedLines(lines: string[], count: number): string[] {
  let left = Math.max(0, Math.floor(count));
  return lines.map((line) => {
    const part = line.slice(0, left);
    left -= part.length;
    return part;
  });
}

export const KILL_LINES = ["KILL -9 42"];
export const KILL_CHARS = KILL_LINES.join("").length;
export const KILL_SIZE = { width: tinyWidth("KILL -9 42") + 13, height: 11 };

/** A dark terminal strip: a green `$` and `kill -9 42`, `typed` characters of it (blinking cursor when `cursor`). */
export function drawKillStrip(fb: Framebuffer, left: number, top: number, typed: number, cursor: boolean): void {
  termPane(fb, left, top, KILL_SIZE.width, KILL_SIZE.height);
  termText(fb, "$", left + 3, top + 3, TERM_GREEN);
  const lines = typedLines(KILL_LINES, typed);
  lines.forEach((line, i) => {
    drawTiny(fb, line, left + 11, top + 3 + i * 6, TERM_TEXT);
  });
  if (cursor) {
    const row = Math.max(0, lines.filter((l) => l.length > 0).length - 1);
    fillRect(fb, left + 11 + tinyWidth(lines[row] ?? "") + (lines[row] ? 1 : 0), top + 3 + row * 6, 3, 5, TERM_TEXT);
  }
}

/** A red lock-on reticle: a ring with four ticks, centred on (cx, cy). */
export function drawCrosshair(fb: Framebuffer, cx: number, cy: number, radius: number): void {
  const r = Math.max(2, Math.round(radius));
  for (let y = -r - 1; y <= r + 1; y++) {
    for (let x = -r - 1; x <= r + 1; x++) {
      const d = Math.hypot(x, y);
      if (d >= r - 0.5 && d < r + 0.5) fb.set(Math.round(cx) + x, Math.round(cy) + y, SIGNAL);
    }
  }
  for (let i = 2; i <= 5; i++) {
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      fb.set(Math.round(cx) + dx * (r + i - 3), Math.round(cy) + dy * (r + i - 3), SIGNAL);
    }
  }
}

const BOLT = ["...##", "..##.", ".###.", "####.", "..##.", ".##..", "##..."];
export const BOLT_SIZE = { width: 5, height: BOLT.length };

/** A red lightning bolt (the signal), its top left at (x, y). */
export function drawSignalBolt(fb: Framebuffer, x: number, y: number, ghost = false): void {
  BOLT.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === "#") fb.set(x + c, y + r, ghost ? SIGNAL_GHOST : SIGNAL);
  });
}

export const SERVICE_STATES = [
  { word: "FAILED", color: TERM_RED },
  { word: "ACTIVATING", color: GOLD },
  { word: "ACTIVE", color: TERM_GREEN },
] as const;
export const SERVICE_SIZE = { width: tinyWidth("ACTIVATING") + 5, height: 17 };

/** A `systemctl status` card: a dot and `PROD`, and the state word `state` (0 failed, 1 activating, 2 active) in its colour. */
export function drawServiceCard(fb: Framebuffer, left: number, top: number, state: 0 | 1 | 2): void {
  const { word, color } = SERVICE_STATES[state];
  termPane(fb, left, top, SERVICE_SIZE.width, SERVICE_SIZE.height);
  drawCommit(fb, left + 3, top + 3, color);
  drawTiny(fb, "PROD", left + 9, top + 3, TERM_TEXT);
  drawTiny(fb, word, left + 3, top + 10, color);
}

export const VI_SIZE = { width: 34, rows: 4, row: 6 };
export const VI_HEIGHT = VI_SIZE.rows * VI_SIZE.row + 4;
export const VI_COMMAND = ":WQ!";

/** A vi window: blue `~` rows and a command line at the bottom with `typed` characters of `:wq!`. */
export function drawViPane(fb: Framebuffer, left: number, top: number, rows: number, typed: number): void {
  const { width, row } = VI_SIZE;
  termPane(fb, left, top, width, VI_HEIGHT);
  for (let i = 0; i < Math.min(rows, VI_SIZE.rows - 1); i++) termText(fb, "~", left + 3, top + 3 + i * row, TERM_BLUE);
  const text = VI_COMMAND.slice(0, Math.max(0, Math.floor(typed)));
  drawTiny(fb, text, left + 3, top + 3 + (VI_SIZE.rows - 1) * row, TERM_TEXT);
}

export const CRON_LINE = "*/5 * * * *";
export const CRON_SIZE = { width: tinyWidth(CRON_LINE) + 6, height: 11 };

/** A crontab strip with `typed` characters of the line `CRON_LINE` in green. */
export function drawCronStrip(fb: Framebuffer, left: number, top: number, typed: number): void {
  termPane(fb, left, top, CRON_SIZE.width, CRON_SIZE.height);
  termText(fb, CRON_LINE.slice(0, Math.max(0, Math.floor(typed))), left + 3, top + 3, TERM_GREEN);
}

const ZAP_CORE = hex("#e8fffc");
const ZAP_GLOW = hex("#5ef0e0");
/** How far each kink of a zap strays from the straight line, in two shapes it flickers between. */
const ZAP_KINKS = [
  [0, -2, 1, -1, 2, -1, 0],
  [0, 1, -2, 2, -1, 1, 0],
];

/** An Automation's zap: a jagged cyan arc from (x0, y0) to (x1, y1), its kinks in shape `phase` (0 or 1). */
export function drawZap(fb: Framebuffer, x0: number, y0: number, x1: number, y1: number, phase: number): void {
  const kinks = ZAP_KINKS[phase % 2] ?? [];
  const [dx, dy] = [x1 - x0, y1 - y0];
  const length = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [-dy / length, dx / length];
  const points = kinks.map((k, i) => {
    const f = i / (kinks.length - 1);
    return [x0 + dx * f + nx * k, y0 + dy * f + ny * k] as const;
  });
  const core: [number, number][] = [];
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1] ?? [x0, y0];
    const [bx, by] = points[i] ?? [x1, y1];
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
    for (let s = 0; s <= steps; s++)
      core.push([Math.round(ax + ((bx - ax) * s) / steps), Math.round(ay + ((by - ay) * s) / steps)]);
  }
  for (const [x, y] of core) {
    fb.set(x, y - 1, ZAP_GLOW);
    fb.set(x, y + 1, ZAP_GLOW);
  }
  for (const [x, y] of core) fb.set(x, y, ZAP_CORE);
}

export const LINE_COLOR = hex("#c8d0dc");
const ENVELOPE = hex("#f4ecd4");
const ENVELOPE_EDGE = hex("#9a8f78");
const URGENT_RED = hex("#d82828");
export const URGENT = "URGENT";
export const ENVELOPE_SIZE = { width: tinyWidth(URGENT) + 4, height: 13 };
/** The line is slack: it may sag this far below the straight line between its ends. */
export const LINE_SAG = 8;

/** A fishing line from (x0, y0) to (x1, y1), sagging `sag` pixels in the middle (0 is taut). */
export function drawFishingLine(fb: Framebuffer, x0: number, y0: number, x1: number, y1: number, sag: number): void {
  const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    fb.set(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t + 4 * sag * t * (1 - t)), LINE_COLOR);
  }
}

/** A cream envelope with a flap and URGENT in red, its top left at (x, y). */
export function drawEnvelope(fb: Framebuffer, x: number, y: number): void {
  const { width, height } = ENVELOPE_SIZE;
  fillRect(fb, x, y, width, height, ENVELOPE);
  fillRect(fb, x, y, width, 1, ENVELOPE_EDGE);
  fillRect(fb, x, y + height - 1, width, 1, ENVELOPE_EDGE);
  fillRect(fb, x, y, 1, height, ENVELOPE_EDGE);
  fillRect(fb, x + width - 1, y, 1, height, ENVELOPE_EDGE);
  const mid = Math.floor(width / 2);
  for (let i = 1; i < mid; i++) {
    const row = Math.min(5, Math.round((i * 5) / mid));
    fb.set(x + i, y + row, ENVELOPE_EDGE);
    fb.set(x + width - 1 - i, y + row, ENVELOPE_EDGE);
  }
  drawTiny(fb, URGENT, x + 2, y + 7, URGENT_RED);
}
