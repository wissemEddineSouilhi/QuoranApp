const DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function arabicNumber(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => DIGITS[Number(digit)]);
}

/** Durée en secondes → « ٣:٠٥ » ou « ١:٠٣:٠٥ ». */
export function arabicTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return arabicNumber(`${hours ? `${hours}:${pad(minutes)}` : minutes}:${pad(total % 60)}`);
}

export function arabicVerseCount(count: number): string {
  return `${arabicNumber(count)} ${count >= 3 && count <= 10 ? 'آيات' : 'آية'}`;
}

export function arabicSize(bytes: number): string {
  const megabytes = bytes / 1_000_000;
  return megabytes >= 1000
    ? `${arabicNumber((megabytes / 1000).toFixed(1)).replace('.', '٫')} غ.ب`
    : `${arabicNumber(Math.max(1, Math.round(megabytes)))} م.ب`;
}

/** « اليوم », « أمس », ou la date. */
export function arabicDay(timestamp: number, now = new Date()): string {
  const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const date = new Date(timestamp);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days <= 0) return 'اليوم';
  if (days === 1) return 'أمس';
  return new Intl.DateTimeFormat('ar-u-nu-arab-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}
