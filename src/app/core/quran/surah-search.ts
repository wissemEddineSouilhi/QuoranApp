import { SurahInfo } from '../data/surahs';

/** Autres orthographes courantes, en plus du nom affiché. */
const ALIASES: Readonly<Record<number, readonly string[]>> = {
  2: ['Al Bakara'],
  3: ['Ali Imran'],
  4: ['An Nisa'],
  10: ['Yunus', 'Younouss'],
  11: ['Hud'],
  12: ['Yusuf', 'Youssef', 'Youssof'],
  24: ['An Nur'],
  29: ['Al Ankabut'],
  31: ['Luqman', 'Loqman'],
  36: ['Ya Sin', 'Yasin'],
  47: ['Muhammad'],
  52: ['At Tur'],
  55: ['Ar Rahman'],
  67: ['Al Mulk'],
  71: ['Nuh'],
  106: ['Quraysh', 'Koreich'],
};

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Ignore les accents, les voyelles arabes, les espaces, les tirets et les variantes de alif, ta et ya. */
function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/ٱ/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/ـ/g, '')
    .trim();
}

const compact = (value: string) => normalize(value).replace(/^el\b/, 'al').replace(/\s/g, '');

export function searchSurahs(surahs: readonly SurahInfo[], query: string): readonly SurahInfo[] {
  const value = normalize(query).replace(/^(?:sourate|soura|surah|sura|سوره)\s+/, '');
  if (!value) return surahs;
  if (/^\d+$/.test(value)) return surahs.filter((surah) => surah.id === Number(value));
  const search = compact(value);
  return surahs.filter((surah) =>
    [surah.name, surah.latinName, ...(ALIASES[surah.id] ?? [])].some((name) => compact(name).includes(search)),
  );
}
