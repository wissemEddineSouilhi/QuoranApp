import { TestBed } from '@angular/core/testing';
import { COLOR_LEGEND, TAJWEED_RULES } from '../data/rules';
import { SettingsService } from '../storage/settings.service';
import { I18nService } from './i18n.service';
import { MESSAGES } from './messages';
import { RULE_TRANSLATIONS } from './rule-translations';

const ARABIC = /[\u0600-\u06FF]/;

describe('langues', () => {
  beforeEach(() => localStorage.clear());

  it('commence en arabe, de droite à gauche', () => {
    const i18n = TestBed.inject(I18nService);
    expect(i18n.language()).toBe('ar');
    expect(i18n.direction()).toBe('rtl');
    expect(i18n.verseCount(7)).toBe('٧ آيات');
  });

  it('change les textes, les noms et les chiffres avec la langue', () => {
    const i18n = TestBed.inject(I18nService);
    const { language } = TestBed.inject(SettingsService);
    language.set('fr');
    expect(i18n.direction()).toBe('ltr');
    expect(i18n.surahTitle(36)).toBe('Sourate Yassine');
    expect(i18n.verseCount(286)).toBe('286 versets');
    language.set('en');
    expect(i18n.surahTitle(36)).toBe('Surah Ya Sin');
    expect(i18n.reference(TAJWEED_RULES[0].example!)).toBe('Quraysh 4');
  });

  it('ne laisse aucun texte arabe dans l’interface française ou anglaise', () => {
    for (const language of ['fr', 'en'] as const) {
      const texts = Object.values(MESSAGES[language]).map((text) =>
        typeof text === 'function' ? (text as (...values: (string | number)[]) => string)(1, 2) : text,
      );
      expect(texts.filter((text) => !text.trim() || ARABIC.test(text))).toEqual([]);
    }
  });

  it('traduit chaque règle, chaque chapitre et chaque couleur', () => {
    for (const { rules, chapters, colors } of Object.values(RULE_TRANSLATIONS)) {
      expect(Object.keys(rules).sort()).toEqual(TAJWEED_RULES.map((rule) => rule.id).sort());
      expect(Object.keys(chapters).sort()).toEqual([...new Set(TAJWEED_RULES.map((rule) => rule.chapter))].sort());
      expect(COLOR_LEGEND.every((item) => colors[item.color])).toBe(true);
      // Un mot arabe dans les lettres (« ما عدا », « مثل »…) demande une traduction.
      const untranslated = TAJWEED_RULES.filter((rule) => /[\u0621-\u064A]{3}/.test(rule.letters) && !rules[rule.id].letters);
      expect(untranslated.map((rule) => rule.id)).toEqual([]);
    }
  });
});
