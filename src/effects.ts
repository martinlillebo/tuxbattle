/** Short-lived effects on the battlefield (sparks, sparkles, rings, stars, dust), drawn over the Combatants. */
import type { Framebuffer } from "./framebuffer";
import { type Random, SeededRandom } from "./rng";

export class Effects {
  /** Cosmetic randomness of its own, so effects never change a Battle's rolls. */
  constructor(readonly rng: Random = new SeededRandom(0)) {}

  update(_dt: number): void {}

  draw(_fb: Framebuffer): void {}
}
