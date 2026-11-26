import { expect, test } from "bun:test";
import { all, Runner, type Script, sleep, tween } from "../src/script";

test("scripts wait for time, the next frame, or a condition", () => {
  const log: string[] = [];
  let open = false;
  function* script(): Script {
    log.push("start");
    yield* sleep(0.5);
    log.push("slept");
    yield () => open;
    log.push("opened");
  }
  const runner = new Runner();
  runner.start(script());
  runner.update(0.3);
  expect(log).toEqual(["start"]);
  runner.update(0.3);
  expect(log).toEqual(["start", "slept"]);
  open = true;
  runner.update(0);
  expect(log).toEqual(["start", "slept", "opened"]);
  expect(runner.busy).toBe(false);
});

test("instant mode finishes timed waits at once, and tweens end on exactly 1", () => {
  const seen: number[] = [];
  const runner = new Runner();
  runner.start(
    all(
      tween(1, (p) => seen.push(p)),
      sleep(5),
    ),
  );
  runner.update(Number.POSITIVE_INFINITY);
  expect(runner.busy).toBe(false);
  expect(seen.at(-1)).toBe(1);
});
