import { expect, test } from "bun:test";
import { blit, CHAR_WIDTH, drawText, drawTiny, fillRect, mix, textWidth, wrap } from "../src/draw";
import { Framebuffer, rgb } from "../src/framebuffer";
import { decodePng } from "../src/png";
import { encodeIndexedPng, encodePng } from "../tools/png";

const RED = rgb(255, 0, 0);
const WHITE = rgb(255, 255, 255);
const GREY = rgb(128, 128, 128);

function lit(fb: Framebuffer, color: number): [number, number][] {
  const out: [number, number][] = [];
  fb.pixels.forEach((p, i) => {
    if (p === color) out.push([i % fb.width, Math.floor(i / fb.width)]);
  });
  return out;
}

test("rectangles are clipped to the framebuffer", () => {
  const fb = new Framebuffer(4, 4);
  fillRect(fb, -2, 2, 10, 10, RED);
  expect(lit(fb, RED).length).toBe(8);
});

test("monogram text starts at the top of its capitals and is 6 pixels a character", () => {
  const fb = new Framebuffer(20, 12);
  drawText(fb, "I", 0, 0, WHITE);
  const ys = lit(fb, WHITE).map(([, y]) => y);
  expect(Math.min(...ys)).toBe(0);
  expect(Math.max(...ys)).toBe(6);
  expect(textWidth("TUX")).toBe(3 * CHAR_WIDTH);
});

test("the drop shadow sits right of and below the text", () => {
  const fb = new Framebuffer(20, 14);
  drawText(fb, "I", 2, 2, WHITE, GREY);
  const shadow = lit(fb, GREY);
  expect(Math.max(...shadow.map(([x]) => x))).toBeGreaterThan(Math.max(...lit(fb, WHITE).map(([x]) => x)));
  expect(Math.min(...shadow.map(([, y]) => y))).toBeGreaterThanOrEqual(2);
});

test("the 3×5 font draws digits and labels", () => {
  const fb = new Framebuffer(40, 6);
  drawTiny(fb, "-27", 0, 0, RED);
  expect(lit(fb, RED).length).toBeGreaterThan(5);
  drawTiny(fb, "FRI 16:55", 0, 0, WHITE);
  expect(Math.max(...lit(fb, WHITE).map(([, y]) => y))).toBe(4);
});

test("wrapping keeps words whole, honours line breaks and keeps an indent", () => {
  expect(wrap("Tux used git bisect!\n  » 'deadbeef is the first bad commit'", 24)).toEqual([
    "Tux used git bisect!",
    "  » 'deadbeef is the",
    "first bad commit'",
  ]);
  expect(wrap("abcdefghij", 4)).toEqual(["abcd", "efgh", "ij"]);
});

test("colours mix", () => {
  expect(mix(rgb(0, 0, 0), rgb(200, 100, 50), 0.5)).toBe(rgb(100, 50, 25));
});

test("blitting skips transparent pixels and can flip and flash", () => {
  const pic = { width: 2, height: 1, pixels: new Uint32Array([RED, 0]) };
  const fb = new Framebuffer(2, 1);
  blit(fb, pic, 0, 0, { flip: true, solid: WHITE });
  expect([...fb.pixels]).toEqual([0, WHITE]);
});

test("PNGs survive a round trip, indexed or not", async () => {
  const pic = { width: 3, height: 2, pixels: new Uint32Array([RED, 0, WHITE, GREY, GREY, RED]) };
  expect([...(await decodePng(encodeIndexedPng(pic))).pixels]).toEqual([...pic.pixels]);
  const zoomed = await decodePng(encodePng(pic, 2));
  expect([zoomed.width, zoomed.height]).toEqual([6, 4]);
  expect(zoomed.pixels[7]).toBe(RED);
  expect(zoomed.pixels[2]).toBe(rgb(0, 0, 0));
});
