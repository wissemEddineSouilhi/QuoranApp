import { Component, computed, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AudioEngine } from '../core/audio/audio-engine.service';
import { I18nService } from '../core/i18n/i18n.service';
import { PlayerService } from '../core/player/player.service';
import { ShadowingService } from '../core/player/shadowing.service';
import { SleepTimerService } from '../core/player/sleep-timer.service';
import { SettingsService } from '../core/storage/settings.service';
import { NavigationService } from '../core/ui/navigation.service';
import { OverlayService } from '../core/ui/overlay.service';
import { CoverComponent } from '../shared/cover.component';
import { IconComponent } from '../shared/icon.component';
import { PlayButtonComponent } from '../shared/play-button.component';
import { SeekBarComponent } from '../shared/seek-bar.component';

/** Barre de lecture, toujours visible en bas de la fenêtre. */
@Component({
  selector: 'app-player-bar',
  imports: [CoverComponent, IconComponent, PlayButtonComponent, SeekBarComponent],
  host: { '(document:keydown)': 'shortcut($event)', '(document:click)': 'releaseFocus($event)', role: 'region', '[attr.aria-label]': 't().controls' },
  template: `
    <button type="button" class="track" [attr.aria-label]="t().openPlayer" (click)="navigation.openPlayer()">
      <app-cover [surahId]="player.surahId()" />
      <span class="grow"><b>{{ i18n.surahName(player.surahId()) }}</b><span class="muted">{{ i18n.reciter() }} · {{ verseLabel() }}</span></span>
    </button>

    <div class="center">
      @if (settings.verseByVerse()) {
        <button type="button" class="button primary practice" (click)="navigation.openPlayer()"><app-icon name="microphone" />{{ t().continuePractice }}</button>
      } @else {
        <div class="controls">
          <button type="button" class="icon-button" [class.on]="player.repeat()" [attr.aria-label]="t().repeatSurah" [title]="t().repeatSurah" [attr.aria-pressed]="player.repeat()" (click)="player.toggleRepeat()"><app-icon name="repeat" /></button>
          <button type="button" class="icon-button" [attr.aria-label]="t().previousSurah" [title]="t().previousSurah" (click)="previous()"><app-icon name="player-track-prev" /></button>
          <button type="button" class="icon-button" [attr.aria-label]="t().previousVerse" [title]="t().previousVerse" (click)="goToVerse(-1)"><app-icon name="player-skip-back" /></button>
          <app-play-button class="play" />
          <button type="button" class="icon-button" [attr.aria-label]="t().nextVerse" [title]="t().nextVerse" (click)="goToVerse(1)"><app-icon name="player-skip-forward" /></button>
          <button type="button" class="icon-button" [attr.aria-label]="t().nextSurah" [title]="t().nextSurah" (click)="next()"><app-icon name="player-track-next" /></button>
          @if (settings.shadowing()) {
            <button type="button" class="icon-button" [class.danger]="shadowing.recording()" [attr.aria-label]="shadowing.recording() ? t().stopRecording : t().recordWithReciter" [title]="shadowing.recording() ? t().stopRecording : t().recordWithReciter" [attr.aria-pressed]="shadowing.recording()" [disabled]="shadowing.busy()" (click)="record()"><app-icon [name]="shadowing.recording() ? 'player-stop' : 'microphone'" /></button>
          } @else {
            <button type="button" class="icon-button sleep" [class.on]="sleep.active()" [attr.aria-label]="t().sleepTimer" [title]="sleep.label() || t().sleepTimer" (click)="overlay.open({ kind: 'sleep' })"><app-icon name="stopwatch" /></button>
          }
        </div>
        <app-seek-bar class="compact" [position]="player.position()" [duration]="player.duration()" [disabled]="shadowing.recording()" (seek)="player.seek($event)" />
      }
    </div>

    <div class="side">
      @if (!settings.verseByVerse()) {
        <button type="button" class="icon-button" [class.on]="textOpen()" [attr.aria-label]="t().showFullText" [title]="t().showFullText" [attr.aria-pressed]="textOpen()" (click)="toggleText()"><app-icon name="align-center" /></button>
      }
      <button type="button" class="icon-button panel" [class.on]="settings.nowPlaying()" [attr.aria-label]="t().nowPlaying" [title]="t().nowPlaying" [attr.aria-pressed]="settings.nowPlaying()" (click)="settings.nowPlaying.set(!settings.nowPlaying())"><app-icon name="layout-sidebar-right" /></button>
      <div class="volume" dir="ltr">
        <button type="button" class="icon-button" [attr.aria-label]="t().mute" [title]="t().mute" [attr.aria-pressed]="settings.volume() === 0" (click)="toggleMute()"><app-icon [name]="settings.volume() ? 'volume' : 'volume-off'" /></button>
        <input type="range" min="0" max="1" step="0.01" [attr.aria-label]="t().volume" [value]="settings.volume()" (input)="setVolume($event)" />
      </div>
    </div>
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr) minmax(20rem, 1.4fr) minmax(0, 1fr); align-items: center; gap: 1rem; min-height: 5.25rem; padding: 0.25rem 0.5rem 0.5rem; }
    .track { display: flex; align-items: center; gap: 0.875rem; text-align: start; line-height: 1.4; }
    .track app-cover { width: 3.5rem; }
    b, .muted { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .track:hover b { text-decoration: underline; }
    .center { justify-self: center; width: 100%; max-width: 42rem; }
    .controls { display: flex; align-items: center; justify-content: center; gap: 0.375rem; direction: ltr; }
    .icon-button { width: 2.25rem; height: 2.25rem; }
    .icon-button:not(.danger, .on, :hover) { color: var(--muted); }
    .icon-button app-icon { width: 1.25rem; height: 1.25rem; }
    .on { color: var(--munfasil); }
    .play { --size: 2.5rem; --glyph: 1.25rem; --fill: var(--accent); --icon: var(--on-accent); margin-inline: 0.375rem; }
    app-seek-bar { --track: var(--line); }
    .practice { width: auto; margin: auto; padding-inline: 1.5rem; }
    .side { display: flex; align-items: center; justify-content: flex-end; gap: 0.125rem; }
    .volume { display: flex; align-items: center; }
    .volume input { width: 6.5rem; height: 1.5rem; accent-color: var(--accent); }
    @media (max-width: 1099px) { .panel { display: none; } }
  `,
})
export class PlayerBarComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly player = inject(PlayerService);
  protected readonly settings = inject(SettingsService);
  protected readonly shadowing = inject(ShadowingService);
  protected readonly sleep = inject(SleepTimerService);
  protected readonly navigation = inject(NavigationService);
  protected readonly overlay = inject(OverlayService);
  private readonly router = inject(Router);
  private volumeBeforeMute = 1;

  protected readonly verseLabel = computed(() => this.t().verse(this.i18n.number(this.player.currentVerse())));
  protected readonly textOpen = this.navigation.readerOpen;

  constructor() {
    const engine = inject(AudioEngine);
    effect(() => void engine.setMasterVolume(this.settings.volume()));
    this.connectMediaKeys();
  }

  protected previous(): void {
    if (!this.blocked()) this.player.previous();
  }

  protected next(): void {
    if (!this.blocked() && !this.player.next()) this.overlay.notify(this.t().lastSurah);
  }

  protected goToVerse(delta: number): void {
    if (!this.blocked()) void this.player.seekToVerse(this.player.currentVerse() + delta);
  }

  /** L'enregistrement se fait devant le texte : quitter cette page l'arrête. */
  protected async record(): Promise<void> {
    if (!this.shadowing.recording()) await this.router.navigateByUrl('/reader');
    await this.shadowing.toggle();
  }

  protected toggleText(): void {
    void (this.textOpen() ? this.navigation.closePlayer() : this.router.navigateByUrl('/reader'));
  }

  protected setVolume(event: Event): void {
    this.settings.volume.set(Number((event.target as HTMLInputElement).value));
  }

  protected toggleMute(): void {
    const volume = this.settings.volume();
    if (volume) this.volumeBeforeMute = volume;
    this.settings.volume.set(volume ? 0 : this.volumeBeforeMute);
  }

  /** Espace : lecture ou pause. Ctrl + flèches : sourate et volume, comme dans Spotify. */
  protected shortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (this.settings.verseByVerse() || this.overlay.sheet() || target.closest('input[type=search]')) return;
    if (event.code === 'Space' && !target.closest('button, a')) {
      event.preventDefault();
      if (!event.repeat) void this.player.toggle();
    } else if (event.ctrlKey && event.code === 'ArrowRight') this.next();
    else if (event.ctrlKey && event.code === 'ArrowLeft') this.previous();
    else if (event.ctrlKey && event.code === 'ArrowUp') this.changeVolume(0.1);
    else if (event.ctrlKey && event.code === 'ArrowDown') this.changeVolume(-0.1);
  }

  /** Après un clic, Espace doit commander la lecture et non appuyer de nouveau sur le bouton. */
  protected releaseFocus(event: MouseEvent): void {
    const focused = document.activeElement;
    if (event.detail > 0 && focused instanceof HTMLElement && focused.matches('button, a')) focused.blur();
  }

  private changeVolume(delta: number): void {
    this.settings.volume.update((volume) => Math.min(1, Math.max(0, Math.round((volume + delta) * 100) / 100)));
  }

  /** Touches multimédia du clavier et commandes de lecture de Windows. */
  private connectMediaKeys(): void {
    const session = navigator.mediaSession;
    if (!session) return;
    session.setActionHandler('play', () => void this.player.play());
    session.setActionHandler('pause', () => void this.player.pause());
    effect(() => {
      session.metadata = new MediaMetadata({
        title: this.i18n.surahTitle(this.player.surahId()),
        artist: this.i18n.reciter(),
      });
    });
  }

  /** Changer de place pendant l'enregistrement décalerait la voix. */
  private blocked(): boolean {
    if (this.shadowing.recording()) this.overlay.notify(this.t().stopRecordingFirst);
    return this.shadowing.recording();
  }
}
