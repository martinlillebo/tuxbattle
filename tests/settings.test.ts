import { expect, test } from "bun:test";
import { DEFAULT_SETTINGS, loadSettings, type SettingsStorage } from "../src/settings";
import { headlessGame } from "../tools/headless";

function memory(initial: Record<string, string> = {}): SettingsStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

test("Settings changed in one visit are restored on the next", async () => {
  const storage = memory();
  const first = await headlessGame({ storage });
  first.input({ command: "music" });
  first.input({ command: "sound" });
  first.input({ command: "arena" });
  first.input({ command: "weather" });
  const next = await headlessGame({ storage });
  expect(next.settings).toEqual({ musicLevel: 1, sound: false, arena: 1, weather: true });
});

test("missing, broken or out-of-range saved Settings fall back to the defaults", () => {
  expect(loadSettings(memory())).toEqual(DEFAULT_SETTINGS);
  expect(loadSettings(memory({ "tuxbattle.settings": "{not json" }))).toEqual(DEFAULT_SETTINGS);
  const odd = JSON.stringify({ musicLevel: 9, sound: "yes", arena: 2, weather: true });
  expect(loadSettings(memory({ "tuxbattle.settings": odd }))).toEqual({ ...DEFAULT_SETTINGS, arena: 2, weather: true });
});

test("storage that throws doesn't stop the game", async () => {
  const broken: SettingsStorage = {
    getItem: () => {
      throw new Error("SecurityError");
    },
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
  };
  const game = await headlessGame({ storage: broken });
  expect(game.settings).toEqual(DEFAULT_SETTINGS);
  game.input({ command: "sound" });
  expect(game.settings.sound).toBe(false);
});
