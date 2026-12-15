import { MatDatepickerIntl } from '@angular/material/datepicker';

/**
 * Подписи выбора даты по-украински. Их видно в подсказках кнопок календаря и слышно в экранном
 * чтении; по умолчанию Material отдаёт их по-английски («Open calendar»).
 */
export function ukrainianDatepickerIntl(): MatDatepickerIntl {
  const intl = new MatDatepickerIntl();

  intl.calendarLabel = 'Календар';
  intl.openCalendarLabel = 'Відкрити календар';
  intl.closeCalendarLabel = 'Закрити календар';
  intl.prevMonthLabel = 'Попередній місяць';
  intl.nextMonthLabel = 'Наступний місяць';
  intl.prevYearLabel = 'Попередній рік';
  intl.nextYearLabel = 'Наступний рік';
  intl.prevMultiYearLabel = 'Попередні 24 роки';
  intl.nextMultiYearLabel = 'Наступні 24 роки';
  intl.switchToMonthViewLabel = 'Обрати дату';
  intl.switchToMultiYearViewLabel = 'Обрати місяць і рік';
  intl.startDateLabel = 'Дата початку';
  intl.endDateLabel = 'Дата закінчення';

  return intl;
}
