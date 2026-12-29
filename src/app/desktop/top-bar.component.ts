import { Location } from '@angular/common';
import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { I18nService } from '../core/i18n/i18n.service';
import { HomeState } from '../features/home/home-state.service';
import { IconComponent } from '../shared/icon.component';

/** Haut de la fenêtre : retour, accueil, recherche et réglages. Sert aussi à déplacer la fenêtre. */
@Component({
  selector: 'app-top-bar',
  imports: [RouterLink, RouterLinkActive, IconComponent],
  host: { '(document:keydown)': 'shortcut($event)' },
  template: `
    <button type="button" class="icon-button" [attr.aria-label]="t().back" [title]="t().back" (click)="location.back()"><app-icon name="chevron-right" class="directional" /></button>
    <div class="center">
      <a class="icon-button round" routerLink="/home" routerLinkActive="active" [attr.aria-label]="t().tabHome" [title]="t().tabHome"><app-icon name="home" /></a>
      <label class="search">
        <app-icon name="search" />
        <input #field type="search" autocomplete="off" spellcheck="false" [placeholder]="t().searchHint" [attr.aria-label]="t().searchLabel" [value]="state.query()" (input)="search()" />
        <kbd dir="ltr">Ctrl K</kbd>
      </label>
    </div>
    <a class="icon-button" routerLink="/settings" routerLinkActive="active" [attr.aria-label]="t().tabSettings" [title]="t().tabSettings"><app-icon name="settings" /></a>
  `,
  styles: `
    :host {
      display: flex; align-items: center; gap: 0.5rem; height: 3.75rem; -webkit-app-region: drag;
      /* Place des boutons Windows (réduire, agrandir, fermer). */
      padding-left: env(titlebar-area-x, 0px);
      padding-right: calc(100vw - env(titlebar-area-x, 0px) - env(titlebar-area-width, 100vw));
    }
    button, a, label { -webkit-app-region: no-drag; }
    a { color: inherit; }
    .icon-button:hover { background: var(--hover); }
    .active { color: var(--munfasil); }
    .center { display: flex; flex: 1; justify-content: center; gap: 0.5rem; }
    .round { background: var(--ground); }
    .search {
      display: flex; flex: 0 1 28rem; align-items: center; gap: 0.625rem; padding: 0 0.875rem;
      border: 1px solid var(--line); border-radius: 2rem; background: var(--ground);
    }
    .search:focus-within { outline: 2px solid var(--accent); }
    .search input { flex: 1; height: 2.625rem; border: 0; outline: none; background: none; user-select: text; }
    kbd { padding: 0 0.375rem; border: 1px solid var(--line); border-radius: 0.375rem; color: var(--muted); font: 0.75rem/1.6 inherit; white-space: nowrap; }
    .search:focus-within kbd { display: none; }
  `,
})
export class TopBarComponent {
  protected readonly t = inject(I18nService).t;
  protected readonly state = inject(HomeState);
  protected readonly location = inject(Location);
  private readonly router = inject(Router);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  protected search(): void {
    this.state.query.set(this.field().nativeElement.value);
    this.state.scrollTop = 0;
    if (this.router.url !== '/home') void this.router.navigateByUrl('/home');
  }

  protected shortcut(event: KeyboardEvent): void {
    if (event.ctrlKey && !event.altKey && event.code === 'KeyK') {
      event.preventDefault();
      this.field().nativeElement.select();
    }
  }
}
