import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { DictionaryDialogBase } from '@shared/components/dictionary-editor/dictionary-dialog-base';
import { Currency, CurrencyDraft } from '../../../data/security-dictionaries.model';
import { SecurityDictionariesApi } from '../../../data/security-dictionaries.api';

/** Валюта: добавление и правка. Коды — по ISO 4217; літерний код у существующей валюты не меняется. */
@Component({
  selector: 'tp-currency-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>{{ isEdit ? 'Зміна' : 'Нове значення' }} · Валюта</h2>

    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="tp-form-stack">
        <mat-form-field>
          <mat-label>Літерний код</mat-label>
          <input matInput formControlName="code" maxlength="3" autocomplete="off" />
          <mat-hint>{{ isEdit ? 'Код не змінюється' : 'ISO 4217: UAH, USD' }}</mat-hint>
          @if (form.controls.code.hasError('required')) {
            <mat-error>Вкажіть код валюти</mat-error>
          } @else if (form.controls.code.hasError('pattern')) {
            <mat-error>Три латинські літери</mat-error>
          }
        </mat-form-field>

        <mat-form-field>
          <mat-label>Цифровий код</mat-label>
          <input
            matInput
            formControlName="numericCode"
            maxlength="3"
            inputmode="numeric"
            autocomplete="off"
          />
          <mat-hint>ISO 4217: 980, 840</mat-hint>
          @if (form.controls.numericCode.hasError('required')) {
            <mat-error>Вкажіть цифровий код</mat-error>
          } @else if (form.controls.numericCode.hasError('pattern')) {
            <mat-error>Три цифри</mat-error>
          }
        </mat-form-field>

        <mat-form-field>
          <mat-label>Назва</mat-label>
          <input matInput formControlName="name" maxlength="250" autocomplete="off" />
          @if (form.controls.name.hasError('required')) {
            <mat-error>Вкажіть назву</mat-error>
          }
        </mat-form-field>

        <mat-form-field>
          <mat-label>Знаків після коми</mat-label>
          <input matInput type="number" formControlName="minorUnits" min="0" max="4" step="1" />
          <mat-hint>Так округлюється й показується сума угоди: 2 у гривні, 0 у єни</mat-hint>
          @if (form.controls.minorUnits.invalid) {
            <mat-error>Ціле число від 0 до 4</mat-error>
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
export class CurrencyDialog extends DictionaryDialogBase<Currency, CurrencyDraft> {
  protected readonly endpoint = inject(SecurityDictionariesApi).currencies;

  protected readonly form = inject(NonNullableFormBuilder).group({
    code: [
      { value: this.data.item?.code ?? '', disabled: this.isEdit },
      [Validators.required, Validators.pattern(/^[A-Za-z]{3}$/)],
    ],
    numericCode: [this.data.item?.numericCode ?? '', [Validators.required, Validators.pattern(/^\d{3}$/)]],
    name: [this.data.item?.name ?? '', [Validators.required, Validators.maxLength(250)]],
    minorUnits: [
      this.data.item?.minorUnits ?? 2,
      [Validators.required, Validators.min(0), Validators.max(4), Validators.pattern(/^\d+$/)],
    ],
  });

  protected save(): void {
    this.submit(this.form, () => {
      const value = this.form.getRawValue();
      return {
        code: value.code.trim().toUpperCase(),
        numericCode: value.numericCode.trim(),
        name: value.name.trim(),
        minorUnits: value.minorUnits,
      };
    });
  }
}
