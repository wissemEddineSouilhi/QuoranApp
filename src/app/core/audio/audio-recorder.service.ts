import { inject, Injectable } from '@angular/core';
import { CapacitorAudioRecorder } from '@capgo/capacitor-audio-recorder';
import { DiagnosticsService } from '../diagnostics.service';

export interface Recording {
  url?: string;
  blob?: Blob;
  /** Durée en secondes. */
  duration: number;
}

/** Seul endroit de l'app qui connaît le module d'enregistrement. */
@Injectable({ providedIn: 'root' })
export class AudioRecorderService {
  private readonly diagnostics = inject(DiagnosticsService);

  constructor() {
    void CapacitorAudioRecorder.addListener('recordingError', (event) =>
      this.diagnostics.log(`ERREUR micro : ${event.message}`),
    );
    void CapacitorAudioRecorder.addListener('recordingInterruptionBegan', () =>
      this.diagnostics.log('micro : interrompu par le téléphone'),
    );
    void CapacitorAudioRecorder.addListener('recordingInterruptionEnded', () =>
      this.diagnostics.log('micro : fin de l’interruption'),
    );
  }

  /** Renvoie `false` si l'utilisateur refuse le micro. */
  async start(): Promise<boolean> {
    const { recordAudio } = await CapacitorAudioRecorder.requestPermissions();
    if (recordAudio !== 'granted') return false;
    await CapacitorAudioRecorder.startRecording({ resetToPlaybackOnStop: true });
    return true;
  }

  async stop(): Promise<Recording> {
    const result = await CapacitorAudioRecorder.stopRecording();
    if (!result.uri && !result.blob) throw new Error('Aucun fichier enregistré');
    return { url: result.uri, blob: result.blob, duration: (result.duration ?? 0) / 1000 };
  }
}
