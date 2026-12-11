import { midiToRuName } from './notes';

const EN_ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const RU_ROOTS = ['До', 'До#', 'Ре', 'Ре#', 'Ми', 'Фа', 'Фа#', 'Соль', 'Соль#', 'Ля', 'Ля#', 'Си'] as const;

interface ChordTemplate {
  intervals: number[];
  symbol: string;
  ruQuality: string;
}

const CHORD_TEMPLATES: ChordTemplate[] = [
  // Трезвучия и базовые
  { intervals: [0, 4, 7], symbol: '', ruQuality: 'мажор' },
  { intervals: [0, 3, 7], symbol: 'm', ruQuality: 'минор' },
  { intervals: [0, 3, 6], symbol: 'dim', ruQuality: 'уменьшённый' },
  { intervals: [0, 4, 8], symbol: 'aug', ruQuality: 'увеличенный' },
  { intervals: [0, 2, 7], symbol: 'sus2', ruQuality: 'sus2' },
  { intervals: [0, 5, 7], symbol: 'sus4', ruQuality: 'sus4' },
  // Септаккорды
  { intervals: [0, 4, 7, 11], symbol: 'maj7', ruQuality: 'мажорный септ' },
  { intervals: [0, 4, 7, 10], symbol: '7', ruQuality: 'доминантсепт' },
  { intervals: [0, 3, 7, 10], symbol: 'm7', ruQuality: 'минорный септ' },
  { intervals: [0, 3, 7, 11], symbol: 'm(maj7)', ruQuality: 'минорный маж7' },
  { intervals: [0, 3, 6, 10], symbol: 'm7b5', ruQuality: 'полууменьшённый' },
  { intervals: [0, 3, 6, 9], symbol: 'dim7', ruQuality: 'уменьшённый септ' },
  // Секстаккорды и add9
  { intervals: [0, 4, 7, 9], symbol: '6', ruQuality: 'мажор6' },
  { intervals: [0, 3, 7, 9], symbol: 'm6', ruQuality: 'минор6' },
  { intervals: [0, 2, 4, 7], symbol: 'add9', ruQuality: 'add9' },
  { intervals: [0, 2, 3, 7], symbol: 'm(add9)', ruQuality: 'm(add9)' },
  // Квинтаккорд (2 ноты)
  { intervals: [0, 7], symbol: '5', ruQuality: 'квинта (power)' },
];

export interface DetectedChord {
  symbol: string;
  ruLabel: string;
  notesLabel: string;
  isInversion: boolean;
}

export function detectChord(midiNotes: Iterable<number>): DetectedChord | null {
  const sorted = Array.from(new Set(midiNotes)).sort((a, b) => a - b);
  if (sorted.length === 0) return null;

  const notesLabel = sorted.map((m) => midiToRuName(m, true)).join(' · ');

  if (sorted.length === 1) {
    const pc = ((sorted[0] % 12) + 12) % 12;
    return {
      symbol: EN_ROOTS[pc],
      ruLabel: `Нота ${midiToRuName(sorted[0], true)}`,
      notesLabel,
      isInversion: false,
    };
  }

  const bassPc = ((sorted[0] % 12) + 12) % 12;
  const uniquePcs = Array.from(new Set(sorted.map((m) => ((m % 12) + 12) % 12)));

  if (uniquePcs.length === 1) {
    return {
      symbol: `${EN_ROOTS[bassPc]} (окт.)`,
      ruLabel: `${RU_ROOTS[bassPc]} в октаву`,
      notesLabel,
      isInversion: false,
    };
  }

  // Пробуем сначала басовую ноту как тонику, затем остальные (обращения)
  const candidateRoots = [bassPc, ...uniquePcs.filter((pc) => pc !== bassPc)];

  for (const root of candidateRoots) {
    const intervals = uniquePcs
      .map((pc) => (pc - root + 12) % 12)
      .sort((a, b) => a - b);

    for (const tpl of CHORD_TEMPLATES) {
      if (
        tpl.intervals.length === intervals.length &&
        tpl.intervals.every((v, idx) => v === intervals[idx])
      ) {
        const isInversion = root !== bassPc;
        const slash = isInversion ? `/${EN_ROOTS[bassPc]}` : '';
        const ruInv = isInversion ? ` (бас ${RU_ROOTS[bassPc]})` : '';
        return {
          symbol: `${EN_ROOTS[root]}${tpl.symbol}${slash}`,
          ruLabel: `${RU_ROOTS[root]} ${tpl.ruQuality}${ruInv}`,
          notesLabel,
          isInversion,
        };
      }
    }
  }

  return {
    symbol: sorted.map((m) => EN_ROOTS[((m % 12) + 12) % 12]).join(' + '),
    ruLabel: 'Созвучие',
    notesLabel,
    isInversion: false,
  };
}
