/** Sprite sheets: one frame per pose and Mood, all frames the same size and anchored alike (ADR 0004). */
import type { Picture } from "./draw";
import { decodePng } from "./png";
import bugUrl from "./sprites/bug.png";
import dnsUrl from "./sprites/dns.png";
import expiredCertUrl from "./sprites/expired_cert.png";
import forkBombUrl from "./sprites/fork_bomb.png";
import heisenbugUrl from "./sprites/heisenbug.png";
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

const URLS: Record<SheetName, string> = {
  tux: tuxUrl,
  bug: bugUrl,
  heisenbug: heisenbugUrl,
  fork_bomb: forkBombUrl,
  expired_cert: expiredCertUrl,
  dns: dnsUrl,
  tracker: trackerUrl,
};

/** Reads a file's bytes: fetch() in the browser, the file system in tools and tests. */
export type ReadBytes = (url: string) => Promise<Uint8Array>;

/** A sheet's layout, as in `sheets.json`: frame names left to right, frame size, and anchor. */
export interface SheetInfo {
  frames: readonly string[];
  width: number;
  height: number;
  anchor: readonly number[];
}

export async function loadSheet(read: ReadBytes, url: string, info: SheetInfo): Promise<Sheet> {
  const picture = await decodePng(await read(url));
  const frames = new Map<string, Picture>();
  info.frames.forEach((frame, i) => {
    const pixels = new Uint32Array(info.width * info.height);
    for (let y = 0; y < info.height; y++) {
      const from = y * picture.width + i * info.width;
      pixels.set(picture.pixels.subarray(from, from + info.width), y * info.width);
    }
    frames.set(frame, { width: info.width, height: info.height, pixels });
  });
  return { frames, width: info.width, height: info.height, anchor: info.anchor as [number, number] };
}

export async function loadSheets(read: ReadBytes): Promise<Sheets> {
  const entries = await Promise.all(
    (Object.keys(URLS) as SheetName[]).map(async (name) => [name, await loadSheet(read, URLS[name], SHEET_INFO[name])]),
  );
  return Object.fromEntries(entries) as Sheets;
}

/** A Combatant's sheet by content id (every Combatant has one; tests check), falling back to the Bug's. */
export function sheetFor(sheets: Sheets, id: string): Sheet {
  return id in sheets ? sheets[id as SheetName] : sheets.bug;
}

/** A frame by name, falling back to the first frame. */
export function frame(sheet: Sheet, name: string): Picture {
  const found = sheet.frames.get(name) ?? sheet.frames.values().next().value;
  if (!found) throw new Error("empty sprite sheet");
  return found;
}
