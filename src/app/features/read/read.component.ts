import { Component, computed, effect, ElementRef, inject, input, OnDestroy, signal, untracked, viewChild } from '@angular/core';
import { surahById } from '../../core/data/surahs';
import { formatNumber } from '../../core/format';
import { I18nService } from '../../core/i18n/i18n.service';
import { SamplePlayer } from '../../core/player/sample-player.service';
import { BASMALA, hasBasmala, QuranService, Verse } from '../../core/quran/quran.service';
import { ReadingService } from '../../core/reading/reading.service';
import { ReadingVoiceService } from '../../core/reading/reading-voice.service';
import { Recording } from '../../core/storage/recordings.service';
import { SettingsService } from '../../core/storage/settings.service';
import { LayoutService } from '../../core/ui/layout.service';
import { NavigationService } from '../../core/ui/navigation.service';
import { OverlayService } from '../../core/ui/overlay.service';
import { IconComponent } from '../../shared/icon.component';
import { SurahNamePipe } from '../../shared/pipes';
import { TajweedTextComponent } from '../../shared/tajweed-text.component';

const SAVE_DELAY = 250;
const FULLSCREEN_EXTRA_SIZE = 5;

/** Lecture : retient la place, porte le marque-page ; un verset peut être écouté ou enregistré à la demande. */
@Component({
  selector: 'app-read',
  imports: [IconComponent, SurahNamePipe, TajweedTextComponent],
  templateUrl: './read.component.html',
  styleUrl: './read.component.css',
  host: { '[class.fullscreen]': 'fullscreen()', '(document:keydown.escape)': 'fullscreen() && toggleFullscreen()', '(document:fullscreenchange)': 'followScreen()' },
})
export class ReadComponent implements OnDestroy {
  protected readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly reading = inject(ReadingService);
  protected readonly navigation = inject(NavigationService);
  protected readonly overlay = inject(OverlayService);
  private readonly layout = inject(LayoutService);
  protected readonly voice = inject(ReadingVoiceService);
  protected readonly samples = inject(SamplePlayer);
  private readonly settings = inject(SettingsService);
  private readonly quran = inject(QuranService);
  private readonly text = viewChild.required<ElementRef<HTMLElement>>('text');

  /** Pris dans l'adresse : /read/2?verse=25 */
  readonly id = input.required<string>();
  readonly verse = input<string>();

  protected readonly surahId = computed(() => Number(this.id()));
  protected readonly surah = computed(() => surahById(this.surahId()));
  protected readonly nextId = computed(() => this.reading.nextSurahId(this.surahId()));
  protected readonly verses = signal<Verse[] | null>(null);
  /** Verset touché, dont les actions sont affichées en bas. */
  protected readonly selected = signal<Verse | null>(null);
  protected readonly take = computed(() => {
    const take = this.voice.take();
    return take?.surahId === this.surahId() && take.verse === this.selected()?.number ? take : null;
  });
  protected readonly failed = signal(false);
  protected readonly fullscreen = signal(false);
  protected readonly textSize = computed(() => this.settings.textSize() + (this.fullscreen() ? FULLSCREEN_EXTRA_SIZE : 0));
  protected readonly basmala = BASMALA;
  protected readonly showBasmala = computed(() => hasBasmala(this.surahId()));
  protected readonly arabicNumber = (value: number) => formatNumber(value, 'ar');

  /** Faux tant que le texte n'est pas revenu à sa place : le défilement ne compte pas encore. */
  private tracking = false;
  private saveTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const surahId = this.surahId();
      untracked(() => void this.load(surahId));
    });
  }

  ngOnDestroy(): void {
    if (this.saveTimer !== undefined) this.savePlace();
    if (this.fullscreen()) this.layout.setFullscreen(false);
    this.stopTracking();
    this.stopSounds();
  }

  protected async load(surahId: number): Promise<void> {
    this.stopTracking();
    this.stopSounds();
    this.selected.set(null);
    this.verses.set(null);
    this.failed.set(false);
    try {
      const verses = await this.quran.load(surahId);
      if (this.surahId() !== surahId) return;
      this.verses.set(verses);
      this.restore(Number(this.verse()) || this.reading.place(surahId));
    } catch (error) {
      console.error(error);
      if (this.surahId() === surahId) this.failed.set(true);
    }
  }

  protected isMarked(verse: number): boolean {
    const mark = this.reading.mark();
    return mark?.surahId === this.surahId() && mark.verse === verse;
  }

  protected select(verse: Verse): void {
    if (this.voice.session()) return this.overlay.notify(this.t().stopRecordingFirst);
    if (this.samples.isActive('verse') || this.samples.isActive('recording')) void this.samples.stop();
    this.selected.update((selected) => (selected === verse ? null : verse));
    // La barre réduit la hauteur du texte : le verset choisi doit rester visible.
    requestAnimationFrame(() => this.text().nativeElement.querySelector('.selected .number')?.scrollIntoView({ block: 'nearest' }));
  }

  protected close(): void {
    void this.samples.stop();
    this.selected.set(null);
  }

  protected listen(verse: Verse): void {
    if (this.samples.isActive('verse')) void this.samples.stop();
    else void this.samples.playPassage(this.surahId(), verse.from, verse.to);
  }

  protected playMine(take: Recording): void {
    if (this.samples.isActive('recording')) void this.samples.stop();
    else void this.samples.playRecording(take);
  }

  /** Sans verset : lecture libre, aussi longue que l'on veut. */
  protected toggleRecording(verse: Verse | null): void {
    if (this.voice.session()) return void this.voice.stop();
    this.selected.set(verse);
    void this.voice.start(this.surahId(), verse);
  }

  protected toggleMark(verse: number): void {
    const placed = this.reading.toggleMark(this.surahId(), verse);
    this.overlay.notify(placed ? this.t().markPlaced(this.i18n.number(verse)) : this.t().markRemoved);
  }

  protected trackPlace(): void {
    if (this.tracking) this.saveTimer ??= setTimeout(() => this.savePlace(), SAVE_DELAY);
  }

  /** Toucher un verset affiche ses actions. Les couleurs n'ouvrent pas de règle dans ce mode. */
  protected tap(event: Event): void {
    const target = event.target as HTMLElement;
    if (target.closest('button')) return;
    if (this.fullscreen()) return this.toggleFullscreen();
    const number = Number(target.closest<HTMLElement>('[data-verse]')?.dataset['verse']);
    const verse = this.verses()?.[number - 1];
    if (verse) this.select(verse);
  }

  protected toggleFullscreen(): void {
    const verse = this.reading.place(this.surahId());
    this.stopTracking();
    this.fullscreen.update((fullscreen) => !fullscreen);
    this.layout.setFullscreen(this.fullscreen());
    if (this.fullscreen()) this.overlay.notify(this.t().fullscreenHint);
    this.restore(verse);
  }

  /** Échap ferme le plein écran de l'ordinateur sans passer par l'app. */
  protected followScreen(): void {
    if (!document.fullscreenElement && this.fullscreen()) this.toggleFullscreen();
  }

  protected async finish(): Promise<void> {
    this.stopTracking();
    this.reading.finish(this.surahId());
    this.overlay.notify(this.t().surahCompleted);
    const next = this.nextId();
    if (next === null || this.reading.complete()) await this.navigation.closePlayer();
    else await this.navigation.openReading(next);
  }

  /** En quittant la page, l'enregistrement en cours est gardé. */
  private stopSounds(): void {
    void this.voice.stop();
    if (this.samples.isActive('verse') || this.samples.isActive('recording')) void this.samples.stop();
  }

  private stopTracking(): void {
    this.tracking = false;
    clearTimeout(this.saveTimer);
    this.saveTimer = undefined;
  }

  /** Attend que le texte soit affiché, puis remet le verset en haut de l'écran. */
  private restore(verse: number): void {
    const surahId = this.surahId();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (this.surahId() !== surahId) return;
        const box = this.text().nativeElement;
        const target = box.querySelector(`[data-verse="${verse}"]`);
        box.scrollTop = verse > 1 && target ? box.scrollTop + target.getBoundingClientRect().top - box.getBoundingClientRect().top : 0;
        this.reading.savePlace(surahId, verse);
        this.tracking = true;
      }),
    );
  }

  /** Retient le premier verset encore visible en haut de l'écran. */
  private savePlace(): void {
    this.saveTimer = undefined;
    const box = this.text().nativeElement;
    const top = box.getBoundingClientRect().top + 24;
    const visible = [...box.querySelectorAll<HTMLElement>('[data-verse]')].find((verse) => verse.getBoundingClientRect().bottom > top);
    if (visible) this.reading.savePlace(this.surahId(), Number(visible.dataset['verse']));
  }
}
