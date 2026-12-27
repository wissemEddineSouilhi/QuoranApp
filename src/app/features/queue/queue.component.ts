import { Component, computed, inject } from '@angular/core';
import { surahById } from '../../core/data/surahs';
import { I18nService } from '../../core/i18n/i18n.service';
import { PlayerService } from '../../core/player/player.service';
import { SettingsService } from '../../core/storage/settings.service';
import { NavigationService } from '../../core/ui/navigation.service';
import { OverlayService } from '../../core/ui/overlay.service';
import { CoverComponent } from '../../shared/cover.component';
import { IconComponent } from '../../shared/icon.component';
import { LocalNumberPipe, SurahNamePipe } from '../../shared/pipes';

@Component({
  selector: 'app-queue',
  imports: [CoverComponent, IconComponent, LocalNumberPipe, SurahNamePipe],
  template: `
    <main class="page">
      <h1>{{ t().queueTitle }}</h1>
      <p class="muted">{{ surahs().length ? t().queueOrder : t().queueEmpty(i18n.surahName(player.surahId())) }}</p>

      @for (surah of surahs(); track surah.id) {
        <div class="item">
          <button type="button" class="open" (click)="navigation.startQueue($index)">
            <span class="muted number">{{ $index + 1 | localNumber }}</span>
            <app-cover [surahId]="surah.id" />
            <b class="grow" [class.munfasil]="$index === player.queueIndex()">{{ surah.id | surahName }}</b>
          </button>
          <button type="button" class="icon-button" [attr.aria-label]="t().moveUp(i18n.surahName(surah.id))" [disabled]="$first" (click)="move($index, -1)"><app-icon name="chevron-up" /></button>
          <button type="button" class="icon-button" [attr.aria-label]="t().moveDown(i18n.surahName(surah.id))" [disabled]="$last" (click)="move($index, 1)"><app-icon name="chevron-down" /></button>
          <button type="button" class="icon-button" [attr.aria-label]="t().remove(i18n.surahName(surah.id))" (click)="remove(surah.id)"><app-icon name="x" /></button>
        </div>
      }

      <button type="button" class="button secondary add" (click)="overlay.open({ kind: 'add-to-queue' })"><app-icon name="plus" />{{ t().addSurah }}</button>

      @if (settings.shadowing()) {
        <label class="row option">
          <span class="grow"><b>{{ t().recordVoice }}</b><span class="muted">{{ t().recordVoiceHint }}</span></span>
          <input type="checkbox" role="switch" [checked]="settings.recordWithQueue()" (change)="settings.recordWithQueue.set(!settings.recordWithQueue())" />
        </label>
      }

      <button type="button" class="button primary" (click)="navigation.startQueue()">
        <app-icon [name]="recording() ? 'microphone' : 'player-play'" />{{ recording() ? t().startListeningAndRecording : t().startListening }}
      </button>
      @if (surahs().length) { <button type="button" class="button" (click)="player.setQueue([])">{{ t().useMushafOrder }}</button> }
    </main>
  `,
  styles: `
    .item { display: flex; align-items: center; min-height: 4rem; border-bottom: 1px solid var(--line); }
    .open { display: flex; flex: 1; align-items: center; gap: 0.625rem; min-height: 3.5rem; text-align: start; }
    .item .icon-button { width: 2.5rem; }
    .number { width: 1.25rem; }
    .add { margin: 0.875rem 0; }
    .option { margin: 0.5rem 0 1.125rem; }
    .option span span { display: block; }
    input { position: relative; flex: none; width: 3.25rem; height: 2rem; margin: 0; border-radius: 1rem; background: var(--muted); -webkit-appearance: none; appearance: none; }
    input::after { content: ''; position: absolute; top: 0.1875rem; inset-inline-start: 0.1875rem; width: 1.625rem; height: 1.625rem; border-radius: 50%; background: #fff; transition: inset-inline-start 0.15s; }
    input:checked { background: var(--ghunna); }
    input:checked::after { inset-inline-start: 1.4375rem; }
  `,
})
export class QueueComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly t = this.i18n.t;
  protected readonly player = inject(PlayerService);
  protected readonly settings = inject(SettingsService);
  protected readonly navigation = inject(NavigationService);
  protected readonly overlay = inject(OverlayService);

  protected readonly surahs = computed(() => this.player.queue().map(surahById));
  protected readonly recording = computed(() => this.settings.shadowing() && this.settings.recordWithQueue());

  protected move(index: number, delta: number): void {
    const ids = [...this.player.queue()];
    [ids[index], ids[index + delta]] = [ids[index + delta], ids[index]];
    this.player.setQueue(ids);
  }

  protected remove(surahId: number): void {
    this.player.setQueue(this.player.queue().filter((id) => id !== surahId));
  }
}
