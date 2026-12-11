export type PracticeMode = 'listen' | 'wait' | 'play';

export type InstrumentPreset = 'piano' | 'epiano' | 'bass' | 'synth';

export type VelocityMode = 'fixed' | 'dynamic';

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

export interface ParsedTrack {
  index: number;
  name: string;
  instrument: string;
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

export interface PracticeResult {
  songTitle: string;
  mode: PracticeMode;
  totalNotes: number;
  hits: number;
  misses: number;
  accuracy: number;
  weakBars: number[];
}
