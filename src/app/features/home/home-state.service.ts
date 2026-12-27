import { Injectable, signal } from '@angular/core';

/** Garde la recherche et la position de la liste quand on change d'onglet. */
@Injectable({ providedIn: 'root' })
export class HomeState {
  readonly query = signal('');
  readonly savedOnly = signal(false);
  /** Mode Lecture. */
  readonly readFilter = signal<'all' | 'unread' | 'read'>('all');
  scrollTop = 0;
}
