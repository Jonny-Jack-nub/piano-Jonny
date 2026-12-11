import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { buildKeyboard25Layout } from '../utils/keyboardLayout';
import { getScaleNoteSets } from '../utils/scales';

interface PianoKeyboard25Props {
  activeUserNotes: Set<number>;
  expectedNotes: Set<number>;
  playbackNotes: Set<number>;
  feedbackNotes: Record<number, 'hit' | 'miss'>;
  showLabels: boolean;
  octaveOffset: number; // 0 = До3–До5
  canShiftOctave: boolean;
  onShiftOctave: (delta: number) => void;
  pitchBend: number; // -1..+1
  modWheel: number; // 0..1
  onPitchBendChange?: (val: number) => void;
  onModWheelChange?: (val: number) => void;
  scaleId?: string;
  onPressKey: (midi: number) => void;
  onReleaseKey: (midi: number) => void;
}

export const PianoKeyboard25: React.FC<PianoKeyboard25Props> = ({
  activeUserNotes,
  expectedNotes,
  playbackNotes,
  feedbackNotes,
  showLabels,
  octaveOffset,
  canShiftOctave,
  onShiftOctave,
  pitchBend,
  modWheel,
  onPitchBendChange,
  onModWheelChange,
  scaleId = 'none',
  onPressKey,
  onReleaseKey,
}) => {
  const layout = useMemo(() => buildKeyboard25Layout(octaveOffset), [octaveOffset]);
  const whiteKeys = useMemo(() => layout.filter((k) => !k.isBlack), [layout]);
  const blackKeys = useMemo(() => layout.filter((k) => k.isBlack), [layout]);
  const { inScalePcs, rootPc } = useMemo(() => getScaleNoteSets(scaleId), [scaleId]);

  const getWhiteKeyStyle = (midi: number) => {
    const fb = feedbackNotes[midi];
    const pc = ((midi % 12) + 12) % 12;
    const inScale = inScalePcs.has(pc);
    const isRoot = rootPc !== null && pc === rootPc;

    if (fb === 'miss') return 'bg-rose-500 text-white border-rose-700';
    if (fb === 'hit' || (activeUserNotes.has(midi) && expectedNotes.has(midi))) {
      return 'bg-emerald-400 text-slate-950 border-emerald-600 shadow-inner';
    }
    if (activeUserNotes.has(midi)) {
      return 'bg-sky-400 text-slate-950 border-sky-600 shadow-inner';
    }
    if (expectedNotes.has(midi)) {
      return 'bg-amber-300 text-slate-950 border-amber-500 ring-2 ring-amber-400/70';
    }
    if (playbackNotes.has(midi)) {
      return 'bg-indigo-400 text-slate-950 border-indigo-600';
    }
    if (isRoot) {
      return 'bg-indigo-100 hover:bg-indigo-50 text-indigo-950 border-indigo-400';
    }
    if (inScale) {
      return 'bg-sky-50 hover:bg-white text-slate-800 border-sky-300';
    }
    if (inScalePcs.size > 0) {
      return 'bg-slate-200/80 hover:bg-slate-100 text-slate-400 border-slate-400';
    }
    return 'bg-slate-100 hover:bg-white text-slate-700 border-slate-400';
  };

  const getBlackKeyStyle = (midi: number) => {
    const fb = feedbackNotes[midi];
    const pc = ((midi % 12) + 12) % 12;
    const inScale = inScalePcs.has(pc);
    const isRoot = rootPc !== null && pc === rootPc;

    if (fb === 'miss') return 'bg-rose-600 text-white border-rose-800';
    if (fb === 'hit' || (activeUserNotes.has(midi) && expectedNotes.has(midi))) {
      return 'bg-emerald-500 text-slate-950 border-emerald-700';
    }
    if (activeUserNotes.has(midi)) {
      return 'bg-sky-500 text-slate-950 border-sky-700';
    }
    if (expectedNotes.has(midi)) {
      return 'bg-amber-400 text-slate-950 border-amber-600 ring-2 ring-amber-300';
    }
    if (playbackNotes.has(midi)) {
      return 'bg-indigo-500 text-white border-indigo-700';
    }
    if (isRoot) {
      return 'bg-indigo-700 hover:bg-indigo-600 text-white border-indigo-900';
    }
    if (inScale) {
      return 'bg-slate-800 hover:bg-slate-700 text-sky-200 border-sky-500/50';
    }
    return 'bg-slate-900 hover:bg-slate-800 text-slate-400 border-slate-950';
  };

  const startOctave = 3 + octaveOffset;
  const endOctave = startOctave + 2;

  return (
    <div className="flex w-full h-36 sm:h-44 select-none bg-slate-950 border-t border-slate-800 shrink-0">
      {/* Левая аппаратная панель в стиле Novation Launchkey Mini MK3 (Pitch / Mod / Octave) */}
      <div className="hidden sm:flex flex-col justify-between w-24 px-2 py-2 bg-slate-900 border-r border-slate-800 shrink-0">
        {/* Полоски Pitch & Mod */}
        <div className="flex items-center justify-center gap-2.5 flex-1">
          {/* Pitch Bend Strip */}
          <div className="flex flex-col items-center h-full">
            <div
              className="relative w-3.5 flex-1 rounded-full bg-slate-950 border border-slate-700 overflow-hidden cursor-ns-resize"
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
              {/* Центральная метка */}
              <div className="absolute left-0 right-0 top-1/2 h-px bg-slate-700" />
              {/* Индикатор Pitch */}
              <div
                className="absolute left-0.5 right-0.5 h-2 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)] transition-all duration-75"
                style={{ top: `calc(${(1 - pitchBend) * 50}% - 4px)` }}
              />
            </div>
            <span className="text-[9px] font-bold text-slate-500 mt-1">PITCH</span>
          </div>

          {/* Mod Wheel Strip */}
          <div className="flex flex-col items-center h-full">
            <div
              className="relative w-3.5 flex-1 rounded-full bg-slate-950 border border-slate-700 overflow-hidden cursor-ns-resize"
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
                className="absolute left-0 right-0 bottom-0 bg-indigo-500/80 transition-all duration-75"
                style={{ height: `${Math.round(modWheel * 100)}%` }}
              />
            </div>
            <span className="text-[9px] font-bold text-slate-500 mt-1">MOD</span>
          </div>
        </div>

        {/* Кнопки Octave - / + */}
        <div className="mt-1.5 pt-1.5 border-t border-slate-800">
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
              className={`flex-1 flex items-center justify-center py-1 rounded border text-[10px] font-bold transition-colors ${
                octaveOffset < 0
                  ? 'bg-indigo-600 border-indigo-400 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
              } disabled:opacity-35 cursor-pointer`}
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
              className={`flex-1 flex items-center justify-center py-1 rounded border text-[10px] font-bold transition-colors ${
                octaveOffset > 0
                  ? 'bg-indigo-600 border-indigo-400 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
              } disabled:opacity-35 cursor-pointer`}
            >
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          <div className="text-[9px] font-mono text-center text-slate-400 mt-1">
            До{startOctave}–До{endOctave}
          </div>
        </div>
      </div>

      {/* 25 клавиш */}
      <div className="relative flex-1 h-full overflow-hidden">
        {/* Белые клавиши */}
        {whiteKeys.map((k) => {
          const pc = ((k.midi % 12) + 12) % 12;
          const isRoot = rootPc !== null && pc === rootPc;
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
              className={`absolute top-0 bottom-0 border-r border-b rounded-b-md flex flex-col justify-end items-center pb-2 transition-colors duration-75 cursor-pointer ${getWhiteKeyStyle(
                k.midi
              )}`}
            >
              {isRoot && (
                <span className="w-2 h-2 rounded-full bg-indigo-500 mb-1 pointer-events-none" />
              )}
              {showLabels && (
                <span className="text-[11px] sm:text-xs font-semibold tracking-tight leading-none pointer-events-none">
                  {pc === 0 ? k.octaveLabel : k.label}
                </span>
              )}
            </button>
          );
        })}

        {/* Чёрные клавиши */}
        {blackKeys.map((k) => {
          const pc = ((k.midi % 12) + 12) % 12;
          const isRoot = rootPc !== null && pc === rootPc;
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
              className={`absolute top-0 h-[62%] z-10 border rounded-b-md flex flex-col justify-end items-center pb-1.5 shadow-md transition-colors duration-75 cursor-pointer ${getBlackKeyStyle(
                k.midi
              )}`}
            >
              {isRoot && (
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-300 mb-1 pointer-events-none" />
              )}
              {showLabels && (
                <span className="text-[9px] sm:text-[10px] font-semibold leading-none pointer-events-none">
                  {k.label}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
