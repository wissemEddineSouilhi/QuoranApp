import { Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { SURAHS } from './core/data/surahs';
import { I18nService } from './core/i18n/i18n.service';
import { PlayerService } from './core/player/player.service';
import { ShadowingService } from './core/player/shadowing.service';
import { SettingsService } from './core/storage/settings.service';
import { DeviceService } from './core/ui/device.service';
import { LayoutService } from './core/ui/layout.service';
import { NavigationService } from './core/ui/navigation.service';
import { OverlayService } from './core/ui/overlay.service';
import { ThemeService } from './core/ui/theme.service';
import { NowPlayingComponent } from './desktop/now-playing.component';
import { PlayerBarComponent } from './desktop/player-bar.component';
import { SidebarComponent } from './desktop/sidebar.component';
import { TopBarComponent } from './desktop/top-bar.component';
import { CoverService } from './shared/cover.service';
import { IconComponent } from './shared/icon.component';
import { MiniPlayerComponent } from './shared/mini-player.component';
import { SheetComponent } from './shared/sheet.component';
import { TABS } from './tabs';

const FULL_PAGES = ['/player', '/reader', '/practice'];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, MiniPlayerComponent, NowPlayingComponent, PlayerBarComponent, SheetComponent, SidebarComponent, TopBarComponent],
  template: `
    @if (layout.desktop()) {
      <app-top-bar />
      <app-sidebar [tabs]="sideTabs()" />
    }
    <div class="screen"><router-outlet /></div>
    @if (layout.desktop()) {
      @if (settings.mode() !== 'read') {
        @if (settings.nowPlaying()) { <app-now-playing /> }
        <app-player-bar />
      }
    } @else if (!fullPage()) {
      @if (settings.mode() !== 'read') { <app-mini-player /> }
      <nav [attr.aria-label]="t().sections">
        @for (tab of tabs(); track tab.path) {
          <a [routerLink]="tab.path" routerLinkActive="active" ariaCurrentWhenActive="page"><app-icon [name]="tab.icon" />{{ t()[tab.label] }}</a>
        }
      </nav>
    }
    <app-sheet />
    <div class="toast" role="status" [class.high]="fullPage()" [class.visible]="overlay.message()">{{ overlay.message() }}</div>
  `,
  styleUrl: './app.css',
  host: { '[class.desktop]': 'layout.desktop()', '(document:visibilitychange)': 'handleVisibility()' },
})
export class App {
  protected readonly overlay = inject(OverlayService);
  protected readonly settings = inject(SettingsService);
  protected readonly layout = inject(LayoutService);
  private readonly player = inject(PlayerService);
  private readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;

  protected readonly tabs = computed(() => TABS.filter((tab) => !tab.modes || tab.modes.includes(this.settings.mode())));
  /** Sur ordinateur, les réglages s'ouvrent depuis le haut de la fenêtre. */
  protected readonly sideTabs = computed(() => this.tabs().filter((tab) => tab.path !== '/settings'));
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: '/home' },
  );
  private readonly readingPage = computed(() => this.url().startsWith('/read/'));
  protected readonly fullPage = computed(() => FULL_PAGES.includes(this.url()) || this.readingPage());

  constructor() {
    const device = inject(DeviceService);
    const shadowing = inject(ShadowingService);
    const covers = inject(CoverService);
    const theme = inject(ThemeService);
    // Créé dès le départ pour retenir l'onglet d'où l'on ouvre le lecteur.
    inject(NavigationService);

    effect(() => {
      document.documentElement.lang = this.i18n.language();
      document.documentElement.dir = this.i18n.direction();
    });
    effect(() => {
      const reading = this.url() === '/reader' && this.player.playing();
      device.keepAwake(reading || shadowing.recording() || this.url() === '/practice' || this.readingPage());
      device.setDarkBackground(theme.dark() || this.url() === '/player' || this.url() === '/practice');
    });
    effect(() => window.tajwidDesktop?.setDark(theme.dark()));
    // Un enregistrement ne continue pas sans son bouton d'arrêt à l'écran.
    effect(() => {
      if (shadowing.recording() && !shadowing.busy() && !['/player', '/reader'].includes(this.url())) {
        void shadowing.stop(this.player.playing());
      }
    });
    effect(() => {
      if (covers.fontReady()) {
        covers.createArtwork(SURAHS.map((surah) => surah.id)).catch((error) => console.warn('Pochettes', error));
      }
    });
  }

  protected handleVisibility(): void {
    if (document.visibilityState === 'visible') void this.player.refresh();
  }
}
