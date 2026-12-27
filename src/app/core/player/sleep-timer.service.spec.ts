import { TestBed } from '@angular/core/testing';
import { FakeEngine, provideFakes } from '../../../testing/fakes';
import { AudioEngine } from '../audio/audio-engine.service';
import { SettingsService } from '../storage/settings.service';
import { PlayerService } from './player.service';
import { SleepTimerService } from './sleep-timer.service';

describe('SleepTimerService', () => {
  let player: PlayerService;
  let timer: SleepTimerService;
  let engine: FakeEngine;

  beforeEach(async () => {
    vi.useFakeTimers();
    localStorage.clear();
    TestBed.configureTestingModule({ providers: provideFakes() });
    engine = TestBed.inject(AudioEngine) as unknown as FakeEngine;
    player = TestBed.inject(PlayerService);
    timer = TestBed.inject(SleepTimerService);
    await player.start(2);
  });

  afterEach(() => vi.useRealTimers());

  it('baisse le son puis arrête la lecture à la fin de la durée', async () => {
    timer.start(15);
    await vi.advanceTimersByTimeAsync(14 * 60_000);
    expect(player.playing()).toBe(true);
    expect(timer.remaining()).toBe(60);
    expect(engine.volume).toBe(1);
    await vi.advanceTimersByTimeAsync(50_000);
    expect(engine.volume).toBe(0.5);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(player.playing()).toBe(false);
    expect(timer.active()).toBe(false);
    expect(engine.volume).toBe(1);
  });

  it('se prolonge et s’annule', async () => {
    timer.start(15);
    timer.extend(10);
    await vi.advanceTimersByTimeAsync(20 * 60_000);
    expect(timer.remaining()).toBe(5 * 60);
    timer.cancel();
    await vi.advanceTimersByTimeAsync(20 * 60_000);
    expect(player.playing()).toBe(true);
  });

  it('s’arrête à la fin de la sourate, même si la répétition est active', async () => {
    player.toggleRepeat();
    timer.startUntilEndOfSurah();
    await vi.waitFor(() => expect(engine.repeat).toBe('none'));
    engine.finish('main');
    expect(timer.active()).toBe(false);
    await vi.waitFor(() => expect(engine.repeat).toBe('one'));
  });

  it('n’arrête pas une lecture reprise longtemps après l’heure prévue', async () => {
    timer.start(15);
    // Page figée toute la nuit.
    vi.setSystemTime(Date.now() + 8 * 3_600_000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(timer.active()).toBe(false);
    expect(player.playing()).toBe(true);
  });

  it('disparaît en changeant de mode', () => {
    timer.start(15);
    TestBed.inject(SettingsService).mode.set('tajweed');
    TestBed.tick();
    expect(timer.active()).toBe(false);
  });
});
