/** The domain model: Combatants, Moves, Items, Events and Outcomes. Rules live in battle.ts. */
import type { CombatantId, ItemId, MoveId } from "./content";

export const MAX_STAGE = 6;
/** Each stage changes a stat by 25%. */
export const STAGE_STEP = 0.25;

/** The two sides of a Battle, as Events name them: the player's Responder and the Opponent. */
export type Side = "RESPONDER" | "OPPONENT";

/** A stat with a stage. */
export type Stat = "attack" | "defense" | "evasion";
export const STATS: readonly Stat[] = ["attack", "defense", "evasion"];
export const STAT_LABEL: Record<Stat, string> = { attack: "Attack", defense: "Defense", evasion: "Evasion" };
/** A stat's short name in a status box. */
export const STAT_TAG: Record<Stat, string> = { attack: "ATK", defense: "DEF", evasion: "EVA" };

export type Effect =
  | "damage"
  | "heal"
  | "attack_up"
  | "attack_down"
  | "defense_up"
  | "defense_down"
  | "evasion_up"
  | "confuse"
  | "automate"
  | "mine"
  | "descope";

/** Effects that change a stage: the stat, by how much, and whether it changes the target's stage or the user's own. */
export const STAGE_EFFECTS: Partial<Record<Effect, { stat: Stat; change: 1 | -1; onTarget: boolean }>> = {
  attack_up: { stat: "attack", change: 1, onTarget: false },
  attack_down: { stat: "attack", change: -1, onTarget: true },
  defense_up: { stat: "defense", change: 1, onTarget: false },
  defense_down: { stat: "defense", change: -1, onTarget: true },
  evasion_up: { stat: "evasion", change: 1, onTarget: false },
};

/** Effects aimed at the target, which can therefore miss. */
export function isTargeted(effect: Effect): boolean {
  return effect === "damage" || effect === "confuse" || effect === "mine" || STAGE_EFFECTS[effect]?.onTarget === true;
}

export type ItemEffect = "restore_hp" | "reconverge" | "catch";

export type Outcome = "won" | "caught" | "lost" | "fled";

export type EventKind =
  | "message"
  | "move_used"
  | "item_used"
  | "damaged"
  | "missed"
  | "healed"
  | "stat_rose"
  | "stat_fell"
  | "confused"
  | "self_hit"
  | "reconverged"
  | "automated"
  | "automation_ran"
  | "mining"
  | "miner_ran"
  | "descoped"
  | "blocked"
  | "catch_shake"
  | "caught"
  | "broke_free"
  | "fled"
  | "fainted";

export interface Move {
  readonly id: MoveId;
  readonly name: string;
  readonly effect: Effect;
  readonly power: number;
  readonly accuracy: number;
  readonly critChance: number;
  /** Uses per Battle, or null for unlimited. */
  readonly maxPp: number | null;
  /** The fraction of max HP a heal restores, or an Automation or a Cryptominer takes each Turn. */
  readonly amount: number;
  /** Hits with its plain accuracy, whatever the target's Evasion stage. */
  readonly ignoresEvasion: boolean;
  /** How many stages a stage effect changes at once: 1, or 2 for a sharp change. */
  readonly stages: number;
  readonly flavor: string;
  readonly sound: string;
}

export interface Item {
  readonly id: ItemId;
  readonly name: string;
  readonly effect: ItemEffect;
  readonly description: string;
  readonly flavor: string;
  readonly amount: number;
  readonly sound: string;
}

/** A Combatant as written in the content, before it enters a Battle. */
export interface CombatantSpec {
  readonly id: CombatantId;
  readonly name: string;
  readonly hp: number;
  readonly attack: number;
  readonly defense: number;
  readonly speed: number;
  readonly moves: readonly Move[];
  /** Shown where Gen 3 shows the level; purely cosmetic. */
  readonly level: string;
  /** An Opponent's line when it appears, or a Responder's when the player sends it out. */
  readonly intro: string;
  /** One line about it in the chooser. */
  readonly blurb: string;
}

/** The multiplier for a stage: +25% per stage up; down, the stat is divided by as much. */
export function stageFactor(stage: number): number {
  const step = 1 + STAGE_STEP * Math.abs(stage);
  return stage >= 0 ? step : 1 / step;
}

export class Combatant {
  hp: number;
  stages: Record<Stat, number> = { attack: 0, defense: 0, evasion: 0 };
  confusedTurns = 0;
  /** The share of its max HP an Automation set up against it takes at the end of every Turn, or 0. */
  automation = 0;
  /** The share of its max HP a Cryptominer planted on it takes at the end of every Turn, or 0. Reconverging removes it. */
  miner = 0;
  /** Out of scope: the next Move aimed at it is turned down. */
  outOfScope = false;
  /** PP left, by Move id, for Moves that have PP. */
  pp: Partial<Record<MoveId, number>> = {};

  constructor(
    /** Its content id, which also picks its sprite. */
    readonly id: CombatantId,
    readonly name: string,
    readonly maxHp: number,
    readonly attack: number,
    readonly defense: number,
    public speed: number,
    public moves: readonly Move[],
    readonly level = "",
  ) {
    this.hp = maxHp;
    for (const move of moves) if (move.maxPp !== null) this.pp[move.id] = move.maxPp;
  }

  static spawn(spec: CombatantSpec): Combatant {
    return new Combatant(spec.id, spec.name, spec.hp, spec.attack, spec.defense, spec.speed, spec.moves, spec.level);
  }

  /** A copy that later changes to this one don't touch. */
  snapshot(): Combatant {
    const copy = new Combatant(
      this.id,
      this.name,
      this.maxHp,
      this.attack,
      this.defense,
      this.speed,
      this.moves,
      this.level,
    );
    copy.hp = this.hp;
    copy.stages = { ...this.stages };
    copy.confusedTurns = this.confusedTurns;
    copy.automation = this.automation;
    copy.miner = this.miner;
    copy.outOfScope = this.outOfScope;
    copy.pp = { ...this.pp };
    return copy;
  }

  get fainted(): boolean {
    return this.hp <= 0;
  }

  setStage(stat: Stat, value: number): void {
    this.stages[stat] = Math.max(-MAX_STAGE, Math.min(MAX_STAGE, value));
  }

  /** The stages that aren't 0, in stat order. */
  get changedStages(): [Stat, number][] {
    return STATS.filter((stat) => this.stages[stat] !== 0).map((stat) => [stat, this.stages[stat]]);
  }

  get effectiveAttack(): number {
    return this.attack * stageFactor(this.stages.attack);
  }

  get effectiveDefense(): number {
    return this.defense * stageFactor(this.stages.defense);
  }

  /** How much the accuracy of Moves aimed at it shrinks: 1 at stage 0, less when evasive. */
  get evasion(): number {
    return 1 / stageFactor(this.stages.evasion);
  }

  canUse(move: Move): boolean {
    return move.maxPp === null || (this.pp[move.id] ?? 0) > 0;
  }

  take(amount: number): number {
    const dealt = Math.min(amount, this.hp);
    this.hp -= dealt;
    return dealt;
  }

  restore(amount: number): number {
    const healed = Math.min(amount, this.maxHp - this.hp);
    this.hp += healed;
    return healed;
  }
}

/** Something that happened during a Turn, with both Combatants as they were right after it. */
export interface BattleEvent {
  readonly text: string;
  readonly kind: EventKind;
  /** The side it happened to. */
  readonly subject: Side | null;
  readonly responder: Combatant;
  readonly opponent: Combatant;
  readonly move?: Move;
  readonly item?: Item;
  readonly crit?: boolean;
  readonly stat?: Stat;
}
