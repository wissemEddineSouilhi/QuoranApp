import { Component, afterNextRender, computed, ElementRef, inject, OnDestroy, viewChild } from '@angular/core';
import { surahById, SURAHS } from '../../core/data/surahs';
import { I18nService } from '../../core/i18n/i18n.service';
import { PlayerService } from '../../core/player/player.service';
import { searchSurahs } from '../../core/quran/surah-search';
import { DownloadsService } from '../../core/storage/downloads.service';
import { NavigationService } from '../../core/ui/navigation.service';
import { OverlayService } from '../../core/ui/overlay.service';
import { CoverComponent } from '../../shared/cover.component';
import { IconComponent } from '../../shared/icon.component';
import { LocalTimePipe, SurahNamePipe } from '../../shared/pipes';
import { HomeState } from './home-state.service';

const SHORT_SURAHS = [113, 114, 108, 103, 97, 94, 93].map(surahById);

@Component({
  selector: 'app-home',
  imports: [CoverComponent, IconComponent, LocalTimePipe, SurahNamePipe],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent implements OnDestroy {
  protected readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly state = inject(HomeState);
  protected readonly player = inject(PlayerService);
  protected readonly downloads = inject(DownloadsService);
  protected readonly navigation = inject(NavigationService);
  protected readonly overlay = inject(OverlayService);
  private readonly page = viewChild.required<ElementRef<HTMLElement>>('page');

  protected readonly shortSurahs = SHORT_SURAHS;
  protected readonly recent = computed(() => this.player.recent().map(surahById));
  protected readonly searching = computed(() => this.state.query().trim() !== '');
  protected readonly surahs = computed(() => {
    const surahs = this.state.savedOnly() ? SURAHS.filter((surah) => this.downloads.isSaved(surah.id)) : SURAHS;
    return searchSurahs(surahs, this.state.query());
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
