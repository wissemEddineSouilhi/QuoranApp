import { TestBed } from '@angular/core/testing';
import { FakeDownloads, FakeEngine, provideFakes } from '../../../testing/fakes';
import { AudioEngine } from '../audio/audio-engine.service';
import { DownloadsService } from '../storage/downloads.service';
import { OverlayService } from '../ui/overlay.service';
import { MESSAGES } from '../i18n/messages';
import { PlayerService } from './player.service';

describe('PlayerService', () => {
  let player: PlayerService;
  let engine: FakeEngine;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: provideFakes() });
    engine = TestBed.inject(AudioEngine) as unknown as FakeEngine;
    player = TestBed.inject(PlayerService);
  });

  afterEach(() => vi.restoreAllMocks());

  it('suit l’ordre du mushaf sans file, et s’arrête après la dernière sourate', async () => {
    await player.start(113);
    expect(engine.queue).toHaveLength(114);
    expect(engine.repeat).toBe('all');
    engine.goToNext();
    expect(player.surahId()).toBe(114);
    await vi.waitFor(() => expect(engine.repeat).toBe('none'));
    expect(player.next()).toBe(false);
  });

  it('suit la file de l’utilisateur', async () => {
    player.setQueue([112, 36]);
    await player.start(112, { queueIndex: 0 });
    expect(engine.queue).toEqual([112, 36]);
    engine.goToNext();
    expect(player.surahId()).toBe(36);
    expect(player.queueIndex()).toBe(1);
    expect(player.recent()).toEqual([36, 112]);
  });

  it('modifie la file sans couper la sourate en cours', async () => {
    player.setQueue([112, 36, 18]);
    await player.start(36, { queueIndex: 1 });
    engine.advance('main', 40);
    player.setQueue([18, 112, 36]);
    await vi.waitFor(() => expect(engine.queue).toEqual([18, 112, 36]));
    expect(player.queueIndex()).toBe(2);
    expect(player.position()).toBe(40);
    expect(player.playing()).toBe(true);
    // La sourate en cours est retirée : on continue dans l'ordre du mushaf.
    player.setQueue([18, 112]);
    await vi.waitFor(() => expect(engine.queue).toHaveLength(114));
    expect(player.queueIndex()).toBe(-1);
  });

  it('« précédent » revient au début après 3 secondes, sinon change de sourate', async () => {
    await player.start(50);
    engine.advance('main', 10);
    player.previous();
    expect(player.surahId()).toBe(50);
    expect(player.position()).toBe(0);
    player.previous();
    expect(player.surahId()).toBe(49);
  });

  it('répète la sourate', async () => {
    await player.start(1);
    player.toggleRepeat();
    await vi.waitFor(() => expect(engine.repeat).toBe('one'));
  });

  it('trouve le verset en cours et déplace la lecture', async () => {
    await player.start(1);
    TestBed.tick();
    await vi.waitFor(() => expect(player.verses()).toHaveLength(7));
    engine.advance('main', 4.5);
    expect(player.currentVerse()).toBe(3);
    await player.seekToVerse(5);
    expect(player.position()).toBe(8);
    await player.seek(99_999);
    expect(player.position()).toBe(player.duration());
  });

  it('refuse une sourate non téléchargée sans connexion, et lit celles qui le sont', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await player.start(2);
    expect(player.playing()).toBe(false);
    expect(TestBed.inject(OverlayService).message()).toBe(MESSAGES.ar.offline);
    (TestBed.inject(DownloadsService) as unknown as FakeDownloads).saved.set([2]);
    await player.play();
    expect(player.playing()).toBe(true);
  });
});
