import { Injectable, signal } from '@angular/core';

/** Journal affiché à l'écran : sur l'iPhone, sans Mac, on n'a pas de console. */
@Injectable({ providedIn: 'root' })
export class DiagnosticsService {
  readonly lines = signal<string[]>([]);

  log(message: string): void {
    const now = new Date();
    const time = now.toTimeString().slice(0, 8) + '.' + String(now.getMilliseconds()).padStart(3, '0');
    this.lines.update((lines) => [`${time}  ${message}`, ...lines].slice(0, 200));
  }

  error(context: string, error: unknown): void {
    this.log(`ERREUR ${context} : ${error instanceof Error ? error.message : JSON.stringify(error)}`);
  }
}
