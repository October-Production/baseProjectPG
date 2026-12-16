import { inject, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

import { DictionaryEndpoint } from '@core/dictionaries/dictionary-endpoint';
import { DictionaryDraft, DictionaryEntry } from '@core/dictionaries/dictionary.model';
import { markAllTouched } from '../../utils/form-utils';
import { DictionaryDialogData } from './dictionary-editor-state';

/**
 * Общее у окон правки справочников: данные окна, «зберігаю…» и сохранение. Форма и черновик
 * у каждого справочника свои — их описывает наследник:
 *
 *   export class CurrencyDialog extends DictionaryDialogBase<Currency, CurrencyDraft> {
 *     protected readonly endpoint = inject(SecurityDictionariesApi).currencies;
 *     protected readonly form = …;
 *     protected save(): void { this.submit(this.form, () => ({ … })); }
 *   }
 *
 * Окно закрывается только после успешного ответа. Если база отказала (такой код уже есть,
 * запись изменил другой), окно остаётся открытым вместе с введённым, а текст ошибки показывает
 * интерсептор.
 */
export abstract class DictionaryDialogBase<
  T extends DictionaryEntry,
  TDraft extends DictionaryDraft,
  TData extends DictionaryDialogData<T> = DictionaryDialogData<T>,
> {
  protected readonly data = inject<TData>(MAT_DIALOG_DATA);
  protected readonly dialogRef = inject<MatDialogRef<unknown, boolean>>(MatDialogRef);

  protected readonly saving = signal(false);

  /** Правка, а не добавление: код в форме заблокирован. */
  protected readonly isEdit = !!this.data.item;

  protected abstract readonly endpoint: DictionaryEndpoint<T, TDraft>;

  /** Черновик собирается, только если форма верна; версия записи подставляется сама. */
  protected submit(form: FormGroup, draft: () => Omit<TDraft, 'version'>): void {
    if (form.invalid) {
      markAllTouched(form);
      return;
    }

    this.saving.set(true);
    const item = { ...draft(), version: this.data.item?.version ?? null } as TDraft;
    this.endpoint.save(this.data.item, item).subscribe({
      next: () => this.dialogRef.close(true),
      // Текст ошибки уже показал интерсептор; окно остаётся открытым вместе с введённым
      error: () => this.saving.set(false),
    });
  }

  protected cancel(): void {
    this.dialogRef.close(false);
  }
}
