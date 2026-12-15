import { Injectable } from '@angular/core';
import { NativeDateAdapter } from '@angular/material/core';

const DOTTED_DATE = /^\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*$/;

/**
 * Выбор даты понимает ввод с клавиатуры так, как дату пишет бизнес: 31.12.2026.
 *
 * Стандартный NativeDateAdapter разбирает текст через Date.parse, а тот «31.12.2026» не читает:
 * дату, набранную руками, поле считало бы ошибкой, и выручал бы только календарь. Всё остальное
 * (показ, календарь, локаль uk-UA) остаётся от NativeDateAdapter.
 */
@Injectable()
export class UkDateAdapter extends NativeDateAdapter {
  override parse(value: unknown, parseFormat?: unknown): Date | null {
    if (typeof value === 'string') {
      const match = DOTTED_DATE.exec(value);
      if (match) {
        const [, day, month, year] = match.map(Number);
        const date = new Date(year, month - 1, day);
        // 31.02.2026 Date превратил бы в 3 марта — такую дату считаем неверной
        return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
          ? date
          : this.invalid();
      }
    }
    return super.parse(value, parseFormat);
  }
}
