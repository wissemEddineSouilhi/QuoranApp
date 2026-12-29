import { Component, afterNextRender, computed, ElementRef, inject, OnDestroy, viewChild } from '@angular/core';
import { surahById, SURAHS } from '../../core/data/surahs';
import { I18nService } from '../../core/i18n/i18n.service';
import { PlayerService } from '../../core/player/player.service';
import { searchSurahs } from '../../core/quran/surah-search';
import { ReadingService } from '../../core/reading/reading.service';
import { DownloadsService } from '../../core/storage/downloads.service';
import { SettingsService } from '../../core/storage/settings.service';
import { LayoutService } from '../../core/ui/layout.service';
import { NavigationService } from '../../core/ui/navigation.service';
import { OverlayService } from '../../core/ui/overlay.service';
import { CoverComponent } from '../../shared/cover.component';
import { IconComponent } from '../../shared/icon.component';
import { LocalTimePipe, SurahNamePipe } from '../../shared/pipes';
import { ReadingCardComponent } from './reading-card.component';
import { HomeState } from './home-state.service';

const SHORT_SURAHS = [113, 114, 108, 103, 97, 94, 93].map(surahById);

@Component({
  selector: 'app-home',
  imports: [CoverComponent, IconComponent, ReadingCardComponent, LocalTimePipe, SurahNamePipe],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent implements OnDestroy {
  protected readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly state = inject(HomeState);
  protected readonly layout = inject(LayoutService);
  private readonly settings = inject(SettingsService);
  protected readonly player = inject(PlayerService);
  protected readonly downloads = inject(DownloadsService);
  protected readonly navigation = inject(NavigationService);
  protected readonly overlay = inject(OverlayService);
  protected readonly reading = inject(ReadingService);
  protected readonly readMode = computed(() => this.settings.mode() === 'read');
  private readonly page = viewChild.required<ElementRef<HTMLElement>>('page');

  protected readonly shortSurahs = SHORT_SURAHS;
  protected readonly recent = computed(() => this.player.recent().map(surahById));
  protected readonly currentId = computed(() => (this.readMode() ? this.reading.lastPlace()?.surahId : this.player.surahId()));
  protected readonly emptyMessage = computed(() => {
    if (this.searching()) return this.t().noMatch;
    if (!this.readMode()) return this.t().nothingSaved;
    return this.state.readFilter() === 'read' ? this.t().nothingRead : this.t().allRead;
  });
  protected readonly searching = computed(() => this.state.query().trim() !== '');
  protected readonly surahs = computed(() => {
    return searchSurahs(SURAHS, this.state.query()).filter(({ id }) => {
      if (!this.readMode()) return !this.state.savedOnly() || this.downloads.isSaved(id);
      const filter = this.state.readFilter();
      return filter === 'all' || this.reading.isDone(id) === (filter === 'read');
    });
  });

  constructor() {
    afterNextRender(() => (this.page().nativeElement.scrollTop = this.state.scrollTop));
  }

  ngOnDestroy(): void {
    this.state.scrollTop = this.page().nativeElement.scrollTop;
  }

  protected search(event: Event): void {
    this.state.query.set((event.target as HTMLInputElement).value);
  }

  protected dismissKeyboard(event: Event): void {
    (event.target as HTMLInputElement).blur();
  }
}
