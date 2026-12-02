/**
 * Simulate many seeded Battles per Opponent and strategy, and report win rates. Compare with docs/SPEC.md.
 *
 * Usage: bun tools/balance.ts [battles-per-strategy] [opponent-id ...]
 */
import { Battle } from "../src/battle";
import { ITEMS, isOpponentId, MOVES, OPPONENT_IDS } from "../src/content";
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
  if ((t.changedStages.some(([, s]) => s < 0) || t.confusedTurns) && b.bag.playbook) return ITEMS.playbook;
  if (t.hp < t.maxHp * 0.4 && !t.canUse(MOVES.patch) && b.bag.vm_snapshot) return ITEMS.vm_snapshot;
  return careful(b);
}

export const STRATEGIES: Record<string, Strategy> = {
  "spam git bisect": spam(MOVES.git_bisect),
  "spam Friday hotfix": spam(MOVES.friday_hotfix),
  careful,
  "careful + Items": carefulWithItems,
};

export function simulate(strategy: Strategy, opponent: (typeof OPPONENT_IDS)[number], battles: number) {
  const outcomes: Record<string, number> = {};
  const turns: number[] = [];
  for (let seed = 0; seed < battles; seed++) {
    const b = new Battle({ rng: new SeededRandom(seed), opponent });
    let n = 0;
    for (; !b.over && n < 200; n++) {
      const choice = strategy(b);
      if ("effect" in choice && "count" in choice) b.useItem(choice);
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
  const opponents = process.argv.slice(3).filter(isOpponentId);
  console.log(
    `${"opponent".padEnd(14)} ${"strategy".padEnd(18)} ${"win %".padStart(6)} ${"turns".padStart(6)}  outcomes`,
  );
  for (const opponent of opponents.length ? opponents : OPPONENT_IDS) {
    for (const [name, strategy] of Object.entries(STRATEGIES)) {
      const { wins, median, outcomes } = simulate(strategy, opponent, battles);
      console.log(
        `${opponent.padEnd(14)} ${name.padEnd(18)} ${wins.toFixed(1).padStart(6)} ${String(median).padStart(6)}  ${JSON.stringify(outcomes)}`,
      );
    }
  }
}
