import { Provider, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { AudioEngine, Channel, ChannelState, QueueEntry } from '../app/core/audio/audio-engine.service';
import { AudioRecorder, RawRecording } from '../app/core/audio/audio-recorder.service';
import { surahById } from '../app/core/data/surahs';
import { QuranService, Verse } from '../app/core/quran/quran.service';
import { DownloadsService } from '../app/core/storage/downloads.service';
import { FileStore } from '../app/core/storage/file-store.service';
import { LayoutService } from '../app/core/ui/layout.service';
import { CoverService } from '../app/shared/cover.service';

const IDLE: ChannelState = { playing: false, waiting: false, position: 0 };

/** Remplace le module audio : les tests font avancer le son eux-mêmes. */
export class FakeEngine {
  readonly main = signal<ChannelState>(IDLE);
  readonly reference = signal<ChannelState>(IDLE);
  readonly voice = signal<ChannelState>(IDLE);
  readonly surahChanged = new Subject<number>();
  readonly ended = new Subject<Channel>();
  readonly positions = new Subject<{ channel: Channel; position: number }>();
  queue: number[] = [];
  queueIndex = -1;
  repeat = '';
  volume = 1;
  readonly calls: string[] = [];

  async setQueue(entries: QueueEntry[], index: number, position: number): Promise<void> {
    await this.updateQueue(entries, index);
    this.main.set({ ...IDLE, position });
  }

  async updateQueue(entries: QueueEntry[], index: number): Promise<void> {
    this.queue = entries.map((entry) => entry.surahId);
    this.queueIndex = index;
  }

  async setRepeat(mode: string): Promise<void> {
    this.repeat = mode;
  }

  async setVolume(volume: number): Promise<void> {
    this.volume = volume;
  }

  async setMasterVolume(): Promise<void> {}

  async load(channel: 'reference' | 'voice'): Promise<void> {
    this.calls.push(`load ${channel}`);
    this[channel].set(IDLE);
  }

  async play(channel: Channel, from = this[channel]().position, until?: number): Promise<void> {
    this.calls.push(`play ${channel} ${from}${until === undefined ? '' : ` ${until}`}`);
    this[channel].set({ playing: true, waiting: false, position: from });
  }

  async pause(channel: Channel): Promise<void> {
    this[channel].update((state) => ({ ...state, playing: false }));
  }

  async pauseAll(): Promise<void> {
    await Promise.all([this.pause('main'), this.pause('reference'), this.pause('voice')]);
  }

  async seek(channel: Channel, position: number): Promise<void> {
    this[channel].update((state) => ({ ...state, position }));
  }

  async refresh(): Promise<void> {}

  advance(channel: Channel, position: number): void {
    this[channel].update((state) => ({ ...state, position }));
    this.positions.next({ channel, position });
  }

  /** La file passe d'elle-même à la sourate suivante. */
  goToNext(): void {
    this.queueIndex++;
    this.main.set({ playing: true, waiting: false, position: 0 });
    this.surahChanged.next(this.queue[this.queueIndex]);
  }

  finish(channel: Channel): void {
    this[channel].set(IDLE);
    this.ended.next(channel);
  }
}

export class FakeRecorder {
  allowed = true;
  recording = false;

  async start(): Promise<boolean> {
    this.recording = this.allowed;
    return this.allowed;
  }

  async stop(): Promise<RawRecording> {
    this.recording = false;
    return { blob: new Blob(['son']), duration: 12 };
  }

  async cancel(): Promise<void> {
    this.recording = false;
  }
}

class FakeFiles {
  readonly native = false;
  readonly blobs = new Map<string, Blob>();

  async writeBlob(area: string, path: string, blob: Blob): Promise<void> {
    this.blobs.set(`${area}/${path}`, blob);
  }

  async audio(area: string, path: string): Promise<{ blob: Blob }> {
    return { blob: this.blobs.get(`${area}/${path}`)! };
  }

  async remove(area: string, path: string): Promise<void> {
    this.blobs.delete(`${area}/${path}`);
  }

  async size(area: string, path: string): Promise<number | null> {
    return this.blobs.get(`${area}/${path}`)?.size ?? null;
  }

  async list(): Promise<string[]> {
    return [];
  }
}

/** Versets de deux secondes, sans texte. */
class FakeQuran {
  async load(surahId: number): Promise<Verse[]> {
    return Array.from({ length: surahById(surahId).verseCount }, (_, index) => ({
      number: index + 1,
      segments: [{ text: `آية ${index + 1}`, rule: null, color: null }],
      from: index * 2,
      to: index * 2 + 1.8,
    }));
  }
}

export class FakeDownloads {
  readonly saved = signal<number[]>([]);
  readonly active = signal(null);
  isSaved = (surahId: number) => this.saved().includes(surahId);
  audio = async () => ({ blob: new Blob() });
}

/** `desktop` : disposition large. L'environnement de test a la largeur d'un ordinateur. */
export function provideFakes(desktop = false): Provider[] {
  return [
    { provide: LayoutService, useValue: { desktop: signal(desktop), setFullscreen: () => {} } },
    { provide: AudioEngine, useClass: FakeEngine },
    { provide: AudioRecorder, useClass: FakeRecorder },
    { provide: FileStore, useClass: FakeFiles },
    { provide: QuranService, useClass: FakeQuran },
    { provide: DownloadsService, useClass: FakeDownloads },
    {
      provide: CoverService,
      useValue: { fontReady: signal(true), layout: () => [], artworkUrl: async () => undefined, createArtwork: async () => {} },
    },
  ];
}
