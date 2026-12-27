import { Component, inject } from '@angular/core';
import { arabicSize } from '../../core/format';
import { PlayerService } from '../../core/player/player.service';
import { DownloadsService } from '../../core/storage/downloads.service';
import { RecordingsService } from '../../core/storage/recordings.service';
import { Mode, SettingsService, TEXT_SIZE } from '../../core/storage/settings.service';
import { ExerciseSwitchComponent } from '../../shared/exercise-switch.component';
import { IconComponent } from '../../shared/icon.component';
import { IconName } from '../../shared/icons';
import { ArabicNumberPipe } from '../../shared/pipes';

const MODES: { value: Mode; icon: IconName; title: string; description: string }[] = [
  { value: 'listen', icon: 'headphones', title: 'استماع فقط', description: 'استمع إلى السور من غير تدريب ولا تسجيل' },
  { value: 'tajweed', icon: 'school', title: 'وضع التجويد', description: 'تدرّب على التلاوة وسجّل صوتك وراجع الأحكام' },
];

@Component({
  selector: 'app-settings',
  imports: [ExerciseSwitchComponent, IconComponent, ArabicNumberPipe],
  template: `
    <main class="page">
      <h1>الإعدادات</h1>
      <h2 class="section-title" id="mode-title">طريقة الاستخدام</h2>
      <div role="radiogroup" aria-labelledby="mode-title">
        @for (mode of modes; track mode.value) {
          <button type="button" class="mode" role="radio" [attr.aria-checked]="settings.mode() === mode.value" (click)="setMode(mode.value)">
            <app-icon [name]="mode.icon" /><span class="grow"><b>{{ mode.title }}</b><span class="muted">{{ mode.description }}</span></span>
            <app-icon [name]="settings.mode() === mode.value ? 'circle-check' : 'circle'" />
          </button>
        }
      </div>
      @if (settings.mode() === 'tajweed') {
        <h2 class="section-title">أسلوب التدريب</h2>
        <app-exercise-switch (changed)="player.pause()" />
        <p class="muted hint">{{ settings.verseByVerse() ? 'استمع إلى الآية، ثم سجّلها بصوتك، ثم راجعها.' : 'اقرأ مع القارئ دون توقف، والتسجيل اختياري.' }}</p>
      }

      <h2 class="section-title">النص</h2>
      <label class="row"><span class="grow">حجم النص</span><input type="range" [min]="sizes.min" [max]="sizes.max" [value]="settings.textSize()" (input)="setTextSize($event)" /></label>
      <p class="quran" [style.font-size.px]="settings.textSize()">ٱللَّهُ ٱلصَّمَ<span class="qalqala">دُ</span></p>

      <h2 class="section-title">التخزين</h2>
      <p class="list-row"><span class="grow">السور المحفوظة</span><span class="muted">{{ downloads.saved().length | arNumber }}@if (downloads.saved().length) { · {{ usedSize() }} }</span></p>
      @if (settings.mode() === 'tajweed') { <p class="list-row"><span class="grow">التسجيلات</span><span class="muted">{{ recordings.all().length | arNumber }}</span></p> }

      <h2 class="section-title">عن التطبيق</h2>
      <p>رواية حفص عن عاصم</p>
      <p class="muted">التلاوة: ماهر المعيقلي. النص: Quran Foundation. التوقيت: QUL.</p>
    </main>
  `,
  styles: `
    .mode { display: flex; align-items: center; gap: 0.75rem; width: 100%; margin-top: 0.5rem; padding: 0.75rem 0.875rem; border: 2px solid var(--line); border-radius: 1rem; background: var(--card); text-align: start; }
    .mode b { font-size: 1.0625rem; }
    .mode .muted { display: block; }
    .mode[aria-checked='true'] { border-color: var(--accent); }
    .mode[aria-checked='true'] app-icon:last-child { color: var(--ghunna); }
    app-exercise-switch { display: block; margin-top: 0.5rem; }
    .hint { margin-top: 0.5rem; }
    input { flex: 2; height: 2.75rem; accent-color: var(--accent); }
  `,
})
export class SettingsComponent {
  protected readonly settings = inject(SettingsService);
  protected readonly downloads = inject(DownloadsService);
  protected readonly recordings = inject(RecordingsService);
  protected readonly player = inject(PlayerService);
  protected readonly modes = MODES;
  protected readonly sizes = TEXT_SIZE;

  protected usedSize(): string {
    return arabicSize(this.downloads.usedBytes());
  }

  protected setMode(mode: Mode): void {
    if (mode === this.settings.mode()) return;
    void this.player.pause();
    this.settings.mode.set(mode);
  }

  protected setTextSize(event: Event): void {
    this.settings.textSize.set(Number((event.target as HTMLInputElement).value));
  }
}
