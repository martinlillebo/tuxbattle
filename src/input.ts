/** What the player can do, from the keyboard, a mouse or a touch screen, in the game's own terms. */

export type Command =
  | "up"
  | "down"
  | "left"
  | "right"
  | "confirm"
  | "back"
  | "pick1"
  | "pick2"
  | "pick3"
  | "pick4"
  | "menu"
  | "music"
  | "sound"
  | "arena"
  | "weather"
  | "restart"
  | "help";

/** A pointer moving over, tapping (or left-clicking), or right-clicking a spot, in 240×160 coordinates. */
export interface Pointer {
  kind: "hover" | "tap" | "secondary";
  x: number;
  y: number;
  /** A finger or pen rather than a mouse: lists take two taps. */
  touch?: boolean;
}

export type Input = { command: Command } | { pointer: Pointer };

const KEYS: Record<string, Command> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  k: "up",
  j: "down",
  h: "left",
  l: "right",
  Enter: "confirm",
  " ": "confirm",
  z: "confirm",
  Escape: "back",
  Backspace: "back",
  x: "back",
  "1": "pick1",
  "2": "pick2",
  "3": "pick3",
  "4": "pick4",
  m: "music",
  s: "sound",
  b: "arena",
  w: "weather",
  r: "restart",
  "?": "help",
};

/** The Command for a KeyboardEvent.key, if any. */
export function commandForKey(key: string): Command | undefined {
  return KEYS[key] ?? KEYS[key.toLowerCase()];
}

export const PICKS: readonly Command[] = ["pick1", "pick2", "pick3", "pick4"];

/** A point inside a rectangle. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function contains(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}
