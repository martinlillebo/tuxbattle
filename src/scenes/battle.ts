/** The Battle scene: intro, the Actions and lists, replaying each Turn's Events, and the Outcome. */

import {
  type AnimationContext,
  automationTick,
  BIG_HIT_POWER,
  brokeFree,
  caught,
  dodge,
  drain,
  ESPRESSO,
  fainted,
  fled,
  floatChange,
  HIT_FLASH,
  hit,
  hop,
  MISS_TEXT,
  minePlanted,
  minerTick,
  popOut,
  pulse,
  rockTracker,
  type Strike,
  slideBox,
  sparkle,
  statDown,
  statUp,
  TINTS,
  wobble,
} from "../animations";
import { FIELD_HEIGHT } from "../arenas";
import type { Battle } from "../battle";
import { hpLevel } from "../chrome";
import { fill } from "../content";
import { hex, tintRect } from "../draw";
import { type Banner, Field } from "../field";
import { playFinale } from "../finales";
import { type Color, type Framebuffer, WIDTH } from "../framebuffer";
import type { Game, Scene } from "../game";
import { GameMenu } from "../game-menu";
import type { Command, Input, Pointer } from "../input";
import { playItem } from "../item-animations";
import { drawYesNo, type Entry, FLAVOR, type Line, Menu, NUDGE_AT, NUDGE_PERIOD, yesNoHit } from "../menu";
import { type BattleEvent, type Item, type Move, type Outcome, STAGE_EFFECTS, STAT_LABEL } from "../model";
import { moveAnimation, playMove } from "../move-animations";
import { GOLD, SILHOUETTE, WHITE } from "../palette";
import { pickIndex, pickRow, tapIcon } from "../picking";
import { all, easeOut, Runner, type Script, sleep, tween } from "../script";
import { HOLD_PAUSE } from "../settings";
import { shoutNames, statusTags } from "../text";

/** How long an Action button stays pushed in before the game acts on it. */
export const PRESS_SECONDS = 0.12;
const EVENT_COLORS: Partial<Record<BattleEvent["kind"], Color>> = {
  damaged: hex("#ffb4a8"),
  self_hit: hex("#ffb4a8"),
  stat_fell: hex("#d0c0ff"),
  confused: hex("#ffe28a"),
  healed: hex("#b4ffbc"),
  reconverged: hex("#b4ffbc"),
  automated: hex("#a8f0e0"),
  automation_ran: hex("#ffb4a8"),
  mining: hex("#ffd890"),
  miner_ran: hex("#ffb4a8"),
  descoped: hex("#ffe28a"),
  blocked: hex("#ffe28a"),
  stat_rose: hex("#b8dcff"),
  missed: hex("#c8d8e0"),
  catch_shake: hex("#e0e8f0"),
  caught: GOLD,
  fled: hex("#ffb4a8"),
};

const EVENT_SOUNDS: Partial<Record<BattleEvent["kind"], string>> = {
  missed: "whiff",
  catch_shake: "wobble",
  caught: "gotcha",
  broke_free: "pop",
  fainted: "doom",
  fled: "fled",
  automation_ran: "cron",
  miner_ran: "overload",
  blocked: "denied",
};

const BANNERS: Record<Outcome, Omit<Banner, "subtitle"> & { subtitle: string }> = {
  won: {
    title: "✔ TICKET RESOLVED",
    subtitle: "{opponent} has been squashed",
    color: hex("#7cf09a"),
    over: "OPPONENT",
  },
  caught: { title: "✔ GOTCHA!", subtitle: "{opponent} is in the backlog now", color: hex("#7cf09a"), over: "OPPONENT" },
  lost: { title: "✖ KERNEL PANIC", subtitle: "{responder} needs a reboot", color: hex("#ff8a7a"), over: "RESPONDER" },
  fled: {
    title: "✖ INFRASTRUCTURE LOST",
    subtitle: "{opponent} owns prod now",
    color: hex("#ff8a7a"),
    over: "RESPONDER",
  },
};

type Screen = "intro" | "busy" | "actions" | "fight" | "bag" | "party" | "over" | "again";
const SCREEN_ACTION: Partial<Record<Screen, number>> = { fight: 0, bag: 1, party: 2 };

/** The battle text for an Event: the headline, then the flavour line of a Move or Item. */
export function dialogLines(event: BattleEvent): Line[] {
  const names = [event.responder.name, event.opponent.name];
  if (event.kind === "move_used" || event.kind === "item_used") {
    const [headline = "", flavor] = event.text.split("\n");
    const lines = [{ text: shoutNames(headline, names), color: WHITE }];
    if (flavor) lines.push({ text: shoutNames(flavor.trim(), names), color: FLAVOR });
    return lines;
  }
  if (event.text.startsWith("A critical hit")) return [{ text: event.text, color: GOLD }];
  return [{ text: shoutNames(event.text, names), color: EVENT_COLORS[event.kind] ?? WHITE }];
}

/** The sound an Event starts with. Hits play their sound on impact instead. */
export function soundFor(event: BattleEvent): string | undefined {
  if (event.kind === "move_used")
    return event.move && !moveAnimation(event.move.id)?.cuesOwnSound ? event.move.sound || undefined : undefined;
  if (event.kind === "item_used") return event.item?.sound || undefined;
  return EVENT_SOUNDS[event.kind];
}

function moveEntry(move: Move, pp: number | undefined): Entry {
  let info = `Power ${move.power} · ${move.ignoresEvasion ? "Ignores Evasion" : `Accuracy ${move.accuracy}%`}`;
  const stage = STAGE_EFFECTS[move.effect];
  if (move.effect === "heal") info = `PP ${pp}/${move.maxPp} · Restores ${Math.round(move.amount * 100)}% HP`;
  else if (move.effect === "automate") info = `Every Turn · Opponent -${Math.round(move.amount * 100)}% HP`;
  else if (move.effect === "descope") info = `PP ${pp}/${move.maxPp} · Blocks next Move`;
  else if (stage)
    info = `PP ${pp}/${move.maxPp} · ${STAT_LABEL[stage.stat]} ${stage.change > 0 ? "+" : "-"}${move.stages}`;
  return { label: move.name, enabled: pp === undefined || pp > 0, info };
}

export class BattleScene implements Scene {
  readonly field: Field;
  readonly menu = new Menu();
  readonly gameMenu = new GameMenu();
  private readonly runner: Runner;
  screen: Screen = "intro";
  /** Seconds of idle animation, which stop during a hit-stop. */
  clock = 0;
  private frozen = false;
  /** The play-again question's cursor: on YES or on NO. */
  private yes = true;
  private againAt = 0;
  private acked = false;
  private lastMove: Move | undefined;
  /** The Item just used, so its heal can look like it (a Coffee's is coffee-coloured). */
  private lastItem: Item | undefined;
  /** Fled: the alarm stays on after the banner. */
  private alarmHeld = false;
  /** A Move's projectile, waiting for the next Event to say whether it hits. */
  private strike: Strike | undefined;
  private readonly ctx: AnimationContext;

  constructor(
    private readonly game: Game,
    readonly battle: Battle,
  ) {
    this.runner = new Runner(game.instant);
    this.field = new Field(game.sheets, battle.responder.snapshot(), battle.opponent.snapshot());
    const scene = this;
    this.ctx = {
      field: this.field,
      get audio() {
        return scene.game.audio;
      },
      get clock() {
        return scene.clock;
      },
      freeze: (on) => {
        scene.frozen = on;
      },
      get strike() {
        return scene.strike;
      },
      set strike(value) {
        scene.strike = value;
      },
    };
    this.syncSettings();
    this.runner.start(this.intro());
  }

  private get instant(): boolean {
    return this.game.instant;
  }

  syncSettings(): void {
    this.game.applyArena(this.field);
  }

  // ---- the frame ----

  update(dt: number): void {
    if (!this.frozen || this.gameMenu.active) {
      const cue = this.field.advance(this.clock, dt);
      this.clock += dt;
      if (cue) this.game.audio.effect(cue);
    }
    this.gameMenu.update(dt);
    if (!this.gameMenu.active) {
      this.menu.update(this.instant ? 0 : dt, this.game.textSpeed);
      this.runner.update(this.instant ? Number.POSITIVE_INFINITY : dt);
    }
    const me = this.field.shown.RESPONDER;
    this.field.alarm =
      this.alarmHeld || (this.field.banner === null && hpLevel(this.field.boxes.RESPONDER.hp / me.maxHp) === "low");
  }

  draw(fb: Framebuffer): void {
    this.field.draw(fb, this.clock, this.frozen && !this.gameMenu.active);
    const { x, y } = this.field.shake;
    if (x || y) shiftField(fb, Math.round(x), Math.round(y));
    this.menu.draw(fb);
    if (this.screen === "again" && !this.menu.typing) {
      drawYesNo(fb, this.yes ? 0 : 1, (this.clock - this.againAt) % NUDGE_PERIOD >= NUDGE_AT);
    }
    this.gameMenu.draw(fb, this.game.settings, this.game.arenaShowing);
    if (this.field.flash > 0) tintRect(fb, 0, 0, fb.width, fb.height, HIT_FLASH, this.field.flash);
  }

  // ---- input ----

  input(input: Input): void {
    if ("pointer" in input) {
      this.pointer(input.pointer);
      return;
    }
    const c = input.command;
    if (this.gameMenu.help) {
      this.closeHelp();
      return;
    }
    if (c === "help") {
      this.showHelp();
      return;
    }
    if (this.gameMenu.open) {
      this.menuInput(c);
      return;
    }
    if (this.screen === "again") {
      this.againInput(c);
      return;
    }
    if (c === "back" && (this.screen === "actions" || this.screen === "over")) {
      this.openMenu();
      return;
    }
    if (c === "confirm" && !this.choosing) {
      this.acknowledge();
      return;
    }
    if (!this.choosing) return;
    if (c === "up") this.menu.move(0, -1);
    else if (c === "down") this.menu.move(0, 1);
    else if (c === "left") this.menu.move(-1, 0);
    else if (c === "right") this.menu.move(1, 0);
    else if (c === "confirm") this.choose(this.menu.cursor);
    else if (c === "back") this.back();
    else if (pickIndex(c) >= 0) {
      const index = pickIndex(c);
      if (index < this.menu.entries.length) {
        this.menu.setCursor(index);
        this.choose(index);
      }
    }
  }

  private againInput(c: Command): void {
    if (this.menu.typing) {
      this.finishTyping();
      return;
    }
    if (c === "up") this.moveAgain(true);
    else if (c === "down") this.moveAgain(false);
    else if (c === "confirm") this.answer(this.yes);
    else if (c === "back" || c === "pick2") this.answer(false);
    else if (c === "pick1") this.answer(true);
  }

  private moveAgain(yes: boolean): void {
    if (yes !== this.yes) this.againAt = this.clock;
    this.yes = yes;
  }

  private answer(yes: boolean): void {
    if (yes) this.game.newBattle();
    else this.game.goodbye(this.battle.responder.id);
  }

  private againPointer({ kind, x, y, touch }: Pointer): void {
    if (this.menu.typing) {
      if (kind !== "hover") this.finishTyping();
      return;
    }
    if (kind === "secondary") {
      this.answer(false);
      return;
    }
    const row = yesNoHit(x, y);
    if (row < 0) return;
    const fresh = (row === 0) !== this.yes;
    this.moveAgain(row === 0);
    if (pickRow({ kind, touch }, fresh) === "choose") this.answer(row === 0);
  }

  private openMenu(): void {
    this.game.click();
    this.gameMenu.show();
    this.field.menuLit = true;
  }

  private closeMenu(): void {
    this.game.click();
    this.gameMenu.close();
    this.field.menuLit = false;
  }

  private showHelp(): void {
    this.game.click();
    this.gameMenu.showHelp();
  }

  private closeHelp(): void {
    this.game.click();
    this.gameMenu.closeHelp();
    if (!this.gameMenu.helpReturnsToMenu) this.closeMenu();
  }

  private menuInput(c: Command): void {
    const s = this.gameMenu;
    if (c === "up") s.move(-1);
    else if (c === "down") s.move(1);
    else if (c === "confirm") this.menuChoose(s.cursor);
    else if (c === "back" || c === "menu") this.closeMenu();
    else if (pickIndex(c) >= 0) {
      const index = pickIndex(c);
      s.setCursor(index);
      this.menuChoose(index);
    }
  }

  private menuChoose(index: number): void {
    switch (this.gameMenu.action(index)) {
      case "arena":
        this.game.nextArena();
        break;
      case "weather":
        this.game.toggleWeather();
        break;
      case "music":
        this.game.cycleMusic();
        break;
      case "sound":
        this.game.toggleSound();
        break;
      case "textSpeed":
        this.game.cycleTextSpeed();
        break;
      case "newBattle":
        this.game.newBattle();
        break;
      case "help":
        this.showHelp();
        break;
      case "exit":
        this.closeMenu();
        break;
    }
  }

  private menuPointer(kind: "hover" | "tap" | "secondary", x: number, y: number): void {
    if (kind === "secondary") {
      this.closeMenu();
      return;
    }
    const hit = this.gameMenu.hit(x, y);
    if (typeof hit === "number") {
      this.gameMenu.setCursor(hit);
      if (kind === "tap") this.menuChoose(hit);
    } else if (kind === "tap" && hit === "outside") this.closeMenu();
  }

  private pointer({ kind, x, y, touch }: Pointer): void {
    if (this.gameMenu.help) {
      if (kind !== "hover") this.closeHelp();
      return;
    }
    if (kind === "tap") {
      const icon = tapIcon(this.game, x, y, ["menu"]);
      if (icon === "menu") {
        if (this.gameMenu.open) this.closeMenu();
        else this.openMenu();
      }
      if (icon) return;
    }
    if (this.gameMenu.open) {
      this.menuPointer(kind, x, y);
      return;
    }
    if (this.screen === "again") {
      this.againPointer({ kind, x, y, touch });
      return;
    }
    if (kind === "secondary") {
      if (this.choosing) this.back();
      return;
    }
    const hit = this.menu.hit(x, y);
    if (!this.choosing) {
      if (kind === "tap" && (hit === "panel" || this.screen === "over")) this.acknowledge();
      return;
    }
    if (typeof hit === "number") {
      const fresh = hit !== this.menu.cursor;
      if (this.menu.entries[hit] && fresh) this.menu.setCursor(hit);
      if (pickRow({ kind, touch }, fresh, this.menu.mode === "list") === "choose") this.choose(hit);
    } else if (hit === "button") {
      if (kind === "tap") this.choose(this.menu.cursor);
    } else if (kind === "tap" && hit === "outside" && this.menu.mode === "list") {
      this.back();
    }
  }

  get choosing(): boolean {
    return ["actions", "fight", "bag", "party"].includes(this.screen);
  }

  /** Enter or a tap on battle text: finish the line being typed, or let a finished one go. */
  private acknowledge(): void {
    if (this.menu.typing) this.finishTyping();
    else if (this.screen === "over" && this.game.office) {
      this.game.backToOffice();
    } else if (this.screen === "over") {
      this.game.click();
      this.ask();
    } else if (this.menu.waiting) {
      this.game.click();
      this.acked = true;
    }
  }

  private finishTyping(): void {
    this.game.click();
    this.menu.finishTyping();
  }

  private ask(): void {
    this.screen = "again";
    this.yes = true;
    this.againAt = this.clock;
    this.menu.show([{ text: "Do you wish to play again?", color: WHITE }]);
    if (this.instant) this.menu.finishTyping();
  }

  private back(): void {
    const action = SCREEN_ACTION[this.screen];
    if (action === undefined) return;
    this.game.click();
    this.showActions(action);
  }

  // ---- choosing ----

  private showActions(cursor = 0): void {
    this.screen = "actions";
    this.menu.showActions(this.battle.responder.name, cursor);
  }

  private showFight(): void {
    this.screen = "fight";
    this.menu.buttonLabel = "USE";
    const me = this.battle.responder;
    this.menu.showList(me.moves.map((m) => moveEntry(m, me.pp[m.id])));
  }

  private showBag(): void {
    this.screen = "bag";
    this.menu.buttonLabel = "USE";
    const b = this.battle;
    const names = [b.responder.name, b.opponent.name];
    this.menu.showList(
      b.items.map((item) => ({
        label: `${item.name} ×${b.left(item)}`,
        enabled: b.left(item) > 0,
        info: shoutNames(b.say(item.description), names),
      })),
    );
  }

  private showParty(): void {
    this.screen = "party";
    this.menu.buttonLabel = "SHIFT";
    const me = this.battle.responder;
    const status = [`HP ${me.hp}/${me.maxHp}`, statusTags(me)].filter(Boolean).join(" · ");
    this.menu.showList([{ label: me.name.toUpperCase(), enabled: true, info: status }]);
  }

  private choose(index: number): void {
    const b = this.battle;
    switch (this.screen) {
      case "actions":
        this.game.click();
        this.screen = "busy";
        this.runner.start(this.press(index));
        return;
      case "fight": {
        const move = b.responder.moves[index];
        if (!move || !b.responder.canUse(move)) return;
        this.game.click();
        this.play(b.playTurn(move));
        return;
      }
      case "bag": {
        const item = b.items[index];
        if (!item || b.left(item) <= 0) return;
        this.game.click();
        if (!b.itemHasEffect(item)) this.menu.note = "It won't have any effect.";
        else this.play(b.useItem(item));
        return;
      }
      case "party":
        this.game.click();
        this.menu.note = `${b.responder.name.toUpperCase()} is already in battle!`;
        return;
    }
  }

  private *press(index: number): Script {
    this.menu.pressed = index;
    yield* sleep(PRESS_SECONDS);
    this.menu.pressed = null;
    if (index === 0) this.showFight();
    else if (index === 1) this.showBag();
    else if (index === 2) this.showParty();
    else this.play(this.battle.run());
  }

  private play(events: BattleEvent[]): void {
    this.screen = "busy";
    this.runner.start(this.turn(events));
  }

  // ---- scripts ----

  private *type(page: Line[]): Script {
    this.menu.show(page);
    if (this.instant) this.menu.finishTyping();
    yield () => !this.menu.typing;
  }

  private *ack(): Script {
    if (this.instant) return;
    this.acked = false;
    this.menu.waiting = true;
    yield () => this.acked || (this.game.holdingConfirm && this.menu.sinceTyped >= HOLD_PAUSE);
    this.menu.waiting = false;
  }

  /** Battle text alongside an animation: the first page types while it plays; every page waits for the player. */
  private *say(lines: Line[], animation?: Script): Script {
    const pages = Menu.pages(lines);
    for (const [i, page] of pages.entries()) {
      if (i === 0 && animation) yield* all(this.type(page), animation);
      else yield* this.type(page);
      yield* this.ack();
    }
  }

  private *intro(): Script {
    const f = this.field;
    const foe = f.actors.OPPONENT;
    const me = f.actors.RESPONDER;
    f.blinds = 1;
    foe.visible = true;
    foe.tint = SILHOUETTE;
    foe.tintAmount = 1;
    const far = WIDTH;
    const slide = (p: number) => {
      const k = 1 - easeOut(p);
      f.platformDx.OPPONENT = -far * k;
      foe.dx = -far * k;
      f.platformDx.RESPONDER = far * k;
    };
    slide(0);
    // met in the office, the encounter's fade to black already opened the Battle
    if (this.game.office) f.blinds = 0;
    else
      yield* tween(0.45, (p) => {
        f.blinds = 1 - p;
      });
    yield* tween(1.0, slide);
    foe.dx = 0;
    const appeared = shoutNames(this.battle.intro, [this.battle.opponent.name]);
    const fillIn = tween(0.4, (p) => {
      foe.tintAmount = 1 - p;
    });
    yield* this.say([{ text: appeared, color: WHITE }], all(fillIn, slideBox(this.ctx, "OPPONENT")));
    foe.tint = undefined;
    this.game.audio.effect("pop");
    const sentOut = shoutNames(this.battle.sendOut, [this.battle.responder.name]);
    yield* this.say([{ text: sentOut, color: WHITE }], all(popOut(me), slideBox(this.ctx, "RESPONDER")));
    this.showActions();
  }

  private *turn(events: BattleEvent[]): Script {
    for (const event of events) {
      const sound = soundFor(event);
      // a projectile still in the air plays the miss sound once it has gone past
      const deferred = event.kind === "missed" && this.strike !== undefined;
      if (sound && !deferred) this.game.audio.effect(sound);
      yield* this.say(dialogLines(event), this.animate(event));
      for (const a of Object.values(this.field.actors)) {
        a.dx = 0;
        a.dy = 0;
      }
      this.field.shown = { RESPONDER: event.responder, OPPONENT: event.opponent };
    }
    this.strike = undefined;
    this.field.props = [];
    const outcome = this.battle.outcome;
    if (outcome) {
      yield* this.finish(outcome);
      return;
    }
    this.showActions();
  }

  private *finish(outcome: Outcome): Script {
    const b = BANNERS[outcome];
    const { opponent, responder } = this.battle;
    const subtitle = fill(b.subtitle, opponent.name.toUpperCase(), responder.name.toUpperCase());
    this.field.banner = { ...b, subtitle };
    const restart =
      outcome === "lost"
        ? "Press R to reboot."
        : this.game.office
          ? "Back to the office."
          : "Press R for a new battle.";
    this.menu.show([{ text: restart, color: WHITE }]);
    this.screen = "over";
    this.alarmHeld = outcome === "fled";
    if (this.instant) this.menu.finishTyping();
    yield () => !this.menu.typing;
    yield* playFinale(this.ctx, outcome, this.battle.responder.id);
  }

  // ---- Event animations ----

  private *animate(event: BattleEvent): Script {
    const strike = this.strike;
    this.strike = undefined;
    yield* this.animateEvent(event, strike);
    if (strike && event.kind !== "damaged" && event.kind !== "missed") this.field.props = [];
  }

  private *animateEvent(event: BattleEvent, strike: Strike | undefined): Script {
    const ctx = this.ctx;
    const side = event.subject ?? "RESPONDER";
    const a = this.field.actors[side];
    switch (event.kind) {
      case "move_used":
        this.lastMove = event.move;
        this.lastItem = undefined;
        yield* playMove(ctx, side, event.move);
        return;
      case "damaged": {
        if (strike) yield* strike(true);
        const big = event.crit || (this.lastMove?.power ?? 0) >= BIG_HIT_POWER;
        yield* hit(ctx, side, event, event.crit ? "crit" : big ? "big" : "normal");
        return;
      }
      case "self_hit":
        yield* hit(ctx, side, event, "normal");
        return;
      case "missed":
        if (strike) {
          yield* strike(false);
          const sound = soundFor(event);
          if (sound) this.game.audio.effect(sound);
        }
        this.field.float(side, "MISS", MISS_TEXT);
        yield* dodge(ctx, side);
        return;
      case "healed": {
        const coffee = this.lastItem?.id === "coffee";
        floatChange(ctx, side, event);
        if (coffee) ctx.field.effects.sparkle(ctx.field.bounds(side), TINTS.coffee, 16, 22, ESPRESSO);
        else sparkle(ctx, side, TINTS.heal);
        yield* all(pulse(a, coffee ? TINTS.coffee : TINTS.heal), drain(ctx, side, event));
        return;
      }
      case "stat_rose":
        yield* statUp(ctx, side, event.stat ?? "defense");
        return;
      case "stat_fell":
        yield* statDown(ctx, side, event.stat ?? "defense");
        return;
      case "confused":
        yield* wobble(a);
        return;
      case "reconverged":
        sparkle(ctx, side, TINTS.converge);
        yield* all(pulse(a, TINTS.converge), hop(a));
        return;
      case "automated":
        sparkle(ctx, side, TINTS.automation);
        yield* pulse(a, TINTS.automation);
        return;
      case "automation_ran":
        yield* automationTick(ctx, side, event);
        return;
      case "mining":
        if (strike) yield* strike(true);
        yield* minePlanted(ctx, side);
        return;
      case "miner_ran":
        yield* minerTick(ctx, side, event);
        return;
      case "descoped":
        sparkle(ctx, side, TINTS.scope);
        yield* all(pulse(a, TINTS.scope), hop(a));
        return;
      case "blocked":
        if (strike) yield* strike(false);
        this.field.float(side, "WONTFIX", TINTS.scope);
        yield* all(pulse(a, TINTS.scope), wobble(a));
        return;
      case "item_used":
        this.lastItem = event.item;
        yield* playItem(ctx, side, event.item);
        return;
      case "catch_shake":
        yield* rockTracker(ctx);
        return;
      case "caught":
        yield* caught(ctx);
        return;
      case "broke_free":
        yield* brokeFree(ctx);
        return;
      case "fled":
        yield* fled(ctx, side);
        return;
      case "fainted":
        yield* fainted(ctx, side);
        return;
      default:
        yield* sleep(0);
    }
  }
}

/** Move the battlefield's pixels by (dx, dy) for a screen shake, leaving the panel below alone. */
function shiftField(fb: Framebuffer, dx: number, dy: number): void {
  const copy = fb.pixels.slice(0, FIELD_HEIGHT * fb.width);
  for (let y = 0; y < FIELD_HEIGHT; y++) {
    for (let x = 0; x < fb.width; x++) {
      const sx = Math.min(fb.width - 1, Math.max(0, x - dx));
      const sy = Math.min(FIELD_HEIGHT - 1, Math.max(0, y - dy));
      fb.pixels[y * fb.width + x] = copy[sy * fb.width + sx] ?? 0;
    }
  }
}
