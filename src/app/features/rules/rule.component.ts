import { Component, computed, inject, input, OnDestroy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ruleById } from '../../core/data/rules';
import { I18nService } from '../../core/i18n/i18n.service';
import { SamplePlayer } from '../../core/player/sample-player.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-rule',
  imports: [RouterLink, IconComponent],
  template: `
    <main class="page">
      <div class="row back"><a class="icon-button" routerLink="/rules" [attr.aria-label]="t().back"><app-icon name="chevron-right" class="directional" /></a><span class="muted">{{ i18n.chapter(rule()?.chapter ?? '') }}</span></div>
      @if (rule(); as rule) {
        @let text = i18n.rule(rule);
        <h1 class="row"><span class="dot {{ rule.color ?? '' }}"></span>{{ text.title }}</h1>
        <p class="description">{{ text.description }}</p>
        <h2 class="section-title">{{ t().letters }}</h2>
        <p class="letters">{{ text.letters }}</p>
        @if (rule.example; as example) {
          <h2 class="section-title">{{ t().example }}</h2>
          <p class="quran example" lang="ar">@for (part of parts(); track $index) {<span [class]="part.colored ? rule.color : null">{{ part.text }}</span>}</p>
          <p class="muted reference">{{ i18n.reference(example) }}</p>
          <button type="button" class="button primary" (click)="active() ? samples.stop() : samples.playRule(rule)">
            <app-icon [name]="active() ? 'player-stop' : 'volume'" />{{ active() ? t().stop : t().listenToReciter }}
          </button>
        }
        <p class="muted note">{{ rule.color ? t().ruleHasColor : t().ruleHasNoColor }}</p>
      }
    </main>
  `,
  styles: `
    .back { gap: 0; margin: -0.5rem -0.75rem 0.5rem; }
    a { color: inherit; }
    h1 { font-size: 1.75rem; }
    .description { font-size: 1.125rem; line-height: 1.8; }
    .letters { font-size: 1.3125rem; }
    .example { padding: 0.875rem; border-radius: 1.25rem; background: var(--card); font-size: 2.25rem; }
    .reference { margin: 0.5rem 0 0.875rem; text-align: center; }
    .note { margin-top: 1rem; }
  `,
})
export class RuleComponent implements OnDestroy {
  protected readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly samples = inject(SamplePlayer);
  /** Identifiant pris dans l'adresse de la page. */
  readonly id = input.required<string>();
  protected readonly rule = computed(() => ruleById(this.id()));
  protected readonly active = computed(() => this.samples.isActive('rule', this.id()));
  /** « a[b]c » : les parties impaires sont colorées. */
  protected readonly parts = computed(() =>
    (this.rule()?.example?.text ?? '').split(/[[\]]/).map((text, index) => ({ text, colored: index % 2 === 1 })),
  );

  ngOnDestroy(): void {
    if (this.active()) void this.samples.stop();
  }
}
