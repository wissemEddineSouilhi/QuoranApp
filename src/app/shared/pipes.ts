import { Pipe, PipeTransform } from '@angular/core';
import { arabicNumber, arabicTime, arabicVerseCount } from '../core/format';

@Pipe({ name: 'arNumber' })
export class ArabicNumberPipe implements PipeTransform {
  transform = arabicNumber;
}

@Pipe({ name: 'arTime' })
export class ArabicTimePipe implements PipeTransform {
  transform = arabicTime;
}

@Pipe({ name: 'arVerses' })
export class ArabicVersesPipe implements PipeTransform {
  transform = arabicVerseCount;
}
