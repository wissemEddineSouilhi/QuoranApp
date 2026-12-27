import { Component, computed, inject, OnDestroy } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { SamplePlayer } from '../../core/player/sample-player.service';
import { Recording, RecordingsService } from '../../core/storage/recordings.service';
import { SettingsService } from '../../core/storage/settings.service';
import { NavigationService } from '../../core/ui/navigation.service';
import { OverlayService } from '../../core/ui/overlay.service';
import { IconComponent } from '../../shared/icon.component';
import { LocalTimePipe } from '../../shared/pipes';

@Component({
  selector: 'app-records',
  imports: [IconComponent, LocalTimePipe],
  template: `
    <main class="page">
      <h1>{{ t().tabRecords }}</h1>
      @for (day of days(); track day.name) {
        <h2 class="section-title">{{ day.name }}</h2>
        @for (recording of day.recordings; track recording.id) {
          <div class="item">
            <button type="button" class="icon-button primary" [attr.aria-label]="samples.isActive('recording', recording.id) ? t().stop : t().playRecording" (click)="play(recording)"><app-icon [name]="samples.isActive('recording', recording.id) ? 'player-stop' : 'player-play'" /></button>
            <div class="grow title"><b>{{ title(recording) }}</b><p class="muted">{{ exercise(recording) }} · {{ recording.duration | localTime }}</p></div>
            @if (recording.passages.length) { <button type="button" class="icon-button" [class.primary]="samples.isActive('comparison', recording.id)" [attr.aria-label]="samples.isActive('comparison', recording.id) ? t().stopComparison : t().compareWithReciter" (click)="compare(recording)"><app-icon [name]="samples.isActive('comparison', recording.id) ? 'player-stop' : 'arrows-left-right'" /></button> }
            <button type="button" class="icon-button" [attr.aria-label]="t().deleteRecording" (click)="confirmDelete(recording)"><app-icon name="trash" /></button>
          </div>
        }
      } @empty {
        <p class="muted empty">{{ t().noRecordings }}</p>
        @if (settings.mode() === 'tajweed') { <button type="button" class="button primary" (click)="navigation.openPlayer()">{{ t().startPractice }}</button> }
      }
    </main>
  `,
  styles: `
    .item { display: flex; align-items: center; gap: 0.25rem; min-height: 4.25rem; border-bottom: 1px solid var(--line); }
    .title { padding-inline-start: 0.5rem; }
    .title b { font-size: 1.0625rem; }
    .empty { padding: 2.5rem 0; text-align: center; }
  `,
})
export class RecordsComponent implements OnDestroy {
  protected readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly samples = inject(SamplePlayer);
  protected readonly navigation = inject(NavigationService);
  protected readonly settings = inject(SettingsService);
  private readonly recordings = inject(RecordingsService);
  private readonly overlay = inject(OverlayService);

  protected readonly days = computed(() => {
    const days: { name: string; recordings: Recording[] }[] = [];
    for (const recording of this.recordings.all()) {
      const name = this.i18n.day(recording.createdAt);
      if (days.at(-1)?.name !== name) days.push({ name, recordings: [] });
      days.at(-1)!.recordings.push(recording);
    }
    return days;
  });

  ngOnDestroy(): void {
    if (this.samples.isActive('recording') || this.samples.isActive('comparison')) void this.samples.stop();
  }

  protected exercise({ exercise }: Recording): string {
    return { verse: this.t().verseByVerse, shadowing: 'Shadowing', reading: this.t().reading }[exercise];
  }

  protected title(recording: Recording): string {
    const name = this.i18n.surahName(recording.surahId);
    return recording.verse === null ? name : this.t().recordingTitle(name, this.i18n.number(recording.verse));
  }

  protected play(recording: Recording): void {
    if (this.samples.isActive('recording', recording.id)) void this.samples.stop();
    else void this.samples.playRecording(recording);
  }

  protected compare(recording: Recording): void {
    if (this.samples.isActive('comparison', recording.id)) void this.samples.stop();
    else void this.samples.compare(recording);
  }

  protected confirmDelete(recording: Recording): void {
    this.overlay.open({
      kind: 'confirm',
      title: this.t().deleteRecordingTitle,
      message: this.t().deleteRecordingMessage(this.title(recording)),
      action: this.t().deleteRecording,
      run: () => {
        void this.samples.stop();
        void this.recordings.delete(recording.id);
      },
    });
  }
}
