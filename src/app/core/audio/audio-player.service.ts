import { computed, inject, Injectable, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { NativeAudio } from '@capgo/capacitor-native-audio';
import { DiagnosticsService } from '../diagnostics.service';

/** `recitation` : le récitant. `voice` : l'enregistrement de l'utilisateur. */
export type Track = 'recitation' | 'voice';

export interface TrackSource {
  url?: string;
  blob?: Blob;
  title: string;
  artist: string;
  /** Durée connue d'avance, utilisée tant que le lecteur ne donne pas la sienne. */
  duration: number;
}

interface TrackState {
  loaded: boolean;
  playing: boolean;
  position: number;
  duration: number;
}

const EMPTY: TrackState = { loaded: false, playing: false, position: 0, duration: 0 };

/**
 * Seul endroit de l'app qui connaît le module audio de lecture.
 * Si le module ne convient pas, on remplace ce fichier sans toucher aux écrans.
 */
@Injectable({ providedIn: 'root' })
export class AudioPlayerService {
  private readonly diagnostics = inject(DiagnosticsService);
  private readonly states = signal<Record<Track, TrackState>>({ recitation: EMPTY, voice: EMPTY });
  private ready?: Promise<void>;

  readonly recitation = computed(() => this.states().recitation);
  readonly voice = computed(() => this.states().voice);

  /** Appelés à chaque position reçue et à la fin d'une piste. */
  onPosition?: (track: Track, position: number) => void;
  onComplete?: (track: Track) => void;

  async load(track: Track, source: TrackSource): Promise<void> {
    await this.init();
    await this.unload(track);
    await NativeAudio.preload({
      assetId: track,
      assetPath: source.url,
      blob: source.blob,
      isUrl: true,
      notificationMetadata: { title: source.title, artist: source.artist },
    });
    this.patch(track, { loaded: true, duration: source.duration });
  }

  async unload(track: Track): Promise<void> {
    if (!this.states()[track].loaded) return;
    await NativeAudio.unload({ assetId: track });
    this.patch(track, EMPTY);
  }

  /** Lit toujours à partir d'une position explicite : `resume` ignorerait un déplacement fait en pause. */
  async play(track: Track, from = this.states()[track].position): Promise<void> {
    const { duration } = this.states()[track];
    const time = duration && from >= duration - 0.1 ? 0 : from;
    this.patch(track, { position: time });
    await NativeAudio.play({ assetId: track, time });
  }

  async pause(track: Track): Promise<void> {
    if (this.states()[track].playing) await NativeAudio.pause({ assetId: track });
  }

  async seek(track: Track, time: number): Promise<void> {
    this.patch(track, { position: time });
    if (this.states()[track].playing) await NativeAudio.setCurrentTime({ assetId: track, time });
  }

  /** Au retour au premier plan : la page était figée, le son non. */
  async refresh(): Promise<void> {
    for (const track of ['recitation', 'voice'] as const) {
      if (!this.states()[track].loaded) continue;
      const state = await NativeAudio.getPlaybackState({ assetId: track });
      this.patch(track, { playing: state.isPlaying, position: state.currentTime ?? this.states()[track].position });
    }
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
    await NativeAudio.addListener('currentTime', ({ assetId, currentTime }) => {
      const track = assetId as Track;
      if (!this.states()[track]?.playing) return;
      this.patch(track, { position: currentTime });
      this.onPosition?.(track, currentTime);
    });
    await NativeAudio.addListener('playbackState', (event) => {
      const track = event.assetId as Track;
      if (!this.states()[track]) return;
      this.diagnostics.log(`${track} : ${event.state} (${event.reason}) à ${(event.currentTime ?? 0).toFixed(2)} s`);
      const patch: Partial<TrackState> = { playing: event.isPlaying };
      if (event.duration) patch.duration = event.duration;
      if (event.state === 'paused' && event.currentTime !== undefined) patch.position = event.currentTime;
      this.patch(track, patch);
    });
    await NativeAudio.addListener('complete', ({ assetId }) => {
      const track = assetId as Track;
      if (!this.states()[track]) return;
      this.patch(track, { playing: false, position: 0 });
      this.onComplete?.(track);
    });
  }

  private patch(track: Track, change: Partial<TrackState>): void {
    this.states.update((states) => ({ ...states, [track]: { ...states[track], ...change } }));
  }
}
