import { TestBed } from '@angular/core/testing';
import { FakeEngine, FakeRecorder, provideFakes } from '../../../testing/fakes';
import { AudioEngine } from '../audio/audio-engine.service';
import { AudioRecorder } from '../audio/audio-recorder.service';
import { RecordingsService } from '../storage/recordings.service';
import { OverlayService } from '../ui/overlay.service';
import { PlayerService } from './player.service';
import { PracticeService } from './practice.service';
import { SamplePlayer } from './sample-player.service';
import { MESSAGES } from '../i18n/messages';
import { ShadowingService } from './shadowing.service';

describe('exercices', () => {
  let engine: FakeEngine;
  let recorder: FakeRecorder;
  let player: PlayerService;
  let recordings: RecordingsService;
  let now: number;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: provideFakes() });
    engine = TestBed.inject(AudioEngine) as unknown as FakeEngine;
    recorder = TestBed.inject(AudioRecorder) as unknown as FakeRecorder;
    player = TestBed.inject(PlayerService);
    recordings = TestBed.inject(RecordingsService);
    now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });

  afterEach(() => vi.restoreAllMocks());

  const wait = async (seconds: number) => {
    TestBed.tick();
    now += seconds * 1000;
  };

  describe('shadowing', () => {
    it('cale la voix sur le récitant, y compris au passage à la sourate suivante', async () => {
      const shadowing = TestBed.inject(ShadowingService);
      player.setQueue([112, 113]);
      await player.start(112, { queueIndex: 0, position: 4, play: false });
      await shadowing.start();
      expect(recorder.recording).toBe(true);
      await wait(0.6);
      engine.advance('main', 4.1); // Le son a commencé 0,5 s après le micro.
      await wait(6);
      engine.goToNext();
      await wait(0.3);
      engine.advance('main', 0.1);
      await wait(3);
      engine.advance('main', 3.1);
      await shadowing.stop(true);

      const [recording] = recordings.all();
      expect(recording).toMatchObject({ surahId: 112, verse: null, exercise: 'shadowing' });
      expect(recording.passages).toEqual([
        { surahId: 112, from: 4, at: expect.closeTo(0.5) },
        { surahId: 113, from: 0, at: expect.closeTo(6.8), to: 3.1 },
      ]);
      expect(player.playing()).toBe(true);
    });

    it('commence un nouveau passage après une pause', async () => {
      const shadowing = TestBed.inject(ShadowingService);
      await player.start(112, { play: false });
      await shadowing.start();
      await wait(0.1);
      engine.advance('main', 0.1);
      await wait(2);
      engine.advance('main', 2.1);
      await player.pause();
      await wait(5);
      await player.play();
      await wait(0.2);
      engine.advance('main', 2.3);
      await shadowing.stop(false);
      const [first, second] = recordings.all()[0].passages;
      expect(first.to).toBe(2.1);
      expect(second.from).toBe(2.1);
      expect(second.at).toBeCloseTo(7.1);
    });

    it('explique quoi faire si le micro est refusé', async () => {
      recorder.allowed = false;
      const shadowing = TestBed.inject(ShadowingService);
      await shadowing.start();
      expect(shadowing.recording()).toBe(false);
      expect(player.playing()).toBe(false);
      expect(TestBed.inject(OverlayService).message()).toBe(MESSAGES.ar.microphoneRefused);
    });
  });

  it('verset par verset : écouter, enregistrer, revoir, puis sourate suivante de la file', async () => {
    const practice = TestBed.inject(PracticeService);
    player.setQueue([112, 113]);
    await player.start(112, { queueIndex: 0, play: false });
    TestBed.tick();
    await vi.waitFor(() => expect(practice.verse()).not.toBeNull());
    await practice.enter();
    await practice.goTo(4);

    const listening = practice.listen();
    await vi.waitFor(() => expect(engine.calls).toContain('play reference 6 7.8'));
    expect(practice.step()).toBe('listening');
    engine.finish('reference');
    await listening;
    expect(practice.step()).toBe('recite');

    await practice.startRecording();
    await practice.stopRecording();
    expect(practice.step()).toBe('review');
    expect(recordings.all()[0]).toMatchObject({ surahId: 112, verse: 4, exercise: 'verse' });

    expect(await practice.next()).toBe(true);
    expect(player.surahId()).toBe(113);
    expect(practice.verseNumber()).toBe(1);
    expect(practice.step()).toBe('listen');
    expect(player.playing()).toBe(false);
  });

  it('compare un shadowing en lançant la voix au point exact du récitant', async () => {
    const samples = TestBed.inject(SamplePlayer);
    const passages = [{ surahId: 112, from: 4, to: 9, at: 0.5 }];
    const recording = await recordings.save(
      { blob: new Blob(['son']), duration: 6 },
      { exercise: 'shadowing', surahId: 112, verse: null, passages },
    );
    const comparison = samples.compare(recording);
    await vi.waitFor(() => expect(engine.calls).toContain('play reference 4 9'));
    engine.advance('reference', 4.2);
    await vi.waitFor(() => expect(engine.calls.some((call) => call.startsWith('play voice 0.7'))).toBe(true));
    expect(samples.isActive('comparison', recording.id)).toBe(true);
    engine.finish('reference');
    await comparison;
    expect(samples.active()).toBeNull();
    expect(engine.voice().playing).toBe(false);
  });
});
