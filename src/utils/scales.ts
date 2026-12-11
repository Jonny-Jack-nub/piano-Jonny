export interface ScaleOption {
  id: string;
  padTitle: string;
  padSub: string;
  padColor: string;
  label: string;
  rootNameRu: string;
  blackKeysInfo: string;
  mood: string;
  explanation: string;
  practiceTip: string;
  midiFilename?: string;
  rootPc: number; // 0 = C, 9 = A, ...
  previewStartMidi: number; // базовая нота для прослушивания 1 октавы вверх
  intervals: number[];
}

export const SCALE_OPTIONS: ScaleOption[] = [
  {
    id: 'c_major',
    padTitle: 'До мажор',
    padSub: 'C · 0 чёрн.',
    padColor: 'emerald',
    label: 'До мажор (C major)',
    rootNameRu: 'До',
    blackKeysInfo: '0 чёрных клавиш',
    mood: 'Светлый, радостный, базовый',
    explanation:
      'Гамма — это 7 «дружественных» нот, которые всегда звучат в лад друг с другом (а аккорд — это 3 ноты из гаммы, нажатые вместе). В До мажоре задействованы только белые клавиши.',
    practiceTip:
      'Начинай с зелёной До (тоники — «дома»), пройди все голубые клавиши слева направо и вернись обратно в До.',
    midiFilename: '01_Gamma_Do_Major.mid',
    rootPc: 0,
    previewStartMidi: 60,
    intervals: [0, 2, 4, 5, 7, 9, 11],
  },
  {
    id: 'a_minor',
    padTitle: 'Ля минор',
    padSub: 'Am · 0 чёрн.',
    padColor: 'sky',
    label: 'Ля минор (A minor)',
    rootNameRu: 'Ля',
    blackKeysInfo: '0 чёрных клавиш',
    mood: 'Лиричный, душевный, поп и электроника',
    explanation:
      'Те же белые клавиши, что и в До мажоре, но главный «дом» (тоника) переезжает на ноту Ля — и настроение мгновенно становится глубоким и минорным.',
    practiceTip:
      'Поиграй любые подсвеченные белые клавиши, но заканчивай фразу на зелёной Ля — сразу услышишь минорное звучание.',
    midiFilename: '02_Gamma_Lya_Minor.mid',
    rootPc: 9,
    previewStartMidi: 57,
    intervals: [0, 2, 3, 5, 7, 8, 10],
  },
  {
    id: 'a_pentatonic',
    padTitle: 'Пентатоника',
    padSub: 'Am5 · 5 нот',
    padColor: 'amber',
    label: 'Пентатоника Ля минор',
    rootNameRu: 'Ля',
    blackKeysInfo: '0 чёрных · всего 5 нот',
    mood: 'Лёгкая импровизация без фальши',
    explanation:
      'Из 7 нот Ля минора убрали 2 самые «напряжённые» — остались 5 идеально сочетающихся нот (Ля–До–Ре–Ми–Соль). На них построена половина всех мировых соло.',
    practiceTip:
      'Нажимай любые зелёные и голубые клавиши в любом порядке — здесь буквально невозможно сфальшивить!',
    midiFilename: '03_Gamma_Pentatonika_Am.mid',
    rootPc: 9,
    previewStartMidi: 57,
    intervals: [0, 3, 5, 7, 10],
  },
  {
    id: 'a_blues',
    padTitle: 'Блюз Ля',
    padSub: 'A Blues · 6 нот',
    padColor: 'violet',
    label: 'Блюзовая гамма Ля (A Blues)',
    rootNameRu: 'Ля',
    blackKeysInfo: '1 чёрная (Ре#)',
    mood: 'Дерзкий блюзовый и фанковый драйв',
    explanation:
      'Это пентатоника Ля + одна секретная «блюзовая» чёрная клавиша (Ре#). Она создаёт то самое фирменное острое напряжение, которое красиво разрешается в Ми или Ре.',
    practiceTip:
      'Попробуй быстро проскользнуть по связке Ре → Ре# → Ми — сразу услышишь классический блюзовый ход.',
    midiFilename: '04_Gamma_Blues_A.mid',
    rootPc: 9,
    previewStartMidi: 57,
    intervals: [0, 3, 5, 6, 7, 10],
  },
  {
    id: 'g_major',
    padTitle: 'Соль мажор',
    padSub: 'G · 1 чёрн.',
    padColor: 'cyan',
    label: 'Соль мажор (G major)',
    rootNameRu: 'Соль',
    blackKeysInfo: '1 чёрная (Фа#)',
    mood: 'Яркий, открытый, поп и рок',
    explanation:
      'Первая гамма с чёрной клавишей — вместо белой Фа здесь всегда звучит чёрная Фа#. Одна из самых популярных тональностей в поп- и рок-музыке.',
    practiceTip:
      'Обращай внимание на Фа# перед зелёной Соль — именно эта чёрная клавиша «тянет» мелодию домой в Соль.',
    midiFilename: '05_Gamma_Sol_Major.mid',
    rootPc: 7,
    previewStartMidi: 55,
    intervals: [0, 2, 4, 5, 7, 9, 11],
  },
  {
    id: 'e_minor',
    padTitle: 'Ми минор',
    padSub: 'Em · 1 чёрн.',
    padColor: 'rose',
    label: 'Ми минор (E minor)',
    rootNameRu: 'Ми',
    blackKeysInfo: '1 чёрная (Фа#)',
    mood: 'Глубокий, атмосферный, гитарный',
    explanation:
      'Родственник Соль мажора: тот же набор нот с одной чёрной Фа#, но тоника (зелёная клавиша) — Ми. Очень любима в роке, эмбиенте и акустике.',
    practiceTip:
      'От зелёной Ми сразу второй шаг идёт на чёрную Фа# — запомни этот ход, он задаёт характер всей гаммы.',
    midiFilename: '06_Gamma_Mi_Minor.mid',
    rootPc: 4,
    previewStartMidi: 52,
    intervals: [0, 2, 3, 5, 7, 8, 10],
  },
  {
    id: 'd_minor',
    padTitle: 'Ре минор',
    padSub: 'Dm · 1 чёрн.',
    padColor: 'orange',
    label: 'Ре минор (D minor)',
    rootNameRu: 'Ре',
    blackKeysInfo: '1 чёрная (Ля# / Си♭)',
    mood: 'Драматичный, электроника и кино',
    explanation:
      'Самая популярная тональность для техно, хауса, синтвейва и киномузыки. Вместо белой Си здесь всегда используется чёрная Ля# (Си♭).',
    practiceTip:
      'Включи тембр Бас или Синт, прикрой Фильтр и поводи по нотам Ре минора — сразу получится клубный грув.',
    midiFilename: '07_Gamma_Re_Minor.mid',
    rootPc: 2,
    previewStartMidi: 50,
    intervals: [0, 2, 3, 5, 7, 8, 10],
  },
  {
    id: 'd_dorian',
    padTitle: 'Дорийский Ре',
    padSub: 'D Dor · Лоу-фай',
    padColor: 'fuchsia',
    label: 'Дорийский лад от Ре (D Dorian)',
    rootNameRu: 'Ре',
    blackKeysInfo: '0 чёрных · фанк/лоу-фай',
    mood: 'Стильный, джазовый, фанк и лоу-фай',
    explanation:
      'Секретный лад для электронной музыки и лоу-фай: только белые клавиши, но от зелёной Ре! Звучит минорно, но чуть светлее и «дороже» обычного минора.',
    practiceTip:
      'Выбери Электропиано, добавь немного Реверба и поиграй по белым клавишам, опираясь на зелёную Ре.',
    midiFilename: '08_Gamma_Doriyskiy_Re.mid',
    rootPc: 2,
    previewStartMidi: 50,
    intervals: [0, 2, 3, 5, 7, 9, 10],
  },
];

export function getScaleInfo(scaleId: string | null): {
  option: ScaleOption | null;
  degreeByPc: Map<number, number>;
  rootPc: number | null;
} {
  if (!scaleId || scaleId === 'none') {
    return { option: null, degreeByPc: new Map(), rootPc: null };
  }
  const option = SCALE_OPTIONS.find((s) => s.id === scaleId) ?? null;
  const degreeByPc = new Map<number, number>();
  if (!option) {
    return { option: null, degreeByPc, rootPc: null };
  }
  option.intervals.forEach((interval, idx) => {
    degreeByPc.set((option.rootPc + interval) % 12, idx + 1);
  });
  return { option, degreeByPc, rootPc: option.rootPc };
}

export function getScalePreviewNotes(option: ScaleOption): number[] {
  const base = option.previewStartMidi;
  return [...option.intervals.map((iv) => base + iv), base + 12];
}
