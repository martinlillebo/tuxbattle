/** The Battle scene: intro, the Actions and lists, replaying each Turn's Events, and the Outcome. */

import { ARENAS, FIELD_HEIGHT } from "../arenas";
import type { Battle } from "../battle";
import { hpLevel } from "../chrome";
import { fill, ITEMS } from "../content";
import { hex, tintRect } from "../draw";
import { type ActorView, type Banner, Field, ICONS } from "../field";
import { type Color, type Framebuffer, WIDTH } from "../framebuffer";
import type { Game, Scene } from "../game";
import { type Command, contains, type Input, PICKS } from "../input";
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
import { all, easeIn, easeOut, Runner, type Script, sleep, tween } from "../script";
import type { SheetName } from "../sprites";
import { StartMenu } from "../start-menu";
import { shoutNames, statusTags } from "../text";

/** How long an Action button stays pushed in before the game acts on it. */
export const PRESS_SECONDS = 0.12;
const BIG_HIT_POWER = 80;
/** The hit-stop: how long the scene freezes as a hit lands. */
const HIT_STOP = { normal: 0.1, big: 0.15, crit: 0.2 };

const WHITE = hex("#f8f8f8");
const SILHOUETTE = hex("#101018");
const HIT_FLASH = hex("#ffffff");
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

const BANNERS: Record<Outcome, Omit<Banner, "subtitle"> & { subtitle: string }> = {
  won: {
    title: "✔ TICKET RESOLVED",
    subtitle: "{opponent} has been squashed",
    color: hex("#7cf09a"),
    over: "OPPONENT",
  },
  caught: { title: "✔ GOTCHA!", subtitle: "{opponent} is in the backlog now", color: hex("#7cf09a"), over: "OPPONENT" },
  lost: { title: "✖ KERNEL PANIC", subtitle: "TUX needs a reboot", color: hex("#ff8a7a"), over: "TUX" },
  fled: { title: "✖ INFRASTRUCTURE LOST", subtitle: "{opponent} owns prod now", color: hex("#ff8a7a"), over: "TUX" },
};

type Screen = "intro" | "busy" | "actions" | "fight" | "bag" | "party" | "over";
const SCREEN_ACTION: Partial<Record<Screen, number>> = { fight: 0, bag: 1, party: 2 };

/** The battle text for an Event: the headline, then the flavour line of a Move or Item. */
export function dialogLines(event: BattleEvent): Line[] {
  const names = [event.tux.name, event.opponent.name];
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
  if (event.kind === "move_used") return event.move?.sound || undefined;
  if (event.kind === "item_used") return event.item?.sound || undefined;
  return EVENT_SOUNDS[event.kind];
}

function moveEntry(move: Move, pp: number | undefined): Entry {
  let info = `Power ${move.power} · Accuracy ${move.accuracy}%`;
  const stage = STAGE_EFFECTS[move.effect];
  if (move.effect === "heal") info = `PP ${pp}/${move.maxPp} · Restores ${Math.round(move.amount * 100)}% HP`;
  else if (stage)
    info = `PP ${pp}/${move.maxPp} · ${STAT_LABEL[stage.stat]} ${stage.change > 0 ? "+" : ""}${stage.change}`;
  return { label: move.name, enabled: pp === undefined || pp > 0, info, flavor: shoutNames(`» ${move.flavor}`) };
}

export class BattleScene implements Scene {
  readonly field: Field;
  readonly menu = new Menu();
  readonly startMenu = new StartMenu();
  private readonly runner: Runner;
  screen: Screen = "intro";
  /** Seconds of idle animation, which stop during a hit-stop. */
  clock = 0;
  private frozen = false;
  private acked = false;
  private lastMove: Move | undefined;

  constructor(
    private readonly game: Game,
    readonly battle: Battle,
  ) {
    this.runner = new Runner(game.instant);
    const id = battle.opponent.id;
    const opponentSheet: SheetName = id in game.sheets ? (id as SheetName) : "bug";
    this.field = new Field(game.sheets, battle.tux.snapshot(), battle.opponent.snapshot(), opponentSheet);
    this.syncSettings();
    this.runner.start(this.intro());
  }

  private get instant(): boolean {
    return this.game.instant;
  }

  syncSettings(): void {
    this.field.musicLevel = this.game.settings.musicLevel;
    this.field.soundOn = this.game.settings.sound;
    this.field.arena = ARENAS[this.game.settings.arena] ?? this.field.arena;
    this.field.weather = this.game.settings.weather;
  }

  // ---- the frame ----

  update(dt: number): void {
    if (!this.frozen || this.startMenu.active) {
      const before = this.field.moment(this.clock);
      this.clock += dt;
      this.field.update(dt);
      const cue = this.field.arena.cue?.(before, this.field.moment(this.clock));
      if (cue) this.game.audio.effect(cue);
    }
    this.startMenu.update(dt);
    if (!this.startMenu.active) {
      this.menu.update(this.instant ? 0 : dt);
      this.runner.update(this.instant ? Number.POSITIVE_INFINITY : dt);
    }
    const tux = this.field.shown.TUX;
    this.field.alarm = this.field.banner === null && hpLevel(this.field.boxes.TUX.hp / tux.maxHp) === "low";
  }

  draw(fb: Framebuffer): void {
    this.field.draw(fb, this.clock, this.frozen && !this.startMenu.active);
    const { x, y } = this.field.shake;
    if (x || y) shiftField(fb, Math.round(x), Math.round(y));
    this.menu.draw(fb);
    this.startMenu.draw(fb, this.game.settings);
    if (this.field.flash > 0) tintRect(fb, 0, 0, fb.width, fb.height, HIT_FLASH, this.field.flash);
  }

  // ---- input ----

  input(input: Input): void {
    if ("pointer" in input) {
      this.pointer(input.pointer.kind, input.pointer.x, input.pointer.y);
      return;
    }
    const c = input.command;
    if (this.startMenu.help) {
      this.closeHelp();
      return;
    }
    if (c === "help") {
      this.startMenu.showHelp();
      return;
    }
    if (this.startMenu.open) {
      this.startInput(c);
      return;
    }
    if (c === "back" && (this.screen === "actions" || this.screen === "over")) {
      this.openStart();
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

  private openStart(): void {
    this.startMenu.show();
    this.field.startLit = true;
  }

  private closeStart(): void {
    this.startMenu.close();
    this.field.startLit = false;
  }

  private closeHelp(): void {
    this.startMenu.closeHelp();
    if (!this.startMenu.helpReturnsToStart) this.closeStart();
  }

  private startInput(c: Command): void {
    const s = this.startMenu;
    if (c === "up") s.move(-1);
    else if (c === "down") s.move(1);
    else if (c === "confirm") this.startChoose(s.cursor);
    else if (c === "back" || c === "start") this.closeStart();
    else if (PICKS.includes(c)) {
      const index = PICKS.indexOf(c);
      s.setCursor(index);
      this.startChoose(index);
    }
  }

  private startChoose(index: number): void {
    switch (this.startMenu.action(index)) {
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
        this.startMenu.showHelp();
        break;
      case "exit":
        this.closeStart();
        break;
    }
  }

  private startPointer(kind: "hover" | "tap" | "secondary", x: number, y: number): void {
    if (kind === "secondary") {
      this.closeStart();
      return;
    }
    const hit = this.startMenu.hit(x, y);
    if (typeof hit === "number") {
      this.startMenu.setCursor(hit);
      if (kind === "tap") this.startChoose(hit);
    } else if (kind === "tap" && hit === "outside") this.closeStart();
  }

  private pointer(kind: "hover" | "tap" | "secondary", x: number, y: number): void {
    if (this.startMenu.help) {
      if (kind !== "hover") this.closeHelp();
      return;
    }
    if (kind === "tap") {
      const icon = (["music", "sound", "start"] as const).find((name) => contains(ICONS[name], x, y));
      if (icon === "music") this.game.cycleMusic();
      else if (icon === "sound") this.game.toggleSound();
      else if (icon === "start") {
        if (this.startMenu.open) this.closeStart();
        else this.openStart();
      }
      if (icon) return;
    }
    if (this.startMenu.open) {
      this.startPointer(kind, x, y);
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
      if (this.menu.entries[hit] && hit !== this.menu.cursor) this.menu.setCursor(hit);
      if (kind === "tap") this.choose(hit);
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
    this.menu.showActions(cursor);
  }

  private showFight(): void {
    this.screen = "fight";
    const tux = this.battle.tux;
    this.menu.showList(tux.moves.map((m) => moveEntry(m, tux.pp[m.id])));
  }

  private showBag(): void {
    this.screen = "bag";
    const b = this.battle;
    const names = [b.tux.name, b.opponent.name];
    this.menu.showList(
      Object.values(ITEMS).map((item) => ({
        label: `${item.name} ×${b.bag[item.id as keyof typeof b.bag]}`,
        enabled: b.bag[item.id as keyof typeof b.bag] > 0,
        info: shoutNames(b.say(item.description), names),
        flavor: shoutNames(b.say(`» ${item.flavor}`), names),
      })),
    );
  }

  private showParty(): void {
    this.screen = "party";
    const tux = this.battle.tux;
    const status = [`HP ${tux.hp}/${tux.maxHp}`, statusTags(tux)].filter(Boolean).join(" · ");
    this.menu.showList([{ label: "TUX", enabled: true, info: status, flavor: "» The only penguin you need." }]);
  }

  private choose(index: number): void {
    const b = this.battle;
    switch (this.screen) {
      case "actions":
        this.screen = "busy";
        this.runner.start(this.press(index));
        return;
      case "fight": {
        const move = b.tux.moves[index];
        if (move && b.tux.canUse(move)) this.play(b.playTurn(move));
        return;
      }
      case "bag": {
        const item = Object.values(ITEMS)[index];
        if (!item || b.bag[item.id as keyof typeof b.bag] <= 0) return;
        if (!b.itemHasEffect(item)) this.menu.note = "It won't have any effect.";
        else this.play(b.useItem(item));
        return;
      }
      case "party":
        this.menu.note = "TUX is already in battle!";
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
    const tux = f.actors.TUX;
    f.blinds = 1;
    foe.visible = true;
    foe.tint = SILHOUETTE;
    foe.tintAmount = 1;
    const far = WIDTH;
    const slide = (p: number) => {
      const k = 1 - easeOut(p);
      f.platformDx.OPPONENT = -far * k;
      foe.dx = -far * k;
      f.platformDx.TUX = far * k;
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
    yield* this.say([{ text: "LOPS sent out TUX!", color: WHITE }], all(this.popOut(tux), this.slideBox("TUX")));
    this.showActions();
  }

  private *slideBox(side: Side): Script {
    const box = this.field.boxes[side];
    box.visible = true;
    const from = side === "TUX" ? 130 : -130;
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
      if (sound) this.game.audio.effect(sound);
      yield* this.say(dialogLines(event), this.animate(event));
      for (const a of Object.values(this.field.actors)) {
        a.dx = 0;
        a.dy = 0;
      }
      this.field.shown = { TUX: event.tux, OPPONENT: event.opponent };
    }
    const outcome = this.battle.outcome;
    if (outcome) {
      yield* this.finish(outcome);
      return;
    }
    this.showActions();
  }

  private *finish(outcome: Outcome): Script {
    const b = BANNERS[outcome];
    this.field.banner = { ...b, subtitle: fill(b.subtitle, this.battle.opponent.name.toUpperCase()) };
    const restart = outcome === "lost" ? "Press R to reboot." : "Press R for a new battle.";
    this.menu.show([{ text: restart, color: WHITE }]);
    this.screen = "over";
    yield () => !this.menu.typing;
  }

  // ---- Event animations ----

  private *animate(event: BattleEvent): Script {
    const side = event.subject ?? "TUX";
    const a = this.field.actors[side];
    switch (event.kind) {
      case "move_used":
        this.lastMove = event.move;
        if (event.move?.id === "zero_day") {
          this.field.effects.glitch(this.field.bounds(side), 0.4);
          yield* sleep(0.4);
        }
        if (event.move && isTargeted(event.move.effect)) yield* this.lunge(side);
        else yield* this.hop(a);
        return;
      case "damaged": {
        const big = event.crit || (this.lastMove?.power ?? 0) >= BIG_HIT_POWER;
        yield* this.hit(side, event, event.crit ? "crit" : big ? "big" : "normal");
        return;
      }
      case "self_hit":
        yield* this.hit(side, event, "normal");
        return;
      case "missed":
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
        yield* this.wobble(this.field.tracker);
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
        a.dx = (side === "TUX" ? 1 : -1) * Math.round(8 * Math.sin(p * Math.PI));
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
    const toward = side === "TUX" ? 1 : -1;
    yield* tween(0.12, (p) => {
      a.dx = toward * 12 * easeOut(p);
      a.dy = -toward * 4 * easeOut(p);
    });
    yield* tween(0.18, (p) => {
      a.dx = toward * 12 * (1 - p);
      a.dy = -toward * 4 * (1 - p);
    });
  }

  private *hop(a: ActorView): Script {
    yield* tween(0.25, (p) => {
      a.dy = -5 * Math.sin(p * Math.PI);
    });
  }

  private *dodge(side: Side): Script {
    const a = this.field.actors[side];
    const away = side === "TUX" ? -1 : 1;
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
    const toward = side === "TUX" ? 1 : -1;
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
      a.dx = (side === "TUX" ? -1 : 1) * Math.round(2 * Math.sin(p * Math.PI * 4));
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
    const after = side === "TUX" ? event.tux.hp : event.opponent.hp;
    const change = Math.round(after - this.field.boxes[side].hp);
    if (!change) return;
    const color = event.crit ? CRIT_TEXT : change > 0 ? HEAL_TEXT : DAMAGE_TEXT;
    this.field.float(side, `${change > 0 ? "+" : ""}${change}${event.crit ? "!" : ""}`, color);
  }

  /** The HP bar drains (or fills) smoothly to the Event's snapshot. */
  private *drain(side: Side, event: BattleEvent): Script {
    const box = this.field.boxes[side];
    const target: Combatant = side === "TUX" ? event.tux : event.opponent;
    const from = box.hp;
    const seconds = 0.3 + (0.7 * Math.abs(target.hp - from)) / target.maxHp;
    yield* tween(seconds, (p) => {
      box.hp = from + (target.hp - from) * p;
    });
  }

  private *throwTracker(): Script {
    const t = this.field.tracker;
    const foe = this.field.actors.OPPONENT;
    const start = { x: 70 - t.home.x, y: 70 - t.home.y };
    const top = 34;
    t.visible = true;
    yield* tween(0.5, (p) => {
      t.dx = start.x * (1 - p);
      t.dy = start.y * (1 - p) - top * Math.sin(p * Math.PI) - 30 * p;
    });
    foe.solid = HIT_FLASH;
    yield* sleep(0.12);
    foe.solid = undefined;
    foe.visible = false;
    yield* tween(0.25, (p) => {
      t.dy = -30 * (1 - easeIn(p));
    });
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
