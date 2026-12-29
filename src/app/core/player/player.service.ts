import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { AudioEngine, QueueEntry } from '../audio/audio-engine.service';
import { SURAHS, surahById } from '../data/surahs';
import { I18nService } from '../i18n/i18n.service';
import { QuranService, Verse } from '../quran/quran.service';
import { remoteAudioUrl } from '../reciter';
import { DownloadsService } from '../storage/downloads.service';
import { PersistentStore } from '../storage/persistent-store.service';
import { CoverService } from '../../shared/cover.service';
import { OverlayService } from '../ui/overlay.service';

const MUSHAF_ORDER = SURAHS.map((surah) => surah.id);
const RECENT_COUNT = 6;

interface LastPlayed {
  surahId: number;
  position: number;
  /** La sourate était lue depuis la file de l'utilisateur. */
  fromQueue: boolean;
}

/** Sourate en cours, file, répétition et suivi du verset. */
@Injectable({ providedIn: 'root' })
export class PlayerService {
  private readonly engine = inject(AudioEngine);
  private readonly quran = inject(QuranService);
  private readonly downloads = inject(DownloadsService);
  private readonly covers = inject(CoverService);
  private readonly overlay = inject(OverlayService);
  private readonly i18n = inject(I18nService);
  private readonly store = inject(PersistentStore);

  private readonly last = this.store.persisted<LastPlayed>('last', { surahId: 1, position: 0, fromQueue: false });
  private readonly recentIds = this.store.persisted<number[]>('recent', []);
  private readonly queueIds = this.store.persisted<number[]>('queue', []);

  readonly queue = this.queueIds.asReadonly();
  readonly recent = this.recentIds.asReadonly();
  readonly surahId = signal(this.last().surahId);
  readonly surah = computed(() => surahById(this.surahId()));
  /** Place dans la file de l'utilisateur, ou -1 si l'on suit l'ordre du mushaf. */
  readonly queueIndex = signal(this.last().fromQueue ? this.queueIds().indexOf(this.last().surahId) : -1);
  readonly repeat = signal(false);
  /** Demandé par la minuterie de sommeil : ne pas enchaîner après cette sourate. */
  readonly stopAfterSurah = signal(false);

  readonly playing = computed(() => this.engine.main().playing);
  readonly waiting = computed(() => this.engine.main().waiting);
  private readonly prepared = signal(false);
  private readonly restingPosition = signal(this.last().position);
  readonly position = computed(() => (this.prepared() ? this.engine.main().position : this.restingPosition()));
  readonly duration = computed(() => this.surah().duration);

  readonly verses = signal<Verse[] | null>(null);
  readonly textFailed = signal(false);
  readonly currentVerse = computed(() => {
    const position = this.position();
    const verses = this.verses();
    if (!verses) return 1;
    let current = 1;
    for (const verse of verses) {
      // Marge : le lecteur arrondit la position juste avant le début du verset.
      if (verse.from <= position + 0.05) current = verse.number;
      else break;
    }
    return current;
  });

  constructor() {
    this.engine.surahChanged.subscribe((surahId) => this.handleSurahChange(surahId));
    effect(() => {
      const surahId = this.surahId();
      untracked(() => void this.loadText(surahId));
    });
    // Les titres de l'écran verrouillé suivent la langue.
    effect(() => {
      this.i18n.language();
      untracked(() => {
        if (this.prepared()) void this.syncQueue();
      });
    });
    // Reprise : on note la position à chaque verset et à chaque pause, pas dix fois par seconde.
    effect(() => {
      const surahId = this.surahId();
      const fromQueue = this.queueIndex() >= 0;
      this.currentVerse();
      this.playing();
      untracked(() => this.last.set({ surahId, position: this.position(), fromQueue }));
    });
  }

  /** Change de sourate. Suit la file si `queueIndex` est donné, sinon l'ordre du mushaf. */
  async start(surahId: number, options: { queueIndex?: number; position?: number; play?: boolean } = {}): Promise<void> {
    const { queueIndex = -1, position = 0, play = true } = options;
    const wasPlaying = this.playing();
    this.surahId.set(surahId);
    this.queueIndex.set(queueIndex);
    this.prepared.set(false);
    this.restingPosition.set(position);
    this.remember(surahId);
    if (wasPlaying) await this.engine.pause('main');
    // Une autre sourate a pu être demandée entre-temps.
    if (play && this.surahId() === surahId) await this.play();
  }

  async play(): Promise<void> {
    const surahId = this.surahId();
    if (!navigator.onLine && !this.downloads.isSaved(surahId)) {
      this.overlay.notify(this.i18n.t().offline);
      return;
    }
    try {
      const position = this.position() >= this.duration() - 0.2 ? 0 : this.position();
      await this.engine.pause('reference');
      await this.engine.pause('voice');
      if (!this.prepared()) {
        await this.prepare(surahId, position);
        if (this.surahId() !== surahId) return;
      }
      await this.engine.play('main', position);
    } catch (error) {
      console.error(error);
      this.overlay.notify(this.i18n.t().playFailed);
    }
  }

  pause(): Promise<void> {
    return this.engine.pause('main');
  }

  toggle(): Promise<void> {
    return this.playing() ? this.pause() : this.play();
  }

  async seek(position: number): Promise<void> {
    const target = Math.min(Math.max(0, position), this.duration());
    if (this.prepared()) await this.engine.seek('main', target);
    else this.restingPosition.set(target);
  }

  async seekToVerse(number: number): Promise<void> {
    const verses = this.verses();
    if (!verses) return;
    await this.seek(verses[Math.min(Math.max(1, number), verses.length) - 1].from);
  }

  /** Sourate suivante. Renvoie `false` s'il n'y en a pas. */
  next(): boolean {
    return this.step(1);
  }

  /** Après 3 secondes, revient au début de la sourate ; sinon passe à la précédente. */
  previous(): void {
    if (this.position() > 3 || !this.step(-1)) void this.seek(0);
  }

  toggleRepeat(): void {
    this.repeat.update((repeat) => !repeat);
    void this.syncRepeat();
  }

  setStopAfterSurah(stop: boolean): void {
    this.stopAfterSurah.set(stop);
    void this.syncRepeat();
  }

  /** Modifie la file sans couper la sourate en cours. */
  setQueue(ids: number[]): void {
    this.queueIds.set(ids);
    if (this.queueIndex() < 0) return;
    this.queueIndex.set(ids.indexOf(this.surahId()));
    if (this.prepared()) void this.syncQueue();
  }

  addToQueue(surahId: number): void {
    if (!this.queueIds().includes(surahId)) this.setQueue([...this.queueIds(), surahId]);
  }

  refresh(): Promise<void> {
    return this.prepared() ? this.engine.refresh() : Promise.resolve();
  }

  async retryText(): Promise<void> {
    await this.loadText(this.surahId());
  }

  private step(delta: number): boolean {
    const order = this.order();
    const index = order.indexOf(this.surahId()) + delta;
    if (index < 0 || index >= order.length) return false;
    void this.start(order[index], { queueIndex: this.queueIndex() >= 0 ? index : -1 });
    return true;
  }

  private order(): readonly number[] {
    return this.queueIndex() >= 0 ? this.queueIds() : MUSHAF_ORDER;
  }

  private async prepare(surahId: number, position: number): Promise<void> {
    const order = this.order();
    const saved = this.downloads.isSaved(surahId) ? await this.downloads.audio(surahId) : null;
    await this.engine.setQueue(
      await this.entries(order),
      order.indexOf(surahId),
      position,
      saved && 'blob' in saved ? saved.blob : undefined,
    );
    if (this.surahId() !== surahId) return;
    this.prepared.set(true);
    await this.syncRepeat();
  }

  private async entries(order: readonly number[]): Promise<QueueEntry[]> {
    return Promise.all(
      order.map(async (surahId) => {
        const file = this.downloads.isSaved(surahId) ? await this.downloads.audio(surahId) : null;
        return {
          surahId,
          url: file && 'url' in file ? file.url : remoteAudioUrl(surahId),
          title: this.i18n.surahTitle(surahId),
          artist: this.i18n.reciter(),
          blob: file && 'blob' in file ? file.blob : undefined,
          artworkUrl: await this.covers.artworkUrl(surahId),
        };
      }),
    );
  }

  private async syncQueue(): Promise<void> {
    const order = this.order();
    await this.engine.updateQueue(await this.entries(order), order.indexOf(this.surahId()));
    await this.syncRepeat();
  }

  /** Le module n'enchaîne la file qu'en mode « tout répéter » : on l'arrête sur la dernière sourate. */
  private async syncRepeat(): Promise<void> {
    if (!this.prepared()) return;
    const isLast = this.order().at(-1) === this.surahId();
    await this.engine.setRepeat(this.stopAfterSurah() ? 'none' : this.repeat() ? 'one' : isLast ? 'none' : 'all');
  }

  private handleSurahChange(surahId: number): void {
    this.surahId.set(surahId);
    if (this.queueIndex() >= 0) this.queueIndex.set(this.queueIds().indexOf(surahId));
    this.remember(surahId);
    void this.syncRepeat();
    if (!navigator.onLine && !this.downloads.isSaved(surahId)) {
      void this.pause();
      this.overlay.notify(this.i18n.t().offline);
    }
  }

  private remember(surahId: number): void {
    this.recentIds.update((ids) => [surahId, ...ids.filter((id) => id !== surahId)].slice(0, RECENT_COUNT));
  }

  private async loadText(surahId: number): Promise<void> {
    this.verses.set(null);
    this.textFailed.set(false);
    try {
      const verses = await this.quran.load(surahId);
      if (this.surahId() === surahId) this.verses.set(verses);
    } catch (error) {
      console.error(error);
      if (this.surahId() === surahId) this.textFailed.set(true);
    }
  }
}
