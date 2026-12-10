import { expect, test } from "bun:test";
import { DEFAULT_SETTINGS, loadSettings, RANDOM_ARENA, type SettingsStorage, TEXT_SPEEDS } from "../src/settings";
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
  expect(next.settings).toEqual({ musicLevel: 2, sound: false, textSpeed: 1, arena: 0, weather: true });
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

test('RANDOM is the default, saved as "random"; old indices still load; junk falls back to RANDOM', async () => {
  expect(DEFAULT_SETTINGS.arena).toBe(RANDOM_ARENA);
  const storage = memory();
  const game = await headlessGame({ storage });
  for (let i = 0; i < 6; i++) game.input({ command: "arena" });
  expect(game.settings.arena).toBe(RANDOM_ARENA);
  expect(JSON.parse(storage.data["tuxbattle.settings"] ?? "{}").arena).toBe("random");
  expect((await headlessGame({ storage })).settings.arena).toBe(RANDOM_ARENA);
  const load = (arena: unknown) => loadSettings(memory({ "tuxbattle.settings": JSON.stringify({ arena }) })).arena;
  expect(load(3)).toBe(3);
  expect(load(99)).toBe(RANDOM_ARENA);
  expect(load("nonsense")).toBe(RANDOM_ARENA);
  expect(load(undefined)).toBe(RANDOM_ARENA);
});

test("the text speed defaults to mid, saves, loads and falls back", async () => {
  expect(DEFAULT_SETTINGS.textSpeed).toBe(1);
  expect(TEXT_SPEEDS[DEFAULT_SETTINGS.textSpeed]).toBe(90);
  const storage = memory();
  const first = await headlessGame({ storage });
  first.cycleTextSpeed();
  expect((await headlessGame({ storage })).settings.textSpeed).toBe(2);
  const load = (textSpeed: unknown) =>
    loadSettings(memory({ "tuxbattle.settings": JSON.stringify({ textSpeed }) })).textSpeed;
  expect(load(0)).toBe(0);
  expect(load(7)).toBe(1);
  expect(load("fast")).toBe(1);
});
