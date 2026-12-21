import { ValidationError } from '@angular/forms/signals';

/** Поле Signal Forms, у которого можно спросить ошибки: form.code, form.price… */
type FieldWithErrors = () => { errors: () => readonly ValidationError[] };

/**
 * Тексты ошибок, у которых нет своего message. Свои тексты полям задаёт схема формы —
 * required(p.code, { message: 'Вкажіть код' }); здесь — ошибки не из схемы: значение, которое
 * не разобрал браузер, и проверки самих полей Material (выбор даты).
 */
const MESSAGES: Readonly<Record<string, string>> = {
  parse: 'Невірне значення',
  matDatepickerParse: 'Дата у форматі ДД.ММ.РРРР',
  matDatepickerMin: 'Дата раніше допустимої',
  matDatepickerMax: 'Дата пізніше допустимої',
};

/** «Значение не разобрано»: остальные проверки при этом видят пустое поле — говорим об этом. */
const PARSE_KINDS = new Set(['parse', 'matDatepickerParse']);

/**
 * Текст ошибки поля — для <mat-error>. Когда его показать, решает сам mat-form-field: поле
 * тронуто или форму пытались отправить (submit() помечает тронутыми все поля), — поэтому
 * при первом открытии окна красным не светится ничего.
 *
 *   <mat-error>{{ fieldError(form.code) }}</mat-error>
 *
 * Какую из ошибок показать: сначала — что значение не разобрано, затем — текст из схемы формы.
 * Проверки самих полей Material идут в errors() первыми и без текста, а обычно повторяют правило
 * схемы: minDate из схемы передаёт выбору даты min, и тот добавляет свою matDatepickerMin.
 */
export function fieldError(field: FieldWithErrors): string {
  const errors = field().errors();
  const error =
    errors.find(item => PARSE_KINDS.has(item.kind)) ?? errors.find(item => item.message) ?? errors.at(0);
  return error ? (error.message ?? MESSAGES[error.kind] ?? 'Перевірте значення') : '';
}
