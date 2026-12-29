import { computed, inject, Injectable } from '@angular/core';
import { Language } from '../format';
import { PersistentStore } from './persistent-store.service';

export type Mode = 'listen' | 'read' | 'tajweed';
export type Exercise = 'verse' | 'shadowing';
/** `auto` : suit le thème du téléphone. */
export type Theme = 'auto' | 'light' | 'dark';

export const TEXT_SIZE = { min: 22, max: 38, default: 27 } as const;

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly store = inject(PersistentStore);

  readonly mode = this.store.persisted<Mode>('mode', 'listen');
  readonly exercise = this.store.persisted<Exercise>('exercise', 'verse');
  readonly language = this.store.persisted<Language>('language', 'ar');
  readonly theme = this.store.persisted<Theme>('theme', 'auto');
  readonly textSize = this.store.persisted<number>('textSize', TEXT_SIZE.default);
  /** En shadowing : démarrer l'enregistrement en même temps que la file. */
  readonly recordWithQueue = this.store.persisted<boolean>('recordWithQueue', false);

  /** Sur ordinateur : volume de 0 à 1, et panneau « en cours » ouvert. */
  readonly volume = this.store.persisted<number>('volume', 1);
  readonly nowPlaying = this.store.persisted<boolean>('nowPlaying', true);

  readonly verseByVerse = computed(() => this.mode() === 'tajweed' && this.exercise() === 'verse');
  readonly shadowing = computed(() => this.mode() === 'tajweed' && this.exercise() === 'shadowing');
}
