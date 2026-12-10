/** The Menu and the Help screen: UI only; the scene and the Game act on what it returns. */

import { ARENAS } from "./arenas";
import { DIALOG_BOX, drawBox } from "./chrome";
import { drawText, drawTiny, textWidth } from "./draw";
import { type Framebuffer, HEIGHT, WIDTH } from "./framebuffer";
import { contains, type Rect } from "./input";
import { drawEntryList, drawInfoPanel, type Entry, FLAVOR, INFO, NUDGE_AT, NUDGE_PERIOD, TEXT_SHADOW } from "./menu";
import { WHITE } from "./palette";
import { RANDOM_ARENA, type Settings, TEXT_SPEED_NAMES } from "./settings";

export type MenuAction = "arena" | "weather" | "music" | "sound" | "textSpeed" | "newBattle" | "help" | "exit";
const ACTIONS: readonly MenuAction[] = ["arena", "weather", "music", "sound", "textSpeed", "newBattle", "help", "exit"];
const LABELS = ["ARENA", "WEATHER", "MUSIC", "SOUND", "TEXT SPEED", "NEW BATTLE", "HELP", "EXIT"];
const MUSIC_NAMES = ["off", "quiet", "medium", "loud"];

const ROW = 11;
const BOX_W = 8 + 10 + textWidth("NEW BATTLE") + 4;
const BOX: Rect = { x: WIDTH - 2 - BOX_W, y: 13, w: BOX_W, h: 8 + ACTIONS.length * ROW };
const ROWS: Rect[] = ACTIONS.map((_, i) => ({ x: BOX.x + 4, y: BOX.y + 4 + i * ROW, w: BOX.w - 8, h: ROW }));

const HELP_ROWS: [string, string][] = [
  ["Arrows hjkl", "Move the selection"],
  ["Enter Space z", "Choose; hold: faster"],
  ["Esc Bksp x", "Back; Menu"],
  ["1-4", "Choose an entry"],
  ["m  s", "Music, sound effects"],
  ["b  w", "Arena, Weather"],
  ["r", "New Battle"],
  ["?", "This help"],
];
const HELP_CLICKS = "Left/right click: Choose/Go back";
/** In the 3×5 font: monogram is too wide for it. */
const HELP_TOUCH = "MOBILE USERS: JUST HIT STUFF WITH YOUR THUMB";
const HELP_COLUMN = 15 * 6 + 12;

export class GameMenu {
  open = false;
  help = false;
  cursor = 0;
  private clock = 0;
  private cursorAt = 0;
  /** Whether Help was opened from the Menu (so it returns there). */
  private helpFromMenu = false;

  /** Paused scenes freeze their Turn while this is true. */
  get active(): boolean {
    return this.open || this.help;
  }

  update(dt: number): void {
    this.clock += dt;
  }

  show(): void {
    this.open = true;
  }

  close(): void {
    this.open = false;
    this.help = false;
  }

  showHelp(): void {
    this.helpFromMenu = this.open;
    this.help = true;
  }

  closeHelp(): void {
    this.help = false;
  }

  get helpReturnsToMenu(): boolean {
    return this.helpFromMenu;
  }

  setCursor(index: number): void {
    if (index === this.cursor) return;
    this.cursor = index;
    this.cursorAt = this.clock;
  }

  move(dy: number): void {
    this.setCursor(Math.max(0, Math.min(ACTIONS.length - 1, this.cursor + dy)));
  }

  action(index: number): MenuAction | undefined {
    return ACTIONS[index];
  }

  /** The entry under a point, "box" (inside the box, between entries) or "outside". */
  hit(x: number, y: number): number | "box" | "outside" {
    const i = ROWS.findIndex((r) => contains(r, x, y));
    if (i >= 0) return i;
    return contains(BOX, x, y) ? "box" : "outside";
  }

  entries(settings: Settings, showing: number): Entry[] {
    const random = settings.arena === RANDOM_ARENA;
    const arena = ARENAS[random ? showing : settings.arena];
    const weather = !settings.weather
      ? "Now: off"
      : arena?.weather
        ? `Now: ${arena.weather}`
        : `Now: on, none in ${arena?.name}`;
    const info = [
      [random ? `Now: random (${arena?.name})` : `Now: ${arena?.name}`, "» Where the incident happens. Key: b"],
      [weather, "» Packet loss on Route 404, storms in The Cloud. Key: w"],
      [`Now: ${MUSIC_NAMES[settings.musicLevel] ?? "off"}`, "» Battle in Production. Key: m"],
      [`Now: ${settings.sound ? "on" : "off"}`, "» Beeps, booms and doom. Key: s"],
      [`Now: ${TEXT_SPEED_NAMES[settings.textSpeed] ?? "mid"}`, "» Hold Enter, Space or z to fast-forward."],
      ["Start over against a new Opponent.", "» Have you tried turning it off and on again? Key: r"],
      ["List the keys.", "» RTFM. Key: ?"],
      ["Back to the Battle.", "» Key: Esc"],
    ] as const;
    return LABELS.map((label, i) => ({ label, enabled: true, info: info[i]?.[0] ?? "", flavor: info[i]?.[1] ?? "" }));
  }

  draw(fb: Framebuffer, settings: Settings, showing: number): void {
    if (this.help) {
      this.drawHelp(fb);
      return;
    }
    if (!this.open) return;
    const entries = this.entries(settings, showing);
    const entry = entries[this.cursor];
    drawInfoPanel(fb, entry?.info ?? "", entry?.flavor ?? "");
    const nudged = (this.clock - this.cursorAt) % NUDGE_PERIOD >= NUDGE_AT;
    drawEntryList(fb, BOX, ROWS, entries, this.cursor, nudged);
  }

  private drawHelp(fb: Framebuffer): void {
    drawBox(fb, 0, 0, WIDTH, HEIGHT, DIALOG_BOX);
    drawText(fb, "KEYS", 10, 8, INFO, TEXT_SHADOW);
    HELP_ROWS.forEach(([keys, what], i) => {
      const y = 24 + i * 12;
      drawText(fb, keys, 10, y, INFO, TEXT_SHADOW);
      drawText(fb, what, 10 + HELP_COLUMN, y, WHITE, TEXT_SHADOW);
    });
    drawText(fb, HELP_CLICKS, 10, 128, FLAVOR, TEXT_SHADOW);
    drawTiny(fb, HELP_TOUCH, 10, 143, FLAVOR, TEXT_SHADOW);
  }
}
