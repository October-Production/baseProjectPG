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
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { DictionaryDialogBase } from '@shared/components/dictionary-editor/dictionary-dialog-base';
import { SecurityDealType, SecurityDealTypeDraft } from '../../../data/security-dictionaries.model';
import { SecurityDictionariesApi } from '../../../data/security-dictionaries.api';

const SETTLEMENT_DAYS_ERROR = 'Ціле число від 0 до 30';

/** Тип угоди: добавление и правка. Флаги здесь — то, чем тип управляет окном новой угоди. */
@Component({
  selector: 'tp-deal-type-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormField,
    FormRoot,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ isEdit ? 'Зміна' : 'Нове значення' }} · Тип угоди</h2>

    <form [formRoot]="form">
      <mat-dialog-content class="tp-form-stack">
        <mat-form-field>
          <mat-label>Код</mat-label>
          <input matInput [formField]="form.code" autocomplete="off" />
          @if (isEdit) {
            <mat-hint>Код не змінюється</mat-hint>
          }
          <mat-error>{{ fieldError(form.code) }}</mat-error>
        </mat-form-field>

        <mat-form-field>
          <mat-label>Назва</mat-label>
          <input matInput [formField]="form.name" autocomplete="off" />
          <mat-error>{{ fieldError(form.name) }}</mat-error>
        </mat-form-field>

        <mat-form-field>
          <mat-label>Строк розрахунків, днів</mat-label>
          <input matInput type="number" [formField]="form.settlementDays" step="1" />
          <mat-hint>T+N: нова угода підставить дату розрахунків = дата угоди + N</mat-hint>
          <mat-error>{{ fieldError(form.settlementDays) }}</mat-error>
        </mat-form-field>

        <mat-checkbox [formField]="form.requiresCounterparty">Потрібен контрагент</mat-checkbox>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button matButton type="button" [disabled]="form().submitting()" (click)="cancel()">Скасувати</button>
        <button matButton="filled" type="submit" [disabled]="form().submitting()">Зберегти</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class DealTypeDialog extends DictionaryDialogBase<SecurityDealType, SecurityDealTypeDraft> {
  protected readonly endpoint = inject(SecurityDictionariesApi).dealTypes;

  private readonly model = signal({
    code: this.data.item?.code ?? '',
    name: this.data.item?.name ?? '',
    // null — поле очистили: его ловит required
    settlementDays: (this.data.item?.settlementDays ?? 0) as number | null,
    requiresCounterparty: this.data.item?.requiresCounterparty ?? true,
  });

  protected readonly form = form(
    this.model,
    p => {
      disabled(p.code, () => this.isEdit);
      required(p.code, { message: 'Вкажіть код' });
      maxLength(p.code, 20);
      pattern(p.code, /^[A-Za-z0-9_]{1,20}$/, { message: 'Латинські літери, цифри або _' });

      required(p.name, { message: 'Вкажіть назву' });
      maxLength(p.name, 250);

      required(p.settlementDays, { message: SETTLEMENT_DAYS_ERROR });
      min(p.settlementDays, 0, { message: SETTLEMENT_DAYS_ERROR });
      max(p.settlementDays, 30, { message: SETTLEMENT_DAYS_ERROR });
      validate(p.settlementDays, ({ value }) => {
        const days = value();
        return days == null || Number.isInteger(days)
          ? undefined
          : { kind: 'integer', message: SETTLEMENT_DAYS_ERROR };
      });
    },
    {
      submission: {
        action: this.saveDraft(() => {
          const value = this.model();
          return {
            code: value.code.trim().toUpperCase(),
            name: value.name.trim(),
            settlementDays: value.settlementDays!,
            requiresCounterparty: value.requiresCounterparty,
          };
        }),
      },
    },
  );
}
