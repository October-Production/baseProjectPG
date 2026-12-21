import { ValidationError } from '@angular/forms/signals';

import { fieldError } from './form-utils';

/** Поле с готовым списком ошибок — как его видит fieldError. */
function field(...errors: ValidationError[]) {
  return () => ({ errors: () => errors });
}

describe('fieldError', () => {
  it('без ошибок — пустой текст', () => {
    expect(fieldError(field())).toBe('');
  });

  it('показывает текст из схемы формы', () => {
    expect(fieldError(field({ kind: 'required', message: 'Вкажіть код' }))).toBe('Вкажіть код');
  });

  it('текст схемы важнее проверки самого поля Material, которая идёт первой и без текста', () => {
    const errors = [{ kind: 'matDatepickerMin' }, { kind: 'minDate', message: 'Не раніше дати угоди' }];
    expect(fieldError(field(...errors))).toBe('Не раніше дати угоди');
  });

  it('неразобранное значение — раньше остального: «обязательно» тогда только запутает', () => {
    const errors = [{ kind: 'required', message: 'Вкажіть дату угоди' }, { kind: 'matDatepickerParse' }];
    expect(fieldError(field(...errors))).toBe('Дата у форматі ДД.ММ.РРРР');
  });

  it('ошибка без текста и без своего перевода — общий текст', () => {
    expect(fieldError(field({ kind: 'server' }))).toBe('Перевірте значення');
  });
});
