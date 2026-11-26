import { expect, test } from "bun:test";
import { Framebuffer, rgb } from "../src/framebuffer";

test("colours pack in canvas byte order", () => {
  const bytes = new Uint8Array(new Uint32Array([rgb(1, 2, 3)]).buffer);
  expect([...bytes]).toEqual([1, 2, 3, 255]);
});

test("pixels outside the framebuffer are ignored", () => {
  const frame = new Framebuffer(4, 4);
  frame.set(-1, 0, rgb(255, 0, 0));
  frame.set(4, 3, rgb(255, 0, 0));
  frame.set(3, 3, rgb(0, 255, 0));
  expect(frame.pixels.filter((p) => p !== 0)).toEqual(new Uint32Array([rgb(0, 255, 0)]));
});
