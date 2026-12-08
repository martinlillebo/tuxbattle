import { expect, test } from "bun:test";
import { Bedroom } from "../src/arenas/bedroom";
import type { Moment } from "../src/arenas/common";
import { Noc } from "../src/arenas/noc";
import { hex } from "../src/draw";
import { Framebuffer } from "../src/framebuffer";

const moment = (over: Partial<Moment>): Moment => ({
  t: 0,
  alarm: false,
  low: false,
  spike: 0,
  weather: false,
  ...over,
});
const count = (fb: Framebuffer, color: number, x0: number, y0: number, x1: number, y1: number) => {
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (fb.get(x, y) === color) n++;
  return n;
};

test("the NOC's SLA panel turns red only while a hit spikes it", () => {
  const red = hex("#ff3a3a");
  const calm = new Framebuffer();
  new Noc().draw(calm, moment({}));
  expect(count(calm, red, 124, 4, 146, 40)).toBe(0);
  const hit = new Framebuffer();
  new Noc().draw(hit, moment({ spike: 1 }));
  expect(count(hit, red, 124, 4, 146, 40)).toBeGreaterThan(15);
  const faded = new Framebuffer();
  new Noc().draw(faded, moment({ spike: 0.04 }));
  expect(count(faded, red, 124, 4, 146, 40)).toBe(0);
});

test("a hit spikes the right part of the graphs red", () => {
  const red = hex("#ff3a3a");
  const fb = new Framebuffer();
  new Noc().draw(fb, moment({ spike: 1 }));
  expect(count(fb, red, 14, 4, 46, 40)).toBeGreaterThan(0);
});

test("the phone lights up during a page and is dark otherwise", () => {
  const page = hex("#2c8a5a");
  const lit = (t: number) => {
    const fb = new Framebuffer();
    new Bedroom().draw(fb, moment({ t }));
    return count(fb, page, 120, 20, 152, 46);
  };
  expect(lit(0.5)).toBeGreaterThan(50);
  expect(lit(1.5)).toBeGreaterThan(50);
  expect(lit(2)).toBe(0);
  expect(lit(5.9)).toBe(0);
  expect(lit(6.5)).toBeGreaterThan(50);
});
