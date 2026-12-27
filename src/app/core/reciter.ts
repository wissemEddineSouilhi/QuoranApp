/** Seul récitant de la première version. Une autre lecture (Qaloun) ajoutera une entrée de ce type. */
export const RECITER = {
  name: 'ماهر المعيقلي',
  latinName: 'Maher al-Muaiqly',
  /** Identifiant dans QUL. */
  recitationId: 65,
  audioBase: 'https://audio-cdn.tarteel.ai/quran/surah/maherAlMuaiqly/murattal/mp3',
  /** MP3 à débit constant de 128 kbit/s. */
  bytesPerSecond: 16_000,
} as const;

export const surahFileName = (surahId: number) => `${String(surahId).padStart(3, '0')}.mp3`;

export const remoteAudioUrl = (surahId: number) => `${RECITER.audioBase}/${surahFileName(surahId)}`;
