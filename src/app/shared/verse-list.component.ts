import { Component, computed, effect, ElementRef, inject, input, output, signal, untracked } from '@angular/core';
import { ruleById } from '../core/data/rules';
import { formatNumber } from '../core/format';
import { I18nService } from '../core/i18n/i18n.service';
import { PlayerService } from '../core/player/player.service';
import { BASMALA, hasBasmala } from '../core/quran/quran.service';
import { SILENT_LETTER } from '../core/tajweed/tajweed-parser';
import { OverlayService } from '../core/ui/overlay.service';
import { TajweedTextComponent } from './tajweed-text.component';

/** Texte de la sourate en cours : verset récité surligné et suivi automatique. */
@Component({
  selector: 'app-verse-list',
  imports: [TajweedTextComponent],
  host: {
    role: 'group',
    '[attr.aria-label]': 't().surahText',
    tabindex: '0',
    '(click)': 'handleClick($event)',
    '(touchmove)': 'stopFollowing()',
    '(wheel)': 'stopFollowing()',
  },
  template: `
    @if (player.verses(); as verses) {
      @if (showBasmala()) { <div class="basmala" lang="ar">{{ basmala }}</div> }
      @for (verse of verses; track verse.number) {
        <div class="verse" lang="ar" [class.current]="verse.number === player.currentVerse()" [attr.data-verse]="verse.number"><app-tajweed-text [segments]="verse.segments" /><span class="number"> ﴿{{ arabicNumber(verse.number) }}﴾</span></div>
      }
    } @else if (player.textFailed()) {
      <div class="state"><p>{{ t().textFailed }}</p><button type="button" class="button secondary" (click)="player.retryText()">{{ t().retry }}</button></div>
    } @else {
      <div class="state"><p>{{ t().loadingText }}</p></div>
    }
  `,
  styles: `
    :host { display: block; overflow-y: auto; overscroll-behavior: contain; font-family: 'Amiri Quran', serif; line-height: 2.25; text-align: center; outline-offset: -3px; }
    .basmala, .verse { direction: rtl; }
    .verse { padding: 0 0.375rem; border-radius: 0.75rem; }
    .current { background: var(--highlight); }
    .basmala, .number { color: var(--muted); }
    .number { font-size: 0.7em; }
    .state { display: grid; gap: 0.75rem; justify-items: center; padding: 1.5rem 1rem; font-family: 'IBM Plex Sans Arabic', system-ui, sans-serif; font-size: 1rem; line-height: 1.6; }
  `,
})
export class VerseListComponent {
  protected readonly t = inject(I18nService).t;
  protected readonly player = inject(PlayerService);
  private readonly overlay = inject(OverlayService);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** En plein écran, toucher un mot ne doit pas ouvrir la règle. */
  readonly rulesEnabled = input(true);
  /** Touche en dehors d'un passage coloré. */
  readonly tapped = output<void>();

  readonly following = signal(true);
  protected readonly basmala = BASMALA;
  /** Les numéros de versets restent en arabe, comme dans le mushaf. */
  protected readonly arabicNumber = (value: number) => formatNumber(value, 'ar');
  protected readonly showBasmala = computed(() => hasBasmala(this.player.surahId()));

  constructor() {
    effect((onCleanup) => {
      const verses = this.player.verses();
      this.player.currentVerse();
      if (!verses || !untracked(this.following)) return;
      // Attend que le texte et le surlignage soient affichés.
      const frame = requestAnimationFrame(() => this.center());
      onCleanup(() => cancelAnimationFrame(frame));
    });
  }

  follow(): void {
    this.following.set(true);
    requestAnimationFrame(() => this.center());
  }

  protected stopFollowing(): void {
    this.following.set(false);
  }

  protected handleClick(event: Event): void {
    const target = event.target as HTMLElement;
    if (target.closest('button')) return;
    const ruleId = target.closest<HTMLElement>('[data-rule]')?.dataset['rule'];
    if (!this.rulesEnabled() || !ruleId) this.tapped.emit();
    else if (ruleId === SILENT_LETTER || !ruleById(ruleId)) this.overlay.notify(this.t().silentLetter);
    else this.overlay.open({ kind: 'rule', ruleId });
  }

  private center(): void {
    const verse = this.element.querySelector(`[data-verse="${this.player.currentVerse()}"]`);
    if (!verse) return;
    const target = verse.getBoundingClientRect();
    const box = this.element.getBoundingClientRect();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.element.scrollTo({
      // Un verset plus haut que l'écran s'affiche par son début.
      top: this.element.scrollTop + target.top - box.top - Math.max(12, box.height * 0.36 - target.height / 2),
      behavior: calm ? 'auto' : 'smooth',
    });
  }
}
