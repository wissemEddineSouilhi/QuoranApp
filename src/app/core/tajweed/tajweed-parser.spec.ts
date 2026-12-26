import { parseTajweed } from './tajweed-parser';

const colorOf = (markup: string, text: string) => parseTajweed(markup).find((segment) => segment.text === text)?.color;

describe('parseTajweed', () => {
  it('garde le texte intact et retire le numéro du verset', () => {
    const segments = parseTajweed('قُلْ <tajweed class=ham_wasl>ٱ</tajweed>للَّهُ <span class=end>١</span>');
    expect(segments.map((segment) => segment.text).join('')).toBe('قُلْ ٱللَّهُ');
    expect(segments[1].color).toBe('silent');
  });

  it('utilise la couleur de la balise intérieure quand elles sont imbriquées', () => {
    const segments = parseTajweed('<tajweed class=ikhafa>ا<tajweed class=qalaqah>ب</tajweed>ج</tajweed>د');
    expect(segments.map((segment) => segment.color)).toEqual(['ghunna', 'qalqala', 'ghunna', null]);
  });

  it('ne colore pas l’idgham sans ghunna comme une ghunna', () => {
    expect(colorOf('يَك<tajweed class=idgham_wo_ghunnah>ُن ل</tajweed>َّهُ', 'ُن ل')).toBe('silent');
  });

  it('distingue le madd munfasil du muttasil', () => {
    expect(colorOf('مَ<tajweed class=madda_obligatory>آ</tajweed> أَعْبُدُ', 'آ')).toBe('munfasil');
    expect(colorOf('جَ<tajweed class=madda_obligatory>آ</tajweed>ءَ', 'آ')).toBe('muttasil');
  });
});
