import { Midi } from '@tonejs/midi';
import type { InstrumentPreset, ParsedNote, ParsedSong, ParsedTrack } from '../types/music';
import { midiToRuName } from './notes';

export function detectRecommendedPreset(opts: {
  trackName: string;
  songTitle: string;
  instrumentName: string;
  instrumentFamily: string;
  programNumber: number;
  minMidi: number;
  maxMidi: number;
}): InstrumentPreset {
  const combined = `${opts.trackName} ${opts.instrumentName} ${opts.instrumentFamily} ${opts.songTitle}`.toLowerCase();
  const prog = opts.programNumber;
  const avgMidi = (opts.minMidi + opts.maxMidi) / 2;

  // 1. Явные совпадения по названию или GM-семейству
  if (/бас|bass|sub/i.test(combined) || (prog >= 32 && prog <= 39)) {
    return 'bass';
  }
  if (/organ|орган|hammond|church|accordion/i.test(combined) || (prog >= 16 && prog <= 23)) {
    return 'organ';
  }
  if (/pad|пэд|string|choir|atmosphere|warm|ambient/i.test(combined) || (prog >= 88 && prog <= 95)) {
    return 'pad';
  }
  if (/epiano|e-piano|rhodes|wurli|electric piano|электропиан|clav|celesta|marimba|vibraphone/i.test(combined) || (prog >= 4 && prog <= 7)) {
    return 'epiano';
  }
  if (/synth|синт|lead|80s|riff|saw|square|arp|arpeggio|chords|pluck/i.test(combined) || (prog >= 80 && prog <= 87)) {
    return 'synth';
  }
  if (/piano|пианин|grand|acoustic|harpsi/i.test(combined) || (prog >= 0 && prog <= 3)) {
    return 'piano';
  }

  // 2. Фолбэк по регистру нот
  if (avgMidi < 50 && opts.maxMidi <= 60) {
    return 'bass';
  }

  return 'piano';
}

export function parseMidiArrayBuffer(buffer: ArrayBuffer, fallbackTitle: string): ParsedSong {
  const midi = new Midi(buffer);

  const bpm =
    midi.header.tempos.length > 0 ? Math.round(midi.header.tempos[0].bpm) : 120;

  const ts =
    midi.header.timeSignatures.length > 0
      ? (midi.header.timeSignatures[0].timeSignature as [number, number])
      : ([4, 4] as [number, number]);

  const beatsPerBar = ts[0] || 4;
  const beatUnit = ts[1] || 4;
  const secondsPerBeat = (60 / bpm) * (4 / beatUnit);

  const songTitle = midi.name?.trim() || fallbackTitle;
  const tracks: ParsedTrack[] = [];

  midi.tracks.forEach((track, idx) => {
    if (track.notes.length === 0) return;
    const isDrum = track.channel === 9 || /drum|perc/i.test(track.name || '');

    let minMidi = 127;
    let maxMidi = 0;

    const notes: ParsedNote[] = track.notes
      .slice()
      .sort((a, b) => a.time - b.time || a.midi - b.midi)
      .map((n, nIdx) => {
        if (n.midi < minMidi) minMidi = n.midi;
        if (n.midi > maxMidi) maxMidi = n.midi;
        return {
          id: `t${idx}-n${nIdx}`,
          midi: n.midi,
          originalMidi: n.midi,
          time: n.time,
          duration: Math.max(0.08, n.duration),
          velocity: n.velocity,
          trackIndex: idx,
          name: midiToRuName(n.midi, false),
        };
      });

    const rawName = track.name?.trim() || '';
    const instName = track.instrument?.name?.trim() || 'Instrument';
    const instFamily = track.instrument?.family?.trim() || '';
    const programNumber = typeof track.instrument?.number === 'number' ? track.instrument.number : 0;
    const label = rawName || (isDrum ? 'Ударные' : `${instName} #${tracks.length + 1}`);

    const recommendedPreset = detectRecommendedPreset({
      trackName: label,
      songTitle,
      instrumentName: instName,
      instrumentFamily: instFamily,
      programNumber,
      minMidi,
      maxMidi,
    });

    tracks.push({
      index: idx,
      name: label,
      instrument: instName,
      instrumentFamily: instFamily,
      programNumber,
      recommendedPreset,
      noteCount: notes.length,
      minMidi,
      maxMidi,
      isDrum,
      notes,
    });
  });

  const duration = Math.max(
    midi.duration || 0,
    ...tracks.flatMap((t) => t.notes.map((n) => n.time + n.duration)),
    4
  );

  const barTimes: number[] = [];
  const beatTimes: number[] = [];
  const barDuration = secondsPerBeat * beatsPerBar;

  for (let t = 0; t <= duration + barDuration; t += secondsPerBeat) {
    beatTimes.push(t);
  }
  for (let t = 0; t <= duration + barDuration; t += barDuration) {
    barTimes.push(t);
  }

  return {
    title: songTitle,
    bpm,
    timeSignature: ts,
    duration,
    tracks,
    barTimes,
    beatTimes,
  };
}
