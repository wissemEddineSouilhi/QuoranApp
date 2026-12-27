import { Component, inject, output } from '@angular/core';
import { I18nService } from '../core/i18n/i18n.service';
import { Exercise, SettingsService } from '../core/storage/settings.service';

@Component({
  selector: 'app-exercise-switch',
  template: `
    <div class="segments" role="group" [attr.aria-label]="t().exercise">
      <button type="button" [attr.aria-pressed]="settings.exercise() === 'verse'" (click)="choose('verse')">{{ t().verseByVerse }}</button>
      <button type="button" [attr.aria-pressed]="settings.exercise() === 'shadowing'" (click)="choose('shadowing')"><span lang="en">Shadowing</span></button>
    </div>
  `,
})
export class ExerciseSwitchComponent {
  protected readonly t = inject(I18nService).t;
  protected readonly settings = inject(SettingsService);
  readonly changed = output<Exercise>();

  protected choose(exercise: Exercise): void {
    if (exercise === this.settings.exercise()) return;
    this.settings.exercise.set(exercise);
    this.changed.emit(exercise);
  }
}
