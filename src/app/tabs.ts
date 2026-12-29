import { Messages } from './core/i18n/messages';
import { Mode } from './core/storage/settings.service';
import { IconName } from './shared/icons';

export interface Tab {
  path: string;
  icon: IconName;
  label: keyof Pick<Messages, 'tabHome' | 'tabQueue' | 'tabRules' | 'tabRecords' | 'tabSettings'>;
  /** Tous les modes si absent. */
  modes?: Mode[];
}

export const TABS: Tab[] = [
  { path: '/home', icon: 'book', label: 'tabHome' },
  { path: '/queue', icon: 'playlist', label: 'tabQueue', modes: ['listen', 'tajweed'] },
  { path: '/rules', icon: 'school', label: 'tabRules', modes: ['tajweed'] },
  { path: '/records', icon: 'microphone', label: 'tabRecords', modes: ['read', 'tajweed'] },
  { path: '/settings', icon: 'settings', label: 'tabSettings' },
];
