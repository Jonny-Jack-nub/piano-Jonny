import { Midi } from '@tonejs/midi';
import type { ParsedNote, ParsedSong, ParsedTrack } from '../types/music';
import { midiToRuName } from './notes';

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

    const rawName = track.name?.trim();
    const instName = track.instrument?.name?.trim() || 'Instrument';
    const label = rawName || (isDrum ? 'Ударные' : `${instName} #${tracks.length + 1}`);

    tracks.push({
      index: idx,
      name: label,
      instrument: instName,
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
    title: midi.name?.trim() || fallbackTitle,
    bpm,
    timeSignature: ts,
    duration,
    tracks,
    barTimes,
    beatTimes,
  };
}
