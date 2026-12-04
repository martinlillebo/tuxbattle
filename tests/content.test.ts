import { expect, test } from "bun:test";
import {
  BAGS,
  BREAK_FREE_MESSAGES,
  COMBATANTS,
  ITEMS,
  MOVES,
  OPPONENT_IDS,
  RESPONDER_IDS,
  RUN_MESSAGES,
  SHAKE_MESSAGES,
} from "../src/content";

/** What fits beside the name in the smallest status box. */
const LEVEL_MAX_LENGTH = 6;
const NAME_AND_LEVEL_MAX_LENGTH = 16;

test("every Combatant has 1 to 4 Moves, and a name and Level that fit a status box", () => {
  for (const c of Object.values(COMBATANTS)) {
    expect(c.moves.length).toBeGreaterThanOrEqual(1);
    expect(c.moves.length).toBeLessThanOrEqual(4);
    expect(c.level.length).toBeLessThanOrEqual(LEVEL_MAX_LENGTH);
    expect(c.name.length + c.level.length).toBeLessThanOrEqual(NAME_AND_LEVEL_MAX_LENGTH);
  }
});

test("every Combatant is a Responder or an Opponent; each Opponent has an intro", () => {
  expect(RESPONDER_IDS).toEqual(["tux"]);
  expect(OPPONENT_IDS).toEqual(["bug", "dns", "expired_cert", "fork_bomb", "heisenbug"]);
  expect(Object.keys(COMBATANTS).sort()).toEqual([...RESPONDER_IDS, ...OPPONENT_IDS].sort());
  for (const id of OPPONENT_IDS) expect(COMBATANTS[id].intro).toContain("{opponent}");
  for (const c of Object.values(COMBATANTS)) expect(c.blurb.length).toBeGreaterThan(0);
});

test("Tux's Bag holds a VM Snapshot, Playbooks and Bug Trackers, in that order", () => {
  expect(Object.entries(BAGS.tux).map(([id, count]) => [ITEMS[id as keyof typeof ITEMS].effect, count])).toEqual([
    ["restore_hp", 1],
    ["reconverge", 2],
    ["catch", 3],
  ]);
});

test("the only placeholders in text are {opponent} and {responder}", () => {
  const texts = [
    ...Object.values(COMBATANTS).map((c) => c.intro),
    ...Object.values(ITEMS).flatMap((i) => [i.description, i.flavor]),
    ...RUN_MESSAGES,
    ...BREAK_FREE_MESSAGES,
    ...SHAKE_MESSAGES,
  ];
  for (const text of texts) expect(text.replaceAll("{opponent}", "").replaceAll("{responder}", "")).not.toMatch(/[{}]/);
  expect(RUN_MESSAGES.length).toBeGreaterThanOrEqual(3);
});

test("every Move has a sound", () => {
  for (const move of Object.values(MOVES)) expect(move.sound).not.toBe("");
});
