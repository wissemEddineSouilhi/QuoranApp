import { ruleById, TajweedColor } from '../data/rules';

/** Lettre écrite mais non prononcée : elle est grisée, sans fiche de règle. */
export const SILENT_LETTER = 'silent-letter';

export interface TajweedSegment {
  text: string;
  /** Identifiant de la fiche de règle, ou `SILENT_LETTER`. */
  rule: string | null;
  color: TajweedColor | null;
}

/** Nom donné par la source → fiche de règle de l'app. */
const RULE_BY_TAG: Readonly<Record<string, string>> = {
  madda_necessary: 'laz',
  madda_obligatory: 'mut',
  madda_permissible: 'ari',
  madda_normal: 'tab',
  ghunnah: 'ghu',
  ikhafa: 'ikh',
  ikhafa_shafawi: 'ikhs',
  idgham_ghunnah: 'idg',
  idgham_shafawi: 'idgs',
  idgham_wo_ghunnah: 'idn',
  idgham_mutajanisayn: 'mtj',
  idgham_mutaqaribayn: 'mtq',
  iqlab: 'iql',
  qalaqah: 'qak',
  ham_wasl: 'was',
  laam_shamsiyah: 'sha',
  slnt: SILENT_LETTER,
};

const TOKEN = /<tajweed class=["']?(\w+)["']?>|<\/tajweed>|<[^>]+>|[^<]+/g;
const MARKS = '[\\u064B-\\u0670\\u06D6-\\u06ED\\u200c]*';
const WORD_ENDS_AFTER_MADD = new RegExp(`^${MARKS}[اىو]?${MARKS}\\s`);
/** Lettre avec soukoun suivie d'une autre lettre du même mot : petite qalqala. */
const INSIDE_WORD = /^.\u0652[\u0621-\u064A\u0671]/;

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

function resolveRule(tag: string, source: string, tagStart: number, contentStart: number): string | null {
  const rule = RULE_BY_TAG[tag] ?? null;
  if (rule === 'mut') {
    const contentEnd = source.indexOf('</tajweed>', contentStart);
    return isMunfasil(stripTags(source.slice(0, tagStart)), stripTags(source.slice(contentEnd))) ? 'mun' : rule;
  }
  if (rule === 'qak' && INSIDE_WORD.test(stripTags(source.slice(contentStart)))) return 'qas';
  return rule;
}

/** Découpe le balisage d'un verset en morceaux colorés. Les balises imbriquées sont gérées. */
export function parseTajweed(markup: string): TajweedSegment[] {
  const source = markup.replace(/<span class=["']?end["']?>[\s\S]*?<\/span>/g, '').trimEnd();
  const segments: TajweedSegment[] = [];
  const stack: (string | null)[] = [];

  for (const match of source.matchAll(TOKEN)) {
    const [token, tag] = match;
    if (tag) {
      stack.push(resolveRule(tag, source, match.index, match.index + token.length));
    } else if (token === '</tajweed>') {
      stack.pop();
    } else if (!token.startsWith('<')) {
      const rule = stack.at(-1) ?? null;
      const color = rule === SILENT_LETTER ? 'silent' : rule ? (ruleById(rule)?.color ?? null) : null;
      segments.push({ text: token, rule, color });
    }
  }
  return segments;
}
