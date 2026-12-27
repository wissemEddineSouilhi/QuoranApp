import { COLOR_LEGEND, TAJWEED_RULES } from './rules';
import { surahById, SURAHS } from './surahs';

describe('données embarquées', () => {
  it('contient les 114 sourates et les 6236 versets', () => {
    expect(SURAHS.map((surah) => surah.id)).toEqual(Array.from({ length: 114 }, (_, index) => index + 1));
    expect(SURAHS.reduce((total, surah) => total + surah.verseCount, 0)).toBe(6236);
    expect(SURAHS.every((surah) => surah.duration > 0 && surah.latinName && surah.name)).toBe(true);
  });

  it('contient 37 règles différentes, dont 35 avec un exemple lisible', () => {
    expect(new Set(TAJWEED_RULES.map((rule) => rule.id)).size).toBe(37);
    const examples = TAJWEED_RULES.flatMap((rule) => rule.example ?? []);
    expect(examples).toHaveLength(35);
    for (const example of examples) {
      expect(example.to).toBeGreaterThan(example.from);
      expect(example.to).toBeLessThanOrEqual(surahById(example.surahId).duration + 1);
    }
  });

  it('explique chaque couleur dans la légende', () => {
    const colors = COLOR_LEGEND.map((item) => item.color);
    expect(TAJWEED_RULES.every((rule) => !rule.color || colors.includes(rule.color))).toBe(true);
  });
});
