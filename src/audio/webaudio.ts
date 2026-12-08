/** Sound in the browser, through Web Audio. Nothing plays until `unlock()`, called from the first key or tap. */
import { BATTLE_IN_PRODUCTION, render, renderSteps, seconds } from "./music";
import type { AudioOutput } from "./output";
import { EFFECTS } from "./sfx";
import { SAMPLE_RATE } from "./synth";

const SLICE_MS = 8;
const EFFECTS_VOLUME = 0.8;

export class WebAudio implements AudioOutput {
  private context: AudioContext | undefined;
  private effectsGain: GainNode | undefined;
  private musicGain: GainNode | undefined;
  private readonly effects = new Map<string, AudioBuffer>();
  private intro: AudioBuffer | undefined;
  private loop: Promise<AudioBuffer> | undefined;
  private playing: AudioBufferSourceNode[] = [];
  effectsOn = true;
  effectCount = 0;
  private volume = 0;

  unlock(): void {
    if (!this.context) {
      const context = new AudioContext();
      this.context = context;
      this.effectsGain = context.createGain();
      this.effectsGain.gain.value = EFFECTS_VOLUME;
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
    this.effectCount++;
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

  /** The intro once, then the loop over and over. The loop renders after the intro starts, in slices. */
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
    void this.renderLoop().then((buffer) => {
      if (!this.playing.includes(intro)) return;
      const loop = context.createBufferSource();
      loop.buffer = buffer;
      loop.loop = true;
      loop.connect(gain);
      loop.start(Math.max(start + seconds(track, track.intro), context.currentTime));
      this.playing.push(loop);
    });
  }

  /**
   * The loop, rendered once in slices of about 8 ms with a timer between them, so the main thread stays free. Only
   * the AudioBuffer is kept, not the samples.
   */
  private renderLoop(): Promise<AudioBuffer> {
    this.loop ??= new Promise((resolve) => {
      const steps = renderSteps(BATTLE_IN_PRODUCTION, BATTLE_IN_PRODUCTION.loop);
      const slice = () => {
        const deadline = performance.now() + SLICE_MS;
        do {
          const next = steps.next();
          if (next.done) return resolve(this.buffer(next.value));
        } while (performance.now() < deadline);
        setTimeout(slice, 0);
      };
      setTimeout(slice, 0);
    });
    return this.loop;
  }

  private stopMusic(): void {
    for (const source of this.playing) source.stop();
    this.playing = [];
  }

  get musicVolume(): number {
    return this.volume;
  }
}
