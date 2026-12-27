import { Component, computed, inject } from '@angular/core';
import { arabicNumber } from '../core/format';
import { PlayerService } from '../core/player/player.service';
import { RECITER } from '../core/reciter';
import { SettingsService } from '../core/storage/settings.service';
import { NavigationService } from '../core/ui/navigation.service';
import { OverlayService } from '../core/ui/overlay.service';
import { CoverComponent } from './cover.component';
import { coverColor } from './cover.service';
import { IconComponent } from './icon.component';
import { PlayButtonComponent } from './play-button.component';

@Component({
  selector: 'app-mini-player',
  imports: [CoverComponent, IconComponent, PlayButtonComponent],
  host: { '[style.background]': 'color()' },
  template: `
    <button type="button" class="open" aria-label="فتح المشغّل" (click)="navigation.openPlayer()">
      <app-cover [surahId]="player.surahId()" />
      <span class="grow"><b>{{ player.surah().name }}</b><span class="detail">{{ detail() }}</span></span>
    </button>
    @if (settings.verseByVerse()) {
      <button type="button" class="icon-button" aria-label="تابع التدريب" (click)="navigation.openPlayer()"><app-icon name="microphone" /></button>
    } @else {
      <app-play-button />
      <button type="button" class="icon-button" aria-label="السورة التالية" (click)="next()"><app-icon name="player-track-next" /></button>
    }
    <span class="progress" [style.width.%]="progress()"></span>
  `,
  styles: `
    :host { position: relative; display: flex; align-items: center; margin: 0 0.5rem 0.375rem; padding: 0.4375rem; border-radius: 0.75rem; color: #fff; overflow: hidden; }
    .open { display: flex; flex: 1; align-items: center; gap: 0.75rem; text-align: start; line-height: 1.4; }
    app-cover { width: 2.75rem; box-shadow: 0 0 0 1px #fff4; }
    .detail { display: block; font-size: 0.8125rem; opacity: 0.9; }
    .progress { position: absolute; bottom: 0; left: 0; height: 3px; background: var(--accent); }
  `,
})
export class MiniPlayerComponent {
  protected readonly player = inject(PlayerService);
  protected readonly settings = inject(SettingsService);
  protected readonly navigation = inject(NavigationService);
  private readonly overlay = inject(OverlayService);

  protected readonly color = computed(() => coverColor(this.player.surahId()));
  protected readonly progress = computed(() => Math.min(100, (this.player.position() / this.player.duration()) * 100));
  protected readonly detail = computed(() =>
    this.settings.verseByVerse() ? `آية بآية، الآية ${arabicNumber(this.player.currentVerse())}` : RECITER.name,
  );

  protected next(): void {
    if (!this.player.next()) this.overlay.notify('هذه آخر سورة');
  }
}
