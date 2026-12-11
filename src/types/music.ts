export type PracticeMode = 'listen' | 'wait' | 'play' | 'free';

export type InstrumentPreset =
  | 'piano'
  | 'epiano'
  | 'bass'
  | 'synth'
  | 'organ'
  | 'pad'
  | 'pluck'
  | 'lead';

export type SoundParamKey = 'cutoff' | 'resonance' | 'reverb' | 'release';

export type LearnTargetKey = SoundParamKey | 'playToggle';

export interface SoundParams {
  cutoff: number; // 200..16000 Hz
  resonance: number; // 0.5..20 Q
  reverb: number; // 0..0.8 wet
  release: number; // 0.08..2.5 sec
}

export interface MidiCcMapping {
  cutoff: number;
  resonance: number;
  reverb: number;
  release: number;
  playToggle: number;
}

export interface MidiMonitorEvent {
  text: string;
  ts: number;
}

export interface ParsedNote {
  id: string;
  midi: number;
  originalMidi: number;
  time: number; // seconds
  duration: number; // seconds
  velocity: number; // 0..1
  trackIndex: number;
  name: string;
}

export type TrackRole = 'melody' | 'bass' | 'chords' | 'drums';

export interface ParsedTrack {
  index: number;
  name: string;
  role: TrackRole;
  instrument: string;
  instrumentFamily: string;
  programNumber: number;
  recommendedPreset: InstrumentPreset;
  noteCount: number;
  minMidi: number;
  maxMidi: number;
  isDrum: boolean;
  notes: ParsedNote[];
}

export interface ParsedSong {
  title: string;
  bpm: number;
  timeSignature: [number, number];
  duration: number;
  tracks: ParsedTrack[];
  barTimes: number[];
  beatTimes: number[];
}

export interface MidiFileItem {
  filename: string;
  name: string;
  size: number;
  url: string;
}

export interface SongBestScore {
  bestAccuracy: number;
  bestHits: number;
  totalNotes: number;
  attempts: number;
  lastPlayedAt: string;
}

export type TimingJudgement = 'perfect' | 'good' | 'early' | 'late' | 'short' | 'miss';

export interface PracticeResult {
  songTitle: string;
  mode: PracticeMode;
  totalNotes: number;
  hits: number;
  misses: number;
  wrongPresses: number;
  shortHolds: number;
  avgTimingMs: number | null;
  maxCombo: number;
  accuracy: number;
  weakBars: number[];
}
