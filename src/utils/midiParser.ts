import { Midi } from '@tonejs/midi';
import type {
  InstrumentPreset,
  ParsedNote,
  ParsedSong,
  ParsedTrack,
  TrackRole,
} from '../types/music';
import { midiToRuName } from './notes';

export function detectRecommendedPreset(opts: {
  trackName: string;
  songTitle: string;
  instrumentName: string;
  instrumentFamily: string;
  programNumber: number;
  minMidi: number;
  maxMidi: number;
  role: TrackRole;
}): InstrumentPreset {
  if (opts.role === 'bass') return 'bass';

  const combined = `${opts.trackName} ${opts.instrumentName} ${opts.instrumentFamily} ${opts.songTitle}`.toLowerCase();
  const prog = opts.programNumber;

  if (/бас|bass|sub/i.test(combined) || (prog >= 32 && prog <= 39)) {
    return 'bass';
  }
  if (/organ|орган|hammond|church|accordion/i.test(combined) || (prog >= 16 && prog <= 23)) {
    return 'organ';
  }
  if (/pad|пэд|string|choir|atmosphere|warm|ambient/i.test(combined) || (prog >= 88 && prog <= 95)) {
    return 'pad';
  }
  if (
    /epiano|e-piano|rhodes|wurli|electric piano|электропиан|lofi|lo-fi|chill|clav|vibraphone/i.test(
      combined
    ) ||
    (prog >= 4 && prog <= 7)
  ) {
    return 'epiano';
  }
  if (
    /synth|синт|lead|80s|riff|saw|square|pluck/i.test(combined) ||
    (prog >= 80 && prog <= 87)
  ) {
    return 'synth';
  }
  if (/piano|пианин|grand|acoustic|harpsi/i.test(combined) || (prog >= 0 && prog <= 3)) {
    return 'piano';
  }

  return 'piano';
}

function detectTrackRole(opts: {
  isDrum: boolean;
  rawName: string;
  instName: string;
  instFamily: string;
  programNumber: number;
  notes: ParsedNote[];
}): TrackRole {
  if (opts.isDrum) return 'drums';

  const text = `${opts.rawName} ${opts.instName} ${opts.instFamily}`.toLowerCase();
  const avgMidi =
    opts.notes.reduce((sum, n) => sum + n.midi, 0) / Math.max(1, opts.notes.length);

  if (/бас|bass|sub/i.test(text) || (opts.programNumber >= 32 && opts.programNumber <= 39)) {
    return 'bass';
  }
  if (avgMidi < 51 && opts.notes.every((n) => n.midi <= 64)) {
    return 'bass';
  }

  // Проверяем полифонию (аккордовая ли дорожка)
  let simultaneousCount = 0;
  for (let i = 1; i < opts.notes.length; i++) {
    if (Math.abs(opts.notes[i].time - opts.notes[i - 1].time) < 0.03) {
      simultaneousCount++;
    }
  }
  const polyRatio = simultaneousCount / Math.max(1, opts.notes.length);

  if (/аккорд|chord|pad|comp|accomp/i.test(text) || polyRatio >= 0.35) {
    return 'chords';
  }

  return 'melody';
}

const ROLE_LABELS: Record<TrackRole, string> = {
  melody: 'Мелодия',
  bass: 'Бас',
  chords: 'Аккорды',
  drums: 'Ударные',
};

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
  const rawTracks: ParsedTrack[] = [];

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

    const role = detectTrackRole({
      isDrum,
      rawName,
      instName,
      instFamily,
      programNumber,
      notes,
    });

    const recommendedPreset = detectRecommendedPreset({
      trackName: rawName,
      songTitle,
      instrumentName: instName,
      instrumentFamily: instFamily,
      programNumber,
      minMidi,
      maxMidi,
      role,
    });

    rawTracks.push({
      index: idx,
      name: ROLE_LABELS[role],
      role,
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

  // Если несколько дорожек с одной ролью — аккуратно нумеруем: «Мелодия 1», «Мелодия 2»
  const roleTotals: Record<TrackRole, number> = { melody: 0, bass: 0, chords: 0, drums: 0 };
  for (const t of rawTracks) roleTotals[t.role]++;
  const roleSeen: Record<TrackRole, number> = { melody: 0, bass: 0, chords: 0, drums: 0 };
  const tracks = rawTracks.map((t) => {
    roleSeen[t.role]++;
    const cleanName =
      roleTotals[t.role] > 1 ? `${ROLE_LABELS[t.role]} ${roleSeen[t.role]}` : ROLE_LABELS[t.role];
    return { ...t, name: cleanName };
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
