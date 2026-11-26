import { Random } from "../src/rng";

/** Deterministic stand-in: random() returns `value`; int() and choice() return their lowest values. */
export class FixedRandom extends Random {
  constructor(public value = 0) {
    super();
  }

  random(): number {
    return this.value;
  }

  override int(low: number): number {
    return low;
  }
}
