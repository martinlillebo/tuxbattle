/**
 * Scripts: generator functions that play out over time, such as a Turn's animations. A script yields what it waits
 * for and gets back the seconds that passed:
 *
 * - `yield n` waits n seconds (`yield 0` waits for the next frame);
 * - `yield () => condition` waits until the condition holds (checked every frame, and straight away).
 *
 * Stepping a script with `Infinity` seconds (instant mode) finishes every timed wait at once; conditions still hold
 * it up.
 */
export type Wait = number | (() => boolean);
export type Script = Generator<Wait, void, number>;

/** How many waits a script may pass in one step; guards against loops that never wait in instant mode. */
const MAX_RESUMES_PER_STEP = 1000;

export class Task {
  private wait: Wait | undefined;
  private elapsed = 0;
  done = false;

  constructor(private readonly script: Script) {}

  /** Advance by `dt` seconds. Returns whether the script has finished. */
  step(dt: number): boolean {
    if (this.done) return true;
    const instant = dt === Number.POSITIVE_INFINITY;
    this.elapsed += dt;
    for (let i = 0; i < MAX_RESUMES_PER_STEP; i++) {
      const wait = this.wait;
      if (typeof wait === "number" && this.elapsed < wait) return false;
      if (typeof wait === "function" && !wait()) return false;
      const result = this.script.next(this.elapsed);
      if (result.done) {
        this.done = true;
        return true;
      }
      this.wait = result.value;
      this.elapsed = instant ? Number.POSITIVE_INFINITY : 0;
      if (typeof this.wait === "number" && !instant) return false;
    }
    return false;
  }
}

/** Runs scripts side by side. */
export class Runner {
  private tasks: Task[] = [];

  /** In instant mode, scripts run as far as they can as soon as they start. */
  constructor(private readonly instant = false) {}

  start(script: Script): Task {
    const task = new Task(script);
    this.tasks.push(task);
    task.step(this.instant ? Number.POSITIVE_INFINITY : 0);
    this.tasks = this.tasks.filter((t) => !t.done);
    return task;
  }

  update(dt: number): void {
    for (const task of [...this.tasks]) task.step(dt);
    this.tasks = this.tasks.filter((t) => !t.done);
  }

  get busy(): boolean {
    return this.tasks.length > 0;
  }

  stop(): void {
    this.tasks = [];
  }
}

/** Wait `seconds`. */
export function* sleep(seconds: number): Script {
  yield seconds;
}

/** Call `f` every frame for `seconds` with the progress from 0 to 1, ending on exactly 1. */
export function* tween(seconds: number, f: (progress: number) => void): Script {
  let t = 0;
  while (t < seconds) {
    f(t / seconds);
    t += yield 0;
  }
  f(1);
}

/** Run scripts side by side until all have finished. */
export function* all(...scripts: Script[]): Script {
  const tasks = scripts.map((s) => new Task(s));
  for (const task of tasks) task.step(0);
  while (tasks.some((t) => !t.done)) {
    const dt = yield 0;
    for (const task of tasks) task.step(dt);
  }
}

export const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);
export const easeIn = (t: number): number => t * t;
