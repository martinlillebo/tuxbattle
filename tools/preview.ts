/**
 * Render the game to a PNG without a browser.
 *
 * Usage: bun tools/preview.ts OUT.png [--keys "1 4 wait"] [--opponent ID] [--responder ID] [--seed N] [--zoom N] [--title] [--chooser]
 *        [--overworld] [--touch [--press up|down|left|right|a|b]] [--sheet NAME=PATH …]
 *
 * `--sheet tux=art/tux-hand` swaps in a candidate sheet: PATH.png laid out as described by PATH.json (the
 * `sheets.json` format). The Battle's intro plays first (unless --title). `--keys` is a space-separated list of keys to press: key names
 * as the browser reports them or short ones (enter, esc, up, down, left, right, space); "wait" plays on until
 * the player has to choose, letting each message go once typed; "@0.5" plays on for 0.5 s; "+right" holds a key
 * down and "-right" lets it go. `--overworld` starts in the overworld experiment's office; `--seed` also seeds the office's Opponents; `--map` (with it) renders
 * the whole office instead of the screen.
 */
import { parseArgs } from "node:util";
import { isOpponentId, isResponderId } from "../src/content";
import { Framebuffer } from "../src/framebuffer";
import { commandForKey } from "../src/input";
import { MAP_H, MAP_W } from "../src/overworld/office";
import { TILE } from "../src/overworld/tiles";
import { SeededRandom } from "../src/rng";
import { BattleScene } from "../src/scenes/battle";
import { loadSheet, loadSheets, type SheetInfo, type SheetName } from "../src/sprites";
import { advance, headlessGame, readFile, render, settle } from "./headless";
import { encodePng } from "./png";

const ALIASES: Record<string, string> = {
  enter: "Enter",
  esc: "Escape",
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
  space: " ",
};

const { values, positionals } = parseArgs({
  args: Bun.argv.slice(2),
  allowPositionals: true,
  options: {
    keys: { type: "string", default: "" },
    opponent: { type: "string", default: "bug" },
    responder: { type: "string", default: "tux" },
    seed: { type: "string", default: "1" },
    zoom: { type: "string", default: "3" },
    title: { type: "boolean", default: false },
    chooser: { type: "boolean", default: false },
    overworld: { type: "boolean", default: false },
    map: { type: "boolean", default: false },
    touch: { type: "boolean", default: false },
    press: { type: "string", default: "" },
    sheet: { type: "string", multiple: true, default: [] },
  },
});
const out = positionals[0];
if (!out || !values.opponent || !isOpponentId(values.opponent) || !isResponderId(values.responder)) {
  console.error(
    "usage: bun tools/preview.ts OUT.png [--keys …] [--opponent ID] [--responder ID] [--seed N] [--zoom N] [--title] [--sheet NAME=PATH]",
  );
  process.exit(2);
}

const sheets = await loadSheets(readFile);
for (const option of values.sheet) {
  const [name, path] = option.split("=");
  if (!name || !path || !(name in sheets))
    throw new Error(`--sheet wants NAME=PATH (NAME one of the sheets): ${option}`);
  const info = (await Bun.file(`${path}.json`).json()) as SheetInfo;
  sheets[name as SheetName] = await loadSheet(readFile, `${path}.png`, info);
}

const game = await headlessGame({
  sheets,
  ...(values.chooser ? { responder: undefined } : { opponent: values.opponent, responder: values.responder }),
  rng: new SeededRandom(Number(values.seed)),
  title: values.title,
  overworld: values.overworld,
  officeRng: new SeededRandom(Number(values.seed)),
});
if (values.touch) {
  game.touch = true;
  // a finger on a part of the office's touch controls (right, up, down, left, a, b), kept down for the render
  const spots: Record<string, [number, number]> = {
    up: [26, 120],
    down: [26, 148],
    left: [12, 134],
    right: [40, 134],
    a: [218, 130],
    b: [196, 142],
  };
  const spot = spots[values.press];
  if (spot) game.pointerDown(1, spot[0], spot[1], true);
}
if (!values.title && !values.chooser && !values.overworld) settle(game);
for (const key of values.keys.split(" ").filter(Boolean)) {
  if (key === "wait") settle(game);
  else if (key.startsWith("@")) advance(game, Number(key.slice(1)));
  else if (key.startsWith("+") || key.startsWith("-")) {
    const command = commandForKey(ALIASES[key.slice(1)] ?? key.slice(1));
    if (!command) throw new Error(`unknown key ${key}`);
    if (key.startsWith("+")) {
      game.held.add(command);
      game.input({ command });
    } else game.held.delete(command);
    advance(game, 1 / 60);
  } else {
    const command = commandForKey(ALIASES[key] ?? key);
    if (!command) throw new Error(`unknown key ${key}`);
    game.input({ command });
    advance(game, 1 / 60);
    // let a pushed-in Action button pop back out, so the next key reaches the list
    while (game.scene instanceof BattleScene && game.scene.menu.pressed !== null) advance(game, 1 / 60);
  }
}
let fb = render(game);
if (values.map) {
  fb = new Framebuffer(MAP_W * TILE, MAP_H * TILE);
  game.draw(fb);
}
await Bun.write(out, encodePng(fb, Number(values.zoom)));
console.log(`wrote ${out}`);
