/** The game: the current scene, the Settings, and what every scene shares (sprites, audio, randomness). */
import { ARENAS } from "./arenas";
import type { AudioOutput } from "./audio/output";
import { Battle } from "./battle";
import type { OpponentId } from "./content";
import type { Framebuffer } from "./framebuffer";
import type { Input } from "./input";
import type { Random } from "./rng";
import { SeededRandom } from "./rng";
import { BattleScene } from "./scenes/battle";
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

export interface GameOptions {
  sheets: Sheets;
  audio: AudioOutput;
  rng?: Random;
  /** Fight this Opponent every Battle; by default each Battle picks one at random. */
  opponent?: OpponentId;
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
  instant: boolean;
  settings: Settings;
  scene: Scene;
  private readonly storage: SettingsStorage | undefined;

  constructor(options: GameOptions) {
    this.sheets = options.sheets;
    this.audio = options.audio;
    this.rng = options.rng ?? new SeededRandom();
    this.opponent = options.opponent;
    this.instant = options.instant ?? false;
    this.storage = options.storage;
    this.settings = options.settings ?? (this.storage ? loadSettings(this.storage) : { ...DEFAULT_SETTINGS });
    this.scene = options.title === false ? this.battleScene() : new TitleScene(this);
  }

  private battleScene(): BattleScene {
    return new BattleScene(this, new Battle({ rng: this.rng, opponent: this.opponent }));
  }

  /** Leave the Title screen: the first key, click or tap also unlocks audio. */
  start(): void {
    this.audio.unlock();
    this.applySound();
    this.newBattle();
  }

  newBattle(): void {
    this.scene = this.battleScene();
    this.audio.restartMusic();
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
    if (this.scene instanceof BattleScene && !this.scene.startMenu.open) this.scene.field.say(text);
  }

  private applySound(): void {
    this.audio.music(MUSIC_VOLUMES[this.settings.musicLevel] ?? 0);
    this.audio.effectsOn = this.settings.sound;
    this.applySettings();
  }

  private applySettings(): void {
    if (this.storage) saveSettings(this.storage, this.settings);
    if (this.scene instanceof BattleScene) this.scene.syncSettings();
  }

  update(dt: number): void {
    this.scene.update(dt);
  }

  draw(fb: Framebuffer): void {
    this.scene.draw(fb);
  }

  input(input: Input): void {
    if (this.scene instanceof BattleScene && "command" in input) {
      const c = input.command;
      const global = {
        music: () => this.cycleMusic(),
        sound: () => this.toggleSound(),
        arena: () => this.nextArena(),
        weather: () => this.toggleWeather(),
        restart: () => this.newBattle(),
      };
      if (c in global) {
        global[c as keyof typeof global]();
        return;
      }
    }
    this.scene.input(input);
  }
}
