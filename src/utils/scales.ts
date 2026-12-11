export interface ScaleChordPad {
  symbol: string;
  ruName: string;
  midis: number[]; // базовые MIDI-ноты в районе До3–До5
  padColor: string; // RGB LED цвет пэда
}

export interface ScaleOption {
  id: string;
  stage: string;
  label: string;
  shortHint: string;
  rootPc: number; // 0 = C, 9 = A, ...
  intervals: number[];
  chords: ScaleChordPad[];
}

export const SCALE_OPTIONS: ScaleOption[] = [
  {
    id: 'none',
    stage: 'Выкл',
    label: 'Без подсветки гаммы',
    shortHint: 'Показаны базовые аккорды До мажора для быстрой разминки.',
    rootPc: 0,
    intervals: [],
    chords: [
      { symbol: 'C', ruName: 'До мажор', midis: [60, 64, 67], padColor: 'emerald' },
      { symbol: 'Am', ruName: 'Ля минор', midis: [57, 60, 64], padColor: 'sky' },
      { symbol: 'F', ruName: 'Фа мажор', midis: [53, 57, 60], padColor: 'amber' },
      { symbol: 'G', ruName: 'Соль мажор', midis: [55, 59, 62], padColor: 'violet' },
      { symbol: 'Dm', ruName: 'Ре минор', midis: [50, 53, 57], padColor: 'rose' },
      { symbol: 'Em', ruName: 'Ми минор', midis: [52, 55, 59], padColor: 'cyan' },
    ],
  },
  {
    id: 'c_major',
    stage: 'Этап 1 · Белые клавиши',
    label: 'До мажор (C)',
    shortHint: '0 чёрных клавиш — фундамент музыки, светлое звучание.',
    rootPc: 0,
    intervals: [0, 2, 4, 5, 7, 9, 11],
    chords: [
      { symbol: 'C', ruName: 'До мажор (I)', midis: [60, 64, 67], padColor: 'emerald' },
      { symbol: 'Dm', ruName: 'Ре минор (ii)', midis: [50, 53, 57], padColor: 'sky' },
      { symbol: 'Em', ruName: 'Ми минор (iii)', midis: [52, 55, 59], padColor: 'cyan' },
      { symbol: 'F', ruName: 'Фа мажор (IV)', midis: [53, 57, 60], padColor: 'amber' },
      { symbol: 'G', ruName: 'Соль мажор (V)', midis: [55, 59, 62], padColor: 'violet' },
      { symbol: 'Am', ruName: 'Ля минор (vi)', midis: [57, 60, 64], padColor: 'rose' },
    ],
  },
  {
    id: 'a_minor',
    stage: 'Этап 1 · Белые клавиши',
    label: 'Ля минор (Am)',
    shortHint: '0 чёрных клавиш — главная тональность поп-музыки и электроники.',
    rootPc: 9,
    intervals: [0, 2, 3, 5, 7, 8, 10],
    chords: [
      { symbol: 'Am', ruName: 'Ля минор (i)', midis: [57, 60, 64], padColor: 'emerald' },
      { symbol: 'F', ruName: 'Фа мажор (VI)', midis: [53, 57, 60], padColor: 'amber' },
      { symbol: 'C', ruName: 'До мажор (III)', midis: [60, 64, 67], padColor: 'sky' },
      { symbol: 'G', ruName: 'Соль мажор (VII)', midis: [55, 59, 62], padColor: 'violet' },
      { symbol: 'Dm', ruName: 'Ре минор (iv)', midis: [50, 53, 57], padColor: 'rose' },
      { symbol: 'Em', ruName: 'Ми минор (v)', midis: [52, 55, 59], padColor: 'cyan' },
    ],
  },
  {
    id: 'a_pentatonic',
    stage: 'Этап 2 · Импровизация',
    label: 'Пентатоника Ля минор',
    shortHint: 'Всего 5 нот (Ля–До–Ре–Ми–Соль) — невозможно сфальшивить!',
    rootPc: 9,
    intervals: [0, 3, 5, 7, 10],
    chords: [
      { symbol: 'Am', ruName: 'Ля минор', midis: [57, 60, 64], padColor: 'emerald' },
      { symbol: 'Am7', ruName: 'Ля минор 7', midis: [57, 60, 64, 67], padColor: 'cyan' },
      { symbol: 'C', ruName: 'До мажор', midis: [60, 64, 67], padColor: 'sky' },
      { symbol: 'Dm', ruName: 'Ре минор', midis: [50, 53, 57], padColor: 'amber' },
      { symbol: 'Em', ruName: 'Ми минор', midis: [52, 55, 59], padColor: 'violet' },
      { symbol: 'G', ruName: 'Соль мажор', midis: [55, 59, 62], padColor: 'rose' },
    ],
  },
  {
    id: 'a_blues',
    stage: 'Этап 2 · Импровизация',
    label: 'Блюзовая Ля (A Blues)',
    shortHint: 'Пентатоника + 1 «блюзовая» чёрная клавиша (Ре#) для драйва.',
    rootPc: 9,
    intervals: [0, 3, 5, 6, 7, 10],
    chords: [
      { symbol: 'Am', ruName: 'Ля минор', midis: [57, 60, 64], padColor: 'emerald' },
      { symbol: 'A7', ruName: 'Ля7 (блюз)', midis: [57, 61, 64, 67], padColor: 'amber' },
      { symbol: 'D7', ruName: 'Ре7 (блюз)', midis: [50, 54, 57, 60], padColor: 'sky' },
      { symbol: 'E7', ruName: 'Ми7 (блюз)', midis: [52, 56, 59, 62], padColor: 'rose' },
      { symbol: 'C', ruName: 'До мажор', midis: [60, 64, 67], padColor: 'cyan' },
      { symbol: 'G', ruName: 'Соль мажор', midis: [55, 59, 62], padColor: 'violet' },
    ],
  },
  {
    id: 'g_major',
    stage: 'Этап 3 · 1 чёрная клавиша',
    label: 'Соль мажор (G) / Ми минор',
    shortHint: 'Всего 1 чёрная клавиша (Фа#) — основа рока и поп-хитов.',
    rootPc: 7,
    intervals: [0, 2, 4, 5, 7, 9, 11],
    chords: [
      { symbol: 'G', ruName: 'Соль мажор (I)', midis: [55, 59, 62], padColor: 'emerald' },
      { symbol: 'Em', ruName: 'Ми минор (vi)', midis: [52, 55, 59], padColor: 'sky' },
      { symbol: 'C', ruName: 'До мажор (IV)', midis: [60, 64, 67], padColor: 'amber' },
      { symbol: 'D', ruName: 'Ре мажор (V)', midis: [50, 54, 57], padColor: 'violet' },
      { symbol: 'Am', ruName: 'Ля минор (ii)', midis: [57, 60, 64], padColor: 'cyan' },
      { symbol: 'Bm', ruName: 'Си минор (iii)', midis: [59, 62, 66], padColor: 'rose' },
    ],
  },
  {
    id: 'd_minor',
    stage: 'Этап 3 · 1 чёрная клавиша',
    label: 'Ре минор (Dm)',
    shortHint: 'Всего 1 чёрная клавиша (Ля#/Си♭) — любимый лад электроники и кино.',
    rootPc: 2,
    intervals: [0, 2, 3, 5, 7, 8, 10],
    chords: [
      { symbol: 'Dm', ruName: 'Ре минор (i)', midis: [50, 53, 57], padColor: 'emerald' },
      { symbol: 'A#', ruName: 'Си♭ мажор (VI)', midis: [58, 62, 65], padColor: 'amber' },
      { symbol: 'F', ruName: 'Фа мажор (III)', midis: [53, 57, 60], padColor: 'sky' },
      { symbol: 'C', ruName: 'До мажор (VII)', midis: [60, 64, 67], padColor: 'violet' },
      { symbol: 'Gm', ruName: 'Соль минор (iv)', midis: [55, 58, 62], padColor: 'rose' },
      { symbol: 'Am', ruName: 'Ля минор (v)', midis: [57, 60, 64], padColor: 'cyan' },
    ],
  },
];

export function getScaleInfo(scaleId: string): {
  option: ScaleOption;
  degreeByPc: Map<number, number>;
  rootPc: number | null;
} {
  const option = SCALE_OPTIONS.find((s) => s.id === scaleId) ?? SCALE_OPTIONS[0];
  const degreeByPc = new Map<number, number>();
  if (option.id === 'none') {
    return { option, degreeByPc, rootPc: null };
  }
  option.intervals.forEach((interval, idx) => {
    degreeByPc.set((option.rootPc + interval) % 12, idx + 1);
  });
  return { option, degreeByPc, rootPc: option.rootPc };
}
