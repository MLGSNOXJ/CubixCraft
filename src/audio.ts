import { preferences } from './preferences';

type Sound = 'menu' | 'step' | 'chip' | 'break' | 'place' | 'pickup' | 'hurt' | 'swing' | 'bow' | 'portal' | 'splash' | 'craft';

class GameAudio {
  private context?: AudioContext;
  private noise?: AudioBuffer;

  unlock() {
    try {
      if (!this.context) {
        this.context = new AudioContext();
        const length = Math.floor(this.context.sampleRate * .5);
        this.noise = this.context.createBuffer(1, length, this.context.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.context.state === 'suspended') void this.context.resume().catch(() => undefined);
    } catch {
      // The game can run without an audio device.
    }
  }

  play(sound: Sound, block = 0) {
    const context = this.context;
    if (!context || context.state !== 'running') return;
    const gain = preferences.volume / 100 *
      (sound === 'menu' ? preferences.interfaceVolume : preferences.effects) / 100;
    if (!gain) return;
    const now = context.currentTime;
    const noisy = (speed: number, duration: number, volume: number, frequency: number) => {
      if (!this.noise) return;
      const source = context.createBufferSource();
      source.buffer = this.noise;
      source.playbackRate.value = speed;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = frequency;
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(volume * gain, now);
      envelope.gain.exponentialRampToValueAtTime(.0001, now + duration);
      source.connect(filter).connect(envelope).connect(context.destination);
      source.start(now, Math.random() * .1);
      source.stop(now + duration);
    };
    const tone = (from: number, to: number, duration: number, volume: number, delay = 0, type: OscillatorType = 'sine') => {
      const start = now + delay;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(from, start);
      oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
      envelope.gain.setValueAtTime(.0001, start);
      envelope.gain.exponentialRampToValueAtTime(volume * gain, start + .008);
      envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
      oscillator.connect(envelope).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration);
    };
    const soft = [1, 2, 4, 6, 8, 39].includes(block);
    const wooden = [5, 10, 11].includes(block);
    const pitch = soft ? 560 : wooden ? 1070 : 2120;
    switch (sound) {
      case 'menu': tone(490, 390, .062, .08, 0, 'triangle'); break;
      case 'step': noisy(.95 + Math.random() * .22, .095, .14, pitch); break;
      case 'chip': noisy(1.05, .072, .16, pitch); tone(wooden ? 184 : 110, 67, .065, .04); break;
      case 'break': noisy(.83, .23, .23, pitch); tone(145, 52, .13, .065, 0, 'triangle'); break;
      case 'place': noisy(.94, .13, .14, pitch); tone(121, 67, .09, .055); break;
      case 'pickup': tone(470, 840, .13, .105, 0, 'triangle'); break;
      case 'hurt': tone(145, 54, .23, .13, 0, 'triangle'); noisy(.85, .12, .09, 580); break;
      case 'swing': noisy(1.2, .15, .12, 1180); break;
      case 'bow': tone(330, 87, .21, .08, 0, 'triangle'); noisy(1.2, .10, .09, 1760); break;
      case 'portal': tone(116, 241, .56, .11, 0, 'triangle'); tone(169, 362, .47, .08, .08); break;
      case 'splash': noisy(.7, .28, .22, 1260); tone(165, 310, .16, .08); break;
      case 'craft': tone(385, 530, .12, .09); tone(565, 820, .14, .075, .07); break;
    }
  }
}

export const audio = new GameAudio();
