import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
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
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>{{ isEdit ? 'Зміна' : 'Нове значення' }} · {{ data.itemTitle }}</h2>

    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="tp-form-stack">
        <mat-form-field>
          <mat-label>Код</mat-label>
          <input matInput formControlName="code" maxlength="50" autocomplete="off" />
          @if (isEdit) {
            <mat-hint>Код не змінюється: виправляють новим значенням</mat-hint>
          }
          @if (form.controls.code.hasError('required')) {
            <mat-error>Вкажіть код</mat-error>
          }
        </mat-form-field>

        <mat-form-field>
          <mat-label>Назва</mat-label>
          <input matInput formControlName="name" maxlength="250" autocomplete="off" />
          @if (form.controls.name.hasError('required')) {
            <mat-error>Вкажіть назву</mat-error>
          }
        </mat-form-field>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button matButton type="button" [disabled]="saving()" (click)="cancel()">Скасувати</button>
        <button matButton="filled" type="submit" [disabled]="saving()">Зберегти</button>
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

  protected readonly form = inject(NonNullableFormBuilder).group({
    code: [
      { value: this.data.item?.code ?? '', disabled: this.isEdit },
      [Validators.required, Validators.maxLength(50)],
    ],
    name: [this.data.item?.name ?? '', [Validators.required, Validators.maxLength(250)]],
  });

  protected save(): void {
    this.submit(this.form, () => {
      const value = this.form.getRawValue();
      return { code: value.code.trim(), name: value.name.trim() };
    });
  }
}
