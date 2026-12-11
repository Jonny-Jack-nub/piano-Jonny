import React from 'react';
import {
  ArrowRight,
  Clock,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type {
  InstrumentPreset,
  LearnTargetKey,
  MidiCcMapping,
  MidiMonitorEvent,
  SoundParamKey,
  SoundParams,
} from '../types/music';
import type { DetectedChord } from '../utils/chords';
import { getScaleInfo, SCALE_OPTIONS, type ScaleOption } from '../utils/scales';
import { RotaryKnob } from './RotaryKnob';

export const PRESET_ORDER: InstrumentPreset[] = [
  'piano',
  'epiano',
  'bass',
  'synth',
  'organ',
  'pad',
  'pluck',
  'lead',
];

export const PRESET_LABELS: Record<InstrumentPreset, string> = {
  piano: 'Пианино',
  epiano: 'Электропиано',
  bass: 'Бас',
  synth: 'Синт',
  organ: 'Орган',
  pad: 'Пэд',
  pluck: 'Плак',
  lead: 'Лид',
};

const PRESET_PAD_LED: Record<InstrumentPreset, { active: string; idle: string }> = {
  piano: {
    active: 'bg-sky-500/25 border-sky-400 text-white shadow-[0_0_14px_rgba(56,189,248,0.4)]',
    idle: 'bg-[#18181d] border-[#2d2d35] text-neutral-300 hover:border-sky-500/60',
  },
  epiano: {
    active: 'bg-violet-500/25 border-violet-400 text-white shadow-[0_0_14px_rgba(167,139,250,0.4)]',
    idle: 'bg-[#18181d] border-[#2d2d35] text-neutral-300 hover:border-violet-500/60',
  },
  bass: {
    active: 'bg-amber-500/25 border-amber-400 text-white shadow-[0_0_14px_rgba(251,191,36,0.4)]',
    idle: 'bg-[#18181d] border-[#2d2d35] text-neutral-300 hover:border-amber-500/60',
  },
  synth: {
    active: 'bg-fuchsia-500/25 border-fuchsia-400 text-white shadow-[0_0_14px_rgba(232,121,249,0.4)]',
    idle: 'bg-[#18181d] border-[#2d2d35] text-neutral-300 hover:border-fuchsia-500/60',
  },
  organ: {
    active: 'bg-emerald-500/25 border-emerald-400 text-white shadow-[0_0_14px_rgba(52,211,153,0.4)]',
    idle: 'bg-[#18181d] border-[#2d2d35] text-neutral-300 hover:border-emerald-500/60',
  },
  pad: {
    active: 'bg-cyan-500/25 border-cyan-400 text-white shadow-[0_0_14px_rgba(34,211,238,0.4)]',
    idle: 'bg-[#18181d] border-[#2d2d35] text-neutral-300 hover:border-cyan-500/60',
  },
  pluck: {
    active: 'bg-orange-500/25 border-orange-400 text-white shadow-[0_0_14px_rgba(249,115,22,0.4)]',
    idle: 'bg-[#18181d] border-[#2d2d35] text-neutral-300 hover:border-orange-500/60',
  },
  lead: {
    active: 'bg-rose-500/25 border-rose-400 text-white shadow-[0_0_14px_rgba(244,63,94,0.4)]',
    idle: 'bg-[#18181d] border-[#2d2d35] text-neutral-300 hover:border-rose-500/60',
  },
};

const SCALE_PAD_COLORS: Record<string, { active: string; idle: string }> = {
  emerald: {
    active: 'bg-emerald-500/30 border-emerald-400 text-white shadow-[0_0_14px_rgba(34,197,94,0.45)]',
    idle: 'bg-[#151a17] border-emerald-500/35 text-emerald-200 hover:border-emerald-400',
  },
  sky: {
    active: 'bg-sky-500/30 border-sky-400 text-white shadow-[0_0_14px_rgba(56,189,248,0.45)]',
    idle: 'bg-[#15191f] border-sky-500/35 text-sky-200 hover:border-sky-400',
  },
  amber: {
    active: 'bg-amber-500/30 border-amber-400 text-white shadow-[0_0_14px_rgba(245,158,11,0.45)]',
    idle: 'bg-[#1e1a14] border-amber-500/35 text-amber-200 hover:border-amber-400',
  },
  violet: {
    active: 'bg-violet-500/30 border-violet-400 text-white shadow-[0_0_14px_rgba(167,139,250,0.45)]',
    idle: 'bg-[#1a1620] border-violet-500/35 text-violet-200 hover:border-violet-400',
  },
  cyan: {
    active: 'bg-cyan-500/30 border-cyan-400 text-white shadow-[0_0_14px_rgba(34,211,238,0.45)]',
    idle: 'bg-[#141c1f] border-cyan-500/35 text-cyan-200 hover:border-cyan-400',
  },
  rose: {
    active: 'bg-rose-500/30 border-rose-400 text-white shadow-[0_0_14px_rgba(244,63,94,0.45)]',
    idle: 'bg-[#1f1518] border-rose-500/35 text-rose-200 hover:border-rose-400',
  },
  orange: {
    active: 'bg-orange-500/30 border-orange-400 text-white shadow-[0_0_14px_rgba(249,115,22,0.45)]',
    idle: 'bg-[#1f1814] border-orange-500/35 text-orange-200 hover:border-orange-400',
  },
  fuchsia: {
    active: 'bg-fuchsia-500/30 border-fuchsia-400 text-white shadow-[0_0_14px_rgba(232,121,249,0.45)]',
    idle: 'bg-[#1d1520] border-fuchsia-500/35 text-fuchsia-200 hover:border-fuchsia-400',
  },
};

// Логарифмическое преобразование для фильтра Cutoff (180 Гц .. 16 000 Гц)
export function cutoffToNorm(hz: number): number {
  const min = Math.log(180);
  const max = Math.log(16000);
  return Math.max(0, Math.min(1, (Math.log(Math.max(180, hz)) - min) / (max - min)));
}

export function normToCutoff(norm: number): number {
  const min = Math.log(180);
  const max = Math.log(16000);
  return Math.round(Math.exp(min + Math.max(0, Math.min(1, norm)) * (max - min)));
}

// Выразительная кривая для Резонанса Q (0.5 .. 20)
export function paramToNorm(key: SoundParamKey, val: number): number {
  switch (key) {
    case 'cutoff':
      return cutoffToNorm(val);
    case 'resonance':
      return Math.max(0, Math.min(1, Math.pow((Math.max(0.5, val) - 0.5) / 19.5, 1 / 1.4)));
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
      return Number((0.5 + Math.pow(n, 1.4) * 19.5).toFixed(1));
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
  midiMonitor: MidiMonitorEvent | null;
  scaleId: string | null;
  onSelectScale: (scale: ScaleOption | null, playAudio?: boolean) => void;
  onPreviewCurrentScale: () => void;
  onPracticeScaleInWaitMode: (scale: ScaleOption) => void;
  freeMetroOn: boolean;
  freeMetroBpm: number;
  onToggleFreeMetro: () => void;
  onChangeFreeMetroBpm: (bpm: number) => void;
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
    color: '#22c55e',
    format: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)} кГц` : `${Math.round(v)} Гц`),
  },
  {
    key: 'resonance',
    label: 'Резонанс',
    color: '#f59e0b',
    format: (v) => `Q ${v.toFixed(1)}`,
  },
  {
    key: 'reverb',
    label: 'Реверб',
    color: '#38bdf8',
    format: (v) => `${Math.round(v * 100)}%`,
  },
  {
    key: 'release',
    label: 'Релиз',
    color: '#e879f9',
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
  midiMonitor,
  scaleId,
  onSelectScale,
  onPreviewCurrentScale,
  onPracticeScaleInWaitMode,
  freeMetroOn,
  freeMetroBpm,
  onToggleFreeMetro,
  onChangeFreeMetroBpm,
}) => {
  const { option: scaleOption } = getScaleInfo(scaleId);

  return (
    <div className="flex-1 flex flex-col justify-between p-3 sm:p-4 bg-[#0a0a0c] overflow-y-auto gap-3">
      {/* Верхний ряд: OLED-дисплей + Умная карточка гаммы + Лёгкий метроном */}
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* OLED-дисплей сыгранного аккорда/ноты */}
        <div className="lg:col-span-3 flex flex-col items-center justify-center py-3 px-3 rounded-xl bg-[#070709] border border-[#26262e] shadow-inner min-h-[106px]">
          {detectedChord ? (
            <>
              <div className="text-3xl font-black tracking-tight text-white">
                {detectedChord.symbol}
              </div>
              <div className="text-xs font-medium text-emerald-400 mt-0.5 text-center">
                {detectedChord.ruLabel}
              </div>
              <div className="text-[10px] text-neutral-400 mt-1 font-mono text-center">
                {detectedChord.notesLabel}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center text-center">
              <Sparkles className="w-5 h-5 text-emerald-400/70 mb-1" />
              <div className="text-xs font-semibold text-neutral-200">Играй на Launchkey</div>
              <div className="text-[10px] text-neutral-500 mt-0.5">
                Здесь покажется нота или аккорд
              </div>
            </div>
          )}
        </div>

        {/* Умная обучающая карточка выбранной гаммы */}
        <div className="lg:col-span-6 flex flex-col justify-between p-3 rounded-xl bg-[#121216] border border-[#26262e]">
          {scaleOption ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-white">{scaleOption.label}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-medium">
                    {scaleOption.blackKeysInfo}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onPreviewCurrentScale}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#1d1d24] hover:bg-[#2a2a34] border border-[#32323e] text-[10px] font-semibold text-amber-300 cursor-pointer"
                    title="Прослушать звучание этой гаммы"
                  >
                    <Volume2 className="w-3 h-3" />
                    Прослушать
                  </button>
                  {scaleOption.midiFilename && (
                    <button
                      type="button"
                      onClick={() => onPracticeScaleInWaitMode(scaleOption)}
                      className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-[10px] font-semibold text-emerald-300 cursor-pointer"
                      title="Перейти в режим Ожидание и отработать эту гамму по всем 25 клавишам"
                    >
                      Отработать
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-neutral-300 leading-snug">{scaleOption.explanation}</p>
              <p className="text-[11px] text-emerald-300/90 mt-1 leading-snug">
                <strong>Совет:</strong> {scaleOption.practiceTip}
              </p>
            </>
          ) : (
            <div className="flex flex-col justify-center h-full">
              <div className="text-xs font-bold text-white mb-1">
                Выбери гамму на нижнем ряду пэдов
              </div>
              <p className="text-[11px] text-neutral-400 leading-snug">
                Гамма — это набор «дружественных» нот, которые всегда звучат красиво вместе. Нажми
                любой пэд в нижнем ряду (мышкой или на Launchkey) — гамма подсветится на клавишах и
                проиграется, чтобы ты услышал её настроение.
              </p>
            </div>
          )}
        </div>

        {/* Лёгкий метроном */}
        <div className="lg:col-span-3 flex flex-col justify-between p-3 rounded-xl bg-[#121216] border border-[#26262e]">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-neutral-400">
                Метроном
              </span>
            </div>
            <span className="text-xs font-mono font-bold text-white">{freeMetroBpm} BPM</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleFreeMetro}
              className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                freeMetroOn
                  ? 'bg-emerald-500 text-black hover:bg-emerald-400'
                  : 'bg-[#1e1e24] hover:bg-[#2a2a32] text-neutral-200 border border-[#32323c]'
              }`}
            >
              {freeMetroOn ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {freeMetroOn ? 'Стоп' : 'Вкл'}
            </button>

            <input
              type="range"
              min={55}
              max={160}
              step={1}
              value={freeMetroBpm}
              onChange={(e) => onChangeFreeMetroBpm(Number(e.target.value))}
              className="flex-1 accent-emerald-400 cursor-pointer"
            />
          </div>
          <span className="text-[10px] text-neutral-500 mt-1.5">
            Пробел или Play на Launchkey
          </span>
        </div>
      </div>

      {/* Точная геометрия корпуса Novation Launchkey Mini MK3: 1 горизонтальный ряд крутилок → 2 горизонтальных ряда по 8 пэдов */}
      <div className="max-w-5xl w-full mx-auto p-3.5 rounded-xl bg-[#111114] border border-[#26262e] shadow-2xl">
        {/* Шапка контроллера + MIDI-монитор + Play CC Learn */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-[#222229]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[11px] font-black uppercase tracking-[0.16em] text-white">
              LAUNCHKEY MINI MK3
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#09090b] text-emerald-400 border border-[#2a2a33]">
              MIDI: {midiMonitor ? midiMonitor.text : 'Ожидание сигнала...'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleLearn('playToggle')}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono border cursor-pointer transition-colors ${
                learningTarget === 'playToggle'
                  ? 'bg-amber-400 border-amber-300 text-black font-bold animate-pulse'
                  : 'bg-[#1a1a20] hover:bg-[#24242c] border-[#2e2e38] text-neutral-300'
              }`}
              title="Нажми и нажми кнопку Play на Launchkey, чтобы привязать"
            >
              <Radio className="w-3 h-3" />
              {learningTarget === 'playToggle'
                ? 'НАЖМИ PLAY...'
                : `PLAY: CC ${ccMapping.playToggle}`}
            </button>

            <button
              type="button"
              onClick={onResetParams}
              className="flex items-center gap-1 px-2 py-1 rounded bg-[#1a1a20] hover:bg-[#24242c] border border-[#2e2e38] text-[10px] text-neutral-300 cursor-pointer"
              title="Сбросить крутилки"
            >
              <RotateCcw className="w-3 h-3" />
              СБРОС
            </button>
          </div>
        </div>

        {/* РЯД 1: Горизонтальная линия из 4 энкодеров (точно как на Launchkey!) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-3.5">
          {KNOB_SPECS.map((spec) => (
            <RotaryKnob
              key={spec.key}
              compact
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

        {/* РЯД 2: 8 верхних RGB-пэдов — Тембры (переключаются мышкой или верхним рядом пэдов Launchkey) */}
        <div className="mb-2.5">
          <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-neutral-500 mb-1.5">
            ВЕРХНИЙ РЯД (ПЭДЫ 1–8) · ВИД ЗВУКА / ТЕМБР
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {PRESET_ORDER.map((p, idx) => {
              const active = preset === p;
              const style = PRESET_PAD_LED[p];
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => onSelectPreset(p)}
                  className={`h-12 sm:h-14 rounded-md border-2 text-[11px] font-bold tracking-tight cursor-pointer transition-all flex flex-col items-center justify-center text-center px-1 ${
                    active ? `${style.active} scale-[1.03]` : style.idle
                  }`}
                >
                  <span className="leading-tight">{PRESET_LABELS[p]}</span>
                  <span className="text-[8px] font-mono opacity-55 mt-0.5">Пэд {idx + 1}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* РЯД 3: 8 нижних RGB-пэдов — Гаммы (подсвечивают + проигрывают гамму на слух) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-neutral-500">
              НИЖНИЙ РЯД (ПЭДЫ 9–16) · ГАММЫ (ПОДСВЕТКА + ПРОСЛУШИВАНИЕ)
            </span>
            {scaleId && (
              <button
                type="button"
                onClick={() => onSelectScale(null, false)}
                className="flex items-center gap-1 text-[10px] text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
                Снять подсветку гаммы
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {SCALE_OPTIONS.map((sc) => {
              const active = scaleId === sc.id;
              const colors = SCALE_PAD_COLORS[sc.padColor] ?? SCALE_PAD_COLORS.emerald;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScale(sc, true)}
                  title={`${sc.label} — ${sc.mood}`}
                  className={`h-12 sm:h-14 rounded-md border-2 cursor-pointer transition-all flex flex-col items-center justify-center text-center px-1 ${
                    active ? `${colors.active} scale-[1.03]` : colors.idle
                  }`}
                >
                  <span className="text-[11px] font-extrabold leading-tight">{sc.padTitle}</span>
                  <span className="text-[8px] font-mono opacity-75 mt-0.5 truncate max-w-full">
                    {sc.padSub}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
