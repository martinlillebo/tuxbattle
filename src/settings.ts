/** The Settings and remembering them between visits. */
import { ARENAS } from "./arenas";

/** What the ♪ icon or `m` cycles through: off, quiet, medium, loud. */
export const MUSIC_VOLUMES = [0, 0.1, 0.2, 0.4] as const;

/** Battle text speeds in characters a second, and their names. */
export const TEXT_SPEEDS = [45, 90, 180] as const;
export const TEXT_SPEED_NAMES = ["slow", "mid", "fast"] as const;

/** Held text types this many times faster, and goes on by itself this many seconds after a page is typed. */
export const HOLD_FACTOR = 4;
export const HOLD_PAUSE = 0.3;

/** The Arena Setting for RANDOM; saved as "random". */
export const RANDOM_ARENA = -1;

export interface Settings {
  /** An index into MUSIC_VOLUMES. */
  musicLevel: number;
  sound: boolean;
  /** An index into TEXT_SPEEDS. */
  textSpeed: number;
  /** An index into ARENAS, or RANDOM_ARENA: the Game picks an Arena for each Battle. */
  arena: number;
  weather: boolean;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  musicLevel: 1,
  sound: true,
  textSpeed: 1,
  arena: RANDOM_ARENA,
  weather: false,
};

/** Where Settings are kept: `localStorage` in the browser, a stand-in in tests. */
export type SettingsStorage = Pick<Storage, "getItem" | "setItem">;

const KEY = "tuxbattle.settings";

function index(value: unknown, length: number, fallback: number): number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < length ? (value as number) : fallback;
}

function flag(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function arenaChoice(value: unknown): number {
  return value === "random" ? RANDOM_ARENA : index(value, ARENAS.length, RANDOM_ARENA);
}

/** The saved Settings, with defaults for anything missing or unreadable. */
export function loadSettings(storage: SettingsStorage): Settings {
  let saved: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(storage.getItem(KEY) ?? "{}");
    if (parsed && typeof parsed === "object") saved = parsed as Record<string, unknown>;
  } catch {
    // unreadable or blocked storage: start from the defaults
  }
  const d = DEFAULT_SETTINGS;
  return {
    musicLevel: index(saved.musicLevel, MUSIC_VOLUMES.length, d.musicLevel),
    textSpeed: index(saved.textSpeed, TEXT_SPEEDS.length, d.textSpeed),
    sound: flag(saved.sound, d.sound),
    arena: arenaChoice(saved.arena),
    weather: flag(saved.weather, d.weather),
  };
}

export function saveSettings(storage: SettingsStorage, settings: Settings): void {
  try {
    storage.setItem(
      KEY,
      JSON.stringify({ ...settings, arena: settings.arena === RANDOM_ARENA ? "random" : settings.arena }),
    );
  } catch {
    // full or blocked storage: the Settings last for this visit only
  }
}
