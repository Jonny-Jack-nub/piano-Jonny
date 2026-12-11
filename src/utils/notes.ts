import type { ParsedNote } from '../types/music';

export const LAUNCHKEY_MIN_MIDI = 48; // C3 (До 3)
export const LAUNCHKEY_MAX_MIDI = 72; // C5 (До 5) — ровно 25 клавиш

const RU_NOTE_NAMES = [
  'До',
  'До#',
  'Ре',
  'Ре#',
  'Ми',
  'Фа',
  'Фа#',
  'Соль',
  'Соль#',
  'Ля',
  'Ля#',
  'Си',
] as const;

export function isBlackKey(midi: number): boolean {
  const pc = ((midi % 12) + 12) % 12;
  return pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10;
}

export function midiToRuName(midi: number, withOctave = false): string {
  const pc = ((midi % 12) + 12) % 12;
  const name = RU_NOTE_NAMES[pc];
  if (!withOctave) return name;
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}

export function fitNotesTo25Keys(notes: ParsedNote[]): {
  fittedNotes: ParsedNote[];
  octaveShift: number;
  foldedCount: number;
} {
  if (notes.length === 0) {
    return { fittedNotes: [], octaveShift: 0, foldedCount: 0 };
  }

  // Находим целый октавный сдвиг (-3..+3), при котором максимум нот попадает в [48..72]
  let bestShift = 0;
  let bestInRange = -1;
  let bestDistance = Infinity;

  for (let oct = -3; oct <= 3; oct++) {
    const semitones = oct * 12;
    let inRange = 0;
    let distSum = 0;
    for (const n of notes) {
      const shifted = n.originalMidi + semitones;
      if (shifted >= LAUNCHKEY_MIN_MIDI && shifted <= LAUNCHKEY_MAX_MIDI) {
        inRange++;
      } else {
        const dist =
          shifted < LAUNCHKEY_MIN_MIDI
            ? LAUNCHKEY_MIN_MIDI - shifted
            : shifted - LAUNCHKEY_MAX_MIDI;
        distSum += dist;
      }
    }
    if (
      inRange > bestInRange ||
      (inRange === bestInRange && distSum < bestDistance) ||
      (inRange === bestInRange && distSum === bestDistance && Math.abs(oct) < Math.abs(bestShift))
    ) {
      bestInRange = inRange;
      bestDistance = distSum;
      bestShift = oct;
    }
  }

  let foldedCount = 0;
  const fittedNotes = notes.map((n) => {
    let m = n.originalMidi + bestShift * 12;
    let folded = false;
    while (m < LAUNCHKEY_MIN_MIDI) {
      m += 12;
      folded = true;
    }
    while (m > LAUNCHKEY_MAX_MIDI) {
      m -= 12;
      folded = true;
    }
    if (folded) foldedCount++;
    return {
      ...n,
      midi: m,
      name: midiToRuName(m, false),
    };
  });

  return { fittedNotes, octaveShift: bestShift, foldedCount };
}

// Маппинг компьютерной клавиатуры на 25 клавиш (C3..C5) для теста без Launchkey
export const PC_KEY_TO_MIDI: Record<string, number> = {
  // Нижняя октава C3..B3
  KeyZ: 48, // До
  KeyS: 49, // До#
  KeyX: 50, // Ре
  KeyD: 51, // Ре#
  KeyC: 52, // Ми
  KeyV: 53, // Фа
  KeyG: 54, // Фа#
  KeyB: 55, // Соль
  KeyH: 56, // Соль#
  KeyN: 57, // Ля
  KeyJ: 58, // Ля#
  KeyM: 59, // Си
  // Верхняя октава C4..C5
  KeyQ: 60, // До
  Digit2: 61, // До#
  KeyW: 62, // Ре
  Digit3: 63, // Ре#
  KeyE: 64, // Ми
  KeyR: 65, // Фа
  Digit5: 66, // Фа#
  KeyT: 67, // Соль
  Digit6: 68, // Соль#
  KeyY: 69, // Ля
  Digit7: 70, // Ля#
  KeyU: 71, // Си
  KeyI: 72, // До5
};

// Короткие подписи клавиш ноутбука для отображения на экранных клавишах
export const MIDI_TO_PC_KEY_LABEL: Record<number, string> = {
  48: 'Z',
  49: 'S',
  50: 'X',
  51: 'D',
  52: 'C',
  53: 'V',
  54: 'G',
  55: 'B',
  56: 'H',
  57: 'N',
  58: 'J',
  59: 'M',
  60: 'Q',
  61: '2',
  62: 'W',
  63: '3',
  64: 'E',
  65: 'R',
  66: '5',
  67: 'T',
  68: '6',
  69: 'Y',
  70: '7',
  71: 'U',
  72: 'I',
};
