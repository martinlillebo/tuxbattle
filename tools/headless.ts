/** Running the game without a browser, for tools and tests: sprites from disk, silent audio, a hand-stepped clock. */

import { SilentAudio } from "../src/audio/output";
import { DEFAULT_RESPONDER } from "../src/content";
import { Framebuffer } from "../src/framebuffer";
import { Game, type GameOptions } from "../src/game";
import { SeededRandom } from "../src/rng";
import { BattleScene } from "../src/scenes/battle";
import { DEFAULT_SETTINGS } from "../src/settings";
import { loadSheets, type ReadBytes } from "../src/sprites";

export const readFile: ReadBytes = (path) => Bun.file(path).bytes();
export const FRAME = 1 / 60;

export async function headlessGame(options: Partial<GameOptions> = {}): Promise<Game & { audio: SilentAudio }> {
  const sheets = await loadSheets(readFile);
  return new Game({
    sheets,
    audio: new SilentAudio(),
    title: false,
    responder: DEFAULT_RESPONDER,
    // the office's Opponents wander, so where they stand must not change from run to run
    officeRng: new SeededRandom(1),
    ...(options.storage ? {} : { settings: { ...DEFAULT_SETTINGS, arena: 0 } }),
    ...options,
  }) as Game & { audio: SilentAudio };
}

/** Step the clock by `seconds`, a frame at a time. */
export function advance(game: Game, seconds: number): void {
  for (let t = 0; t < seconds - 1e-9; t += FRAME) game.update(FRAME);
}

/** Whether the Battle waits for the player to choose, or is over. */
export function idle(game: Game): boolean {
  const scene = game.scene;
  return (
    !(scene instanceof BattleScene) ||
    scene.choosing ||
    ((scene.screen === "over" || scene.screen === "again") && !scene.menu.typing)
  );
}

/** Play on until the player has to choose (or the Battle is over), letting each message go once it has typed out. */
export function settle(game: Game, maxSeconds = 120): void {
  for (let t = 0; t < maxSeconds && !idle(game); t += FRAME) {
    game.update(FRAME);
    const scene = game.scene;
    if (scene instanceof BattleScene && scene.menu.waiting && !scene.menu.typing) game.input({ command: "confirm" });
  }
}

export function render(game: Game): Framebuffer {
  const fb = new Framebuffer();
  game.draw(fb);
  return fb;
}
