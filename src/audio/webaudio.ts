/** Sound in the browser, through Web Audio. Nothing plays until `unlock()`, called from the first key or tap. */
import { BATTLE_IN_PRODUCTION, render, seconds } from "./music";
import type { AudioOutput } from "./output";
import { EFFECTS } from "./sfx";
import { SAMPLE_RATE } from "./synth";

export class WebAudio implements AudioOutput {
  private context: AudioContext | undefined;
  private effectsGain: GainNode | undefined;
  private musicGain: GainNode | undefined;
  private readonly effects = new Map<string, AudioBuffer>();
  private intro: AudioBuffer | undefined;
  private loop: AudioBuffer | undefined;
  private playing: AudioBufferSourceNode[] = [];
  effectsOn = true;
  private volume = 0;

  unlock(): void {
    if (!this.context) {
      const context = new AudioContext();
      this.context = context;
      this.effectsGain = context.createGain();
      this.effectsGain.connect(context.destination);
      this.musicGain = context.createGain();
      this.musicGain.connect(context.destination);
    }
    void this.context.resume();
  }

  /** Retry a resume the browser refused: an `unlock()` from a touch `pointerdown` doesn't count as a user gesture. */
  resume(): void {
    if (this.context?.state === "suspended") void this.context.resume();
  }

  private buffer(samples: Float32Array): AudioBuffer {
    const context = this.context as AudioContext;
    const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
    buffer.getChannelData(0).set(samples);
    return buffer;
  }

  effect(name: string): void {
    const context = this.context;
    const recipe = EFFECTS[name];
    if (!context || !this.effectsOn || !recipe || !this.effectsGain) return;
    let buffer = this.effects.get(name);
    if (!buffer) {
      buffer = this.buffer(recipe());
      this.effects.set(name, buffer);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.effectsGain);
    source.start();
  }

  music(volume: number): void {
    this.volume = volume;
    if (!this.context || !this.musicGain) return;
    if (volume === 0) {
      this.stopMusic();
      return;
    }
    this.musicGain.gain.value = volume;
    if (this.playing.length === 0) this.startMusic();
  }

  restartMusic(): void {
    if (this.playing.length === 0) return;
    this.stopMusic();
    this.startMusic();
  }

  /** The intro once, then the loop over and over. The loop renders after the intro starts, to keep the wait short. */
  private startMusic(): void {
    const context = this.context;
    const gain = this.musicGain;
    if (!context || !gain) return;
    const track = BATTLE_IN_PRODUCTION;
    this.intro ??= this.buffer(render(track, track.intro));
    const start = context.currentTime + 0.05;
    const intro = context.createBufferSource();
    intro.buffer = this.intro;
    intro.connect(gain);
    intro.start(start);
    this.playing = [intro];
    setTimeout(() => {
      if (!this.playing.includes(intro)) return;
      this.loop ??= this.buffer(render(track, track.loop));
      const loop = context.createBufferSource();
      loop.buffer = this.loop;
      loop.loop = true;
      loop.connect(gain);
      loop.start(start + seconds(track, track.intro));
      this.playing.push(loop);
    }, 0);
  }

  private stopMusic(): void {
    for (const source of this.playing) source.stop();
    this.playing = [];
  }

  get musicVolume(): number {
    return this.volume;
  }
}
