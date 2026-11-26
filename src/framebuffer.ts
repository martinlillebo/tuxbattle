export const WIDTH = 240;
export const HEIGHT = 160;

/** A colour packed the way a Uint32Array view of canvas ImageData reads it on little-endian machines: 0xAABBGGRR. */
export type Color = number;

export function rgb(r: number, g: number, b: number): Color {
  return ((0xff << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

export class Framebuffer {
  readonly pixels: Uint32Array<ArrayBuffer>;

  constructor(
    readonly width = WIDTH,
    readonly height = HEIGHT,
  ) {
    this.pixels = new Uint32Array(width * height);
  }

  fill(color: Color): void {
    this.pixels.fill(color);
  }

  set(x: number, y: number, color: Color): void {
    if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
      this.pixels[y * this.width + x] = color;
    }
  }

  get(x: number, y: number): Color {
    return this.pixels[y * this.width + x] ?? 0;
  }
}
