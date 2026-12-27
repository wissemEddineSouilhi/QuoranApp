import { inject, Injectable } from '@angular/core';
import { surahById } from '../data/surahs';
import { RECITER } from '../reciter';
import { FileStore } from '../storage/file-store.service';
import { parseTajweed, TajweedSegment } from '../tajweed/tajweed-parser';

const TEXT_API = 'https://api.quran.com/api/v4/quran/verses/uthmani_tajweed';
const TIMING_API = `https://qul.tarteel.ai/api/v1/audio/surah_segments/${RECITER.recitationId}`;

export const BASMALA = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';
/** La Fatiha contient déjà la basmala comme verset, et At-Tawba n'en a pas. */
export const hasBasmala = (surahId: number) => surahId !== 1 && surahId !== 9;

export interface Verse {
  number: number;
  segments: TajweedSegment[];
  /** Début et fin dans la récitation, en secondes. */
  from: number;
  to: number;
}

/** Forme enregistrée sur le téléphone : le balisage d'origine, relu à chaque ouverture. */
interface StoredSurah {
  verses: { markup: string; from: number; to: number }[];
}

interface TextResponse {
  verses: { verse_key: string; text_uthmani_tajweed: string }[];
}

interface TimingResponse {
  segments: Record<string, { time_from: number; time_to: number }>;
}

const textPath = (surahId: number) => `text/${surahId}.json`;

@Injectable({ providedIn: 'root' })
export class QuranService {
  private readonly files = inject(FileStore);
  private readonly loaded = new Map<number, Promise<Verse[]>>();

  /** Texte et minutages : mémoire, puis téléphone, puis Internet. */
  load(surahId: number): Promise<Verse[]> {
    let verses = this.loaded.get(surahId);
    if (!verses) {
      verses = this.read(surahId);
      this.loaded.set(surahId, verses);
      verses.catch(() => this.loaded.delete(surahId));
    }
    return verses;
  }

  /** Garantit que le texte est bien écrit sur le téléphone, pour l'utilisation hors ligne. */
  async store(surahId: number): Promise<void> {
    if (isComplete(await this.files.readJson<StoredSurah>('downloads', textPath(surahId)), surahId)) return;
    await this.files.writeJson('downloads', textPath(surahId), await fetchSurah(surahId));
  }

  private async read(surahId: number): Promise<Verse[]> {
    let stored = await this.files.readJson<StoredSurah>('downloads', textPath(surahId));
    if (!isComplete(stored, surahId)) {
      stored = await fetchSurah(surahId);
      // Mémoire pleine : le texte reste utilisable, il sera simplement redemandé plus tard.
      await this.files.writeJson('downloads', textPath(surahId), stored).catch(() => undefined);
    }
    return stored.verses.map(({ markup, from, to }, index) => ({
      number: index + 1,
      segments: parseTajweed(markup),
      from,
      to,
    }));
  }
}

function isComplete(stored: StoredSurah | null, surahId: number): stored is StoredSurah {
  return stored?.verses?.length === surahById(surahId).verseCount;
}

async function fetchSurah(surahId: number): Promise<StoredSurah> {
  const { verseCount } = surahById(surahId);
  const [text, timing] = await Promise.all([
    getJson<TextResponse>(`${TEXT_API}?chapter_number=${surahId}`),
    getJson<TimingResponse>(`${TIMING_API}?surah=${surahId}&from=1&to=${verseCount}&per_page=300`),
  ]);
  if (text.verses.length !== verseCount) {
    throw new Error(`Sourate ${surahId} : ${text.verses.length} versets reçus sur ${verseCount}`);
  }
  return {
    verses: text.verses.map((verse) => {
      const time = timing.segments[verse.verse_key];
      if (!time) throw new Error(`Minutage absent pour ${verse.verse_key}`);
      return { markup: verse.text_uthmani_tajweed, from: time.time_from / 1000, to: time.time_to / 1000 };
    }),
  };
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status} : ${new URL(url).host}`);
  return (await response.json()) as T;
}
