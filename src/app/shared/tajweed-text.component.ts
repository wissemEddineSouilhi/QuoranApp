import { Component, input } from '@angular/core';
import { TajweedSegment } from '../core/tajweed/tajweed-parser';

@Component({
  selector: 'app-tajweed-text',
  template: `@for (segment of segments(); track $index) {<span [class]="segment.color" [attr.data-rule]="segment.rule">{{ segment.text }}</span>}`,
})
export class TajweedTextComponent {
  readonly segments = input.required<readonly TajweedSegment[]>();
}
