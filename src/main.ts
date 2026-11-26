import { Framebuffer, HEIGHT, rgb, WIDTH } from "./framebuffer";

const canvas = document.getElementById("screen") as HTMLCanvasElement;
const context = canvas.getContext("2d") as CanvasRenderingContext2D;
const frame = new Framebuffer();
const image = new ImageData(new Uint8ClampedArray(frame.pixels.buffer), WIDTH, HEIGHT);

/** Scale the 240×160 canvas by the largest whole number of device pixels that fits the window. */
function fit(): void {
  const ratio = window.devicePixelRatio || 1;
  const scale = Math.max(1, Math.floor(Math.min((innerWidth * ratio) / WIDTH, (innerHeight * ratio) / HEIGHT)));
  canvas.style.width = `${(WIDTH * scale) / ratio}px`;
  canvas.style.height = `${(HEIGHT * scale) / ratio}px`;
}

function draw(): void {
  frame.fill(rgb(24, 40, 56));
  for (let x = 0; x < WIDTH; x++) {
    frame.set(x, 0, rgb(255, 255, 255));
    frame.set(x, HEIGHT - 1, rgb(255, 255, 255));
  }
  for (let y = 0; y < HEIGHT; y++) {
    frame.set(0, y, rgb(255, 255, 255));
    frame.set(WIDTH - 1, y, rgb(255, 255, 255));
  }
  context.putImageData(image, 0, 0);
}

addEventListener("resize", fit);
fit();
draw();
