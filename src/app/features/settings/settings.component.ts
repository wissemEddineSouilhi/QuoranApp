import { Component, inject } from '@angular/core';
import { Language } from '../../core/format';
import { I18nService } from '../../core/i18n/i18n.service';
import { PlayerService } from '../../core/player/player.service';
import { Mode, SettingsService, TEXT_SIZE, Theme } from '../../core/storage/settings.service';
import { ExerciseSwitchComponent } from '../../shared/exercise-switch.component';
import { IconComponent } from '../../shared/icon.component';
import { IconName } from '../../shared/icons';

const MODES = [
  { value: 'listen', icon: 'headphones', title: 'modeListen', description: 'modeListenHint' },
  { value: 'read', icon: 'book', title: 'modeRead', description: 'modeReadHint' },
  { value: 'tajweed', icon: 'school', title: 'modeTajweed', description: 'modeTajweedHint' },
] as const satisfies { value: Mode; icon: IconName; title: string; description: string }[];
/** Chaque langue s'affiche sous son propre nom, pour rester reconnaissable. */
const LANGUAGES: { value: Language; name: string }[] = [
  { value: 'ar', name: 'العربية' },
  { value: 'fr', name: 'Français' },
  { value: 'en', name: 'English' },
];
const THEMES = [
  { value: 'auto', name: 'themeAuto' },
  { value: 'light', name: 'themeLight' },
  { value: 'dark', name: 'themeDark' },
] as const satisfies { value: Theme; name: string }[];

@Component({
  selector: 'app-settings',
  imports: [ExerciseSwitchComponent, IconComponent],
  template: `
    <main class="page">
      <h1>{{ t().tabSettings }}</h1>
      <h2 class="section-title" id="mode-title">{{ t().mode }}</h2>
      <div role="radiogroup" aria-labelledby="mode-title">
        @for (mode of modes; track mode.value) {
          <button type="button" class="mode" role="radio" [attr.aria-checked]="settings.mode() === mode.value" (click)="setMode(mode.value)">
            <app-icon [name]="mode.icon" /><span class="grow"><b>{{ t()[mode.title] }}</b><span class="muted">{{ t()[mode.description] }}</span></span>
            <app-icon [name]="settings.mode() === mode.value ? 'circle-check' : 'circle'" />
          </button>
        }
      </div>
      @if (settings.mode() === 'tajweed') {
        <h2 class="section-title">{{ t().exercise }}</h2>
        <app-exercise-switch (changed)="player.pause()" />
        <p class="muted hint">{{ settings.verseByVerse() ? t().verseByVerseHint : t().shadowingHint }}</p>
      }

      <h2 class="section-title" id="language-title">{{ t().language }}</h2>
      <div class="segments" role="group" aria-labelledby="language-title">
        @for (language of languages; track language.value) {
          <button type="button" [lang]="language.value" [attr.aria-pressed]="settings.language() === language.value" (click)="settings.language.set(language.value)">{{ language.name }}</button>
        }
      </div>

      <h2 class="section-title" id="theme-title">{{ t().theme }}</h2>
      <div class="segments" role="group" aria-labelledby="theme-title">
        @for (theme of themes; track theme.value) {
          <button type="button" [attr.aria-pressed]="settings.theme() === theme.value" (click)="settings.theme.set(theme.value)">{{ t()[theme.name] }}</button>
        }
      </div>
      @if (settings.theme() === 'auto') { <p class="muted hint">{{ t().themeAutoHint }}</p> }

      <h2 class="section-title">{{ t().text }}</h2>
      <label class="row"><span class="grow">{{ t().textSize }}</span><input type="range" [min]="sizes.min" [max]="sizes.max" [value]="settings.textSize()" (input)="setTextSize($event)" /></label>
      <p class="quran" lang="ar" [style.font-size.px]="settings.textSize()">ٱللَّهُ ٱلصَّمَ<span class="qalqala">دُ</span></p>

      <h2 class="section-title">{{ t().about }}</h2>
      <p>{{ t().riwaya }}</p>
      <p class="muted">{{ t().credits }}</p>
    </main>
  `,
  styles: `
    .mode { display: flex; align-items: center; gap: 0.75rem; width: 100%; margin-top: 0.5rem; padding: 0.75rem 0.875rem; border: 2px solid var(--line); border-radius: 1rem; background: var(--card); text-align: start; }
    .mode b { font-size: 1.0625rem; }
    .mode .muted { display: block; }
    .mode[aria-checked='true'] { border-color: var(--accent); }
    .mode[aria-checked='true'] app-icon:last-child { color: var(--ghunna); }
    app-exercise-switch { display: block; margin-top: 0.5rem; }
    .section-title + .segments { margin-top: 0.5rem; }
    .hint { margin-top: 0.5rem; }
    input { flex: 2; height: 2.75rem; accent-color: var(--accent); }
  `,
})
export class SettingsComponent {
  protected readonly t = inject(I18nService).t;
  protected readonly settings = inject(SettingsService);
  protected readonly player = inject(PlayerService);
  protected readonly modes = MODES;
  protected readonly languages = LANGUAGES;
  protected readonly themes = THEMES;
  protected readonly sizes = TEXT_SIZE;

  protected setMode(mode: Mode): void {
    if (mode === this.settings.mode()) return;
    void this.player.pause();
    this.settings.mode.set(mode);
  }

  protected setTextSize(event: Event): void {
    this.settings.textSize.set(Number((event.target as HTMLInputElement).value));
  }
}
