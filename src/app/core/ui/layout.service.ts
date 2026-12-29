import { effect, Injectable, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';

/** Fourni par `desktop/preload.js` dans l'app Windows. */
declare global {
  interface Window {
    tajwidDesktop?: { setDark(dark: boolean): void };
  }
}

const WIDE = '(min-width: 800px)';

/** Disposition large sur ordinateur. Un téléphone ou une tablette garde toujours celle du téléphone. */
@Injectable({ providedIn: 'root' })
export class LayoutService {
  private readonly wide = Capacitor.isNativePlatform() ? undefined : window.matchMedia?.(WIDE);
  private readonly isWide = signal(this.wide?.matches ?? false);
  readonly desktop = this.isWide.asReadonly();

  constructor() {
    this.wide?.addEventListener('change', ({ matches }) => this.isWide.set(matches));
    effect(() => {
      if (this.desktop()) document.documentElement.dataset['layout'] = 'desktop';
      else delete document.documentElement.dataset['layout'];
    });
  }

  /** Sur ordinateur, le plein écran couvre tout l'écran, pas seulement la fenêtre. */
  setFullscreen(fullscreen: boolean): void {
    if (!this.desktop()) return;
    if (fullscreen) document.documentElement.requestFullscreen?.().catch(() => undefined);
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
  }
}
