import { computed, inject, Injectable, signal } from '@angular/core';
import { filter, firstValueFrom, map, race, take, timer } from 'rxjs';
import { AudioEngine } from '../audio/audio-engine.service';
import { alignMp3 } from '../audio/mp3';
import { TAJWEED_RULES, TajweedRule } from '../data/rules';
import { I18nService } from '../i18n/i18n.service';
import { RECITER, remoteAudioUrl } from '../reciter';
import { DownloadsService, fetchRange } from '../storage/downloads.service';
import { AudioFile, FileStore } from '../storage/file-store.service';
import { RecordedPassage, Recording, RecordingsService } from '../storage/recordings.service';
import { OverlayService } from '../ui/overlay.service';

const clipPath = (ruleId: string) => `clips/${ruleId}.mp3`;
/** Marge autour d'un extrait : le début exact dépend de l'en-tête du fichier. */
const CLIP_MARGIN = 0.1;

export type Sample =
  | { kind: 'verse' }
  | { kind: 'rule'; id: string }
  | { kind: 'recording'; id: string }
  | { kind: 'comparison'; id: string };

/** Sons courts, à côté de la sourate en cours : versets, exemples de règles, enregistrements et comparaisons. */
@Injectable({ providedIn: 'root' })
export class SamplePlayer {
  private readonly engine = inject(AudioEngine);
  private readonly downloads = inject(DownloadsService);
  private readonly recordings = inject(RecordingsService);
  private readonly files = inject(FileStore);
  private readonly overlay = inject(OverlayService);
  private readonly i18n = inject(I18nService);

  private readonly requested = signal<Sample | null>(null);
  private readonly preparing = signal(false);
  /** Ce que contient la piste du récitant, pour ne pas recharger deux fois la même sourate. */
  private referenceKey = '';
  /** Change à chaque demande : une demande plus récente annule la précédente. */
  private token = 0;
  private savingClips = false;

  readonly active = computed(() =>
    this.preparing() || this.engine.reference().playing || this.engine.voice().playing ? this.requested() : null,
  );

  isActive(kind: Sample['kind'], id?: string): boolean {
    const active = this.active();
    return active?.kind === kind && (id === undefined || ('id' in active && active.id === id));
  }

  /** Lit un passage d'une sourate. Se termine à la fin du passage ; `false` si la lecture a été interrompue. */
  playPassage(surahId: number, from: number, to: number): Promise<boolean> {
    return this.run({ kind: 'verse' }, async (isCurrent) => {
      await this.loadSurah(surahId);
      if (isCurrent()) await this.engine.play('reference', from, to);
      return this.waitForEnd('reference', isCurrent);
    });
  }

  playRule(rule: TajweedRule): Promise<boolean> {
    return this.run({ kind: 'rule', id: rule.id }, async (isCurrent) => {
      const example = rule.example;
      if (!example) return false;
      const saved = await this.files.size('downloads', clipPath(rule.id));
      if (!saved && !navigator.onLine && this.downloads.isSaved(example.surahId)) {
        await this.loadSurah(example.surahId);
        if (isCurrent()) await this.engine.play('reference', example.from, example.to);
      } else {
        if (!saved) await this.saveClip(rule);
        this.referenceKey = `rule-${rule.id}`;
        const file = await this.files.audio('downloads', clipPath(rule.id));
        await this.engine.load('reference', file, this.i18n.rule(rule).title, this.i18n.reciter());
        if (isCurrent()) await this.engine.play('reference', 0);
      }
      return this.waitForEnd('reference', isCurrent);
    });
  }

  playRecording(recording: Recording): Promise<boolean> {
    return this.run({ kind: 'recording', id: recording.id }, async (isCurrent) => {
      await this.loadVoice(recording);
      if (isCurrent()) await this.engine.play('voice', 0);
      return this.waitForEnd('voice', isCurrent);
    });
  }

  /** Verset : le récitant puis la voix. Shadowing : les deux en même temps, calés l'un sur l'autre. */
  compare(recording: Recording): Promise<boolean> {
    return this.run({ kind: 'comparison', id: recording.id }, async (isCurrent) => {
      await this.loadVoice(recording);
      if (recording.exercise === 'verse') {
        const [passage] = recording.passages;
        await this.loadSurah(passage.surahId);
        if (!isCurrent()) return false;
        await this.engine.play('reference', passage.from, passage.to);
        if (!(await this.waitForEnd('reference', isCurrent))) return false;
        await this.engine.play('voice', 0);
        return this.waitForEnd('voice', isCurrent);
      }
      for (const passage of recording.passages) {
        if (!(await this.playTogether(passage, isCurrent))) break;
      }
      if (isCurrent()) await this.engine.pauseAll();
      return isCurrent();
    });
  }

  async stop(): Promise<void> {
    this.token++;
    this.preparing.set(false);
    this.requested.set(null);
    await Promise.all([this.engine.pause('reference'), this.engine.pause('voice')]);
  }

  /** Garde les exemples de toutes les règles sur le téléphone, pour l'utilisation hors ligne (environ 3,5 Mo). */
  async saveAllClips(): Promise<void> {
    if (this.savingClips) return;
    this.savingClips = true;
    try {
      await this.saveMissingClips();
    } finally {
      this.savingClips = false;
    }
  }

  private async saveMissingClips(): Promise<void> {
    const saved = new Set(await this.files.list('downloads', 'clips'));
    for (const rule of TAJWEED_RULES) {
      if (!navigator.onLine) return;
      if (rule.example && !saved.has(`${rule.id}.mp3`)) await this.saveClip(rule);
    }
  }

  private async run(sample: Sample, action: (isCurrent: () => boolean) => Promise<boolean>): Promise<boolean> {
    const token = ++this.token;
    const isCurrent = () => token === this.token;
    this.requested.set(sample);
    this.preparing.set(true);
    try {
      await this.engine.pauseAll();
      return await action(isCurrent);
    } catch (error) {
      console.error(error);
      if (isCurrent()) {
        this.overlay.notify(navigator.onLine ? this.i18n.t().playFailed : this.i18n.t().soundNeedsInternet);
      }
      return false;
    } finally {
      if (isCurrent()) {
        this.preparing.set(false);
        this.requested.set(null);
      }
    }
  }

  /** Attend la fin d'une piste. `false` si une autre demande ou une pause l'a interrompue. */
  private async waitForEnd(channel: 'reference' | 'voice', isCurrent: () => boolean): Promise<boolean> {
    if (!isCurrent()) return false;
    this.preparing.set(false);
    const interrupted = timer(400, 200).pipe(
      filter(() => !isCurrent() || !this.engine[channel]().playing),
      map(() => false),
    );
    const ended = this.engine.ended.pipe(
      filter((name) => name === channel),
      map(() => true),
    );
    const finished = await firstValueFrom(race(ended, interrupted));
    if (isCurrent()) this.preparing.set(finished);
    return finished && isCurrent();
  }

  /** Démarre d'abord le récitant, puis la voix au point exact où il en est. */
  private async playTogether(passage: RecordedPassage, isCurrent: () => boolean): Promise<boolean> {
    await this.engine.pause('voice');
    await this.loadSurah(passage.surahId);
    if (!isCurrent()) return false;
    const started = firstValueFrom(
      race(
        this.engine.positions.pipe(
          filter(({ channel, position }) => channel === 'reference' && position > passage.from + 0.05),
          map(({ position }) => position),
          take(1),
        ),
        timer(20_000).pipe(map(() => null)),
      ),
    );
    await this.engine.play('reference', passage.from, passage.to);
    const position = await started;
    if (position === null) throw new Error('Le récitant ne démarre pas');
    if (!isCurrent()) return false;
    await this.engine.play('voice', Math.max(0, passage.at + position - passage.from));
    this.preparing.set(false);
    const end = race(
      this.engine.ended.pipe(map((channel) => channel === 'reference')),
      timer(400, 200).pipe(
        filter(() => !isCurrent() || !this.engine.reference().playing || !this.engine.voice().playing),
        map(() => false),
      ),
    );
    // Continue avec le passage suivant seulement si celui-ci est allé jusqu'au bout.
    return (await firstValueFrom(end)) && isCurrent();
  }

  private async loadSurah(surahId: number): Promise<void> {
    const saved = this.downloads.isSaved(surahId);
    const key = `surah-${surahId}-${saved}`;
    if (this.referenceKey === key) return;
    if (!saved && !navigator.onLine) throw new Error('Hors ligne');
    const file: AudioFile = saved ? await this.downloads.audio(surahId) : { url: remoteAudioUrl(surahId) };
    this.referenceKey = '';
    await this.engine.load('reference', file, this.i18n.surahTitle(surahId), this.i18n.reciter());
    this.referenceKey = key;
  }

  private async loadVoice(recording: Recording): Promise<void> {
    const file = await this.recordings.audio(recording.id);
    await this.engine.load('voice', file, this.i18n.t().myRecording, this.i18n.surahTitle(recording.surahId));
  }

  private async saveClip(rule: TajweedRule): Promise<void> {
    const example = rule.example!;
    const { blob } = await fetchRange(
      remoteAudioUrl(example.surahId),
      Math.floor(Math.max(0, example.from - CLIP_MARGIN) * RECITER.bytesPerSecond),
      Math.ceil((example.to + CLIP_MARGIN) * RECITER.bytesPerSecond),
      new AbortController().signal,
    );
    const clip = alignMp3(new Uint8Array(await blob.arrayBuffer()));
    await this.files.writeBlob('downloads', clipPath(rule.id), new Blob([clip], { type: 'audio/mpeg' }));
  }
}
