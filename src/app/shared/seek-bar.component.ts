import { Component, computed, inject, input, output, signal } from '@angular/core';
import { I18nService } from '../core/i18n/i18n.service';

/** Barre à glisser. Le son ne se déplace qu'au relâchement ; le temps affiché suit le doigt. */
@Component({
  selector: 'app-seek-bar',
  template: `
    <input type="range" min="0" step="0.1" [attr.aria-label]="i18n.t().position" [max]="duration()" [value]="shown()" [style.--progress]="progress()" [attr.aria-valuetext]="i18n.time(shown())" [disabled]="disabled()" (input)="drag($event)" (change)="drop($event)" />
    <div class="times"><span>{{ i18n.time(shown()) }}</span><span>{{ label() }}</span><span>{{ i18n.time(duration()) }}</span></div>
  `,
  styles: `
    :host { display: block; direction: ltr; }
    input {
      display: block; width: 100%; height: 2.25rem; margin: 0; background: none;
      -webkit-appearance: none; appearance: none; touch-action: none;
    }
    input::-webkit-slider-runnable-track {
      height: 0.375rem; border-radius: 1rem;
      background: linear-gradient(to right, var(--accent) var(--progress), var(--track, #ffffff55) var(--progress));
    }
    input::-webkit-slider-thumb {
      -webkit-appearance: none; width: 1.25rem; height: 1.25rem; margin-top: -0.4375rem;
      border-radius: 50%; background: var(--accent);
    }
    input:disabled { opacity: 0.6; }
    .times { display: grid; grid-template-columns: 1fr auto 1fr; font-size: 0.875rem; font-variant-numeric: tabular-nums; }
    .times span:last-child { text-align: right; }
    /* Barre de lecture sur ordinateur : tout sur une ligne. */
    :host(.compact) { display: grid; grid-template-columns: 3rem 1fr 3rem; align-items: center; gap: 0.625rem; }
    :host(.compact) .times { display: contents; }
    :host(.compact) .times span { color: var(--muted); font-size: 0.8125rem; }
    :host(.compact) .times span:first-child { order: -1; text-align: right; }
    :host(.compact) .times span:nth-child(2) { display: none; }
    :host(.compact) .times span:last-child { text-align: left; }
    :host(.compact) input { height: 1.25rem; }
    :host(.compact) input::-webkit-slider-thumb { width: 0.875rem; height: 0.875rem; margin-top: -0.25rem; }
  `,
})
export class SeekBarComponent {
  protected readonly i18n = inject(I18nService);
  readonly position = input.required<number>();
  readonly duration = input.required<number>();
  readonly label = input('');
  readonly disabled = input(false);
  readonly seek = output<number>();
  readonly dragging = output<void>();

  private readonly dragged = signal<number | null>(null);
  protected readonly shown = computed(() => this.dragged() ?? this.position());
  protected readonly progress = computed(() => `${Math.min(100, (this.shown() / this.duration()) * 100)}%`);

  protected drag(event: Event): void {
    this.dragged.set(Number((event.target as HTMLInputElement).value));
    this.dragging.emit();
  }

  protected drop(event: Event): void {
    this.seek.emit(Number((event.target as HTMLInputElement).value));
    this.dragged.set(null);
  }
}
