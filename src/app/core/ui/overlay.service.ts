import { Injectable, signal } from '@angular/core';

export type Sheet =
  | { kind: 'surah'; surahId: number }
  | { kind: 'legend' }
  | { kind: 'sleep' }
  | { kind: 'rule'; ruleId: string }
  | { kind: 'add-to-queue' }
  | { kind: 'confirm'; title: string; message: string; action: string; run: () => void };

/** Panneaux qui montent du bas de l'écran, et messages courts. */
@Injectable({ providedIn: 'root' })
export class OverlayService {
  readonly sheet = signal<Sheet | null>(null);
  readonly message = signal('');
  private timer?: ReturnType<typeof setTimeout>;

  open(sheet: Sheet): void {
    this.sheet.set(sheet);
  }

  close(): void {
    this.sheet.set(null);
  }

  notify(message: string): void {
    clearTimeout(this.timer);
    this.message.set(message);
    this.timer = setTimeout(() => this.message.set(''), 3000);
  }
}
