import { alignMp3 } from './mp3';

describe('alignMp3', () => {
  it('coupe les octets avant la première trame entière', () => {
    // 128 kbit/s à 44,1 kHz : une trame fait 417 octets.
    const bytes = new Uint8Array(10 + 417 * 2 + 4);
    bytes.set([0xff, 0xfb, 0x90, 0x00], 3); // Faux départ : aucune trame ne suit.
    for (const start of [10, 427, 844]) bytes.set([0xff, 0xfb, 0x90, 0x00], start);
    expect(alignMp3(bytes)).toHaveLength(bytes.length - 10);
  });

  it('refuse un contenu qui n’est pas du MP3', () => {
    expect(() => alignMp3(new Uint8Array(500))).toThrow();
  });
});
