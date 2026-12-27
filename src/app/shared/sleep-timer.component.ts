import { Component, inject, signal } from '@angular/core';
import { I18nService } from '../core/i18n/i18n.service';
import { SleepTimerService } from '../core/player/sleep-timer.service';
import { OverlayService } from '../core/ui/overlay.service';
import { IconComponent } from './icon.component';

const STEP = 5;
const LONGEST = 480;

/** Contenu du panneau « Minuterie de sommeil ». */
@Component({
  selector: 'app-sleep-timer',
  imports: [IconComponent],
  template: `
    @if (timer.active()) {
      <p class="left" role="timer">{{ timer.label() }}</p>
      <p class="muted hint">{{ timer.remaining() === null ? t().sleepAtEnd : t().sleepLeft }}</p>
      @if (timer.remaining() !== null) {
        <button type="button" class="button more" (click)="timer.extend(10)"><app-icon name="plus" />{{ i18n.duration(10) }}</button>
      }
      <button type="button" class="button danger" (click)="cancel()">{{ t().sleepCancel }}</button>
    } @else {
      <p class="muted hint">{{ t().sleepHint }}</p>
      <div class="grid">
        @for (minutes of presets; track minutes) {
          <button type="button" (click)="start(minutes)">{{ i18n.duration(minutes) }}</button>
        }
      </div>
      <div class="row custom">
        <button type="button" class="icon-button" [attr.aria-label]="t().less" [disabled]="custom() <= step" (click)="change(-step)"><app-icon name="minus" /></button>
        <b class="grow" aria-live="polite">{{ i18n.duration(custom()) }}</b>
        <button type="button" class="icon-button" [attr.aria-label]="t().more" [disabled]="custom() >= longest" (click)="change(step)"><app-icon name="plus" /></button>
        <button type="button" class="button primary" (click)="start(custom())">{{ t().sleepStart }}</button>
      </div>
      <button type="button" class="list-row" (click)="untilEnd()"><app-icon name="player-stop" />{{ t().endOfSurah }}</button>
    }
  `,
  styles: `
    .hint { margin-bottom: 0.875rem; }
    .left { font-size: 2.5rem; font-weight: 600; line-height: 1.3; text-align: center; }
    .left + .hint { text-align: center; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }
    .grid button { min-height: 3.25rem; border: 1px solid var(--line); border-radius: 0.875rem; background: var(--card); font-weight: 600; }
    .custom { gap: 0.25rem; margin: 0.75rem 0 0.25rem; }
    .custom b { text-align: center; }
    .custom .icon-button { border: 1px solid var(--line); }
    .custom .button { width: auto; margin-inline-start: 0.5rem; padding-inline: 1.25rem; }
    .more { margin-bottom: 0.5rem; border: 1px solid var(--line); }
  `,
})
export class SleepTimerComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly timer = inject(SleepTimerService);
  private readonly overlay = inject(OverlayService);
  protected readonly presets = [15, 30, 45, 60, 90, 120];
  protected readonly step = STEP;
  protected readonly longest = LONGEST;
  protected readonly custom = signal(20);

  protected change(delta: number): void {
    this.custom.update((minutes) => Math.min(LONGEST, Math.max(STEP, minutes + delta)));
  }

  protected start(minutes: number): void {
    this.timer.start(minutes);
    this.overlay.close();
    this.overlay.notify(this.t().sleepSet(this.i18n.duration(minutes)));
  }

  protected untilEnd(): void {
    this.timer.startUntilEndOfSurah();
    this.overlay.close();
    this.overlay.notify(this.t().sleepAtEnd);
  }

  protected cancel(): void {
    this.timer.cancel();
    this.overlay.close();
  }
}
