import { arabicDay, arabicSize, arabicTime, arabicVerseCount } from './format';

describe('format', () => {
  it('écrit les durées', () => {
    expect(arabicTime(5.9)).toBe('٠:٠٥');
    expect(arabicTime(3725)).toBe('١:٠٢:٠٥');
  });

  it('accorde le mot verset', () => {
    expect(arabicVerseCount(4)).toBe('٤ آيات');
    expect(arabicVerseCount(286)).toBe('٢٨٦ آية');
  });

  it('écrit les tailles', () => {
    expect(arabicSize(12_400_000)).toBe('١٢ م.ب');
    expect(arabicSize(1_500_000_000)).toBe('١٫٥ غ.ب');
  });

  it('nomme les jours récents', () => {
    const now = new Date(2026, 11, 27, 9);
    expect(arabicDay(new Date(2026, 11, 27, 1).getTime(), now)).toBe('اليوم');
    expect(arabicDay(new Date(2026, 11, 26, 23).getTime(), now)).toBe('أمس');
    expect(arabicDay(new Date(2026, 11, 20).getTime(), now)).toContain('ديسمبر');
  });
});
