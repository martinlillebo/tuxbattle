/** Sprite sheets: one frame per pose and Mood, all frames the same size and anchored alike (ADR 0004). */
import type { Picture } from "./draw";
import { decodePng } from "./png";
import bugUrl from "./sprites/bug.png";
import SHEET_INFO from "./sprites/sheets.json";
import trackerUrl from "./sprites/tracker.png";
import tuxUrl from "./sprites/tux.png";

export type SheetName = keyof typeof SHEET_INFO;

export interface Sheet {
  readonly frames: ReadonlyMap<string, Picture>;
  readonly width: number;
  readonly height: number;
  /** The point in a frame that stands on the platform. */
  readonly anchor: readonly [number, number];
}

export type Sheets = Record<SheetName, Sheet>;

const URLS: Record<SheetName, string> = { tux: tuxUrl, bug: bugUrl, tracker: trackerUrl };

/** Reads a file's bytes: fetch() in the browser, the file system in tools and tests. */
export type ReadBytes = (url: string) => Promise<Uint8Array>;

export async function loadSheets(read: ReadBytes): Promise<Sheets> {
  const entries = await Promise.all(
    (Object.keys(URLS) as SheetName[]).map(async (name) => {
      const info = SHEET_INFO[name];
      const picture = await decodePng(await read(URLS[name]));
      const frames = new Map<string, Picture>();
      info.frames.forEach((frame, i) => {
        const pixels = new Uint32Array(info.width * info.height);
        for (let y = 0; y < info.height; y++) {
          const from = y * picture.width + i * info.width;
          pixels.set(picture.pixels.subarray(from, from + info.width), y * info.width);
        }
        frames.set(frame, { width: info.width, height: info.height, pixels });
      });
      const sheet: Sheet = { frames, width: info.width, height: info.height, anchor: info.anchor as [number, number] };
      return [name, sheet] as const;
    }),
  );
  return Object.fromEntries(entries) as Sheets;
}

/** A frame by name, falling back to the first frame. */
export function frame(sheet: Sheet, name: string): Picture {
  const found = sheet.frames.get(name) ?? sheet.frames.values().next().value;
  if (!found) throw new Error("empty sprite sheet");
  return found;
}
