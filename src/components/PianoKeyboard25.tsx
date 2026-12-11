import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { buildKeyboard25Layout } from '../utils/keyboardLayout';
import { getScaleInfo } from '../utils/scales';

interface PianoKeyboard25Props {
  activeUserNotes: Set<number>;
  expectedNotes: Set<number>;
  playbackNotes: Set<number>;
  feedbackNotes: Record<number, 'hit' | 'miss'>;
  previewChordMidis?: Set<number>;
  songUsedMidis?: Set<number>;
  songFirstMidis?: Set<number>;
  showSongKeyMap?: boolean;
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
  previewChordMidis,
  songUsedMidis,
  songFirstMidis,
  showSongKeyMap = false,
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
  const { degreeByPc, rootPc } = useMemo(() => getScaleInfo(scaleId), [scaleId]);

  const hasScale = degreeByPc.size > 0;
  const hasKeyMap = showSongKeyMap && !!songUsedMidis && songUsedMidis.size > 0;

  const getWhiteKeyStyle = (midi: number) => {
    const fb = feedbackNotes[midi];
    const pc = ((midi % 12) + 12) % 12;
    const degree = degreeByPc.get(pc);
    const isRoot = rootPc !== null && pc === rootPc;
    const isChordPreview = previewChordMidis?.has(midi) ?? false;
    const isSongFirst = hasKeyMap && (songFirstMidis?.has(midi) ?? false);
    const isSongUsed = hasKeyMap && (songUsedMidis?.has(midi) ?? false);

    if (fb === 'miss') return 'bg-rose-500 text-white border-rose-700';
    if (fb === 'hit' || (activeUserNotes.has(midi) && expectedNotes.has(midi))) {
      return 'bg-emerald-400 text-black border-emerald-600 shadow-inner';
    }
    if (activeUserNotes.has(midi)) {
      return 'bg-white text-black border-emerald-500 ring-2 ring-inset ring-emerald-400 shadow-inner';
    }
    if (expectedNotes.has(midi)) {
      return 'bg-amber-300 text-black border-amber-500 ring-2 ring-inset ring-amber-400';
    }
    if (playbackNotes.has(midi)) {
      return 'bg-emerald-300 text-black border-emerald-500';
    }
    if (isChordPreview) {
      return 'bg-amber-300 text-black border-amber-500 ring-2 ring-inset ring-amber-400 shadow-[inset_0_0_16px_rgba(245,158,11,0.45)]';
    }

    // Режим «Карта клавиш» до старта мелодии
    if (hasKeyMap) {
      if (isSongFirst) {
        return 'bg-emerald-200 hover:bg-emerald-100 text-black border-emerald-500 ring-2 ring-inset ring-emerald-500';
      }
      if (isSongUsed) {
        return 'bg-neutral-100 hover:bg-white text-neutral-900 border-neutral-400';
      }
      return 'bg-neutral-500/45 hover:bg-neutral-400/60 text-neutral-600 border-neutral-700';
    }

    // Явная высококонтрастная подсветка гаммы
    if (hasScale) {
      if (isRoot) {
        return 'bg-emerald-400 hover:bg-emerald-300 text-black border-emerald-600 font-bold';
      }
      if (degree === 3 || degree === 5) {
        return 'bg-sky-200 hover:bg-sky-100 text-black border-sky-400';
      }
      if (degree !== undefined) {
        return 'bg-white hover:bg-neutral-50 text-neutral-900 border-neutral-400';
      }
      // Клавиши ВНЕ гаммы — явно затемняем
      return 'bg-neutral-600/45 hover:bg-neutral-500/55 text-neutral-500 border-neutral-800';
    }

    return 'bg-[#f3f3f5] hover:bg-white text-neutral-800 border-neutral-400';
  };

  const getBlackKeyStyle = (midi: number) => {
    const fb = feedbackNotes[midi];
    const pc = ((midi % 12) + 12) % 12;
    const degree = degreeByPc.get(pc);
    const isRoot = rootPc !== null && pc === rootPc;
    const isChordPreview = previewChordMidis?.has(midi) ?? false;
    const isSongFirst = hasKeyMap && (songFirstMidis?.has(midi) ?? false);
    const isSongUsed = hasKeyMap && (songUsedMidis?.has(midi) ?? false);

    if (fb === 'miss') return 'bg-rose-600 text-white border-rose-800';
    if (fb === 'hit' || (activeUserNotes.has(midi) && expectedNotes.has(midi))) {
      return 'bg-emerald-500 text-black border-emerald-700';
    }
    if (activeUserNotes.has(midi)) {
      return 'bg-emerald-400 text-black border-emerald-600';
    }
    if (expectedNotes.has(midi)) {
      return 'bg-amber-400 text-black border-amber-600 ring-2 ring-amber-300';
    }
    if (playbackNotes.has(midi)) {
      return 'bg-emerald-500 text-black border-emerald-700';
    }
    if (isChordPreview) {
      return 'bg-amber-400 text-black border-amber-600 ring-2 ring-amber-300';
    }

    if (hasKeyMap) {
      if (isSongFirst) {
        return 'bg-emerald-500 text-black border-emerald-300 ring-2 ring-emerald-400';
      }
      if (isSongUsed) {
        return 'bg-[#1c1c22] hover:bg-[#282830] text-emerald-300 border-emerald-500/60';
      }
      return 'bg-[#09090b] text-neutral-700 border-black opacity-70';
    }

    if (hasScale) {
      if (isRoot) {
        return 'bg-emerald-500 hover:bg-emerald-400 text-black border-emerald-300';
      }
      if (degree === 3 || degree === 5) {
        return 'bg-sky-500 hover:bg-sky-400 text-black border-sky-300';
      }
      if (degree !== undefined) {
        return 'bg-neutral-700 hover:bg-neutral-600 text-white border-neutral-400';
      }
      return 'bg-[#08080a] text-neutral-700 border-black opacity-65';
    }

    return 'bg-[#111114] hover:bg-[#1e1e24] text-neutral-300 border-black';
  };

  const startOctave = 3 + octaveOffset;
  const endOctave = startOctave + 2;

  return (
    <div className="flex w-full h-36 sm:h-44 select-none bg-[#0b0b0d] border-t border-[#26262c] shrink-0">
      {/* Левая аппаратная секция Novation Launchkey Mini MK3 (PITCH / MOD / OCTAVE) */}
      <div className="hidden sm:flex flex-col justify-between w-24 px-2 py-2 bg-[#111114] border-r border-[#24242a] shrink-0">
        <div className="flex items-center justify-center gap-3 flex-1">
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
            <span className="text-[8px] font-bold tracking-widest text-neutral-400 mt-1">PITCH</span>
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
            <span className="text-[8px] font-bold tracking-widest text-neutral-400 mt-1">MOD</span>
          </div>
        </div>

        {/* Квадратные кнопки Octave ◀ ▶ как на железе */}
        <div className="mt-1.5 pt-1.5 border-t border-[#24242a]">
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
          <div className="text-[9px] font-mono text-center text-neutral-400 mt-1">
            До{startOctave}–До{endOctave}
          </div>
        </div>
      </div>

      {/* 25 клавиш */}
      <div className="relative flex-1 h-full overflow-hidden">
        {/* Белые клавиши */}
        {whiteKeys.map((k) => {
          const pc = ((k.midi % 12) + 12) % 12;
          const degree = degreeByPc.get(pc);
          const isSongFirst = hasKeyMap && (songFirstMidis?.has(k.midi) ?? false);
          const isSongUsed = hasKeyMap && (songUsedMidis?.has(k.midi) ?? false);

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
              className={`absolute top-0 bottom-0 border-r border-b rounded-b-sm flex flex-col justify-end items-center pb-2 transition-colors duration-75 cursor-pointer ${getWhiteKeyStyle(
                k.midi
              )}`}
            >
              {/* Метка ступени гаммы (1..7) */}
              {hasScale && degree !== undefined && (
                <span
                  className={`mb-1 w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black pointer-events-none ${
                    degree === 1
                      ? 'bg-black text-emerald-400'
                      : degree === 3 || degree === 5
                      ? 'bg-sky-600 text-white'
                      : 'bg-neutral-800/80 text-white'
                  }`}
                >
                  {degree}
                </span>
              )}

              {/* Метка карты мелодии до старта */}
              {hasKeyMap && isSongFirst && (
                <span className="mb-1 px-1 py-0.5 rounded bg-emerald-600 text-[8px] font-black text-white uppercase tracking-tight pointer-events-none">
                  Старт
                </span>
              )}
              {hasKeyMap && !isSongFirst && isSongUsed && (
                <span className="mb-1 w-2 h-2 rounded-full bg-emerald-500 pointer-events-none" />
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
          const degree = degreeByPc.get(pc);
          const isSongFirst = hasKeyMap && (songFirstMidis?.has(k.midi) ?? false);
          const isSongUsed = hasKeyMap && (songUsedMidis?.has(k.midi) ?? false);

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
              className={`absolute top-0 h-[62%] z-10 border rounded-b-sm flex flex-col justify-end items-center pb-1.5 shadow-md transition-colors duration-75 cursor-pointer ${getBlackKeyStyle(
                k.midi
              )}`}
            >
              {hasScale && degree !== undefined && (
                <span
                  className={`mb-1 w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-black pointer-events-none ${
                    degree === 1 ? 'bg-black text-emerald-400' : 'bg-black/75 text-white'
                  }`}
                >
                  {degree}
                </span>
              )}

              {hasKeyMap && isSongUsed && (
                <span
                  className={`mb-1 w-1.5 h-1.5 rounded-full pointer-events-none ${
                    isSongFirst ? 'bg-white' : 'bg-emerald-400'
                  }`}
                />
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
