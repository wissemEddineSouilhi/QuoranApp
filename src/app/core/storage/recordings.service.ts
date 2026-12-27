import { inject, Injectable } from '@angular/core';
import { RawRecording } from '../audio/audio-recorder.service';
import { AudioFile, FileStore } from './file-store.service';
import { PersistentStore } from './persistent-store.service';
import { Exercise } from './settings.service';

/** Passage du récitant entendu pendant l'enregistrement. */
export interface RecordedPassage {
  surahId: number;
  /** Position dans la sourate, en secondes. `to` est absent si la sourate a été lue jusqu'au bout. */
  from: number;
  to?: number;
  /** Moment correspondant dans l'enregistrement, en secondes. */
  at: number;
}

export interface Recording {
  id: string;
  createdAt: number;
  exercise: Exercise | 'reading';
  surahId: number;
  verse: number | null;
  duration: number;
  passages: RecordedPassage[];
}

const recordingPath = (id: string) => `recordings/${id}.m4a`;

/** Enregistrements de l'utilisateur. Ils ne quittent jamais le téléphone. */
@Injectable({ providedIn: 'root' })
export class RecordingsService {
  private readonly files = inject(FileStore);
  private readonly items = inject(PersistentStore).persisted<Recording[]>('recordings', []);

  /** Du plus récent au plus ancien. */
  readonly all = this.items.asReadonly();

  async save(raw: RawRecording, details: Omit<Recording, 'id' | 'createdAt' | 'duration'>): Promise<Recording> {
    const createdAt = Date.now();
    const recording: Recording = { ...details, id: String(createdAt), createdAt, duration: raw.duration };
    const path = recordingPath(recording.id);
    if (raw.url) await this.files.importFile(raw.url, 'personal', path);
    else if (raw.blob) await this.files.writeBlob('personal', path, raw.blob);
    this.items.update((items) => [recording, ...items]);
    return recording;
  }

  audio(id: string): Promise<AudioFile> {
    return this.files.audio('personal', recordingPath(id));
  }

  async delete(id: string): Promise<void> {
    this.items.update((items) => items.filter((item) => item.id !== id));
    await this.files.remove('personal', recordingPath(id));
  }
}
