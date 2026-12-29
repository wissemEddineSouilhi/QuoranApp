import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SURAHS } from '../core/data/surahs';
import { I18nService } from '../core/i18n/i18n.service';
import { PlayerService } from '../core/player/player.service';
import { ReadingService } from '../core/reading/reading.service';
import { DownloadsService } from '../core/storage/downloads.service';
import { SettingsService } from '../core/storage/settings.service';
import { NavigationService } from '../core/ui/navigation.service';
import { OverlayService } from '../core/ui/overlay.service';
import type { Tab } from '../tabs';
import { CoverComponent } from '../shared/cover.component';
import { IconComponent } from '../shared/icon.component';

/** Colonne de côté : les rubriques, puis toutes les sourates à portée de main. */
@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, CoverComponent, IconComponent],
  template: `
    <nav class="box" [attr.aria-label]="t().sections">
      @for (tab of tabs(); track tab.path) {
        <a [routerLink]="tab.path" routerLinkActive="active" ariaCurrentWhenActive="page"><app-icon [name]="tab.icon" />{{ t()[tab.label] }}</a>
      }
    </nav>
    <section class="box library" [attr.aria-label]="t().allSurahs">
      <div class="chips" role="group" [attr.aria-label]="t().filterSurahs">
        <button type="button" [attr.aria-pressed]="!savedOnly()" (click)="savedOnly.set(false)">{{ t().all }}</button>
        <button type="button" [attr.aria-pressed]="savedOnly()" (click)="savedOnly.set(true)">{{ t().saved }}</button>
      </div>
      <div class="list">
        @for (surah of surahs(); track surah.id) {
          <button type="button" class="item" [class.current]="surah.id === currentId()" (click)="navigation.openSurah(surah.id)" (contextmenu)="options($event, surah.id)">
            <app-cover [surahId]="surah.id" />
            <span class="grow"><b>{{ i18n.surahName(surah.id) }}</b><span class="muted"><bdi>{{ i18n.secondarySurahName(surah.id) }}</bdi></span></span>
            @if (surah.id === currentId() && player.playing()) { <app-icon name="volume" /> } @else if (downloads.isSaved(surah.id)) { <app-icon name="circle-check" class="ghunna" /> }
          </button>
        } @empty {
          <p class="muted empty">{{ t().nothingSaved }}</p>
        }
      </div>
    </section>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 0.5rem; min-height: 0; }
    .box { border-radius: 0.75rem; background: var(--ground); }
    nav { padding: 0.5rem; }
    nav a { display: flex; align-items: center; gap: 0.875rem; padding: 0.5rem 0.75rem; border-radius: 0.5rem; color: var(--muted); font-weight: 600; text-decoration: none; }
    nav a:hover { color: var(--ink); }
    nav .active { background: var(--hover); color: var(--ink); }
    .library { display: flex; flex: 1; flex-direction: column; min-height: 0; }
    .chips { display: flex; gap: 0.5rem; padding: 0.75rem; }
    .chips button { padding: 0.25rem 0.875rem; border-radius: 2rem; background: var(--hover); font-size: 0.875rem; }
    .chips [aria-pressed='true'] { background: var(--ink); color: var(--ground); }
    .list { flex: 1; padding: 0 0.5rem 0.5rem; overflow-y: auto; }
    .item { display: flex; align-items: center; gap: 0.75rem; width: 100%; padding: 0.375rem; border-radius: 0.5rem; text-align: start; line-height: 1.4; }
    .item:hover { background: var(--hover); }
    .item app-cover { width: 2.75rem; }
    .item app-icon { width: 1.125rem; height: 1.125rem; }
    .item .muted { display: block; font-size: 0.8125rem; }
    .current b, .current > app-icon { color: var(--munfasil); }
    .empty { padding: 1rem 0.5rem; }
  `,
})
export class SidebarComponent {
  readonly tabs = input.required<Tab[]>();
  protected readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly player = inject(PlayerService);
  protected readonly downloads = inject(DownloadsService);
  protected readonly navigation = inject(NavigationService);
  private readonly settings = inject(SettingsService);
  private readonly reading = inject(ReadingService);
  private readonly overlay = inject(OverlayService);

  protected readonly savedOnly = signal(false);
  protected readonly surahs = computed(() => SURAHS.filter(({ id }) => !this.savedOnly() || this.downloads.isSaved(id)));
  protected readonly currentId = computed(() =>
    this.settings.mode() === 'read' ? this.reading.lastPlace()?.surahId : this.player.surahId(),
  );

  /** Clic droit : mêmes options que le bouton « ••• ». */
  protected options(event: Event, surahId: number): void {
    event.preventDefault();
    this.overlay.open({ kind: 'surah', surahId });
  }
}
