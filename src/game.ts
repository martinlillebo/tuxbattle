/** The game: the current scene, the Settings, and what every scene shares (sprites, audio, randomness). */
import { ARENAS } from "./arenas";
import type { AudioOutput } from "./audio/output";
import { Battle } from "./battle";
import type { CombatantId, OpponentId, ResponderId } from "./content";
import type { Field } from "./field";
import type { Framebuffer } from "./framebuffer";
import type { Command, Input } from "./input";
import type { Random } from "./rng";
import { SeededRandom } from "./rng";
import { BattleScene } from "./scenes/battle";
import { ChooserScene } from "./scenes/chooser";
import { GoodbyeScene } from "./scenes/goodbye";
import { OverworldScene } from "./scenes/overworld";
import { type Shift, ShiftEndScene } from "./scenes/shift-end";
import { TitleScene } from "./scenes/title";
import {
  DEFAULT_SETTINGS,
  HOLD_FACTOR,
  loadSettings,
  MUSIC_VOLUMES,
  RANDOM_ARENA,
  type Settings,
  type SettingsStorage,
  saveSettings,
  TEXT_SPEEDS,
} from "./settings";
import type { Sheets } from "./sprites";

export interface Scene {
  update(dt: number): void;
  draw(fb: Framebuffer): void;
  input(input: Input): void;
}

/** A scene that shows a Field, so the Settings and Toasts reach it. */
export interface FieldScene extends Scene {
  readonly field: Field;
  syncSettings(): void;
  readonly gameMenu?: { readonly open: boolean };
}

function hasField(scene: Scene): scene is FieldScene {
  return "field" in scene && "syncSettings" in scene;
}

export interface GameOptions {
  sheets: Sheets;
  audio: AudioOutput;
  rng?: Random;
  /** Fight this Opponent every Battle; by default each Battle picks one at random. */
  opponent?: OpponentId;
  /** Send out this Responder every Battle; by default the player chooses in the Chooser. */
  responder?: ResponderId;
  /** No waiting: animations and text finish at once and messages don't wait for the player (tests and tools). */
  instant?: boolean;
  /** Start with the Title screen (the default) or straight in a Battle. */
  title?: boolean;
  settings?: Settings;
  /** Load the Settings from here (unless `settings` is given) and save them on every change. */
  storage?: SettingsStorage;
  /** Picks the Arena when the Arena Setting is RANDOM; apart from `rng`, so Battles roll the same either way. */
  arenaRng?: Random;
  /** The overworld experiment (`?overworld`): after choosing the Responder, walk around the office instead of fighting. */
  overworld?: boolean;
  /** Where the Opponents stand in the office; apart from `rng`, like `arenaRng`. */
  officeRng?: Random;
}

export class Game {
  readonly sheets: Sheets;
  readonly audio: AudioOutput;
  readonly rng: Random;
  readonly opponent: OpponentId | undefined;
  readonly responder: ResponderId | undefined;
  readonly overworld: boolean;
  /** The Commands whose keys are held down now (the overworld walks while an arrow is held). */
  readonly held = new Set<Command>();
  /** The ids of pointers held down now (a held pointer fast-forwards text like held confirm). */
  readonly pointers = new Set<number>();
  /** A touch screen is in use: the office shows its on-screen controls. */
  touch = false;
  /** In a Battle started in the office: the office to go back to and the Opponent met there. */
  office: { scene: OverworldScene; foe: OpponentId } | null = null;
  /** The Chooser's cursors (the Opponent's 0 is RANDOM), remembered between Battles. */
  readonly picks = { responder: 0, opponent: 0 };
  instant: boolean;
  settings: Settings;
  scene: Scene;
  /** The index into ARENAS showing now: the Setting, or what RANDOM picked. */
  arenaShowing = 0;
  private readonly storage: SettingsStorage | undefined;
  private readonly arenaRng: Random;
  private readonly officeRng: Random;
  /** A press waiting to cling: the effect count when it came, or undefined. */
  private clickedAt: number | undefined;

  constructor(options: GameOptions) {
    this.sheets = options.sheets;
    this.audio = options.audio;
    this.rng = options.rng ?? new SeededRandom();
    this.opponent = options.opponent;
    this.responder = options.responder;
    this.overworld = options.overworld ?? false;
    this.instant = options.instant ?? false;
    this.storage = options.storage;
    this.settings = options.settings ?? (this.storage ? loadSettings(this.storage) : { ...DEFAULT_SETTINGS });
    this.arenaRng = options.arenaRng ?? new SeededRandom();
    this.officeRng = options.officeRng ?? new SeededRandom();
    this.scene = options.title === false ? this.nextScene() : new TitleScene(this);
  }

  /** The Setting's Arena, or for RANDOM a random one (other than `not`, if given). */
  private pickArena(not?: number): number {
    if (this.settings.arena !== RANDOM_ARENA) return this.settings.arena;
    const options = ARENAS.map((_, i) => i).filter((i) => i !== not);
    return this.arenaRng.choice(options);
  }

  /** The Chooser, or straight the Battle when both Combatants are fixed. */
  private nextScene(): Scene {
    this.arenaShowing = this.pickArena();
    if (this.overworld && this.responder) return this.overworldScene(this.responder);
    if (this.responder && this.opponent) return this.battleScene(this.responder, this.opponent);
    return new ChooserScene(this);
  }

  private battleScene(responder: ResponderId, opponent: OpponentId | undefined, responderHp?: number): BattleScene {
    const scene = new BattleScene(this, new Battle({ rng: this.rng, responder, opponent, responderHp }));
    scene.field.arena = ARENAS[this.arenaShowing] ?? scene.field.arena;
    return scene;
  }

  private overworldScene(responder: ResponderId): OverworldScene {
    this.audio.track("office");
    this.audio.music(MUSIC_VOLUMES[this.settings.musicLevel] ?? 0);
    return new OverworldScene(this, responder, this.officeRng);
  }

  /** Meeting an Opponent in the office: fight it, then come back. */
  startOfficeBattle(office: OverworldScene, foe: OpponentId): void {
    // a finger still on the pad lets go: the Battle mustn't see its Command held
    office.padReleaseAll();
    this.office = { scene: office, foe };
    this.arenaShowing = this.pickArena();
    this.scene = this.battleScene(office.responder, foe, office.hp);
    this.audio.track("battle");
  }

  /** The Battle's over (or abandoned with `r` or NEW BATTLE): back to the office and its Track. */
  backToOffice(): void {
    const office = this.office;
    if (!office) return;
    this.click();
    const battle = this.scene instanceof BattleScene ? this.scene.battle : null;
    this.office = null;
    this.audio.track("office");
    office.scene.afterBattle(office.foe, battle?.outcome ?? null, battle?.responder.hp);
    this.scene = office.scene;
  }

  /** The Chooser is done, in the overworld experiment: walk around the office. */
  startOverworld(responder: ResponderId): void {
    this.click();
    this.scene = this.overworldScene(responder);
  }

  /** Leave the Title screen: the first key, click or tap also unlocks audio. */
  start(): void {
    this.audio.unlock();
    this.audio.track("battle");
    this.applySound();
    this.newBattle();
  }

  newBattle(): void {
    if (this.office) {
      this.backToOffice();
      return;
    }
    this.click();
    this.scene = this.nextScene();
    if (this.scene instanceof BattleScene) this.audio.restartMusic();
  }

  /** NO to "play again": the goodbye card, in silence. */
  goodbye(responder: CombatantId): void {
    this.click();
    this.audio.music(0);
    this.scene = new GoodbyeScene(this, responder);
  }

  /** The last Opponent is cleared: the shift card, in silence. */
  endShift(shift: Shift): void {
    this.officeScene?.padReleaseAll();
    this.audio.music(0);
    this.scene = new ShiftEndScene(this, shift);
  }

  toTitle(): void {
    this.click();
    this.scene = new TitleScene(this);
  }

  /** The Chooser is done: fight. An undefined Opponent is picked at random. */
  startBattle(responder: ResponderId, opponent: OpponentId | undefined): void {
    this.click();
    this.scene = this.battleScene(responder, opponent);
    this.audio.restartMusic();
  }

  applyArena(field: Field): void {
    field.musicLevel = this.settings.musicLevel;
    field.soundOn = this.settings.sound;
    field.arena = ARENAS[this.arenaShowing] ?? field.arena;
    field.weather = this.settings.weather;
  }

  cycleMusic(): void {
    this.click();
    this.settings.musicLevel = (this.settings.musicLevel + 1) % MUSIC_VOLUMES.length;
    this.applySound();
  }

  cycleTextSpeed(): void {
    this.click();
    this.settings.textSpeed = (this.settings.textSpeed + 1) % TEXT_SPEEDS.length;
    this.applySettings();
  }

  /** The office, whether it is showing or waiting behind a Battle. */
  private get officeScene(): OverworldScene | undefined {
    return this.scene instanceof OverworldScene ? this.scene : this.office?.scene;
  }

  /** A pointer goes down: the office's touch controls may keep it, else it goes on as a pointer Input. */
  pointerDown(id: number, x: number, y: number, touch: boolean, button = 0): void {
    if (touch) this.touch = true;
    if (button === 0) {
      if (touch && this.scene instanceof OverworldScene && this.scene.padDown(id, x, y)) return;
      this.pointers.add(id);
    }
    this.input({ pointer: { kind: button === 2 ? "secondary" : "tap", touch, x, y } });
  }

  pointerMove(id: number, x: number, y: number): void {
    this.officeScene?.padMove(id, x, y);
  }

  pointerUp(id: number): void {
    this.pointers.delete(id);
    this.officeScene?.padUp(id);
  }

  /** Window blur: let go of every key and pointer. */
  releaseAll(): void {
    this.officeScene?.padReleaseAll();
    this.held.clear();
    this.pointers.clear();
  }

  /** Confirm or a pointer is held down. */
  get holdingConfirm(): boolean {
    return this.held.has("confirm") || this.pointers.size > 0;
  }

  /** Battle text speed now, in characters a second: the Setting, 4× while held. */
  get textSpeed(): number {
    return (TEXT_SPEEDS[this.settings.textSpeed] ?? 90) * (this.holdingConfirm ? HOLD_FACTOR : 1);
  }

  toggleSound(): void {
    this.click();
    this.settings.sound = !this.settings.sound;
    this.applySound();
  }

  nextArena(): void {
    this.click();
    const next = this.settings.arena + 1;
    this.settings.arena = next >= ARENAS.length ? RANDOM_ARENA : next;
    this.arenaShowing = this.pickArena(this.arenaShowing);
    this.applySettings();
    const arena = ARENAS[this.arenaShowing];
    const weather = this.settings.weather && arena?.weather ? ` · ${arena.weather}` : "";
    const label = this.settings.arena === RANDOM_ARENA ? "Random Arena" : "Arena";
    this.toast(`${label}: ${arena?.name}${weather}`);
  }

  toggleWeather(): void {
    this.click();
    this.settings.weather = !this.settings.weather;
    this.applySettings();
    const arena = ARENAS[this.arenaShowing];
    if (!this.settings.weather) this.toast("Weather off");
    else if (arena?.weather) this.toast(`Weather: ${arena.weather}`);
    else this.toast(`Weather on: none in ${arena?.name}`);
  }

  private toast(text: string): void {
    if (hasField(this.scene) && !this.scene.gameMenu?.open) this.scene.field.say(text);
  }

  private applySound(): void {
    this.audio.music(MUSIC_VOLUMES[this.settings.musicLevel] ?? 0);
    this.audio.effectsOn = this.settings.sound;
    this.applySettings();
  }

  private applySettings(): void {
    if (this.storage) saveSettings(this.storage, this.settings);
    if (hasField(this.scene)) this.scene.syncSettings();
  }

  update(dt: number): void {
    if (this.office) this.office.scene.battleSeconds += dt;
    this.scene.update(dt);
    if (this.clickedAt !== undefined && this.audio.effectCount === this.clickedAt) this.audio.effect("cling");
    this.clickedAt = undefined;
  }

  /** A press that did something: it clings, unless it sets off another sound by the end of the next frame. */
  click(): void {
    this.clickedAt ??= this.audio.effectCount;
  }

  draw(fb: Framebuffer): void {
    this.scene.draw(fb);
  }

  input(input: Input): void {
    if (hasField(this.scene) && "command" in input) {
      const c = input.command;
      const inBattle = this.scene instanceof BattleScene;
      const global = {
        music: () => this.cycleMusic(),
        sound: () => this.toggleSound(),
        arena: () => this.nextArena(),
        weather: () => this.toggleWeather(),
        restart: () => inBattle && this.newBattle(),
      };
      if (c in global) {
        global[c as keyof typeof global]();
        return;
      }
      if (!inBattle && c === "help") return;
    }
    if (this.scene instanceof OverworldScene && "command" in input) {
      const c = input.command;
      if (c === "music") this.cycleMusic();
      else if (c === "sound") this.toggleSound();
      if (c === "music" || c === "sound") return;
    }
    this.scene.input(input);
  }
}
