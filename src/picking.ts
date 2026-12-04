/** How a pointer or a number key picks from a list, shared by the Battle scene and the Chooser. */
import { ICONS } from "./field";
import type { Game } from "./game";
import { type Command, contains, PICKS, type Pointer } from "./input";

export type RowPick = "highlight" | "choose";

/**
 * What a pointer over a list row does. Hovering highlights. A tap chooses, except that a touch on a row
 * that isn't highlighted yet only highlights it (when `twoTaps`); a mouse click chooses at once.
 */
export function pickRow(pointer: Pick<Pointer, "kind" | "touch">, fresh: boolean, twoTaps = true): RowPick {
  if (pointer.kind !== "tap") return "highlight";
  return pointer.touch && fresh && twoTaps ? "highlight" : "choose";
}

/** The row a `1`–`4` Command picks, or -1. */
export function pickIndex(command: Command): number {
  return PICKS.indexOf(command);
}

/** A tap on the ♪ or speaker icon (or, if listed, the menu icon): music and sound act at once, the icon's name is returned. */
export function tapIcon<N extends "menu" = never>(
  game: Game,
  x: number,
  y: number,
  extra: readonly N[] = [],
): "music" | "sound" | N | undefined {
  const names = ["music", "sound", ...extra] as const;
  const icon = names.find((name) => contains(ICONS[name], x, y));
  if (icon === "music") game.cycleMusic();
  else if (icon === "sound") game.toggleSound();
  return icon;
}
