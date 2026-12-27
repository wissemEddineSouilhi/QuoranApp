import { inject, Injectable } from '@angular/core';
import { surahById } from '../data/surahs';
import { I18nService } from '../i18n/i18n.service';
import { RECITER } from '../reciter';
import { DownloadsService } from '../storage/downloads.service';
import { OverlayService } from './overlay.service';

/** Téléchargement et suppression, avec les messages et confirmations à l'écran. */
@Injectable({ providedIn: 'root' })
export class LibraryService {
  private readonly downloads = inject(DownloadsService);
  private readonly overlay = inject(OverlayService);
  private readonly i18n = inject(I18nService);

  size(surahId: number): string {
    return this.i18n.size(surahById(surahId).duration * RECITER.bytesPerSecond);
  }

  async download(surahId: number): Promise<void> {
    if (this.downloads.active()) return this.overlay.notify(this.i18n.t().waitForDownload);
    if (!navigator.onLine) return this.overlay.notify(this.i18n.t().downloadNeedsInternet);
    try {
      const done = await this.downloads.download(surahId);
      this.overlay.notify(done ? this.i18n.t().downloadDone(this.i18n.surahName(surahId)) : this.i18n.t().downloadCancelled);
    } catch (error) {
      console.error(error);
      this.overlay.notify(this.i18n.t().downloadFailed);
    }
  }

  confirmDelete(surahId: number): void {
    const t = this.i18n.t();
    this.overlay.open({
      kind: 'confirm',
      title: t.deleteDownloadTitle(this.i18n.surahName(surahId)),
      message: t.deleteDownloadMessage,
      action: t.deleteDownload,
      run: () => void this.downloads.delete(surahId),
    });
  }
}
