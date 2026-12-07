/**
 * Simulate many seeded Battles per Responder, Opponent and strategy, and report win rates. Compare with docs/SPEC.md.
 *
 * Usage: bun tools/balance.ts [battles-per-strategy] [responder-id or opponent-id ...]
 */
import { Battle } from "../src/battle";
import {
  ITEMS,
  isOpponentId,
  isResponderId,
  MOVES,
  OPPONENT_IDS,
  type OpponentId,
  RESPONDER_IDS,
  type ResponderId,
} from "../src/content";
import type { Item, Move } from "../src/model";
import { SeededRandom } from "../src/rng";

type Strategy = (b: Battle) => Move | Item;

const spam =
  (move: Move): Strategy =>
  () =>
    move;

function careful(b: Battle): Move {
  const t = b.responder;
  if (t.hp < t.maxHp * 0.4 && t.canUse(MOVES.patch)) return MOVES.patch;
  if (t.stages.defense < 2 && t.canUse(MOVES.cis_hardening)) return MOVES.cis_hardening;
  return MOVES.git_bisect;
}

function carefulWithItems(b: Battle): Move | Item {
  const t = b.responder;
  if (b.opponent.hp < b.opponent.maxHp * 0.25 && b.bag.bug_tracker) return ITEMS.bug_tracker;
  if ((t.changedStages.some(([, s]) => s < 0) || t.confusedTurns || t.miner) && b.bag.playbook) return ITEMS.playbook;
  if (t.hp < t.maxHp * 0.4 && !t.canUse(MOVES.patch) && b.bag.vm_snapshot) return ITEMS.vm_snapshot;
  return careful(b);
}

/** The SysAdmin's careful play: Automate first, restart when low, otherwise kill -9. */
function carefulSysAdmin(b: Battle): Move {
  const t = b.responder;
  if (t.hp < t.maxHp * 0.4 && t.canUse(MOVES.systemctl_restart)) return MOVES.systemctl_restart;
  if (!b.opponent.automation) return MOVES.automate;
  return MOVES.kill_9;
}

function carefulSysAdminWithItems(b: Battle): Move | Item {
  const t = b.responder;
  if (b.opponent.hp < b.opponent.maxHp * 0.25 && b.bag.bug_tracker) return ITEMS.bug_tracker;
  if ((t.changedStages.some(([, s]) => s < 0) || t.confusedTurns || t.miner) && b.bag.etckeeper) return ITEMS.etckeeper;
  if (t.hp < t.maxHp * 0.4 && !t.canUse(MOVES.systemctl_restart) && b.bag.coffee) return ITEMS.coffee;
  return carefulSysAdmin(b);
}

/** The Product Owner's careful play: meetings and P0s first, then Escalate, turning every other ask down. */
function carefulProductOwner(b: Battle): Move {
  const t = b.responder;
  const foe = b.opponent;
  if (foe.stages.attack > -2 && t.canUse(MOVES.set_up_meeting)) return MOVES.set_up_meeting;
  if (!t.outOfScope && t.hp < t.maxHp * 0.5 && t.canUse(MOVES.out_of_scope)) return MOVES.out_of_scope;
  if (foe.stages.defense > -2 && t.canUse(MOVES.reprioritise)) return MOVES.reprioritise;
  return MOVES.escalate;
}

function carefulProductOwnerWithItems(b: Battle): Move | Item {
  const t = b.responder;
  if (b.opponent.hp < b.opponent.maxHp * 0.25 && b.bag.bug_tracker) return ITEMS.bug_tracker;
  if ((t.changedStages.some(([, s]) => s < 0) || t.confusedTurns || t.miner) && b.bag.retro) return ITEMS.retro;
  if (t.hp < t.maxHp * 0.4 && b.bag.team_pizza) return ITEMS.team_pizza;
  return carefulProductOwner(b);
}

export const STRATEGIES: Record<ResponderId, Record<string, Strategy>> = {
  tux: {
    "spam git bisect": spam(MOVES.git_bisect),
    "spam Friday hotfix": spam(MOVES.friday_hotfix),
    careful,
    "careful + Items": carefulWithItems,
  },
  sysadmin: {
    "spam kill -9": spam(MOVES.kill_9),
    "spam Ad-hoc fix": spam(MOVES.adhoc_fix),
    careful: carefulSysAdmin,
    "careful + Items": carefulSysAdminWithItems,
  },
  product_owner: {
    "spam Escalate": spam(MOVES.escalate),
    careful: carefulProductOwner,
    "careful + Items": carefulProductOwnerWithItems,
  },
};

export function simulate(strategy: Strategy, opponent: OpponentId, battles: number, responder: ResponderId = "tux") {
  const outcomes: Record<string, number> = {};
  const turns: number[] = [];
  for (let seed = 0; seed < battles; seed++) {
    const b = new Battle({ rng: new SeededRandom(seed), responder, opponent });
    let n = 0;
    for (; !b.over && n < 200; n++) {
      const choice = strategy(b);
      if ("description" in choice) b.useItem(choice);
      else b.playTurn(choice as Move);
    }
    const outcome = b.outcome ?? "unfinished";
    outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
    turns.push(n);
  }
  const wins = (((outcomes.won ?? 0) + (outcomes.caught ?? 0)) / battles) * 100;
  turns.sort((a, b) => a - b);
  const median = turns[Math.floor(turns.length / 2)] ?? 0;
  return { wins, median, outcomes };
}

if (import.meta.main) {
  const battles = Number(process.argv[2] ?? 3000);
  const ids = process.argv.slice(3);
  const responders = ids.filter(isResponderId);
  const opponents = ids.filter(isOpponentId);
  console.log(
    `${"responder".padEnd(13)} ${"opponent".padEnd(13)} ${"strategy".padEnd(18)} ${"win %".padStart(6)} ${"turns".padStart(6)}  outcomes`,
  );
  for (const responder of responders.length ? responders : RESPONDER_IDS) {
    for (const opponent of opponents.length ? opponents : OPPONENT_IDS) {
      for (const [name, strategy] of Object.entries(STRATEGIES[responder])) {
        const { wins, median, outcomes } = simulate(strategy, opponent, battles, responder);
        console.log(
          `${responder.padEnd(13)} ${opponent.padEnd(13)} ${name.padEnd(18)} ${wins.toFixed(1).padStart(6)} ${String(median).padStart(6)}  ${JSON.stringify(outcomes)}`,
        );
      }
    }
  }
}
