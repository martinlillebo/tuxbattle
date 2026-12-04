import { expect, test } from "bun:test";
import { pickIndex, pickRow } from "../src/picking";

test("hovering only highlights", () => {
  expect(pickRow({ kind: "hover" }, true)).toBe("highlight");
  expect(pickRow({ kind: "hover", touch: true }, false)).toBe("highlight");
});

test("a mouse click chooses at once, even on a fresh row", () => {
  expect(pickRow({ kind: "tap" }, true)).toBe("choose");
  expect(pickRow({ kind: "tap" }, false)).toBe("choose");
});

test("a touch highlights a fresh row and chooses the highlighted one", () => {
  expect(pickRow({ kind: "tap", touch: true }, true)).toBe("highlight");
  expect(pickRow({ kind: "tap", touch: true }, false)).toBe("choose");
});

test("a touch chooses at once where lists don't apply", () => {
  expect(pickRow({ kind: "tap", touch: true }, true, false)).toBe("choose");
});

test("number keys map to rows", () => {
  expect(pickIndex("pick1")).toBe(0);
  expect(pickIndex("pick4")).toBe(3);
  expect(pickIndex("up")).toBe(-1);
});
