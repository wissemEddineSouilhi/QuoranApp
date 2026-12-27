import { inject, Injectable, signal } from '@angular/core';
import { AudioRecorder } from '../audio/audio-recorder.service';
import { I18nService } from '../i18n/i18n.service';
import { SamplePlayer } from '../player/sample-player.service';
import { Verse } from '../quran/quran.service';
import { Recording, RecordingsService } from '../storage/recordings.service';
import { OverlayService } from '../ui/overlay.service';

/** `verse` à `null` : lecture libre, sans verset précis. */
interface Session {
  surahId: number;
  verse: Verse | null;
}

/** Mode Lecture : enregistrement facultatif de la voix. */
@Injectable({ providedIn: 'root' })
export class ReadingVoiceService {
  private readonly recorder = inject(AudioRecorder);
  private readonly recordings = inject(RecordingsService);
  private readonly samples = inject(SamplePlayer);
  private readonly overlay = inject(OverlayService);
  private readonly t = inject(I18nService).t;

  readonly session = signal<Session | null>(null);
  /** Le micro démarre ou s'arrête : on ignore les autres touches. */
  readonly busy = signal(false);
  /** Dernier enregistrement, à réécouter tout de suite. */
  readonly take = signal<Recording | null>(null);
  private startedAt = 0;
  /** Repasse à faux si l'on quitte la page pendant que le micro s'ouvre. */
  private wanted = false;

  async start(surahId: number, verse: Verse | null): Promise<void> {
    if (this.busy() || this.session()) return;
    this.busy.set(true);
    this.wanted = true;
    try {
      await this.samples.stop();
      if (!(await this.recorder.start())) {
        this.overlay.notify(this.t().microphoneRefused);
      } else if (this.wanted) {
        this.startedAt = performance.now();
        this.session.set({ surahId, verse });
      } else {
        await this.recorder.cancel();
      }
    } catch (error) {
      console.error(error);
      this.overlay.notify(this.t().recordingFailed);
    } finally {
      this.busy.set(false);
    }
  }

  async stop(): Promise<void> {
    this.wanted = false;
    const session = this.session();
    if (this.busy() || !session) return;
    this.busy.set(true);
    try {
      const raw = await this.recorder.stop();
      const { surahId, verse } = session;
      const take = await this.recordings.save(
        { ...raw, duration: raw.duration || (performance.now() - this.startedAt) / 1000 },
        {
          exercise: 'reading',
          surahId,
          verse: verse?.number ?? null,
          // Sans verset précis, la voix ne peut pas être calée sur le récitant.
          passages: verse ? [{ surahId, from: verse.from, to: verse.to, at: 0 }] : [],
        },
      );
      this.take.set(take);
      this.overlay.notify(this.t().recordingSaved);
    } catch (error) {
      console.error(error);
      this.overlay.notify(this.t().recordingNotSaved);
    } finally {
      this.session.set(null);
      this.busy.set(false);
    }
  }
}
