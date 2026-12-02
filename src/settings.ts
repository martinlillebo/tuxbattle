/** The Settings and remembering them between visits. */
import { ARENAS } from "./arenas";

/** What the ♪ icon or `m` cycles through: off, quiet, medium, loud. */
export const MUSIC_VOLUMES = [0, 0.25, 0.5, 1] as const;

export interface Settings {
  /** An index into MUSIC_VOLUMES. */
  musicLevel: number;
  sound: boolean;
  /** An index into ARENAS. */
  arena: number;
  weather: boolean;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = { musicLevel: 0, sound: true, arena: 0, weather: false };

/** Where Settings are kept: `localStorage` in the browser, a stand-in in tests. */
export type SettingsStorage = Pick<Storage, "getItem" | "setItem">;

const KEY = "tuxbattle.settings";

function index(value: unknown, length: number, fallback: number): number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < length ? (value as number) : fallback;
}

function flag(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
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
    sound: flag(saved.sound, d.sound),
    arena: index(saved.arena, ARENAS.length, d.arena),
    weather: flag(saved.weather, d.weather),
  };
}

export function saveSettings(storage: SettingsStorage, settings: Settings): void {
  try {
    storage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // full or blocked storage: the Settings last for this visit only
  }
}
