/**
 * Render the game to a PNG without a browser.
 *
 * Usage: bun tools/preview.ts OUT.png [--keys "1 4 wait"] [--opponent ID] [--seed N] [--zoom N] [--title]
 *
 * The Battle's intro plays first (unless --title). `--keys` is a space-separated list of keys to press: key names
 * as the browser reports them or short ones (enter, esc, up, down, left, right, tab, space); "wait" plays on until
 * LOPS has to choose, letting each message go once typed; "@0.5" plays on for 0.5 s.
 */
import { parseArgs } from "node:util";
import { isOpponentId } from "../src/content";
import { commandForKey } from "../src/input";
import { SeededRandom } from "../src/rng";
import { BattleScene } from "../src/scenes/battle";
import { advance, headlessGame, render, settle } from "./headless";
import { encodePng } from "./png";

const ALIASES: Record<string, string> = {
  enter: "Enter",
  esc: "Escape",
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
  tab: "Tab",
  space: " ",
};

const { values, positionals } = parseArgs({
  args: Bun.argv.slice(2),
  allowPositionals: true,
  options: {
    keys: { type: "string", default: "" },
    opponent: { type: "string", default: "bug" },
    seed: { type: "string", default: "1" },
    zoom: { type: "string", default: "3" },
    title: { type: "boolean", default: false },
  },
});
const out = positionals[0];
if (!out || !values.opponent || !isOpponentId(values.opponent)) {
  console.error("usage: bun tools/preview.ts OUT.png [--keys …] [--opponent ID] [--seed N] [--zoom N] [--title]");
  process.exit(2);
}

const game = await headlessGame({
  opponent: values.opponent,
  rng: new SeededRandom(Number(values.seed)),
  title: values.title,
});
if (!values.title) settle(game);
for (const key of values.keys.split(" ").filter(Boolean)) {
  if (key === "wait") settle(game);
  else if (key.startsWith("@")) advance(game, Number(key.slice(1)));
  else {
    const command = commandForKey(ALIASES[key] ?? key);
    if (!command) throw new Error(`unknown key ${key}`);
    game.input({ command });
    advance(game, 1 / 60);
    // let a pushed-in Action button pop back out, so the next key reaches the list
    while (game.scene instanceof BattleScene && game.scene.menu.pressed !== null) advance(game, 1 / 60);
  }
}
await Bun.write(out, encodePng(render(game), Number(values.zoom)));
console.log(`wrote ${out}`);
