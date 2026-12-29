import { computed, inject, Injectable, signal } from '@angular/core';
import { AudioRecorder } from '../audio/audio-recorder.service';
import { I18nService } from '../i18n/i18n.service';
import { Recording, RecordingsService } from '../storage/recordings.service';
import { OverlayService } from '../ui/overlay.service';
import { PlayerService } from './player.service';
import { SamplePlayer } from './sample-player.service';

/** `listen` : à écouter. `listening` : écoute en cours. `recite` : à réciter. `review` : à réécouter. */
export type PracticeStep = 'listen' | 'listening' | 'recite' | 'review';

/** Exercice « آية بآية » : écouter un verset, le réciter, puis comparer. */
@Injectable({ providedIn: 'root' })
export class PracticeService {
  private readonly player = inject(PlayerService);
  private readonly samples = inject(SamplePlayer);
  private readonly recorder = inject(AudioRecorder);
  private readonly recordings = inject(RecordingsService);
  private readonly overlay = inject(OverlayService);
  private readonly i18n = inject(I18nService);

  readonly step = signal<PracticeStep>('listen');
  readonly recording = signal(false);
  readonly busy = signal(false);
  readonly verseNumber = this.player.currentVerse;
  readonly verse = computed(() => this.player.verses()?.[this.verseNumber() - 1] ?? null);
  readonly isLastVerse = computed(() => this.verseNumber() >= this.player.surah().verseCount);
  /** Prochaine sourate de la file, ou `null`. */
  readonly nextSurahId = computed(() => {
    const index = this.player.queueIndex();
    return index < 0 ? null : (this.player.queue()[index + 1] ?? null);
  });
  private readonly take = signal<Recording | null>(null);
  private startedAt = 0;

  /** À l'ouverture de l'écran : on part du verset en cours. */
  async enter(): Promise<void> {
    await this.player.pause();
    await this.samples.stop();
    this.reset();
  }

  async leave(): Promise<void> {
    if (this.recording()) await this.stopRecording();
    await this.samples.stop();
    if (this.step() === 'listening') this.step.set('listen');
  }

  async listen(): Promise<void> {
    const verse = this.verse();
    if (!verse || this.recording() || this.busy()) return;
    this.step.set('listening');
    const finished = await this.samples.playPassage(this.player.surahId(), verse.from, verse.to);
    if (this.verse() !== verse || this.step() !== 'listening') return;
    this.step.set(finished ? 'recite' : 'listen');
  }

  async startRecording(): Promise<void> {
    if (this.busy() || this.recording()) return;
    this.busy.set(true);
    try {
      await this.samples.stop();
      if (await this.recorder.start()) {
        this.startedAt = performance.now();
        this.recording.set(true);
        this.step.set('recite');
      } else {
        this.overlay.notify(this.i18n.t().microphoneRefused);
      }
    } catch (error) {
      console.error(error);
      this.overlay.notify(this.i18n.t().recordingFailed);
    } finally {
      this.busy.set(false);
    }
  }

  async stopRecording(): Promise<void> {
    const verse = this.verse();
    if (this.busy() || !this.recording() || !verse) return;
    this.busy.set(true);
    try {
      this.recording.set(false);
      const raw = await this.recorder.stop();
      const surahId = this.player.surahId();
      const take = await this.recordings.save(
        { ...raw, duration: raw.duration || (performance.now() - this.startedAt) / 1000 },
        { exercise: 'verse', surahId, verse: verse.number, passages: [{ surahId, from: verse.from, to: verse.to, at: 0 }] },
      );
      this.take.set(take);
      this.step.set('review');
    } catch (error) {
      console.error(error);
      this.overlay.notify(this.i18n.t().recordingNotSaved);
    } finally {
      this.busy.set(false);
    }
  }

  async playMine(): Promise<void> {
    const take = this.take();
    if (take) await this.samples.playRecording(take);
  }

  async playReciter(): Promise<void> {
    const verse = this.verse();
    if (verse) await this.samples.playPassage(this.player.surahId(), verse.from, verse.to);
  }

  async retake(): Promise<void> {
    await this.samples.stop();
    this.step.set('recite');
  }

  async goTo(verseNumber: number): Promise<void> {
    if (this.recording() || this.busy()) return;
    await this.samples.stop();
    await this.player.seekToVerse(verseNumber);
    this.reset();
  }

  /** Verset suivant, puis sourate suivante de la file. Renvoie `false` quand l'exercice est terminé. */
  async next(): Promise<boolean> {
    if (this.recording() || this.busy()) return true;
    if (!this.isLastVerse()) {
      await this.goTo(this.verseNumber() + 1);
      return true;
    }
    const surahId = this.nextSurahId();
    if (surahId === null) return false;
    await this.samples.stop();
    await this.player.start(surahId, { queueIndex: this.player.queueIndex() + 1, play: false });
    this.reset();
    return true;
  }

  private reset(): void {
    this.step.set('listen');
    this.take.set(null);
  }
}
