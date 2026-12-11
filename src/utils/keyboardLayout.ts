import { isBlackKey, LAUNCHKEY_MAX_MIDI, LAUNCHKEY_MIN_MIDI, midiToRuName } from './notes';

export interface KeyLayoutItem {
  midi: number;
  isBlack: boolean;
  label: string;
  xPercent: number; // 0..100
  widthPercent: number; // 0..100
}

export const WHITE_KEY_COUNT = 15;
const WHITE_WIDTH = 100 / WHITE_KEY_COUNT;
const BLACK_WIDTH = WHITE_WIDTH * 0.62;

export const KEYBOARD_25_LAYOUT: KeyLayoutItem[] = (() => {
  const items: KeyLayoutItem[] = [];
  let whiteIdx = 0;

  for (let midi = LAUNCHKEY_MIN_MIDI; midi <= LAUNCHKEY_MAX_MIDI; midi++) {
    const black = isBlackKey(midi);
    const label = midiToRuName(midi, false);
    if (!black) {
      items.push({
        midi,
        isBlack: false,
        label,
        xPercent: whiteIdx * WHITE_WIDTH,
        widthPercent: WHITE_WIDTH,
      });
      whiteIdx++;
    } else {
      items.push({
        midi,
        isBlack: true,
        label,
        xPercent: whiteIdx * WHITE_WIDTH - BLACK_WIDTH / 2,
        widthPercent: BLACK_WIDTH,
      });
    }
  }
  return items;
})();

export const KEY_LAYOUT_BY_MIDI: Record<number, KeyLayoutItem> = Object.fromEntries(
  KEYBOARD_25_LAYOUT.map((k) => [k.midi, k])
);
