import { expect, test } from "bun:test";
import { Combatant } from "../src/model";
import { shoutNames, statusTags } from "../src/text";

test("Combatant names are shouted, but the Bug Tracker keeps its name", () => {
  expect(shoutNames("Tux used Patch!", ["Tux", "Bug"])).toBe("TUX used Patch!");
  expect(shoutNames("You used a Bug Tracker! Bug broke free", ["Tux", "Bug"])).toBe(
    "You used a Bug Tracker! BUG broke free",
  );
  expect(shoutNames("Fork Bomb's Attack rose!", ["Tux", "Fork Bomb"])).toBe("FORK BOMB's Attack rose!");
});

test("status tags shorten when they don't fit", () => {
  const c = new Combatant("tux", "Tux", 100, 50, 50, 50, []);
  expect(statusTags(c)).toBe("");
  c.stages.attack = 1;
  c.stages.defense = -2;
  c.confusedTurns = 2;
  expect(statusTags(c)).toBe("ATK+1 DEF-2 CONF");
  expect(statusTags(c, 10)).toBe("A+1 D-2 ?");
  c.automation = 0.06;
  expect(statusTags(c)).toBe("ATK+1 DEF-2 CONF CRON");
  expect(statusTags(c, 12)).toBe("A+1 D-2 ? *");
  c.automation = 0;
  c.outOfScope = true;
  expect(statusTags(c)).toBe("ATK+1 DEF-2 CONF OOS");
  expect(statusTags(c, 12)).toBe("A+1 D-2 ? X");
  c.outOfScope = false;
  c.miner = 0.04;
  expect(statusTags(c)).toBe("ATK+1 DEF-2 CONF MINE");
  expect(statusTags(c, 12)).toBe("A+1 D-2 ? $");
});
