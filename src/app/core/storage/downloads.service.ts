import { inject, Injectable, signal } from '@angular/core';
import { QuranService } from '../quran/quran.service';
import { RECITER, remoteAudioUrl, surahFileName } from '../reciter';
import { surahById } from '../data/surahs';
import { AudioFile, FileStore } from './file-store.service';
import { PersistentStore } from './persistent-store.service';

const CHUNK_BYTES = 2 * 1024 * 1024;
const audioPath = (surahId: number) => `audio/${surahFileName(surahId)}`;
const partPath = (surahId: number) => `audio/${surahFileName(surahId)}.part`;

export interface ActiveDownload {
  surahId: number;
  /** De 0 à 100. */
  progress: number;
}

/** Sourates disponibles hors ligne : le texte, les minutages et l'audio complets. */
@Injectable({ providedIn: 'root' })
export class DownloadsService {
  private readonly files = inject(FileStore);
  private readonly quran = inject(QuranService);
  private readonly ids = inject(PersistentStore).persisted<number[]>('downloads', []);
  private abort: AbortController | null = null;

  readonly saved = this.ids.asReadonly();
  readonly active = signal<ActiveDownload | null>(null);

  isSaved(surahId: number): boolean {
    return this.ids().includes(surahId);
  }

  /** Taille occupée par l'audio, en octets. */
  usedBytes(): number {
    return this.ids().reduce((total, id) => total + surahById(id).duration * RECITER.bytesPerSecond, 0);
  }

  /** Retire de la liste les sourates dont le fichier a disparu, et efface les restes d'un téléchargement coupé. */
  async verify(): Promise<void> {
    const names = await this.files.list('downloads', 'audio');
    this.ids.update((ids) => {
      const present = ids.filter((id) => names.includes(surahFileName(id)));
      return present.length === ids.length ? ids : present;
    });
    for (const name of names) {
      if (name.endsWith('.part')) await this.files.remove('downloads', `audio/${name}`);
    }
  }

  audio(surahId: number): Promise<AudioFile> {
    return this.files.audio('downloads', audioPath(surahId));
  }

  /** Renvoie `false` si l'utilisateur a annulé. */
  async download(surahId: number): Promise<boolean> {
    if (this.active()) throw new Error('Un téléchargement est déjà en cours');
    const abort = new AbortController();
    this.abort = abort;
    this.active.set({ surahId, progress: 0 });
    try {
      await this.quran.store(surahId);
      await this.fetchAudio(surahId, abort.signal);
      this.ids.update((ids) => [...ids.filter((id) => id !== surahId), surahId]);
      return true;
    } catch (error) {
      await this.files.remove('downloads', partPath(surahId));
      if (abort.signal.aborted) return false;
      throw error;
    } finally {
      this.abort = null;
      this.active.set(null);
    }
  }

  cancel(): void {
    this.abort?.abort();
  }

  async delete(surahId: number): Promise<void> {
    this.ids.update((ids) => ids.filter((id) => id !== surahId));
    await this.files.remove('downloads', audioPath(surahId));
  }

  /** Par morceaux : la progression est exacte, l'annulation immédiate, et rien n'est gardé en mémoire. */
  private async fetchAudio(surahId: number, signal: AbortSignal): Promise<void> {
    const part = partPath(surahId);
    const chunks: Blob[] = [];
    let received = 0;
    let total = Infinity;
    while (received < total) {
      const { blob, size } = await fetchRange(remoteAudioUrl(surahId), received, received + CHUNK_BYTES - 1, signal);
      if (!this.files.native) chunks.push(blob);
      else if (received === 0) await this.files.writeBlob('downloads', part, blob);
      else await this.files.appendBlob('downloads', part, blob);
      signal.throwIfAborted();
      received += blob.size;
      total = size;
      this.active.set({ surahId, progress: Math.floor((received / total) * 100) });
    }
    if (!this.files.native) await this.files.writeBlob('downloads', part, new Blob(chunks, { type: 'audio/mpeg' }));
    const written = await this.files.size('downloads', part);
    if (received !== total || (this.files.native && written !== total)) {
      throw new Error(`Audio incomplet : ${written} octets sur ${total}`);
    }
    await this.files.rename('downloads', part, audioPath(surahId));
  }
}

/** Demande une partie d'un fichier. `size` est la taille du fichier entier. */
export async function fetchRange(
  url: string,
  from: number,
  to: number,
  signal: AbortSignal,
): Promise<{ blob: Blob; size: number }> {
  const timeout = AbortSignal.timeout(60_000);
  const controller = new AbortController();
  const stop = () => controller.abort();
  signal.addEventListener('abort', stop, { once: true });
  timeout.addEventListener('abort', stop, { once: true });
  try {
    signal.throwIfAborted();
    const response = await fetch(url, { headers: { Range: `bytes=${from}-${to}` }, signal: controller.signal });
    const size = Number(response.headers.get('Content-Range')?.split('/')[1]);
    if (response.status !== 206 || !size) throw new Error(`Téléchargement refusé : HTTP ${response.status}`);
    const blob = await response.blob();
    if (!blob.size) throw new Error('Réponse vide');
    return { blob, size };
  } finally {
    signal.removeEventListener('abort', stop);
  }
}
