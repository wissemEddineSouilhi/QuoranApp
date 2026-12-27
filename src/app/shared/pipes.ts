import { inject, Pipe, PipeTransform } from '@angular/core';
import { I18nService } from '../core/i18n/i18n.service';

// « pure: false » : le résultat change aussi quand la langue change.

@Pipe({ name: 'localNumber', pure: false })
export class LocalNumberPipe implements PipeTransform {
  private readonly i18n = inject(I18nService);

  transform(value: number): string {
    return this.i18n.number(value);
  }
}

@Pipe({ name: 'localTime', pure: false })
export class LocalTimePipe implements PipeTransform {
  private readonly i18n = inject(I18nService);

  transform(seconds: number): string {
    return this.i18n.time(seconds);
  }
}

@Pipe({ name: 'surahName', pure: false })
export class SurahNamePipe implements PipeTransform {
  private readonly i18n = inject(I18nService);

  transform(surahId: number): string {
    return this.i18n.surahName(surahId);
  }
}
