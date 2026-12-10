/** Sound in the browser, through Web Audio. Nothing plays until `unlock()`, called from the first key or tap. */
import { BATTLE_IN_PRODUCTION, OPEN_PLAN, render, renderSteps, seconds, type Track } from "./music";
import type { AudioOutput, TrackName } from "./output";
import { EFFECTS } from "./sfx";
import { SAMPLE_RATE } from "./synth";

const SLICE_MS = 8;
const EFFECTS_VOLUME = 0.8;
const TRACKS: Record<TrackName, Track> = { battle: BATTLE_IN_PRODUCTION, office: OPEN_PLAN };

export class WebAudio implements AudioOutput {
  private context: AudioContext | undefined;
  private effectsGain: GainNode | undefined;
  private musicGain: GainNode | undefined;
  private readonly effects = new Map<string, AudioBuffer>();
  private readonly intros = new Map<TrackName, AudioBuffer>();
  private readonly loops = new Map<TrackName, Promise<AudioBuffer>>();
  private selected: TrackName = "battle";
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

  track(name: TrackName): void {
    if (name === this.selected) return;
    this.selected = name;
    if (this.playing.length === 0) return;
    this.stopMusic();
    this.startMusic();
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
    const name = this.selected;
    const track = TRACKS[name];
    const start = context.currentTime + 0.05;
    const introSeconds = seconds(track, track.intro);
    const playing: AudioBufferSourceNode[] = [];
    this.playing = playing;
    if (track.intro.length > 0) {
      let buffer = this.intros.get(name);
      if (!buffer) {
        buffer = this.buffer(render(track, track.intro));
        this.intros.set(name, buffer);
      }
      const intro = context.createBufferSource();
      intro.buffer = buffer;
      intro.connect(gain);
      intro.start(start);
      playing.push(intro);
    }
    void this.renderLoop(name).then((buffer) => {
      if (this.playing !== playing) return;
      const loop = context.createBufferSource();
      loop.buffer = buffer;
      loop.loop = true;
      loop.connect(gain);
      loop.start(Math.max(start + introSeconds, context.currentTime));
      playing.push(loop);
    });
  }

  /**
   * The loop, rendered once in slices of about 8 ms with a timer between them, so the main thread stays free. Only
   * the AudioBuffer is kept, not the samples.
   */
  private renderLoop(name: TrackName): Promise<AudioBuffer> {
    const cached = this.loops.get(name);
    if (cached) return cached;
    const track = TRACKS[name];
    const loop = new Promise<AudioBuffer>((resolve) => {
      const steps = renderSteps(track, track.loop);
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
    this.loops.set(name, loop);
    return loop;
  }

  private stopMusic(): void {
    for (const source of this.playing) source.stop();
    this.playing = [];
  }

  get musicVolume(): number {
    return this.volume;
  }
}
