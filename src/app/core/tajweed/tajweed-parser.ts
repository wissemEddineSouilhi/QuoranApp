/** Couleur affichée pour une règle ; `null` = couleur normale du texte. */
export type TajweedColor = 'lazim' | 'muttasil' | 'munfasil' | 'natural' | 'ghunna' | 'qalqala' | 'silent';

export interface TajweedSegment {
  text: string;
  color: TajweedColor | null;
}

const COLOR_BY_RULE: Record<string, TajweedColor> = {
  madda_necessary: 'lazim',
  madda_obligatory: 'muttasil',
  madda_permissible: 'munfasil',
  madda_normal: 'natural',
  ghunnah: 'ghunna',
  ikhafa: 'ghunna',
  ikhafa_shafawi: 'ghunna',
  idgham_ghunnah: 'ghunna',
  idgham_shafawi: 'ghunna',
  iqlab: 'ghunna',
  qalaqah: 'qalqala',
  idgham_wo_ghunnah: 'silent',
  idgham_mutajanisayn: 'silent',
  idgham_mutaqaribayn: 'silent',
  ham_wasl: 'silent',
  laam_shamsiyah: 'silent',
  slnt: 'silent',
};

const TOKEN = /<tajweed class=["']?(\w+)["']?>|<\/tajweed>|<[^>]+>|[^<]+/g;
const MARKS = '[\\u064B-\\u0670\\u06D6-\\u06ED\\u200c]*';
const WORD_ENDS_AFTER_MADD = new RegExp(`^${MARKS}[اىو]?${MARKS}\\s`);

const stripTags = (value: string) => value.replace(/<[^>]+>/g, '');

/**
 * La source classe le madd munfasil et le muttasil sous le même nom.
 * Munfasil : le mot se termine après la lettre allongée, ou bien c'est يا / ها
 * écrit collé au mot suivant (يَٰٓأَيُّهَا, هَٰٓأَنتُمْ).
 */
function isMunfasil(before: string, after: string): boolean {
  if (WORD_ENDS_AFTER_MADD.test(after)) return true;
  const wordStart = before.split(' ').pop() ?? '';
  return /^و?(يَ|هَ)$/.test(wordStart) && /^[أإ]/.test(after);
}

/** Découpe le balisage d'un verset en morceaux colorés. Les balises imbriquées sont gérées. */
export function parseTajweed(markup: string): TajweedSegment[] {
  const source = markup.replace(/<span class=["']?end["']?>[\s\S]*?<\/span>/g, '').trimEnd();
  const segments: TajweedSegment[] = [];
  const stack: (TajweedColor | null)[] = [];

  for (const match of source.matchAll(TOKEN)) {
    const [token, rule] = match;
    if (rule) {
      let color = COLOR_BY_RULE[rule] ?? null;
      if (rule === 'madda_obligatory') {
        const start = match.index + token.length;
        const end = source.indexOf('</tajweed>', start);
        const before = stripTags(source.slice(0, match.index));
        if (isMunfasil(before, stripTags(source.slice(end)))) color = 'munfasil';
      }
      stack.push(color);
    } else if (token === '</tajweed>') {
      stack.pop();
    } else if (!token.startsWith('<')) {
      segments.push({ text: token, color: stack.at(-1) ?? null });
    }
  }
  return segments;
}
