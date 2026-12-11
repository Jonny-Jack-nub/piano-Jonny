import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderOpen,
  Headphones,
  Keyboard,
  Music,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  RotateCcw,
  Sliders,
  Upload,
  Volume2,
} from 'lucide-react';
import { audioEngine } from './audio/audioEngine';
import { FallingNotesCanvas } from './components/FallingNotesCanvas';
import { PianoKeyboard25 } from './components/PianoKeyboard25';
import { ResultModal } from './components/ResultModal';
import { webMidi, type MidiDeviceInfo } from './midi/webMidi';
import type {
  InstrumentPreset,
  MidiFileItem,
  ParsedNote,
  ParsedSong,
  PracticeMode,
  PracticeResult,
  SongBestScore,
  VelocityMode,
} from './types/music';
import { parseMidiArrayBuffer } from './utils/midiParser';
import { fitNotesTo25Keys, PC_KEY_TO_MIDI } from './utils/notes';

const STORAGE_KEY = 'piano-jonny-scores-v1';

function loadScores(): Record<string, SongBestScore> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveScore(songKey: string, result: PracticeResult): Record<string, SongBestScore> {
  const all = loadScores();
  const prev = all[songKey];
  all[songKey] = {
    bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, result.accuracy),
    bestHits: Math.max(prev?.bestHits ?? 0, result.hits),
    totalNotes: result.totalNotes,
    attempts: (prev?.attempts ?? 0) + 1,
    lastPlayedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
  return all;
}

export default function App() {
  // MIDI devices
  const [midiDevices, setMidiDevices] = useState<MidiDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [midiWarning, setMidiWarning] = useState<string | null>(null);

  // Library & Song
  const [midiFiles, setMidiFiles] = useState<MidiFileItem[]>([]);
  const [selectedFilename, setSelectedFilename] = useState<string>('');
  const [song, setSong] = useState<ParsedSong | null>(null);
  const [activeTrackIndex, setActiveTrackIndex] = useState<number>(0);
  const [playBackgroundTracks, setPlayBackgroundTracks] = useState<boolean>(true);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Practice controls
  const [mode, setMode] = useState<PracticeMode>('wait');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [speed, setSpeed] = useState<number>(1.0);
  const [metronomeOn, setMetronomeOn] = useState<boolean>(true);
  const [countdownText, setCountdownText] = useState<string | null>(null);

  // Loop A-B (in 1-based bar numbers)
  const [loopEnabled, setLoopEnabled] = useState<boolean>(false);
  const [loopStartBar, setLoopStartBar] = useState<number>(1);
  const [loopEndBar, setLoopEndBar] = useState<number>(4);

  // Audio & Velocity
  const [preset, setPreset] = useState<InstrumentPreset>('piano');
  const [userVolume, setUserVolume] = useState<number>(0.9);
  const [bgVolume, setBgVolume] = useState<number>(0.5);
  const [velocityMode, setVelocityMode] = useState<VelocityMode>('fixed');
  const [velocityBoost, setVelocityBoost] = useState<number>(1.5);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showAudioPanel, setShowAudioPanel] = useState<boolean>(false);

  // Live visual state
  const [activeUserNotes, setActiveUserNotes] = useState<Set<number>>(new Set());
  const [playbackNotes, setPlaybackNotes] = useState<Set<number>>(new Set());
  const [feedbackNotes, setFeedbackNotes] = useState<Record<number, 'hit' | 'miss'>>({});
  const [hitNoteIds, setHitNoteIds] = useState<Set<string>>(new Set());
  const [missedNoteIds, setMissedNoteIds] = useState<Set<string>>(new Set());
  const [expectedNoteIds, setExpectedNoteIds] = useState<Set<string>>(new Set());

  // Results & Scores
  const [scores, setScores] = useState<Record<string, SongBestScore>>(() => loadScores());
  const [practiceResult, setPracticeResult] = useState<PracticeResult | null>(null);

  // Refs for animation loop
  const isPlayingRef = useRef(isPlaying);
  const timeRef = useRef(currentTime);
  const speedRef = useRef(speed);
  const modeRef = useRef(mode);
  const metronomeRef = useRef(metronomeOn);
  const loopEnabledRef = useRef(loopEnabled);
  const playBgRef = useRef(playBackgroundTracks);

  const hitIdsRef = useRef<Set<string>>(new Set());
  const missedIdsRef = useRef<Set<string>>(new Set());
  const triggeredBgIdsRef = useRef<Set<string>>(new Set());
  const triggeredListenIdsRef = useRef<Set<string>>(new Set());
  const lastBeatIdxRef = useRef<number>(-1);
  const lastFrameTsRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    metronomeRef.current = metronomeOn;
  }, [metronomeOn]);
  useEffect(() => {
    loopEnabledRef.current = loopEnabled;
  }, [loopEnabled]);
  useEffect(() => {
    playBgRef.current = playBackgroundTracks;
  }, [playBackgroundTracks]);

  // Fit active track to 25 keys
  const { activeNotes, octaveShift, foldedCount, bgNotes } = useMemo(() => {
    if (!song) {
      return { activeNotes: [] as ParsedNote[], octaveShift: 0, foldedCount: 0, bgNotes: [] as ParsedNote[] };
    }
    const activeTrack = song.tracks.find((t) => t.index === activeTrackIndex) ?? song.tracks[0];
    const fitted = activeTrack
      ? fitNotesTo25Keys(activeTrack.notes)
      : { fittedNotes: [], octaveShift: 0, foldedCount: 0 };

    const bg = song.tracks
      .filter((t) => t.index !== activeTrack?.index && !t.isDrum)
      .flatMap((t) => t.notes)
      .sort((a, b) => a.time - b.time);

    return {
      activeNotes: fitted.fittedNotes,
      octaveShift: fitted.octaveShift,
      foldedCount: fitted.foldedCount,
      bgNotes: bg,
    };
  }, [song, activeTrackIndex]);

  const activeNotesRef = useRef(activeNotes);
  const bgNotesRef = useRef(bgNotes);
  const songRef = useRef(song);
  useEffect(() => {
    activeNotesRef.current = activeNotes;
  }, [activeNotes]);
  useEffect(() => {
    bgNotesRef.current = bgNotes;
  }, [bgNotes]);
  useEffect(() => {
    songRef.current = song;
  }, [song]);

  // Loop time bounds
  const loopRangeSec = useMemo<[number, number] | null>(() => {
    if (!loopEnabled || !song || song.barTimes.length < 2) return null;
    const sIdx = Math.max(0, Math.min(song.barTimes.length - 2, loopStartBar - 1));
    const eIdx = Math.max(sIdx + 1, Math.min(song.barTimes.length - 1, loopEndBar));
    return [song.barTimes[sIdx], song.barTimes[eIdx]];
  }, [loopEnabled, song, loopStartBar, loopEndBar]);

  const loopRangeRef = useRef(loopRangeSec);
  useEffect(() => {
    loopRangeRef.current = loopRangeSec;
  }, [loopRangeSec]);

  const expectedMidiSet = useMemo(() => {
    const s = new Set<number>();
    for (const n of activeNotes) {
      if (expectedNoteIds.has(n.id)) s.add(n.midi);
    }
    return s;
  }, [activeNotes, expectedNoteIds]);

  const resetPlaybackState = useCallback((startTime = 0) => {
    if (countdownTimerRef.current) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdownText(null);
    setIsPlaying(false);
    isPlayingRef.current = false;
    timeRef.current = startTime;
    setCurrentTime(startTime);
    hitIdsRef.current = new Set();
    missedIdsRef.current = new Set();
    triggeredBgIdsRef.current = new Set();
    triggeredListenIdsRef.current = new Set();
    lastBeatIdxRef.current = -1;
    lastFrameTsRef.current = null;
    setHitNoteIds(new Set());
    setMissedNoteIds(new Set());
    setExpectedNoteIds(new Set());
    setPlaybackNotes(new Set());
    setFeedbackNotes({});
    audioEngine.releaseAll();
  }, []);

  const loadSongFromBuffer = useCallback(
    (buffer: ArrayBuffer, title: string, fileKey?: string) => {
      const parsed = parseMidiArrayBuffer(buffer, title);
      setSong(parsed);
      const nonDrum = parsed.tracks.find((t) => !t.isDrum) ?? parsed.tracks[0];
      setActiveTrackIndex(nonDrum ? nonDrum.index : 0);
      setSelectedFilename(fileKey || title);
      setLoopStartBar(1);
      setLoopEndBar(Math.min(4, Math.max(2, parsed.barTimes.length - 1)));
      setPracticeResult(null);
      resetPlaybackState(0);
    },
    [resetPlaybackState]
  );

  const fetchMidiList = useCallback(async () => {
    try {
      const res = await fetch('/api/midi-list');
      if (!res.ok) return;
      const data = (await res.json()) as { files: MidiFileItem[] };
      setMidiFiles(data.files || []);
      if (data.files?.length > 0 && !songRef.current) {
        const first = data.files[0];
        const fileRes = await fetch(first.url);
        const buf = await fileRes.arrayBuffer();
        loadSongFromBuffer(buf, first.name, first.filename);
      }
    } catch {
      // ignore if static build without dev middleware
    }
  }, [loadSongFromBuffer]);

  useEffect(() => {
    fetchMidiList();
  }, [fetchMidiList]);

  const selectMidiFromLibrary = async (filename: string) => {
    const item = midiFiles.find((f) => f.filename === filename);
    if (!item) return;
    try {
      const res = await fetch(item.url);
      const buf = await res.arrayBuffer();
      loadSongFromBuffer(buf, item.name, item.filename);
    } catch (err) {
      console.error(err);
    }
  };

  // Handle user note press (Launchkey, PC keyboard, or mouse click)
  const flashFeedback = useCallback((midi: number, type: 'hit' | 'miss') => {
    setFeedbackNotes((prev) => ({ ...prev, [midi]: type }));
    window.setTimeout(() => {
      setFeedbackNotes((prev) => {
        if (prev[midi] !== type) return prev;
        const next = { ...prev };
        delete next[midi];
        return next;
      });
    }, 260);
  }, []);

  const handleUserNoteOn = useCallback(
    async (midi: number, rawVelocity = 100) => {
      await audioEngine.ensureStarted();
      const vel =
        velocityMode === 'fixed'
          ? 0.85
          : Math.min(1, Math.max(0.15, (rawVelocity / 127) * velocityBoost));

      audioEngine.noteOnUser(midi, vel);
      setActiveUserNotes((prev) => {
        const next = new Set(prev);
        next.add(midi);
        return next;
      });

      const curMode = modeRef.current;
      const curTime = timeRef.current;
      const notes = activeNotesRef.current;

      if (curMode === 'wait' && isPlayingRef.current) {
        // Find earliest unhit note(s) waiting at curTime
        const unhit = notes.filter((n) => !hitIdsRef.current.has(n.id));
        if (unhit.length > 0) {
          const nextTime = unhit[0].time;
          if (Math.abs(nextTime - curTime) <= 0.12 || curTime >= nextTime - 0.04) {
            const chord = unhit.filter((n) => Math.abs(n.time - nextTime) < 0.04);
            const match = chord.find((n) => n.midi === midi);
            if (match) {
              hitIdsRef.current.add(match.id);
              setHitNoteIds(new Set(hitIdsRef.current));
              flashFeedback(midi, 'hit');
            } else {
              flashFeedback(midi, 'miss');
            }
          }
        }
      } else if (curMode === 'play' && isPlayingRef.current) {
        const windowSec = 0.25;
        const candidate = notes.find(
          (n) =>
            !hitIdsRef.current.has(n.id) &&
            !missedIdsRef.current.has(n.id) &&
            n.midi === midi &&
            Math.abs(n.time - curTime) <= windowSec
        );
        if (candidate) {
          hitIdsRef.current.add(candidate.id);
          setHitNoteIds(new Set(hitIdsRef.current));
          flashFeedback(midi, 'hit');
        } else {
          flashFeedback(midi, 'miss');
        }
      }
    },
    [velocityMode, velocityBoost, flashFeedback]
  );

  const handleUserNoteOff = useCallback((midi: number) => {
    audioEngine.noteOffUser(midi);
    setActiveUserNotes((prev) => {
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });
  }, []);

  // Keep latest callbacks in refs for Web MIDI & PC keyboard listeners
  const noteOnRef = useRef(handleUserNoteOn);
  const noteOffRef = useRef(handleUserNoteOff);
  useEffect(() => {
    noteOnRef.current = handleUserNoteOn;
  }, [handleUserNoteOn]);
  useEffect(() => {
    noteOffRef.current = handleUserNoteOff;
  }, [handleUserNoteOff]);

  // Init Web MIDI
  useEffect(() => {
    webMidi
      .init({
        onNoteOn: (midi, vel) => noteOnRef.current(midi, vel),
        onNoteOff: (midi) => noteOffRef.current(midi),
        onDevicesChanged: (devices, selId) => {
          setMidiDevices(devices);
          setSelectedDeviceId(selId);
        },
      })
      .then((res) => {
        if (!res.supported && res.error) setMidiWarning(res.error);
      });
  }, []);

  // PC Keyboard fallback
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      const midi = PC_KEY_TO_MIDI[e.code];
      if (midi !== undefined) {
        noteOnRef.current(midi, 100);
      }
    };
    const up = (e: KeyboardEvent) => {
      const midi = PC_KEY_TO_MIDI[e.code];
      if (midi !== undefined) {
        noteOffRef.current(midi);
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // Audio settings sync
  useEffect(() => {
    audioEngine.setPreset(preset);
  }, [preset]);
  useEffect(() => {
    audioEngine.setUserVolume(userVolume);
  }, [userVolume]);
  useEffect(() => {
    audioEngine.setBgVolume(bgVolume);
  }, [bgVolume]);

  const finishSongWithResult = useCallback(() => {
    setIsPlaying(false);
    isPlayingRef.current = false;
    audioEngine.releaseAll();

    const s = songRef.current;
    const notes = activeNotesRef.current;
    if (!s || notes.length === 0 || modeRef.current === 'listen') return;

    const hits = hitIdsRef.current.size;
    const total = notes.length;
    const misses = Math.max(0, total - hits);
    const accuracy = Math.round((hits / total) * 100);

    // Find bars with misses
    const barMissSet = new Set<number>();
    for (const n of notes) {
      if (!hitIdsRef.current.has(n.id)) {
        const barIdx = s.barTimes.findIndex((bt, idx) => {
          const nextBt = s.barTimes[idx + 1] ?? Infinity;
          return n.time >= bt && n.time < nextBt;
        });
        if (barIdx >= 0) barMissSet.add(barIdx + 1);
      }
    }

    const result: PracticeResult = {
      songTitle: s.title,
      mode: modeRef.current,
      totalNotes: total,
      hits,
      misses,
      accuracy,
      weakBars: Array.from(barMissSet).sort((a, b) => a - b),
    };
    setPracticeResult(result);
    const key = selectedFilename || s.title;
    setScores(saveScore(key, result));
  }, [selectedFilename]);

  // Main animation & playback loop
  useEffect(() => {
    let rafId = 0;

    const tick = (ts: number) => {
      if (!isPlayingRef.current || !songRef.current) {
        lastFrameTsRef.current = null;
        return;
      }

      if (lastFrameTsRef.current === null) {
        lastFrameTsRef.current = ts;
      }
      const rawDt = Math.min(0.05, (ts - lastFrameTsRef.current) / 1000);
      lastFrameTsRef.current = ts;

      const s = songRef.current;
      const notes = activeNotesRef.current;
      const bg = bgNotesRef.current;
      const curMode = modeRef.current;
      let nextTime = timeRef.current + rawDt * speedRef.current;

      // Wait Mode check: stop right at earliest unhit note
      if (curMode === 'wait') {
        const unhit = notes.filter((n) => !hitIdsRef.current.has(n.id));
        if (unhit.length > 0) {
          const targetTime = unhit[0].time;
          if (nextTime >= targetTime) {
            nextTime = targetTime;
            const waitingChord = unhit.filter((n) => Math.abs(n.time - targetTime) < 0.04);
            setExpectedNoteIds(new Set(waitingChord.map((n) => n.id)));
          } else {
            setExpectedNoteIds(new Set());
          }
        } else {
          setExpectedNoteIds(new Set());
        }
      } else {
        setExpectedNoteIds(new Set());
      }

      // Trigger metronome if time actually moved
      if (metronomeRef.current && nextTime > timeRef.current) {
        const beatsPerBar = s.timeSignature[0] || 4;
        const bIdx = s.beatTimes.findIndex((bt) => bt >= timeRef.current && bt < nextTime);
        if (bIdx >= 0 && bIdx !== lastBeatIdxRef.current) {
          lastBeatIdxRef.current = bIdx;
          audioEngine.playMetronomeClick(bIdx % beatsPerBar === 0);
        }
      }

      // Trigger background tracks
      if (playBgRef.current && nextTime > timeRef.current) {
        for (const bn of bg) {
          if (
            bn.time >= timeRef.current - 0.02 &&
            bn.time <= nextTime &&
            !triggeredBgIdsRef.current.has(bn.id)
          ) {
            triggeredBgIdsRef.current.add(bn.id);
            audioEngine.playBgNoteDuration(bn.midi, bn.duration / speedRef.current, bn.velocity * 0.85);
          }
        }
      }

      // Listen mode: play active track automatically
      if (curMode === 'listen') {
        const activeOnKeys = new Set<number>();
        for (const n of notes) {
          if (
            n.time >= timeRef.current - 0.02 &&
            n.time <= nextTime &&
            !triggeredListenIdsRef.current.has(n.id)
          ) {
            triggeredListenIdsRef.current.add(n.id);
            audioEngine.playUserNoteDuration(n.midi, n.duration / speedRef.current, 0.8);
          }
          if (nextTime >= n.time && nextTime <= n.time + n.duration) {
            activeOnKeys.add(n.midi);
          }
        }
        setPlaybackNotes(activeOnKeys);
      }

      // Play Along mode: mark passed notes as missed if not hit
      if (curMode === 'play') {
        let changed = false;
        for (const n of notes) {
          if (
            n.time + 0.25 < nextTime &&
            !hitIdsRef.current.has(n.id) &&
            !missedIdsRef.current.has(n.id)
          ) {
            missedIdsRef.current.add(n.id);
            changed = true;
          }
        }
        if (changed) {
          setMissedNoteIds(new Set(missedIdsRef.current));
        }
      }

      // Loop A-B check
      const loop = loopRangeRef.current;
      if (loop && nextTime >= loop[1]) {
        const [loopStart] = loop;
        timeRef.current = loopStart;
        setCurrentTime(loopStart);
        // Reset notes inside/after loop so they can be played again
        hitIdsRef.current = new Set(
          notes.filter((n) => n.time < loopStart - 0.05).map((n) => n.id)
        );
        missedIdsRef.current = new Set();
        triggeredBgIdsRef.current = new Set(
          bg.filter((n) => n.time < loopStart - 0.05).map((n) => n.id)
        );
        triggeredListenIdsRef.current = new Set(
          notes.filter((n) => n.time < loopStart - 0.05).map((n) => n.id)
        );
        lastBeatIdxRef.current = -1;
        setHitNoteIds(new Set(hitIdsRef.current));
        setMissedNoteIds(new Set());
        rafId = requestAnimationFrame(tick);
        return;
      }

      timeRef.current = nextTime;
      setCurrentTime(nextTime);

      // End of song check
      if (nextTime >= s.duration + 0.6) {
        finishSongWithResult();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    if (isPlaying) {
      rafId = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, finishSongWithResult]);

  const startPlayback = async () => {
    await audioEngine.ensureStarted();
    if (!song) return;

    if (timeRef.current >= song.duration) {
      resetPlaybackState(loopRangeSec ? loopRangeSec[0] : 0);
    } else if (loopRangeSec && (timeRef.current < loopRangeSec[0] || timeRef.current >= loopRangeSec[1])) {
      resetPlaybackState(loopRangeSec[0]);
    }

    // Отсчёт 1-2-3-4 перед стартом в режиме «В потоке»
    if (mode === 'play' && !isPlaying) {
      const beatsPerBar = song.timeSignature[0] || 4;
      const beatMs = ((60 / song.bpm) / speed) * 1000;
      let count = 1;
      setCountdownText('1');
      audioEngine.playMetronomeClick(true);

      countdownTimerRef.current = window.setInterval(() => {
        count++;
        if (count <= beatsPerBar) {
          setCountdownText(String(count));
          audioEngine.playMetronomeClick(false);
        } else {
          if (countdownTimerRef.current) {
            window.clearInterval(countdownTimerRef.current);
            countdownTimerRef.current = null;
          }
          setCountdownText(null);
          lastFrameTsRef.current = null;
          setIsPlaying(true);
        }
      }, beatMs);
      return;
    }

    lastFrameTsRef.current = null;
    setIsPlaying(true);
  };

  const togglePlayPause = () => {
    if (countdownText) {
      if (countdownTimerRef.current) {
        window.clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      setCountdownText(null);
      return;
    }
    if (isPlaying) {
      setIsPlaying(false);
      audioEngine.releaseAll();
    } else {
      startPlayback();
    }
  };

  const handleFileInput = async (file: File) => {
    const buf = await file.arrayBuffer();
    const cleanName = file.name.replace(/\.(mid|midi)$/i, '').replace(/[_-]+/g, ' ');
    loadSongFromBuffer(buf, cleanName, file.name);
  };

  const currentBest = song ? scores[selectedFilename || song.title] : undefined;

  return (
    <div
      className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file && /\.(mid|midi)$/i.test(file.name)) {
          handleFileInput(file);
        }
      }}
    >
      {/* Верхняя панель: название, библиотека MIDI, устройство */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shadow-md shadow-indigo-600/30">
              <Music className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight leading-none text-white">
                Piano Jonny
              </h1>
              <span className="text-[11px] text-slate-400">Launchkey Mini 25</span>
            </div>
          </div>

          {/* Выбор файла из локальной папки midi/ */}
          <div className="flex items-center gap-1.5 ml-2">
            <div className="flex items-center bg-slate-800 border border-slate-700 rounded-lg px-2 py-1">
              <FolderOpen className="w-3.5 h-3.5 text-amber-400 mr-1.5 shrink-0" />
              <select
                value={selectedFilename}
                onChange={(e) => selectMidiFromLibrary(e.target.value)}
                className="bg-transparent text-xs text-slate-100 focus:outline-none max-w-[180px] sm:max-w-[240px] cursor-pointer"
              >
                {midiFiles.length === 0 && <option value="">Папка midi/ пуста</option>}
                {midiFiles.map((f) => (
                  <option key={f.filename} value={f.filename} className="bg-slate-900">
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={fetchMidiList}
              title="Обновить список из папки midi/"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <label
              title="Открыть свой .mid файл"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Загрузить .mid</span>
              <input
                type="file"
                accept=".mid,.midi"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileInput(f);
                }}
              />
            </label>
          </div>
        </div>

        {/* Статус MIDI-клавиатуры и прогресс */}
        <div className="flex items-center gap-2.5">
          {currentBest && (
            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
              <span>Рекорд: {currentBest.bestAccuracy}%</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1">
            <Keyboard
              className={`w-3.5 h-3.5 ${
                midiDevices.length > 0 ? 'text-emerald-400' : 'text-slate-400'
              }`}
            />
            {midiDevices.length > 0 ? (
              <select
                value={selectedDeviceId ?? ''}
                onChange={(e) => {
                  setSelectedDeviceId(e.target.value);
                  webMidi.selectDevice(e.target.value);
                }}
                className="bg-transparent text-xs text-emerald-300 focus:outline-none max-w-[160px] cursor-pointer"
              >
                {midiDevices.map((d) => (
                  <option key={d.id} value={d.id} className="bg-slate-900 text-slate-100">
                    {d.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs text-slate-400">
                {midiWarning ? 'Нет Web MIDI' : 'Тест: клавиши ПК / мышь'}
              </span>
            )}
          </div>

          <button
            onClick={() => setShowAudioPanel((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer transition-colors ${
              showAudioPanel
                ? 'bg-indigo-600 border-indigo-500 text-white'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Звук и Velocity</span>
          </button>
        </div>
      </header>

      {/* Панель управления тренировкой */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-slate-900/70 border-b border-slate-800 text-xs">
        {/* Транспорт + Режим */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={togglePlayPause}
            disabled={!song}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-semibold cursor-pointer transition-colors"
          >
            {isPlaying || countdownText ? (
              <>
                <Pause className="w-3.5 h-3.5" /> Пауза
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" /> Старт
              </>
            )}
          </button>

          <button
            onClick={() => resetPlaybackState(loopRangeSec ? loopRangeSec[0] : 0)}
            disabled={!song}
            title="В начало"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <div className="flex rounded-lg bg-slate-800 p-0.5 border border-slate-700">
            {(
              [
                ['listen', 'Прослушать'],
                ['wait', 'Ожидание'],
                ['play', 'В потоке'],
              ] as [PracticeMode, string][]
            ).map(([m, label]) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  resetPlaybackState(loopRangeSec ? loopRangeSec[0] : 0);
                }}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                  mode === m ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Выбор дорожки (Мелодия / Бас) */}
          {song && song.tracks.length > 0 && (
            <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1">
              <span className="text-slate-400">Партия:</span>
              <select
                value={activeTrackIndex}
                onChange={(e) => {
                  setActiveTrackIndex(Number(e.target.value));
                  resetPlaybackState(0);
                }}
                className="bg-transparent text-slate-100 font-medium focus:outline-none cursor-pointer"
              >
                {song.tracks.map((t) => (
                  <option key={t.index} value={t.index} className="bg-slate-900">
                    {t.name} ({t.noteCount} нот)
                  </option>
                ))}
              </select>
            </div>
          )}

          {song && song.tracks.length > 1 && (
            <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-300">
              <input
                type="checkbox"
                checked={playBackgroundTracks}
                onChange={(e) => setPlayBackgroundTracks(e.target.checked)}
                className="accent-indigo-500"
              />
              <span>Фон</span>
            </label>
          )}
        </div>

        {/* Скорость, Метроном, Петля A-B, Ноты До Ре Ми */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Темп:</span>
            <input
              type="range"
              min={0.25}
              max={1.5}
              step={0.05}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="w-20 accent-indigo-500 cursor-pointer"
            />
            <span className="w-9 text-right font-mono text-slate-200">
              {Math.round(speed * 100)}%
            </span>
          </div>

          {/* Петля по тактам */}
          <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-lg px-2 py-0.5">
            <button
              onClick={() => setLoopEnabled((v) => !v)}
              className={`flex items-center gap-1 py-0.5 px-1.5 rounded cursor-pointer ${
                loopEnabled ? 'text-indigo-400 font-semibold' : 'text-slate-400'
              }`}
              title="Зациклить фрагмент по тактам"
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>Петля</span>
            </button>
            <input
              type="number"
              min={1}
              max={Math.max(1, (song?.barTimes.length ?? 2) - 1)}
              value={loopStartBar}
              onChange={(e) => setLoopStartBar(Math.max(1, Number(e.target.value)))}
              className="w-10 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-center text-slate-200"
            />
            <span className="text-slate-500">–</span>
            <input
              type="number"
              min={1}
              max={Math.max(1, (song?.barTimes.length ?? 2) - 1)}
              value={loopEndBar}
              onChange={(e) => setLoopEndBar(Math.max(loopStartBar, Number(e.target.value)))}
              className="w-10 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-center text-slate-200"
            />
          </div>

          <button
            onClick={() => setMetronomeOn((v) => !v)}
            className={`px-2.5 py-1 rounded-lg border cursor-pointer transition-colors ${
              metronomeOn
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            Метроном {metronomeOn ? 'Вкл' : 'Выкл'}
          </button>

          <button
            onClick={() => setShowLabels((v) => !v)}
            className={`px-2.5 py-1 rounded-lg border cursor-pointer transition-colors ${
              showLabels
                ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            До Ре Ми
          </button>
        </div>
      </div>

      {/* Выдвижная панель звука и Velocity */}
      {showAudioPanel && (
        <div className="flex flex-wrap items-center gap-4 px-4 py-2.5 bg-slate-900/95 border-b border-slate-800 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Инструмент:</span>
            <div className="flex rounded-lg bg-slate-800 p-0.5 border border-slate-700">
              {(
                [
                  ['piano', 'Пианино'],
                  ['epiano', 'Электропиано'],
                  ['bass', 'Бас'],
                  ['synth', 'Синт'],
                ] as [InstrumentPreset, string][]
              ).map(([p, label]) => (
                <button
                  key={p}
                  onClick={() => setPreset(p)}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    preset === p ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Headphones className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-slate-400">Моя игра:</span>
            <input
              type="range"
              min={0}
              max={1.4}
              step={0.05}
              value={userVolume}
              onChange={(e) => setUserVolume(Number(e.target.value))}
              className="w-20 accent-sky-500 cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2">
            <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
            <span className="text-slate-400">Фон:</span>
            <input
              type="range"
              min={0}
              max={1.2}
              step={0.05}
              value={bgVolume}
              onChange={(e) => setBgVolume(Number(e.target.value))}
              className="w-20 accent-indigo-500 cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-400">Velocity (сила):</span>
            <select
              value={velocityMode}
              onChange={(e) => setVelocityMode(e.target.value as VelocityMode)}
              className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-slate-200 cursor-pointer"
            >
              <option value="fixed">Ровная (комфорт)</option>
              <option value="dynamic">Живая (от нажатия)</option>
            </select>
            {velocityMode === 'dynamic' && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400">Усиление:</span>
                <input
                  type="range"
                  min={0.6}
                  max={2.5}
                  step={0.1}
                  value={velocityBoost}
                  onChange={(e) => setVelocityBoost(Number(e.target.value))}
                  className="w-16 accent-amber-500 cursor-pointer"
                />
                <span className="font-mono text-amber-300">{velocityBoost.toFixed(1)}x</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Инфо-строка над водопадом: прогресс-бар и сдвиг октавы */}
      {song && (
        <div className="flex items-center justify-between gap-3 px-4 py-1 bg-slate-950 border-b border-slate-900 text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-slate-200">{song.title}</span>
            <span>{song.bpm} BPM</span>
            {octaveShift !== 0 && (
              <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">
                Сдвиг под 25 клавиш: {octaveShift > 0 ? `+${octaveShift}` : octaveShift} окт.
              </span>
            )}
            {foldedCount > 0 && (
              <span className="text-amber-400/90">
                ({foldedCount} нот умещено в 2 октавы)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 w-48 sm:w-64">
            <input
              type="range"
              min={0}
              max={song.duration}
              step={0.1}
              value={Math.min(currentTime, song.duration)}
              onChange={(e) => {
                const t = Number(e.target.value);
                resetPlaybackState(t);
              }}
              className="w-full accent-indigo-500 cursor-pointer h-1"
            />
            <span className="font-mono w-12 text-right">
              {Math.floor(currentTime)}с/{Math.ceil(song.duration)}с
            </span>
          </div>
        </div>
      )}

      {/* Водопад падающих нот */}
      <div className="relative flex-1 flex flex-col min-h-0">
        <FallingNotesCanvas
          notes={activeNotes}
          currentTime={currentTime}
          barTimes={song?.barTimes ?? []}
          loopRange={loopRangeSec}
          mode={mode}
          showLabels={showLabels}
          hitNoteIds={hitNoteIds}
          missedNoteIds={missedNoteIds}
          expectedNoteIds={expectedNoteIds}
        />

        {/* Отсчёт 1-2-3-4 */}
        {countdownText && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-slate-950/40">
            <div className="text-7xl font-black text-amber-400 drop-shadow-[0_0_25px_rgba(245,158,11,0.7)] animate-pulse">
              {countdownText}
            </div>
          </div>
        )}

        {/* Подсказка при перетаскивании файла */}
        {isDragging && (
          <div className="absolute inset-0 z-30 bg-indigo-950/80 border-2 border-dashed border-indigo-400 flex items-center justify-center">
            <div className="text-lg font-bold text-white">
              Отпусти .mid файл, чтобы загрузить его
            </div>
          </div>
        )}
      </div>

      {/* 25-клавишная клавиатура Launchkey Mini */}
      <PianoKeyboard25
        activeUserNotes={activeUserNotes}
        expectedNotes={expectedMidiSet}
        playbackNotes={playbackNotes}
        feedbackNotes={feedbackNotes}
        showLabels={showLabels}
        onPressKey={(m) => handleUserNoteOn(m, 100)}
        onReleaseKey={handleUserNoteOff}
      />

      {/* Модальное окно итогов */}
      <ResultModal
        result={practiceResult}
        bestScore={currentBest}
        onRetry={() => {
          setPracticeResult(null);
          resetPlaybackState(loopRangeSec ? loopRangeSec[0] : 0);
          startPlayback();
        }}
        onClose={() => setPracticeResult(null)}
      />
    </div>
  );
}
