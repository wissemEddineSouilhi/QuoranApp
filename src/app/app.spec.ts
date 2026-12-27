import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { provideFakes } from '../testing/fakes';
import { App } from './app';
import { routes } from './app.routes';
import { SettingsService } from './core/storage/settings.service';

describe('App', () => {
  beforeEach(() => {
    // Absent de l'environnement de test.
    Element.prototype.scrollTo ??= () => {};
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
