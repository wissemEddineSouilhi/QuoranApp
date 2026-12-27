import {
  ApplicationConfig,
  inject,
  Injector,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { DownloadsService } from './core/storage/downloads.service';
import { PersistentStore } from './core/storage/persistent-store.service';

/** Les réglages doivent être lus avant la création des services qui les utilisent. */
async function loadSavedState(): Promise<void> {
  const injector = inject(Injector);
  try {
    await inject(PersistentStore).load();
    await injector.get(DownloadsService).verify();
  } catch (error) {
    console.error('Données enregistrées illisibles', error);
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideAppInitializer(loadSavedState),
  ],
};
