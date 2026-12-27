import { Component, computed, inject, input, OnDestroy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ruleById } from '../../core/data/rules';
import { SamplePlayer } from '../../core/player/sample-player.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-rule',
  imports: [RouterLink, IconComponent],
  template: `
    <main class="page">
      <div class="row back"><a class="icon-button" routerLink="/rules" aria-label="رجوع"><app-icon name="chevron-right" /></a><span class="muted">{{ rule()?.chapter }}</span></div>
      @if (rule(); as rule) {
        <h1 class="row"><span class="dot {{ rule.color ?? '' }}"></span>{{ rule.title }}</h1>
        <p class="description">{{ rule.description }}</p>
        <h2 class="section-title">الحروف</h2>
        <p class="letters">{{ rule.letters }}</p>
        @if (rule.example; as example) {
          <h2 class="section-title">مثال</h2>
          <p class="quran example">@for (part of parts(); track $index) {<span [class]="part.colored ? rule.color : null">{{ part.text }}</span>}</p>
          <p class="muted reference">{{ example.reference }}</p>
          <button type="button" class="button primary" (click)="active() ? samples.stop() : samples.playRule(rule)">
            <app-icon [name]="active() ? 'player-stop' : 'volume'" />{{ active() ? 'إيقاف' : 'استمع بصوت ماهر المعيقلي' }}
          </button>
        }
        <p class="muted note">{{ rule.color ? 'لهذا الحكم لون في النص.' : 'لا لون لهذا الحكم في النص.' }}</p>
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
