/** Writing PNGs from the tools: screenshots of the framebuffer, and palette-indexed sprite sheets. */
import { deflateSync } from "node:zlib";
import { isOpaque, type Picture } from "../src/draw";
import { concat } from "../src/png";

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = (CRC_TABLE[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(new TextEncoder().encode(type), 4);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function png(width: number, height: number, colorType: number, rows: Uint8Array, extra: Uint8Array[] = []) {
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header.set([8, colorType, 0, 0, 0], 8);
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    ...extra,
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", new Uint8Array()),
  ];
  return concat(parts);
}

/** An RGB PNG of a picture, each pixel blown up to `zoom`×`zoom`. */
export function encodePng(pic: Picture, zoom = 1): Uint8Array {
  const width = pic.width * zoom;
  const stride = width * 3 + 1;
  const rows = new Uint8Array(stride * pic.height * zoom);
  for (let y = 0; y < pic.height * zoom; y++) {
    for (let x = 0; x < width; x++) {
      const c = pic.pixels[Math.floor(y / zoom) * pic.width + Math.floor(x / zoom)] ?? 0;
      rows.set([c & 0xff, (c >>> 8) & 0xff, (c >>> 16) & 0xff], y * stride + 1 + x * 3);
    }
  }
  return png(width, pic.height * zoom, 2, rows);
}

/** A palette-indexed PNG, index 0 transparent, for sprite sheets that any pixel editor can open. */
export function encodeIndexedPng(pic: Picture): Uint8Array {
  const colors = [0];
  const index = new Map<number, number>([[0, 0]]);
  const stride = pic.width + 1;
  const rows = new Uint8Array(stride * pic.height);
  for (let i = 0; i < pic.pixels.length; i++) {
    const c = isOpaque(pic.pixels[i] ?? 0) ? (pic.pixels[i] ?? 0) : 0;
    let n = index.get(c);
    if (n === undefined) {
      n = colors.length;
      if (n > 255) throw new Error("a sprite sheet may use at most 255 colours");
      colors.push(c);
      index.set(c, n);
    }
    rows[Math.floor(i / pic.width) * stride + 1 + (i % pic.width)] = n;
  }
  const plte = new Uint8Array(colors.flatMap((c) => [c & 0xff, (c >>> 8) & 0xff, (c >>> 16) & 0xff]));
  return png(pic.width, pic.height, 3, rows, [chunk("PLTE", plte), chunk("tRNS", new Uint8Array([0]))]);
}
