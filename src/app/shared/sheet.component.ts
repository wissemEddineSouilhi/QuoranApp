import { Component, computed, effect, ElementRef, inject, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { COLOR_LEGEND, ruleById } from '../core/data/rules';
import { surahById, SURAHS } from '../core/data/surahs';
import { LibraryService } from '../core/ui/library.service';
import { PlayerService } from '../core/player/player.service';
import { DownloadsService } from '../core/storage/downloads.service';
import { SettingsService } from '../core/storage/settings.service';
import { OverlayService } from '../core/ui/overlay.service';
import { CoverComponent } from './cover.component';
import { IconComponent } from './icon.component';
import { ArabicNumberPipe, ArabicTimePipe, ArabicVersesPipe } from './pipes';

@Component({
  selector: 'app-sheet',
  imports: [CoverComponent, IconComponent, ArabicNumberPipe, ArabicTimePipe, ArabicVersesPipe],
  template: `
    <dialog #dialog aria-labelledby="sheet-title" (close)="overlay.close()" (click)="closeFromBackdrop($event)">
      <div class="content">
        @if (overlay.sheet(); as sheet) {
          <header class="row">
            @switch (sheet.kind) {
              @case ('surah') {
                <app-cover [surahId]="sheet.surahId" />
                <div class="grow"><h2 id="sheet-title">{{ surah(sheet.surahId).name }}</h2><p class="muted">{{ surah(sheet.surahId).verseCount | arVerses }} · {{ surah(sheet.surahId).duration | arTime }}</p></div>
              }
              @case ('legend') { <h2 id="sheet-title" class="grow">ألوان التجويد</h2> }
              @case ('add-to-queue') { <h2 id="sheet-title" class="grow">أضف سورة</h2> }
              @case ('confirm') { <h2 id="sheet-title" class="grow">{{ sheet.title }}</h2> }
              @case ('rule') { <span class="dot {{ rule(sheet.ruleId)?.color ?? '' }}"></span><h2 id="sheet-title" class="grow">{{ rule(sheet.ruleId)?.title }}</h2> }
            }
            <button type="button" class="icon-button" aria-label="إغلاق" (click)="overlay.close()"><app-icon name="x" /></button>
          </header>

          @switch (sheet.kind) {
            @case ('surah') {
              @if (!player.queue().includes(sheet.surahId)) {
                <button type="button" class="list-row" (click)="addToQueue(sheet.surahId)"><app-icon name="playlist-add" />أضف إلى قائمة الاستماع</button>
              }
              @if (downloads.isSaved(sheet.surahId)) {
                <button type="button" class="list-row" (click)="library.confirmDelete(sheet.surahId)"><app-icon name="trash" />حذف التنزيل</button>
              } @else if (downloads.active()?.surahId === sheet.surahId) {
                <button type="button" class="list-row" (click)="cancelDownload()"><app-icon name="x" />إلغاء التنزيل</button>
              } @else {
                <button type="button" class="list-row" (click)="download(sheet.surahId)"><app-icon name="download" />تنزيل للاستماع دون إنترنت<span class="muted size">{{ library.size(sheet.surahId) }}</span></button>
              }
            }
            @case ('legend') {
              @for (item of legend; track item.color) { <p class="row legend"><span class="dot {{ item.color }}"></span>{{ item.label }}</p> }
            }
            @case ('add-to-queue') {
              @for (item of available(); track item.id) {
                <button type="button" class="list-row" (click)="addToQueue(item.id)"><span class="muted number">{{ item.id | arNumber }}</span>{{ item.name }}</button>
              }
            }
            @case ('rule') {
              <p class="text">{{ rule(sheet.ruleId)?.description }}</p>
              @if (settings.mode() === 'tajweed') {
                <button type="button" class="button primary" (click)="openRule(sheet.ruleId)">افتح شرح الحكم</button>
              }
            }
            @case ('confirm') {
              <p class="text">{{ sheet.message }}</p>
              <button type="button" class="button danger" (click)="overlay.close(); sheet.run()">{{ sheet.action }}</button>
              <button type="button" class="button" (click)="overlay.close()">إلغاء</button>
            }
          }
        }
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: 100%; max-width: 34rem; max-height: 80%; margin: auto auto 0; padding: 0; border: 0;
      border-radius: 1.5rem 1.5rem 0 0; background: var(--ground); color: var(--ink); overflow-y: auto; overscroll-behavior: contain;
    }
    dialog::backdrop { background: #0009; }
    .content { padding: 1.25rem 1.125rem calc(1.25rem + var(--safe-bottom)); }
    header { margin-bottom: 0.625rem; }
    h2 { font-size: 1.25rem; font-weight: 600; }
    .text { margin: 0.25rem 0 1rem; }
    .legend { padding: 0.5rem 0; }
    .number { width: 1.75rem; }
    .size { margin-inline-start: auto; }
  `,
})
export class SheetComponent {
  protected readonly overlay = inject(OverlayService);
  protected readonly player = inject(PlayerService);
  protected readonly downloads = inject(DownloadsService);
  protected readonly settings = inject(SettingsService);
  protected readonly library = inject(LibraryService);
  private readonly router = inject(Router);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly legend = COLOR_LEGEND;
  protected readonly surah = surahById;
  protected readonly rule = ruleById;
  protected readonly available = computed(() => SURAHS.filter((surah) => !this.player.queue().includes(surah.id)));

  constructor() {
    effect(() => {
      const dialog = this.dialog().nativeElement;
      if (this.overlay.sheet()) {
        if (!dialog.open) dialog.showModal();
        dialog.scrollTop = 0;
      } else if (dialog.open) {
        dialog.close();
      }
    });
  }

  protected closeFromBackdrop(event: Event): void {
    if (event.target === this.dialog().nativeElement) this.overlay.close();
  }

  protected addToQueue(surahId: number): void {
    this.overlay.close();
    this.player.addToQueue(surahId);
    this.overlay.notify('أُضيفت إلى قائمة الاستماع');
  }

  protected download(surahId: number): void {
    this.overlay.close();
    void this.library.download(surahId);
  }

  protected cancelDownload(): void {
    this.overlay.close();
    this.downloads.cancel();
  }

  protected openRule(ruleId: string): void {
    this.overlay.close();
    void this.router.navigate(['/rules', ruleId]);
  }
}
