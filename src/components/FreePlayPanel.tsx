import React from 'react';
import { Clock, Play, Radio, RotateCcw, Sparkles, Square } from 'lucide-react';
import type {
  InstrumentPreset,
  LearnTargetKey,
  MidiCcMapping,
  SoundParamKey,
  SoundParams,
} from '../types/music';
import type { DetectedChord } from '../utils/chords';
import { getScaleInfo, SCALE_OPTIONS, type ScaleChordPad } from '../utils/scales';
import { RotaryKnob } from './RotaryKnob';

export const PRESET_LABELS: Record<InstrumentPreset, string> = {
  piano: 'Пианино',
  epiano: 'Электропиано',
  bass: 'Бас',
  synth: 'Синт',
  organ: 'Орган',
  pad: 'Пэд',
};

const PRESET_PAD_LED: Record<InstrumentPreset, { active: string; idle: string }> = {
  piano: {
    active: 'bg-sky-500/25 border-sky-400 text-white shadow-[0_0_16px_rgba(56,189,248,0.35)]',
    idle: 'bg-[#19191e] border-[#2e2e36] text-neutral-300 hover:border-sky-500/60',
  },
  epiano: {
    active: 'bg-violet-500/25 border-violet-400 text-white shadow-[0_0_16px_rgba(167,139,250,0.35)]',
    idle: 'bg-[#19191e] border-[#2e2e36] text-neutral-300 hover:border-violet-500/60',
  },
  bass: {
    active: 'bg-amber-500/25 border-amber-400 text-white shadow-[0_0_16px_rgba(251,191,36,0.35)]',
    idle: 'bg-[#19191e] border-[#2e2e36] text-neutral-300 hover:border-amber-500/60',
  },
  synth: {
    active: 'bg-fuchsia-500/25 border-fuchsia-400 text-white shadow-[0_0_16px_rgba(232,121,249,0.35)]',
    idle: 'bg-[#19191e] border-[#2e2e36] text-neutral-300 hover:border-fuchsia-500/60',
  },
  organ: {
    active: 'bg-emerald-500/25 border-emerald-400 text-white shadow-[0_0_16px_rgba(52,211,153,0.35)]',
    idle: 'bg-[#19191e] border-[#2e2e36] text-neutral-300 hover:border-emerald-500/60',
  },
  pad: {
    active: 'bg-cyan-500/25 border-cyan-400 text-white shadow-[0_0_16px_rgba(34,211,238,0.35)]',
    idle: 'bg-[#19191e] border-[#2e2e36] text-neutral-300 hover:border-cyan-500/60',
  },
};

const CHORD_PAD_COLORS: Record<string, { active: string; idle: string }> = {
  emerald: {
    active: 'bg-emerald-500/30 border-emerald-400 text-white shadow-[0_0_16px_rgba(34,197,94,0.4)]',
    idle: 'bg-[#171c19] border-emerald-500/40 text-emerald-200 hover:border-emerald-400',
  },
  sky: {
    active: 'bg-sky-500/30 border-sky-400 text-white shadow-[0_0_16px_rgba(56,189,248,0.4)]',
    idle: 'bg-[#161a1f] border-sky-500/40 text-sky-200 hover:border-sky-400',
  },
  amber: {
    active: 'bg-amber-500/30 border-amber-400 text-white shadow-[0_0_16px_rgba(245,158,11,0.4)]',
    idle: 'bg-[#1f1b15] border-amber-500/40 text-amber-200 hover:border-amber-400',
  },
  violet: {
    active: 'bg-violet-500/30 border-violet-400 text-white shadow-[0_0_16px_rgba(167,139,250,0.4)]',
    idle: 'bg-[#1b1721] border-violet-500/40 text-violet-200 hover:border-violet-400',
  },
  rose: {
    active: 'bg-rose-500/30 border-rose-400 text-white shadow-[0_0_16px_rgba(244,63,94,0.4)]',
    idle: 'bg-[#1f1619] border-rose-500/40 text-rose-200 hover:border-rose-400',
  },
  cyan: {
    active: 'bg-cyan-500/30 border-cyan-400 text-white shadow-[0_0_16px_rgba(34,211,238,0.4)]',
    idle: 'bg-[#151d1f] border-cyan-500/40 text-cyan-200 hover:border-cyan-400',
  },
};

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
  activePreviewChord: ScaleChordPad | null;
  onTriggerChordPad: (chord: ScaleChordPad) => void;
  lastCcInfo: { cc: number; value: number } | null;
  scaleId: string;
  onChangeScale: (id: string) => void;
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
  activePreviewChord,
  onTriggerChordPad,
  lastCcInfo,
  scaleId,
  onChangeScale,
  freeMetroOn,
  freeMetroBpm,
  onToggleFreeMetro,
  onChangeFreeMetroBpm,
}) => {
  const { option: scaleOption } = getScaleInfo(scaleId);

  return (
    <div className="flex-1 flex flex-col justify-between p-3 sm:p-5 bg-[#0b0b0d] overflow-y-auto">
      {/* Верхняя строка: OLED-дисплей аккорда + Выбор гаммы + Лёгкий метроном */}
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* OLED-дисплей аккордов */}
        <div className="lg:col-span-4 flex flex-col items-center justify-center py-3 px-4 rounded-xl bg-[#070709] border border-[#26262e] shadow-inner min-h-[100px]">
          {detectedChord ? (
            <>
              <div className="text-3xl sm:text-4xl font-black tracking-tight text-white">
                {detectedChord.symbol}
              </div>
              <div className="text-xs font-medium text-emerald-400 mt-0.5">
                {detectedChord.ruLabel}
              </div>
              <div className="text-[11px] text-neutral-400 mt-1 font-mono">
                {detectedChord.notesLabel}
              </div>
            </>
          ) : activePreviewChord ? (
            <>
              <div className="text-3xl font-black tracking-tight text-amber-300">
                {activePreviewChord.symbol}
              </div>
              <div className="text-xs font-medium text-amber-200/80 mt-0.5">
                {activePreviewChord.ruName} — нажми жёлтые клавиши
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center text-center">
              <Sparkles className="w-5 h-5 text-emerald-400/70 mb-1" />
              <div className="text-xs font-semibold text-neutral-200">
                Играй на Launchkey или нажми пэд аккорда
              </div>
              <div className="text-[10px] text-neutral-500 mt-0.5">
                Клавиатура следует за кнопками Octave ◀ ▶
              </div>
            </div>
          )}
        </div>

        {/* Обучение гаммам (6 главных гамм) */}
        <div className="lg:col-span-5 flex flex-col justify-between p-3 rounded-xl bg-[#121216] border border-[#26262e]">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-neutral-400">
              Гамма (подсветка ступеней 1–7)
            </span>
            <span className="text-[10px] font-mono text-emerald-400">{scaleOption.stage}</span>
          </div>
          <select
            value={scaleId}
            onChange={(e) => onChangeScale(e.target.value)}
            className="w-full bg-[#1a1a20] border border-[#2f2f38] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none cursor-pointer"
          >
            {SCALE_OPTIONS.map((s) => (
              <option key={s.id} value={s.id} className="bg-[#121216]">
                {s.id === 'none' ? s.label : `${s.stage} — ${s.label}`}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-neutral-400 mt-1.5 leading-snug">
            {scaleOption.shortHint}
          </p>
        </div>

        {/* Лёгкий метроном (ноль задержки) */}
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
            Кнопка Play на Launchkey тоже вкл/выкл
          </span>
        </div>
      </div>

      {/* Лицевая панель в стиле Novation Launchkey Mini MK3 */}
      <div className="max-w-5xl w-full mx-auto mt-3 p-3.5 rounded-xl bg-[#111114] border border-[#26262e] shadow-2xl">
        {/* Заголовок корпуса + MIDI CC статус + Play Learn */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-[#222229]">
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-black uppercase tracking-[0.16em] text-white">
              LAUNCHKEY MINI
            </span>
            <span className="text-[10px] font-mono text-neutral-500">MK3 STUDIO DECK</span>
            {lastCcInfo && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#1b1b21] text-emerald-400 border border-[#2c2c35]">
                CC {lastCcInfo.cc} = {lastCcInfo.value}
              </span>
            )}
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
              title="Привязать физическую кнопку Play на Launchkey (по умолчанию CC 115)"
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
              title="Сбросить все крутилки"
            >
              <RotateCcw className="w-3 h-3" />
              СБРОС
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Слева: 4 матовых чёрных энкодера Launchkey */}
          <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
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

          {/* Справа: 2 ряда квадратных резиновых RGB-пэдов Launchkey (верхний — тембры, нижний — аккорды гаммы) */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            {/* Верхний ряд RGB-пэдов: Тембры */}
            <div>
              <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-neutral-500 mb-1.5">
                ПЭДЫ 1–6 · ТЕМБРЫ ИНСТРУМЕНТА
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {(Object.keys(PRESET_LABELS) as InstrumentPreset[]).map((p) => {
                  const active = preset === p;
                  const style = PRESET_PAD_LED[p];
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onSelectPreset(p)}
                      className={`aspect-square sm:aspect-[1.15/1] rounded-md border-2 text-[11px] font-bold tracking-tight cursor-pointer transition-all flex items-center justify-center text-center px-1 ${
                        active ? `${style.active} scale-[1.03]` : style.idle
                      }`}
                    >
                      {PRESET_LABELS[p]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Нижний ряд RGB-пэдов: Аккорды выбранной гаммы */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-neutral-500">
                  ПЭДЫ 7–12 · АККОРДЫ ГАММЫ (НАЖМИ — ПОДСВЕТИТ И СЫГРАЕТ)
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {scaleOption.chords.map((ch) => {
                  const isActive = activePreviewChord?.symbol === ch.symbol;
                  const colors = CHORD_PAD_COLORS[ch.padColor] ?? CHORD_PAD_COLORS.emerald;
                  return (
                    <button
                      key={ch.symbol}
                      type="button"
                      onClick={() => onTriggerChordPad(ch)}
                      title={`${ch.ruName} — нажми, чтобы услышать и увидеть клавиши`}
                      className={`aspect-square sm:aspect-[1.15/1] rounded-md border-2 cursor-pointer transition-all flex flex-col items-center justify-center px-1 ${
                        isActive ? `${colors.active} scale-[1.03]` : colors.idle
                      }`}
                    >
                      <span className="text-sm font-black leading-none">{ch.symbol}</span>
                      <span className="text-[9px] opacity-75 mt-1 truncate max-w-full">
                        {ch.ruName.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
