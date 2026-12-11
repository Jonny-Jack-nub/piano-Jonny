import React, { useEffect, useRef, useState } from 'react';
import type { ParsedNote, PracticeMode } from '../types/music';
import { KEYBOARD_25_LAYOUT, KEY_LAYOUT_BY_MIDI } from '../utils/keyboardLayout';

interface FallingNotesCanvasProps {
  notes: ParsedNote[];
  currentTime: number;
  barTimes: number[];
  loopRange: [number, number] | null; // [startSec, endSec]
  mode: PracticeMode;
  showLabels: boolean;
  hitNoteIds: Set<string>;
  shortHoldNoteIds: Set<string>;
  missedNoteIds: Set<string>;
  expectedNoteIds: Set<string>;
  lookaheadSeconds?: number;
}

export const FallingNotesCanvas: React.FC<FallingNotesCanvasProps> = ({
  notes,
  currentTime,
  barTimes,
  loopRange,
  mode,
  showLabels,
  hitNoteIds,
  shortHoldNoteIds,
  missedNoteIds,
  expectedNoteIds,
  lookaheadSeconds = 3.0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 800, h: 400 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      setSize({
        w: Math.max(300, Math.floor(rect.width)),
        h: Math.max(200, Math.floor(rect.height)),
      });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    const width = size.w;
    const height = size.h;

    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Фон (матовый чёрный Launchkey)
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, width, height);

    // Вертикальные направляющие по белым клавишам и лёгкая подсветка чёрных полос
    for (const k of KEYBOARD_25_LAYOUT) {
      const x = (k.xPercent / 100) * width;
      const w = (k.widthPercent / 100) * width;
      if (!k.isBlack) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
        ctx.fillRect(x, 0, w, height);
      }
    }

    const pxPerSec = height / lookaheadSeconds;

    // Подсветка области петли Loop A-B
    if (loopRange) {
      const [loopStart, loopEnd] = loopRange;
      const yBottom = height - (loopStart - currentTime) * pxPerSec;
      const yTop = height - (loopEnd - currentTime) * pxPerSec;
      const clampTop = Math.max(0, yTop);
      const clampBot = Math.min(height, yBottom);
      if (clampBot > clampTop) {
        ctx.fillStyle = 'rgba(34, 197, 94, 0.08)';
        ctx.fillRect(0, clampTop, width, clampBot - clampTop);
      }
    }

    // Горизонтальные линии тактов
    ctx.font = '600 11px Inter, sans-serif';
    for (let i = 0; i < barTimes.length; i++) {
      const bt = barTimes[i];
      const dt = bt - currentTime;
      if (dt < -0.2 || dt > lookaheadSeconds + 0.2) continue;
      const y = height - dt * pxPerSec;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();

      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.fillText(`Такт ${i + 1}`, 8, y - 4);
    }

    // Падающие ноты
    for (const note of notes) {
      const noteEnd = note.time + note.duration;
      if (noteEnd < currentTime - 0.15 || note.time > currentTime + lookaheadSeconds) {
        continue;
      }

      const layout = KEY_LAYOUT_BY_MIDI[note.midi];
      if (!layout) continue;

      const x = (layout.xPercent / 100) * width + 1.5;
      const w = Math.max(8, (layout.widthPercent / 100) * width - 3);
      const yBottom = height - (note.time - currentTime) * pxPerSec;
      const barH = Math.max(16, note.duration * pxPerSec - 2);
      const yTop = yBottom - barH;

      let fill = layout.isBlack ? '#a855f7' : '#e4e4e7';
      let border = layout.isBlack ? '#c084fc' : '#ffffff';

      if (shortHoldNoteIds.has(note.id)) {
        fill = '#eab308';
        border = '#fde047';
      } else if (hitNoteIds.has(note.id)) {
        fill = '#10b981';
        border = '#34d399';
      } else if (missedNoteIds.has(note.id)) {
        fill = '#f43f5e';
        border = '#fb7185';
      } else if (expectedNoteIds.has(note.id) && mode === 'wait') {
        fill = '#f59e0b';
        border = '#fcd34d';
      }

      const radius = Math.min(6, w / 3, barH / 3);
      ctx.beginPath();
      ctx.roundRect(x, yTop, w, barH, radius);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = border;
      ctx.stroke();

      if (showLabels && barH >= 18) {
        ctx.fillStyle = '#020617';
        ctx.font = '700 11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(note.name, x + w / 2, Math.min(height - 3, yBottom - 3));
      }
    }

    // Линия удара (Hit line) в самом низу перед клавишами
    ctx.fillStyle = 'rgba(248, 250, 252, 0.35)';
    ctx.fillRect(0, height - 3, width, 3);

    ctx.restore();
  }, [
    size,
    notes,
    currentTime,
    barTimes,
    loopRange,
    mode,
    showLabels,
    hitNoteIds,
    shortHoldNoteIds,
    missedNoteIds,
    expectedNoteIds,
    lookaheadSeconds,
  ]);

  return (
    <div ref={containerRef} className="relative flex-1 w-full min-h-[240px] overflow-hidden">
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};
