import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Eye,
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
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audioEngine, PRESET_DEFAULT_PARAMS } from './audio/audioEngine';
import { FallingNotesCanvas } from './components/FallingNotesCanvas';
import {
  ccValueToParam,
  FreePlayPanel,
  normToParam,
  paramToNorm,
  PRESET_LABELS,
  PRESET_ORDER,
} from './components/FreePlayPanel';
import { PianoKeyboard25 } from './components/PianoKeyboard25';
import { ResultModal } from './components/ResultModal';
import { RotaryKnob } from './components/RotaryKnob';
import { webMidi, type MidiDeviceInfo } from './midi/webMidi';
import type {
  InstrumentPreset,
  LearnTargetKey,
  MidiCcMapping,
  MidiFileItem,
  MidiMonitorEvent,
  ParsedNote,
  ParsedSong,
  PracticeMode,
  PracticeResult,
  SongBestScore,
  SoundParamKey,
  SoundParams,
  TimingJudgement,
} from './types/music';
import { detectChord } from './utils/chords';
import { parseMidiArrayBuffer } from './utils/midiParser';
import {
  fitNotesTo25Keys,
  LAUNCHKEY_MAX_MIDI,
  LAUNCHKEY_MIN_MIDI,
  midiToRuName,
  PC_KEY_TO_MIDI,
} from './utils/notes';
import {
  getScaleInfo,
  getScalePreviewNotes,
  SCALE_OPTIONS,
  type ScaleOption,
} from './utils/scales';

const STORAGE_KEY = 'piano-jonny-scores-v2';
const CC_STORAGE_KEY = 'piano-jonny-cc-v2';

const DEFAULT_CC_MAPPING: MidiCcMapping = {
  cutoff: 21,
  resonance: 22,
  reverb: 23,
  release: 24,
  playToggle: 115,
};

const MODE_HINTS: Record<PracticeMode, string> = {
  listen: 'Прослушать — программа сама играет партию и подсвечивает клавиши, чтобы ты её запомнил.',
  wait: 'Ожидание — до старта подсвечены участвующие клавиши для разминки. После Старта ноты ждут нажатия.',
  play: 'В потоке (строгий) — играй в ритм! Учитываются попадания, тайминг, удержание ноты и промахи.',
  free: 'Свободная игра — верхний ряд пэдов переключает 8 звуков, нижний — 8 гамм с прослушиванием.',
};

const JUDGEMENT_STYLE: Record<TimingJudgement, { text: string; cls: string }> = {
  perfect: { text: 'Точно!', cls: 'text-emerald-400' },
  good: { text: 'Хорошо', cls: 'text-sky-400' },
  early: { text: 'Рано', cls: 'text-amber-300' },
  late: { text: 'Поздно', cls: 'text-amber-300' },
  short: { text: 'Коротко!', cls: 'text-yellow-400' },
  miss: { text: 'Мимо', cls: 'text-rose-400' },
};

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
    // ignore
  }
  return all;
}

function loadCcMapping(): MidiCcMapping {
  try {
    const raw = localStorage.getItem(CC_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CC_MAPPING };
    return { ...DEFAULT_CC_MAPPING, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CC_MAPPING };
  }
}

interface HeldTargetNote {
  noteId: string;
  expectedEnd: number;
  duration: number;
  pressedAt: number;
}

export default function App() {
  // MIDI devices & monitor
  const [midiDevices, setMidiDevices] = useState<MidiDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [midiWarning, setMidiWarning] = useState<string | null>(null);
  const [octaveWarning, setOctaveWarning] = useState<string | null>(null);
  const [midiMonitor, setMidiMonitor] = useState<MidiMonitorEvent | null>(null);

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
  const [keepKeyMapDuringPlay, setKeepKeyMapDuringPlay] = useState<boolean>(false);
  const [countdownText, setCountdownText] = useState<string | null>(null);

  // Loop A-B
  const [loopEnabled, setLoopEnabled] = useState<boolean>(false);
  const [loopStartBar, setLoopStartBar] = useState<number>(1);
  const [loopEndBar, setLoopEndBar] = useState<number>(4);

  // Launchkey hardware state
  const [freeOctaveOffset, setFreeOctaveOffset] = useState<number>(0);
  const [pitchBend, setPitchBend] = useState<number>(0);
  const [modWheel, setModWheel] = useState<number>(0);
  const [scaleId, setScaleId] = useState<string | null>('a_minor');
  const [previewNoteMidi, setPreviewNoteMidi] = useState<number | null>(null);

  const [freeMetroOn, setFreeMetroOn] = useState<boolean>(false);
  const [freeMetroBpm, setFreeMetroBpm] = useState<number>(96);

  // Audio, Presets, Sound Knobs & MIDI CC
  const [preset, setPreset] = useState<InstrumentPreset>('piano');
  const [autoPresetTag, setAutoPresetTag] = useState<boolean>(true);
  const [soundParams, setSoundParams] = useState<SoundParams>({ ...PRESET_DEFAULT_PARAMS.piano });
  const [userVolume, setUserVolume] = useState<number>(0.9);
  const [bgVolume, setBgVolume] = useState<number>(0.5);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showPcKeys, setShowPcKeys] = useState<boolean>(false);
  const pcKeysTouchedRef = useRef<boolean>(false);
  const [dismissRotateHint, setDismissRotateHint] = useState<boolean>(false);
  const [showAudioPanel, setShowAudioPanel] = useState<boolean>(false);

  const [ccMapping, setCcMapping] = useState<MidiCcMapping>(() => loadCcMapping());
  const [learningTarget, setLearningTarget] = useState<LearnTargetKey | null>(null);

  // Live visual state
  const [activeUserNotes, setActiveUserNotes] = useState<Set<number>>(new Set());
  const [playbackNotes, setPlaybackNotes] = useState<Set<number>>(new Set());
  const [feedbackNotes, setFeedbackNotes] = useState<Record<number, 'hit' | 'miss'>>({});
  const [hitNoteIds, setHitNoteIds] = useState<Set<string>>(new Set());
  const [shortHoldNoteIds, setShortHoldNoteIds] = useState<Set<string>>(new Set());
  const [missedNoteIds, setMissedNoteIds] = useState<Set<string>>(new Set());
  const [expectedNoteIds, setExpectedNoteIds] = useState<Set<string>>(new Set());

  // Live accuracy HUD
  const [liveAccuracy, setLiveAccuracy] = useState<number | null>(null);
  const [liveCombo, setLiveCombo] = useState<number>(0);
  const [liveWrongPresses, setLiveWrongPresses] = useState<number>(0);
  const [liveJudgement, setLiveJudgement] = useState<TimingJudgement | null>(null);

  // Results & Scores
  const [scores, setScores] = useState<Record<string, SongBestScore>>(() => loadScores());
  const [practiceResult, setPracticeResult] = useState<PracticeResult | null>(null);

  // Refs for real-time loops & race-condition protection
  const pressedMidiRef = useRef<Set<number>>(new Set());
  const isPlayingRef = useRef(isPlaying);
  const timeRef = useRef(currentTime);
  const speedRef = useRef(speed);
  const modeRef = useRef(mode);
  const metronomeRef = useRef(metronomeOn);
  const playBgRef = useRef(playBackgroundTracks);
  const soundParamsRef = useRef(soundParams);
  const ccMappingRef = useRef(ccMapping);
  const learningTargetRef = useRef(learningTarget);
  const freeOctaveRef = useRef(freeOctaveOffset);
  const freeMetroOnRef = useRef(freeMetroOn);
  const freeMetroBpmRef = useRef(freeMetroBpm);

  const hitIdsRef = useRef<Set<string>>(new Set());
  const skippedIdsRef = useRef<Set<string>>(new Set());
  const shortHoldIdsRef = useRef<Set<string>>(new Set());
  const missedIdsRef = useRef<Set<string>>(new Set());
  const noteScoreRef = useRef<Map<string, number>>(new Map());
  const heldTargetNotesRef = useRef<Map<number, HeldTargetNote>>(new Map());
  const wrongPressesRef = useRef<number>(0);
  const timingErrorsMsRef = useRef<number[]>([]);
  const comboRef = useRef<number>(0);
  const maxComboRef = useRef<number>(0);

  const triggeredBgIdsRef = useRef<Set<string>>(new Set());
  const triggeredListenIdsRef = useRef<Set<string>>(new Set());
  const lastBeatIdxRef = useRef<number>(-1);
  const lastFrameTsRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const judgementTimerRef = useRef<number | null>(null);
  const octaveTimerRef = useRef<number | null>(null);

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
    playBgRef.current = playBackgroundTracks;
  }, [playBackgroundTracks]);
  useEffect(() => {
    soundParamsRef.current = soundParams;
  }, [soundParams]);
  useEffect(() => {
    ccMappingRef.current = ccMapping;
  }, [ccMapping]);
  useEffect(() => {
    learningTargetRef.current = learningTarget;
  }, [learningTarget]);
  useEffect(() => {
    freeOctaveRef.current = freeOctaveOffset;
  }, [freeOctaveOffset]);
  useEffect(() => {
    freeMetroOnRef.current = freeMetroOn;
  }, [freeMetroOn]);
  useEffect(() => {
    freeMetroBpmRef.current = freeMetroBpm;
  }, [freeMetroBpm]);

  const { activeNotes, octaveShift, bgNotes, songUsedMidis, songFirstMidis } = useMemo(() => {
    if (!song) {
      return {
        activeNotes: [] as ParsedNote[],
        octaveShift: 0,
        bgNotes: [] as ParsedNote[],
        songUsedMidis: new Set<number>(),
        songFirstMidis: new Set<number>(),
      };
    }
    const activeTrack = song.tracks.find((t) => t.index === activeTrackIndex) ?? song.tracks[0];
    const fitted = activeTrack
      ? fitNotesTo25Keys(activeTrack.notes)
      : { fittedNotes: [], octaveShift: 0, foldedCount: 0 };

    const used = new Set<number>();
    for (const n of fitted.fittedNotes) used.add(n.midi);

    const first = new Set<number>();
    if (fitted.fittedNotes.length > 0) {
      const firstTime = fitted.fittedNotes[0].time;
      for (const n of fitted.fittedNotes) {
        if (Math.abs(n.time - firstTime) < 0.04) first.add(n.midi);
      }
    }

    const bg = song.tracks
      .filter((t) => t.index !== activeTrack?.index && !t.isDrum)
      .flatMap((t) => t.notes)
      .sort((a, b) => a.time - b.time);

    return {
      activeNotes: fitted.fittedNotes,
      octaveShift: fitted.octaveShift,
      bgNotes: bg,
      songUsedMidis: used,
      songFirstMidis: first,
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

  const detectedChord = useMemo(() => detectChord(activeUserNotes), [activeUserNotes]);

  const applyPreset = useCallback((nextPreset: InstrumentPreset, isAuto = false) => {
    setPreset(nextPreset);
    setAutoPresetTag(isAuto);
    const defaults = audioEngine.setPreset(nextPreset, true);
    setSoundParams(defaults);
    soundParamsRef.current = defaults;
    pressedMidiRef.current.clear();
    setActiveUserNotes(new Set());
  }, []);

  const updateSoundParam = useCallback((key: SoundParamKey, value: number) => {
    setSoundParams((prev) => {
      const next = { ...prev, [key]: value };
      soundParamsRef.current = next;
      audioEngine.applySoundParams(next);
      return next;
    });
  }, []);

  const resetSingleParam = useCallback(
    (key: SoundParamKey) => {
      const def = PRESET_DEFAULT_PARAMS[preset][key];
      updateSoundParam(key, def);
    },
    [preset, updateSoundParam]
  );

  const resetSoundParams = useCallback(() => {
    const defaults = { ...PRESET_DEFAULT_PARAMS[preset] };
    setSoundParams(defaults);
    soundParamsRef.current = defaults;
    audioEngine.applySoundParams(defaults);
  }, [preset]);

  const handlePitchBendChange = useCallback((val: number) => {
    setPitchBend(val);
    audioEngine.setPitchBend(val);
  }, []);

  const handleModWheelChange = useCallback((val: number) => {
    setModWheel(val);
    audioEngine.setModWheel(val);
  }, []);

  // Выбор гаммы на нижнем ряду пэдов + короткое прослушивание
  const handleSelectScale = useCallback((scale: ScaleOption | null, playAudio = true) => {
    if (!scale) {
      setScaleId(null);
      audioEngine.stopScalePreview();
      setPreviewNoteMidi(null);
      return;
    }
    setScaleId(scale.id);
    if (playAudio) {
      const shift = freeOctaveRef.current * 12;
      const notes = getScalePreviewNotes(scale).map((m) => m + shift);
      audioEngine.playScalePreview(notes, (activeMidi) => {
        setPreviewNoteMidi(activeMidi);
      });
    }
  }, []);

  const handlePreviewCurrentScale = useCallback(() => {
    const { option } = getScaleInfo(scaleId);
    if (!option) return;
    const shift = freeOctaveRef.current * 12;
    const notes = getScalePreviewNotes(option).map((m) => m + shift);
    audioEngine.playScalePreview(notes, (activeMidi) => {
      setPreviewNoteMidi(activeMidi);
    });
  }, [scaleId]);

  // Обработка 16 физических пэдов Launchkey Mini MK3 (Ch 10):
  // Пэды 0..7 (верхний ряд) → 8 тембров, Пэды 8..15 (нижний ряд) → 8 гамм
  const handlePhysicalPadPress = useCallback(
    (padIdx: number) => {
      if (padIdx >= 0 && padIdx < 8) {
        const nextPreset = PRESET_ORDER[padIdx];
        if (nextPreset) {
          applyPreset(nextPreset, false);
        }
      } else if (padIdx >= 8 && padIdx < 16) {
        const sc = SCALE_OPTIONS[padIdx - 8];
        if (sc) {
          handleSelectScale(sc, true);
        }
      }
    },
    [applyPreset, handleSelectScale]
  );

  // Лёгкий метроном для Свободной игры
  const toggleFreeMetro = useCallback(async () => {
    if (freeMetroOnRef.current) {
      audioEngine.stopFreeMetronome();
      setFreeMetroOn(false);
      freeMetroOnRef.current = false;
    } else {
      setFreeMetroOn(true);
      freeMetroOnRef.current = true;
      await audioEngine.startFreeMetronome(freeMetroBpmRef.current);
    }
  }, []);

  const handleChangeFreeMetroBpm = useCallback(async (nextBpm: number) => {
    setFreeMetroBpm(nextBpm);
    freeMetroBpmRef.current = nextBpm;
    if (freeMetroOnRef.current) {
      await audioEngine.startFreeMetronome(nextBpm);
    }
  }, []);

  const releaseAllUserNotes = useCallback(() => {
    pressedMidiRef.current.clear();
    heldTargetNotesRef.current.clear();
    setActiveUserNotes(new Set());
    setPreviewNoteMidi(null);
    audioEngine.releaseAll();
  }, []);

  const computeLiveAccuracy = useCallback((): number | null => {
    const evaluated = hitIdsRef.current.size + missedIdsRef.current.size;
    const wrong = wrongPressesRef.current;
    if (evaluated === 0 && wrong === 0) return null;

    let creditSum = 0;
    noteScoreRef.current.forEach((v) => {
      creditSum += v;
    });

    const denom = evaluated + wrong * (modeRef.current === 'wait' ? 1.0 : 0.75);
    if (denom <= 0) return 100;
    return Math.max(0, Math.min(100, Math.round((creditSum / denom) * 100)));
  }, []);

  const showJudgement = useCallback((j: TimingJudgement) => {
    setLiveJudgement(j);
    if (judgementTimerRef.current) {
      window.clearTimeout(judgementTimerRef.current);
    }
    judgementTimerRef.current = window.setTimeout(() => {
      setLiveJudgement(null);
    }, 650);
  }, []);

  const resetPlaybackState = useCallback(
    (startTime = 0, notesOverride?: ParsedNote[], bgOverride?: ParsedNote[]) => {
      if (countdownTimerRef.current) {
        window.clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      setCountdownText(null);
      setIsPlaying(false);
      isPlayingRef.current = false;
      timeRef.current = startTime;
      setCurrentTime(startTime);

      const notesList = notesOverride ?? activeNotesRef.current;
      const bgList = bgOverride ?? bgNotesRef.current;

      const skipped = new Set<string>();
      const trigBg = new Set<string>();
      const trigListen = new Set<string>();
      if (startTime > 0.05) {
        for (const n of notesList) {
          if (n.time < startTime - 0.05) {
            skipped.add(n.id);
            trigListen.add(n.id);
          }
        }
        for (const bn of bgList) {
          if (bn.time < startTime - 0.05) {
            trigBg.add(bn.id);
          }
        }
      }

      hitIdsRef.current = new Set();
      skippedIdsRef.current = skipped;
      shortHoldIdsRef.current = new Set();
      missedIdsRef.current = new Set();
      noteScoreRef.current = new Map();
      heldTargetNotesRef.current = new Map();
      wrongPressesRef.current = 0;
      timingErrorsMsRef.current = [];
      comboRef.current = 0;
      maxComboRef.current = 0;

      triggeredBgIdsRef.current = trigBg;
      triggeredListenIdsRef.current = trigListen;
      lastBeatIdxRef.current = -1;
      lastFrameTsRef.current = null;

      setHitNoteIds(new Set());
      setShortHoldNoteIds(new Set());
      setMissedNoteIds(new Set());
      setExpectedNoteIds(new Set());
      setPlaybackNotes(new Set());
      setFeedbackNotes({});
      setLiveAccuracy(null);
      setLiveCombo(0);
      setLiveWrongPresses(0);
      setLiveJudgement(null);

      audioEngine.releaseAll();
    },
    []
  );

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

      if (nonDrum) {
        applyPreset(nonDrum.recommendedPreset, true);
      }

      resetPlaybackState(0, [], []);
    },
    [applyPreset, resetPlaybackState]
  );

  const fetchMidiList = useCallback(async () => {
    try {
      const res = await fetch('./midi-list.json');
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
      // ignore
    }
  }, [loadSongFromBuffer]);

  useEffect(() => {
    fetchMidiList();
  }, [fetchMidiList]);

  const selectMidiFromLibrary = useCallback(
    async (filename: string) => {
      const item = midiFiles.find((f) => f.filename === filename);
      if (!item) return;
      try {
        const res = await fetch(item.url);
        const buf = await res.arrayBuffer();
        loadSongFromBuffer(buf, item.name, item.filename);
      } catch (err) {
        console.error(err);
      }
    },
    [midiFiles, loadSongFromBuffer]
  );

  // Переход из Свободной игры сразу к отработке выбранной гаммы в режиме «Ожидание»
  const handlePracticeScaleInWaitMode = useCallback(
    async (scale: ScaleOption) => {
      if (freeMetroOnRef.current) {
        audioEngine.stopFreeMetronome();
        setFreeMetroOn(false);
        freeMetroOnRef.current = false;
      }
      audioEngine.stopScalePreview();
      setPreviewNoteMidi(null);
      if (scale.midiFilename) {
        await selectMidiFromLibrary(scale.midiFilename);
      }
      setMode('wait');
    },
    [selectMidiFromLibrary]
  );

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
    async (midi: number) => {
      pressedMidiRef.current.add(midi);
      setActiveUserNotes(new Set(pressedMidiRef.current));

      if (modeRef.current === 'free') {
        const curMin = LAUNCHKEY_MIN_MIDI + freeOctaveRef.current * 12;
        const curMax = curMin + 24;
        if (midi < curMin || midi > curMax) {
          let nextOct = freeOctaveRef.current;
          while (midi < LAUNCHKEY_MIN_MIDI + nextOct * 12 && nextOct > -2) nextOct--;
          while (midi > LAUNCHKEY_MIN_MIDI + nextOct * 12 + 24 && nextOct < 2) nextOct++;
          setFreeOctaveOffset(nextOct);
          freeOctaveRef.current = nextOct;
        }
        setOctaveWarning(null);
      } else {
        if (midi < LAUNCHKEY_MIN_MIDI || midi > LAUNCHKEY_MAX_MIDI) {
          const noteName = midiToRuName(midi, true);
          setOctaveWarning(
            `Нажата нота ${noteName} вне диапазона До3–До5 — верни кнопки Octave на Launchkey в центр.`
          );
          if (octaveTimerRef.current) window.clearTimeout(octaveTimerRef.current);
          octaveTimerRef.current = window.setTimeout(() => setOctaveWarning(null), 4500);
        } else {
          setOctaveWarning(null);
        }
      }

      await audioEngine.ensureStarted();

      if (!pressedMidiRef.current.has(midi)) {
        return;
      }

      audioEngine.noteOnUser(midi);

      const curMode = modeRef.current;
      const curTime = timeRef.current;
      const notes = activeNotesRef.current;

      if (curMode === 'wait' && isPlayingRef.current) {
        const unhit = notes.filter(
          (n) => !hitIdsRef.current.has(n.id) && !skippedIdsRef.current.has(n.id)
        );
        if (unhit.length > 0) {
          const nextTime = unhit[0].time;
          if (Math.abs(nextTime - curTime) <= 0.14 || curTime >= nextTime - 0.04) {
            const chord = unhit.filter((n) => Math.abs(n.time - nextTime) < 0.04);
            const match = chord.find((n) => n.midi === midi);
            if (match) {
              hitIdsRef.current.add(match.id);
              noteScoreRef.current.set(match.id, 1.0);
              setHitNoteIds(new Set(hitIdsRef.current));
              comboRef.current += 1;
              maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
              setLiveCombo(comboRef.current);
              flashFeedback(midi, 'hit');
              showJudgement('perfect');
            } else {
              wrongPressesRef.current += 1;
              setLiveWrongPresses(wrongPressesRef.current);
              comboRef.current = 0;
              setLiveCombo(0);
              flashFeedback(midi, 'miss');
              showJudgement('miss');
            }
            setLiveAccuracy(computeLiveAccuracy());
          }
        }
      } else if (curMode === 'play' && isPlayingRef.current) {
        const windowSec = 0.26;
        const candidate = notes.find(
          (n) =>
            !hitIdsRef.current.has(n.id) &&
            !missedIdsRef.current.has(n.id) &&
            !skippedIdsRef.current.has(n.id) &&
            n.midi === midi &&
            Math.abs(n.time - curTime) <= windowSec
        );
        if (candidate) {
          const diffRealMs = ((curTime - candidate.time) * 1000) / speedRef.current;
          const absMs = Math.abs(diffRealMs);
          timingErrorsMsRef.current.push(absMs);

          let credit = 1.0;
          let judgement: TimingJudgement = 'perfect';
          if (absMs <= 85) {
            credit = 1.0;
            judgement = 'perfect';
          } else if (absMs <= 165) {
            credit = 0.9;
            judgement = 'good';
          } else {
            credit = 0.75;
            judgement = diffRealMs < 0 ? 'early' : 'late';
          }

          hitIdsRef.current.add(candidate.id);
          noteScoreRef.current.set(candidate.id, credit);
          setHitNoteIds(new Set(hitIdsRef.current));

          if (candidate.duration >= 0.28) {
            heldTargetNotesRef.current.set(midi, {
              noteId: candidate.id,
              expectedEnd: candidate.time + candidate.duration,
              duration: candidate.duration,
              pressedAt: curTime,
            });
          }

          comboRef.current += 1;
          maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
          setLiveCombo(comboRef.current);
          flashFeedback(midi, 'hit');
          showJudgement(judgement);
        } else {
          wrongPressesRef.current += 1;
          setLiveWrongPresses(wrongPressesRef.current);
          comboRef.current = 0;
          setLiveCombo(0);
          flashFeedback(midi, 'miss');
          showJudgement('miss');
        }
        setLiveAccuracy(computeLiveAccuracy());
      }
    },
    [computeLiveAccuracy, flashFeedback, showJudgement]
  );

  const handleUserNoteOff = useCallback(
    (midi: number) => {
      pressedMidiRef.current.delete(midi);
      audioEngine.noteOffUser(midi);
      setActiveUserNotes(new Set(pressedMidiRef.current));

      if (modeRef.current === 'play' && isPlayingRef.current) {
        const held = heldTargetNotesRef.current.get(midi);
        if (held) {
          heldTargetNotesRef.current.delete(midi);
          const curTime = timeRef.current;
          const heldDuration = Math.max(0, curTime - held.pressedAt);
          const minRequired = held.duration * 0.55;

          if (curTime < held.expectedEnd - 0.12 && heldDuration < minRequired) {
            shortHoldIdsRef.current.add(held.noteId);
            setShortHoldNoteIds(new Set(shortHoldIdsRef.current));
            const prevScore = noteScoreRef.current.get(held.noteId) ?? 1.0;
            noteScoreRef.current.set(held.noteId, Math.max(0.45, prevScore * 0.6));
            showJudgement('short');
            setLiveAccuracy(computeLiveAccuracy());
          }
        }
      }
    },
    [computeLiveAccuracy, showJudgement]
  );

  const startPlayback = useCallback(async () => {
    await audioEngine.ensureStarted();
    const s = songRef.current;
    if (!s || modeRef.current === 'free') return;

    const loop = loopRangeRef.current;
    if (timeRef.current >= s.duration) {
      resetPlaybackState(loop ? loop[0] : 0);
    } else if (loop && (timeRef.current < loop[0] || timeRef.current >= loop[1])) {
      resetPlaybackState(loop[0]);
    }

    if (modeRef.current === 'play' && !isPlayingRef.current) {
      const beatsPerBar = s.timeSignature[0] || 4;
      const beatMs = (60 / s.bpm / speedRef.current) * 1000;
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
  }, [resetPlaybackState]);

  const togglePlayPause = useCallback(() => {
    if (modeRef.current === 'free') {
      toggleFreeMetro();
      return;
    }
    if (countdownTimerRef.current) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
      setCountdownText(null);
      return;
    }
    if (isPlayingRef.current) {
      setIsPlaying(false);
      audioEngine.releaseAll();
    } else {
      startPlayback();
    }
  }, [startPlayback, toggleFreeMetro]);

  const togglePlayRef = useRef(togglePlayPause);
  useEffect(() => {
    togglePlayRef.current = togglePlayPause;
  }, [togglePlayPause]);

  const handleMidiCc = useCallback(
    (cc: number, value: number) => {
      const learning = learningTargetRef.current;
      if (learning) {
        const nextMap: MidiCcMapping = { ...ccMappingRef.current, [learning]: cc };
        setCcMapping(nextMap);
        ccMappingRef.current = nextMap;
        try {
          localStorage.setItem(CC_STORAGE_KEY, JSON.stringify(nextMap));
        } catch {
          // ignore
        }
        setLearningTarget(null);
        learningTargetRef.current = null;
        if (learning !== 'playToggle') {
          updateSoundParam(learning, ccValueToParam(learning, value));
        }
        return;
      }

      if (cc === ccMappingRef.current.playToggle && value > 0) {
        togglePlayRef.current();
        return;
      }

      const paramKeys: SoundParamKey[] = ['cutoff', 'resonance', 'reverb', 'release'];
      for (const paramKey of paramKeys) {
        if (ccMappingRef.current[paramKey] === cc) {
          updateSoundParam(paramKey, ccValueToParam(paramKey, value));
        }
      }
    },
    [updateSoundParam]
  );

  // Latest callbacks in refs
  const noteOnRef = useRef(handleUserNoteOn);
  const noteOffRef = useRef(handleUserNoteOff);
  const padPressRef = useRef(handlePhysicalPadPress);
  const ccRef = useRef(handleMidiCc);
  const pitchRef = useRef(handlePitchBendChange);
  const modRef = useRef(handleModWheelChange);
  const releaseAllRef = useRef(releaseAllUserNotes);
  useEffect(() => {
    noteOnRef.current = handleUserNoteOn;
  }, [handleUserNoteOn]);
  useEffect(() => {
    noteOffRef.current = handleUserNoteOff;
  }, [handleUserNoteOff]);
  useEffect(() => {
    padPressRef.current = handlePhysicalPadPress;
  }, [handlePhysicalPadPress]);
  useEffect(() => {
    ccRef.current = handleMidiCc;
  }, [handleMidiCc]);
  useEffect(() => {
    pitchRef.current = handlePitchBendChange;
  }, [handlePitchBendChange]);
  useEffect(() => {
    modRef.current = handleModWheelChange;
  }, [handleModWheelChange]);
  useEffect(() => {
    releaseAllRef.current = releaseAllUserNotes;
  }, [releaseAllUserNotes]);

  // Init Web MIDI
  useEffect(() => {
    webMidi
      .init({
        onNoteOn: (midi) => noteOnRef.current(midi),
        onNoteOff: (midi) => noteOffRef.current(midi),
        onPadPress: (padIdx) => padPressRef.current(padIdx),
        onControlChange: (cc, val) => ccRef.current(cc, val),
        onPitchBend: (norm) => pitchRef.current(norm),
        onModWheel: (norm) => modRef.current(norm),
        onAllNotesOff: () => releaseAllRef.current(),
        onRawMessage: (text) => setMidiMonitor({ text, ts: Date.now() }),
        onDevicesChanged: (devices, selId) => {
          setMidiDevices(devices);
          setSelectedDeviceId(selId);
          if (!pcKeysTouchedRef.current) {
            setShowPcKeys(devices.length === 0);
          }
        },
      })
      .then((res) => {
        if (!res.supported && res.error) {
          setMidiWarning(res.error);
          setShowPcKeys(true);
        }
      });
  }, []);

  useEffect(() => {
    const onBlur = () => releaseAllRef.current();
    const onVis = () => {
      if (document.hidden) releaseAllRef.current();
    };
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  useEffect(() => {
    audioEngine.setUserVolume(userVolume);
  }, [userVolume]);
  useEffect(() => {
    audioEngine.setBgVolume(bgVolume);
  }, [bgVolume]);

  const finishSongWithResult = useCallback(() => {
    setIsPlaying(false);
    isPlayingRef.current = false;
    heldTargetNotesRef.current.clear();
    audioEngine.releaseAll();

    const s = songRef.current;
    const notes = activeNotesRef.current;
    if (!s || notes.length === 0 || modeRef.current === 'listen' || modeRef.current === 'free') {
      return;
    }

    const playableNotes = notes.filter((n) => !skippedIdsRef.current.has(n.id));
    const total = Math.max(1, playableNotes.length);
    const hits = hitIdsRef.current.size;
    const misses = Math.max(0, total - hits);
    const wrongPresses = wrongPressesRef.current;
    const shortHolds = shortHoldIdsRef.current.size;

    let creditSum = 0;
    noteScoreRef.current.forEach((v) => {
      creditSum += v;
    });
    const denom = total + wrongPresses * (modeRef.current === 'wait' ? 1.0 : 0.75);
    const accuracy = Math.max(0, Math.min(100, Math.round((creditSum / denom) * 100)));

    const timings = timingErrorsMsRef.current;
    const avgTimingMs =
      timings.length > 0
        ? Math.round(timings.reduce((a, b) => a + b, 0) / timings.length)
        : null;

    const barMissSet = new Set<number>();
    for (const n of playableNotes) {
      if (!hitIdsRef.current.has(n.id) || shortHoldIdsRef.current.has(n.id)) {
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
      wrongPresses,
      shortHolds,
      avgTimingMs,
      maxCombo: maxComboRef.current,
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
      if (!isPlayingRef.current || !songRef.current || modeRef.current === 'free') {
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

      if (curMode === 'wait') {
        const unhit = notes.filter(
          (n) => !hitIdsRef.current.has(n.id) && !skippedIdsRef.current.has(n.id)
        );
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

      if (metronomeRef.current && nextTime > timeRef.current) {
        const beatsPerBar = s.timeSignature[0] || 4;
        const bIdx = s.beatTimes.findIndex((bt) => bt >= timeRef.current && bt < nextTime);
        if (bIdx >= 0 && bIdx !== lastBeatIdxRef.current) {
          lastBeatIdxRef.current = bIdx;
          audioEngine.playMetronomeClick(bIdx % beatsPerBar === 0);
        }
      }

      if (playBgRef.current && nextTime > timeRef.current) {
        for (const bn of bg) {
          if (
            bn.time >= timeRef.current - 0.02 &&
            bn.time <= nextTime &&
            !triggeredBgIdsRef.current.has(bn.id)
          ) {
            triggeredBgIdsRef.current.add(bn.id);
            audioEngine.playBgNoteDuration(bn.midi, bn.duration / speedRef.current);
          }
        }
      }

      if (curMode === 'listen') {
        const activeOnKeys = new Set<number>();
        for (const n of notes) {
          if (
            n.time >= timeRef.current - 0.02 &&
            n.time <= nextTime &&
            !triggeredListenIdsRef.current.has(n.id)
          ) {
            triggeredListenIdsRef.current.add(n.id);
            audioEngine.playUserNoteDuration(n.midi, n.duration / speedRef.current);
          }
          if (nextTime >= n.time && nextTime <= n.time + n.duration) {
            activeOnKeys.add(n.midi);
          }
        }
        setPlaybackNotes(activeOnKeys);
      }

      if (curMode === 'play') {
        let changed = false;
        for (const n of notes) {
          if (
            n.time + 0.26 < nextTime &&
            !hitIdsRef.current.has(n.id) &&
            !missedIdsRef.current.has(n.id) &&
            !skippedIdsRef.current.has(n.id)
          ) {
            missedIdsRef.current.add(n.id);
            comboRef.current = 0;
            changed = true;
          }
        }
        heldTargetNotesRef.current.forEach((held, midiKey) => {
          if (nextTime >= held.expectedEnd - 0.05) {
            heldTargetNotesRef.current.delete(midiKey);
          }
        });

        if (changed) {
          setMissedNoteIds(new Set(missedIdsRef.current));
          setLiveCombo(0);
          setLiveAccuracy(computeLiveAccuracy());
        }
      }

      const loop = loopRangeRef.current;
      if (loop && nextTime >= loop[1]) {
        const [loopStart] = loop;
        timeRef.current = loopStart;
        setCurrentTime(loopStart);
        skippedIdsRef.current = new Set(
          notes.filter((n) => n.time < loopStart - 0.05).map((n) => n.id)
        );
        hitIdsRef.current = new Set();
        shortHoldIdsRef.current = new Set();
        missedIdsRef.current = new Set();
        noteScoreRef.current = new Map();
        heldTargetNotesRef.current.clear();
        wrongPressesRef.current = 0;
        triggeredBgIdsRef.current = new Set(
          bg.filter((n) => n.time < loopStart - 0.05).map((n) => n.id)
        );
        triggeredListenIdsRef.current = new Set(
          notes.filter((n) => n.time < loopStart - 0.05).map((n) => n.id)
        );
        lastBeatIdxRef.current = -1;
        setHitNoteIds(new Set());
        setShortHoldNoteIds(new Set());
        setMissedNoteIds(new Set());
        setLiveWrongPresses(0);
        setLiveAccuracy(null);
        rafId = requestAnimationFrame(tick);
        return;
      }

      timeRef.current = nextTime;
      setCurrentTime(nextTime);

      if (nextTime >= s.duration + 0.6) {
        finishSongWithResult();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    if (isPlaying && mode !== 'free') {
      rafId = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, mode, finishSongWithResult, computeLiveAccuracy]);

  // PC Keyboard fallback + Space + Escape
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (
        e.repeat ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayRef.current();
        return;
      }
      if (e.code === 'Escape') {
        releaseAllRef.current();
        return;
      }
      const baseMidi = PC_KEY_TO_MIDI[e.code];
      if (baseMidi !== undefined) {
        const octShift = modeRef.current === 'free' ? freeOctaveRef.current * 12 : 0;
        noteOnRef.current(baseMidi + octShift);
      }
    };
    const up = (e: KeyboardEvent) => {
      const baseMidi = PC_KEY_TO_MIDI[e.code];
      if (baseMidi !== undefined) {
        const octShift = modeRef.current === 'free' ? freeOctaveRef.current * 12 : 0;
        noteOffRef.current(baseMidi + octShift);
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const handleFileInput = async (file: File) => {
    const buf = await file.arrayBuffer();
    const cleanName = file.name.replace(/\.(mid|midi)$/i, '').replace(/[_-]+/g, ' ');
    loadSongFromBuffer(buf, cleanName, file.name);
  };

  const currentBest = song ? scores[selectedFilename || song.title] : undefined;
  const activeOctaveOffset = mode === 'free' ? freeOctaveOffset : 0;
  const showSongKeyMap =
    mode !== 'free' && ((!isPlaying && currentTime < 0.05) || keepKeyMapDuringPlay);

  return (
    <div
      className="h-screen w-screen flex flex-col bg-[#0a0a0c] text-neutral-100 overflow-hidden"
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
      {/* Верхняя аппаратная панель */}
      <header className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2 bg-[#111114] border-b border-[#24242b]">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-md bg-[#1a1a20] border border-emerald-500/50 flex items-center justify-center shadow-[0_0_12px_rgba(34,197,94,0.2)]">
              <Music className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-sm font-black tracking-wider uppercase leading-none text-white">
                Piano Jonny
              </h1>
              <span className="text-[10px] font-mono text-neutral-400">LAUNCHKEY MINI MK3</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 ml-1">
            <div className="flex items-center bg-[#18181d] border border-[#2c2c35] rounded-md px-2 py-1">
              <FolderOpen className="w-3.5 h-3.5 text-emerald-400 mr-1.5 shrink-0" />
              <select
                value={selectedFilename}
                onChange={(e) => selectMidiFromLibrary(e.target.value)}
                className="bg-transparent text-xs text-neutral-100 focus:outline-none max-w-[160px] sm:max-w-[240px] cursor-pointer"
              >
                {midiFiles.length === 0 && <option value="">Папка midi/ пуста</option>}
                {midiFiles.map((f) => (
                  <option key={f.filename} value={f.filename} className="bg-[#121216]">
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={fetchMidiList}
              title="Обновить список из папки midi/"
              className="p-1.5 rounded-md bg-[#18181d] hover:bg-[#23232b] border border-[#2c2c35] text-neutral-300 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <label
              title="Открыть свой .mid файл"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#18181d] hover:bg-[#23232b] border border-[#2c2c35] text-xs text-neutral-200 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-neutral-300" />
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

        <div className="flex items-center gap-2">
          {currentBest && mode !== 'free' && (
            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/35 text-xs text-emerald-400 font-mono">
              <span>Рекорд: {currentBest.bestAccuracy}%</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 bg-[#18181d] border border-[#2c2c35] rounded-md px-2.5 py-1">
            <Keyboard
              className={`w-3.5 h-3.5 ${
                midiDevices.length > 0 ? 'text-emerald-400' : 'text-neutral-500'
              }`}
            />
            {midiDevices.length > 0 ? (
              <select
                value={selectedDeviceId ?? ''}
                onChange={(e) => {
                  setSelectedDeviceId(e.target.value);
                  webMidi.selectDevice(e.target.value);
                }}
                className="bg-transparent text-xs text-emerald-400 focus:outline-none max-w-[165px] cursor-pointer"
              >
                {midiDevices.map((d) => (
                  <option key={d.id} value={d.id} className="bg-[#121216] text-neutral-100">
                    {d.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs text-neutral-400">
                {midiWarning ? 'Нет Web MIDI' : 'Тест: клавиши ПК / мышь'}
              </span>
            )}
          </div>

          <button
            onClick={() => setShowAudioPanel((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs cursor-pointer transition-colors ${
              showAudioPanel
                ? 'bg-white border-white text-black font-bold'
                : 'bg-[#18181d] hover:bg-[#23232b] border-[#2c2c35] text-neutral-200'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>
              {PRESET_LABELS[preset]}
              {autoPresetTag ? ' (авто)' : ''}
            </span>
          </button>

          <button
            onClick={releaseAllUserNotes}
            title="Сбросить все звучащие ноты (Esc)"
            className="p-1.5 rounded-md bg-[#18181d] hover:bg-rose-600/80 border border-[#2c2c35] text-neutral-300 hover:text-white cursor-pointer transition-colors"
          >
            <VolumeX className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Панель управления тренировкой и режимами */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#141418] border-b border-[#24242b] text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {mode !== 'free' && (
            <>
              <button
                onClick={togglePlayPause}
                disabled={!song}
                title="Старт / Пауза (Пробел или кнопка Play на Launchkey)"
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold cursor-pointer transition-colors"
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
                className="p-1.5 rounded-md bg-[#1c1c22] hover:bg-[#26262f] border border-[#2e2e38] text-neutral-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {/* 4 режима */}
          <div className="flex rounded-md bg-[#1c1c22] p-0.5 border border-[#2c2c35]">
            {(
              [
                ['listen', 'Прослушать'],
                ['wait', 'Ожидание'],
                ['play', 'В потоке'],
                ['free', 'Свободная игра'],
              ] as [PracticeMode, string][]
            ).map(([m, label]) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  if (m === 'free') {
                    setIsPlaying(false);
                    isPlayingRef.current = false;
                    audioEngine.releaseAll();
                  } else {
                    if (freeMetroOnRef.current) {
                      audioEngine.stopFreeMetronome();
                      setFreeMetroOn(false);
                      freeMetroOnRef.current = false;
                    }
                    audioEngine.stopScalePreview();
                    setPreviewNoteMidi(null);
                    resetPlaybackState(loopRangeSec ? loopRangeSec[0] : 0);
                  }
                }}
                className={`flex items-center gap-1 px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${
                  mode === m ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
                }`}
              >
                {m === 'free' && <Sparkles className="w-3 h-3" />}
                {label}
              </button>
            ))}
          </div>

          {mode !== 'free' && song && song.tracks.length > 0 && (
            <div className="flex items-center gap-1.5 bg-[#1c1c22] border border-[#2c2c35] rounded-md px-2 py-1">
              <span className="text-neutral-400">Партия:</span>
              <select
                value={activeTrackIndex}
                onChange={(e) => {
                  const nextIdx = Number(e.target.value);
                  setActiveTrackIndex(nextIdx);
                  const tr = song.tracks.find((t) => t.index === nextIdx);
                  if (tr) applyPreset(tr.recommendedPreset, true);
                  resetPlaybackState(0);
                }}
                className="bg-transparent text-white font-medium focus:outline-none cursor-pointer"
              >
                {song.tracks.map((t) => (
                  <option key={t.index} value={t.index} className="bg-[#121216]">
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode !== 'free' && song && song.tracks.length > 1 && (
            <label
              title="Воспроизводить остальные дорожки песни фоном"
              className="flex items-center gap-1.5 cursor-pointer select-none text-neutral-300"
            >
              <input
                type="checkbox"
                checked={playBackgroundTracks}
                onChange={(e) => setPlayBackgroundTracks(e.target.checked)}
                className="accent-emerald-500"
              />
              <span>Минусовка</span>
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode !== 'free' && (
            <>
              <div className="flex items-center gap-1.5">
                <span className="text-neutral-400">Темп:</span>
                <input
                  type="range"
                  min={0.25}
                  max={1.5}
                  step={0.05}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="w-20 accent-emerald-400 cursor-pointer"
                />
                <span className="w-9 text-right font-mono text-neutral-200">
                  {Math.round(speed * 100)}%
                </span>
              </div>

              <div className="flex items-center gap-1 bg-[#1c1c22] border border-[#2c2c35] rounded-md px-2 py-0.5">
                <button
                  onClick={() => setLoopEnabled((v) => !v)}
                  className={`flex items-center gap-1 py-0.5 px-1.5 rounded cursor-pointer ${
                    loopEnabled ? 'text-emerald-400 font-semibold' : 'text-neutral-400'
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
                  className="w-10 bg-[#101014] border border-[#2c2c35] rounded px-1 py-0.5 text-center text-neutral-200"
                />
                <span className="text-neutral-500">–</span>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, (song?.barTimes.length ?? 2) - 1)}
                  value={loopEndBar}
                  onChange={(e) => setLoopEndBar(Math.max(loopStartBar, Number(e.target.value)))}
                  className="w-10 bg-[#101014] border border-[#2c2c35] rounded px-1 py-0.5 text-center text-neutral-200"
                />
              </div>

              <button
                onClick={() => setMetronomeOn((v) => !v)}
                className={`px-2 py-1 rounded-md border cursor-pointer transition-colors ${
                  metronomeOn
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-[#1c1c22] border-[#2c2c35] text-neutral-400'
                }`}
              >
                Метроном {metronomeOn ? 'Вкл' : 'Выкл'}
              </button>

              <button
                onClick={() => setKeepKeyMapDuringPlay((v) => !v)}
                title="Оставлять подсветку участвующих клавиш мелодии даже во время игры"
                className={`flex items-center gap-1 px-2 py-1 rounded-md border cursor-pointer transition-colors ${
                  keepKeyMapDuringPlay
                    ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                    : 'bg-[#1c1c22] border-[#2c2c35] text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Eye className="w-3 h-3" />
                Карта клавиш
              </button>
            </>
          )}

          <button
            onClick={() => {
              pcKeysTouchedRef.current = true;
              setShowPcKeys((v) => !v);
            }}
            title="Показывать буквы клавиатуры ноутбука (Z–M, Q–I) на экранных клавишах"
            className={`px-2 py-1 rounded-md border cursor-pointer transition-colors ${
              showPcKeys
                ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                : 'bg-[#1c1c22] border-[#2c2c35] text-neutral-400 hover:text-neutral-200'
            }`}
          >
            Клавиши ПК
          </button>

          <button
            onClick={() => setShowLabels((v) => !v)}
            className={`px-2 py-1 rounded-md border cursor-pointer transition-colors ${
              showLabels
                ? 'bg-white/10 border-neutral-500 text-white'
                : 'bg-[#1c1c22] border-[#2c2c35] text-neutral-400'
            }`}
          >
            До Ре Ми
          </button>
        </div>
      </div>

      {/* Мягкая подсказка для телефона в вертикальном положении */}
      {!dismissRotateHint && (
        <div className="sm:hidden portrait:flex hidden items-center justify-between gap-2 px-3 py-1.5 bg-amber-500/15 border-b border-amber-500/35 text-[11px] text-amber-200">
          <span>📱 Поверни телефон горизонтально — так гораздо удобнее играть пальцами!</span>
          <button
            type="button"
            onClick={() => setDismissRotateHint(true)}
            className="px-1.5 py-0.5 rounded bg-black/30 text-amber-100 font-bold"
          >
            OK
          </button>
        </div>
      )}

      {/* Подсказка режима + предупреждение об октаве */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-1 bg-[#0b0b0d] border-b border-[#1d1d23] text-[11px]">
        <span className="text-neutral-400">
          {MODE_HINTS[mode]}
          {mode !== 'free' && (
            <span className="text-neutral-500 ml-2">(Пробел или Play на Launchkey — Старт/Пауза)</span>
          )}
        </span>

        {octaveWarning && (
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-medium">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{octaveWarning}</span>
          </div>
        )}
      </div>

      {/* Выдвижная панель звука */}
      {showAudioPanel && (
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-2.5 bg-[#121216] border-b border-[#24242b] text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap rounded-md bg-[#1a1a20] p-0.5 border border-[#2c2c35]">
              {PRESET_ORDER.map((p) => (
                <button
                  key={p}
                  onClick={() => applyPreset(p, false)}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    preset === p ? 'bg-white text-black font-bold' : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  {PRESET_LABELS[p]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Headphones className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-neutral-400">Моя игра:</span>
              <input
                type="range"
                min={0}
                max={1.4}
                step={0.05}
                value={userVolume}
                onChange={(e) => setUserVolume(Number(e.target.value))}
                className="w-20 accent-emerald-400 cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-2">
              <Volume2 className="w-3.5 h-3.5 text-neutral-300" />
              <span className="text-neutral-400">Минусовка:</span>
              <input
                type="range"
                min={0}
                max={1.2}
                step={0.05}
                value={bgVolume}
                onChange={(e) => setBgVolume(Number(e.target.value))}
                className="w-20 accent-neutral-300 cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(
              [
                ['cutoff', 'Фильтр', '#22c55e', (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}к` : `${Math.round(v)}`)],
                ['resonance', 'Q', '#f59e0b', (v: number) => v.toFixed(1)],
                ['reverb', 'Реверб', '#38bdf8', (v: number) => `${Math.round(v * 100)}%`],
                ['release', 'Релиз', '#e879f9', (v: number) => `${v.toFixed(1)}с`],
              ] as [SoundParamKey, string, string, (v: number) => string][]
            ).map(([key, label, color, fmt]) => (
              <RotaryKnob
                key={key}
                compact
                label={label}
                valueLabel={fmt(soundParams[key])}
                normalized={paramToNorm(key, soundParams[key])}
                color={color}
                ccNumber={ccMapping[key]}
                isLearning={learningTarget === key}
                onChangeNormalized={(n) => updateSoundParam(key, normToParam(key, n))}
                onReset={() => resetSingleParam(key)}
                onToggleLearn={() => setLearningTarget((prev) => (prev === key ? null : key))}
              />
            ))}
          </div>
        </div>
      )}

      {/* Основная рабочая область */}
      {mode === 'free' ? (
        <FreePlayPanel
          preset={preset}
          onSelectPreset={(p) => applyPreset(p, false)}
          soundParams={soundParams}
          onChangeParam={updateSoundParam}
          onResetSingleParam={resetSingleParam}
          onResetParams={resetSoundParams}
          ccMapping={ccMapping}
          learningTarget={learningTarget}
          onToggleLearn={(k) => setLearningTarget((prev) => (prev === k ? null : k))}
          detectedChord={detectedChord}
          midiMonitor={midiMonitor}
          scaleId={scaleId}
          onSelectScale={handleSelectScale}
          onPreviewCurrentScale={handlePreviewCurrentScale}
          onPracticeScaleInWaitMode={handlePracticeScaleInWaitMode}
          freeMetroOn={freeMetroOn}
          freeMetroBpm={freeMetroBpm}
          onToggleFreeMetro={toggleFreeMetro}
          onChangeFreeMetroBpm={handleChangeFreeMetroBpm}
        />
      ) : (
        <>
          {song && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-1 bg-[#0e0e11] border-b border-[#1f1f26] text-[11px] text-neutral-400">
              <div className="flex items-center gap-3">
                <span className="font-semibold text-white">{song.title}</span>
                <span>{song.bpm} BPM</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                  Клавиш в партии: {songUsedMidis.size}
                </span>
                {octaveShift !== 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-white/5 text-neutral-300">
                    Авто-сдвиг: {octaveShift > 0 ? `+${octaveShift}` : octaveShift} окт.
                  </span>
                )}
              </div>

              {(mode === 'wait' || mode === 'play') && (
                <div className="flex items-center gap-3 font-mono">
                  <span>
                    Точность:{' '}
                    <strong className="text-emerald-400">
                      {liveAccuracy !== null ? `${liveAccuracy}%` : '—'}
                    </strong>
                  </span>
                  <span>
                    Серия: <strong className="text-white">×{liveCombo}</strong>
                  </span>
                  {liveWrongPresses > 0 && (
                    <span>
                      Ошибок: <strong className="text-rose-400">{liveWrongPresses}</strong>
                    </span>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2 w-48 sm:w-60">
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
                  className="w-full accent-emerald-400 cursor-pointer h-1"
                />
                <span className="font-mono w-12 text-right">
                  {Math.floor(currentTime)}с/{Math.ceil(song.duration)}с
                </span>
              </div>
            </div>
          )}

          {/* Водопад падающих нот с выровненным левым полем w-24 */}
          <div className="relative flex-1 flex min-h-0">
            <div className="hidden sm:flex flex-col items-center justify-end pb-4 gap-2 w-24 bg-[#0d0d10] border-r border-[#222229] shrink-0 text-[10px] text-neutral-500 px-2 text-center">
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400" /> Точно
              </span>
              <span className="inline-flex items-center gap-1 text-yellow-400">
                <span className="w-2 h-2 rounded-full bg-yellow-400" /> Коротко
              </span>
              <span className="inline-flex items-center gap-1 text-rose-400">
                <span className="w-2 h-2 rounded-full bg-rose-400" /> Промах
              </span>
            </div>

            <div className="relative flex-1 flex flex-col min-h-0">
              <FallingNotesCanvas
                notes={activeNotes}
                currentTime={currentTime}
                barTimes={song?.barTimes ?? []}
                loopRange={loopRangeSec}
                mode={mode}
                showLabels={showLabels}
                hitNoteIds={hitNoteIds}
                shortHoldNoteIds={shortHoldNoteIds}
                missedNoteIds={missedNoteIds}
                expectedNoteIds={expectedNoteIds}
              />

              {liveJudgement && (
                <div className="absolute bottom-5 left-1/2 -translate-x-1/2 pointer-events-none">
                  <div
                    className={`px-3 py-1 rounded-full bg-black/90 border border-[#2c2c35] text-sm font-black tracking-wide shadow-lg ${JUDGEMENT_STYLE[liveJudgement].cls}`}
                  >
                    {JUDGEMENT_STYLE[liveJudgement].text}
                  </div>
                </div>
              )}

              {countdownText && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/45">
                  <div className="text-7xl font-black text-emerald-400 drop-shadow-[0_0_25px_rgba(34,197,94,0.7)] animate-pulse">
                    {countdownText}
                  </div>
                </div>
              )}
            </div>

            {isDragging && (
              <div className="absolute inset-0 z-30 bg-black/85 border-2 border-dashed border-emerald-400 flex items-center justify-center">
                <div className="text-lg font-bold text-white">
                  Отпусти .mid файл, чтобы загрузить его
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* 25-клавишная клавиатура в стиле Launchkey Mini MK3 */}
      <PianoKeyboard25
        activeUserNotes={activeUserNotes}
        expectedNotes={mode === 'free' ? new Set() : expectedMidiSet}
        playbackNotes={mode === 'free' ? new Set() : playbackNotes}
        feedbackNotes={mode === 'free' ? {} : feedbackNotes}
        previewNoteMidi={mode === 'free' ? previewNoteMidi : null}
        songUsedMidis={songUsedMidis}
        songFirstMidis={songFirstMidis}
        showSongKeyMap={showSongKeyMap}
        showLabels={showLabels}
        showPcKeys={showPcKeys}
        octaveOffset={activeOctaveOffset}
        canShiftOctave={mode === 'free'}
        onShiftOctave={(delta) =>
          setFreeOctaveOffset((prev) => Math.max(-2, Math.min(2, prev + delta)))
        }
        pitchBend={pitchBend}
        modWheel={modWheel}
        onPitchBendChange={handlePitchBendChange}
        onModWheelChange={handleModWheelChange}
        scaleId={mode === 'free' ? scaleId : null}
        onPressKey={(m) => handleUserNoteOn(m)}
        onReleaseKey={handleUserNoteOff}
      />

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
