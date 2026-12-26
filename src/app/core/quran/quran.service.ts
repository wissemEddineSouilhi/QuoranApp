import { Injectable } from '@angular/core';
import { parseTajweed, TajweedSegment } from '../tajweed/tajweed-parser';

const TEXT_API = 'https://api.quran.com/api/v4/quran/verses/uthmani_tajweed';
const AUDIO_API = 'https://qul.tarteel.ai/api/v1/audio/surah_segments/65';

export interface SurahInfo {
  id: number;
  name: string;
  verseCount: number;
}

export interface Verse {
  number: number;
  segments: TajweedSegment[];
  /** Début et fin dans la récitation, en secondes. */
  from: number;
  to: number;
}

export interface Surah extends SurahInfo {
  audioUrl: string;
  verses: Verse[];
}

interface TextResponse {
  verses: { verse_key: string; text_uthmani_tajweed: string }[];
}

interface AudioResponse {
  audio: { url: string };
  segments: Record<string, { time_from: number; time_to: number }>;
}

/** Trois sourates suffisent pour les tests : deux courtes, et une assez longue pour verrouiller l'écran. */
export const TEST_SURAHS: SurahInfo[] = [
  { id: 112, name: 'الإخلاص', verseCount: 4 },
  { id: 1, name: 'الفاتحة', verseCount: 7 },
  { id: 67, name: 'الملك', verseCount: 30 },
];

@Injectable({ providedIn: 'root' })
export class QuranService {
  async load(info: SurahInfo): Promise<Surah> {
    const [text, audio] = await Promise.all([
      getJson<TextResponse>(`${TEXT_API}?chapter_number=${info.id}`),
      getJson<AudioResponse>(`${AUDIO_API}?surah=${info.id}&from=1&to=${info.verseCount}&per_page=300`),
    ]);
    const verses = text.verses.map((verse, index): Verse => {
      const timing = audio.segments[verse.verse_key];
      if (!timing) throw new Error(`Minutage absent pour ${verse.verse_key}`);
      return {
        number: index + 1,
        segments: parseTajweed(verse.text_uthmani_tajweed),
        from: timing.time_from / 1000,
        to: timing.time_to / 1000,
      };
    });
    if (verses.length !== info.verseCount) {
      throw new Error(`${verses.length} versets reçus sur ${info.verseCount}`);
    }
    return { ...info, audioUrl: audio.audio.url, verses };
  }
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status} : ${new URL(url).host}`);
  return (await response.json()) as T;
}
