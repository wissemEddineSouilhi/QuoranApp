import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { SettingsService } from '../storage/settings.service';

/** Thème clair ou sombre : celui du téléphone, sauf si l'utilisateur en a choisi un. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly settings = inject(SettingsService);
  private readonly phone = window.matchMedia?.('(prefers-color-scheme: dark)');
  private readonly phoneIsDark = signal(this.phone?.matches ?? false);

  readonly dark = computed(() => {
    const theme = this.settings.theme();
    return theme === 'auto' ? this.phoneIsDark() : theme === 'dark';
  });

  constructor() {
    this.phone?.addEventListener('change', ({ matches }) => this.phoneIsDark.set(matches));
    effect(() => {
      document.documentElement.dataset['theme'] = this.dark() ? 'dark' : 'light';
    });
  }
}
