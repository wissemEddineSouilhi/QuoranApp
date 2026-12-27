import { Component, inject } from '@angular/core';
import { I18nService } from '../core/i18n/i18n.service';
import { PlayerService } from '../core/player/player.service';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-play-button',
  imports: [IconComponent],
  template: `
    <button type="button" class="icon-button" [attr.aria-label]="player.playing() ? t().pause : t().play" [attr.aria-busy]="player.waiting()" (click)="player.toggle()">
      <app-icon [name]="player.playing() ? (player.waiting() ? 'loader-2' : 'player-pause') : 'player-play'" [class.spin]="player.playing() && player.waiting()" />
    </button>
  `,
  styles: `
    button { width: var(--size, 2.75rem); height: var(--size, 2.75rem); background: var(--fill, none); color: var(--icon, inherit); }
    app-icon { width: var(--glyph, 1.375rem); height: var(--glyph, 1.375rem); }
  `,
})
export class PlayButtonComponent {
  protected readonly t = inject(I18nService).t;
  protected readonly player = inject(PlayerService);
}
