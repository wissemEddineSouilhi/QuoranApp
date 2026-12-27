import { formatDay, formatSize, formatTime } from './format';

describe('format', () => {
  it('écrit les durées avec les chiffres de la langue', () => {
    expect(formatTime(5.9, 'ar')).toBe('٠:٠٥');
    expect(formatTime(3725, 'ar')).toBe('١:٠٢:٠٥');
    expect(formatTime(3725, 'fr')).toBe('1:02:05');
  });

  it('écrit les tailles avec l’unité de la langue', () => {
    expect(formatSize(12_400_000, 'ar')).toBe('١٢ م.ب');
    expect(formatSize(1_500_000_000, 'ar')).toBe('١٫٥ غ.ب');
    expect(formatSize(1_500_000_000, 'fr')).toBe('1,5 Go');
    expect(formatSize(1_500_000_000, 'en')).toBe('1.5 GB');
  });

  it('nomme aujourd’hui et hier, et date le reste', () => {
    const now = new Date(2026, 11, 27, 12);
    expect(formatDay(new Date(2026, 11, 27, 1).getTime(), 'ar', now)).toBe('اليوم');
    expect(formatDay(new Date(2026, 11, 26, 23).getTime(), 'en', now)).toBe('Yesterday');
    expect(formatDay(new Date(2026, 11, 20).getTime(), 'ar', now)).toContain('ديسمبر');
    expect(formatDay(new Date(2026, 11, 20).getTime(), 'fr', now)).toBe('20 décembre 2026');
  });
});
