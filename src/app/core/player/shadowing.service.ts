import { effect, inject, Injectable, signal, untracked } from '@angular/core';
import { AudioEngine } from '../audio/audio-engine.service';
import { AudioRecorder } from '../audio/audio-recorder.service';
import { I18nService } from '../i18n/i18n.service';
import { RecordedPassage, RecordingsService } from '../storage/recordings.service';
import { OverlayService } from '../ui/overlay.service';
import { PlayerService } from './player.service';

/** Enregistrement de la voix pendant la récitation continue. */
@Injectable({ providedIn: 'root' })
export class ShadowingService {
  private readonly engine = inject(AudioEngine);
  private readonly recorder = inject(AudioRecorder);
  private readonly recordings = inject(RecordingsService);
  private readonly player = inject(PlayerService);
  private readonly overlay = inject(OverlayService);
  private readonly i18n = inject(I18nService);

  readonly recording = signal(false);
  /** Le micro démarre ou s'arrête : on ignore les autres touches. */
  readonly busy = signal(false);

  private startedAt = 0;
  private passages: RecordedPassage[] = [];
  /** Passage demandé, dont on attend le premier son pour connaître le décalage exact. */
  private pending: { surahId: number; from: number } | null = null;

  constructor() {
    this.engine.positions.subscribe(({ channel, position }) => {
      if (channel === 'main') this.measure(position);
    });
    this.engine.surahChanged.subscribe((surahId) => {
      if (this.recording()) this.pending = { surahId, from: 0 };
    });
    this.engine.ended.subscribe((channel) => {
      if (channel === 'main' && this.recording()) void this.stop(false);
    });
    effect(() => {
      const playing = this.player.playing();
      untracked(() => this.trackPause(playing));
    });
  }

  toggle(): Promise<void> {
    return this.recording() ? this.stop(this.player.playing()) : this.start();
  }

  async start(): Promise<void> {
    if (this.busy() || this.recording()) return;
    this.busy.set(true);
    try {
      // La session audio change quand le micro s'ouvre : on met d'abord le récitant en pause.
      await this.player.pause();
      if (!(await this.recorder.start())) {
        this.overlay.notify(this.i18n.t().microphoneRefused);
        return;
      }
      this.startedAt = performance.now();
      this.passages = [];
      this.pending = { surahId: this.player.surahId(), from: this.player.position() };
      this.recording.set(true);
      await this.player.play();
      if (!this.player.playing()) {
        this.recording.set(false);
        await this.recorder.cancel();
      }
    } catch (error) {
      console.error(error);
      this.recording.set(false);
      await this.recorder.cancel();
      this.overlay.notify(this.i18n.t().recordingFailed);
    } finally {
      this.busy.set(false);
    }
  }

  /** `resume` : la récitation reprend une fois l'enregistrement sauvegardé. */
  async stop(resume: boolean): Promise<void> {
    if (this.busy() || !this.recording()) return;
    this.busy.set(true);
    try {
      this.closePassage(this.player.position());
      this.recording.set(false);
      await this.player.pause();
      const raw = await this.recorder.stop();
      const [first] = this.passages;
      if (first) {
        const duration = raw.duration || (performance.now() - this.startedAt) / 1000;
        const details = { exercise: 'shadowing' as const, surahId: first.surahId, verse: null, passages: this.passages };
        await this.recordings.save({ ...raw, duration }, details);
        this.overlay.notify(this.i18n.t().recordingSaved);
      }
      if (resume) await this.player.play();
    } catch (error) {
      console.error(error);
      this.overlay.notify(this.i18n.t().recordingNotSaved);
    } finally {
      this.busy.set(false);
    }
  }

  private measure(position: number): void {
    const pending = this.pending;
    if (!this.recording() || !pending || pending.surahId !== this.player.surahId() || position <= pending.from) return;
    const at = (performance.now() - this.startedAt) / 1000 - (position - pending.from);
    this.passages.push({ ...pending, at: Math.max(0, at) });
    this.pending = null;
  }

  /** Une pause coupe le passage : la voix continue d'être enregistrée, pas le récitant. */
  private trackPause(playing: boolean): void {
    if (!this.recording() || this.busy()) return;
    const position = this.player.position();
    const surahId = this.player.surahId();
    if (!playing) return this.closePassage(position);
    const last = this.passages.at(-1);
    const alreadyOpen = last?.surahId === surahId && last.to === undefined;
    if (!alreadyOpen) this.pending ??= { surahId, from: position };
  }

  private closePassage(position: number): void {
    this.pending = null;
    const passage = this.passages.at(-1);
    if (passage && passage.to === undefined && passage.surahId === this.player.surahId() && position > passage.from) {
      passage.to = position;
    }
  }
}
