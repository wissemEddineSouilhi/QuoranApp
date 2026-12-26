import { Component, computed, inject, signal } from '@angular/core';
import { AudioPlayerService, Track } from './core/audio/audio-player.service';
import { AudioRecorderService } from './core/audio/audio-recorder.service';
import { DiagnosticsService } from './core/diagnostics.service';
import { QuranService, Surah, SurahInfo, TEST_SURAHS } from './core/quran/quran.service';

const RECITER = 'ماهر المعيقلي';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Page de test provisoire : elle sera remplacée par les vrais écrans. */
@Component({
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
  host: { '(document:visibilitychange)': 'onVisibilityChange()' },
})
export class App {
  private readonly quran = inject(QuranService);
  private readonly player = inject(AudioPlayerService);
  private readonly recorder = inject(AudioRecorderService);
  protected readonly diagnostics = inject(DiagnosticsService);

  protected readonly surahs = TEST_SURAHS;
  protected readonly surah = signal<Surah | null>(null);
  protected readonly selectedId = signal(TEST_SURAHS[0].id);
  protected readonly loading = signal(false);
  protected readonly notice = signal('');

  protected readonly recitation = this.player.recitation;
  protected readonly voice = this.player.voice;
  /** Position montrée pendant que le doigt glisse, avant de déplacer le son. */
  protected readonly dragPosition = signal<number | null>(null);
  protected readonly shownPosition = computed(() => this.dragPosition() ?? this.recitation().position);
  protected readonly currentVerse = computed(() => {
    const position = this.shownPosition();
    const started = this.surah()?.verses.filter((verse) => position >= verse.from) ?? [];
    return started.at(-1)?.number ?? null;
  });

  protected readonly recording = signal(false);
  /** Bloque les boutons pendant le démarrage et l'arrêt du micro. */
  protected readonly busy = signal(false);
  private recordingStartedAt = 0;
  private recordedFrom = 0;
  /** Temps écoulé entre le début de l'enregistrement et le début du son, en secondes. */
  private voiceLead: number | null = null;

  constructor() {
    this.player.onPosition = (track, position) => this.measureLead(track, position);
    this.player.onComplete = (track) => {
      if (track === 'recitation' && this.recording()) void this.stopRecording();
    };
    void this.open(TEST_SURAHS[0]);
  }

  protected async open(info: SurahInfo): Promise<void> {
    if (this.recording() || this.busy()) return;
    this.selectedId.set(info.id);
    this.loading.set(true);
    this.notice.set('');
    this.surah.set(null);
    await this.attempt('chargement', 'تعذّر التحميل. تحقق من الاتصال ثم أعد المحاولة.', async () => {
      await this.player.unload('recitation');
      await this.player.unload('voice');
      const surah = await this.quran.load(info);
      if (this.selectedId() !== info.id) return;
      await this.player.load('recitation', {
        url: surah.audioUrl,
        title: `سورة ${surah.name}`,
        artist: RECITER,
        duration: surah.verses.at(-1)!.to,
      });
      this.surah.set(surah);
      this.diagnostics.log(`sourate ${info.id} chargée`);
    });
    if (this.selectedId() === info.id) this.loading.set(false);
  }

  protected retry(): void {
    const info = TEST_SURAHS.find((surah) => surah.id === this.selectedId());
    if (info) void this.open(info);
  }

  protected toggle(track: Track): Promise<void> {
    return this.attempt('lecture', 'تعذّر تشغيل الصوت.', async () => {
      const other: Track = track === 'voice' ? 'recitation' : 'voice';
      if (this.player[track]().playing) return this.player.pause(track);
      await this.player.pause(other);
      await this.player.play(track);
    });
  }

  protected drag(event: Event): void {
    this.dragPosition.set(Number((event.target as HTMLInputElement).value));
  }

  protected async drop(event: Event): Promise<void> {
    const time = Number((event.target as HTMLInputElement).value);
    await this.seek(time);
    this.dragPosition.set(null);
  }

  protected seek(time: number): Promise<void> {
    if (this.recording()) return Promise.resolve();
    return this.attempt('déplacement', 'تعذّر الانتقال.', () => this.player.seek('recitation', time));
  }

  protected async startRecording(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.notice.set('');
    await this.attempt('enregistrement', 'تعذّر بدء التسجيل.', async () => {
      await this.player.pause('voice');
      await this.player.pause('recitation');
      if (!(await this.recorder.start())) {
        this.diagnostics.log('micro : refusé');
        this.notice.set('اسمح باستخدام الميكروفون من إعدادات الهاتف.');
        return;
      }
      this.recording.set(true);
      this.recordingStartedAt = performance.now();
      this.recordedFrom = this.recitation().position;
      this.voiceLead = null;
      this.diagnostics.log('micro : enregistrement démarré');
      try {
        await this.player.play('recitation');
      } catch (error) {
        this.recording.set(false);
        await this.recorder.stop();
        throw error;
      }
    });
    this.busy.set(false);
  }

  protected async stopRecording(): Promise<void> {
    if (this.busy() || !this.recording()) return;
    this.busy.set(true);
    await this.attempt('fin d’enregistrement', 'تعذّر حفظ التسجيل.', async () => {
      try {
        // Le module coupe la session audio en s'arrêtant : on met d'abord le récitant en pause.
        await this.player.pause('recitation');
      } finally {
        this.recording.set(false);
        const result = await this.recorder.stop();
        this.diagnostics.log(`micro : ${result.duration.toFixed(1)} s, décalage ${this.voiceLead?.toFixed(3) ?? 'inconnu'} s`);
        await this.player.load('voice', { ...result, title: 'تسجيلي', artist: `سورة ${this.surah()?.name}` });
      }
    });
    this.busy.set(false);
  }

  /** Lit la voix et le récitant ensemble, pour juger à l'oreille si l'enregistrement reste calé. */
  protected compare(): Promise<void> {
    return this.attempt('comparaison', 'تعذّر تشغيل المقارنة.', async () => {
      await this.player.pause('voice');
      await this.player.pause('recitation');
      await Promise.all([
        this.player.play('voice', Math.max(0, this.voiceLead ?? 0)),
        this.player.play('recitation', this.recordedFrom),
      ]);
    });
  }

  protected onVisibilityChange(): void {
    const visible = document.visibilityState === 'visible';
    this.diagnostics.log(visible ? 'app : au premier plan' : 'app : en arrière-plan');
    if (visible) void this.attempt('reprise', '', () => this.player.refresh());
  }

  protected formatTime(seconds: number): string {
    const total = Math.max(0, Math.floor(seconds));
    return this.arabic(`${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`);
  }

  protected arabic(value: number | string): string {
    return String(value).replace(/\d/g, (digit) => ARABIC_DIGITS[Number(digit)]);
  }

  private measureLead(track: Track, position: number): void {
    if (track !== 'recitation' || !this.recording() || this.voiceLead !== null) return;
    const played = position - this.recordedFrom;
    if (played <= 0) return;
    this.voiceLead = (performance.now() - this.recordingStartedAt) / 1000 - played;
  }

  private async attempt(context: string, notice: string, action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (error) {
      this.diagnostics.error(context, error);
      if (notice) this.notice.set(notice);
    }
  }
}
