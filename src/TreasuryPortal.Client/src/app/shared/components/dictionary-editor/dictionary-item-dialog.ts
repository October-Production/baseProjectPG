import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { DictionariesApi } from '@core/dictionaries/dictionaries.api';
import { DictionaryItem, DictionaryName } from '@core/dictionaries/dictionary.model';
import { markAllTouched } from '@shared/utils/form-utils';

export interface DictionaryItemDialogData {
  blockPath: string;
  name: DictionaryName;
  /** «Валюта» — в заголовок окна. */
  itemTitle: string;
  /** Нет — добавление нового значения. */
  item?: DictionaryItem;
}

/**
 * Добавление и правка значения простого справочника. Сохраняет само и закрывается только после
 * успешного ответа: если база отказала (такой код уже есть), окно остаётся открытым вместе
 * с введённым, а текст ошибки показывает интерсептор.
 *
 * Код у существующего значения не меняется: по нему значение узнают в выгрузках и в соседних
 * системах. Ошибку в коде исправляют новым значением и деактивацией старого.
 */
@Component({
  selector: 'tp-dictionary-item-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>{{ data.item ? 'Зміна' : 'Нове значення' }} · {{ data.itemTitle }}</h2>

    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="fields">
        <mat-form-field>
          <mat-label>Код</mat-label>
          <input matInput formControlName="code" maxlength="50" autocomplete="off" />
          @if (data.item) {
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
        <button matButton type="button" [disabled]="saving()" (click)="dialogRef.close(false)">Скасувати</button>
        <button matButton="filled" type="submit" [disabled]="saving()">Зберегти</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .fields {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-top: 8px;
    }
  `,
})
export class DictionaryItemDialog {
  protected readonly data = inject<DictionaryItemDialogData>(MAT_DIALOG_DATA);
  protected readonly dialogRef = inject<MatDialogRef<DictionaryItemDialog, boolean>>(MatDialogRef);
  private readonly api = inject(DictionariesApi);

  protected readonly saving = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    code: [
      { value: this.data.item?.code ?? '', disabled: !!this.data.item },
      [Validators.required, Validators.maxLength(50)],
    ],
    name: [this.data.item?.name ?? '', [Validators.required, Validators.maxLength(250)]],
  });

  protected save(): void {
    if (this.form.invalid) {
      markAllTouched(this.form);
      return;
    }

    const { code, name } = this.form.getRawValue();
    this.saving.set(true);
    this.api
      .save(this.data.blockPath, this.data.name, {
        id: this.data.item?.id ?? null,
        code: code.trim(),
        name: name.trim(),
        version: this.data.item?.version ?? null,
      })
      .subscribe({
        next: () => this.dialogRef.close(true),
        // Текст ошибки уже показал интерсептор; окно остаётся открытым вместе с введённым
        error: () => this.saving.set(false),
      });
  }
}
