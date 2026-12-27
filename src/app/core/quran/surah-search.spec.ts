import { SURAHS } from '../data/surahs';
import { searchSurahs } from './surah-search';

const ids = (query: string) => searchSurahs(SURAHS, query).map((surah) => surah.id);

describe('searchSurahs', () => {
  it('cherche en arabe, sans tenir compte des voyelles ni des formes du alif', () => {
    expect(ids('البقرة')).toEqual([2]);
    expect(ids('الاخلاص')).toEqual([112]);
  });

  it('cherche en lettres latines, sans tenir compte des espaces, tirets et accents', () => {
    expect(ids('al baqara')).toEqual([2]);
    expect(ids('AL-BAQARA')).toEqual([2]);
    expect(ids('yassine')).toEqual([36]);
  });

  it('cherche par numéro, en chiffres latins ou arabes', () => {
    expect(ids('112')).toEqual([112]);
    expect(ids('١١٢')).toEqual([112]);
  });

  it('renvoie tout sans recherche, et rien sans résultat', () => {
    expect(ids('  ')).toHaveLength(114);
    expect(ids('zzzz')).toEqual([]);
  });
});
