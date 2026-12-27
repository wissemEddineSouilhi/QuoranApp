import { effect, inject, Injectable, Injector, signal, WritableSignal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

/** Garde de petits réglages sur le téléphone. `load` est appelé avant l'affichage de l'app. */
@Injectable({ providedIn: 'root' })
export class PersistentStore {
  private readonly injector = inject(Injector);
  private readonly saved = new Map<string, unknown>();

  async load(): Promise<void> {
    const { keys } = await Preferences.keys();
    await Promise.all(
      keys.map(async (key) => {
        const { value } = await Preferences.get({ key });
        if (value === null) return;
        try {
          this.saved.set(key, JSON.parse(value));
        } catch {
          // Valeur illisible : on repart de la valeur par défaut.
        }
      }),
    );
  }

  /** Signal enregistré à chaque changement. */
  persisted<T>(key: string, fallback: T): WritableSignal<T> {
    const value = signal<T>(this.saved.has(key) ? (this.saved.get(key) as T) : fallback);
    let first = true;
    effect(
      () => {
        const json = JSON.stringify(value());
        if (first) first = false;
        else void Preferences.set({ key, value: json });
      },
      { injector: this.injector },
    );
    return value;
  }
}
