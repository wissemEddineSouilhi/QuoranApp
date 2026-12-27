import { Injectable } from '@angular/core';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';

/** Réglages de l'écran du téléphone. */
@Injectable({ providedIn: 'root' })
export class DeviceService {
  private awake = false;

  keepAwake(awake: boolean): void {
    if (awake === this.awake) return;
    this.awake = awake;
    // Refusé par certains navigateurs : l'écran se met alors en veille normalement.
    (awake ? KeepAwake.keepAwake() : KeepAwake.allowSleep()).catch(() => undefined);
  }

  /** Heure et batterie en blanc sur un fond sombre, en noir sur un fond clair. */
  setDarkBackground(dark: boolean): void {
    if (Capacitor.isNativePlatform()) {
      StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => undefined);
    }
  }
}
