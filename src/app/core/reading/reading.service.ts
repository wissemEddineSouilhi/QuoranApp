import { computed, inject, Injectable } from '@angular/core';
import { SURAHS } from '../data/surahs';
import { PersistentStore } from '../storage/persistent-store.service';

export interface VersePlace {
  surahId: number;
  verse: number;
}

interface ReadingState {
  /** Sourates lues dans la lecture en cours du Coran. */
  done: number[];
  /** Dernier verset affiché, par sourate : retenu tout seul. */
  places: Record<number, number>;
  /** Dernière sourate ouverte. */
  last: number | null;
  /** Marque-page posé par l'utilisateur. Il n'y en a qu'un, comme dans un livre. */
  mark: VersePlace | null;
  /** Nombre de lectures complètes déjà terminées. */
  khatmas: number;
}

const START: ReadingState = { done: [], places: {}, last: null, mark: null, khatmas: 0 };
const VERSE_TOTAL = SURAHS.reduce((total, surah) => total + surah.verseCount, 0);

/** Mode Lecture : où l'on s'est arrêté, et ce qui est déjà lu. */
@Injectable({ providedIn: 'root' })
export class ReadingService {
  private readonly state = inject(PersistentStore).persisted<ReadingState>('reading', START);

  readonly mark = computed(() => this.state().mark);
  readonly khatmas = computed(() => this.state().khatmas);
  /** Endroit retenu automatiquement, sauf si c'est aussi celui du marque-page. */
  readonly lastPlace = computed<VersePlace | null>(() => {
    const { last, mark } = this.state();
    if (last === null) return null;
    const verse = this.place(last);
    return mark?.surahId === last && mark.verse === verse ? null : { surahId: last, verse };
  });
  readonly versesRead = computed(() =>
    SURAHS.reduce((total, { id, verseCount }) => total + (this.isDone(id) ? verseCount : this.startedVerse(id)), 0),
  );
  readonly percent = computed(() => {
    const verses = this.versesRead();
    return verses ? Math.max(1, Math.floor((verses / VERSE_TOTAL) * 100)) : 0;
  });
  readonly complete = computed(() => this.state().done.length === SURAHS.length);
  readonly verseTotal = VERSE_TOTAL;

  isDone(surahId: number): boolean {
    return this.state().done.includes(surahId);
  }

  place(surahId: number): number {
    return this.state().places[surahId] ?? 1;
  }

  /** Verset atteint dans une sourate commencée mais pas finie, sinon 0. */
  startedVerse(surahId: number): number {
    const verse = this.place(surahId);
    return verse > 1 && !this.isDone(surahId) ? verse : 0;
  }

  savePlace(surahId: number, verse: number): void {
    const { last, places } = this.state();
    if (last === surahId && places[surahId] === verse) return;
    this.state.update((state) => ({ ...state, last: surahId, places: { ...state.places, [surahId]: verse } }));
  }

  /** Pose le marque-page, ou l'enlève s'il est déjà là. Renvoie `true` s'il est posé. */
  toggleMark(surahId: number, verse: number): boolean {
    const mark = this.state().mark;
    const remove = mark?.surahId === surahId && mark.verse === verse;
    this.state.update((state) => ({ ...state, mark: remove ? null : { surahId, verse } }));
    return !remove;
  }

  /** Sourate lue : sa place et son marque-page ne servent plus. */
  finish(surahId: number): void {
    this.state.update((state) => {
      const places = { ...state.places };
      delete places[surahId];
      return {
        ...state,
        places,
        done: [...state.done.filter((id) => id !== surahId), surahId],
        last: state.last === surahId ? null : state.last,
        mark: state.mark?.surahId === surahId ? null : state.mark,
      };
    });
  }

  unfinish(surahId: number): void {
    this.state.update((state) => ({ ...state, done: state.done.filter((id) => id !== surahId) }));
  }

  startAgain(): void {
    this.state.update(({ khatmas }) => ({ ...START, khatmas: khatmas + 1 }));
  }

  nextSurahId(surahId: number): number | null {
    return surahId < SURAHS.length ? surahId + 1 : null;
  }
}
