import { TestBed } from '@angular/core/testing';
import { MAT_DATE_LOCALE } from '@angular/material/core';

import { UkDateAdapter } from './uk-date-adapter';

describe('UkDateAdapter', () => {
  let adapter: UkDateAdapter;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [UkDateAdapter, { provide: MAT_DATE_LOCALE, useValue: 'uk-UA' }],
    });
    adapter = TestBed.inject(UkDateAdapter);
  });

  it('читает дату так, как её пишет бизнес', () => {
    const date = adapter.parse('31.12.2026');
    expect(date && [date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 11, 31]);
  });

  it('понимает день и месяц одной цифрой и пробелы вокруг', () => {
    const date = adapter.parse(' 1.2.2027 ');
    expect(date && [date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2027, 1, 1]);
  });

  it('несуществующую дату считает неверной, а не переносит на следующий месяц', () => {
    const date = adapter.parse('31.02.2026');
    expect(date).not.toBeNull();
    expect(adapter.isValid(date!)).toBe(false);
  });

  it('пустой ввод — не дата', () => {
    expect(adapter.parse('')).toBeNull();
  });
});
