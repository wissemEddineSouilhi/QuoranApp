import { Component, inject } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { ReadingService } from '../../core/reading/reading.service';
import { NavigationService } from '../../core/ui/navigation.service';
import { CoverComponent } from '../../shared/cover.component';
import { IconComponent } from '../../shared/icon.component';

/** En haut de l'accueil en mode Lecture : reprendre, et avancement dans le Coran. */
@Component({
  selector: 'app-reading-card',
  imports: [CoverComponent, IconComponent],
  template: `
    @if (reading.mark() || reading.lastPlace()) {
      <h2>{{ t().continueReading }}</h2>
      @if (reading.mark(); as mark) {
        <button type="button" class="place" (click)="navigation.openReading(mark.surahId, mark.verse)">
          <app-cover [surahId]="mark.surahId" />
          <span class="grow"><b>{{ t().recordingTitle(i18n.surahName(mark.surahId), i18n.number(mark.verse)) }}</b><span class="muted">{{ t().bookmark }}</span></span>
          <app-icon name="bookmark" class="mark" />
        </button>
      }
      @if (reading.lastPlace(); as place) {
        <button type="button" class="place" (click)="navigation.openReading(place.surahId, place.verse)">
          <app-cover [surahId]="place.surahId" />
          <span class="grow"><b>{{ t().recordingTitle(i18n.surahName(place.surahId), i18n.number(place.verse)) }}</b><span class="muted">{{ t().lastPlace }}</span></span>
          <app-icon name="chevron-left" class="directional" />
        </button>
      }
    }

    <h2>{{ t().khatma }}</h2>
    <div class="khatma">
      <p class="row"><b class="grow">{{ reading.complete() ? t().khatmaDone : i18n.percent(reading.percent()) }}</b><span class="muted">{{ t().khatmaProgress(i18n.number(reading.versesRead()), i18n.number(reading.verseTotal)) }}</span></p>
      <span class="bar"><span [style.width.%]="reading.percent()"></span></span>
      @if (reading.khatmas()) { <p class="muted">{{ t().khatmaCount(i18n.number(reading.khatmas())) }}</p> }
      @if (reading.complete()) { <button type="button" class="button primary" (click)="reading.startAgain()">{{ t().newKhatma }}</button> }
    </div>
  `,
  styles: `
    h2 { margin: 1.5rem 0 0.625rem; font-size: 1.25rem; font-weight: 600; }
    .place { display: flex; align-items: center; gap: 0.75rem; width: 100%; margin-top: 0.5rem; padding-block: 0.5rem; padding-inline: 0.5rem 0.875rem; border: 1px solid var(--line); border-radius: 0.875rem; background: var(--card); text-align: start; }
    .place .muted { display: block; }
    .mark { color: var(--munfasil); }
    .khatma { padding: 0.75rem 0.875rem; border: 1px solid var(--line); border-radius: 0.875rem; background: var(--card); }
    .khatma .bar { height: 0.5rem; margin: 0.375rem 0; }
    .button { margin-top: 0.625rem; }
  `,
})
export class ReadingCardComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly reading = inject(ReadingService);
  protected readonly navigation = inject(NavigationService);
}
