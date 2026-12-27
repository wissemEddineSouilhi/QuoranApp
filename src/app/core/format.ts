export type Language = 'ar' | 'fr' | 'en';

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const SIZE_UNITS: Record<Language, { mega: string; giga: string; decimal: string }> = {
  ar: { mega: 'م.ب', giga: 'غ.ب', decimal: '٫' },
  fr: { mega: 'Mo', giga: 'Go', decimal: ',' },
  en: { mega: 'MB', giga: 'GB', decimal: '.' },
};
const DATE_LOCALES: Record<Language, string> = { ar: 'ar-u-nu-arab-ca-gregory', fr: 'fr', en: 'en-GB' };
const RECENT_DAYS: Record<Language, [today: string, yesterday: string]> = {
  ar: ['اليوم', 'أمس'],
  fr: ['Aujourd’hui', 'Hier'],
  en: ['Today', 'Yesterday'],
};

/** Chiffres arabes en arabe, chiffres latins ailleurs. */
export function formatNumber(value: number | string, language: Language): string {
  return language === 'ar' ? String(value).replace(/\d/g, (digit) => ARABIC_DIGITS[Number(digit)]) : String(value);
}

/** Durée en secondes → « 3:05 » ou « 1:03:05 ». */
export function formatTime(seconds: number, language: Language): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return formatNumber(`${hours ? `${hours}:${pad(minutes)}` : minutes}:${pad(total % 60)}`, language);
}

export function formatSize(bytes: number, language: Language): string {
  const { mega, giga, decimal } = SIZE_UNITS[language];
  const megabytes = bytes / 1_000_000;
  return megabytes >= 1000
    ? `${formatNumber((megabytes / 1000).toFixed(1), language).replace('.', decimal)} ${giga}`
    : `${formatNumber(Math.max(1, Math.round(megabytes)), language)} ${mega}`;
}

/** « Aujourd'hui », « Hier », ou la date. */
export function formatDay(timestamp: number, language: Language, now = new Date()): string {
  const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const date = new Date(timestamp);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days <= 1) return RECENT_DAYS[language][Math.max(0, days)];
  return new Intl.DateTimeFormat(DATE_LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}
