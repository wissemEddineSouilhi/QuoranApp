import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SURAHS } from '../core/data/surahs';
import { I18nService } from '../core/i18n/i18n.service';
import { PlayerService } from '../core/player/player.service';
import { DownloadsService } from '../core/storage/downloads.service';
import { SettingsService } from '../core/storage/settings.service';
import { LibraryService } from '../core/ui/library.service';
import { NavigationService } from '../core/ui/navigation.service';
import { OverlayService } from '../core/ui/overlay.service';
import { CoverComponent } from '../shared/cover.component';
import { ExerciseSwitchComponent } from '../shared/exercise-switch.component';
import { IconComponent } from '../shared/icon.component';

const UPCOMING_COUNT = 12;

/** Panneau « en cours » : la pochette, puis les sourates qui suivent. */
@Component({
  selector: 'app-now-playing',
  imports: [RouterLink, CoverComponent, ExerciseSwitchComponent, IconComponent],
  template: `
    <header class="row">
      <h2 class="grow">{{ player.queueIndex() >= 0 ? t().fromMyQueue : t().fromMushaf }}</h2>
      <button type="button" class="icon-button" [attr.aria-label]="t().close" [title]="t().close" (click)="settings.nowPlaying.set(false)"><app-icon name="x" /></button>
    </header>
    <app-cover class="art" [surahId]="player.surahId()" />
    <div class="row">
      <div class="grow"><p class="name">{{ i18n.surahName(player.surahId()) }}</p><p class="muted">{{ i18n.reciter() }}</p></div>
      @if (downloading(); as active) {
        <span class="muted">{{ i18n.percent(active.progress) }}</span>
        <button type="button" class="icon-button" [attr.aria-label]="t().cancelDownload" [title]="t().cancelDownload" (click)="downloads.cancel()"><app-icon name="x" /></button>
      } @else if (downloads.isSaved(player.surahId())) {
        <button type="button" class="icon-button" [attr.aria-label]="t().deleteDownload" [title]="t().deleteDownload" (click)="library.confirmDelete(player.surahId())"><app-icon name="circle-check" class="ghunna" /></button>
      } @else {
        <button type="button" class="icon-button" [attr.aria-label]="t().download" [title]="t().download" (click)="library.download(player.surahId())"><app-icon name="download" /></button>
      }
      <button type="button" class="icon-button" [attr.aria-label]="t().options" [title]="t().options" (click)="overlay.open({ kind: 'surah', surahId: player.surahId() })"><app-icon name="dots" /></button>
    </div>

    @if (settings.shadowing()) { <app-exercise-switch (changed)="navigation.openPlayer()" /> }

    @if (upcoming().length) {
      <div class="row next"><h2 class="grow">{{ t().upNext }}</h2><a routerLink="/queue">{{ t().tabQueue }}</a></div>
      @for (id of upcoming(); track id) {
        <button type="button" class="item" (click)="open(id, $index)"><app-cover [surahId]="id" /><b class="grow">{{ i18n.surahName(id) }}</b></button>
      }
    }
  `,
  styles: `
    :host { display: block; padding: 0.75rem 1rem 1rem; border-radius: 0.75rem; background: var(--ground); overflow-y: auto; }
    h2 { font-size: 0.9375rem; font-weight: 600; }
    .row { gap: 0.25rem; }
    .icon-button { width: 2.25rem; height: 2.25rem; }
    .icon-button:hover, .item:hover { background: var(--hover); }
    .art { width: 100%; margin: 0.5rem 0 0.875rem; border-radius: 0.75rem; }
    .name { font-size: 1.375rem; font-weight: 600; line-height: 1.3; }
    app-exercise-switch { display: block; margin-top: 0.875rem; }
    .next { margin: 1.25rem 0 0.375rem; }
    .next a { color: var(--muted); font-size: 0.875rem; }
    .item { display: flex; align-items: center; gap: 0.75rem; width: calc(100% + 0.75rem); margin-inline: -0.375rem; padding: 0.375rem; border-radius: 0.5rem; text-align: start; }
    .item app-cover { width: 2.5rem; }
  `,
})
export class NowPlayingComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly player = inject(PlayerService);
  protected readonly downloads = inject(DownloadsService);
  protected readonly settings = inject(SettingsService);
  protected readonly library = inject(LibraryService);
  protected readonly navigation = inject(NavigationService);
  protected readonly overlay = inject(OverlayService);

  protected readonly upcoming = computed(() => {
    const index = this.player.queueIndex();
    const order = index >= 0 ? this.player.queue() : SURAHS.map((surah) => surah.id);
    const current = index >= 0 ? index : order.indexOf(this.player.surahId());
    return order.slice(current + 1, current + 1 + UPCOMING_COUNT);
  });
  protected readonly downloading = computed(() => {
    const active = this.downloads.active();
    return active?.surahId === this.player.surahId() ? active : null;
  });

  protected open(surahId: number, offset: number): void {
    const index = this.player.queueIndex();
    void (index >= 0 ? this.navigation.startQueue(index + 1 + offset) : this.navigation.openSurah(surahId));
  }
}
