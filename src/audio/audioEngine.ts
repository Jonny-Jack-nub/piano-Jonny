import * as Tone from 'tone';
import type { InstrumentPreset } from '../types/music';

function midiToFreq(midi: number): number {
  return Tone.Frequency(midi, 'midi').toFrequency();
}

class AudioEngine {
  private initialized = false;
  private userGain: Tone.Gain | null = null;
  private userFilter: Tone.Filter | null = null;
  private bgGain: Tone.Gain | null = null;
  private userSynth: Tone.PolySynth | null = null;
  private bgSynth: Tone.PolySynth | null = null;
  private metroHigh: Tone.Synth | null = null;
  private metroLow: Tone.Synth | null = null;
  private currentPreset: InstrumentPreset = 'piano';

  async ensureStarted(): Promise<void> {
    if (Tone.getContext().state !== 'running') {
      await Tone.start();
    }
    if (this.initialized) return;

    this.userGain = new Tone.Gain(0.85);
    // Tone.Filter заложен сразу под будущие крутилки Launchkey (Cutoff / Resonance)
    this.userFilter = new Tone.Filter({
      type: 'lowpass',
      frequency: 14000,
      Q: 1,
    });
    this.userGain.connect(this.userFilter);
    this.userFilter.toDestination();

    this.bgGain = new Tone.Gain(0.55).toDestination();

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
    }).toDestination();
    this.metroHigh.volume.value = -8;

    this.metroLow = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.002, decay: 0.05, sustain: 0, release: 0.04 },
    }).toDestination();
    this.metroLow.volume.value = -12;

    this.initialized = true;
  }

  private createUserSynth(preset: InstrumentPreset): Tone.PolySynth {
    let synth: Tone.PolySynth;
    switch (preset) {
      case 'piano':
        synth = new Tone.PolySynth(Tone.Synth, {
          oscillator: { type: 'triangle8' },
          envelope: { attack: 0.008, decay: 0.45, sustain: 0.22, release: 0.85 },
        });
        break;
      case 'epiano':
        synth = new Tone.PolySynth(Tone.FMSynth, {
          harmonicity: 2,
          modulationIndex: 3.5,
          oscillator: { type: 'sine' },
          envelope: { attack: 0.01, decay: 0.6, sustain: 0.3, release: 1.0 },
          modulation: { type: 'triangle' },
          modulationEnvelope: { attack: 0.01, decay: 0.3, sustain: 0.1, release: 0.5 },
        });
        break;
      case 'bass':
        synth = new Tone.PolySynth(Tone.Synth, {
          oscillator: { type: 'sawtooth' },
          envelope: { attack: 0.012, decay: 0.25, sustain: 0.45, release: 0.35 },
        });
        if (this.userFilter) {
          this.userFilter.frequency.value = 1600;
        }
        break;
      case 'synth':
        synth = new Tone.PolySynth(Tone.Synth, {
          oscillator: { type: 'fatsawtooth', count: 2, spread: 18 },
          envelope: { attack: 0.02, decay: 0.3, sustain: 0.5, release: 0.7 },
        });
        break;
    }
    synth.maxPolyphony = 16;
    return synth;
  }

  setPreset(preset: InstrumentPreset): void {
    this.currentPreset = preset;
    if (!this.initialized || !this.userGain || !this.userFilter) return;

    const prev = this.userSynth;
    const next = this.createUserSynth(preset);
    if (preset !== 'bass') {
      this.userFilter.frequency.value = 14000;
    }
    next.connect(this.userGain);
    this.userSynth = next;
    if (prev) {
      setTimeout(() => {
        prev.releaseAll();
        prev.dispose();
      }, 300);
    }
  }

  setUserVolume(vol: number): void {
    if (this.userGain) {
      this.userGain.gain.rampTo(Math.max(0, Math.min(1.5, vol)), 0.03);
    }
  }

  setBgVolume(vol: number): void {
    if (this.bgGain) {
      this.bgGain.gain.rampTo(Math.max(0, Math.min(1.5, vol)), 0.03);
    }
  }

  noteOnUser(midi: number, velocity = 0.85): void {
    if (!this.initialized || !this.userSynth) return;
    this.userSynth.triggerAttack(midiToFreq(midi), Tone.now(), Math.max(0.05, Math.min(1, velocity)));
  }

  noteOffUser(midi: number): void {
    if (!this.initialized || !this.userSynth) return;
    this.userSynth.triggerRelease(midiToFreq(midi), Tone.now());
  }

  playUserNoteDuration(midi: number, durationSec: number, velocity = 0.8): void {
    if (!this.initialized || !this.userSynth) return;
    this.userSynth.triggerAttackRelease(
      midiToFreq(midi),
      Math.max(0.08, durationSec),
      Tone.now(),
      Math.max(0.05, Math.min(1, velocity))
    );
  }

  playBgNoteDuration(midi: number, durationSec: number, velocity = 0.65): void {
    if (!this.initialized || !this.bgSynth) return;
    this.bgSynth.triggerAttackRelease(
      midiToFreq(midi),
      Math.max(0.08, durationSec),
      Tone.now(),
      Math.max(0.05, Math.min(1, velocity))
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
    this.userSynth?.releaseAll();
    this.bgSynth?.releaseAll();
  }
}

export const audioEngine = new AudioEngine();
