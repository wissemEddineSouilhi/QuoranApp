import { inject, Injectable, NgZone, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { NativeAudio, QueueItem } from '@capgo/capacitor-native-audio';
import { Subject } from 'rxjs';
import { AudioFile } from '../storage/file-store.service';

/** `main` : la sourate écoutée. `reference` : un extrait du récitant. `voice` : un enregistrement. */
export type Channel = 'main' | 'reference' | 'voice';
export type RepeatMode = 'none' | 'one' | 'all';

export interface QueueEntry {
  surahId: number;
  url: string;
  title: string;
  artist: string;
  artworkUrl?: string;
  /** Sourate téléchargée, dans le navigateur ou sur ordinateur. */
  blob?: Blob;
}

export interface ChannelState {
  playing: boolean;
  /** Lecture demandée, mais le son n'avance pas encore. */
  waiting: boolean;
  position: number;
}

const IDLE: ChannelState = { playing: false, waiting: false, position: 0 };
const SURAH_ASSET = 'surah-';
const assetOf = (surahId: number) => `${SURAH_ASSET}${surahId}`;

/**
 * Seul fichier qui connaît le module audio de lecture. La file est gérée par le téléphone :
 * les sourates s'enchaînent même quand l'écran est verrouillé et que la page est figée.
 */
@Injectable({ providedIn: 'root' })
export class AudioEngine {
  private readonly zone = inject(NgZone);
  private ready?: Promise<void>;
  private readonly states = {
    main: signal<ChannelState>(IDLE),
    reference: signal<ChannelState>(IDLE),
    voice: signal<ChannelState>(IDLE),
  };
  private readonly loaded = new Set<string>();
  /** Fin demandée d'un extrait, en secondes. */
  private readonly until: Partial<Record<Channel, number>> = {};
  private readonly stopTimers: Partial<Record<Channel, ReturnType<typeof setTimeout>>> = {};
  private readonly lastProgress: Partial<Record<Channel, number>> = {};
  private mainAsset: string | null = null;
  /** Volume choisi sur ordinateur. Sur le téléphone, ce sont les touches du téléphone. */
  private masterVolume = 1;
  private operations: Promise<unknown> = Promise.resolve();

  readonly main = this.states.main.asReadonly();
  readonly reference = this.states.reference.asReadonly();
  readonly voice = this.states.voice.asReadonly();

  /** La file est passée d'elle-même (ou depuis l'écran verrouillé) à une autre sourate. */
  readonly surahChanged = new Subject<number>();
  /** Une piste est terminée, ou un extrait est arrivé à sa fin. */
  readonly ended = new Subject<Channel>();
  readonly positions = new Subject<{ channel: Channel; position: number }>();

  constructor() {
    setInterval(() => this.detectWaiting(), 500);
  }

  /** Prépare la file à partir d'une sourate, sans démarrer. */
  setQueue(entries: QueueEntry[], index: number, position: number, blob?: Blob): Promise<void> {
    return this.enqueue(async () => {
      const entry = entries[index];
      const asset = assetOf(entry.surahId);
      const previous = this.mainAsset;
      this.mainAsset = asset;
      this.states.main.set({ ...IDLE, position });
      delete this.until.main;
      if (previous) await this.unload(previous);
      if (blob) {
        await NativeAudio.preload({ assetId: asset, blob, isUrl: true });
      }
      this.loaded.add(asset);
      await NativeAudio.setQueue({ items: this.items(entries), startIndex: index, autoPlay: false });
    });
  }

  /** Remplace la file sans interrompre la sourate en cours. */
  updateQueue(entries: QueueEntry[], index: number): Promise<void> {
    return this.enqueue(async () => {
      if (!this.mainAsset || assetOf(entries[index]?.surahId) !== this.mainAsset) return;
      await NativeAudio.setQueue({ items: this.items(entries), startIndex: index, autoPlay: false });
    });
  }

  setRepeat(mode: RepeatMode): Promise<void> {
    return this.enqueue(() => NativeAudio.setRepeatMode({ mode }));
  }

  /** Volume de la sourate, de 0 à 1. */
  setVolume(volume: number): Promise<void> {
    return this.enqueue(async () => {
      if (this.mainAsset) await NativeAudio.setVolume({ assetId: this.mainAsset, volume: volume * this.masterVolume });
    });
  }

  /** Volume général, de 0 à 1 : la sourate, les extraits et les enregistrements. */
  setMasterVolume(volume: number): Promise<void> {
    return this.enqueue(async () => {
      if (volume === this.masterVolume) return;
      this.masterVolume = volume;
      for (const assetId of this.loaded) await NativeAudio.setVolume({ assetId, volume }).catch(() => undefined);
    });
  }

  load(channel: 'reference' | 'voice', file: AudioFile, title: string, artist: string): Promise<void> {
    return this.enqueue(async () => {
      if (this.loaded.has(channel)) await this.unload(channel);
      this.states[channel].set(IDLE);
      await NativeAudio.preload({
        assetId: channel,
        assetPath: 'url' in file ? file.url : undefined,
        blob: 'blob' in file ? file.blob : undefined,
        isUrl: true,
        notificationMetadata: { title, artist },
      });
      this.loaded.add(channel);
    });
  }

  /** Lit à partir d'une position explicite, jusqu'à `until` si elle est donnée. */
  play(channel: Channel, from = this.states[channel]().position, until?: number): Promise<void> {
    return this.enqueue(async () => {
      const assetId = channel === 'main' ? this.mainAsset : channel;
      if (!assetId || !this.loaded.has(assetId)) throw new Error(`Aucun son chargé : ${channel}`);
      this.clearStop(channel);
      if (until === undefined) delete this.until[channel];
      else this.until[channel] = until;
      this.lastProgress[channel] = Date.now();
      this.states[channel].set({ playing: true, waiting: true, position: from });
      try {
        await NativeAudio.play({ assetId, time: from, ...this.volumeOption() });
      } catch (error) {
        this.states[channel].set({ ...IDLE, position: from });
        throw error;
      }
    });
  }

  pause(channel: Channel): Promise<void> {
    return this.enqueue(async () => {
      this.clearStop(channel);
      const assetId = channel === 'main' ? this.mainAsset : channel;
      if (!assetId || !this.states[channel]().playing) return;
      this.patch(channel, { playing: false, waiting: false });
      await NativeAudio.pause({ assetId });
    });
  }

  async pauseAll(): Promise<void> {
    await Promise.all([this.pause('main'), this.pause('reference'), this.pause('voice')]);
  }

  seek(channel: Channel, time: number): Promise<void> {
    this.patch(channel, { position: time });
    return this.enqueue(async () => {
      const assetId = channel === 'main' ? this.mainAsset : channel;
      if (assetId && this.states[channel]().playing) await NativeAudio.setCurrentTime({ assetId, time });
    });
  }

  /** Au retour au premier plan : la page était peut-être figée, mais pas le son. */
  refresh(): Promise<void> {
    return this.enqueue(async () => {
      if (!this.mainAsset) return;
      const queue = await NativeAudio.getQueueState();
      if (queue.assetId && queue.assetId !== this.mainAsset) this.adopt(queue.assetId);
      const state = await NativeAudio.getPlaybackState({ assetId: this.mainAsset });
      if (!state.assetId) return;
      this.patch('main', {
        playing: state.isPlaying,
        waiting: false,
        position: state.isPlaying || state.currentTime ? (state.currentTime ?? 0) : this.main().position,
      });
    });
  }

  /** Les ordres passent un par un : deux touches rapides ne peuvent pas se croiser. */
  private enqueue(action: () => Promise<void>): Promise<void> {
    const result = this.operations.then(async () => {
      await this.init();
      await action();
    });
    this.operations = result.catch(() => undefined);
    return result;
  }

  private init(): Promise<void> {
    this.ready ??= this.setUp().catch((error) => {
      this.ready = undefined;
      throw error;
    });
    return this.ready;
  }

  private async setUp(): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      await NativeAudio.configure({ showNotification: true, background: true, backgroundPlayback: true });
    }
    await NativeAudio.addListener('currentTime', ({ assetId, currentTime }) =>
      this.zone.run(() => this.handlePosition(assetId, currentTime)),
    );
    await NativeAudio.addListener('playbackState', (event) =>
      this.zone.run(() => {
        // L'enchaînement annonce d'abord la lecture de la nouvelle sourate, puis le changement de file.
        if (event.isPlaying && event.reason !== 'play') this.adopt(event.assetId);
        const channel = this.channelOf(event.assetId);
        if (!channel) return;
        this.patch(channel, { playing: event.isPlaying, waiting: event.isPlaying && this.states[channel]().waiting });
        if (event.isPlaying) this.lastProgress[channel] = Date.now();
        if (event.state === 'paused' && event.currentTime) this.patch(channel, { position: event.currentTime });
      }),
    );
    await NativeAudio.addListener('queueChange', ({ assetId, reason }) =>
      this.zone.run(() => {
        if (reason !== 'setQueue') this.adopt(assetId);
      }),
    );
    await NativeAudio.addListener('complete', ({ assetId }) =>
      this.zone.run(() => {
        const channel = this.channelOf(assetId);
        if (!channel) return;
        this.clearStop(channel);
        this.states[channel].set(IDLE);
        this.ended.next(channel);
      }),
    );
  }

  private handlePosition(assetId: string, position: number): void {
    const channel = this.channelOf(assetId);
    if (!channel) return;
    const state = this.states[channel]();
    if (!state.playing) return;
    if (position !== state.position) {
      this.lastProgress[channel] = Date.now();
      this.patch(channel, { position, waiting: false });
    }
    this.positions.next({ channel, position });
    this.scheduleStop(channel, position);
  }

  /** Les positions arrivent dix fois par seconde : un minuteur termine l'extrait plus précisément. */
  private scheduleStop(channel: Channel, position: number): void {
    const until = this.until[channel];
    if (until === undefined || this.stopTimers[channel] !== undefined) return;
    const remaining = until - position;
    if (remaining > 0.3) return;
    this.stopTimers[channel] = setTimeout(() => {
      delete this.until[channel];
      void this.pause(channel).then(() => this.ended.next(channel));
    }, Math.max(0, remaining * 1000));
  }

  private clearStop(channel: Channel): void {
    clearTimeout(this.stopTimers[channel]);
    delete this.stopTimers[channel];
  }

  private detectWaiting(): void {
    for (const channel of ['main', 'reference', 'voice'] as const) {
      const state = this.states[channel]();
      if (state.playing && !state.waiting && Date.now() - (this.lastProgress[channel] ?? 0) > 1200) {
        this.patch(channel, { waiting: true });
      }
    }
  }

  private adopt(assetId: string): void {
    if (!assetId.startsWith(SURAH_ASSET) || assetId === this.mainAsset || !this.mainAsset) return;
    const previous = this.mainAsset;
    this.mainAsset = assetId;
    this.loaded.add(assetId);
    this.states.main.set({ playing: true, waiting: true, position: 0 });
    void this.enqueue(async () => {
      if (previous !== this.mainAsset) await this.unload(previous);
      // La file du module a pu être préparée avec un ancien volume.
      if (!Capacitor.isNativePlatform()) await NativeAudio.setVolume({ assetId, volume: this.masterVolume });
    });
    this.surahChanged.next(Number(assetId.slice(SURAH_ASSET.length)));
  }

  /** Le module du navigateur recrée le son à chaque lecture : il faut redonner le volume. */
  private volumeOption(): { volume?: number } {
    return Capacitor.isNativePlatform() ? {} : { volume: this.masterVolume };
  }

  private items(entries: QueueEntry[]): QueueItem[] {
    return entries.map((entry) => ({ ...toQueueItem(entry), ...this.volumeOption() }));
  }

  private channelOf(assetId: string): Channel | null {
    if (assetId === this.mainAsset) return 'main';
    return assetId === 'reference' || assetId === 'voice' ? assetId : null;
  }

  private async unload(assetId: string): Promise<void> {
    this.loaded.delete(assetId);
    await NativeAudio.unload({ assetId }).catch(() => undefined);
  }

  private patch(channel: Channel, change: Partial<ChannelState>): void {
    this.states[channel].update((state) => ({ ...state, ...change }));
  }
}

/** `blob` manque dans le type du module, mais sa version navigateur le lit. */
function toQueueItem({ surahId, url, title, artist, artworkUrl, blob }: QueueEntry): QueueItem & { blob?: Blob } {
  return { ...(blob && { blob }), assetId: assetOf(surahId), assetPath: url, isUrl: true, notificationMetadata: { title, artist, artworkUrl } };
}
