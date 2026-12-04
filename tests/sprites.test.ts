import { expect, test } from "bun:test";
import { join } from "node:path";
import { ART } from "../art";
import { loadSheet, SHEET_INFO, type SheetName } from "../src/sprites";
import { readFile } from "../tools/headless";
import { buildSheet } from "../tools/sheet";

const DIR = join(import.meta.dir, "..", "src", "sprites");

test.each(Object.keys(ART) as SheetName[])(
  "src/sprites/%s matches art/ (else run bun tools/sprites.ts)",
  async (name) => {
    const { picture, info } = buildSheet(ART[name].frames, ART[name].anchor);
    expect(SHEET_INFO[name]).toEqual(info);
    const sheet = await loadSheet(readFile, join(DIR, `${name}.png`), SHEET_INFO[name]);
    info.frames.forEach((frame, i) => {
      const pixels = sheet.frames.get(frame)?.pixels ?? new Uint32Array();
      const expected = new Uint32Array(info.width * info.height);
      for (let y = 0; y < info.height; y++) {
        const from = y * picture.width + i * info.width;
        expected.set(picture.pixels.subarray(from, from + info.width), y * info.width);
      }
      expect(Array.from(pixels)).toEqual(Array.from(expected));
    });
  },
);
