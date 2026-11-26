/** Audio output. The browser plays through Web Audio; tests and tools use a silent output. */
export interface AudioOutput {
  /** Browsers allow sound only after a key, click or tap: call this from the first one. */
  unlock(): void;
  /** Start a sound effect by name. */
  effect(name: string): void;
  /** Set the music volume (0 stops it), keeping the music's place. */
  music(volume: number): void;
  /** Start the Track from its intro (on a new Battle). */
  restartMusic(): void;
}

export class SilentAudio implements AudioOutput {
  /** The sound effects asked for, in order, so tests can check them. */
  readonly played: string[] = [];
  volume = 0;

  unlock(): void {}

  effect(name: string): void {
    this.played.push(name);
  }

  music(volume: number): void {
    this.volume = volume;
  }

  restartMusic(): void {}
}
