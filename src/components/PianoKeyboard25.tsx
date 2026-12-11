import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { buildKeyboard25Layout } from '../utils/keyboardLayout';
import { MIDI_TO_PC_KEY_LABEL } from '../utils/notes';
import { getScaleInfo } from '../utils/scales';

interface PianoKeyboard25Props {
  activeUserNotes: Set<number>;
  expectedNotes: Set<number>;
  playbackNotes: Set<number>;
  feedbackNotes: Record<number, 'hit' | 'miss'>;
  previewNoteMidi?: number | null;
  songUsedMidis?: Set<number>;
  songFirstMidis?: Set<number>;
  showSongKeyMap?: boolean;
  showLabels: boolean;
  showPcKeys?: boolean;
  octaveOffset: number; // 0 = До3–До5
  canShiftOctave: boolean;
  onShiftOctave: (delta: number) => void;
  pitchBend: number; // -1..+1
  modWheel: number; // 0..1
  onPitchBendChange?: (val: number) => void;
  onModWheelChange?: (val: number) => void;
  scaleId?: string | null;
  onPressKey: (midi: number) => void;
  onReleaseKey: (midi: number) => void;
}

export const PianoKeyboard25: React.FC<PianoKeyboard25Props> = ({
  activeUserNotes,
  expectedNotes,
  playbackNotes,
  feedbackNotes,
  previewNoteMidi = null,
  songUsedMidis,
  songFirstMidis,
  showSongKeyMap = false,
  showLabels,
  showPcKeys = false,
  octaveOffset,
  canShiftOctave,
  onShiftOctave,
  pitchBend,
  modWheel,
  onPitchBendChange,
  onModWheelChange,
  scaleId = null,
  onPressKey,
  onReleaseKey,
}) => {
  const layout = useMemo(() => buildKeyboard25Layout(octaveOffset), [octaveOffset]);
  const whiteKeys = useMemo(() => layout.filter((k) => !k.isBlack), [layout]);
  const blackKeys = useMemo(() => layout.filter((k) => k.isBlack), [layout]);
  const { option: scaleOption, degreeByPc, rootPc } = useMemo(
    () => getScaleInfo(scaleId),
    [scaleId]
  );

  const hasScale = degreeByPc.size > 0;
  const hasKeyMap = showSongKeyMap && !!songUsedMidis && songUsedMidis.size > 0;

  const getWhiteKeyStyle = (midi: number) => {
    const fb = feedbackNotes[midi];
    const pc = ((midi % 12) + 12) % 12;
    const inScale = degreeByPc.has(pc);
    const isRoot = rootPc !== null && pc === rootPc;
    const isSongFirst = hasKeyMap && (songFirstMidis?.has(midi) ?? false);
    const isSongUsed = hasKeyMap && (songUsedMidis?.has(midi) ?? false);

    // 1. Высший приоритет: живая реакция на нажатие пользователя (всегда ярко и однозначно!)
    if (fb === 'miss') return 'bg-rose-500 text-white border-rose-700';
    if (fb === 'hit') return 'bg-emerald-500 text-black border-emerald-700 shadow-inner';
    if (activeUserNotes.has(midi)) {
      return 'bg-orange-500 text-white border-orange-700 shadow-inner';
    }
    if (previewNoteMidi === midi) {
      return 'bg-amber-400 text-black border-amber-600 shadow-inner';
    }
    if (expectedNotes.has(midi)) {
      return 'bg-amber-300 text-black border-amber-500 ring-2 ring-inset ring-amber-500';
    }
    if (playbackNotes.has(midi)) {
      return 'bg-emerald-300 text-black border-emerald-500';
    }

    // 2. Карта клавиш мелодии (неиспользуемые остаются обычными белыми!)
    if (hasKeyMap) {
      if (isSongFirst) {
        return 'bg-emerald-300 hover:bg-emerald-200 text-black border-emerald-500';
      }
      if (isSongUsed) {
        return 'bg-sky-200 hover:bg-sky-100 text-black border-sky-400';
      }
      return 'bg-[#f4f4f6] hover:bg-white text-neutral-700 border-neutral-400';
    }

    // 3. Подсветка гаммы (неиспользуемые остаются обычными белыми!)
    if (hasScale) {
      if (isRoot) {
        return 'bg-emerald-400 hover:bg-emerald-300 text-black border-emerald-600 font-bold';
      }
      if (inScale) {
        return 'bg-sky-200 hover:bg-sky-100 text-black border-sky-400';
      }
      return 'bg-[#f4f4f6] hover:bg-white text-neutral-600 border-neutral-400';
    }

    return 'bg-[#f4f4f6] hover:bg-white text-neutral-800 border-neutral-400';
  };

  const getBlackKeyStyle = (midi: number) => {
    const fb = feedbackNotes[midi];
    const pc = ((midi % 12) + 12) % 12;
    const inScale = degreeByPc.has(pc);
    const isRoot = rootPc !== null && pc === rootPc;
    const isSongFirst = hasKeyMap && (songFirstMidis?.has(midi) ?? false);
    const isSongUsed = hasKeyMap && (songUsedMidis?.has(midi) ?? false);

    if (fb === 'miss') return 'bg-rose-600 text-white border-rose-800';
    if (fb === 'hit') return 'bg-emerald-500 text-black border-emerald-700';
    if (activeUserNotes.has(midi)) {
      return 'bg-orange-500 text-white border-orange-300';
    }
    if (previewNoteMidi === midi) {
      return 'bg-amber-400 text-black border-amber-200';
    }
    if (expectedNotes.has(midi)) {
      return 'bg-amber-400 text-black border-amber-600 ring-2 ring-amber-300';
    }
    if (playbackNotes.has(midi)) {
      return 'bg-emerald-400 text-black border-emerald-600';
    }

    if (hasKeyMap) {
      if (isSongFirst) return 'bg-emerald-500 text-black border-emerald-300';
      if (isSongUsed) return 'bg-sky-500 text-black border-sky-300';
      return 'bg-[#121215] hover:bg-[#1f1f25] text-neutral-400 border-black';
    }

    if (hasScale) {
      if (isRoot) return 'bg-emerald-500 hover:bg-emerald-400 text-black border-emerald-300';
      if (inScale) return 'bg-sky-500 hover:bg-sky-400 text-black border-sky-300';
      return 'bg-[#121215] hover:bg-[#1f1f25] text-neutral-400 border-black';
    }

    return 'bg-[#121215] hover:bg-[#1f1f25] text-neutral-300 border-black';
  };

  const startOctave = 3 + octaveOffset;
  const endOctave = startOctave + 2;

  return (
    <div className="flex flex-col w-full bg-[#0b0b0d] border-t border-[#26262c] shrink-0 select-none">
      {/* Понятная легенда цветов в 1 строку прямо над клавишами */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-1 bg-[#101014] border-b border-[#202027] text-[11px] text-neutral-300">
        <div className="flex flex-wrap items-center gap-3.5">
          {hasScale && scaleOption ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-emerald-400 inline-block" />
                <strong className="text-white">Тоника ({scaleOption.rootNameRu})</strong> — главная нота («дом»)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-sky-300 inline-block" />
                <span>Ноты гаммы (можно играть)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-orange-500 inline-block" />
                <span>Ты нажал</span>
              </span>
              <span className="hidden md:inline-flex items-center gap-1.5 text-neutral-400">
                <span className="w-3 h-3 rounded-xs bg-[#f4f4f6] border border-neutral-500 inline-block" />
                <span>Обычные — вне гаммы</span>
              </span>
            </>
          ) : hasKeyMap ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-emerald-400 inline-block" />
                <strong className="text-white">Старт</strong> — первая нота мелодии
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-sky-300 inline-block" />
                <span>Участвуют в этой партии (можно размять пальцы до старта)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-orange-500 inline-block" />
                <span>Ты нажал</span>
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-orange-500 inline-block" />
                <span>Нажатая тобой клавиша</span>
              </span>
              <span className="text-neutral-500">
                Диапазон: До{startOctave}–До{endOctave} (25 клавиш Launchkey)
              </span>
            </>
          )}
        </div>

        <span className="text-[10px] font-mono text-neutral-500 hidden sm:inline">
          До{startOctave}–До{endOctave}
        </span>
      </div>

      {/* Корпус клавиатуры */}
      <div className="flex w-full h-40 sm:h-44">
        {/* Левая аппаратная секция Novation Launchkey Mini MK3 (PITCH / MOD / OCTAVE) */}
        <div className="hidden sm:flex flex-col justify-between w-24 px-2 py-2 bg-[#111114] border-r border-[#24242a] shrink-0">
          <div className="flex items-center justify-center gap-3 flex-1 min-h-0">
            {/* Pitch Bend Touch Strip */}
            <div className="flex flex-col items-center h-full">
              <div
                className="relative w-3 flex-1 rounded-sm bg-[#08080a] border border-[#2a2a32] overflow-hidden cursor-ns-resize"
                title="Pitch Bend (сенсорная полоска Launchkey)"
                onPointerDown={(e) => {
                  if (!onPitchBendChange) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const norm = 1 - ((e.clientY - rect.top) / rect.height) * 2;
                  onPitchBendChange(Math.max(-1, Math.min(1, norm)));
                }}
                onPointerUp={() => onPitchBendChange?.(0)}
                onPointerLeave={() => {
                  if (pitchBend !== 0) onPitchBendChange?.(0);
                }}
              >
                <div className="absolute left-0 right-0 top-1/2 h-px bg-[#2f2f38]" />
                <div
                  className="absolute left-0.5 right-0.5 h-2 rounded-xs bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.9)] transition-all duration-75"
                  style={{ top: `calc(${(1 - pitchBend) * 50}% - 4px)` }}
                />
              </div>
              <span className="text-[8px] font-bold tracking-widest text-neutral-400 mt-1 leading-none">
                PITCH
              </span>
            </div>

            {/* Mod Touch Strip */}
            <div className="flex flex-col items-center h-full">
              <div
                className="relative w-3 flex-1 rounded-sm bg-[#08080a] border border-[#2a2a32] overflow-hidden cursor-ns-resize"
                title="Modulation / Вибрато (сенсорная полоска Launchkey)"
                onPointerDown={(e) => {
                  if (!onModWheelChange) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const norm = 1 - (e.clientY - rect.top) / rect.height;
                  onModWheelChange(Math.max(0, Math.min(1, norm)));
                }}
                onPointerMove={(e) => {
                  if (e.buttons !== 1 || !onModWheelChange) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const norm = 1 - (e.clientY - rect.top) / rect.height;
                  onModWheelChange(Math.max(0, Math.min(1, norm)));
                }}
              >
                <div
                  className="absolute left-0 right-0 bottom-0 bg-emerald-500/85 shadow-[0_0_8px_rgba(34,197,94,0.6)] transition-all duration-75"
                  style={{ height: `${Math.round(modWheel * 100)}%` }}
                />
              </div>
              <span className="text-[8px] font-bold tracking-widest text-neutral-400 mt-1 leading-none">
                MOD
              </span>
            </div>
          </div>

          {/* Кнопки Octave ◀ ▶ и аккуратная подпись октавы (без обрезания!) */}
          <div className="mt-1.5 pt-1.5 border-t border-[#24242a] shrink-0">
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                disabled={!canShiftOctave || octaveOffset <= -2}
                onClick={() => onShiftOctave(-1)}
                title={
                  canShiftOctave
                    ? 'Октава ниже (или нажми Octave − на Launchkey)'
                    : 'В тренировке клавиатура закреплена на До3–До5'
                }
                className={`flex-1 flex items-center justify-center py-1 rounded-sm border text-[10px] font-bold transition-colors ${
                  octaveOffset < 0
                    ? 'bg-white border-white text-black'
                    : 'bg-[#1a1a1f] hover:bg-[#26262e] border-[#30303a] text-neutral-300'
                } disabled:opacity-30 cursor-pointer`}
              >
                <ChevronLeft className="w-3 h-3" />
              </button>
              <button
                type="button"
                disabled={!canShiftOctave || octaveOffset >= 2}
                onClick={() => onShiftOctave(1)}
                title={
                  canShiftOctave
                    ? 'Октава выше (или нажми Octave + на Launchkey)'
                    : 'В тренировке клавиатура закреплена на До3–До5'
                }
                className={`flex-1 flex items-center justify-center py-1 rounded-sm border text-[10px] font-bold transition-colors ${
                  octaveOffset > 0
                    ? 'bg-white border-white text-black'
                    : 'bg-[#1a1a1f] hover:bg-[#26262e] border-[#30303a] text-neutral-300'
                } disabled:opacity-30 cursor-pointer`}
              >
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
            <div className="text-[10px] font-mono text-center text-neutral-300 mt-1 leading-none">
              До{startOctave}–До{endOctave}
            </div>
          </div>
        </div>

        {/* 25 клавиш (touch-none для мультитача на телефоне/планшете) */}
        <div className="relative flex-1 h-full overflow-hidden touch-none">
          {/* Белые клавиши */}
          {whiteKeys.map((k) => {
            const pc = ((k.midi % 12) + 12) % 12;
            const degree = degreeByPc.get(pc);
            const isSongFirst = hasKeyMap && (songFirstMidis?.has(k.midi) ?? false);
            const pcKeyChar = MIDI_TO_PC_KEY_LABEL[k.midi - octaveOffset * 12];

            return (
              <button
                key={k.midi}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onPressKey(k.midi);
                }}
                onPointerUp={() => onReleaseKey(k.midi)}
                onPointerCancel={() => onReleaseKey(k.midi)}
                onPointerLeave={() => {
                  if (activeUserNotes.has(k.midi)) onReleaseKey(k.midi);
                }}
                style={{
                  left: `${k.xPercent}%`,
                  width: `${k.widthPercent}%`,
                }}
                className={`absolute top-0 bottom-0 border-r border-b rounded-b-sm flex flex-col justify-end items-center pb-1.5 sm:pb-2 transition-colors duration-75 cursor-pointer touch-none ${getWhiteKeyStyle(
                  k.midi
                )}`}
              >
                {hasScale && degree === 1 && (
                  <span className="mb-1 px-1 py-0.5 rounded bg-black text-emerald-400 text-[9px] font-black leading-none pointer-events-none">
                    1
                  </span>
                )}

                {hasKeyMap && isSongFirst && (
                  <span className="mb-1 px-1 py-0.5 rounded bg-black text-emerald-400 text-[8px] font-black uppercase leading-none pointer-events-none">
                    Старт
                  </span>
                )}

                {showPcKeys && pcKeyChar && (
                  <span className="mb-0.5 px-1 rounded bg-black/15 text-[9px] font-mono font-bold leading-tight pointer-events-none">
                    {pcKeyChar}
                  </span>
                )}

                {showLabels && (
                  <span className="text-[10px] sm:text-xs font-semibold tracking-tight leading-none pointer-events-none">
                    {pc === 0 ? k.octaveLabel : k.label}
                  </span>
                )}
              </button>
            );
          })}

          {/* Чёрные клавиши (всегда плотные, без прозрачности) */}
          {blackKeys.map((k) => {
            const pc = ((k.midi % 12) + 12) % 12;
            const degree = degreeByPc.get(pc);
            const pcKeyChar = MIDI_TO_PC_KEY_LABEL[k.midi - octaveOffset * 12];

            return (
              <button
                key={k.midi}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onPressKey(k.midi);
                }}
                onPointerUp={() => onReleaseKey(k.midi)}
                onPointerCancel={() => onReleaseKey(k.midi)}
                onPointerLeave={() => {
                  if (activeUserNotes.has(k.midi)) onReleaseKey(k.midi);
                }}
                style={{
                  left: `${k.xPercent}%`,
                  width: `${k.widthPercent}%`,
                }}
                className={`absolute top-0 h-[60%] z-10 border rounded-b-sm flex flex-col justify-end items-center pb-1.5 shadow-md transition-colors duration-75 cursor-pointer touch-none ${getBlackKeyStyle(
                  k.midi
                )}`}
              >
                {hasScale && degree === 1 && (
                  <span className="mb-1 px-1 py-0.5 rounded bg-black text-emerald-400 text-[8px] font-black leading-none pointer-events-none">
                    1
                  </span>
                )}

                {showPcKeys && pcKeyChar && (
                  <span className="mb-0.5 px-1 rounded bg-white/15 text-[8px] font-mono font-bold leading-tight pointer-events-none">
                    {pcKeyChar}
                  </span>
                )}

                {showLabels && (
                  <span className="text-[8px] sm:text-[10px] font-semibold leading-none pointer-events-none">
                    {k.label}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
