import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { QuranService } from './core/quran/quran.service';

describe('App', () => {
  it('propose de réessayer quand le chargement échoue', async () => {
    const load = vi.fn().mockRejectedValue(new Error('hors ligne'));
    TestBed.configureTestingModule({ providers: [{ provide: QuranService, useValue: { load } }] });
    const fixture = TestBed.createComponent(App);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).textContent).toContain('إعادة المحاولة');
    });
  });
});
