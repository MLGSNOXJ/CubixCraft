import { preferences } from './preferences';

type Chord = { bass: number; notes: readonly number[]; melody: readonly (number | null)[] };
const progression: readonly Chord[] = [
  { bass: 45, notes: [57, 60, 64, 71], melody: [76, null, 74, 72, null, 71] },
  { bass: 41, notes: [53, 57, 60, 64], melody: [69, 72, null, 76, null, 72] },
  { bass: 48, notes: [55, 60, 64, 67], melody: [74, null, 76, 79, null, 76] },
  { bass: 43, notes: [55, 59, 62, 69], melody: [74, 71, null, 69, null, null] },
  { bass: 45, notes: [52, 57, 60, 67], melody: [72, null, 76, null, 79, 76] },
  { bass: 38, notes: [50, 57, 60, 65], melody: [77, null, 72, 69, null, 65] },
  { bass: 41, notes: [53, 57, 60, 67], melody: [67, 69, null, 72, null, 76] },
  { bass: 43, notes: [55, 60, 62, 67], melody: [74, null, 67, null, 64, null] },
];
const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export class AmbientMusic {
  private bus: GainNode;
  private sends: GainNode;
  private next = 0;
  private phrase = 0;
  private timer?: number;

  constructor(private context: AudioContext) {
    this.bus = context.createGain();
    this.bus.gain.value = 0;
    this.sends = context.createGain();
    this.sends.gain.value = .23;
    const space = context.createConvolver();
    const length = Math.floor(context.sampleRate * 2.1);
    const impulse = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    }
    space.buffer = impulse;
    this.sends.connect(space).connect(this.bus);
    this.bus.connect(context.destination);
    document.addEventListener('visibilitychange', () => this.update());
  }

  update() {
    const now = this.context.currentTime;
    const level = document.hidden ? 0 : preferences.volume * preferences.music / 10000;
    this.bus.gain.cancelScheduledValues(now);
    this.bus.gain.setTargetAtTime(level * .78, now, .15);
    if (level && this.timer === undefined) {
      this.timer = window.setInterval(() => this.schedule(), 410);
    } else if (!level && this.timer !== undefined) {
      window.clearInterval(this.timer);
      this.timer = undefined;
    }
    if (level) this.schedule();
  }

  private voice(midi: number, when: number, duration: number, level: number, soft: boolean) {
    const tone = frequency(midi);
    const harmonics = soft ? [[1, 1], [2, .15]] : [[1, 1], [2, .27], [3, .11], [4, .04]];
    for (const [ratio, amount] of harmonics) {
      const oscillator = this.context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.value = tone * ratio;
      const envelope = this.context.createGain();
      const peak = when + (soft ? 1.65 : .024);
      envelope.gain.setValueAtTime(.00001, when);
      envelope.gain.exponentialRampToValueAtTime(level * amount, peak);
      envelope.gain.exponentialRampToValueAtTime(.00001, when + duration);
      oscillator.connect(envelope);
      envelope.connect(this.bus);
      envelope.connect(this.sends);
      oscillator.start(when);
      oscillator.stop(when + duration + .01);
    }
  }

  private schedule() {
    if (this.context.state !== 'running' || document.hidden || !preferences.volume || !preferences.music) return;
    const now = this.context.currentTime;
    if (this.next < now) this.next = now + .45;
    if (this.next > now + 1.25) return;

    const index = this.phrase % progression.length;
    const chord = progression[index];
    const start = this.next;
    this.voice(chord.bass, start, 8.3, .049, true);
    chord.notes.forEach((note, i) => this.voice(note, start + .16 * i, 7.8, .025 - i * .0035, true));
    chord.melody.forEach((note, i) => {
      if (note === null) return;
      const octave = this.phrase % 16 >= 8 && i === 4 ? -12 : 0;
      this.voice(note + octave, start + .55 + i * 1.04, 2.7 + (i % 3) * .27, .085 - (i % 4) * .012, false);
    });
    this.phrase++;
    this.next += index === 7 ? 13 : 7.75;
  }
}
