import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { FakeEngine, provideFakes } from '../testing/fakes';
import { App } from './app';
import { routes } from './app.routes';
import { AudioEngine } from './core/audio/audio-engine.service';
import { MESSAGES } from './core/i18n/messages';
import { PlayerService } from './core/player/player.service';
import { ReadingService } from './core/reading/reading.service';
import { RecordingsService } from './core/storage/recordings.service';
import { SettingsService } from './core/storage/settings.service';
import { OverlayService } from './core/ui/overlay.service';

describe('App', () => {
  beforeEach(() => {
    // Absent de l'environnement de test.
    Element.prototype.scrollTo ??= () => {};
    Element.prototype.scrollIntoView ??= () => {};
    HTMLDialogElement.prototype.showModal ??= () => {};
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), ...provideFakes()] });
  });

  async function open(url: string): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('n’affiche ni règles ni enregistrements en écoute seule', async () => {
    const page = await open('/home');
    expect(page.querySelectorAll('nav a')).toHaveLength(3);
    expect(page.querySelectorAll('.surah')).toHaveLength(114);
  });

  it('affiche tous les onglets en mode Tajwid', async () => {
    TestBed.inject(SettingsService).mode.set('tajweed');
    const page = await open('/rules');
    expect(page.querySelectorAll('nav a')).toHaveLength(5);
    expect(page.querySelectorAll('.page .list-row')).toHaveLength(37);
  });

  it('en mode Lecture, ouvre le texte sans son et suit les sourates lues', async () => {
    TestBed.inject(SettingsService).mode.set('read');
    const page = await open('/home');
    expect(page.querySelectorAll('nav a')).toHaveLength(3);
    expect(page.querySelector('app-mini-player')).toBeNull();

    page.querySelector<HTMLElement>('.surah .open')!.click();
    await vi.waitFor(() => expect(page.querySelectorAll('.verse')).toHaveLength(7));
    expect(TestBed.inject(PlayerService).playing()).toBe(false);
    page.querySelectorAll<HTMLElement>('.verse app-tajweed-text span')[2].click();
    await vi.waitFor(() => expect(page.querySelectorAll('.actions button')).toHaveLength(3));
    const [listen, record, mark] = page.querySelectorAll<HTMLElement>('.actions button');
    const engine = TestBed.inject(AudioEngine) as unknown as FakeEngine;
    listen.click();
    await vi.waitFor(() => expect(engine.calls).toContain('play reference 4 5.8'));
    record.click();
    await vi.waitFor(() => expect(page.querySelector('.recording')).not.toBeNull());
    record.click();
    const recordings = TestBed.inject(RecordingsService);
    await vi.waitFor(() => expect(recordings.all()).toHaveLength(1));
    expect(recordings.all()[0]).toMatchObject({ exercise: 'reading', surahId: 1, verse: 3, passages: [{ from: 4, to: 5.8 }] });
    await vi.waitFor(() => expect(page.querySelectorAll('.actions button')).toHaveLength(4));
    mark.click();
    const reading = TestBed.inject(ReadingService);
    expect(reading.mark()).toEqual({ surahId: 1, verse: 3 });

    page.querySelector<HTMLElement>('footer .primary')!.click();
    await vi.waitFor(() => expect(page.querySelector('.screen h1')?.textContent).toBe('البقرة'));
    expect(reading.isDone(1)).toBe(true);
  });

  it('propose de télécharger une sourate dans chaque mode', async () => {
    const page = await open('/home');
    for (const mode of ['listen', 'read', 'tajweed'] as const) {
      TestBed.inject(SettingsService).mode.set(mode);
      TestBed.inject(OverlayService).open({ kind: 'surah', surahId: 112 });
      await vi.waitFor(() => expect(page.querySelectorAll('app-sheet .list-row'), mode).toHaveLength(2));
      expect(page.querySelector('app-sheet')?.textContent, mode).toContain(MESSAGES.ar.downloadForOffline);
    }
  });

  it('change de langue et de sens sans redémarrer', async () => {
    const page = await open('/home');
    expect(document.documentElement.dir).toBe('rtl');
    TestBed.inject(SettingsService).language.set('fr');
    await vi.waitFor(() => expect(page.querySelector('.screen h1')?.textContent).toBe('Sourates'));
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('fr');
    expect(page.querySelector('.surah .name')?.textContent).toBe('Al Fatiha');
    expect(page.querySelector('.surah .detail')?.textContent).toContain('0:32');
  });

  it('affiche chaque écran', async () => {
    TestBed.inject(SettingsService).mode.set('tajweed');
    const page = await open('/home');
    const titles: Record<string, string> = {
      '/queue': 'قائمة الاستماع',
      '/rules/ikh': 'إخفاء',
      '/records': 'تسجيلاتي',
      '/settings': 'الإعدادات',
      '/player': 'الفاتحة',
      '/reader': 'الفاتحة',
      '/practice': 'الفاتحة',
    };
    for (const [url, title] of Object.entries(titles)) {
      await TestBed.inject(Router).navigateByUrl(url);
      await vi.waitFor(() => expect(page.querySelector('.screen h1')?.textContent, url).toContain(title));
      expect(page.querySelector('nav') === null, url).toBe(['/player', '/reader', '/practice'].includes(url));
    }
  });
});
