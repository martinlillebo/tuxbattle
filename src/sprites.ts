/** Sprite sheets: one frame per pose and Mood, all frames the same size and anchored alike (ADR 0004). */
import type { CombatantId, ResponderId } from "./content";
import type { Picture } from "./draw";
import { decodePng } from "./png";
import bugUrl from "./sprites/bug.png";
import coworkersUrl from "./sprites/coworkers.png";
import dnsUrl from "./sprites/dns.png";
import expiredCertUrl from "./sprites/expired_cert.png";
import forkBombUrl from "./sprites/fork_bomb.png";
import heisenbugUrl from "./sprites/heisenbug.png";
import officeFoesUrl from "./sprites/office_foes.png";
import productOwnerUrl from "./sprites/product_owner.png";
import productOwnerWalkUrl from "./sprites/product_owner_walk.png";
import SHEETS_JSON from "./sprites/sheets.json";
import sysadminUrl from "./sprites/sysadmin.png";
import sysadminWalkUrl from "./sprites/sysadmin_walk.png";
import trackerUrl from "./sprites/tracker.png";
import tuxUrl from "./sprites/tux.png";
import tuxWalkUrl from "./sprites/tux_walk.png";
import unpatchedServerUrl from "./sprites/unpatched_server.png";

/** One sheet per Combatant, plus the Bug Tracker, and the overworld experiment's walking Responders, coworkers and Opponents. */
export type SheetName = CombatantId | "tracker" | `${ResponderId}_walk` | "coworkers" | "office_foes";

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
  sysadmin: sysadminUrl,
  product_owner: productOwnerUrl,
  bug: bugUrl,
  heisenbug: heisenbugUrl,
  fork_bomb: forkBombUrl,
  expired_cert: expiredCertUrl,
  dns: dnsUrl,
  unpatched_server: unpatchedServerUrl,
  tracker: trackerUrl,
  tux_walk: tuxWalkUrl,
  coworkers: coworkersUrl,
  office_foes: officeFoesUrl,
  sysadmin_walk: sysadminWalkUrl,
  product_owner_walk: productOwnerWalkUrl,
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

/** The layout of every sheet; a sheet missing from `sheets.json` fails to compile. */
export const SHEET_INFO: Record<SheetName, SheetInfo> = SHEETS_JSON;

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

/** A Combatant's sheet by content id. */
export function sheetFor(sheets: Sheets, id: CombatantId): Sheet {
  return sheets[id];
}

/** A frame by name, falling back to the first frame. */
export function frame(sheet: Sheet, name: string): Picture {
  const found = sheet.frames.get(name) ?? sheet.frames.values().next().value;
  if (!found) throw new Error("empty sprite sheet");
  return found;
}
