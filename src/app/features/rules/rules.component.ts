import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TAJWEED_RULES, TajweedRule } from '../../core/data/rules';
import { SamplePlayer } from '../../core/player/sample-player.service';
import { OverlayService } from '../../core/ui/overlay.service';
import { IconComponent } from '../../shared/icon.component';

const CHAPTERS = [...new Set(TAJWEED_RULES.map((rule) => rule.chapter))].map((name) => ({
  name,
  rules: TAJWEED_RULES.filter((rule: TajweedRule) => rule.chapter === name),
}));

@Component({
  selector: 'app-rules',
  imports: [RouterLink, IconComponent],
  template: `
    <main class="page">
      <h1>أحكام التجويد</h1>
      <button type="button" class="button secondary" (click)="overlay.open({ kind: 'legend' })"><app-icon name="palette" />مفتاح الألوان</button>
      @for (chapter of chapters; track chapter.name) {
        <h2 class="section-title">{{ chapter.name }}</h2>
        @for (rule of chapter.rules; track rule.id) {
          <a class="list-row" [routerLink]="['/rules', rule.id]"><span class="dot {{ rule.color ?? '' }}"></span><span class="grow">{{ rule.title }}</span><app-icon name="chevron-left" /></a>
        }
      }
    </main>
  `,
  styles: `a { color: inherit; font-size: 1.0625rem; text-decoration: none; }`,
})
export class RulesComponent {
  protected readonly overlay = inject(OverlayService);
  protected readonly chapters = CHAPTERS;

  constructor() {
    // Les exemples restent ainsi disponibles sans connexion.
    inject(SamplePlayer).saveAllClips().catch((error) => console.warn('Exemples non enregistrés', error));
  }
}
