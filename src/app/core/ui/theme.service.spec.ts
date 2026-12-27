import { TestBed } from '@angular/core/testing';
import { SettingsService } from '../storage/settings.service';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  let phoneChanges: (event: { matches: boolean }) => void;

  beforeEach(() => {
    localStorage.clear();
    const phone = { matches: true, addEventListener: (_: string, listener: typeof phoneChanges) => (phoneChanges = listener) };
    vi.stubGlobal('matchMedia', () => phone);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('suit le téléphone par défaut, même s’il change', () => {
    const theme = TestBed.inject(ThemeService);
    TestBed.tick();
    expect(document.documentElement.dataset['theme']).toBe('dark');
    phoneChanges({ matches: false });
    TestBed.tick();
    expect(theme.dark()).toBe(false);
    expect(document.documentElement.dataset['theme']).toBe('light');
  });

  it('garde le thème choisi quel que soit le téléphone', () => {
    const theme = TestBed.inject(ThemeService);
    const settings = TestBed.inject(SettingsService);
    settings.theme.set('light');
    expect(theme.dark()).toBe(false);
    settings.theme.set('dark');
    phoneChanges({ matches: false });
    expect(theme.dark()).toBe(true);
  });
});
