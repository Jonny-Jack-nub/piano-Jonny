import React from 'react';
import { KEYBOARD_25_LAYOUT } from '../utils/keyboardLayout';

interface PianoKeyboard25Props {
  activeUserNotes: Set<number>;
  expectedNotes: Set<number>;
  playbackNotes: Set<number>;
  feedbackNotes: Record<number, 'hit' | 'miss'>;
  showLabels: boolean;
  onPressKey: (midi: number) => void;
  onReleaseKey: (midi: number) => void;
}

export const PianoKeyboard25: React.FC<PianoKeyboard25Props> = ({
  activeUserNotes,
  expectedNotes,
  playbackNotes,
  feedbackNotes,
  showLabels,
  onPressKey,
  onReleaseKey,
}) => {
  const whiteKeys = KEYBOARD_25_LAYOUT.filter((k) => !k.isBlack);
  const blackKeys = KEYBOARD_25_LAYOUT.filter((k) => k.isBlack);

  const getWhiteKeyStyle = (midi: number) => {
    const fb = feedbackNotes[midi];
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
    return 'bg-slate-100 hover:bg-white text-slate-700 border-slate-400';
  };

  const getBlackKeyStyle = (midi: number) => {
    const fb = feedbackNotes[midi];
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
    return 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-950';
  };

  return (
    <div className="relative w-full h-36 sm:h-44 select-none bg-slate-950 border-t border-slate-800 overflow-hidden shrink-0">
      {/* Белые клавиши */}
      {whiteKeys.map((k) => (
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
          {showLabels && (
            <span className="text-[11px] sm:text-xs font-semibold tracking-tight leading-none pointer-events-none">
              {k.label}
            </span>
          )}
        </button>
      ))}

      {/* Чёрные клавиши */}
      {blackKeys.map((k) => (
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
          {showLabels && (
            <span className="text-[9px] sm:text-[10px] font-semibold leading-none pointer-events-none">
              {k.label}
            </span>
          )}
        </button>
      ))}
    </div>
  );
};
