import React from 'react';
import { Award, RotateCcw, X } from 'lucide-react';
import type { PracticeResult, SongBestScore } from '../types/music';

interface ResultModalProps {
  result: PracticeResult | null;
  bestScore?: SongBestScore;
  onRetry: () => void;
  onClose: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  result,
  bestScore,
  onRetry,
  onClose,
}) => {
  if (!result) return null;

  const modeLabel = result.mode === 'wait' ? 'Ожидание' : 'В потоке (строгий)';

  const getFeedbackText = (acc: number) => {
    if (acc >= 95) return 'Отлично! Чистое попадание, ровный ритм и уверенное удержание нот.';
    if (acc >= 80) return 'Хороший результат! Попробуй прогнать сложные такты в петле A–B.';
    if (acc >= 60) return 'Неплохо для разминки. Снизь темп до 70% и следи за длительностью нот.';
    return 'Хорошее начало! Потренируйся в режиме «Ожидание», чтобы запомнить клавиши без промахов.';
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Итог тренировки</h3>
              <p className="text-xs text-slate-400">
                {result.songTitle} · {modeLabel}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-3">
          <div className="bg-slate-800/80 rounded-xl p-3 text-center">
            <div className="text-2xl font-bold text-emerald-400">{result.accuracy}%</div>
            <div className="text-[11px] text-slate-400">Точность</div>
          </div>
          <div className="bg-slate-800/80 rounded-xl p-3 text-center">
            <div className="text-2xl font-bold text-sky-400">
              {result.hits}/{result.totalNotes}
            </div>
            <div className="text-[11px] text-slate-400">Попаданий</div>
          </div>
          <div className="bg-slate-800/80 rounded-xl p-3 text-center">
            <div className="text-2xl font-bold text-amber-400">
              {bestScore ? `${bestScore.bestAccuracy}%` : `${result.accuracy}%`}
            </div>
            <div className="text-[11px] text-slate-400">Рекорд</div>
          </div>
        </div>

        {/* Подробная статистика: ошибки, удержание, тайминг, комбо */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4 text-center text-xs">
          <div className="bg-slate-800/50 border border-slate-800 rounded-lg py-2 px-1">
            <div className="font-bold text-rose-400">{result.wrongPresses}</div>
            <div className="text-[10px] text-slate-400">Лишних нажатий</div>
          </div>
          <div className="bg-slate-800/50 border border-slate-800 rounded-lg py-2 px-1">
            <div className="font-bold text-yellow-400">{result.shortHolds}</div>
            <div className="text-[10px] text-slate-400">Рано отпущено</div>
          </div>
          <div className="bg-slate-800/50 border border-slate-800 rounded-lg py-2 px-1">
            <div className="font-bold text-indigo-300">
              {result.avgTimingMs !== null ? `${result.avgTimingMs} мс` : '—'}
            </div>
            <div className="text-[10px] text-slate-400">Ср. отклонение</div>
          </div>
          <div className="bg-slate-800/50 border border-slate-800 rounded-lg py-2 px-1">
            <div className="font-bold text-emerald-300">×{result.maxCombo}</div>
            <div className="text-[10px] text-slate-400">Макс. серия</div>
          </div>
        </div>

        <p className="text-sm text-slate-300 mb-3">{getFeedbackText(result.accuracy)}</p>

        {result.weakBars.length > 0 && (
          <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 mb-4 text-xs text-rose-200">
            <span className="font-semibold">Сложные такты:</span>{' '}
            {result.weakBars.slice(0, 6).join(', ')} — удобно поставить петлю A–B именно на них.
          </div>
        )}

        <div className="flex gap-3 mt-5">
          <button
            onClick={onRetry}
            className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Повторить
          </button>
          <button
            onClick={onClose}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold py-2.5 px-4 rounded-xl cursor-pointer transition-colors"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
};
