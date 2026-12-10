/** The rules of a Battle. Synchronous and UI-free: every Action returns the Events it caused. */
import {
  BAGS,
  type Bag,
  BREAK_FREE_MESSAGES,
  COMBATANTS,
  DEFAULT_RESPONDER,
  fill,
  ITEMS,
  type ItemId,
  isResponderId,
  type MoveId,
  OPPONENT_IDS,
  type OpponentId,
  type ResponderId,
  RUN_MESSAGES,
  SHAKE_MESSAGES,
} from "./content";
import {
  type BattleEvent,
  Combatant,
  type EventKind,
  type Item,
  isTargeted,
  MAX_STAGE,
  type Move,
  type Outcome,
  STAGE_EFFECTS,
  STAT_LABEL,
} from "./model";
import { type Random, SeededRandom } from "./rng";

export const CRIT_MULTIPLIER = 1.5;
export const CONFUSION_SELF_HIT_CHANCE = 1 / 3;
export const CONFUSION_SELF_HIT_POWER = 30;
export const CATCH_BASE = 0.08;
export const CATCH_SCALE = 0.85;
/** The Opponent stops changing a stage once it's this far from 0. */
export const AI_STAGE_LIMIT = 2;

/** Signature Moves the Opponent favours: a Move with a rule here gets its weight when the rule holds, else 1. */
export const SIGNATURE_WEIGHTS: Partial<Record<MoveId, { weight: number; when: (battle: Battle) => boolean }>> = {
  cannot_reproduce: { weight: 2, when: (b) => b.opponent.hp <= b.opponent.maxHp * 0.5 },
  untrusted: { weight: 3, when: (b) => b.responder.stages.attack >= 0 },
  fork: { weight: 3, when: (b) => b.opponentMovesUsed < 2 },
  invoice_exe: { weight: 2, when: (b) => b.responder.hp <= b.responder.maxHp * 0.4 },
};

type Details = Pick<BattleEvent, "move" | "item" | "crit" | "stat">;

export interface BattleOptions {
  rng?: Random;
  /** A Combatant or a Responder's content id; Tux by default. */
  responder?: Combatant | ResponderId;
  /** A Combatant, an Opponent's content id, or nothing for a random Opponent. */
  opponent?: Combatant | OpponentId;
  /** The Responder starts with this HP (1 to its max) instead of full; nothing else carries over. */
  responderHp?: number;
}

export class Battle {
  readonly rng: Random;
  readonly responder: Combatant;
  readonly opponent: Combatant;
  /** Items left, by Item id, in menu order: the Responder's Bag. */
  readonly bag: Bag;
  outcome: Outcome | null = null;
  /** How many Moves the Opponent has used (or tried to) this Battle. */
  opponentMovesUsed = 0;

  constructor({ rng, responder, opponent, responderHp }: BattleOptions = {}) {
    this.rng = rng ?? new SeededRandom();
    this.responder =
      responder instanceof Combatant ? responder : Combatant.spawn(COMBATANTS[responder ?? DEFAULT_RESPONDER]);
    this.opponent =
      opponent instanceof Combatant ? opponent : Combatant.spawn(COMBATANTS[opponent ?? this.rng.choice(OPPONENT_IDS)]);
    if (responderHp !== undefined) this.responder.hp = Math.max(1, Math.min(this.responder.maxHp, responderHp));
    const id = this.responder.id;
    this.bag = { ...(isResponderId(id) ? BAGS[id] : {}) };
  }

  /** The Items in the Bag, in menu order, including used-up ones. */
  get items(): Item[] {
    return (Object.keys(this.bag) as ItemId[]).map((id) => ITEMS[id]);
  }

  /** How many of an Item are left. */
  left(item: Item): number {
    return this.bag[item.id as ItemId] ?? 0;
  }

  get over(): boolean {
    return this.outcome !== null;
  }

  get winner(): Combatant | null {
    if (this.outcome === "won" || this.outcome === "caught") return this.responder;
    if (this.outcome === "lost" || this.outcome === "fled") return this.opponent;
    return null;
  }

  /** The line the Opponent appears with. */
  get intro(): string {
    return this.say(COMBATANTS[this.opponent.id as OpponentId]?.intro ?? "");
  }

  /** The line the player sends the Responder out with. */
  get sendOut(): string {
    return this.say(COMBATANTS[this.responder.id]?.intro ?? "");
  }

  /** Content text with the Opponent's and the Responder's names filled in. */
  say(template: string): string {
    return fill(template, this.opponent.name, this.responder.name);
  }

  /** A weighted random Move (see `SIGNATURE_WEIGHTS`), skipping ones that would be wasted: confusing a confused Responder, a second Cryptominer, or pushing a stage too far. */
  chooseOpponentMove(): Move {
    const worthIt = this.opponent.moves.filter((move) => this.worthIt(move));
    const pool = worthIt.length ? worthIt : this.opponent.moves;
    return this.rng.weighted(
      pool,
      pool.map((move) => {
        const rule = SIGNATURE_WEIGHTS[move.id];
        return rule?.when(this) ? rule.weight : 1;
      }),
    );
  }

  private worthIt(move: Move): boolean {
    if (move.effect === "confuse") return this.responder.confusedTurns === 0;
    if (move.effect === "automate") return this.responder.automation === 0;
    if (move.effect === "mine") return this.responder.miner === 0;
    const stage = STAGE_EFFECTS[move.effect];
    if (stage) {
      const who = stage.onTarget ? this.responder : this.opponent;
      return who.stages[stage.stat] * stage.change < AI_STAGE_LIMIT;
    }
    return true;
  }

  itemHasEffect(item: Item): boolean {
    switch (item.effect) {
      case "restore_hp":
        return this.responder.hp < this.responder.maxHp;
      case "reconverge":
        return (
          this.responder.confusedTurns > 0 ||
          this.responder.miner > 0 ||
          this.responder.changedStages.some(([, stage]) => stage < 0)
        );
      case "catch":
        return true;
    }
  }

  // ---- The player's choices: Fight, Bag, Run ----

  /** Fight: the Responder uses a Move, the Opponent answers. The faster Combatant goes first. */
  playTurn(move: Move): BattleEvent[] {
    if (this.over) return [];
    const me = this.responder;
    if (!me.canUse(move)) return [this.event(`No PP left for ${move.name}!`)];
    const foe = this.opponent;
    const meFirst = !(foe.speed > me.speed || (foe.speed === me.speed && this.rng.random() < 0.5));
    return this.turn(() => this.act(me, foe, move), meFirst);
  }

  /** Bag: the Responder uses an Item, which always happens before the Opponent's Move. */
  useItem(item: Item): BattleEvent[] {
    if (this.over) return [];
    const id = item.id as ItemId;
    if (this.left(item) <= 0) return [this.event(`There are no ${item.name}s left!`)];
    if (!this.itemHasEffect(item)) return [this.event("It won't have any effect.")];
    this.bag[id] = this.left(item) - 1;
    return this.turn(() => this.applyItem(item), true);
  }

  /** Run: the player abandons the Battle, and the infrastructure with it. */
  run(): BattleEvent[] {
    if (this.over) return [];
    this.outcome = "fled";
    return [this.event(this.say(this.rng.choice(RUN_MESSAGES)), "fled", this.responder)];
  }

  // ---- the Turn ----

  private turn(responderAction: () => BattleEvent[], responderFirst: boolean): BattleEvent[] {
    const automated = [this.responder, this.opponent].filter((c) => c.automation > 0);
    const mined = [this.responder, this.opponent].filter((c) => c.miner > 0);
    const opponentMove = this.chooseOpponentMove();
    const actions = [responderAction, () => this.act(this.opponent, this.responder, opponentMove)];
    if (!responderFirst) actions.reverse();
    actions.push(
      () => this.runAutomations(automated),
      () => this.runMiners(mined),
    );
    const events: BattleEvent[] = [];
    for (const action of actions) {
      events.push(...action(), ...this.checkFainted());
      if (this.over) break;
    }
    return events;
  }

  private checkFainted(): BattleEvent[] {
    if (this.outcome !== null) return [];
    if (this.opponent.fainted) {
      this.outcome = "won";
      return [
        this.event(`${this.opponent.name} was squashed!`, "fainted", this.opponent),
        this.event("You win! Closing ticket as RESOLVED."),
      ];
    }
    if (this.responder.fainted) {
      this.outcome = "lost";
      return [
        this.event(`${this.responder.name} fainted...`, "fainted", this.responder),
        this.event("You whited out. Kernel panic!"),
      ];
    }
    return [];
  }

  private event(text: string, kind: EventKind = "message", subject?: Combatant, details: Details = {}): BattleEvent {
    const side = subject === undefined ? null : subject === this.responder ? "RESPONDER" : "OPPONENT";
    const [responder, opponent] = [this.responder.snapshot(), this.opponent.snapshot()];
    return { text, kind, subject: side, responder, opponent, ...details };
  }

  /** The Responder uses an Item. Public so tests can apply one outside a Turn. */
  applyItem(item: Item): BattleEvent[] {
    const me = this.responder;
    const article = /^[aeiou]/i.test(item.name) ? "an" : "a";
    const events = [
      this.event(`You used ${article} ${item.name}!\n  » ${this.say(item.flavor)}`, "item_used", me, { item }),
    ];
    switch (item.effect) {
      case "restore_hp": {
        const healed = me.restore(Math.round(me.maxHp * item.amount));
        events.push(this.event(`${me.name} restored ${healed} HP.`, "healed", me));
        break;
      }
      case "reconverge":
        me.confusedTurns = 0;
        me.miner = 0;
        for (const [stat, stage] of me.changedStages) me.setStage(stat, Math.max(0, stage));
        events.push(this.event(`${me.name} is back in its desired state!`, "reconverged", me));
        break;
      case "catch":
        events.push(...this.tryCatch());
        break;
    }
    return events;
  }

  private tryCatch(): BattleEvent[] {
    const foe = this.opponent;
    const chance = CATCH_BASE + CATCH_SCALE * (1 - foe.hp / foe.maxHp);
    let shakes = 0;
    while (shakes < 3 && this.rng.random() < chance ** (1 / 3)) shakes++;
    const events = SHAKE_MESSAGES.slice(0, shakes).map((text) => this.event(text, "catch_shake", foe));
    if (shakes === 3) {
      this.outcome = "caught";
      const number = this.rng.int(1000, 9999);
      events.push(
        this.event(`Gotcha! ${foe.name} was filed as BUG-${number} and moved to the backlog.`, "caught", foe),
      );
    } else {
      events.push(this.event(this.say(this.rng.choice(BREAK_FREE_MESSAGES)), "broke_free", foe));
    }
    return events;
  }

  /** One Combatant's Move. Public so tests can play a single Move outside a Turn. */
  act(user: Combatant, target: Combatant, move: Move): BattleEvent[] {
    const events: BattleEvent[] = [];
    if (user === this.opponent) this.opponentMovesUsed += 1;
    if (user.confusedTurns) {
      user.confusedTurns -= 1;
      if (user.confusedTurns === 0) {
        events.push(this.event(`${user.name} snapped out of the prompt injection!`));
      } else {
        events.push(this.event(`${user.name} is confused!`, "confused", user));
        if (this.rng.random() < CONFUSION_SELF_HIT_CHANCE) {
          const dmg = user.take(this.damage(user, user, CONFUSION_SELF_HIT_POWER, false));
          events.push(this.event(`${user.name} ran \`sudo rm\` on itself! (-${dmg} HP)`, "self_hit", user));
          return events;
        }
      }
    }

    if (move.maxPp !== null) user.pp[move.id] = (user.pp[move.id] ?? 0) - 1;
    const bang = move.name.endsWith("!") || move.name.endsWith(")") ? "" : "!";
    events.push(this.event(`${user.name} used ${move.name}${bang}\n  » ${move.flavor}`, "move_used", user, { move }));

    if (isTargeted(move.effect) && target.outOfScope) {
      target.outOfScope = false;
      events.push(this.event(`${target.name} declared it out of scope!`, "blocked", target));
      return events;
    }

    const evasion = move.ignoresEvasion ? 1 : target.evasion;
    if (isTargeted(move.effect) && this.rng.int(0, 99) >= move.accuracy * evasion) {
      events.push(this.event(`It missed! ${target.name} was not in $PATH.`, "missed", target));
      return events;
    }

    const stage = STAGE_EFFECTS[move.effect];
    if (move.effect === "damage") {
      const crit = this.rng.random() < move.critChance;
      const dmg = target.take(this.damage(user, target, move.power, crit));
      events.push(this.event(`${target.name} lost ${dmg} HP.`, "damaged", target, { crit }));
      if (crit) events.push(this.event("A critical hit! CVSS 10.0!"));
    } else if (move.effect === "heal") {
      const healed = user.restore(Math.round(user.maxHp * move.amount));
      events.push(this.event(`${user.name} restored ${healed} HP.`, "healed", user));
    } else if (stage) {
      const who = stage.onTarget ? target : user;
      const current = who.stages[stage.stat];
      if (current * stage.change >= MAX_STAGE) {
        const way = stage.change > 0 ? "higher" : "lower";
        events.push(this.event(`${who.name}'s ${STAT_LABEL[stage.stat]} won't go any ${way}!`));
      } else {
        who.setStage(stage.stat, current + stage.change * move.stages);
        const [kind, verb] = stage.change > 0 ? (["stat_rose", "rose"] as const) : (["stat_fell", "fell"] as const);
        const sharply = move.stages > 1 ? (stage.change > 0 ? "sharply " : "harshly ") : "";
        events.push(
          this.event(`${who.name}'s ${STAT_LABEL[stage.stat]} ${sharply}${verb}!`, kind, who, { stat: stage.stat }),
        );
      }
    } else if (move.effect === "confuse") {
      if (target.confusedTurns) {
        events.push(this.event(`${target.name} is already confused!`));
      } else {
        target.confusedTurns = this.rng.int(2, 4);
        events.push(this.event(`${target.name} became confused!`, "confused", target));
      }
    } else if (move.effect === "automate") {
      if (target.automation) {
        events.push(this.event("It's already automated!"));
      } else {
        target.automation = move.amount;
        events.push(this.event(`A cron job now runs against ${target.name}!`, "automated", target));
      }
    } else if (move.effect === "mine") {
      if (target.miner) {
        events.push(this.event("It's already mining!"));
      } else {
        target.miner = move.amount;
        events.push(this.event(`A cryptominer now runs on ${target.name}'s CPU!`, "mining", target));
      }
    } else if (move.effect === "descope") {
      if (user.outOfScope) {
        events.push(this.event("It's already out of scope!"));
      } else {
        user.outOfScope = true;
        events.push(this.event(`${user.name} will turn the next ask down!`, "descoped", user));
      }
    }
    return events;
  }

  /** At the end of a Turn, each Automation set up before it costs its target a share of its max HP. */
  private runAutomations(automated: Combatant[]): BattleEvent[] {
    return automated.map((who) => {
      const lost = who.take(Math.max(1, Math.round(who.maxHp * who.automation)));
      return this.event(`The automation runs! ${who.name} lost ${lost} HP.`, "automation_ran", who);
    });
  }

  /**
   * At the end of a Turn, after the Automations, each Cryptominer planted before it costs its host a share of its max
   * HP, and the other Combatant, who planted it, gains as much (up to its max HP).
   */
  private runMiners(mined: Combatant[]): BattleEvent[] {
    return mined
      .filter((who) => who.miner > 0)
      .map((who) => {
        const lost = who.take(Math.max(1, Math.round(who.maxHp * who.miner)));
        const miner = who === this.responder ? this.opponent : this.responder;
        const gained = miner.restore(lost);
        const gain = gained ? `\n${miner.name} gained ${gained} HP.` : "";
        return this.event(`The cryptominer runs! ${who.name} lost ${lost} HP.${gain}`, "miner_ran", who);
      });
  }

  damage(user: Combatant, target: Combatant, power: number, crit: boolean): number {
    const base = ((power * user.effectiveAttack) / target.effectiveDefense) * 0.5;
    let dmg = base * this.rng.uniform(0.85, 1.0);
    if (crit) dmg *= CRIT_MULTIPLIER;
    return Math.max(1, Math.round(dmg));
  }
}
