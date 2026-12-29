import { computed, inject, Injectable } from '@angular/core';
import { COLOR_LEGEND, RuleExample, TajweedRule } from '../data/rules';
import { surahById } from '../data/surahs';
import { formatDay, formatNumber, formatSize, formatTime } from '../format';
import { RECITER } from '../reciter';
import { SettingsService } from '../storage/settings.service';
import { LayoutService } from '../ui/layout.service';
import { DESKTOP_MESSAGES, MESSAGES } from './messages';
import { RULE_TRANSLATIONS } from './rule-translations';

const PERCENT = { ar: '٪', fr: '\u00a0%', en: '%' };

/** Textes, nombres et noms dans la langue choisie. Tout se met à jour dès que la langue change. */
@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly language = inject(SettingsService).language;
  private readonly layout = inject(LayoutService);
  readonly t = computed(() => {
    const messages = MESSAGES[this.language()];
    return this.layout.desktop() ? { ...messages, ...DESKTOP_MESSAGES[this.language()] } : messages;
  });
  readonly direction = computed(() => (this.language() === 'ar' ? 'rtl' : 'ltr'));
  readonly reciter = computed(() => (this.language() === 'ar' ? RECITER.name : RECITER.latinName));
  readonly colorLegend = computed(() => {
    const language = this.language();
    if (language === 'ar') return COLOR_LEGEND;
    return COLOR_LEGEND.map(({ color }) => ({ color, label: RULE_TRANSLATIONS[language].colors[color] }));
  });

  number(value: number): string {
    return formatNumber(value, this.language());
  }

  percent(value: number): string {
    return this.number(value) + PERCENT[this.language()];
  }

  time(seconds: number): string {
    return formatTime(seconds, this.language());
  }

  /** Durée choisie : « 45 minutes », « 1 h 30 ». */
  duration(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return this.t().duration(hours, rest, this.number(hours), this.number(rest));
  }

  size(bytes: number): string {
    return formatSize(bytes, this.language());
  }

  day(timestamp: number): string {
    return formatDay(timestamp, this.language());
  }

  verseCount(count: number): string {
    return this.t().verses(count, this.number(count));
  }

  surahName(surahId: number): string {
    const surah = surahById(surahId);
    return { ar: surah.name, fr: surah.latinName, en: surah.englishName }[this.language()];
  }

  /** Le nom dans l'autre écriture, affiché en petit dans la liste. */
  secondarySurahName(surahId: number): string {
    const surah = surahById(surahId);
    return this.language() === 'ar' ? surah.latinName : surah.name;
  }

  /** Pour l'écran verrouillé : « Sourate Yassine ». */
  surahTitle(surahId: number): string {
    return this.t().surah(this.surahName(surahId));
  }

  /** « Verset 3 sur 7 » et « Sourate 2 sur 5 ». */
  verseOf(number: number, total: number): string {
    return this.t().verseOf(this.number(number), this.number(total));
  }

  surahOf(number: number, total: number): string {
    return this.t().surahOf(this.number(number), this.number(total));
  }

  chapter(name: string): string {
    const language = this.language();
    return language === 'ar' ? name : RULE_TRANSLATIONS[language].chapters[name];
  }

  rule(rule: TajweedRule): { title: string; description: string; letters: string } {
    const language = this.language();
    if (language === 'ar') return rule;
    const translation = RULE_TRANSLATIONS[language].rules[rule.id];
    return { ...translation, letters: translation.letters ?? rule.letters };
  }

  /** « Al Kafirun 3 ». La référence d'origine contient le nom et le numéro en arabe. */
  reference(example: RuleExample): string {
    if (this.language() === 'ar') return example.reference;
    const verse = example.reference
      .split(' ')
      .at(-1)!
      .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660));
    return `${this.surahName(example.surahId)} ${verse}`;
  }
}
