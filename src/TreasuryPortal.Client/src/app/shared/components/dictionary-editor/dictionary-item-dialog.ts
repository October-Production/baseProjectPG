import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, FormRoot, disabled, form, maxLength, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { DictionaryEndpoint } from '@core/dictionaries/dictionary-endpoint';
import { DictionaryItem, DictionaryItemDraft } from '@core/dictionaries/dictionary.model';
import { DictionaryDialogBase } from './dictionary-dialog-base';
import { DictionaryDialogData } from './dictionary-editor-state';

export interface DictionaryItemDialogData extends DictionaryDialogData<DictionaryItem> {
  /** Справочник, в который сохранять: окно общее для всех стандартных справочников. */
  endpoint: DictionaryEndpoint<DictionaryItem, DictionaryItemDraft>;
  /** Одно значение — в заголовок окна: «Тип цінного паперу». */
  itemTitle: string;
}

/**
 * Добавление и правка значения стандартного справочника — код и название.
 *
 * Код у существующего значения не меняется: по нему значение узнают в выгрузках и в соседних
 * системах. Ошибку в коде исправляют новым значением и деактивацией старого.
 */
@Component({
  selector: 'tp-dictionary-item-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormField, FormRoot, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>{{ isEdit ? 'Зміна' : 'Нове значення' }} · {{ data.itemTitle }}</h2>

    <form [formRoot]="form">
      <mat-dialog-content class="tp-form-stack">
        <mat-form-field>
          <mat-label>Код</mat-label>
          <input matInput [formField]="form.code" autocomplete="off" />
          @if (isEdit) {
            <mat-hint>Код не змінюється: виправляють новим значенням</mat-hint>
          }
          <mat-error>{{ fieldError(form.code) }}</mat-error>
        </mat-form-field>

        <mat-form-field>
          <mat-label>Назва</mat-label>
          <input matInput [formField]="form.name" autocomplete="off" />
          <mat-error>{{ fieldError(form.name) }}</mat-error>
        </mat-form-field>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button matButton type="button" [disabled]="form().submitting()" (click)="cancel()">Скасувати</button>
        <button matButton="filled" type="submit" [disabled]="form().submitting()">Зберегти</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class DictionaryItemDialog extends DictionaryDialogBase<
  DictionaryItem,
  DictionaryItemDraft,
  DictionaryItemDialogData
> {
  protected readonly endpoint = this.data.endpoint;

  private readonly model = signal({
    code: this.data.item?.code ?? '',
    name: this.data.item?.name ?? '',
  });

  protected readonly form = form(
    this.model,
    p => {
      disabled(p.code, () => this.isEdit);
      required(p.code, { message: 'Вкажіть код' });
      maxLength(p.code, 50);
      required(p.name, { message: 'Вкажіть назву' });
      maxLength(p.name, 250);
    },
    {
      submission: {
        action: this.saveDraft(() => ({
          code: this.model().code.trim(),
          name: this.model().name.trim(),
        })),
      },
    },
  );
}
