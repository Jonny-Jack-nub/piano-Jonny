export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
}

export interface MidiCallbacks {
  onNoteOn: (midi: number, rawVelocity: number) => void;
  onNoteOff: (midi: number) => void;
  onControlChange?: (cc: number, value: number) => void;
  onPitchBend?: (normalized: number) => void; // -1 .. +1
  onModWheel?: (normalized: number) => void; // 0 .. 1
  onAllNotesOff?: () => void;
  onDevicesChanged: (devices: MidiDeviceInfo[], selectedId: string | null) => void;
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
    const status = event.data[0] & 0xf0;
    const data1 = event.data[1];
    const data2 = event.data.length > 2 ? event.data[2] : 0;

    if (status === 0x90 && data2 > 0) {
      this.callbacks.onNoteOn(data1, data2);
    } else if (status === 0x80 || (status === 0x90 && data2 === 0)) {
      this.callbacks.onNoteOff(data1);
    } else if (status === 0xb0) {
      if (data1 === 120 || data1 === 123) {
        this.callbacks.onAllNotesOff?.();
      } else if (data1 === 1) {
        // Mod Wheel (полоска Mod на Launchkey)
        this.callbacks.onModWheel?.(data2 / 127);
      } else {
        this.callbacks.onControlChange?.(data1, data2);
      }
    } else if (status === 0xe0) {
      // Pitch Bend (14-bit: 0..16383, центр 8192)
      const value14 = (data2 << 7) | data1;
      const norm = (value14 - 8192) / 8192;
      this.callbacks.onPitchBend?.(Math.max(-1, Math.min(1, norm)));
    }
  }
}

export const webMidi = new WebMidiManager();
