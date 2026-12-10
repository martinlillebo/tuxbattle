/** The browser: load the sprites, run the game loop on a scaled canvas, and turn keys, mouse and touch into Input. */

import { WebAudio } from "./audio/webaudio";
import { isOpponentId, isResponderId } from "./content";
import { Framebuffer, HEIGHT, WIDTH } from "./framebuffer";
import { Game } from "./game";
import { commandForKey } from "./input";
import { loadSheets } from "./sprites";

const canvas = document.getElementById("screen") as HTMLCanvasElement;
const context = canvas.getContext("2d") as CanvasRenderingContext2D;
const frame = new Framebuffer();
const image = new ImageData(new Uint8ClampedArray(frame.pixels.buffer), WIDTH, HEIGHT);
/** Longer gaps (a background tab) don't fast-forward the game. */
const MAX_STEP = 0.1;

/** Scale the 240×160 canvas by the largest whole number of device pixels that fits the window. */
function fit(): void {
  const ratio = window.devicePixelRatio || 1;
  const scale = Math.max(1, Math.floor(Math.min((innerWidth * ratio) / WIDTH, (innerHeight * ratio) / HEIGHT)));
  canvas.style.width = `${(WIDTH * scale) / ratio}px`;
  canvas.style.height = `${(HEIGHT * scale) / ratio}px`;
}

function toScreen(event: PointerEvent | MouseEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.floor(((event.clientX - rect.left) / rect.width) * WIDTH),
    y: Math.floor(((event.clientY - rect.top) / rect.height) * HEIGHT),
  };
}

/** `localStorage`, unless the browser blocks it (some iframes and privacy settings). */
function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

async function main(): Promise<void> {
  const sheets = await loadSheets(async (url) => new Uint8Array(await (await fetch(url)).arrayBuffer()));
  const params = new URLSearchParams(location.search);
  const wanted = params.get("opponent") ?? "";
  const responder = params.get("responder") ?? "";
  const audio = new WebAudio();
  const game = new Game({
    sheets,
    audio,
    opponent: isOpponentId(wanted) ? wanted : undefined,
    responder: isResponderId(responder) ? responder : undefined,
    storage: storage(),
    overworld: params.has("overworld"),
  });

  window.addEventListener("keydown", (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const command = commandForKey(event.key);
    if (!command) return;
    event.preventDefault();
    game.held.add(command);
    const arrow = command === "up" || command === "down" || command === "left" || command === "right";
    if (event.repeat && !arrow) return;
    game.input({ command });
  });
  window.addEventListener("keyup", (event: KeyboardEvent) => {
    const command = commandForKey(event.key);
    if (command) game.held.delete(command);
  });
  window.addEventListener("blur", () => {
    game.releaseAll();
  });
  game.touch = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const release = (event: PointerEvent) => game.pointerUp(event.pointerId);
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  canvas.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    const at = toScreen(event);
    game.pointerDown(
      event.pointerId,
      at.x,
      at.y,
      event.pointerType === "touch" || event.pointerType === "pen",
      event.button,
    );
  });
  // Touch input counts as a user gesture only when it ends, so audio started by a tap resumes here.
  canvas.addEventListener("pointerup", () => audio.resume());
  canvas.addEventListener("touchend", () => audio.resume());
  canvas.addEventListener("pointermove", (event) => {
    const at = toScreen(event);
    if (event.pointerType === "mouse") game.input({ pointer: { kind: "hover", ...at } });
    else game.pointerMove(event.pointerId, at.x, at.y);
  });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  let last = performance.now();
  const loop = (now: number) => {
    game.update(Math.min(MAX_STEP, (now - last) / 1000));
    last = now;
    game.draw(frame);
    context.putImageData(image, 0, 0);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

window.addEventListener("resize", fit);
fit();
main();
