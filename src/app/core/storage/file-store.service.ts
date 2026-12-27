import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';

/** `downloads` : retéléchargeable, exclu de la sauvegarde iCloud. `personal` : enregistrements de l'utilisateur. */
export type Area = 'downloads' | 'personal' | 'cache';

const DIRECTORIES: Record<Area, Directory> = {
  downloads: Directory.LibraryNoCloud,
  personal: Directory.Data,
  cache: Directory.Cache,
};

/** Adresse lisible par le module audio : un fichier sur le téléphone, des données dans le navigateur. */
export type AudioFile = { url: string } | { blob: Blob };

@Injectable({ providedIn: 'root' })
export class FileStore {
  readonly native = Capacitor.isNativePlatform();

  async readJson<T>(area: Area, path: string): Promise<T | null> {
    try {
      const { data } = await Filesystem.readFile({ path, directory: DIRECTORIES[area], encoding: Encoding.UTF8 });
      return JSON.parse(data as string) as T;
    } catch {
      return null;
    }
  }

  async writeJson(area: Area, path: string, value: unknown): Promise<void> {
    await Filesystem.writeFile({
      path,
      directory: DIRECTORIES[area],
      data: JSON.stringify(value),
      encoding: Encoding.UTF8,
      recursive: true,
    });
  }

  async writeBlob(area: Area, path: string, blob: Blob): Promise<void> {
    const data = this.native ? await toBase64(blob) : blob;
    await Filesystem.writeFile({ path, directory: DIRECTORIES[area], data, recursive: true });
  }

  async appendBlob(area: Area, path: string, blob: Blob): Promise<void> {
    await Filesystem.appendFile({ path, directory: DIRECTORIES[area], data: await toBase64(blob) });
  }

  /** Copie un fichier désigné par son adresse complète (par exemple un enregistrement temporaire). */
  async importFile(from: string, area: Area, path: string): Promise<void> {
    await this.ensureFolder(area, path.slice(0, path.lastIndexOf('/')));
    await Filesystem.copy({ from, to: path, toDirectory: DIRECTORIES[area] });
    await Filesystem.deleteFile({ path: from }).catch(() => undefined);
  }

  async rename(area: Area, from: string, to: string): Promise<void> {
    await this.remove(area, to);
    const directory = DIRECTORIES[area];
    await Filesystem.rename({ from, to, directory, toDirectory: directory });
  }

  async size(area: Area, path: string): Promise<number | null> {
    try {
      return (await Filesystem.stat({ path, directory: DIRECTORIES[area] })).size;
    } catch {
      return null;
    }
  }

  async list(area: Area, folder: string): Promise<string[]> {
    try {
      const { files } = await Filesystem.readdir({ path: folder, directory: DIRECTORIES[area] });
      return files.map((file) => file.name);
    } catch {
      return [];
    }
  }

  async remove(area: Area, path: string): Promise<void> {
    await Filesystem.deleteFile({ path, directory: DIRECTORIES[area] }).catch(() => undefined);
  }

  /** L'adresse complète change après une réinstallation : on la recalcule toujours, on ne l'enregistre jamais. */
  async uri(area: Area, path: string): Promise<string> {
    return (await Filesystem.getUri({ path, directory: DIRECTORIES[area] })).uri;
  }

  async audio(area: Area, path: string): Promise<AudioFile> {
    if (this.native) return { url: await this.uri(area, path) };
    const { data } = await Filesystem.readFile({ path, directory: DIRECTORIES[area] });
    return { blob: data as Blob };
  }

  private async ensureFolder(area: Area, folder: string): Promise<void> {
    // Échoue si le dossier existe déjà : c'est le cas normal.
    await Filesystem.mkdir({ path: folder, directory: DIRECTORIES[area], recursive: true }).catch(() => undefined);
  }
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
