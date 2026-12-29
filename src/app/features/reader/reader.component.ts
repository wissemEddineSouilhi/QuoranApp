import { Component, computed, effect, inject, OnDestroy, signal, viewChild } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { PlayerService } from '../../core/player/player.service';
import { ShadowingService } from '../../core/player/shadowing.service';
import { SettingsService } from '../../core/storage/settings.service';
import { LayoutService } from '../../core/ui/layout.service';
import { NavigationService } from '../../core/ui/navigation.service';
import { OverlayService } from '../../core/ui/overlay.service';
import { Router } from '@angular/router';
import { IconComponent } from '../../shared/icon.component';
import { SurahNamePipe } from '../../shared/pipes';
import { PlayButtonComponent } from '../../shared/play-button.component';
import { SeekBarComponent } from '../../shared/seek-bar.component';
import { VerseListComponent } from '../../shared/verse-list.component';

const HIDE_DELAY = 4000;
const DOUBLE_TAP_DELAY = 260;
const FULLSCREEN_EXTRA_SIZE = 5;

@Component({
  selector: 'app-reader',
  imports: [IconComponent, SurahNamePipe, PlayButtonComponent, SeekBarComponent, VerseListComponent],
  templateUrl: './reader.component.html',
  styleUrl: './reader.component.css',
  host: { '[class.fullscreen]': 'fullscreen()', '(document:keydown.escape)': 'fullscreen() && toggleFullscreen()', '(document:fullscreenchange)': 'followScreen()' },
})
export class ReaderComponent implements OnDestroy {
  protected readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly player = inject(PlayerService);
  protected readonly shadowing = inject(ShadowingService);
  protected readonly settings = inject(SettingsService);
  protected readonly overlay = inject(OverlayService);
  protected readonly layout = inject(LayoutService);
  private readonly navigation = inject(NavigationService);
  private readonly router = inject(Router);
  private readonly verses = viewChild.required(VerseListComponent);

  protected readonly fullscreen = signal(false);
  protected readonly controls = signal(true);
  protected readonly textSize = computed(() => this.settings.textSize() + (this.fullscreen() ? FULLSCREEN_EXTRA_SIZE : 0));
  protected readonly following = computed(() => this.verses().following());
  protected readonly verseLabel = computed(() => this.t().verse(this.i18n.number(this.player.currentVerse())));
  protected readonly subtitle = computed(() =>
    this.player.queueIndex() >= 0
      ? this.i18n.surahOf(this.player.queueIndex() + 1, this.player.queue().length)
      : this.i18n.verseCount(this.player.surah().verseCount),
  );

  private hideTimer?: ReturnType<typeof setTimeout>;
  private tapTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    // Les commandes disparaissent pendant la lecture en plein écran, et restent affichées en pause.
    effect(() => {
      this.fullscreen();
      this.player.playing();
      this.showControls();
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.hideTimer);
    clearTimeout(this.tapTimer);
    if (this.fullscreen()) this.layout.setFullscreen(false);
  }

  /** Échap ferme le plein écran de l'ordinateur sans passer par l'app. */
  protected followScreen(): void {
    if (!document.fullscreenElement) this.fullscreen.set(false);
  }

  protected back(): void {
    void (this.layout.desktop() ? this.navigation.closePlayer() : this.router.navigateByUrl('/player'));
  }

  protected toggleFullscreen(): void {
    this.fullscreen.update((fullscreen) => !fullscreen);
    this.layout.setFullscreen(this.fullscreen());
    this.verses().follow();
  }

  protected goToVerse(delta: number): void {
    if (this.shadowing.recording()) return this.overlay.notify(this.t().stopRecordingFirst);
    void this.player.seekToVerse(this.player.currentVerse() + delta);
    this.verses().follow();
    this.showControls();
  }

  protected seek(position: number): void {
    void this.player.seek(position);
    this.verses().follow();
    this.showControls();
  }

  /** Une touche affiche ou masque les commandes ; deux touches mettent en pause ou relancent. */
  protected tap(): void {
    if (this.tapTimer !== undefined) {
      clearTimeout(this.tapTimer);
      this.tapTimer = undefined;
      this.overlay.notify(this.player.playing() ? this.t().pause : this.t().play);
      void this.player.toggle();
      return;
    }
    this.tapTimer = setTimeout(() => {
      this.tapTimer = undefined;
      if (!this.fullscreen()) return;
      if (this.controls()) this.controls.set(false);
      else this.showControls();
    }, DOUBLE_TAP_DELAY);
  }

  protected follow(): void {
    this.verses().follow();
  }

  protected showControls(): void {
    clearTimeout(this.hideTimer);
    this.controls.set(true);
    if (this.fullscreen() && this.player.playing()) {
      this.hideTimer = setTimeout(() => this.controls.set(false), HIDE_DELAY);
    }
  }
}
