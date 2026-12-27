import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { I18nService } from '../../core/i18n/i18n.service';
import { PlayerService } from '../../core/player/player.service';
import { ShadowingService } from '../../core/player/shadowing.service';
import { SleepTimerService } from '../../core/player/sleep-timer.service';
import { DownloadsService } from '../../core/storage/downloads.service';
import { SettingsService } from '../../core/storage/settings.service';
import { LibraryService } from '../../core/ui/library.service';
import { NavigationService } from '../../core/ui/navigation.service';
import { OverlayService } from '../../core/ui/overlay.service';
import { CoverComponent } from '../../shared/cover.component';
import { coverColor } from '../../shared/cover.service';
import { ExerciseSwitchComponent } from '../../shared/exercise-switch.component';
import { IconComponent } from '../../shared/icon.component';
import { SurahNamePipe } from '../../shared/pipes';
import { PlayButtonComponent } from '../../shared/play-button.component';
import { SeekBarComponent } from '../../shared/seek-bar.component';
import { VerseListComponent } from '../../shared/verse-list.component';

@Component({
  selector: 'app-player',
  imports: [CoverComponent, ExerciseSwitchComponent, IconComponent, SurahNamePipe, PlayButtonComponent, SeekBarComponent, VerseListComponent],
  templateUrl: './player.component.html',
  styleUrl: './player.component.css',
  host: { '[style.background]': 'color()' },
})
export class PlayerComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly player = inject(PlayerService);
  protected readonly shadowing = inject(ShadowingService);
  protected readonly settings = inject(SettingsService);
  protected readonly downloads = inject(DownloadsService);
  protected readonly library = inject(LibraryService);
  protected readonly navigation = inject(NavigationService);
  protected readonly overlay = inject(OverlayService);
  protected readonly sleep = inject(SleepTimerService);
  private readonly router = inject(Router);

  protected readonly color = computed(() => coverColor(this.player.surahId()));
  protected readonly verseLabel = computed(() =>
    this.player.verses() ? this.t().verse(this.i18n.number(this.player.currentVerse())) : '',
  );
  protected readonly downloading = computed(() => {
    const active = this.downloads.active();
    return active?.surahId === this.player.surahId() ? active : null;
  });

  protected previous(): void {
    if (!this.blocked()) this.player.previous();
  }

  protected next(): void {
    if (!this.blocked() && !this.player.next()) this.overlay.notify(this.t().lastSurah);
  }

  protected toggleRepeat(): void {
    this.player.toggleRepeat();
    this.overlay.notify(this.player.repeat() ? this.t().repeatOn : this.t().repeatOff);
  }

  protected openText(): void {
    void this.router.navigateByUrl('/reader');
  }

  protected openQueue(): void {
    void this.router.navigateByUrl('/queue');
  }

  /** Changer de sourate pendant l'enregistrement décalerait la voix. */
  private blocked(): boolean {
    if (this.shadowing.recording()) this.overlay.notify(this.t().stopRecordingFirst);
    return this.shadowing.recording();
  }
}
