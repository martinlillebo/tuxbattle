/** The one source of randomness. Tests replace it with a subclass that returns fixed values. */
export abstract class Random {
  /** A number in [0, 1). */
  abstract random(): number;

  /** A whole number from `low` to `high`, both included. */
  int(low: number, high: number): number {
    return low + Math.floor(this.random() * (high - low + 1));
  }

  /** A number from `low` to `high`. */
  uniform(low: number, high: number): number {
    return low + (high - low) * this.random();
  }

  choice<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error("choice from an empty list");
    return items[this.int(0, items.length - 1)] as T;
  }
}

/** sfc32, seeded through splitmix32: fast, small, and the same sequence for the same seed everywhere. */
export class SeededRandom extends Random {
  private a: number;
  private b: number;
  private c: number;
  private d = 1;

  constructor(seed: number = Math.floor(Math.random() * 2 ** 32)) {
    super();
    let s = seed >>> 0;
    const next = () => {
      s = (s + 0x9e3779b9) >>> 0;
      let z = s;
      z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
      z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
      return (z ^ (z >>> 16)) >>> 0;
    };
    this.a = next();
    this.b = next();
    this.c = next();
    for (let i = 0; i < 12; i++) this.random();
  }

  random(): number {
    const t = (((this.a + this.b) >>> 0) + this.d) >>> 0;
    this.d = (this.d + 1) >>> 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) >>> 0;
    this.c = ((this.c << 21) | (this.c >>> 11)) >>> 0;
    this.c = (this.c + t) >>> 0;
    return t / 2 ** 32;
  }
}
