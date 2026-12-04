import { describe, expect, test } from "bun:test";
import { Battle } from "../src/battle";
import { BAGS, COMBATANTS, ITEMS, MOVES, type MoveId, OPPONENT_IDS, RUN_MESSAGES } from "../src/content";
import { type BattleEvent, MAX_STAGE, type Move } from "../src/model";
import { SeededRandom } from "../src/rng";
import { FixedRandom } from "./support";

const { patch, cis_hardening, friday_hotfix, git_bisect, phishing, prompt_injection, config_drift } = MOVES;
const { vm_snapshot, playbook, bug_tracker } = ITEMS;

const texts = (events: BattleEvent[]) => events.map((e) => e.text);
const kinds = (events: BattleEvent[]) => events.map((e) => e.kind);
const seeded = (seed: number) => new Battle({ rng: new SeededRandom(seed), opponent: "bug" });
const fixed = (value: number) => new Battle({ rng: new FixedRandom(value), opponent: "bug" });

/** A Move that isn't in the content, so its id is made up. */
function testMove(id: string, effect: Move["effect"]): Move {
  return { ...git_bisect, id: id as MoveId, name: id[0]?.toUpperCase() + id.slice(1), effect, power: 0 };
}
const FORK = testMove("fork", "attack_up");
const WARNING = testMove("warning", "attack_down");
const VANISH = testMove("vanish", "evasion_up");

describe("rules", () => {
  test("Patch heals and uses PP", () => {
    const b = seeded(1);
    b.responder.hp = 40;
    b.act(b.responder, b.opponent, patch);
    expect(b.responder.hp).toBe(40 + Math.round(b.responder.maxHp * patch.amount));
    expect(b.responder.pp.patch).toBe(4);
  });

  test("Patch never overheals", () => {
    const b = seeded(1);
    b.responder.hp = b.responder.maxHp - 3;
    b.act(b.responder, b.opponent, patch);
    expect(b.responder.hp).toBe(b.responder.maxHp);
  });

  test("a Move without PP is refused and the Opponent doesn't act", () => {
    const b = seeded(1);
    b.responder.pp.patch = 0;
    expect(texts(b.playTurn(patch))).toEqual(["No PP left for Patch!"]);
    expect(b.responder.hp).toBe(b.responder.maxHp);
  });

  test("Defense caps at the max stage", () => {
    const b = seeded(1);
    b.responder.pp.cis_hardening = 99;
    for (let i = 0; i < MAX_STAGE + 2; i++) b.act(b.responder, b.opponent, cis_hardening);
    expect(b.responder.stages.defense).toBe(MAX_STAGE);
  });

  test("hardening reduces damage", () => {
    const soft = seeded(7);
    const hard = seeded(7);
    hard.responder.stages.defense = 2;
    expect(hard.damage(hard.opponent, hard.responder, 60, false)).toBeLessThan(
      soft.damage(soft.opponent, soft.responder, 60, false),
    );
  });

  test("an attack can miss", () => {
    const b = seeded(1);
    b.rng.int = () => 99;
    const events = b.act(b.responder, b.opponent, friday_hotfix);
    expect(b.opponent.hp).toBe(b.opponent.maxHp);
    expect(events.at(-1)).toMatchObject({ kind: "missed", subject: "OPPONENT" });
  });

  test("a confused Combatant can hit itself", () => {
    const b = fixed(0);
    b.responder.confusedTurns = 3;
    const events = b.act(b.responder, b.opponent, git_bisect);
    expect(b.responder.hp).toBeLessThan(b.responder.maxHp);
    expect(b.opponent.hp).toBe(b.opponent.maxHp);
    expect(b.responder.confusedTurns).toBe(2);
    expect(kinds(events)).toEqual(["confused", "self_hit"]);
  });

  test("confusion wears off", () => {
    const b = fixed(0);
    b.responder.confusedTurns = 1;
    b.act(b.responder, b.opponent, git_bisect);
    expect(b.responder.confusedTurns).toBe(0);
    expect(b.opponent.hp).toBeLessThan(b.opponent.maxHp);
  });

  test("Prompt injection confuses", () => {
    const b = fixed(0);
    b.act(b.opponent, b.responder, prompt_injection);
    expect(b.responder.confusedTurns).toBeGreaterThanOrEqual(2);
    expect(b.responder.confusedTurns).toBeLessThanOrEqual(4);
  });

  test("Configuration drift lowers Defense and raises damage", () => {
    const b = fixed(0);
    const before = b.damage(b.opponent, b.responder, 60, false);
    const events = b.act(b.opponent, b.responder, config_drift);
    expect(b.responder.stages.defense).toBe(-1);
    expect(events.at(-1)?.kind).toBe("stat_fell");
    expect(b.damage(b.opponent, b.responder, 60, false)).toBeGreaterThan(before);
  });

  test("Defense never drops below the minimum or divides by zero", () => {
    const b = fixed(0);
    for (let i = 0; i < MAX_STAGE + 2; i++) b.act(b.opponent, b.responder, config_drift);
    expect(b.responder.stages.defense).toBe(-MAX_STAGE);
    expect(b.responder.effectiveDefense).toBeGreaterThan(0);
  });

  test("Attack stages scale damage both ways", () => {
    const b = fixed(0.99);
    const plain = b.damage(b.opponent, b.responder, 60, false);
    let events = b.act(b.opponent, b.responder, FORK);
    expect(b.opponent.stages.attack).toBe(1);
    expect(events.at(-1)).toMatchObject({ kind: "stat_rose", stat: "attack", text: "Bug's Attack rose!" });
    expect(b.damage(b.opponent, b.responder, 60, false)).toBeGreaterThan(plain);
    events = b.act(b.responder, b.opponent, WARNING);
    expect(b.opponent.stages.attack).toBe(0);
    expect(events.at(-1)?.kind).toBe("stat_fell");
    b.act(b.responder, b.opponent, WARNING);
    expect(b.damage(b.opponent, b.responder, 60, false)).toBeLessThan(plain);
  });

  test("Evasion makes Moves miss, even git bisect", () => {
    const hits = (stage: number) => {
      const b = seeded(5);
      b.opponent.stages.evasion = stage;
      let landed = 0;
      for (let i = 0; i < 400; i++) {
        b.opponent.hp = b.opponent.maxHp;
        if (b.act(b.responder, b.opponent, git_bisect).some((e) => e.kind === "damaged")) landed++;
      }
      return landed;
    };
    expect(hits(0)).toBe(400);
    expect(hits(1)).toBeLessThan(400);
    expect(hits(3)).toBeLessThan(hits(1));
    const b = fixed(0.99);
    b.act(b.opponent, b.responder, VANISH);
    expect(b.opponent.stages.evasion).toBe(1);
    expect(b.opponent.evasion).toBeLessThan(1);
  });

  test("stages stop at the limits with a message", () => {
    const b = fixed(0.99);
    b.opponent.stages.attack = MAX_STAGE;
    expect(b.act(b.opponent, b.responder, FORK).at(-1)?.text).toBe("Bug's Attack won't go any higher!");
    b.responder.stages.attack = -MAX_STAGE;
    expect(b.act(b.opponent, b.responder, WARNING).at(-1)?.text).toBe("Tux's Attack won't go any lower!");
  });

  test("the AI stops pushing a stage at two", () => {
    const b = seeded(3);
    b.opponent.moves = [FORK, WARNING, VANISH, phishing];
    b.opponent.stages = { attack: 2, defense: 0, evasion: 2 };
    b.responder.stages.attack = -2;
    const names = () => new Set(Array.from({ length: 50 }, () => b.chooseOpponentMove().name));
    expect(names()).toEqual(new Set(["Phishing"]));
    b.opponent.stages.attack = 1;
    expect(names().has("Fork")).toBe(true);
  });

  test("the AI avoids redundant status Moves", () => {
    const b = seeded(3);
    b.responder.confusedTurns = 2;
    b.responder.stages.defense = -2;
    for (let i = 0; i < 50; i++) expect(b.chooseOpponentMove().effect).toBe("damage");
  });

  test("a Battle always ends and then ignores input", () => {
    for (const opponent of OPPONENT_IDS) {
      for (let seed = 0; seed < 30; seed++) {
        const b = new Battle({ rng: new SeededRandom(seed), opponent });
        for (let i = 0; i < 200 && !b.over; i++) b.playTurn(git_bisect);
        expect(b.over).toBe(true);
        expect(b.winner).not.toBeNull();
        const hp = [b.responder.hp, b.opponent.hp];
        expect(b.playTurn(git_bisect)).toEqual([]);
        expect([b.responder.hp, b.opponent.hp]).toEqual(hp);
      }
    }
  });

  test("HP is never negative", () => {
    for (const opponent of OPPONENT_IDS) {
      for (let seed = 0; seed < 100; seed++) {
        const b = new Battle({ rng: new SeededRandom(seed), opponent });
        while (!b.over) b.playTurn(friday_hotfix);
        expect(b.responder.hp).toBeGreaterThanOrEqual(0);
        expect(b.opponent.hp).toBeGreaterThanOrEqual(0);
      }
    }
  });

  test("each Battle is against a random Opponent unless one is chosen", () => {
    const met = new Set(
      Array.from({ length: 50 }, (_, seed) => new Battle({ rng: new SeededRandom(seed) }).opponent.id),
    );
    expect(met).toEqual(new Set(OPPONENT_IDS));
    const chosen = new Set(Array.from({ length: 10 }, (_, seed) => seeded(seed).opponent.id));
    expect(chosen).toEqual(new Set(["bug"]));
  });

  test("messages name the Opponent", () => {
    const b = fixed(0);
    expect(b.intro).toBe("A wild Bug appeared in production!");
    b.opponent.hp = 1;
    expect(b.useItem(bug_tracker).at(-1)?.text).toStartWith("Gotcha! Bug was filed as BUG-");
    for (let seed = 0; seed < 20; seed++) expect(seeded(seed).run()[0]?.text).not.toContain("{");
  });
});

describe("Events", () => {
  test("a hit is reported as a Move, then damage, with HP snapshots", () => {
    const b = fixed(0.99);
    const [used, damaged] = b.act(b.responder, b.opponent, git_bisect);
    expect(used).toMatchObject({ kind: "move_used", subject: "RESPONDER", move: git_bisect });
    expect(used?.opponent.hp).toBe(b.opponent.maxHp);
    expect(damaged).toMatchObject({ kind: "damaged", subject: "OPPONENT" });
    expect(damaged?.opponent.hp).toBe(b.opponent.hp);
    expect(b.opponent.hp).toBeLessThan(b.opponent.maxHp);
  });

  test("snapshots don't change after the Event", () => {
    const b = fixed(0.99);
    const first = b.act(b.responder, b.opponent, git_bisect).at(-1);
    const hpThen = first?.opponent.hp;
    b.act(b.responder, b.opponent, git_bisect);
    expect(first?.opponent.hp).toBe(hpThen as number);
    expect(b.opponent.hp).toBeLessThan(hpThen as number);
  });

  test("a critical hit is flagged and announced after the damage", () => {
    const b = fixed(0);
    const events = b.act(b.responder, b.opponent, git_bisect);
    expect(events[1]).toMatchObject({ kind: "damaged", crit: true });
    expect(events[2]?.text).toStartWith("A critical hit");
  });

  test("the losing Combatant faints", () => {
    const b = fixed(0.99);
    b.opponent.hp = 1;
    const events = b.playTurn(git_bisect);
    expect(events.filter((e) => e.kind === "fainted").map((e) => e.subject)).toEqual(["OPPONENT"]);
    expect(events.at(-1)?.text).toStartWith("LOPS wins");
  });

  test("losing ends the Battle as Lost", () => {
    const b = fixed(0.99);
    b.responder.hp = 1;
    b.opponent.speed = 99;
    b.chooseOpponentMove = () => phishing;
    const events = b.playTurn(patch);
    expect(b.outcome).toBe("lost");
    expect(b.winner).toBe(b.opponent);
    expect(events.some((e) => e.kind === "fainted" && e.subject === "RESPONDER")).toBe(true);
  });
});

describe("Bag and Run", () => {
  test("each Battle starts with a fresh copy of its Responder's Bag", () => {
    const b = fixed(0.99);
    expect(b.items).toEqual([vm_snapshot, playbook, bug_tracker]);
    b.responder.hp = 10;
    b.useItem(vm_snapshot);
    expect(BAGS.tux.vm_snapshot).toBe(1);
    expect(fixed(0.99).bag.vm_snapshot).toBe(1);
  });

  test("a VM Snapshot restores half the HP and is used up", () => {
    const b = fixed(0.99);
    b.responder.hp = 10;
    const events = b.useItem(vm_snapshot);
    expect(kinds(events.slice(0, 2))).toEqual(["item_used", "healed"]);
    expect(b.bag.vm_snapshot).toBe(0);
    expect(texts(b.useItem(vm_snapshot))).toEqual(["There are no VM Snapshots left!"]);
  });

  test("Items without effect are refused without spending a Turn", () => {
    const b = fixed(0.99);
    expect(texts(b.useItem(vm_snapshot))).toEqual(["It won't have any effect."]);
    expect(texts(b.useItem(playbook))).toEqual(["It won't have any effect."]);
    expect([b.bag.vm_snapshot, b.bag.playbook]).toEqual([1, 2]);
    expect(b.responder.hp).toBe(b.responder.maxHp);
  });

  test("a Playbook reconverges drift and confusion but keeps hardening", () => {
    const drifted = fixed(0.99);
    drifted.responder.stages.defense = -3;
    drifted.responder.confusedTurns = 2;
    expect(drifted.applyItem(playbook).at(-1)?.kind).toBe("reconverged");
    expect([drifted.responder.stages.defense, drifted.responder.confusedTurns]).toEqual([0, 0]);
    const hardened = fixed(0.99);
    hardened.responder.stages.defense = 2;
    hardened.responder.confusedTurns = 1;
    hardened.applyItem(playbook);
    expect([hardened.responder.stages.defense, hardened.responder.confusedTurns]).toEqual([2, 0]);
  });

  test("a Playbook also undoes a lowered Attack", () => {
    const b = fixed(0.99);
    b.responder.stages.attack = -2;
    expect(b.itemHasEffect(playbook)).toBe(true);
    b.applyItem(playbook);
    expect(b.responder.stages.attack).toBe(0);
  });

  test("Items are used before the Opponent moves, even if it is faster", () => {
    const b = fixed(0.99);
    b.opponent.speed = 99;
    b.responder.hp = 10;
    expect(b.useItem(vm_snapshot)[0]?.kind).toBe("item_used");
  });

  test("catching a weakened Bug ends the Battle", () => {
    const b = fixed(0);
    b.opponent.hp = 1;
    expect(kinds(b.useItem(bug_tracker))).toEqual(["item_used", "catch_shake", "catch_shake", "catch_shake", "caught"]);
    expect(b.outcome).toBe("caught");
    expect(b.winner).toBe(b.responder);
    expect(b.bag.bug_tracker).toBe(2);
  });

  test("a healthy Bug breaks free and then attacks", () => {
    const b = fixed(0.99);
    const k = kinds(b.useItem(bug_tracker));
    expect(k).toContain("broke_free");
    expect(k).toContain("move_used");
    expect(b.over).toBe(false);
  });

  test("the catch chance grows as the Opponent weakens", () => {
    const caught = (hp: number) => {
      let wins = 0;
      for (let seed = 0; seed < 400; seed++) {
        const b = seeded(seed);
        b.opponent.hp = hp;
        b.useItem(bug_tracker);
        if (b.outcome === "caught") wins++;
      }
      return wins;
    };
    expect(caught(160)).toBeLessThan(caught(80));
    expect(caught(80)).toBeLessThan(caught(10));
  });

  test("running away loses the infrastructure", () => {
    const b = seeded(4);
    const events = b.run();
    expect(kinds(events)).toEqual(["fled"]);
    expect(RUN_MESSAGES.map((m) => b.say(m))).toContain(events[0]?.text as string);
    expect(b.outcome).toBe("fled");
    expect(b.winner).toBe(b.opponent);
    expect(b.run()).toEqual([]);
    expect(b.playTurn(git_bisect)).toEqual([]);
  });
});

test("Tux's Moves are Patch, CIS Hardening, Friday hotfix and git bisect", () => {
  expect(COMBATANTS.tux.moves.map((m) => m.name)).toEqual(["Patch", "CIS Hardening", "Friday hotfix", "git bisect"]);
});
