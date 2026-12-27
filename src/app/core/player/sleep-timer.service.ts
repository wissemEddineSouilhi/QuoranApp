import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { AudioEngine } from '../audio/audio-engine.service';
import { I18nService } from '../i18n/i18n.service';
import { SettingsService } from '../storage/settings.service';
import { OverlayService } from '../ui/overlay.service';
import { PlayerService } from './player.service';

/** Sur le téléphone, c'est ce module qui baisse le son et l'arrête : la page est figée écran verrouillé. */
const nativeTimer = registerPlugin<{
  start(options: { endsAt: number }): Promise<void>;
  cancel(): Promise<void>;
}>('SleepTimer');

/** Au-delà, la page dormait : on n'arrête pas une lecture reprise depuis. */
const LATEST_MS = 90_000;
/** Le son baisse doucement pendant les dernières secondes. */
const FADE_SECONDS = 20;

/** Minuterie de sommeil : arrête la lecture après une durée, ou à la fin de la sourate. */
@Injectable({ providedIn: 'root' })
export class SleepTimerService {
  private readonly engine = inject(AudioEngine);
  private readonly player = inject(PlayerService);
  private readonly settings = inject(SettingsService);
  private readonly overlay = inject(OverlayService);
  private readonly i18n = inject(I18nService);

  private readonly native = Capacitor.isNativePlatform();
  private readonly endsAt = signal<number | null>(null);
  private readonly now = signal(0);
  private ticker?: ReturnType<typeof setInterval>;
  private faded = false;

  /** Secondes restantes, ou `null` sans durée choisie. */
  readonly remaining = computed(() => {
    const endsAt = this.endsAt();
    return endsAt === null ? null : Math.max(0, Math.ceil((endsAt - this.now()) / 1000));
  });
  readonly active = computed(() => this.endsAt() !== null || this.player.stopAfterSurah());
  /** « 29:45 » ou « Fin de la sourate ». */
  readonly label = computed(() => {
    const remaining = this.remaining();
    if (remaining !== null) return this.i18n.time(remaining);
    return this.player.stopAfterSurah() ? this.i18n.t().endOfSurah : '';
  });

  constructor() {
    this.engine.ended.subscribe((channel) => {
      if (channel === 'main' && this.player.stopAfterSurah()) this.finish();
    });
    // La minuterie n'existe qu'en écoute seule.
    effect(() => {
      if (this.settings.mode() !== 'listen') untracked(() => this.cancel());
    });
  }

  start(minutes: number): void {
    this.cancel();
    this.now.set(Date.now());
    this.setEnd(Date.now() + minutes * 60_000);
    this.ticker = setInterval(() => this.tick(), 500);
  }

  startUntilEndOfSurah(): void {
    this.cancel();
    this.player.setStopAfterSurah(true);
  }

  extend(minutes: number): void {
    const endsAt = this.endsAt();
    if (endsAt === null) return;
    this.setEnd(endsAt + minutes * 60_000);
    this.tick();
  }

  cancel(): void {
    if (this.native && this.endsAt() !== null) nativeTimer.cancel().catch(console.error);
    this.clear();
  }

  private setEnd(endsAt: number): void {
    this.endsAt.set(endsAt);
    if (this.native) nativeTimer.start({ endsAt }).catch(console.error);
  }

  /** Remet l'affichage à zéro, sans rien demander au téléphone. */
  private clear(): void {
    clearInterval(this.ticker);
    this.endsAt.set(null);
    if (this.player.stopAfterSurah()) this.player.setStopAfterSurah(false);
    this.restoreVolume();
  }

  private tick(): void {
    // On compare à l'heure réelle : le compte reste juste même si la page a été figée.
    this.now.set(Date.now());
    const endsAt = this.endsAt();
    const remaining = this.remaining();
    if (endsAt === null || remaining === null) return;
    if (remaining === 0) {
      if (this.now() - endsAt > LATEST_MS) this.clear();
      else if (this.native) this.finish();
      else void this.player.pause().then(() => this.finish());
    } else if (this.native) {
      return;
    } else if (remaining <= FADE_SECONDS) {
      this.faded = true;
      void this.engine.setVolume(remaining / FADE_SECONDS);
    } else {
      this.restoreVolume();
    }
  }

  private finish(): void {
    if (!this.active()) return;
    this.clear();
    this.overlay.notify(this.i18n.t().sleepDone);
  }

  private restoreVolume(): void {
    if (!this.faded) return;
    this.faded = false;
    void this.engine.setVolume(1);
  }
}
