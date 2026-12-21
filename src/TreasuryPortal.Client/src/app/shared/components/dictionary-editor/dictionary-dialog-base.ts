import { inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';

import { DictionaryEndpoint } from '@core/dictionaries/dictionary-endpoint';
import { DictionaryDraft, DictionaryEntry } from '@core/dictionaries/dictionary.model';
import { fieldError } from '../../utils/form-utils';
import { DictionaryDialogData } from './dictionary-editor-state';

/**
 * Общее у окон правки справочников: данные окна и сохранение. Форма у каждого справочника своя —
 * Signal Form со своей моделью и схемой проверок, а сохранять её отдаёт сюда:
 *
 *   export class CurrencyDialog extends DictionaryDialogBase<Currency, CurrencyDraft> {
 *     protected readonly endpoint = inject(SecurityDictionariesApi).currencies;
 *     private readonly model = signal({ code: this.data.item?.code ?? '', … });
 *     protected readonly form = form(this.model, p => { required(p.code, { message: '…' }); … }, {
 *       submission: { action: this.saveDraft(() => ({ code: this.model().code.trim(), … })) },
 *     });
 *   }
 *
 *   <form [formRoot]="form"> … <button type="submit" [disabled]="form().submitting()">
 *
 * Отправку ведёт сама форма: submit() помечает все поля тронутыми, с ошибками в полях до
 * сохранения не доходит, а пока ждёт ответа — submitting(). Окно закрывается только после
 * успешного ответа. Если база отказала (такой код уже есть, запись изменил другой), окно остаётся
 * открытым вместе с введённым, а текст ошибки показывает интерсептор.
 */
export abstract class DictionaryDialogBase<
  T extends DictionaryEntry,
  TDraft extends DictionaryDraft,
  TData extends DictionaryDialogData<T> = DictionaryDialogData<T>,
> {
  protected readonly data = inject<TData>(MAT_DIALOG_DATA);
  protected readonly dialogRef = inject<MatDialogRef<unknown, boolean>>(MatDialogRef);

  /** Правка, а не добавление: код в форме заблокирован. */
  protected readonly isEdit = !!this.data.item;

  /** Текст ошибки поля для <mat-error>. */
  protected readonly fieldError = fieldError;

  protected abstract readonly endpoint: DictionaryEndpoint<T, TDraft>;

  /**
   * Сохранение — action отправки формы. Черновик собирается из модели формы уже после проверок;
   * версия записи подставляется сама.
   */
  protected saveDraft(draft: () => Omit<TDraft, 'version'>): () => Promise<void> {
    return async () => {
      const item = { ...draft(), version: this.data.item?.version ?? null } as TDraft;
      try {
        await firstValueFrom(this.endpoint.save(this.data.item, item));
        this.dialogRef.close(true);
      } catch {
        // Текст ошибки уже показал интерсептор; окно остаётся открытым вместе с введённым
      }
    };
  }

  protected cancel(): void {
    this.dialogRef.close(false);
  }
}
