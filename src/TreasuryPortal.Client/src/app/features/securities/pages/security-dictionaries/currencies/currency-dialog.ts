import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  FormField,
  FormRoot,
  disabled,
  form,
  max,
  maxLength,
  min,
  pattern,
  required,
  validate,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { DictionaryDialogBase } from '@shared/components/dictionary-editor/dictionary-dialog-base';
import { Currency, CurrencyDraft } from '../../../data/security-dictionaries.model';
import { SecurityDictionariesApi } from '../../../data/security-dictionaries.api';

const MINOR_UNITS_ERROR = 'Ціле число від 0 до 4';

/** Валюта: добавление и правка. Коды — по ISO 4217; літерний код у существующей валюты не меняется. */
@Component({
  selector: 'tp-currency-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormField, FormRoot, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>{{ isEdit ? 'Зміна' : 'Нове значення' }} · Валюта</h2>

    <form [formRoot]="form">
      <mat-dialog-content class="tp-form-stack">
        <mat-form-field>
          <mat-label>Літерний код</mat-label>
          <input matInput [formField]="form.code" autocomplete="off" />
          <mat-hint>{{ isEdit ? 'Код не змінюється' : 'ISO 4217: UAH, USD' }}</mat-hint>
          <mat-error>{{ fieldError(form.code) }}</mat-error>
        </mat-form-field>

        <mat-form-field>
          <mat-label>Цифровий код</mat-label>
          <input matInput [formField]="form.numericCode" inputmode="numeric" autocomplete="off" />
          <mat-hint>ISO 4217: 980, 840</mat-hint>
          <mat-error>{{ fieldError(form.numericCode) }}</mat-error>
        </mat-form-field>

        <mat-form-field>
          <mat-label>Назва</mat-label>
          <input matInput [formField]="form.name" autocomplete="off" />
          <mat-error>{{ fieldError(form.name) }}</mat-error>
        </mat-form-field>

        <mat-form-field>
          <mat-label>Знаків після коми</mat-label>
          <input matInput type="number" [formField]="form.minorUnits" step="1" />
          <mat-hint>Так округлюється й показується сума угоди: 2 у гривні, 0 у єни</mat-hint>
          <mat-error>{{ fieldError(form.minorUnits) }}</mat-error>
        </mat-form-field>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button matButton type="button" [disabled]="form().submitting()" (click)="cancel()">Скасувати</button>
        <button matButton="filled" type="submit" [disabled]="form().submitting()">Зберегти</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class CurrencyDialog extends DictionaryDialogBase<Currency, CurrencyDraft> {
  protected readonly endpoint = inject(SecurityDictionariesApi).currencies;

  private readonly model = signal({
    code: this.data.item?.code ?? '',
    numericCode: this.data.item?.numericCode ?? '',
    name: this.data.item?.name ?? '',
    // null — поле очистили: его ловит required
    minorUnits: (this.data.item?.minorUnits ?? 2) as number | null,
  });

  protected readonly form = form(
    this.model,
    p => {
      disabled(p.code, () => this.isEdit);
      required(p.code, { message: 'Вкажіть код валюти' });
      maxLength(p.code, 3);
      pattern(p.code, /^[A-Za-z]{3}$/, { message: 'Три латинські літери' });

      required(p.numericCode, { message: 'Вкажіть цифровий код' });
      maxLength(p.numericCode, 3);
      pattern(p.numericCode, /^\d{3}$/, { message: 'Три цифри' });

      required(p.name, { message: 'Вкажіть назву' });
      maxLength(p.name, 250);

      required(p.minorUnits, { message: MINOR_UNITS_ERROR });
      min(p.minorUnits, 0, { message: MINOR_UNITS_ERROR });
      max(p.minorUnits, 4, { message: MINOR_UNITS_ERROR });
      validate(p.minorUnits, ({ value }) => {
        const units = value();
        return units == null || Number.isInteger(units)
          ? undefined
          : { kind: 'integer', message: MINOR_UNITS_ERROR };
      });
    },
    {
      submission: {
        action: this.saveDraft(() => {
          const value = this.model();
          return {
            code: value.code.trim().toUpperCase(),
            numericCode: value.numericCode.trim(),
            name: value.name.trim(),
            minorUnits: value.minorUnits!,
          };
        }),
      },
    },
  );
}
