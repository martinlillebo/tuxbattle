/** Props: what a Move animation draws on the field for a moment: git bisect's commits, a calendar page, an arrow. */

import { drawTiny, fillEllipse, fillRect, hex, mix, strokeRect, tinyWidth } from "./draw";
import { type Color, Framebuffer } from "./framebuffer";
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
  drawTiny(fb, "$", left + 3, top + 3, TERM_GREEN);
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
  for (let i = 0; i < Math.min(rows, VI_SIZE.rows - 1); i++) drawTiny(fb, "~", left + 3, top + 3 + i * row, TERM_BLUE);
  const text = VI_COMMAND.slice(0, Math.max(0, Math.floor(typed)));
  drawTiny(fb, text, left + 3, top + 3 + (VI_SIZE.rows - 1) * row, TERM_TEXT);
}

export const CRON_LINE = "*/5 * * * *";
export const CRON_SIZE = { width: tinyWidth(CRON_LINE) + 6, height: 11 };

/** A crontab strip with `typed` characters of the line `CRON_LINE` in green. */
export function drawCronStrip(fb: Framebuffer, left: number, top: number, typed: number): void {
  termPane(fb, left, top, CRON_SIZE.width, CRON_SIZE.height);
  drawTiny(fb, CRON_LINE.slice(0, Math.max(0, Math.floor(typed))), left + 3, top + 3, TERM_GREEN);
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

const INVITE_BLUE = hex("#2a64d0");
const INVITE_TEXT = hex("#202028");
const INVITE_EDGE = hex("#8898b0");
const INVITE_GREEN = hex("#1fae3a");
export const INVITE_TIME = "14:00-15:00";
export const INVITE_SIZE = { width: tinyWidth(INVITE_TIME) + 4, header: 7, row: 8, button: 9 };
export const INVITE_HEIGHT = INVITE_SIZE.header + INVITE_SIZE.row + INVITE_SIZE.button + 1;

/** A calendar invite: a blue `SYNC` header, the time, and an `ACCEPT` button that fills green and gets a tick once `accepted`. */
export function drawInviteCard(fb: Framebuffer, left: number, top: number, accepted: boolean): void {
  const { width, header, row, button } = INVITE_SIZE;
  fillRect(fb, left, top, width, INVITE_HEIGHT, PAGE);
  strokeRect(fb, left, top, width, INVITE_HEIGHT, INVITE_EDGE);
  fillRect(fb, left + 1, top + 1, width - 2, header - 1, INVITE_BLUE);
  drawTiny(fb, "SYNC", left + 3, top + 1, PAGE_HEADER_TEXT);
  drawTiny(fb, INVITE_TIME, left + 2, top + header + 1, INVITE_TEXT);
  const by = top + header + row;
  const bw = tinyWidth("ACCEPT") + 4;
  const bx = left + 2;
  fillRect(fb, bx, by, bw, button - 1, accepted ? INVITE_GREEN : mix(INVITE_BLUE, PAGE, 0.6));
  drawTiny(fb, "ACCEPT", bx + 2, by + 1, accepted ? PAGE_HEADER_TEXT : INVITE_TEXT);
  if (!accepted) return;
  const tx = bx + bw + 3;
  const ty = by + 3;
  for (const [dx, dy] of [
    [0, 0],
    [1, 1],
    [2, 2],
    [3, 1],
    [4, 0],
    [5, -1],
    [6, -2],
  ] as const) {
    fb.set(tx + dx, ty + dy, INVITE_GREEN);
    fb.set(tx + dx, ty + dy + 1, INVITE_GREEN);
  }
}

export const CLOCK_FACE = 11;

/** A small round clock face, its top left at (x, y), the hand `turn` full turns from twelve o'clock. */
export function drawClockFace(fb: Framebuffer, x: number, y: number, turn: number): void {
  const r = CLOCK_FACE / 2;
  const [cx, cy] = [x + r, y + r];
  fillEllipse(fb, cx, cy, r, r, INVITE_TEXT);
  fillEllipse(fb, cx, cy, r - 1, r - 1, PAGE);
  const a = turn * Math.PI * 2;
  for (let i = 0; i <= 3; i++) {
    fb.set(Math.floor(cx + Math.sin(a) * i), Math.floor(cy - Math.cos(a) * i), PAGE_HEADER);
  }
  fb.set(Math.floor(cx), Math.floor(cy), INVITE_TEXT);
}

const TICKET_PAPER = hex("#f6eed8");
const TICKET_EDGE = hex("#b8a888");
const TICKET_TEXT = hex("#8a7e68");
const STAMP_INK = hex("#e8202c");
export const TICKET_CARD = { width: 48, height: 24 };

/** A cream ticket: `P2` and a few grey bars. */
export function drawTicketCard(fb: Framebuffer, left: number, top: number): void {
  const { width, height } = TICKET_CARD;
  fillRect(fb, left, top, width, height, TICKET_PAPER);
  strokeRect(fb, left, top, width, height, TICKET_EDGE);
  drawTiny(fb, "P2", left + 3, top + 3, TICKET_TEXT);
  fillRect(fb, left + 3, top + 10, width - 12, 1, TICKET_EDGE);
  fillRect(fb, left + 3, top + 13, width - 18, 1, TICKET_EDGE);
}

export const WONTFIX = "WONTFIX";
/** Stamp scales: a slam in the tiny font is 1 or 2; the box is `stampSize(scale)`. */
export function stampSize(scale: number): { width: number; height: number } {
  return { width: tinyWidth(WONTFIX) * scale + 6, height: 5 * scale + 6 };
}

/** The red WONTFIX stamp, centred on (cx, cy): a doubled box and the word, scaled up by `scale` pixels per dot. */
export function drawWontfixStamp(fb: Framebuffer, cx: number, cy: number, scale: number): void {
  const { width, height } = stampSize(scale);
  const x = Math.round(cx - width / 2);
  const y = Math.round(cy - height / 2);
  strokeRect(fb, x, y, width, height, STAMP_INK);
  strokeRect(fb, x + 1, y + 1, width - 2, height - 2, STAMP_INK);
  if (scale === 1) {
    drawTiny(fb, WONTFIX, x + 3, y + 3, STAMP_INK);
    return;
  }
  const probe = new Framebuffer();
  drawTiny(probe, WONTFIX, 0, 0, STAMP_INK);
  for (let py = 0; py < 5; py++) {
    for (let px = 0; px < tinyWidth(WONTFIX); px++) {
      if (probe.get(px, py) === STAMP_INK)
        fillRect(fb, x + 3 + px * scale, y + 3 + py * scale, scale, scale, STAMP_INK);
    }
  }
}

const PRIORITY_LABELS = ["P3", "P2", "P1", "P0"] as const;
const PRIORITY_COLORS = [hex("#8a8a94"), hex("#d8a818"), hex("#e86a10"), hex("#d82828")];
const BEACON_BRIGHT = hex("#ff3030");
const BEACON_RED = hex("#e82020");
const BEACON_DARK = hex("#7a1018");
const BEACON_LIGHT = hex("#ffc8c8");
const IMPACT_WHITE = hex("#ffffff");
const PRIORITY_CARD = { width: 36, height: 20 };
const PRIORITY_BEACON_ROOM = 9;
/** The ticket card with room above it for the beacon and its rays. */
export const PRIORITY_SIZE = { width: PRIORITY_CARD.width, height: PRIORITY_CARD.height + PRIORITY_BEACON_ROOM };
/** How long one lit or dark beat of the beacon lasts, as a share of the beacon's turn (a turn is 0.4 s). */
export const BEACON_BEAT = 0.2;

/** A cream ticket whose priority label (`level` 0..3 is P3..P0, drawn at scale 2) turns more urgent; P0 is white on a red badge. `beacon` (null or a turn 0..1) lights a siren on the top right corner, alternating bright and dark with rays on the bright beats. */
export function drawPriorityCard(
  fb: Framebuffer,
  left: number,
  top: number,
  level: number,
  beacon: number | null,
): void {
  const { width, height } = PRIORITY_CARD;
  const cardTop = top + PRIORITY_BEACON_ROOM;
  fillRect(fb, left, cardTop, width, height, TICKET_PAPER);
  strokeRect(fb, left, cardTop, width, height, TICKET_EDGE);
  const i = Math.max(0, Math.min(3, level));
  const color = PRIORITY_COLORS[i] ?? TICKET_TEXT;
  const label = PRIORITY_LABELS[i] ?? "P3";
  const bw = tinyWidth(label) * 2 + 6;
  const by = cardTop + 3;
  fillRect(fb, left + 3, by, bw, 14, i === 3 ? color : mix(color, TICKET_PAPER, 0.7));
  strokeRect(fb, left + 3, by, bw, 14, color);
  const probe = new Framebuffer();
  drawTiny(probe, label, 0, 0, IMPACT_WHITE);
  const ink = i === 3 ? PAGE_HEADER_TEXT : mix(color, hex("#000000"), 0.35);
  for (let py = 0; py < 5; py++)
    for (let px = 0; px < tinyWidth(label); px++)
      if (probe.get(px, py) === IMPACT_WHITE) fillRect(fb, left + 6 + px * 2, by + 2 + py * 2, 2, 2, ink);
  fillRect(fb, left + bw + 6, cardTop + 7, width - bw - 9, 1, TICKET_EDGE);
  fillRect(fb, left + bw + 6, cardTop + 11, width - bw - 12, 1, TICKET_EDGE);
  if (beacon === null) return;
  const bright = Math.floor(beacon / BEACON_BEAT) % 2 === 0;
  const cx = left + width - 8;
  const base = cardTop - 1;
  fillRect(fb, cx - 3, base - 1, 7, 2, BINDING);
  const dome = bright ? BEACON_BRIGHT : BEACON_DARK;
  fillRect(fb, cx - 1, base - 5, 3, 1, dome);
  fillRect(fb, cx - 2, base - 4, 5, 3, dome);
  if (bright) fb.set(cx - 1, base - 4, BEACON_LIGHT);
  if (!bright) return;
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) fb.set(cx + side * (4 + k), base - 3, BEACON_BRIGHT);
    for (let k = 0; k < 2; k++) fb.set(cx + side * (3 + k), base - 5 - k, BEACON_BRIGHT);
    fb.set(cx + side * 4, base - 1, BEACON_BRIGHT);
  }
}

/** A tiny white flash, centred on (cx, cy), `p` 0..1 through its life. */
export function drawImpactFlash(fb: Framebuffer, cx: number, cy: number, p: number): void {
  const r = Math.round(2 + 5 * p);
  for (let k = -r; k <= r; k++) {
    fb.set(Math.round(cx + k), Math.round(cy), IMPACT_WHITE);
    fb.set(Math.round(cx), Math.round(cy + k), IMPACT_WHITE);
  }
  fillRect(fb, Math.round(cx) - 1, Math.round(cy) - 1, 3, 3, IMPACT_WHITE);
}

const ORG_BOX = hex("#1a2a58");
const ORG_TEXT = hex("#d8e4ff");
const ORG_LINE = hex("#8898b0");
export const ORG_NAMES = ["MGR", "VP", "CTO"] as const;
export const ORG_BOX_SIZE = { width: tinyWidth("CTO") + 4, height: 9 };
export const ORG_STEP = { x: ORG_BOX_SIZE.width - 1, y: 10 };
export const ORG_SIZE = {
  width: ORG_STEP.x * 2 + ORG_BOX_SIZE.width,
  height: ORG_STEP.y * 2 + ORG_BOX_SIZE.height,
};

/** The top left of org chart box `i` (0 is MGR, at the bottom left) inside a chart whose top left is (left, top). */
export function orgBoxAt(left: number, top: number, i: number): { x: number; y: number } {
  return { x: left + i * ORG_STEP.x, y: top + (2 - i) * ORG_STEP.y };
}

/** A staircase org chart: `shown` boxes (0..3) joined by lines, a red marker at `marker` (0..2, between box centres; null hides it), CTO gold when `lit`. */
export function drawOrgChart(
  fb: Framebuffer,
  left: number,
  top: number,
  shown: number,
  marker: number | null,
  lit: boolean,
): void {
  const { width, height } = ORG_BOX_SIZE;
  for (let i = 0; i < Math.min(3, shown); i++) {
    const { x, y } = orgBoxAt(left, top, i);
    if (i > 0) {
      const p = orgBoxAt(left, top, i - 1);
      const [x0, y0] = [p.x + width, p.y + Math.floor(height / 2)];
      const [x1, y1] = [x + Math.floor(width / 2), y + height];
      for (let sx = x0; sx <= x1; sx++) fb.set(sx, y0, ORG_LINE);
      for (let sy = y1; sy < y0; sy++) fb.set(x1, sy, ORG_LINE);
    }
    const gold = lit && i === 2;
    fillRect(fb, x, y, width, height, gold ? GOLD : ORG_BOX);
    strokeRect(fb, x, y, width, height, gold ? PUSH_EDGE : ORG_LINE);
    const name = ORG_NAMES[i] ?? "";
    drawTiny(fb, name, x + Math.floor((width - tinyWidth(name)) / 2), y + 2, gold ? ORG_BOX : ORG_TEXT);
  }
  if (gold(lit, shown)) {
    const { x, y } = orgBoxAt(left, top, 2);
    for (const [dx, dy] of [
      [-2, -2],
      [width + 1, 0],
      [width - 2, -3],
    ] as const) {
      fb.set(x + dx, y + dy, GOLD);
      fb.set(x + dx + 1, y + dy, GOLD);
      fb.set(x + dx, y + dy - 1, GOLD);
      fb.set(x + dx, y + dy + 1, GOLD);
    }
    for (let k = 0; k < 7; k++) fb.set(x + 3 + k, y - 3 - (k % 2 === 1 ? 1 : 0) - (k === 3 ? 1 : 0), GOLD);
    fillRect(fb, x + 3, y - 2, 7, 1, GOLD);
  }
  if (marker === null || shown === 0 || lit) return;
  const m = Math.min(marker, shown - 1);
  const i = Math.floor(m);
  const a = orgBoxAt(left, top, i);
  const b = orgBoxAt(left, top, Math.min(2, i + 1));
  const f = m - i;
  const mx = Math.round(a.x + width / 2 + (b.x - a.x) * f);
  const my = Math.round(a.y + height / 2 + (b.y - a.y) * f);
  for (let r = 0; r < 4; r++) fillRect(fb, mx - r, my - 3 + r, r * 2 + 1, 1, BEACON_RED);
}

function gold(lit: boolean, shown: number): boolean {
  return lit && shown >= 3;
}

export const CTO_SIZE = { width: tinyWidth("CTO") * 2 + 6, height: 5 * 2 + 6 };

/** The lit CTO box at double size, its top left at (x, y), with a crown on top (drawn above y); `ghost` draws it faded, without text. */
export function drawCtoBadge(fb: Framebuffer, x: number, y: number, ghost = false): void {
  const { width, height } = CTO_SIZE;
  const face = ghost ? mix(GOLD, PAGE, 0.5) : GOLD;
  fillRect(fb, x, y, width, height, face);
  strokeRect(fb, x, y, width, height, ghost ? GOLD : PUSH_EDGE);
  for (let k = 0; k < 5; k++) {
    const cx = x + 4 + k * Math.floor((width - 9) / 4);
    if (k % 2 === 0) fillRect(fb, cx, y - 4, 2, 3, face);
  }
  fillRect(fb, x + 4, y - 2, width - 7, 2, face);
  if (ghost) return;
  const probe = new Framebuffer();
  drawTiny(probe, "CTO", 0, 0, ORG_BOX);
  for (let py = 0; py < 5; py++) {
    for (let px = 0; px < tinyWidth("CTO"); px++) {
      if (probe.get(px, py) === ORG_BOX) fillRect(fb, x + 3 + px * 2, y + 3 + py * 2, 2, 2, ORG_BOX);
    }
  }
}
