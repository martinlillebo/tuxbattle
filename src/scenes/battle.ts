/** The Battle scene: intro, the Actions and lists, replaying each Turn's Events, and the Outcome. */

import { FIELD_HEIGHT } from "../arenas";
import type { Battle } from "../battle";
import { hpLevel, TAIL } from "../chrome";
import { fill } from "../content";
import { hex, tintRect } from "../draw";
import { type ActorView, type Banner, BOX_WIDTH, BOXES, Field, ICONS } from "../field";
import { kernelPanic, PanicConsole, STAMP_SCALES, StampCard, TICKET } from "../finales";
import { type Color, type Framebuffer, WIDTH } from "../framebuffer";
import type { Game, Scene } from "../game";
import { GameMenu } from "../game-menu";
import { type Command, contains, type Input, PICKS, type Pointer } from "../input";
import { type Entry, FLAVOR, type Line, Menu } from "../menu";
import {
  type BattleEvent,
  type Combatant,
  isTargeted,
  type Move,
  type Outcome,
  type Side,
  STAGE_EFFECTS,
  STAT_LABEL,
} from "../model";
import {
  CARD_SIZE,
  COMMIT,
  COMMIT_BAD,
  COMMIT_GOOD,
  CONTROLS,
  commitRow,
  DOT,
  drawCalendarPage,
  drawChecklist,
  drawCommit,
  drawCommits,
  drawDiffHunk,
  drawPushArrow,
  FIRST_BAD,
  HUNK_SIZE,
  PAGE_HEIGHT,
  PAGE_SIZE,
  PROBE,
  PUSH_EDGE,
} from "../props";
import { all, easeIn, easeOut, Runner, type Script, sleep, tween } from "../script";
import { shoutNames, statusTags } from "../text";

/** How long an Action button stays pushed in before the game acts on it. */
export const PRESS_SECONDS = 0.12;
const BIG_HIT_POWER = 80;
/** The hit-stop: how long the scene freezes as a hit lands. */
const HIT_STOP = { normal: 0.1, big: 0.15, crit: 0.2 };

const WHITE = hex("#f8f8f8");
const SILHOUETTE = hex("#101018");
const HIT_FLASH = hex("#ffffff");
/** How far above the straight line the Bug Tracker flies at the top of its arc. */
const THROW_ARC = 34;
const DAMAGE_TEXT = hex("#ff6a5a");
const HEAL_TEXT = hex("#70ff90");
const MISS_TEXT = hex("#e8eef8");
const CRIT_TEXT = hex("#ffe040");
const TINTS = {
  heal: hex("#6dff6d"),
  attack: hex("#ff8a30"),
  defense: hex("#6fb8ff"),
  evasion: hex("#c8b8ff"),
  weak: hex("#80808a"),
  converge: hex("#c8f0ff"),
  caught: hex("#fff4a0"),
};

/** git bisect's row: eight commits, the sixth the first bad one. */
const BISECT_COMMITS = 8;
const FIRST_BAD_COMMIT = 5;
/** Moves whose animation plays their own sound when it is time. */
const SELF_CUED_MOVES = new Set(["friday_hotfix"]);

const DUST = hex("#c8b89a");
const SPARK = hex("#ffd860");
const SPARK_COLORS: Record<string, Color> = {
  attack: hex("#ff9a40"),
  defense: hex("#6fb8ff"),
  evasion: hex("#c8b8ff"),
};

const EVENT_COLORS: Partial<Record<BattleEvent["kind"], Color>> = {
  damaged: hex("#ffb4a8"),
  self_hit: hex("#ffb4a8"),
  stat_fell: hex("#d0c0ff"),
  confused: hex("#ffe28a"),
  healed: hex("#b4ffbc"),
  reconverged: hex("#b4ffbc"),
  stat_rose: hex("#b8dcff"),
  missed: hex("#c8d8e0"),
  catch_shake: hex("#e0e8f0"),
  caught: hex("#ffe060"),
  fled: hex("#ffb4a8"),
};

const EVENT_SOUNDS: Partial<Record<BattleEvent["kind"], string>> = {
  missed: "whiff",
  catch_shake: "wobble",
  caught: "gotcha",
  broke_free: "pop",
  fainted: "doom",
  fled: "fled",
};

const CONFETTI = ["#ff5a6a", "#ffd040", "#5ad86a", "#5aa8ff", "#ff9ad8", "#ffffff"].map(hex);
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

type Screen = "intro" | "busy" | "actions" | "fight" | "bag" | "party" | "over";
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
  if (event.text.startsWith("A critical hit")) return [{ text: event.text, color: hex("#ffe060") }];
  return [{ text: shoutNames(event.text, names), color: EVENT_COLORS[event.kind] ?? WHITE }];
}

/** The sound an Event starts with. Hits play their sound on impact instead. */
export function soundFor(event: BattleEvent): string | undefined {
  if (event.kind === "move_used")
    return event.move && !SELF_CUED_MOVES.has(event.move.id) ? event.move.sound || undefined : undefined;
  if (event.kind === "item_used") return event.item?.sound || undefined;
  return EVENT_SOUNDS[event.kind];
}

function moveEntry(move: Move, pp: number | undefined): Entry {
  let info = `Power ${move.power} · Accuracy ${move.accuracy}%`;
  const stage = STAGE_EFFECTS[move.effect];
  if (move.effect === "heal") info = `PP ${pp}/${move.maxPp} · Restores ${Math.round(move.amount * 100)}% HP`;
  else if (stage)
    info = `PP ${pp}/${move.maxPp} · ${STAT_LABEL[stage.stat]} ${stage.change > 0 ? "+" : ""}${stage.change}`;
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
  private acked = false;
  private lastMove: Move | undefined;
  /** Fled: the alarm stays on after the banner. */
  private alarmHeld = false;
  /** A Move's projectile, waiting for the next Event to say whether it hits. */
  private strike: ((hits: boolean) => Script) | undefined;

  constructor(
    private readonly game: Game,
    readonly battle: Battle,
  ) {
    this.runner = new Runner(game.instant);
    this.field = new Field(game.sheets, battle.responder.snapshot(), battle.opponent.snapshot());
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
      const before = this.field.moment(this.clock);
      this.clock += dt;
      this.field.update(dt);
      const cue = this.field.arena.cue?.(before, this.field.moment(this.clock));
      if (cue) this.game.audio.effect(cue);
    }
    this.gameMenu.update(dt);
    if (!this.gameMenu.active) {
      this.menu.update(this.instant ? 0 : dt);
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
      this.gameMenu.showHelp();
      return;
    }
    if (this.gameMenu.open) {
      this.menuInput(c);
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
    else if (PICKS.includes(c)) {
      const index = PICKS.indexOf(c);
      if (index < this.menu.entries.length) {
        this.menu.setCursor(index);
        this.choose(index);
      }
    }
  }

  private openMenu(): void {
    this.gameMenu.show();
    this.field.menuLit = true;
  }

  private closeMenu(): void {
    this.gameMenu.close();
    this.field.menuLit = false;
  }

  private closeHelp(): void {
    this.gameMenu.closeHelp();
    if (!this.gameMenu.helpReturnsToMenu) this.closeMenu();
  }

  private menuInput(c: Command): void {
    const s = this.gameMenu;
    if (c === "up") s.move(-1);
    else if (c === "down") s.move(1);
    else if (c === "confirm") this.menuChoose(s.cursor);
    else if (c === "back" || c === "menu") this.closeMenu();
    else if (PICKS.includes(c)) {
      const index = PICKS.indexOf(c);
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
      case "newBattle":
        this.game.newBattle();
        break;
      case "help":
        this.gameMenu.showHelp();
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
      const icon = (["music", "sound", "menu"] as const).find((name) => contains(ICONS[name], x, y));
      if (icon === "music") this.game.cycleMusic();
      else if (icon === "sound") this.game.toggleSound();
      else if (icon === "menu") {
        if (this.gameMenu.open) this.closeMenu();
        else this.openMenu();
      }
      if (icon) return;
    }
    if (this.gameMenu.open) {
      this.menuPointer(kind, x, y);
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
      if (kind === "tap" && !(touch && fresh && this.menu.mode === "list")) this.choose(hit);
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
    if (this.menu.typing) this.menu.finishTyping();
    else if (this.screen === "over") this.game.newBattle();
    else if (this.menu.waiting) this.acked = true;
  }

  private back(): void {
    const action = SCREEN_ACTION[this.screen];
    if (action !== undefined) this.showActions(action);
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
        this.screen = "busy";
        this.runner.start(this.press(index));
        return;
      case "fight": {
        const move = b.responder.moves[index];
        if (move && b.responder.canUse(move)) this.play(b.playTurn(move));
        return;
      }
      case "bag": {
        const item = b.items[index];
        if (!item || b.left(item) <= 0) return;
        if (!b.itemHasEffect(item)) this.menu.note = "It won't have any effect.";
        else this.play(b.useItem(item));
        return;
      }
      case "party":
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
    yield () => this.acked;
    this.menu.waiting = false;
  }

  /** Battle text alongside an animation: the first page types while it plays; every page waits for LOPS. */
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
    yield* tween(0.45, (p) => {
      f.blinds = 1 - p;
    });
    yield* tween(1.0, slide);
    foe.dx = 0;
    const appeared = shoutNames(this.battle.intro, [this.battle.opponent.name]);
    const fillIn = tween(0.4, (p) => {
      foe.tintAmount = 1 - p;
    });
    yield* this.say([{ text: appeared, color: WHITE }], all(fillIn, this.slideBox("OPPONENT")));
    foe.tint = undefined;
    this.game.audio.effect("pop");
    const sentOut = `LOPS sent out ${this.battle.responder.name.toUpperCase()}!`;
    yield* this.say([{ text: sentOut, color: WHITE }], all(this.popOut(me), this.slideBox("RESPONDER")));
    this.showActions();
  }

  private *slideBox(side: Side): Script {
    const box = this.field.boxes[side];
    box.visible = true;
    const from = side === "RESPONDER" ? 130 : -130;
    yield* tween(0.35, (p) => {
      box.dx = from * (1 - easeOut(p));
    });
    box.dx = 0;
  }

  private *popOut(actor: ActorView): Script {
    actor.visible = true;
    actor.solid = HIT_FLASH;
    yield* tween(0.2, (p) => {
      actor.dy = -6 * Math.sin(p * Math.PI);
    });
    actor.solid = undefined;
    actor.dy = 0;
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
    const restart = outcome === "lost" ? "Press R to reboot." : "Press R for a new battle.";
    this.menu.show([{ text: restart, color: WHITE }]);
    this.screen = "over";
    this.alarmHeld = outcome === "fled";
    if (this.instant) this.menu.finishTyping();
    yield () => !this.menu.typing;
    yield* this.playFinale(outcome);
  }

  private *playFinale(outcome: Outcome): Script {
    const field = this.field;
    switch (outcome) {
      case "won":
        field.effects.confetti(WIDTH, CONFETTI);
        break;
      case "caught": {
        const top = ICONS.menu.y + ICONS.menu.h + 2;
        const bannerTop = BOXES.OPPONENT.y + BOXES.OPPONENT.h;
        const left = BOXES.OPPONENT.x + BOX_WIDTH + TAIL;
        const w = TICKET.w;
        const x = Math.max(left, Math.min(WIDTH - w - 2, Math.round(field.tracker.home.x - w / 2)));
        const card = new StampCard({ x, y: top, w, h: Math.min(TICKET.h, bannerTop - top) });
        field.finale = card;
        for (const scale of STAMP_SCALES) {
          card.scale = scale;
          yield* sleep(0.1);
        }
        yield* this.shakeScreen();
        yield* sleep(0.3);
        break;
      }
      case "lost": {
        const console = new PanicConsole();
        field.finale = console;
        yield* tween(0.5, (p) => {
          console.fade = p;
        });
        for (const line of kernelPanic(this.battle.responder.id)) {
          console.print(line);
          yield* sleep(0.08);
        }
        break;
      }
      case "fled":
        break;
    }
  }

  // ---- Event animations ----

  private *animate(event: BattleEvent): Script {
    const strike = this.strike;
    this.strike = undefined;
    yield* this.animateEvent(event, strike);
    if (strike && event.kind !== "damaged" && event.kind !== "missed") this.field.props = [];
  }

  private *animateEvent(event: BattleEvent, strike: ((hits: boolean) => Script) | undefined): Script {
    const side = event.subject ?? "RESPONDER";
    const a = this.field.actors[side];
    switch (event.kind) {
      case "move_used":
        this.lastMove = event.move;
        if (event.move?.id === "zero_day") {
          this.field.effects.glitch(this.field.bounds(side), 0.4);
          yield* sleep(0.4);
        }
        if (event.move?.id === "patch") yield* this.patch(side);
        else if (event.move?.id === "cis_hardening") yield* this.hardening(side);
        else if (event.move?.id === "git_bisect") yield* this.bisect(side);
        else if (event.move?.id === "friday_hotfix") yield* this.fridayHotfix(side, event.move.sound);
        else if (event.move && isTargeted(event.move.effect)) yield* this.lunge(side);
        else yield* this.hop(a);
        return;
      case "damaged": {
        if (strike) yield* strike(true);
        const big = event.crit || (this.lastMove?.power ?? 0) >= BIG_HIT_POWER;
        yield* this.hit(side, event, event.crit ? "crit" : big ? "big" : "normal");
        return;
      }
      case "self_hit":
        yield* this.hit(side, event, "normal");
        return;
      case "missed":
        if (strike) {
          yield* strike(false);
          const sound = soundFor(event);
          if (sound) this.game.audio.effect(sound);
        }
        this.field.float(side, "MISS", MISS_TEXT);
        yield* this.dodge(side);
        return;
      case "healed":
        this.floatChange(side, event);
        this.sparkle(side, TINTS.heal);
        yield* all(this.pulse(a, TINTS.heal), this.drain(side, event));
        return;
      case "stat_rose":
        yield* this.statUp(side, event.stat ?? "defense");
        return;
      case "stat_fell":
        yield* this.statDown(side, event.stat ?? "defense");
        return;
      case "confused":
        yield* this.wobble(a);
        return;
      case "reconverged":
        this.sparkle(side, TINTS.converge);
        yield* all(this.pulse(a, TINTS.converge), this.hop(a));
        return;
      case "item_used":
        if (event.item?.effect === "catch") yield* this.throwTracker();
        else yield* this.hop(a);
        return;
      case "catch_shake":
        yield* this.rockTracker();
        return;
      case "caught": {
        const t = this.field.tracker;
        this.field.effects.stars(t.home.x + t.dx, t.home.y + t.dy - 8, TINTS.caught, 14);
        yield* this.pulse(this.field.tracker, TINTS.caught);
        return;
      }
      case "broke_free":
        this.field.tracker.visible = false;
        yield* this.popOut(this.field.actors.OPPONENT);
        return;
      case "fled": {
        this.field.effects.dust(this.field.bounds(side), DUST);
        let next = 0.05;
        yield* tween(0.5, (p) => {
          a.dx = -140 * easeIn(p);
          if (p >= next && p < 0.6) {
            this.field.effects.dust(this.field.bounds(side), DUST, 3);
            next += 0.05;
          }
        });
        a.visible = false;
        return;
      }
      case "fainted":
        this.field.effects.dust(this.field.bounds(side), DUST, 16);
        yield* tween(0.6, (p) => {
          a.sink = Math.round(a.sheet.height * easeIn(p));
        });
        a.visible = false;
        return;
      default:
        yield* sleep(0);
    }
  }

  private centre(side: Side): { x: number; y: number } {
    const r = this.field.bounds(side);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }

  private sparkle(side: Side, color: Color): void {
    this.field.effects.sparkle(this.field.bounds(side), color);
  }

  private *statUp(side: Side, stat: string): Script {
    const a = this.field.actors[side];
    const color = SPARK_COLORS[stat] ?? TINTS.defense;
    const area = this.field.bounds(side);
    if (stat === "attack") this.sparkle(side, color);
    if (stat === "defense") {
      const c = this.centre(side);
      this.sparkle(side, color);
      this.field.effects.ring(c.x, c.y, Math.max(area.w, area.h) * 0.6, color, 0.7, 0.8);
    }
    if (stat === "evasion") {
      a.tint = TINTS.evasion;
      yield* tween(0.6, (p) => {
        a.dx = (side === "RESPONDER" ? 1 : -1) * Math.round(8 * Math.sin(p * Math.PI));
        a.visible = Math.floor(p * 8) % 2 === 0;
        a.tintAmount = 0.4 * Math.sin(p * Math.PI);
      });
      a.dx = 0;
      a.visible = true;
      a.tint = undefined;
      a.tintAmount = 0;
      return;
    }
    yield* all(this.pulse(a, TINTS[stat as keyof typeof TINTS] ?? TINTS.defense), this.hop(a));
  }

  private *statDown(side: Side, stat: string): Script {
    const a = this.field.actors[side];
    if (stat === "defense") {
      yield* all(
        this.pulse(a, TINTS.weak),
        tween(0.6, (p) => {
          a.dx = Math.round(4 * Math.sin(p * Math.PI * 2) * (1 - p));
          a.dy = Math.round(2 * Math.sin(p * Math.PI));
        }),
      );
      a.dx = 0;
      a.dy = 0;
      return;
    }
    yield* all(this.pulse(a, TINTS.weak), this.sag(a));
  }

  private *lunge(side: Side): Script {
    const a = this.field.actors[side];
    const toward = side === "RESPONDER" ? 1 : -1;
    yield* tween(0.12, (p) => {
      a.dx = toward * 12 * easeOut(p);
      a.dy = -toward * 4 * easeOut(p);
    });
    yield* tween(0.18, (p) => {
      a.dx = toward * 12 * (1 - p);
      a.dy = -toward * 4 * (1 - p);
    });
  }

  /** Patch: a diff hunk appears beside the user row by row, the red lines are struck out, and it folds into the user as applied. */
  private *patch(user: Side): Script {
    const f = this.field;
    const a = f.actors[user];
    const me = f.bounds(user);
    let left = Math.round(user === "RESPONDER" ? me.x + me.w + 28 - HUNK_SIZE.width : me.x - 28);
    const top = 42;
    let shown = 0;
    let wiped = 0;
    let fold = 0;
    f.props = [(fb) => drawDiffHunk(fb, left, top, shown, wiped, fold)];
    yield* all(
      tween(0.3, (p) => {
        a.dy = -5 * Math.sin(p * Math.PI);
      }),
      tween(0.25, (p) => {
        shown = Math.ceil(p * 5);
      }),
    );
    a.dy = 0;
    yield* tween(0.15, (p) => {
      wiped = p;
    });
    const toward = me.x + me.w / 2 - HUNK_SIZE.width / 2 - left;
    const from = left;
    yield* tween(0.2, (p) => {
      fold = easeIn(p);
      left = Math.round(from + toward * easeIn(p));
    });
    f.props = [];
  }

  /** CIS Hardening: a benchmark checklist card appears beside the user, its boxes tick one by one, then it drops away. */
  private *hardening(user: Side): Script {
    const f = this.field;
    const a = f.actors[user];
    const me = f.bounds(user);
    const left = Math.round(user === "RESPONDER" ? me.x + me.w + 28 - CARD_SIZE.width : me.x - 28);
    const top = 42;
    let ticks = 0;
    let drop = 0;
    f.props = [(fb) => drawChecklist(fb, left, top + drop, ticks)];
    const tick = function* (): Script {
      yield* sleep(0.06);
      for (let i = 1; i <= CONTROLS.length; i++) {
        ticks = i;
        yield* sleep(0.12);
      }
    };
    yield* all(
      tween(0.4, (p) => {
        a.dy = -5 * Math.sin(p * Math.PI);
      }),
      tick(),
    );
    a.dy = 0;
    yield* tween(0.12, (p) => {
      drop = Math.round(30 * easeIn(p));
    });
    f.props = [];
  }

  /** git bisect: a short row of commits beside Tux halves towards the first bad one, which glows red (with the sound's chime) and waits. */
  private *bisect(user: Side): Script {
    const f = this.field;
    const a = f.actors[user];
    const foe: Side = user === "RESPONDER" ? "OPPONENT" : "RESPONDER";
    const near = f.bounds("RESPONDER");
    // beside his head, clear of his status box below
    const y = near.y + 10;
    const xs = commitRow(near.x + near.w - 6, near.x + near.w + 42, BISECT_COMMITS);
    const colors = Array.from({ length: BISECT_COMMITS }, () => COMMIT);
    f.props = [(fb) => drawCommits(fb, xs, y, colors)];
    const hop = tween(0.35, (p) => {
      a.dy = -5 * Math.sin(p * Math.PI);
    });
    const search = function* (): Script {
      yield* sleep(0.03);
      let [lo, hi] = [0, BISECT_COMMITS - 1];
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        colors[mid] = PROBE;
        yield* sleep(0.08);
        if (mid >= FIRST_BAD_COMMIT) {
          colors.fill(COMMIT_BAD, mid, hi + 1);
          hi = mid;
        } else {
          colors.fill(COMMIT_GOOD, lo, mid + 1);
          lo = mid + 1;
        }
        yield* sleep(0.03);
      }
      for (const color of [FIRST_BAD, COMMIT, FIRST_BAD, COMMIT]) {
        colors[lo] = color;
        yield* sleep(0.025);
      }
      colors[lo] = FIRST_BAD;
    };
    yield* all(hop, search());
    a.dy = 0;
    const x = xs[FIRST_BAD_COMMIT] ?? 0;
    f.props = [(fb) => drawCommit(fb, x, y, FIRST_BAD)];
    this.strike = (hits) => this.fly(x, y, foe, hits);
  }

  /** The first bad commit flies at the target trailing two ghosts: into it on a hit, past it on a miss. */
  private *fly(x: number, y: number, target: Side, hits: boolean): Script {
    const r = this.field.bounds(target);
    const tx = (hits ? r.x + r.w / 2 : r.x + r.w + 10) - DOT / 2;
    const ty = (hits ? r.y + r.h / 2 : r.y + r.h * 0.1) - DOT / 2;
    const at = (t: number) => ({
      x: Math.round(x + (tx - x) * Math.max(0, t)),
      y: Math.round(y + (ty - y) * Math.max(0, t)),
    });
    yield* tween(0.16, (p) => {
      const t = easeIn(p);
      this.field.props = [
        (fb) => {
          for (const [lag, color] of [
            [0.24, COMMIT_BAD],
            [0.12, COMMIT_BAD],
            [0, FIRST_BAD],
          ] as const) {
            const g = at(t - lag);
            drawCommit(fb, g.x, g.y, color);
          }
        },
      ];
    });
    this.field.props = [];
  }

  /** Friday hotfix: a tear-off calendar page drops in beside the user, FRI 16:55, its colon ticking; it waits. */
  private *fridayHotfix(user: Side, sound: string): Script {
    const f = this.field;
    const a = f.actors[user];
    const foe: Side = user === "RESPONDER" ? "OPPONENT" : "RESPONDER";
    const me = f.bounds(user);
    const left = Math.round(user === "RESPONDER" ? me.x + me.w + 2 : me.x - PAGE_SIZE.width - 2);
    const top = Math.round(Math.min(me.y + me.h * 0.3, 66 - PAGE_HEIGHT));
    let drop = -10;
    f.props = [(fb) => drawCalendarPage(fb, left, top + drop, Math.floor(this.clock / 0.25) % 2 === 0)];
    yield* tween(0.3, (p) => {
      a.dy = -5 * Math.sin(p * Math.PI);
      drop = Math.round(-10 * (1 - easeOut(p)));
    });
    a.dy = 0;
    this.strike = (hits) => this.forcePush(user, foe, sound, hits, (d) => (drop = d));
  }

  /** The page drops away and `git push --force` goes off: a flaming arrow into the target, or over its head. */
  private *forcePush(user: Side, target: Side, sound: string, hits: boolean, setDrop: (dy: number) => void): Script {
    const f = this.field;
    yield* tween(0.14, (p) => setDrop(Math.round(28 * easeIn(p))));
    f.props = [];
    if (sound) this.game.audio.effect(sound);
    const me = f.bounds(user);
    const sx = me.x + me.w * (user === "RESPONDER" ? 0.75 : 0.25);
    const sy = me.y + me.h * 0.4;
    const r = f.bounds(target);
    const tx = hits ? r.x + r.w / 2 : r.x + r.w + 4;
    const ty = hits ? r.y + r.h / 2 : r.y - 8;
    const angle = Math.atan2(ty - sy, tx - sx);
    f.effects.ring(sx, sy, 18, PUSH_EDGE, 0.5, 0.7);
    f.effects.sparks(sx, sy, PUSH_EDGE, 14, 80);
    const at = (t: number) => ({ x: sx + (tx - sx) * Math.max(0, t), y: sy + (ty - sy) * Math.max(0, t) });
    yield* tween(0.25, (p) => {
      const t = easeIn(0.15 + 0.85 * p);
      f.props = [
        (fb) => {
          for (const lag of [0.24, 0.12]) {
            const g = at(t - lag);
            drawPushArrow(fb, g.x, g.y, angle, true);
          }
          const g = at(t);
          drawPushArrow(fb, g.x, g.y, angle);
        },
      ];
    });
    f.props = [];
  }

  private *hop(a: ActorView): Script {
    yield* tween(0.25, (p) => {
      a.dy = -5 * Math.sin(p * Math.PI);
    });
  }

  private *dodge(side: Side): Script {
    const a = this.field.actors[side];
    const away = side === "RESPONDER" ? -1 : 1;
    yield* tween(0.35, (p) => {
      a.dx = away * 10 * Math.sin(p * Math.PI);
    });
  }

  private *wobble(a: ActorView): Script {
    yield* tween(0.5, (p) => {
      a.dx = Math.round(3 * Math.sin(p * Math.PI * 6) * (1 - p));
    });
  }

  private *sag(a: ActorView): Script {
    yield* tween(0.4, (p) => {
      a.dy = 3 * Math.sin(p * Math.PI);
    });
  }

  private *pulse(a: ActorView, color: Color): Script {
    a.tint = color;
    yield* tween(0.5, (p) => {
      a.tintAmount = 0.6 * Math.sin(p * Math.PI * 2) ** 2;
    });
    a.tint = undefined;
    a.tintAmount = 0;
  }

  /** A hit lands: hit-stop (the target white, everything frozen), the impact sound, then blinking and draining. */
  private *hit(side: Side, event: BattleEvent, weight: keyof typeof HIT_STOP): Script {
    const a = this.field.actors[side];
    if (weight === "crit") {
      yield* tween(0.08, (p) => {
        this.field.flash = 0.8 * (1 - p);
      });
      this.field.flash = 0;
    }
    a.solid = HIT_FLASH;
    this.field.spike = 1;
    this.frozen = true;
    this.game.audio.effect(weight === "crit" ? "critical" : "hit");
    yield* sleep(HIT_STOP[weight]);
    this.frozen = false;
    a.solid = undefined;
    const r = this.field.bounds(side);
    const toward = side === "RESPONDER" ? 1 : -1;
    const edge = toward > 0 ? r.x + r.w - 4 : r.x + 4;
    this.field.effects.sparks(
      edge,
      r.y + r.h * 0.4,
      SPARK,
      weight === "normal" ? 18 : 32,
      weight === "normal" ? 130 : 170,
      toward,
    );
    this.floatChange(side, event);
    const shake = weight === "normal" ? undefined : this.shakeScreen();
    const blink = tween(0.45, (p) => {
      a.visible = Math.floor(p * 6) % 2 === 1 || p === 1;
      a.dx = (side === "RESPONDER" ? -1 : 1) * Math.round(2 * Math.sin(p * Math.PI * 4));
    });
    yield* all(blink, this.drain(side, event), ...(shake ? [shake] : []));
    a.visible = true;
    a.dx = 0;
  }

  private *shakeScreen(): Script {
    yield* tween(0.3, (p) => {
      const k = 1 - p;
      this.field.shake = { x: Math.round(3 * k * Math.sin(p * 40)), y: Math.round(2 * k * Math.cos(p * 33)) };
    });
    this.field.shake = { x: 0, y: 0 };
  }

  /** Float the HP change ("-27", "+42"); critical hits get "!" and their own colour. */
  private floatChange(side: Side, event: BattleEvent): void {
    const after = side === "RESPONDER" ? event.responder.hp : event.opponent.hp;
    const change = Math.round(after - this.field.boxes[side].hp);
    if (!change) return;
    const color = event.crit ? CRIT_TEXT : change > 0 ? HEAL_TEXT : DAMAGE_TEXT;
    this.field.float(side, `${change > 0 ? "+" : ""}${change}${event.crit ? "!" : ""}`, color);
  }

  /** The HP bar drains (or fills) smoothly to the Event's snapshot. */
  private *drain(side: Side, event: BattleEvent): Script {
    const box = this.field.boxes[side];
    const target: Combatant = side === "RESPONDER" ? event.responder : event.opponent;
    const from = box.hp;
    const seconds = 0.3 + (0.7 * Math.abs(target.hp - from)) / target.maxHp;
    yield* tween(seconds, (p) => {
      box.hp = from + (target.hp - from) * p;
    });
  }

  /** From the Responder's head in an arc to the Opponent, which whitens and vanishes into it; the ticket drops and bounces. */
  private *throwTracker(): Script {
    const t = this.field.tracker;
    const foe = this.field.actors.OPPONENT;
    const me = this.field.bounds("RESPONDER");
    const target = this.field.bounds("OPPONENT");
    const size = t.sheet.height;
    const from = { x: me.x + me.w / 2 - t.home.x, y: me.y + size - t.home.y };
    const to = { x: target.x + target.w / 2 - t.home.x, y: target.y + (target.h + size) / 2 - t.home.y };
    t.visible = true;
    yield* tween(0.7, (p) => {
      t.dx = Math.round(from.x + (to.x - from.x) * p);
      t.dy = Math.round(from.y + (to.y - from.y) * p - THROW_ARC * 4 * p * (1 - p));
    });
    foe.tint = HIT_FLASH;
    yield* tween(0.2, (p) => {
      foe.tintAmount = Math.min(1, 0.4 + 0.9 * p);
    });
    foe.tint = undefined;
    foe.tintAmount = 0;
    foe.visible = false;
    yield* tween(0.2, (p) => {
      t.dx = Math.round(to.x * (1 - p));
      t.dy = Math.round(to.y * (1 - p * p));
    });
    t.dx = 0;
    yield* tween(0.3, (p) => {
      t.dy = -Math.round(p < 0.6 ? 3 * Math.sin((p / 0.6) * Math.PI) : Math.sin(((p - 0.6) / 0.4) * Math.PI));
    });
    t.dy = 0;
  }

  /** One rock of the ticket, left then right, and a pause, as a Gen 3 ball does before each click. */
  private *rockTracker(): Script {
    const t = this.field.tracker;
    yield* tween(0.7, (p) => {
      t.dx = p < 0.75 ? -Math.round(2 * Math.sin((p / 0.75) * Math.PI * 2)) : 0;
    });
    t.dx = 0;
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
