import * as Tone from 'tone';
import type { InstrumentPreset, SoundParams } from '../types/music';

function midiToFreq(midi: number): number {
  return Tone.Frequency(midi, 'midi').toFrequency();
}

export const PRESET_DEFAULT_PARAMS: Record<InstrumentPreset, SoundParams> = {
  piano: { cutoff: 12000, resonance: 1.0, reverb: 0.18, release: 0.85 },
  epiano: { cutoff: 9000, resonance: 1.2, reverb: 0.28, release: 1.05 },
  bass: { cutoff: 1800, resonance: 2.8, reverb: 0.05, release: 0.3 },
  synth: { cutoff: 6500, resonance: 2.2, reverb: 0.25, release: 0.65 },
  organ: { cutoff: 8500, resonance: 1.0, reverb: 0.24, release: 0.25 },
  pad: { cutoff: 4200, resonance: 1.5, reverb: 0.48, release: 1.8 },
};

class AudioEngine {
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private masterLimiter: Tone.Limiter | null = null;
  private userGain: Tone.Gain | null = null;
  private userFilter: Tone.Filter | null = null;
  private userReverb: Tone.Freeverb | null = null;
  private bgGain: Tone.Gain | null = null;
  private userSynth: Tone.PolySynth | null = null;
  private bgSynth: Tone.PolySynth | null = null;
  private metroHigh: Tone.Synth | null = null;
  private metroLow: Tone.Synth | null = null;

  private currentPreset: InstrumentPreset = 'piano';
  private soundParams: SoundParams = { ...PRESET_DEFAULT_PARAMS.piano };
  private userVolumeValue = 0.9;
  private bgVolumeValue = 0.5;
  private activeUserMidis = new Set<number>();

  async ensureStarted(): Promise<void> {
    if (Tone.getContext().state !== 'running') {
      await Tone.start();
    }
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      // Мягкий лимитер на мастер, чтобы при громкости 100% аккорды не хрипели
      this.masterLimiter = new Tone.Limiter(-2).toDestination();

      this.userGain = new Tone.Gain(this.userVolumeValue);
      this.userFilter = new Tone.Filter({
        type: 'lowpass',
        frequency: this.soundParams.cutoff,
        Q: this.soundParams.resonance,
      });
      this.userReverb = new Tone.Freeverb({
        roomSize: 0.72,
        dampening: 3200,
        wet: this.soundParams.reverb,
      });

      this.userGain.connect(this.userFilter);
      this.userFilter.connect(this.userReverb);
      this.userReverb.connect(this.masterLimiter);

      this.bgGain = new Tone.Gain(this.bgVolumeValue).connect(this.masterLimiter);

      this.userSynth = this.createUserSynth(this.currentPreset);
      this.userSynth.connect(this.userGain);

      this.bgSynth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.015, decay: 0.3, sustain: 0.25, release: 0.6 },
      });
      this.bgSynth.maxPolyphony = 24;
      this.bgSynth.connect(this.bgGain);

      this.metroHigh = new Tone.Synth({
        oscillator: { type: 'sine' },
        envelope: { attack: 0.002, decay: 0.06, sustain: 0, release: 0.05 },
      }).connect(this.masterLimiter);
      this.metroHigh.volume.value = -8;

      this.metroLow = new Tone.Synth({
        oscillator: { type: 'sine' },
        envelope: { attack: 0.002, decay: 0.05, sustain: 0, release: 0.04 },
      }).connect(this.masterLimiter);
      this.metroLow.volume.value = -12;

      this.initialized = true;
    })();

    return this.initPromise;
  }

  private createUserSynth(preset: InstrumentPreset): Tone.PolySynth {
    const rel = this.soundParams.release;
    let synth: Tone.PolySynth;
    switch (preset) {
      case 'piano':
        synth = new Tone.PolySynth(Tone.Synth, {
          oscillator: { type: 'triangle8' },
          envelope: { attack: 0.006, decay: 0.48, sustain: 0.25, release: rel },
        });
        break;
      case 'epiano':
        synth = new Tone.PolySynth(Tone.FMSynth, {
          harmonicity: 2,
          modulationIndex: 3.5,
          oscillator: { type: 'sine' },
          envelope: { attack: 0.008, decay: 0.6, sustain: 0.32, release: rel },
          modulation: { type: 'triangle' },
          modulationEnvelope: { attack: 0.01, decay: 0.3, sustain: 0.1, release: 0.5 },
        });
        break;
      case 'bass':
        synth = new Tone.PolySynth(Tone.Synth, {
          oscillator: { type: 'sawtooth' },
          envelope: { attack: 0.01, decay: 0.25, sustain: 0.5, release: rel },
        });
        break;
      case 'synth':
        synth = new Tone.PolySynth(Tone.Synth, {
          oscillator: { type: 'fatsawtooth', count: 2, spread: 20 },
          envelope: { attack: 0.015, decay: 0.3, sustain: 0.55, release: rel },
        });
        break;
      case 'organ':
        synth = new Tone.PolySynth(Tone.Synth, {
          oscillator: { type: 'fmtriangle', harmonicity: 2, modulationType: 'sine' },
          envelope: { attack: 0.01, decay: 0.1, sustain: 0.85, release: rel },
        });
        break;
      case 'pad':
        synth = new Tone.PolySynth(Tone.Synth, {
          oscillator: { type: 'fattriangle', count: 3, spread: 28 },
          envelope: { attack: 0.18, decay: 0.4, sustain: 0.72, release: rel },
        });
        break;
    }
    synth.maxPolyphony = 20;
    return synth;
  }

  setPreset(preset: InstrumentPreset, applyPresetDefaults = true): SoundParams {
    this.currentPreset = preset;
    if (applyPresetDefaults) {
      this.soundParams = { ...PRESET_DEFAULT_PARAMS[preset] };
    }

    if (this.initialized && this.userGain && this.userFilter && this.userReverb) {
      const prev = this.userSynth;
      if (prev) {
        // Немедленно отпускаем все ноты старого синта, чтобы ничего не залипало
        prev.releaseAll();
        setTimeout(() => {
          prev.dispose();
        }, 400);
      }
      this.activeUserMidis.clear();

      const next = this.createUserSynth(preset);
      next.connect(this.userGain);
      this.userSynth = next;

      this.applySoundParams(this.soundParams);
    }

    return { ...this.soundParams };
  }

  applySoundParams(params: SoundParams): void {
    this.soundParams = { ...params };
    if (!this.initialized) return;

    if (this.userFilter) {
      const clampedCutoff = Math.max(200, Math.min(16000, params.cutoff));
      const clampedQ = Math.max(0.5, Math.min(14, params.resonance));
      this.userFilter.frequency.rampTo(clampedCutoff, 0.03);
      this.userFilter.Q.rampTo(clampedQ, 0.03);
    }
    if (this.userReverb) {
      const clampedWet = Math.max(0, Math.min(0.85, params.reverb));
      this.userReverb.wet.rampTo(clampedWet, 0.04);
    }
    if (this.userSynth) {
      const clampedRelease = Math.max(0.08, Math.min(2.5, params.release));
      this.userSynth.set({
        envelope: { release: clampedRelease },
      });
    }
  }

  setUserVolume(vol: number): void {
    this.userVolumeValue = Math.max(0, Math.min(1.5, vol));
    if (this.userGain) {
      this.userGain.gain.rampTo(this.userVolumeValue, 0.03);
    }
  }

  setBgVolume(vol: number): void {
    this.bgVolumeValue = Math.max(0, Math.min(1.5, vol));
    if (this.bgGain) {
      this.bgGain.gain.rampTo(this.bgVolumeValue, 0.03);
    }
  }

  // Всегда максимальная ровная громкость (velocity = 1.0) без зависимости от силы нажатия
  noteOnUser(midi: number): void {
    if (!this.initialized || !this.userSynth) return;
    const freq = midiToFreq(midi);
    const now = Tone.now();
    // Если эта нота уже звучит — мягко сбрасываем перед повторным запуском, чтобы не было залипания
    if (this.activeUserMidis.has(midi)) {
      this.userSynth.triggerRelease(freq, now);
    }
    this.activeUserMidis.add(midi);
    this.userSynth.triggerAttack(freq, now, 1.0);
  }

  noteOffUser(midi: number): void {
    this.activeUserMidis.delete(midi);
    if (!this.initialized || !this.userSynth) return;
    this.userSynth.triggerRelease(midiToFreq(midi), Tone.now());
  }

  playUserNoteDuration(midi: number, durationSec: number): void {
    if (!this.initialized || !this.userSynth) return;
    this.userSynth.triggerAttackRelease(
      midiToFreq(midi),
      Math.max(0.08, durationSec),
      Tone.now(),
      0.95
    );
  }

  playBgNoteDuration(midi: number, durationSec: number): void {
    if (!this.initialized || !this.bgSynth) return;
    this.bgSynth.triggerAttackRelease(
      midiToFreq(midi),
      Math.max(0.08, durationSec),
      Tone.now(),
      0.75
    );
  }

  playMetronomeClick(accent: boolean): void {
    if (!this.initialized) return;
    if (accent && this.metroHigh) {
      this.metroHigh.triggerAttackRelease('C6', 0.04, Tone.now());
    } else if (this.metroLow) {
      this.metroLow.triggerAttackRelease('G5', 0.035, Tone.now());
    }
  }

  releaseAll(): void {
    this.activeUserMidis.clear();
    this.userSynth?.releaseAll();
    this.bgSynth?.releaseAll();
  }
}

export const audioEngine = new AudioEngine();
