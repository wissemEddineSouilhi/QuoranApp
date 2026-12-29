import { inject, Injectable, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { I18nService } from '../i18n/i18n.service';
import { PlayerService } from '../player/player.service';
import { PracticeService } from '../player/practice.service';
import { ShadowingService } from '../player/shadowing.service';
import { SettingsService } from '../storage/settings.service';
import { LayoutService } from './layout.service';
import { OverlayService } from './overlay.service';

export const TAB_PATHS = ['/home', '/queue', '/rules', '/records', '/settings'];

/** Ouverture d'une sourate et retour à l'onglet d'où l'on vient. */
@Injectable({ providedIn: 'root' })
export class NavigationService {
  private readonly router = inject(Router);
  private readonly player = inject(PlayerService);
  private readonly practice = inject(PracticeService);
  private readonly shadowing = inject(ShadowingService);
  private readonly settings = inject(SettingsService);
  private readonly layout = inject(LayoutService);
  private readonly overlay = inject(OverlayService);
  private readonly i18n = inject(I18nService);
  private lastTab = '/home';
  /** Le texte de la sourate en cours est affiché. */
  readonly readerOpen = signal(false);

  constructor() {
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(({ urlAfterRedirects }) => {
      this.readerOpen.set(urlAfterRedirects === '/reader');
      if (TAB_PATHS.some((path) => urlAfterRedirects.startsWith(path))) this.lastTab = urlAfterRedirects;
    });
  }

  /** En écoute seule, une touche lance la sourate. En mode Tajwid, elle ouvre l'exercice sans démarrer. En lecture, le texte. */
  async openSurah(surahId: number): Promise<void> {
    if (this.settings.mode() === 'read') return this.openReading(surahId);
    if (this.blocked()) return;
    const isCurrent = surahId === this.player.surahId();
    if (this.settings.mode() === 'listen') {
      if (isCurrent && this.player.playing()) await this.openPlayer();
      else await this.player.start(surahId, { position: isCurrent ? this.player.position() : 0 });
      return;
    }
    if (!isCurrent) await this.player.start(surahId, { play: false });
    await this.openPlayer();
  }

  /** Ouvre le texte sans son, au verset donné ou à la place retenue. */
  async openReading(surahId: number, verse?: number): Promise<void> {
    await this.router.navigate(['/read', surahId], { queryParams: { verse } });
  }

  /** Lance la file de l'utilisateur, ou l'ordre du mushaf si elle est vide. */
  async startQueue(index = 0): Promise<void> {
    if (this.blocked()) return;
    const surahId = this.player.queue()[index];
    const record = this.settings.shadowing() && this.settings.recordWithQueue();
    const play = !this.settings.verseByVerse() && !record;
    if (surahId) await this.player.start(surahId, { queueIndex: index, play });
    else await this.player.start(this.player.surahId(), { position: this.player.position(), play });
    await this.openPlayer();
    if (record) await this.shadowing.start();
  }

  async openPlayer(): Promise<void> {
    if (this.settings.verseByVerse()) {
      await this.practice.enter();
      await this.router.navigateByUrl('/practice');
    } else {
      // Sur ordinateur, la barre et le panneau remplacent le grand lecteur : il reste le texte.
      await this.router.navigateByUrl(this.layout.desktop() ? '/reader' : '/player');
    }
  }

  async closePlayer(): Promise<void> {
    await this.router.navigateByUrl(this.lastTab);
  }

  /** Sur ordinateur, la liste reste visible pendant un enregistrement : changer de sourate le fausserait. */
  private blocked(): boolean {
    const recording = this.shadowing.recording() || this.practice.recording();
    if (recording) this.overlay.notify(this.i18n.t().stopRecordingFirst);
    return recording;
  }
}
