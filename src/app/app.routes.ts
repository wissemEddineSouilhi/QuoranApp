import { Routes } from '@angular/router';
import { HomeComponent } from './features/home/home.component';
import { PlayerComponent } from './features/player/player.component';
import { PracticeComponent } from './features/practice/practice.component';
import { QueueComponent } from './features/queue/queue.component';
import { ReadComponent } from './features/read/read.component';
import { ReaderComponent } from './features/reader/reader.component';
import { RecordsComponent } from './features/records/records.component';
import { RuleComponent } from './features/rules/rule.component';
import { RulesComponent } from './features/rules/rules.component';
import { SettingsComponent } from './features/settings/settings.component';

export const routes: Routes = [
  { path: 'home', component: HomeComponent },
  { path: 'queue', component: QueueComponent },
  { path: 'rules', component: RulesComponent },
  { path: 'rules/:id', component: RuleComponent },
  { path: 'records', component: RecordsComponent },
  { path: 'settings', component: SettingsComponent },
  { path: 'player', component: PlayerComponent },
  { path: 'reader', component: ReaderComponent },
  { path: 'read/:id', component: ReadComponent },
  { path: 'practice', component: PracticeComponent },
  { path: '**', redirectTo: 'home' },
];
