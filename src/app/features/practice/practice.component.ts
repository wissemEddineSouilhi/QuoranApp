import { Component, computed, inject, OnDestroy } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { PlayerService } from '../../core/player/player.service';
import { PracticeService, PracticeStep } from '../../core/player/practice.service';
import { SamplePlayer } from '../../core/player/sample-player.service';
import { NavigationService } from '../../core/ui/navigation.service';
import { OverlayService } from '../../core/ui/overlay.service';
import { CoverComponent } from '../../shared/cover.component';
import { coverColor } from '../../shared/cover.service';
import { ExerciseSwitchComponent } from '../../shared/exercise-switch.component';
import { IconComponent } from '../../shared/icon.component';
import { SurahNamePipe } from '../../shared/pipes';
import { TajweedTextComponent } from '../../shared/tajweed-text.component';

const STATUS = {
  listen: 'statusListen',
  listening: 'statusListening',
  recite: 'statusRecite',
  review: 'statusReview',
} as const;
const STAGE: Record<PracticeStep, number> = { listen: 0, listening: 0, recite: 1, review: 2 };

@Component({
  selector: 'app-practice',
  imports: [CoverComponent, ExerciseSwitchComponent, IconComponent, SurahNamePipe, TajweedTextComponent],
  templateUrl: './practice.component.html',
  styleUrl: './practice.component.css',
  host: { '[style.background]': 'color()' },
})
export class PracticeComponent implements OnDestroy {
  protected readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly practice = inject(PracticeService);
  protected readonly player = inject(PlayerService);
  protected readonly samples = inject(SamplePlayer);
  protected readonly navigation = inject(NavigationService);
  protected readonly overlay = inject(OverlayService);

  protected readonly stage = computed(() => STAGE[this.practice.step()]);
  protected readonly status = computed(() =>
    this.practice.recording() ? this.t().statusRecording : this.t()[STATUS[this.practice.step()]],
  );
  protected readonly color = computed(() => coverColor(this.player.surahId()));
  protected readonly nextLabel = computed(() => {
    if (!this.practice.isLastVerse()) return this.t().nextVerse;
    const next = this.practice.nextSurahId();
    return next === null ? this.t().finishPractice : this.t().nextSurahNamed(this.i18n.surahName(next));
  });

  ngOnDestroy(): void {
    void this.practice.leave();
  }

  protected async next(): Promise<void> {
    if (await this.practice.next()) return;
    this.overlay.notify(this.t().surahCompleted);
    await this.navigation.closePlayer();
  }
}
