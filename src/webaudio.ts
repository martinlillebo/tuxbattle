/** Sound in the browser, through Web Audio. Nothing plays until `unlock()`, called from the first key or tap. */
import type { AudioOutput } from "./audio";

export class WebAudio implements AudioOutput {
  private context: AudioContext | undefined;
  effectsOn = true;
  volume = 0;

  unlock(): void {
    this.context ??= new AudioContext();
    void this.context.resume();
  }

  effect(_name: string): void {}

  music(volume: number): void {
    this.volume = volume;
  }

  restartMusic(): void {}
}
