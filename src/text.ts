/** How battle text is worded on screen. */
import type { Combatant } from "./model";
import { STAT_TAG } from "./model";

/** Combatant names in capitals, like the handheld games ("Bug Tracker" stays as it is). */
export function shoutNames(text: string, names: readonly string[]): string {
  const escaped = [...names].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(`\\b(${escaped.join("|")})\\b(?! Tracker)`, "g");
  return text.replace(pattern, (name) => name.toUpperCase());
}

/** Its stages, confusion, Automation, Cryptominer and Out of scope as tags ("ATK+1 DEF-2 CONF CRON MINE OOS"), shortened to "A+1 D-2 ? * $ X" if that's wider than `width`. */
export function statusTags(c: Combatant, width = 80): string {
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  const stages = c.changedStages;
  const full = [
    ...stages.map(([stat, n]) => `${STAT_TAG[stat]}${sign(n)}`),
    ...(c.confusedTurns ? ["CONF"] : []),
    ...(c.automation ? ["CRON"] : []),
    ...(c.miner ? ["MINE"] : []),
    ...(c.outOfScope ? ["OOS"] : []),
  ];
  if (full.join(" ").length <= width) return full.join(" ");
  const short = [
    ...stages.map(([stat, n]) => `${STAT_TAG[stat][0]}${sign(n)}`),
    ...(c.confusedTurns ? ["?"] : []),
    ...(c.automation ? ["*"] : []),
    ...(c.miner ? ["$"] : []),
    ...(c.outOfScope ? ["X"] : []),
  ];
  return short.join(" ").slice(0, width);
}
