import { describe, expect, test } from "bun:test";
import { Battle } from "../src/battle";
import {
  BAGS,
  COMBATANTS,
  ITEMS,
  MOVES,
  type MoveId,
  OPPONENT_IDS,
  type OpponentId,
  RUN_MESSAGES,
} from "../src/content";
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

  describe("the weighted pick", () => {
    const { cannot_reproduce, untrusted, fork, invoice_exe } = MOVES;
    /** The Move picked for a given draw, against a Battle where the signature's condition holds or not. */
    const pick = (opponent: OpponentId, draw: number, setup: (b: Battle) => void) => {
      const b = new Battle({ rng: new FixedRandom(draw), opponent });
      setup(b);
      return b.chooseOpponentMove().id;
    };
    // Each signature is its Opponent's first Move. With four Moves, uniform draws pick the first below 0.25. Signature first, weight W: it covers W/(W+3).
    const justAbove = 0.25 + 0.01;
    const lowHp = (c: { hp: number; maxHp: number }) => {
      c.hp = Math.floor(c.maxHp * 0.3);
    };

    test("Heisenbug favours Cannot reproduce at half HP or less", () => {
      expect(pick("heisenbug", justAbove, () => {})).not.toBe(cannot_reproduce.id);
      expect(pick("heisenbug", justAbove, (b) => lowHp(b.opponent))).toBe(cannot_reproduce.id);
    });

    test("Expired Cert favours Untrusted until the Responder's Attack is lowered", () => {
      expect(pick("expired_cert", justAbove, () => {})).toBe(untrusted.id);
      expect(pick("expired_cert", justAbove, (b) => (b.responder.stages.attack = -1))).not.toBe(untrusted.id);
    });

    test("Fork Bomb favours Fork on its first two Moves only", () => {
      expect(pick("fork_bomb", justAbove, () => {})).toBe(fork.id);
      expect(
        pick("fork_bomb", justAbove, (b) => {
          b.opponentMovesUsed = 2;
        }),
      ).not.toBe(fork.id);
    });

    test("the Opponent's Moves are counted", () => {
      const b = new Battle({ rng: new FixedRandom(0.5), opponent: "fork_bomb" });
      b.playTurn(git_bisect);
      b.playTurn(git_bisect);
      expect(b.opponentMovesUsed).toBe(2);
    });

    test("a self-hit while confused and a Move turned down by Out of scope both count", () => {
      const confused = new Battle({ rng: new FixedRandom(0), opponent: "fork_bomb" });
      confused.opponent.confusedTurns = 3;
      confused.act(confused.opponent, confused.responder, fork);
      expect(confused.opponentMovesUsed).toBe(1);

      const po = new Battle({ rng: new FixedRandom(0.5), responder: "product_owner", opponent: "bug" });
      po.responder.outOfScope = true;
      const events = po.act(po.opponent, po.responder, MOVES.phishing);
      expect(events.some((e) => e.kind === "blocked")).toBe(true);
      expect(po.opponentMovesUsed).toBe(1);
    });

    test("Unpatched Server favours Invoice.pdf.exe when the Responder is at 40% HP or less", () => {
      expect(pick("unpatched_server", justAbove, () => {})).not.toBe(invoice_exe.id);
      expect(pick("unpatched_server", justAbove, (b) => lowHp(b.responder))).toBe(invoice_exe.id);
    });

    test("the Bug stays uniform", () => {
      const rng = new FixedRandom(0);
      const b = new Battle({ rng, opponent: "bug" });
      const n = b.opponent.moves.length;
      const picks = Array.from({ length: n }, (_, i) => {
        rng.value = (i + 0.5) / n;
        return b.chooseOpponentMove().id;
      });
      expect(picks).toEqual(b.opponent.moves.map((m) => m.id));
    });

    test("a weighted Move that isn't worth it is never picked", () => {
      const rng = new FixedRandom(0);
      const b = new Battle({ rng, opponent: "fork_bomb" });
      b.opponent.stages.attack = 2;
      for (const draw of [0, 0.1, 0.5, 0.9, 0.999]) {
        rng.value = draw;
        expect(b.chooseOpponentMove().id).not.toBe(fork.id);
      }
    });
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
    expect(events.at(-1)?.text).toStartWith("You win");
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

describe("the SysAdmin's Moves", () => {
  const { kill_9, automate } = MOVES;
  /** A Turn in which the Opponent only uses Phishing, after the Responder. */
  const quietTurn = (b: Battle, move: Move) => {
    b.chooseOpponentMove = () => phishing;
    b.opponent.speed = 0;
    return b.playTurn(move);
  };

  test("kill -9 ignores the target's Evasion; git bisect doesn't", () => {
    const b = seeded(5);
    b.opponent.stages.evasion = MAX_STAGE;
    b.rng.int = () => 99;
    expect(kinds(b.act(b.responder, b.opponent, kill_9)).at(-1)).toBe("damaged");
    expect(kinds(b.act(b.responder, b.opponent, git_bisect)).at(-1)).toBe("missed");
  });

  test("Automate never misses and sets up an Automation on the target", () => {
    const b = seeded(5);
    b.opponent.stages.evasion = MAX_STAGE;
    b.rng.int = () => 99;
    const events = b.act(b.responder, b.opponent, automate);
    expect(events.at(-1)).toMatchObject({
      kind: "automated",
      subject: "OPPONENT",
      text: "A cron job now runs against Bug!",
    });
    expect(b.opponent.automation).toBe(automate.amount);
    expect(b.opponent.hp).toBe(b.opponent.maxHp);
  });

  test("an Automation first runs at the end of the next Turn, then every Turn, ignoring stages", () => {
    const b = fixed(0.99);
    b.rng.int = (low) => low;
    const share = Math.round(b.opponent.maxHp * automate.amount);
    expect(kinds(quietTurn(b, automate))).not.toContain("automation_ran");
    b.opponent.stages.defense = MAX_STAGE;
    b.responder.hp = b.responder.maxHp;
    const before = b.opponent.hp;
    b.chooseOpponentMove = () => testMove("idle", "evasion_up");
    const events = b.playTurn(testMove("wait", "evasion_up"));
    expect(events.at(-1)).toMatchObject({
      kind: "automation_ran",
      subject: "OPPONENT",
      text: `The automation runs! Bug lost ${share} HP.`,
    });
    expect(b.opponent.hp).toBe(before - share);
    b.bag.vm_snapshot = 1;
    b.responder.hp = 10;
    expect(kinds(b.useItem(vm_snapshot)).at(-1)).toBe("automation_ran");
    expect(b.opponent.hp).toBe(before - 2 * share);
  });

  test("Automate used again fails, and the Turn is spent", () => {
    const b = fixed(0.99);
    b.opponent.automation = automate.amount;
    const events = quietTurn(b, automate);
    expect(texts(events)).toContain("It's already automated!");
    expect(kinds(events)).toContain("move_used");
    expect(b.opponent.automation).toBe(automate.amount);
  });

  test("an Automation can win the Battle", () => {
    const b = fixed(0.99);
    b.opponent.automation = automate.amount;
    b.chooseOpponentMove = () => testMove("idle", "evasion_up");
    b.opponent.hp = 1;
    const events = b.playTurn(testMove("wait", "evasion_up"));
    expect(kinds(events).slice(-3)).toEqual(["automation_ran", "fainted", "message"]);
    expect(b.outcome).toBe("won");
  });

  test("an Automation doesn't run once the Battle is over", () => {
    const b = fixed(0.99);
    b.opponent.automation = automate.amount;
    b.opponent.hp = 1;
    const events = b.playTurn(git_bisect);
    expect(b.outcome).toBe("won");
    expect(kinds(events)).not.toContain("automation_ran");
  });

  test("Automate's own Turn doesn't run it, even when the Opponent moves first", () => {
    const b = fixed(0.99);
    b.chooseOpponentMove = () => phishing;
    b.opponent.speed = 999;
    const events = b.playTurn(automate);
    expect(kinds(events)[0]).toBe("move_used");
    expect(events[0]?.subject).toBe("OPPONENT");
    expect(kinds(events)).not.toContain("automation_ran");
    expect(b.opponent.automation).toBe(automate.amount);
  });

  test("the Opponent AI doesn't automate twice", () => {
    const b = seeded(3);
    b.opponent.moves = [automate, phishing];
    b.responder.automation = automate.amount;
    for (let i = 0; i < 30; i++) expect(b.chooseOpponentMove().name).toBe("Phishing");
  });

  test("Item names starting with a vowel take 'an'", () => {
    const b = fixed(0.99);
    b.responder.stages.defense = -1;
    expect(b.applyItem(ITEMS.etckeeper)[0]?.text).toStartWith("You used an etckeeper!");
    expect(b.applyItem(ITEMS.coffee)[0]?.text).toStartWith("You used a Coffee!");
  });
});

describe("the Product Owner's Moves", () => {
  const { set_up_meeting, reprioritise, out_of_scope, untrusted } = MOVES;
  const po = (rng = new FixedRandom(0.99)) => new Battle({ rng, responder: "product_owner", opponent: "bug" });

  test("Set up a meeting lowers the target's Attack by two stages; Reprioritise its Defense", () => {
    const b = po();
    b.rng.int = (low) => low;
    expect(b.act(b.responder, b.opponent, set_up_meeting).at(-1)).toMatchObject({
      kind: "stat_fell",
      subject: "OPPONENT",
      stat: "attack",
      text: "Bug's Attack harshly fell!",
    });
    expect(b.opponent.stages.attack).toBe(-2);
    b.act(b.responder, b.opponent, reprioritise);
    expect(b.opponent.stages.defense).toBe(-2);
    b.opponent.stages.attack = -5;
    b.act(b.responder, b.opponent, set_up_meeting);
    expect(b.opponent.stages.attack).toBe(-MAX_STAGE);
  });

  test("Out of scope never misses and turns down the next Move aimed at the user, once", () => {
    const b = po();
    b.responder.stages.evasion = 0;
    const set = b.act(b.responder, b.opponent, out_of_scope);
    expect(set.at(-1)).toMatchObject({ kind: "descoped", subject: "RESPONDER" });
    expect(b.responder.outOfScope).toBe(true);
    b.rng.int = (low) => low;
    const blocked = b.act(b.opponent, b.responder, phishing);
    expect(kinds(blocked)).toEqual(["move_used", "blocked"]);
    expect(blocked.at(-1)).toMatchObject({ subject: "RESPONDER", text: "Product Owner declared it out of scope!" });
    expect(b.responder.hp).toBe(b.responder.maxHp);
    expect(b.responder.outOfScope).toBe(false);
    expect(kinds(b.act(b.opponent, b.responder, phishing)).at(-1)).toBe("damaged");
  });

  test("Set up a meeting never misses, even an evasive Opponent", () => {
    const b = po();
    b.opponent.stages.evasion = MAX_STAGE;
    b.rng.int = () => 99;
    expect(kinds(b.act(b.responder, b.opponent, set_up_meeting)).at(-1)).toBe("stat_fell");
  });

  test("in a Turn, the Opponent's hit on an out-of-scope Product Owner is turned down", () => {
    const b = po();
    b.responder.outOfScope = true;
    b.chooseOpponentMove = () => phishing;
    b.rng.int = (low) => low;
    const events = b.playTurn(set_up_meeting);
    expect(events.filter((e) => e.kind === "blocked")).toHaveLength(1);
    expect(b.responder.hp).toBe(b.responder.maxHp);
    expect(b.responder.outOfScope).toBe(false);
  });

  test("hitting itself while confused leaves Out of scope set", () => {
    const b = po(new FixedRandom(0));
    b.responder.outOfScope = true;
    b.responder.confusedTurns = 3;
    expect(kinds(b.act(b.responder, b.opponent, MOVES.escalate)).at(-1)).toBe("self_hit");
    expect(b.responder.outOfScope).toBe(true);
  });

  test("Out of scope also turns down Moves that change a stage or confuse", () => {
    for (const move of [untrusted, config_drift, prompt_injection]) {
      const b = po();
      b.responder.outOfScope = true;
      expect(kinds(b.act(b.opponent, b.responder, move)).at(-1)).toBe("blocked");
      expect(b.responder.changedStages).toEqual([]);
      expect(b.responder.confusedTurns).toBe(0);
    }
  });

  test("Out of scope lasts through the user's own Moves and the Opponent's self-buffs", () => {
    const b = po();
    b.responder.outOfScope = true;
    b.act(b.opponent, b.opponent, FORK);
    b.act(b.responder, b.opponent, MOVES.escalate);
    expect(b.responder.outOfScope).toBe(true);
  });

  test("Out of scope used again fails, and the Turn is spent", () => {
    const b = po();
    b.responder.outOfScope = true;
    b.chooseOpponentMove = () => FORK;
    const events = b.playTurn(out_of_scope);
    expect(texts(events)).toContain("It's already out of scope!");
    expect(b.responder.pp.out_of_scope).toBe((out_of_scope.maxPp ?? 0) - 1);
  });

  test("each Responder is sent out with its own line", () => {
    expect(po().sendOut).toBe("Go! Product Owner! (joined 4 min late)");
    expect(fixed(0.5).sendOut).toBe("Go! Tux!");
  });
});

describe("the Unpatched Server's Cryptominer", () => {
  const { cryptominer } = MOVES;
  const server = () => {
    const b = new Battle({ rng: new FixedRandom(0.99), opponent: "unpatched_server" });
    b.rng.int = (low) => low;
    return b;
  };
  const IDLE = testMove("idle", "evasion_up");

  test("plants a Cryptominer on the Responder, which can miss", () => {
    const b = server();
    const events = b.act(b.opponent, b.responder, cryptominer);
    expect(events.at(-1)).toMatchObject({
      kind: "mining",
      subject: "RESPONDER",
      text: "A cryptominer now runs on Tux's CPU!",
    });
    expect(b.responder.miner).toBe(cryptominer.amount);
    const missing = server();
    missing.rng.int = () => 99;
    expect(kinds(missing.act(missing.opponent, missing.responder, cryptominer)).at(-1)).toBe("missed");
    expect(missing.responder.miner).toBe(0);
  });

  test("runs from the next Turn's end on, after any Automation, ignoring stages", () => {
    const b = server();
    b.chooseOpponentMove = () => cryptominer;
    const planted = kinds(b.playTurn(IDLE));
    expect(planted).toContain("mining");
    expect(planted).not.toContain("miner_ran");
    b.chooseOpponentMove = () => IDLE;
    b.responder.stages.defense = MAX_STAGE;
    b.opponent.automation = 0.05;
    const share = Math.round(b.responder.maxHp * cryptominer.amount);
    const before = b.responder.hp;
    const events = b.playTurn(IDLE);
    expect(kinds(events).slice(-2)).toEqual(["automation_ran", "miner_ran"]);
    expect(events.at(-1)).toMatchObject({ subject: "RESPONDER" });
    expect(b.responder.hp).toBe(before - share);
  });

  test("the Combatant who planted it gains what it mines, up to its max HP", () => {
    const b = server();
    b.chooseOpponentMove = () => IDLE;
    b.responder.miner = cryptominer.amount;
    const share = Math.round(b.responder.maxHp * cryptominer.amount);
    b.opponent.hp = b.opponent.maxHp - 50;
    const events = b.playTurn(IDLE);
    expect(events.at(-1)?.text).toBe(
      `The cryptominer runs! Tux lost ${share} HP.\nUnpatched Server gained ${share} HP.`,
    );
    expect(b.opponent.hp).toBe(b.opponent.maxHp - 50 + share);
    b.opponent.hp = b.opponent.maxHp - 1;
    expect(b.playTurn(IDLE).at(-1)?.text).toBe(
      `The cryptominer runs! Tux lost ${share} HP.\nUnpatched Server gained 1 HP.`,
    );
    expect(b.opponent.hp).toBe(b.opponent.maxHp);
    expect(b.playTurn(IDLE).at(-1)?.text).toBe(`The cryptominer runs! Tux lost ${share} HP.`);
  });

  test("reconverging removes it, before it runs that Turn", () => {
    const b = server();
    b.chooseOpponentMove = () => IDLE;
    b.responder.miner = cryptominer.amount;
    expect(b.itemHasEffect(playbook)).toBe(true);
    const events = b.useItem(playbook);
    expect(b.responder.miner).toBe(0);
    expect(kinds(events)).not.toContain("miner_ran");
    expect(b.itemHasEffect(playbook)).toBe(false);
  });

  test("can make the Responder faint", () => {
    const b = server();
    b.chooseOpponentMove = () => IDLE;
    b.responder.miner = cryptominer.amount;
    b.responder.hp = 1;
    const events = b.playTurn(IDLE);
    expect(kinds(events).slice(-3)).toEqual(["miner_ran", "fainted", "message"]);
    expect(b.outcome).toBe("lost");
  });

  test("planting it again fails, and the AI doesn't try", () => {
    const b = server();
    b.responder.miner = cryptominer.amount;
    expect(texts(b.act(b.opponent, b.responder, cryptominer))).toContain("It's already mining!");
    const ai = seeded(3);
    ai.opponent.moves = [cryptominer, phishing];
    ai.responder.miner = cryptominer.amount;
    for (let i = 0; i < 30; i++) expect(ai.chooseOpponentMove().name).toBe("Phishing");
  });

  test("Out of scope turns it down", () => {
    const b = new Battle({ rng: new FixedRandom(0.99), responder: "product_owner", opponent: "unpatched_server" });
    b.responder.outOfScope = true;
    expect(kinds(b.act(b.opponent, b.responder, cryptominer)).at(-1)).toBe("blocked");
    expect(b.responder.miner).toBe(0);
  });
});
