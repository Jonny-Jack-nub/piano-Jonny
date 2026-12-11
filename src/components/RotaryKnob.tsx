import React, { useRef } from 'react';
import { Radio } from 'lucide-react';

interface RotaryKnobProps {
  label: string;
  valueLabel: string;
  normalized: number; // 0..1
  color: string; // hex color for glowing arc
  ccNumber: number;
  isLearning: boolean;
  onChangeNormalized: (next: number) => void;
  onReset?: () => void;
  onToggleLearn: () => void;
  compact?: boolean;
}

const START_ANGLE = -135;
const END_ANGLE = 135;
const TOTAL_SWEEP = END_ANGLE - START_ANGLE;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  valueLabel,
  normalized,
  color,
  ccNumber,
  isLearning,
  onChangeNormalized,
  onReset,
  onToggleLearn,
  compact = false,
}) => {
  const dragStartY = useRef<number | null>(null);
  const dragStartVal = useRef<number>(normalized);

  const clamped = Math.max(0, Math.min(1, normalized));
  const currentAngle = START_ANGLE + clamped * TOTAL_SWEEP;

  const size = compact ? 58 : 76;
  const cx = size / 2;
  const cy = size / 2;
  const arcR = compact ? 23 : 30;
  const knobR = compact ? 16 : 21;

  const pointerTip = polarToCartesian(cx, cy, knobR - 3, currentAngle);
  const pointerBase = polarToCartesian(cx, cy, knobR * 0.35, currentAngle);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartY.current = e.clientY;
    dragStartVal.current = clamped;
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragStartY.current === null) return;
    const dy = dragStartY.current - e.clientY;
    const delta = dy / 130; // 130px = полный ход ручки
    onChangeNormalized(Math.max(0, Math.min(1, dragStartVal.current + delta)));
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragStartY.current !== null) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      dragStartY.current = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.04 : -0.04;
    onChangeNormalized(Math.max(0, Math.min(1, clamped + step)));
  };

  return (
    <div
      className={`flex flex-col items-center rounded-xl bg-slate-900/95 border transition-all select-none ${
        compact ? 'px-2.5 py-2' : 'px-3 py-3'
      } ${
        isLearning
          ? 'border-amber-400 ring-2 ring-amber-400/30 shadow-lg shadow-amber-500/10'
          : 'border-slate-800 hover:border-slate-700'
      }`}
    >
      <span className="text-[11px] font-bold tracking-wide text-slate-200 uppercase text-center">
        {label}
      </span>

      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={onReset}
        className="cursor-ns-resize touch-none my-1"
      >
        {/* Фоновая дуга */}
        <path
          d={describeArc(cx, cy, arcR, START_ANGLE, END_ANGLE)}
          fill="none"
          stroke="#1e293b"
          strokeWidth={compact ? 4 : 5}
          strokeLinecap="round"
        />

        {/* Активная светящаяся дуга */}
        {clamped > 0.005 && (
          <path
            d={describeArc(cx, cy, arcR, START_ANGLE, currentAngle)}
            fill="none"
            stroke={color}
            strokeWidth={compact ? 4 : 5}
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 4px ${color}80)` }}
          />
        )}

        {/* Корпус физической крутилки в стиле Launchkey */}
        <circle
          cx={cx}
          cy={cy}
          r={knobR}
          fill="#0f172a"
          stroke="#334155"
          strokeWidth={2}
        />
        <circle cx={cx} cy={cy} r={knobR - 3.5} fill="#182234" />

        {/* Белая риска-указатель */}
        <line
          x1={pointerBase.x}
          y1={pointerBase.y}
          x2={pointerTip.x}
          y2={pointerTip.y}
          stroke="#f8fafc"
          strokeWidth={2.4}
          strokeLinecap="round"
        />
      </svg>

      <span className="text-xs font-mono font-semibold text-indigo-300 leading-none mb-2">
        {valueLabel}
      </span>

      <button
        type="button"
        onClick={onToggleLearn}
        title="Нажми и покрути любую ручку на Launchkey, чтобы привязать"
        className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-semibold cursor-pointer transition-colors ${
          isLearning
            ? 'bg-amber-500 text-slate-950 animate-pulse'
            : 'bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200'
        }`}
      >
        <Radio className="w-2.5 h-2.5" />
        {isLearning ? 'Крути...' : `CC ${ccNumber}`}
      </button>
    </div>
  );
};
