/** Audio output. The browser plays through Web Audio; tests and tools use a silent output. */
export type TrackName = "battle" | "office";

export interface AudioOutput {
  /** Browsers allow sound only after a key, click or tap: call this from the first one. */
  unlock(): void;
  /** Sound effects on or off. */
  effectsOn: boolean;
  /** Start a sound effect by name (nothing while effects are off). */
  effect(name: string): void;
  /** How many effects have been asked for, on or off, so a press can tell whether it set one off. */
  readonly effectCount: number;
  /** Set the music volume (0 stops it), keeping the music's place. */
  music(volume: number): void;
  /**
   * Select the Track that plays. A different one, while the music plays, replaces the current one from its start;
   * with the music off it takes effect when the music next starts.
   */
  track(name: TrackName): void;
  /** Start the current Track from its intro (on a new Battle). */
  restartMusic(): void;
}

export class SilentAudio implements AudioOutput {
  /** The sound effects asked for, in order, so tests can check them. */
  readonly played: string[] = [];
  volume = 0;
  effectsOn = true;
  /** How often the Track was restarted from its intro. */
  restarts = 0;
  /** The selected Track. */
  current: TrackName = "battle";
  effectCount = 0;

  unlock(): void {}

  effect(name: string): void {
    this.effectCount++;
    if (this.effectsOn) this.played.push(name);
  }

  music(volume: number): void {
    this.volume = volume;
  }

  track(name: TrackName): void {
    this.current = name;
  }

  restartMusic(): void {
    this.restarts++;
  }
}
