import { Injectable } from '@angular/core';
import { CapacitorAudioRecorder } from '@capgo/capacitor-audio-recorder';

export interface RawRecording {
  /** Fichier temporaire sur le téléphone, ou données dans le navigateur. */
  url?: string;
  blob?: Blob;
  /** Durée en secondes. */
  duration: number;
}

/** Seul fichier qui connaît le module d'enregistrement. */
@Injectable({ providedIn: 'root' })
export class AudioRecorder {
  /** Renvoie `false` si l'utilisateur refuse le micro. */
  async start(): Promise<boolean> {
    let { recordAudio } = await CapacitorAudioRecorder.checkPermissions();
    if (recordAudio !== 'granted') ({ recordAudio } = await CapacitorAudioRecorder.requestPermissions());
    if (recordAudio !== 'granted') return false;
    await CapacitorAudioRecorder.startRecording({ resetToPlaybackOnStop: true });
    return true;
  }

  async stop(): Promise<RawRecording> {
    const result = await CapacitorAudioRecorder.stopRecording();
    if (!result.uri && !result.blob) throw new Error('Aucun fichier enregistré');
    return { url: result.uri, blob: result.blob, duration: (result.duration ?? 0) / 1000 };
  }

  async cancel(): Promise<void> {
    await CapacitorAudioRecorder.cancelRecording().catch(() => undefined);
  }
}
