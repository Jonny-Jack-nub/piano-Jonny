import React, { useRef } from 'react';
import { Radio } from 'lucide-react';

interface RotaryKnobProps {
  label: string;
  valueLabel: string;
  normalized: number; // 0..1
  color: string; // hex color for LED arc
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

  const size = compact ? 54 : 72;
  const cx = size / 2;
  const cy = size / 2;
  const arcR = compact ? 22 : 29;
  const knobR = compact ? 15.5 : 21;

  const pointerTip = polarToCartesian(cx, cy, knobR - 2.5, currentAngle);
  const pointerBase = polarToCartesian(cx, cy, knobR * 0.32, currentAngle);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartY.current = e.clientY;
    dragStartVal.current = clamped;
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragStartY.current === null) return;
    const dy = dragStartY.current - e.clientY;
    const delta = dy / 130;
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
      className={`flex flex-col items-center rounded-lg bg-[#141417] border transition-all select-none ${
        compact ? 'px-2 py-1.5' : 'px-2.5 py-2.5'
      } ${
        isLearning
          ? 'border-amber-400 ring-2 ring-amber-400/30'
          : 'border-[#26262c] hover:border-[#36363f]'
      }`}
    >
      {/* Белая шелкография как на корпусе Launchkey */}
      <span className="text-[10px] font-bold tracking-[0.08em] text-neutral-300 uppercase text-center">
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
        {/* Фоновая дорожка */}
        <path
          d={describeArc(cx, cy, arcR, START_ANGLE, END_ANGLE)}
          fill="none"
          stroke="#25252b"
          strokeWidth={compact ? 3.5 : 4}
          strokeLinecap="round"
        />

        {/* Тонкое LED-кольцо */}
        {clamped > 0.005 && (
          <path
            d={describeArc(cx, cy, arcR, START_ANGLE, currentAngle)}
            fill="none"
            stroke={color}
            strokeWidth={compact ? 3.5 : 4}
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 3px ${color}88)` }}
          />
        )}

        {/* Матовая чёрная ручка Novation */}
        <circle cx={cx} cy={cy} r={knobR} fill="#0b0b0d" stroke="#2f2f37" strokeWidth={1.8} />
        <circle cx={cx} cy={cy} r={knobR - 3} fill="#18181c" />

        {/* Чёткая белая риска */}
        <line
          x1={pointerBase.x}
          y1={pointerBase.y}
          x2={pointerTip.x}
          y2={pointerTip.y}
          stroke="#ffffff"
          strokeWidth={2.4}
          strokeLinecap="round"
        />
      </svg>

      <span className="text-[11px] font-mono font-semibold text-neutral-200 leading-none mb-1.5">
        {valueLabel}
      </span>

      <button
        type="button"
        onClick={onToggleLearn}
        title="Нажми и покрути любую ручку на Launchkey, чтобы привязать"
        className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold cursor-pointer transition-colors ${
          isLearning
            ? 'bg-amber-400 text-black animate-pulse'
            : 'bg-[#1f1f24] hover:bg-[#2a2a31] text-neutral-400 hover:text-white border border-[#2d2d35]'
        }`}
      >
        <Radio className="w-2.5 h-2.5" />
        {isLearning ? 'КРУТИ...' : `CC ${ccNumber}`}
      </button>
    </div>
  );
};
