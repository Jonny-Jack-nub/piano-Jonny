export interface ScaleOption {
  id: string;
  label: string;
  rootPc: number; // 0 = C, 9 = A, ...
  intervals: number[];
}

export const SCALE_OPTIONS: ScaleOption[] = [
  { id: 'none', label: 'Без подсветки', rootPc: 0, intervals: [] },
  { id: 'c_major', label: 'До мажор (C)', rootPc: 0, intervals: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'a_minor', label: 'Ля минор (Am)', rootPc: 9, intervals: [0, 2, 3, 5, 7, 8, 10] },
  { id: 'a_pentatonic', label: 'Пентатоника Ля минор', rootPc: 9, intervals: [0, 3, 5, 7, 10] },
  { id: 'a_blues', label: 'Блюзовая Ля (A Blues)', rootPc: 9, intervals: [0, 3, 5, 6, 7, 10] },
  { id: 'd_minor', label: 'Ре минор (Dm)', rootPc: 2, intervals: [0, 2, 3, 5, 7, 8, 10] },
  { id: 'e_minor', label: 'Ми минор (Em)', rootPc: 4, intervals: [0, 2, 3, 5, 7, 8, 10] },
  { id: 'g_major', label: 'Соль мажор (G)', rootPc: 7, intervals: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'f_major', label: 'Фа мажор (F)', rootPc: 5, intervals: [0, 2, 4, 5, 7, 9, 11] },
];

export function getScaleNoteSets(scaleId: string): {
  inScalePcs: Set<number>;
  rootPc: number | null;
} {
  const found = SCALE_OPTIONS.find((s) => s.id === scaleId);
  if (!found || found.id === 'none') {
    return { inScalePcs: new Set(), rootPc: null };
  }
  const inScalePcs = new Set(found.intervals.map((i) => (found.rootPc + i) % 12));
  return { inScalePcs, rootPc: found.rootPc };
}
