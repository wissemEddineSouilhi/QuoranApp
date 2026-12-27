import { Component, computed, inject, OnDestroy } from '@angular/core';
import { surahById } from '../../core/data/surahs';
import { PlayerService } from '../../core/player/player.service';
import { PracticeService, PracticeStep } from '../../core/player/practice.service';
import { SamplePlayer } from '../../core/player/sample-player.service';
import { NavigationService } from '../../core/ui/navigation.service';
import { OverlayService } from '../../core/ui/overlay.service';
import { CoverComponent } from '../../shared/cover.component';
import { coverColor } from '../../shared/cover.service';
import { ExerciseSwitchComponent } from '../../shared/exercise-switch.component';
import { IconComponent } from '../../shared/icon.component';
import { ArabicNumberPipe, ArabicVersesPipe } from '../../shared/pipes';
import { TajweedTextComponent } from '../../shared/tajweed-text.component';

const STATUS: Record<PracticeStep, string> = {
  listen: 'استمع أولًا إلى التلاوة',
  listening: 'استمع الآن…',
  recite: 'دورك الآن، اقرأ الآية',
  review: 'تسجيلك جاهز للمراجعة',
};
const STAGE: Record<PracticeStep, number> = { listen: 0, listening: 0, recite: 1, review: 2 };

@Component({
  selector: 'app-practice',
  imports: [CoverComponent, ExerciseSwitchComponent, IconComponent, ArabicNumberPipe, ArabicVersesPipe, TajweedTextComponent],
  templateUrl: './practice.component.html',
  styleUrl: './practice.component.css',
  host: { '[style.background]': 'color()' },
})
export class PracticeComponent implements OnDestroy {
  protected readonly practice = inject(PracticeService);
  protected readonly player = inject(PlayerService);
  protected readonly samples = inject(SamplePlayer);
  protected readonly navigation = inject(NavigationService);
  protected readonly overlay = inject(OverlayService);

  protected readonly stages = ['استمع', 'كرّر', 'راجع'];
  protected readonly stage = computed(() => STAGE[this.practice.step()]);
  protected readonly status = computed(() =>
    this.practice.recording() ? 'جارٍ تسجيل تلاوتك' : STATUS[this.practice.step()],
  );
  protected readonly color = computed(() => coverColor(this.player.surahId()));
  protected readonly nextLabel = computed(() => {
    if (!this.practice.isLastVerse()) return 'الآية التالية';
    const next = this.practice.nextSurahId();
    return next === null ? 'إنهاء التدريب' : `السورة التالية: ${surahById(next).name}`;
  });

  ngOnDestroy(): void {
    void this.practice.leave();
  }

  protected async next(): Promise<void> {
    if (await this.practice.next()) return;
    this.overlay.notify('أتممت السورة');
    await this.navigation.closePlayer();
  }
}
