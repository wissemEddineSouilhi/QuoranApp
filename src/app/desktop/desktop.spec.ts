import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { FakeEngine, provideFakes } from '../../testing/fakes';
import { App } from '../app';
import { routes } from '../app.routes';
import { AudioEngine } from '../core/audio/audio-engine.service';
import { DESKTOP_MESSAGES } from '../core/i18n/messages';
import { PlayerService } from '../core/player/player.service';
import { ShadowingService } from '../core/player/shadowing.service';
import { SettingsService } from '../core/storage/settings.service';

describe('Disposition sur ordinateur', () => {
  beforeEach(() => {
    Element.prototype.scrollTo ??= () => {};
    HTMLDialogElement.prototype.showModal ??= () => {};
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), ...provideFakes(true)] });
  });

  async function open(url: string): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('garde la bibliothèque et la barre de lecture sur chaque page', async () => {
    const page = await open('/home');
    for (const url of ['/home', '/queue', '/settings', '/reader']) {
      await TestBed.inject(Router).navigateByUrl(url);
      await vi.waitFor(() => expect(page.querySelector('.screen h1'), url).not.toBeNull());
      expect(page.querySelectorAll('app-sidebar .item'), url).toHaveLength(114);
      expect(page.querySelector('app-player-bar'), url).not.toBeNull();
      expect(page.querySelector('app-mini-player'), url).toBeNull();
    }
  });

  it('recherche depuis n’importe quelle page', async () => {
    const page = await open('/settings');
    const field = page.querySelector<HTMLInputElement>('app-top-bar input')!;
    field.value = 'baqara';
    field.dispatchEvent(new Event('input'));
    await vi.waitFor(() => expect(page.querySelectorAll('app-home .surah')).toHaveLength(1));
    expect(page.querySelectorAll('input[type=search]')).toHaveLength(1);
  });

  it('lance une sourate depuis la bibliothèque, puis ouvre son texte', async () => {
    const page = await open('/home');
    const second = page.querySelectorAll<HTMLElement>('app-sidebar .item')[1];
    second.click();
    const player = TestBed.inject(PlayerService);
    await vi.waitFor(() => expect(player.playing()).toBe(true));
    expect(player.surahId()).toBe(2);
    second.click();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/reader'));
  });

  it('commande la lecture au clavier, sauf pendant la recherche', async () => {
    const page = await open('/home');
    const player = TestBed.inject(PlayerService);
    const press = (target: EventTarget, init: KeyboardEventInit) =>
      target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }));
    press(page.querySelector('app-top-bar input')!, { code: 'Space' });
    await Promise.resolve();
    expect(player.playing()).toBe(false);
    press(document.body, { code: 'Space' });
    await vi.waitFor(() => expect(player.playing()).toBe(true));
    // Un clic à la souris ne garde pas Espace pour le bouton.
    const button = page.querySelector<HTMLElement>('app-player-bar .side button')!;
    button.focus();
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(document.activeElement).not.toBe(button);
    press(document.body, { code: 'ArrowRight', ctrlKey: true });
    await vi.waitFor(() => expect(player.surahId()).toBe(2));
    press(document.body, { code: 'ArrowDown', ctrlKey: true });
    expect(TestBed.inject(SettingsService).volume()).toBe(0.9);
  });

  it('ne change pas de sourate pendant un enregistrement', async () => {
    const settings = TestBed.inject(SettingsService);
    settings.mode.set('tajweed');
    settings.exercise.set('shadowing');
    const page = await open('/home');
    page.querySelector<HTMLElement>('app-player-bar .controls > .icon-button:last-child')!.click();
    const shadowing = TestBed.inject(ShadowingService);
    await vi.waitFor(() => expect(shadowing.recording() && !shadowing.busy()).toBe(true));
    expect(TestBed.inject(Router).url).toBe('/reader');
    page.querySelectorAll<HTMLElement>('app-sidebar .item')[1].click();
    await Promise.resolve();
    expect(TestBed.inject(PlayerService).surahId()).toBe(1);
    expect(shadowing.recording()).toBe(true);
  });

  it('n’affiche pas le lecteur en mode Lecture', async () => {
    TestBed.inject(SettingsService).mode.set('read');
    const page = await open('/home');
    expect(page.querySelector('app-player-bar')).toBeNull();
    expect(page.querySelector('app-now-playing')).toBeNull();
    page.querySelectorAll<HTMLElement>('app-sidebar .item')[111].click();
    await vi.waitFor(() => expect(page.querySelector('.hint')?.textContent).toBe(DESKTOP_MESSAGES.ar.markHint));
    expect((TestBed.inject(AudioEngine) as unknown as FakeEngine).calls).toEqual([]);
  });
});
