import { isBlackKey, LAUNCHKEY_MIN_MIDI, midiToRuName } from './notes';

export interface KeyLayoutItem {
  midi: number;
  isBlack: boolean;
  label: string;
  octaveLabel: string;
  xPercent: number; // 0..100
  widthPercent: number; // 0..100
}

export const WHITE_KEY_COUNT = 15;
const WHITE_WIDTH = 100 / WHITE_KEY_COUNT;
const BLACK_WIDTH = WHITE_WIDTH * 0.62;

export function buildKeyboard25Layout(octaveOffset = 0): KeyLayoutItem[] {
  const minMidi = LAUNCHKEY_MIN_MIDI + octaveOffset * 12;
  const maxMidi = minMidi + 24; // ровно 25 клавиш (C..C)
  const items: KeyLayoutItem[] = [];
  let whiteIdx = 0;

  for (let midi = minMidi; midi <= maxMidi; midi++) {
    const black = isBlackKey(midi);
    const label = midiToRuName(midi, false);
    const octaveLabel = midiToRuName(midi, true);
    if (!black) {
      items.push({
        midi,
        isBlack: false,
        label,
        octaveLabel,
        xPercent: whiteIdx * WHITE_WIDTH,
        widthPercent: WHITE_WIDTH,
      });
      whiteIdx++;
    } else {
      items.push({
        midi,
        isBlack: true,
        label,
        octaveLabel,
        xPercent: whiteIdx * WHITE_WIDTH - BLACK_WIDTH / 2,
        widthPercent: BLACK_WIDTH,
      });
    }
  }
  return items;
}

export const KEYBOARD_25_LAYOUT: KeyLayoutItem[] = buildKeyboard25Layout(0);

export const KEY_LAYOUT_BY_MIDI: Record<number, KeyLayoutItem> = Object.fromEntries(
  KEYBOARD_25_LAYOUT.map((k) => [k.midi, k])
);
