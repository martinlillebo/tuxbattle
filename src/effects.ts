/** Short-lived effects on the battlefield (sparks, sparkles, rings, stars, dust), drawn over the Combatants. */
import { FIELD_HEIGHT } from "./arenas";
import type { Color, Framebuffer } from "./framebuffer";
import { rgb } from "./framebuffer";
import { type Random, SeededRandom } from "./rng";

export interface Area {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

type Shape = "dot" | "star" | "plus" | "twinkle";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  age: number;
  color: Color;
  shape: Shape;
  size: number;
}

interface Ring {
  x: number;
  y: number;
  radius: number;
  grow: number;
  squash: number;
  life: number;
  age: number;
  color: Color;
}

interface Glitch {
  area: Area;
  life: number;
  age: number;
  next: number;
  rows: number[];
}

const GLITCH_STEP = 0.04;
const WHITE = rgb(255, 255, 255);
const YELLOW = rgb(255, 224, 64);
const ORANGE = rgb(255, 140, 32);

export class Effects {
  private particles: Particle[] = [];
  private rings: Ring[] = [];
  private glitches: Glitch[] = [];

  /** Cosmetic randomness of its own, so effects never change a Battle's rolls. */
  constructor(readonly rng: Random = new SeededRandom(0)) {}

  /** How many things are still alive. */
  get count(): number {
    return this.particles.length + this.rings.length + this.glitches.length;
  }

  get particleCount(): number {
    return this.particles.length;
  }

  get ringCount(): number {
    return this.rings.length;
  }

  get glitchCount(): number {
    return this.glitches.length;
  }

  clear(): void {
    this.particles = [];
    this.rings = [];
    this.glitches = [];
  }

  private between(lo: number, hi: number): number {
    return lo + this.rng.random() * (hi - lo);
  }

  private add(p: Partial<Particle> & Pick<Particle, "x" | "y" | "color">): void {
    this.particles.push({ vx: 0, vy: 0, gravity: 0, life: 0.5, age: 0, shape: "dot", size: 1, ...p });
  }

  /** Confetti drifting down from above the top edge across the width. */
  confetti(width: number, colors: readonly Color[], n = 160, life = 3): void {
    for (let i = 0; i < n; i++) {
      this.add({
        x: this.between(0, width),
        y: -this.between(0, 30),
        vx: this.between(-8, 8),
        vy: this.between(30, 50),
        gravity: 12,
        life: life * this.between(0.7, 1),
        color: this.rng.choice(colors),
        size: this.rng.random() < 0.5 ? 2 : 1,
      });
    }
  }

  /** A burst of sparks from a point, fanning out towards `facing` (-1 left, 1 right, 0 all round) and falling. */
  sparks(x: number, y: number, color: Color, n = 14, speed = 90, facing = 0): void {
    const palette = [WHITE, YELLOW, color, ORANGE];
    for (let i = 0; i < n; i++) {
      const angle = facing === 0 ? this.between(0, Math.PI * 2) : (facing > 0 ? 0 : Math.PI) + this.between(-1.7, 1.7);
      const v = this.between(speed * 0.4, speed);
      const flare = i % 4 === 0;
      this.add({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 25,
        gravity: 120,
        life: this.between(0.35, 0.6),
        color: flare ? WHITE : (palette[i % palette.length] ?? color),
        shape: flare ? "plus" : "dot",
        size: 2,
      });
    }
  }

  /** Twinkles over an area, drifting up just above it: every other one in `alt` (white unless given). */
  sparkle(area: Area, color: Color, n = 16, speed = 22, alt: Color = WHITE): void {
    for (let i = 0; i < n; i++) {
      this.add({
        x: this.between(area.x + 2, area.x + area.w - 2),
        y: this.between(area.y + area.h * 0.1, area.y + area.h),
        vy: -this.between(speed * 0.5, speed),
        life: this.between(0.6, 1.0),
        color: i % 2 === 0 ? alt : color,
        shape: "twinkle",
      });
    }
  }

  /** An ellipse that grows from a point and blinks out. */
  ring(x: number, y: number, radius: number, color: Color, life = 0.6, squash = 0.5): void {
    this.rings.push({ x, y, radius: radius * 0.3, grow: radius / life, squash, life, age: 0, color });
  }

  /** Little stars that burst out and drift down. */
  stars(x: number, y: number, color: Color, n = 10): void {
    for (let i = 0; i < n; i++) {
      const angle = this.between(0, Math.PI * 2);
      const v = this.between(25, 70);
      this.add({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 25,
        gravity: 60,
        life: this.between(0.6, 1.0),
        color: i % 3 === 0 ? WHITE : color,
        shape: "star",
      });
    }
  }

  /** Dust puffs kicked up along the bottom of an area. */
  dust(area: Area, color: Color, n = 12): void {
    for (let i = 0; i < n; i++) {
      this.add({
        x: this.between(area.x + 2, area.x + area.w - 2),
        y: area.y + area.h - this.between(0, 4),
        vx: this.between(-18, 18),
        vy: -this.between(6, 22),
        life: this.between(0.4, 0.8),
        color,
        size: 2,
      });
    }
  }

  /** The rows of a rectangle jump sideways for a moment. */
  glitch(area: Area, seconds = 0.4): void {
    this.glitches.push({ area, life: seconds, age: 0, next: 0, rows: [] });
  }

  update(dt: number): void {
    for (const p of this.particles) {
      p.age += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const r of this.rings) {
      r.age += dt;
      r.radius += r.grow * dt;
    }
    this.rings = this.rings.filter((r) => r.age < r.life);
    for (const g of this.glitches) {
      g.age += dt;
      if (g.age >= g.next) {
        g.next = g.age + GLITCH_STEP;
        g.rows = Array.from({ length: g.area.h }, () =>
          this.rng.random() < 0.3 ? Math.round(this.between(-8, 8)) : 0,
        );
      }
    }
    this.glitches = this.glitches.filter((g) => g.age < g.life);
  }

  draw(fb: Framebuffer): void {
    for (const g of this.glitches) this.drawGlitch(fb, g);
    for (const r of this.rings) {
      if (r.age / r.life > 0.6 && Math.floor(r.age * 30) % 2 === 0) continue;
      const steps = Math.max(16, Math.round(r.radius * 4));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        plot(
          fb,
          Math.round(r.x + Math.cos(a) * r.radius),
          Math.round(r.y + Math.sin(a) * r.radius * r.squash),
          r.color,
        );
      }
    }
    for (const p of this.particles) {
      if (p.age / p.life > 0.7 && Math.floor(p.age * 30) % 2 === 0) continue;
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      if (p.shape === "plus" || (p.shape === "twinkle" && Math.floor(p.age * 10) % 2 === 0)) {
        plot(fb, x, y, p.color);
        plot(fb, x - 1, y, p.color);
        plot(fb, x + 1, y, p.color);
        plot(fb, x, y - 1, p.color);
        plot(fb, x, y + 1, p.color);
      } else if (p.shape === "twinkle") {
        for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) plot(fb, x + dx, y + dy, p.color);
      } else if (p.shape === "star") {
        plot(fb, x, y, p.color);
        plot(fb, x - 1, y, p.color);
        plot(fb, x + 1, y, p.color);
        plot(fb, x, y - 1, p.color);
        plot(fb, x, y + 1, p.color);
      } else {
        for (let dy = 0; dy < p.size; dy++) for (let dx = 0; dx < p.size; dx++) plot(fb, x + dx, y + dy, p.color);
      }
    }
  }

  private drawGlitch(fb: Framebuffer, g: Glitch): void {
    const { x, y, w, h } = g.area;
    for (let row = 0; row < h; row++) {
      const shift = g.rows[row] ?? 0;
      const py = y + row;
      if (!shift || py < 0 || py >= FIELD_HEIGHT) continue;
      const copy: Color[] = [];
      for (let col = 0; col < w; col++) copy.push(fb.get(x + col, py));
      for (let col = 0; col < w; col++) {
        const src = col - shift;
        const px = x + col;
        if (px < 0 || px >= fb.width) continue;
        const c = copy[src];
        if (c !== undefined) fb.set(px, py, c);
      }
    }
  }
}

function plot(fb: Framebuffer, x: number, y: number, color: Color): void {
  if (y < FIELD_HEIGHT) fb.set(x, y, color);
}
