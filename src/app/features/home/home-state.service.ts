import { Injectable, signal } from '@angular/core';

/** Garde la recherche et la position de la liste quand on change d'onglet. */
@Injectable({ providedIn: 'root' })
export class HomeState {
  readonly query = signal('');
  readonly savedOnly = signal(false);
  scrollTop = 0;
}
