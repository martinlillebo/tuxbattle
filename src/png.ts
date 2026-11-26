/** Decoding PNG sprite sheets, in the browser and in Bun alike. Supports 8-bit RGB(A), grey and palette images. */
import type { Picture } from "./draw";
import { rgb } from "./framebuffer";

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

async function inflate(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export function concat(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

export async function decodePng(bytes: Uint8Array): Promise<Picture> {
  if (!SIGNATURE.every((b, i) => bytes[i] === b)) throw new Error("not a PNG");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let width = 0;
  let height = 0;
  let depth = 0;
  let colorType = 0;
  let palette: number[] = [];
  let alphas: number[] = [];
  const idat: Uint8Array[] = [];
  for (let at = 8; at < bytes.length; ) {
    const length = view.getUint32(at);
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    const data = bytes.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      width = view.getUint32(at + 8);
      height = view.getUint32(at + 12);
      depth = data[8] ?? 0;
      colorType = data[9] ?? 0;
      if (data[12]) throw new Error("interlaced PNGs aren't supported");
    } else if (type === "PLTE") {
      palette = [...data];
    } else if (type === "tRNS") {
      alphas = [...data];
    } else if (type === "IDAT") {
      idat.push(data);
    }
    at += 12 + length;
  }
  if (depth !== 8) throw new Error(`only 8-bit PNGs are supported, not ${depth}-bit`);
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colorType];
  if (!channels) throw new Error(`unknown PNG colour type ${colorType}`);

  const raw = await inflate(concat(idat));
  const stride = width * channels;
  const rows = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const out = rows.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? rows.subarray((y - 1) * stride, y * stride) : new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= channels ? (out[i - channels] ?? 0) : 0;
      const b = prev[i] ?? 0;
      const c = i >= channels ? (prev[i - channels] ?? 0) : 0;
      const x = src[i] ?? 0;
      let predicted = 0;
      if (filter === 1) predicted = a;
      else if (filter === 2) predicted = b;
      else if (filter === 3) predicted = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        predicted = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[i] = (x + predicted) & 0xff;
    }
  }

  const pixels = new Uint32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const p = i * channels;
    let r: number;
    let g: number;
    let b: number;
    let alpha = 255;
    if (colorType === 3) {
      const index = rows[p] ?? 0;
      [r, g, b] = [palette[index * 3] ?? 0, palette[index * 3 + 1] ?? 0, palette[index * 3 + 2] ?? 0];
      alpha = alphas[index] ?? 255;
    } else if (colorType === 0 || colorType === 4) {
      r = g = b = rows[p] ?? 0;
      if (colorType === 4) alpha = rows[p + 1] ?? 255;
    } else {
      [r, g, b] = [rows[p] ?? 0, rows[p + 1] ?? 0, rows[p + 2] ?? 0];
      if (colorType === 6) alpha = rows[p + 3] ?? 255;
    }
    pixels[i] = alpha < 128 ? 0 : rgb(r, g, b);
  }
  return { width, height, pixels };
}
