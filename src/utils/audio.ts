import { AppLanguage } from '../types';

export type TasbihSoundPreset = 'wood' | 'stone' | 'pearl' | 'mechanical' | 'crystal';

export interface TasbihSoundOption {
  id: TasbihSoundPreset;
  labels: Record<AppLanguage, string>;
}

export const TASBIH_SOUND_OPTIONS: TasbihSoundOption[] = [
  {
    id: 'wood',
    labels: {
      uz_lat: "Yog'och munchoq",
      uz_cyr: 'Ёғоч мунчоқ',
      en: 'Wood Bead',
      ru: 'Деревянные чётки',
    },
  },
  {
    id: 'stone',
    labels: {
      uz_lat: 'Tosh / Aqiq',
      uz_cyr: 'Тош / Ақиқ',
      en: 'Stone / Agate',
      ru: 'Камень / Агат',
    },
  },
  {
    id: 'pearl',
    labels: {
      uz_lat: 'Mayin sadaf',
      uz_cyr: 'Майин садаф',
      en: 'Soft Pearl',
      ru: 'Мягкий жемчуг',
    },
  },
  {
    id: 'mechanical',
    labels: {
      uz_lat: 'Mexanik tugma',
      uz_cyr: 'Механик тугма',
      en: 'Mechanical Click',
      ru: 'Механический клик',
    },
  },
  {
    id: 'crystal',
    labels: {
      uz_lat: 'Billur tovush',
      uz_cyr: 'Биллур товуш',
      en: 'Soft Crystal',
      ru: 'Лёгкий хрусталь',
    },
  },
];

// Synthesized acoustic feedback for Tasbih bead taps and completion chime
class SoundSynthesizer {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private initCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  private playFilteredTapNoise(freqHz: number, q: number, durSec: number, gainLevel: number) {
    if (!this.ctx) return;
    if (!this.noiseBuf) {
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * 0.05));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      this.noiseBuf = buf;
    }
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freqHz, now);
    filter.Q.setValueAtTime(q, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainLevel, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durSec);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + durSec);
  }

  playClick(preset: TasbihSoundPreset = 'wood') {
    try {
      this.initCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      if (preset === 'wood') {
        this.playFilteredTapNoise(1250, 2.2, 0.014, 0.24);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.036);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.04);
        return;
      }

      if (preset === 'stone') {
        this.playFilteredTapNoise(2600, 3.0, 0.01, 0.22);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(980, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.025);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.03);
        return;
      }

      if (preset === 'pearl') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(215, now);
        osc.frequency.exponentialRampToValueAtTime(92, now + 0.042);
        gain.gain.setValueAtTime(0.13, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.044);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.046);
        return;
      }

      if (preset === 'mechanical') {
        this.playFilteredTapNoise(3200, 1.8, 0.012, 0.3);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(1450, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.016);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.02);
        return;
      }

      // 'crystal'
      const notes = [1120, 1680];
      notes.forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(idx === 0 ? 0.1 : 0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.065);
      });
    } catch {
      // AudioContext unavailable or blocked
    }
  }

  playCompletionChime() {
    try {
      this.initCtx();
      if (!this.ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6 arpeggio
      notes.forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime + idx * 0.1);

        gain.gain.setValueAtTime(0, this.ctx.currentTime + idx * 0.1);
        gain.gain.linearRampToValueAtTime(0.18, this.ctx.currentTime + idx * 0.1 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + idx * 0.1 + 0.6);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(this.ctx.currentTime + idx * 0.1);
        osc.stop(this.ctx.currentTime + idx * 0.1 + 0.6);
      });
    } catch {
      // AudioContext unavailable
    }
  }
}

export const soundFx = new SoundSynthesizer();

export interface AdhanReciterOption {
  id: 'makkah' | 'madinah' | 'alafasy' | 'chime';
  url: string;
  labels: {
    uz_lat: string;
    uz_cyr: string;
    en: string;
    ru: string;
  };
}

export const ADHAN_RECITERS: AdhanReciterOption[] = [
  {
    id: 'makkah',
    url: 'https://cdn.aladhan.com/audio/adhans/a1.mp3',
    labels: {
      uz_lat: 'Makka uslubi',
      uz_cyr: 'Макка услуби',
      en: 'Classic Masjid Adhan',
      ru: 'Классический азан',
    },
  },
  {
    id: 'madinah',
    url: 'https://cdn.aladhan.com/audio/adhans/a2.mp3',
    labels: {
      uz_lat: 'Madina ohangi',
      uz_cyr: 'Мадина оҳанги',
      en: 'Haramain Tone',
      ru: 'Мелодичный азан',
    },
  },
  {
    id: 'alafasy',
    url: 'https://cdn.aladhan.com/audio/adhans/a7.mp3',
    labels: {
      uz_lat: 'Qisqa va sokin',
      uz_cyr: 'Қисқа ва сокин',
      en: 'Serene Call',
      ru: 'Спокойный азан',
    },
  },
  {
    id: 'chime',
    url: '',
    labels: {
      uz_lat: 'Mayin signal (Oflayn)',
      uz_cyr: 'Майин сигнал (Офлайн)',
      en: 'Soft Chime (Offline)',
      ru: 'Мягкий сигнал (Офлайн)',
    },
  },
];

// Default live Adhan audio stream
export const ADHAN_AUDIO_URL = ADHAN_RECITERS[0].url;
