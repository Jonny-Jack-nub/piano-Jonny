export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
}

export interface MidiCallbacks {
  onNoteOn: (midi: number, rawVelocity: number) => void;
  onNoteOff: (midi: number) => void;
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

    // Автоматически выбираем Launchkey, если подключён
    if (!this.selectedInputId || !devices.some((d) => d.id === this.selectedInputId)) {
      const launchkey = devices.find((d) => /launchkey|novation/i.test(d.name));
      this.selectedInputId = launchkey ? launchkey.id : devices[0]?.id ?? null;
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
    const note = event.data[1];
    const velocity = event.data.length > 2 ? event.data[2] : 0;

    if (status === 0x90 && velocity > 0) {
      this.callbacks.onNoteOn(note, velocity);
    } else if (status === 0x80 || (status === 0x90 && velocity === 0)) {
      this.callbacks.onNoteOff(note);
    }
  }
}

export const webMidi = new WebMidiManager();
