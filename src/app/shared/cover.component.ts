import { Component, computed, inject, input } from '@angular/core';
import { coverColor, CoverService } from './cover.service';

@Component({
  selector: 'app-cover',
  host: { 'aria-hidden': 'true', '[style.background]': 'color()' },
  template: `<svg viewBox="0 0 100 100" direction="ltr">
    @for (line of lines(); track $index) {
      <text [attr.x]="line.x" [attr.y]="line.y" [attr.font-size]="line.size">{{ line.text }}</text>
    }
  </svg>`,
  styles: `
    :host { display: block; flex: none; width: 3.125rem; aspect-ratio: 1; overflow: hidden; border-radius: 0.5rem; }
    svg { display: block; width: 100%; height: 100%; }
    text { fill: #fff6df; font-family: 'Aref Ruqaa', serif; font-weight: 700; }
  `,
})
export class CoverComponent {
  private readonly covers = inject(CoverService);
  readonly surahId = input.required<number>();
  protected readonly color = computed(() => coverColor(this.surahId()));
  protected readonly lines = computed(() => (this.covers.fontReady() ? this.covers.layout(this.surahId()) : []));
}
