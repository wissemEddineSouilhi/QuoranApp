import { TestBed } from '@angular/core/testing';
import { SURAHS } from '../data/surahs';
import { ReadingService } from './reading.service';

describe('ReadingService', () => {
  let reading: ReadingService;

  beforeEach(() => {
    localStorage.clear();
    reading = TestBed.inject(ReadingService);
  });

  it('retient la place dans chaque sourate, sans déplacer le marque-page', () => {
    reading.toggleMark(2, 25);
    reading.savePlace(2, 60);
    reading.savePlace(18, 10);
    expect(reading.mark()).toEqual({ surahId: 2, verse: 25 });
    expect(reading.place(2)).toBe(60);
    expect(reading.lastPlace()).toEqual({ surahId: 18, verse: 10 });
  });

  it('n’a qu’un marque-page, que l’on enlève en le touchant de nouveau', () => {
    expect(reading.toggleMark(2, 25)).toBe(true);
    expect(reading.toggleMark(3, 7)).toBe(true);
    expect(reading.mark()).toEqual({ surahId: 3, verse: 7 });
    expect(reading.toggleMark(3, 7)).toBe(false);
    expect(reading.mark()).toBeNull();
  });

  it('ne montre pas deux fois le même endroit', () => {
    reading.savePlace(2, 25);
    reading.toggleMark(2, 25);
    expect(reading.lastPlace()).toBeNull();
  });

  it('compte les sourates lues et celles en cours', () => {
    expect(reading.percent()).toBe(0);
    reading.savePlace(2, 1);
    expect(reading.versesRead()).toBe(0);
    reading.savePlace(2, 40);
    reading.finish(1);
    expect(reading.versesRead()).toBe(47);
    expect(reading.percent()).toBe(1);
    reading.unfinish(1);
    expect(reading.versesRead()).toBe(40);
  });

  it('termine une sourate, puis tout le Coran', () => {
    reading.savePlace(2, 200);
    reading.toggleMark(2, 200);
    for (const { id } of SURAHS) reading.finish(id);
    expect(reading.mark()).toBeNull();
    expect(reading.lastPlace()).toBeNull();
    expect(reading.complete()).toBe(true);
    expect(reading.percent()).toBe(100);
    reading.startAgain();
    expect(reading.khatmas()).toBe(1);
    expect(reading.percent()).toBe(0);
  });
});
