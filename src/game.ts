/** The game: the current scene, the Settings, and what every scene shares (sprites, audio, randomness). */
import { ARENAS } from "./arenas";
import type { AudioOutput } from "./audio/output";
import { Battle } from "./battle";
import type { OpponentId, ResponderId } from "./content";
import type { Field } from "./field";
import type { Framebuffer } from "./framebuffer";
import type { Input } from "./input";
import type { Random } from "./rng";
import { SeededRandom } from "./rng";
import { BattleScene } from "./scenes/battle";
import { ChooserScene } from "./scenes/chooser";
import { TitleScene } from "./scenes/title";
import {
  DEFAULT_SETTINGS,
  loadSettings,
  MUSIC_VOLUMES,
  type Settings,
  type SettingsStorage,
  saveSettings,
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
  readonly startMenu?: { readonly open: boolean };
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
  /** Send out this Responder every Battle; by default LOPS chooses in the Chooser. */
  responder?: ResponderId;
  /** No waiting: animations and text finish at once and messages don't wait for LOPS (tests and tools). */
  instant?: boolean;
  /** Start with the Title screen (the default) or straight in a Battle. */
  title?: boolean;
  settings?: Settings;
  /** Load the Settings from here (unless `settings` is given) and save them on every change. */
  storage?: SettingsStorage;
}

export class Game {
  readonly sheets: Sheets;
  readonly audio: AudioOutput;
  readonly rng: Random;
  readonly opponent: OpponentId | undefined;
  readonly responder: ResponderId | undefined;
  /** The Chooser's cursors (the Opponent's 0 is RANDOM), remembered between Battles. */
  readonly picks = { responder: 0, opponent: 0 };
  instant: boolean;
  settings: Settings;
  scene: Scene;
  private readonly storage: SettingsStorage | undefined;

  constructor(options: GameOptions) {
    this.sheets = options.sheets;
    this.audio = options.audio;
    this.rng = options.rng ?? new SeededRandom();
    this.opponent = options.opponent;
    this.responder = options.responder;
    this.instant = options.instant ?? false;
    this.storage = options.storage;
    this.settings = options.settings ?? (this.storage ? loadSettings(this.storage) : { ...DEFAULT_SETTINGS });
    this.scene = options.title === false ? this.nextScene() : new TitleScene(this);
  }

  /** The Chooser, or straight the Battle when both Combatants are fixed. */
  private nextScene(): Scene {
    if (this.responder && this.opponent) return this.battleScene(this.responder, this.opponent);
    return new ChooserScene(this);
  }

  private battleScene(responder: ResponderId, opponent: OpponentId | undefined): BattleScene {
    return new BattleScene(this, new Battle({ rng: this.rng, responder, opponent }));
  }

  /** Leave the Title screen: the first key, click or tap also unlocks audio. */
  start(): void {
    this.audio.unlock();
    this.applySound();
    this.newBattle();
  }

  newBattle(): void {
    this.scene = this.nextScene();
    if (this.scene instanceof BattleScene) this.audio.restartMusic();
  }

  /** The Chooser is done: fight. An undefined Opponent is picked at random. */
  startBattle(responder: ResponderId, opponent: OpponentId | undefined): void {
    this.scene = this.battleScene(responder, opponent);
    this.audio.restartMusic();
  }

  applyArena(field: Field): void {
    field.musicLevel = this.settings.musicLevel;
    field.soundOn = this.settings.sound;
    field.arena = ARENAS[this.settings.arena] ?? field.arena;
    field.weather = this.settings.weather;
  }

  cycleMusic(): void {
    this.settings.musicLevel = (this.settings.musicLevel + 1) % MUSIC_VOLUMES.length;
    this.applySound();
  }

  toggleSound(): void {
    this.settings.sound = !this.settings.sound;
    this.applySound();
  }

  nextArena(): void {
    this.settings.arena = (this.settings.arena + 1) % ARENAS.length;
    this.applySettings();
    const arena = ARENAS[this.settings.arena];
    const weather = this.settings.weather && arena?.weather ? ` · ${arena.weather}` : "";
    this.toast(`Arena: ${arena?.name}${weather}`);
  }

  toggleWeather(): void {
    this.settings.weather = !this.settings.weather;
    this.applySettings();
    const arena = ARENAS[this.settings.arena];
    if (!this.settings.weather) this.toast("Weather off");
    else if (arena?.weather) this.toast(`Weather: ${arena.weather}`);
    else this.toast(`Weather on: none in ${arena?.name}`);
  }

  private toast(text: string): void {
    if (hasField(this.scene) && !this.scene.startMenu?.open) this.scene.field.say(text);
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
    this.scene.update(dt);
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
    this.scene.input(input);
  }
}
