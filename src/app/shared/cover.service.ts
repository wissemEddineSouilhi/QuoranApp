import { inject, Injectable, signal } from '@angular/core';
import { surahById } from '../core/data/surahs';
import { FileStore } from '../core/storage/file-store.service';

const HUES = ['#1f5b43', '#8a2d3f', '#2b5c8a', '#8f5c0c', '#2f6468', '#6b3f6e', '#4f5b22'];
const INK = '#fff6df';
const FONT = '"Aref Ruqaa"';
const ARTWORK_SIZE = 512;
const ARTWORK_FOLDER = 'covers';

export const coverColor = (surahId: number) => HUES[surahId % HUES.length];

export interface CoverLine {
  text: string;
  x: number;
  y: number;
  size: number;
}

/** Pochettes : le nom de la sourate en calligraphie, ajusté pour remplir un carré de 100 × 100. */
@Injectable({ providedIn: 'root' })
export class CoverService {
  private readonly files = inject(FileStore);
  private readonly context = document.createElement('canvas').getContext('2d');
  private readonly layouts = new Map<number, CoverLine[]>();
  private artworkFolder?: Promise<string>;

  /** La mesure n'est juste qu'une fois la police chargée. */
  readonly fontReady = signal(false);

  constructor() {
    const load = document.fonts?.load(`700 100px ${FONT}`, 'السور') ?? Promise.resolve();
    void load.catch(() => undefined).then(() => this.fontReady.set(true));
  }

  layout(surahId: number): CoverLine[] {
    let lines = this.layouts.get(surahId);
    if (!lines) {
      lines = this.measure(surahById(surahId).name);
      this.layouts.set(surahId, lines);
    }
    return lines;
  }

  /** Image affichée sur l'écran verrouillé. L'adresse est connue avant que l'image soit créée. */
  async artworkUrl(surahId: number): Promise<string | undefined> {
    if (!this.files.native) return undefined;
    this.artworkFolder ??= this.files.uri('cache', ARTWORK_FOLDER);
    return `${(await this.artworkFolder).replace(/\/$/, '')}/${surahId}.png`;
  }

  /** Crée les images manquantes, une par une, pendant que l'app ne fait rien d'autre. */
  async createArtwork(surahIds: readonly number[]): Promise<void> {
    if (!this.files.native) return;
    const existing = new Set(await this.files.list('cache', ARTWORK_FOLDER));
    for (const surahId of surahIds) {
      if (existing.has(`${surahId}.png`)) continue;
      const image = await this.render(surahId);
      if (image) await this.files.writeBlob('cache', `${ARTWORK_FOLDER}/${surahId}.png`, image);
    }
  }

  private measure(name: string): CoverLine[] {
    const context = this.context;
    if (!context) return [{ text: name, x: 50, y: 60, size: 24 }];
    context.font = `700 100px ${FONT}`;
    const words = name.split(' ').map((text) => {
      const box = context.measureText(text);
      return {
        text,
        left: box.actualBoundingBoxLeft,
        right: box.actualBoundingBoxRight,
        ascent: box.actualBoundingBoxAscent,
        descent: box.actualBoundingBoxDescent,
      };
    });
    const gap = 12;
    const height = words.reduce((total, word) => total + word.ascent + word.descent, gap * (words.length - 1));
    const width = Math.max(...words.map((word) => word.left + word.right));
    const scale = Math.min(78 / width, 62 / height);
    let top = 50 - (height * scale) / 2;
    return words.map((word) => {
      const y = top + word.ascent * scale;
      top = y + (word.descent + gap) * scale;
      return { text: word.text, x: 50 + ((word.left - word.right) * scale) / 2, y, size: 100 * scale };
    });
  }

  private render(surahId: number): Promise<Blob | null> {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = ARTWORK_SIZE;
    const context = canvas.getContext('2d');
    if (!context) return Promise.resolve(null);
    const scale = ARTWORK_SIZE / 100;
    context.fillStyle = coverColor(surahId);
    context.fillRect(0, 0, ARTWORK_SIZE, ARTWORK_SIZE);
    context.fillStyle = INK;
    for (const line of this.layout(surahId)) {
      context.font = `700 ${line.size * scale}px ${FONT}`;
      context.fillText(line.text, line.x * scale, line.y * scale);
    }
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  }
}
