import React from 'react';
import { Radio, RotateCcw, Sparkles } from 'lucide-react';
import type {
  InstrumentPreset,
  MidiCcMapping,
  SoundParamKey,
  SoundParams,
} from '../types/music';
import type { DetectedChord } from '../utils/chords';

export const PRESET_LABELS: Record<InstrumentPreset, string> = {
  piano: 'Пианино',
  epiano: 'Электропиано',
  bass: 'Бас',
  synth: 'Синт',
  organ: 'Орган',
  pad: 'Пэд',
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

export function ccValueToParam(key: SoundParamKey, ccVal: number): number {
  const norm = Math.max(0, Math.min(1, ccVal / 127));
  switch (key) {
    case 'cutoff':
      return normToCutoff(norm);
    case 'resonance':
      return Number((0.5 + norm * 13.5).toFixed(2));
    case 'reverb':
      return Number((norm * 0.8).toFixed(2));
    case 'release':
      return Number((0.08 + norm * 2.42).toFixed(2));
  }
}

interface FreePlayPanelProps {
  preset: InstrumentPreset;
  onSelectPreset: (p: InstrumentPreset) => void;
  soundParams: SoundParams;
  onChangeParam: (key: SoundParamKey, value: number) => void;
  onResetParams: () => void;
  ccMapping: MidiCcMapping;
  learningParam: SoundParamKey | null;
  onToggleLearn: (key: SoundParamKey) => void;
  detectedChord: DetectedChord | null;
  lastCcInfo: { cc: number; value: number } | null;
}

const KNOB_META: {
  key: SoundParamKey;
  label: string;
  desc: string;
  accent: string;
  format: (v: number) => string;
  toSlider: (v: number) => number;
  fromSlider: (s: number) => number;
}[] = [
  {
    key: 'cutoff',
    label: 'Фильтр (Яркость)',
    desc: 'Глухой тёплый звук ↔ яркий открытый',
    accent: 'accent-sky-400',
    format: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)} кГц` : `${Math.round(v)} Гц`),
    toSlider: (v) => Math.round(cutoffToNorm(v) * 1000),
    fromSlider: (s) => normToCutoff(s / 1000),
  },
  {
    key: 'resonance',
    label: 'Резонанс (Q)',
    desc: 'Острота и «кислотность» среза фильтра',
    accent: 'accent-violet-400',
    format: (v) => v.toFixed(1),
    toSlider: (v) => Math.round(((v - 0.5) / 13.5) * 1000),
    fromSlider: (s) => Number((0.5 + (s / 1000) * 13.5).toFixed(2)),
  },
  {
    key: 'reverb',
    label: 'Реверб (Эхо)',
    desc: 'Объём комнаты и глубина звучания',
    accent: 'accent-emerald-400',
    format: (v) => `${Math.round(v * 100)}%`,
    toSlider: (v) => Math.round((v / 0.8) * 1000),
    fromSlider: (s) => Number(((s / 1000) * 0.8).toFixed(2)),
  },
  {
    key: 'release',
    label: 'Релиз (Хвост)',
    desc: 'Как долго нота затухает после отпускания',
    accent: 'accent-amber-400',
    format: (v) => `${v.toFixed(2)} с`,
    toSlider: (v) => Math.round(((v - 0.08) / 2.42) * 1000),
    fromSlider: (s) => Number((0.08 + (s / 1000) * 2.42).toFixed(2)),
  },
];

export const FreePlayPanel: React.FC<FreePlayPanelProps> = ({
  preset,
  onSelectPreset,
  soundParams,
  onChangeParam,
  onResetParams,
  ccMapping,
  learningParam,
  onToggleLearn,
  detectedChord,
  lastCcInfo,
}) => {
  return (
    <div className="flex-1 flex flex-col justify-between p-4 sm:p-6 bg-gradient-to-b from-slate-950 via-slate-900/80 to-slate-950 overflow-y-auto">
      {/* Верхний блок: Определитель аккордов */}
      <div className="max-w-4xl w-full mx-auto flex flex-col items-center justify-center py-4 sm:py-6 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-inner">
        {detectedChord ? (
          <>
            <div className="text-4xl sm:text-5xl font-black tracking-tight text-white drop-shadow-[0_0_20px_rgba(99,102,241,0.45)]">
              {detectedChord.symbol}
            </div>
            <div className="text-sm sm:text-base font-medium text-indigo-300 mt-1">
              {detectedChord.ruLabel}
            </div>
            <div className="text-xs text-slate-400 mt-1.5 font-mono">
              {detectedChord.notesLabel}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center text-center px-4">
            <Sparkles className="w-7 h-7 text-indigo-400/70 mb-2" />
            <div className="text-base sm:text-lg font-semibold text-slate-200">
              Свободная игра — нажимай клавиши на Launchkey
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Здесь показываются сыгранные ноты и аккорды, а крутилки ниже меняют звук в реальном времени
            </div>
          </div>
        )}
      </div>

      {/* Выбор инструмента */}
      <div className="max-w-4xl w-full mx-auto mt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(PRESET_LABELS) as InstrumentPreset[]).map((p) => (
              <button
                key={p}
                onClick={() => onSelectPreset(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-all ${
                  preset === p
                    ? 'bg-indigo-600 border-indigo-400 text-white shadow-md shadow-indigo-600/25'
                    : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white'
                }`}
              >
                {PRESET_LABELS[p]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {lastCcInfo && (
              <span className="text-[11px] font-mono px-2 py-1 rounded bg-slate-800 text-emerald-300 border border-slate-700">
                MIDI CC {lastCcInfo.cc}: {lastCcInfo.value}
              </span>
            )}
            <button
              onClick={onResetParams}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-300 cursor-pointer"
              title="Вернуть стандартные настройки пресета"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Сбросить крутилки
            </button>
          </div>
        </div>

        {/* 4 крутилки звука с MIDI Learn */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {KNOB_META.map((knob) => {
            const val = soundParams[knob.key];
            const isLearning = learningParam === knob.key;
            const assignedCc = ccMapping[knob.key];

            return (
              <div
                key={knob.key}
                className={`rounded-xl p-3.5 bg-slate-900/90 border transition-colors ${
                  isLearning
                    ? 'border-amber-400 ring-2 ring-amber-400/30'
                    : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-bold text-slate-100">{knob.label}</span>
                  <span className="text-xs font-mono font-semibold text-indigo-300">
                    {knob.format(val)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mb-3 leading-snug">{knob.desc}</p>

                <input
                  type="range"
                  min={0}
                  max={1000}
                  value={knob.toSlider(val)}
                  onChange={(e) => onChangeParam(knob.key, knob.fromSlider(Number(e.target.value)))}
                  className={`w-full cursor-pointer ${knob.accent}`}
                />

                <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-800/80">
                  <span className="text-[10px] font-mono text-slate-400">
                    Launchkey: CC {assignedCc}
                  </span>
                  <button
                    onClick={() => onToggleLearn(knob.key)}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors ${
                      isLearning
                        ? 'bg-amber-500 text-slate-950 animate-pulse'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                    title="Нажми и покрути любую ручку на Launchkey, чтобы привязать"
                  >
                    <Radio className="w-3 h-3" />
                    {isLearning ? 'Крути ручку...' : 'MIDI Learn'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
