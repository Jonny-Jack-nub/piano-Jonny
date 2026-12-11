export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
}

export interface MidiCallbacks {
  onNoteOn: (midi: number, rawVelocity: number) => void;
  onNoteOff: (midi: number) => void;
  onPadPress?: (padIndex: number, note: number) => void; // 0..7 верхний ряд, 8..15 нижний ряд
  onControlChange?: (cc: number, value: number) => void;
  onPitchBend?: (normalized: number) => void; // -1 .. +1
  onModWheel?: (normalized: number) => void; // 0 .. 1
  onAllNotesOff?: () => void;
  onRawMessage?: (summary: string) => void;
  onDevicesChanged: (devices: MidiDeviceInfo[], selectedId: string | null) => void;
}

// Стандартная карта 16 пэдов Novation Launchkey Mini MK3 (Drum Mode, Канал 10 / ch=9)
// Верхний ряд слева направо (индексы 0..7): 40, 41, 42, 43, 48, 49, 50, 51
// Нижний ряд слева направо (индексы 8..15): 36, 37, 38, 39, 44, 45, 46, 47
const LAUNCHKEY_DRUM_PAD_MAP: Record<number, number> = {
  40: 0,
  41: 1,
  42: 2,
  43: 3,
  48: 4,
  49: 5,
  50: 6,
  51: 7,
  36: 8,
  37: 9,
  38: 10,
  39: 11,
  44: 12,
  45: 13,
  46: 14,
  47: 15,
};

function mapDrumNoteToPadIndex(note: number): number {
  if (LAUNCHKEY_DRUM_PAD_MAP[note] !== undefined) {
    return LAUNCHKEY_DRUM_PAD_MAP[note];
  }
  return ((note - 36) % 16 + 16) % 16;
}

class WebMidiManager {
  private access: MIDIAccess | null = null;
  private selectedInputId: string | null = null;
  private callbacks: MidiCallbacks | null = null;

  isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  }

  async init(callbacks: MidiCallbacks): Promise<{ supported: boolean; error?: string }> {
    this.callbacks = callbacks;
    if (!this.isSupported()) {
      return {
        supported: false,
        error: 'Web MIDI не поддерживается в этом браузере. Используйте Google Chrome или Edge.',
      };
    }

    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      this.access.onstatechange = () => this.refreshDevices();
      this.refreshDevices();
      return { supported: true };
    } catch (err) {
      return {
        supported: false,
        error: `Не удалось получить доступ к MIDI: ${String(err)}`,
      };
    }
  }

  private refreshDevices(): void {
    if (!this.access || !this.callbacks) return;
    const devices: MidiDeviceInfo[] = [];
    this.access.inputs.forEach((input) => {
      devices.push({
        id: input.id,
        name: input.name || 'MIDI Keyboard',
        manufacturer: input.manufacturer || '',
      });
    });

    if (!this.selectedInputId || !devices.some((d) => d.id === this.selectedInputId)) {
      const launchkeyMidi = devices.find(
        (d) => /launchkey|novation/i.test(d.name) && !/daw/i.test(d.name)
      );
      const launchkeyAny = devices.find((d) => /launchkey|novation/i.test(d.name));
      this.selectedInputId = (launchkeyMidi ?? launchkeyAny ?? devices[0])?.id ?? null;
    }

    this.bindSelectedInput();
    this.callbacks.onDevicesChanged(devices, this.selectedInputId);
  }

  selectDevice(id: string | null): void {
    this.selectedInputId = id;
    this.bindSelectedInput();
  }

  private bindSelectedInput(): void {
    if (!this.access) return;
    this.access.inputs.forEach((input) => {
      input.onmidimessage = null;
    });
    if (!this.selectedInputId) return;
    const target = this.access.inputs.get(this.selectedInputId);
    if (target) {
      target.onmidimessage = (event) => this.handleMessage(event);
    }
  }

  private handleMessage(event: MIDIMessageEvent): void {
    if (!event.data || event.data.length < 2 || !this.callbacks) return;
    const rawStatus = event.data[0];
    const status = rawStatus & 0xf0;
    const channel = rawStatus & 0x0f; // 0 = Ch 1 (клавиши), 9 = Ch 10 (физические пэды Launchkey)
    const data1 = event.data[1];
    const data2 = event.data.length > 2 ? event.data[2] : 0;

    if (status === 0x90 && data2 > 0) {
      if (channel === 9) {
        const padIdx = mapDrumNoteToPadIndex(data1);
        this.callbacks.onRawMessage?.(`Пэд #${padIdx + 1} (Ch 10 · Note ${data1})`);
        this.callbacks.onPadPress?.(padIdx, data1);
      } else {
        this.callbacks.onRawMessage?.(`Клавиша (Ch ${channel + 1} · Note ${data1})`);
        this.callbacks.onNoteOn(data1, data2);
      }
    } else if (status === 0x80 || (status === 0x90 && data2 === 0)) {
      if (channel !== 9) {
        this.callbacks.onNoteOff(data1);
      }
    } else if (status === 0xb0) {
      this.callbacks.onRawMessage?.(`Ch ${channel + 1} · CC ${data1} = ${data2}`);
      if (data1 === 120 || data1 === 123) {
        this.callbacks.onAllNotesOff?.();
      } else if (data1 === 1) {
        this.callbacks.onModWheel?.(data2 / 127);
      } else {
        this.callbacks.onControlChange?.(data1, data2);
      }
    } else if (status === 0xe0) {
      const value14 = (data2 << 7) | data1;
      const norm = (value14 - 8192) / 8192;
      this.callbacks.onRawMessage?.(`Pitch Bend ${Math.round(norm * 100)}%`);
      this.callbacks.onPitchBend?.(Math.max(-1, Math.min(1, norm)));
    }
  }
}

export const webMidi = new WebMidiManager();
