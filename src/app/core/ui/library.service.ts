import { inject, Injectable } from '@angular/core';
import { surahById } from '../data/surahs';
import { arabicSize } from '../format';
import { RECITER } from '../reciter';
import { DownloadsService } from '../storage/downloads.service';
import { OverlayService } from './overlay.service';

/** Téléchargement et suppression, avec les messages et confirmations à l'écran. */
@Injectable({ providedIn: 'root' })
export class LibraryService {
  private readonly downloads = inject(DownloadsService);
  private readonly overlay = inject(OverlayService);

  size(surahId: number): string {
    return arabicSize(surahById(surahId).duration * RECITER.bytesPerSecond);
  }

  async download(surahId: number): Promise<void> {
    if (this.downloads.active()) return this.overlay.notify('انتظر انتهاء التنزيل الحالي');
    if (!navigator.onLine) return this.overlay.notify('يحتاج التنزيل إلى الاتصال بالإنترنت');
    try {
      const done = await this.downloads.download(surahId);
      this.overlay.notify(done ? `حُفظت سورة ${surahById(surahId).name}` : 'أُلغي التنزيل');
    } catch (error) {
      console.error(error);
      this.overlay.notify('تعذّر التنزيل. تحقق من الاتصال والمساحة المتاحة.');
    }
  }

  confirmDelete(surahId: number): void {
    this.overlay.open({
      kind: 'confirm',
      title: `حذف تنزيل سورة ${surahById(surahId).name}؟`,
      message: 'ستحتاج إلى الإنترنت للاستماع إليها.',
      action: 'حذف التنزيل',
      run: () => void this.downloads.delete(surahId),
    });
  }
}
