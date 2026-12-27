import { Component, computed, input } from '@angular/core';
import { IconName, ICONS } from './icons';

@Component({
  selector: 'app-icon',
  template: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    @for (path of paths(); track path) { <path [attr.d]="path" /> }
  </svg>`,
  styles: `
    :host { display: inline-grid; flex: none; width: 1.375rem; height: 1.375rem; }
    svg { width: 100%; height: 100%; }
  `,
})
export class IconComponent {
  readonly name = input.required<IconName>();
  protected readonly paths = computed<readonly string[]>(() => ICONS[this.name()]);
}
