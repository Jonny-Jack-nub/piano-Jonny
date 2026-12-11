import React from 'react';
import { Drum, Play, Radio, RotateCcw, Sparkles, Square } from 'lucide-react';
import type {
  DrumPatternId,
  InstrumentPreset,
  LearnTargetKey,
  MidiCcMapping,
  SoundParamKey,
  SoundParams,
} from '../types/music';
import type { DetectedChord } from '../utils/chords';
import { SCALE_OPTIONS } from '../utils/scales';
import { RotaryKnob } from './RotaryKnob';

export const PRESET_LABELS: Record<InstrumentPreset, string> = {
  piano: 'Пианино',
  epiano: 'Электропиано',
  bass: 'Бас',
  synth: 'Синт',
  organ: 'Орган',
  pad: 'Пэд',
};

const PRESET_PAD_COLORS: Record<InstrumentPreset, string> = {
  piano: 'from-sky-500 to-blue-600 border-sky-400',
  epiano: 'from-indigo-500 to-violet-600 border-indigo-400',
  bass: 'from-amber-500 to-orange-600 border-amber-400',
  synth: 'from-fuchsia-500 to-pink-600 border-fuchsia-400',
  organ: 'from-emerald-500 to-teal-600 border-emerald-400',
  pad: 'from-cyan-500 to-indigo-600 border-cyan-400',
};

const DRUM_LABELS: Record<DrumPatternId, string> = {
  lofi: 'Lo-Fi',
  house: 'House',
  funk: 'Funk',
  rock: 'Rock',
};

// Логарифмическое преобразование для фильтра Cutoff (200 Гц .. 16 000 Гц)
export function cutoffToNorm(hz: number): number {
  const min = Math.log(200);
  const max = Math.log(16000);
  return Math.max(0, Math.min(1, (Math.log(Math.max(200, hz)) - min) / (max - min)));
}

export function normToCutoff(norm: number): number {
  const min = Math.log(200);
  const max = Math.log(16000);
  return Math.round(Math.exp(min + Math.max(0, Math.min(1, norm)) * (max - min)));
}

export function paramToNorm(key: SoundParamKey, val: number): number {
  switch (key) {
    case 'cutoff':
      return cutoffToNorm(val);
    case 'resonance':
      return Math.max(0, Math.min(1, (val - 0.5) / 13.5));
    case 'reverb':
      return Math.max(0, Math.min(1, val / 0.8));
    case 'release':
      return Math.max(0, Math.min(1, (val - 0.08) / 2.42));
  }
}

export function normToParam(key: SoundParamKey, norm: number): number {
  const n = Math.max(0, Math.min(1, norm));
  switch (key) {
    case 'cutoff':
      return normToCutoff(n);
    case 'resonance':
      return Number((0.5 + n * 13.5).toFixed(2));
    case 'reverb':
      return Number((n * 0.8).toFixed(2));
    case 'release':
      return Number((0.08 + n * 2.42).toFixed(2));
  }
}

export function ccValueToParam(key: SoundParamKey, ccVal: number): number {
  return normToParam(key, ccVal / 127);
}

interface FreePlayPanelProps {
  preset: InstrumentPreset;
  onSelectPreset: (p: InstrumentPreset) => void;
  soundParams: SoundParams;
  onChangeParam: (key: SoundParamKey, value: number) => void;
  onResetSingleParam: (key: SoundParamKey) => void;
  onResetParams: () => void;
  ccMapping: MidiCcMapping;
  learningTarget: LearnTargetKey | null;
  onToggleLearn: (key: LearnTargetKey) => void;
  detectedChord: DetectedChord | null;
  lastCcInfo: { cc: number; value: number } | null;
  scaleId: string;
  onChangeScale: (id: string) => void;
  drumPlaying: boolean;
  drumPattern: DrumPatternId;
  drumBpm: number;
  drumStep: number;
  onToggleDrum: () => void;
  onChangeDrumPattern: (p: DrumPatternId) => void;
  onChangeDrumBpm: (bpm: number) => void;
}

const KNOB_SPECS: {
  key: SoundParamKey;
  label: string;
  color: string;
  format: (v: number) => string;
}[] = [
  {
    key: 'cutoff',
    label: 'Фильтр',
    color: '#38bdf8',
    format: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)} кГц` : `${Math.round(v)} Гц`),
  },
  {
    key: 'resonance',
    label: 'Резонанс',
    color: '#a78bfa',
    format: (v) => `Q ${v.toFixed(1)}`,
  },
  {
    key: 'reverb',
    label: 'Реверб',
    color: '#34d399',
    format: (v) => `${Math.round(v * 100)}%`,
  },
  {
    key: 'release',
    label: 'Релиз',
    color: '#fbbf24',
    format: (v) => `${v.toFixed(2)} с`,
  },
];

export const FreePlayPanel: React.FC<FreePlayPanelProps> = ({
  preset,
  onSelectPreset,
  soundParams,
  onChangeParam,
  onResetSingleParam,
  onResetParams,
  ccMapping,
  learningTarget,
  onToggleLearn,
  detectedChord,
  lastCcInfo,
  scaleId,
  onChangeScale,
  drumPlaying,
  drumPattern,
  drumBpm,
  drumStep,
  onToggleDrum,
  onChangeDrumPattern,
  onChangeDrumBpm,
}) => {
  return (
    <div className="flex-1 flex flex-col justify-between p-4 sm:p-5 bg-gradient-to-b from-slate-950 via-slate-900/80 to-slate-950 overflow-y-auto">
      {/* Верхний ряд: Аккорд + Подсветка гамм + Драм-луп */}
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Определитель аккордов */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center py-4 px-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-inner min-h-[118px]">
          {detectedChord ? (
            <>
              <div className="text-3xl sm:text-4xl font-black tracking-tight text-white drop-shadow-[0_0_18px_rgba(99,102,241,0.45)]">
                {detectedChord.symbol}
              </div>
              <div className="text-xs sm:text-sm font-medium text-indigo-300 mt-0.5">
                {detectedChord.ruLabel}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 font-mono">
                {detectedChord.notesLabel}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center text-center">
              <Sparkles className="w-6 h-6 text-indigo-400/70 mb-1.5" />
              <div className="text-sm font-semibold text-slate-200">
                Нажми клавиши или аккорд на Launchkey
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Клавиатура сама следует за кнопками Octave − / +
              </div>
            </div>
          )}
        </div>

        {/* Подсветка гамм (Scale Mode) */}
        <div className="lg:col-span-3 flex flex-col justify-between p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Подсветка гаммы
            </span>
            <span className="text-[10px] text-indigo-300 font-medium">Scale Mode</span>
          </div>
          <select
            value={scaleId}
            onChange={(e) => onChangeScale(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-slate-100 focus:outline-none cursor-pointer"
          >
            {SCALE_OPTIONS.map((s) => (
              <option key={s.id} value={s.id} className="bg-slate-900">
                {s.label}
              </option>
            ))}
          </select>
          <p className="text-[10px] text-slate-400 mt-2 leading-snug">
            Точкой отмечена тоника (основная нота), светлым — все ноты выбранной гаммы.
          </p>
        </div>

        {/* Встроенный Драм-луп (Бит для джема) */}
        <div className="lg:col-span-4 flex flex-col justify-between p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5">
              <Drum className="w-4 h-4 text-amber-400" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Бит для джема
              </span>
            </div>
            <div className="flex items-center gap-1">
              {[0, 1, 2, 3].map((beat) => {
                const activeBeat = drumPlaying && Math.floor(drumStep / 4) === beat;
                return (
                  <span
                    key={beat}
                    className={`w-2 h-2 rounded-full transition-colors ${
                      activeBeat
                        ? beat === 0
                          ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                          : 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                        : 'bg-slate-800'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-1.5 mb-2">
            <button
              type="button"
              onClick={onToggleDrum}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                drumPlaying
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {drumPlaying ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {drumPlaying ? 'Стоп' : 'Бит'}
            </button>

            <div className="flex flex-1 rounded-lg bg-slate-800 p-0.5 border border-slate-700">
              {(Object.keys(DRUM_LABELS) as DrumPatternId[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onChangeDrumPattern(p)}
                  className={`flex-1 py-1 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                    drumPattern === p
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {DRUM_LABELS[p]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-slate-400">Темп:</span>
            <input
              type="range"
              min={65}
              max={145}
              step={1}
              value={drumBpm}
              onChange={(e) => onChangeDrumBpm(Number(e.target.value))}
              className="flex-1 accent-amber-400 cursor-pointer"
            />
            <span className="font-mono text-amber-300 w-14 text-right">{drumBpm} BPM</span>
          </div>
        </div>
      </div>

      {/* Нижняя панель в стиле Launchkey Mini MK3: Круглые энкодеры + RGB-пэды тембров */}
      <div className="max-w-5xl w-full mx-auto mt-3.5 p-3.5 rounded-2xl bg-slate-900/75 border border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Launchkey Контроллер
            </span>
            {lastCcInfo && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700">
                MIDI CC {lastCcInfo.cc}: {lastCcInfo.value}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleLearn('playToggle')}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-mono border cursor-pointer transition-colors ${
                learningTarget === 'playToggle'
                  ? 'bg-amber-500 border-amber-400 text-slate-950 font-bold animate-pulse'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
              }`}
              title="Привязать физическую кнопку Play на Launchkey (по умолчанию CC 115)"
            >
              <Radio className="w-3 h-3" />
              {learningTarget === 'playToggle'
                ? 'Нажми Play на Launchkey...'
                : `Кнопка Play: CC ${ccMapping.playToggle}`}
            </button>

            <button
              type="button"
              onClick={onResetParams}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-300 cursor-pointer"
              title="Сбросить все крутилки на стандартные значения тембра"
            >
              <RotateCcw className="w-3 h-3" />
              Сброс
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* 4 круглых поворотных энкодера */}
          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {KNOB_SPECS.map((spec) => (
              <RotaryKnob
                key={spec.key}
                label={spec.label}
                valueLabel={spec.format(soundParams[spec.key])}
                normalized={paramToNorm(spec.key, soundParams[spec.key])}
                color={spec.color}
                ccNumber={ccMapping[spec.key]}
                isLearning={learningTarget === spec.key}
                onChangeNormalized={(n) => onChangeParam(spec.key, normToParam(spec.key, n))}
                onReset={() => onResetSingleParam(spec.key)}
                onToggleLearn={() => onToggleLearn(spec.key)}
              />
            ))}
          </div>

          {/* 6 RGB-пэдов выбора тембра */}
          <div className="md:col-span-5 grid grid-cols-3 gap-2">
            {(Object.keys(PRESET_LABELS) as InstrumentPreset[]).map((p) => {
              const active = preset === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => onSelectPreset(p)}
                  className={`h-14 rounded-xl border-2 text-xs font-bold tracking-wide cursor-pointer transition-all flex items-center justify-center text-center px-2 ${
                    active
                      ? `bg-gradient-to-br ${PRESET_PAD_COLORS[p]} text-white shadow-lg scale-[1.02]`
                      : 'bg-slate-800/80 border-slate-700/80 text-slate-300 hover:bg-slate-800 hover:border-slate-600 hover:text-white'
                  }`}
                >
                  {PRESET_LABELS[p]}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
