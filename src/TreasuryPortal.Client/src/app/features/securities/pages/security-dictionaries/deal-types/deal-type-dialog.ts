import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { DictionaryDialogBase } from '@shared/components/dictionary-editor/dictionary-dialog-base';
import { SecurityDealType, SecurityDealTypeDraft } from '../../../data/security-dictionaries.model';
import { SecurityDictionariesApi } from '../../../data/security-dictionaries.api';

/** Тип угоди: добавление и правка. Флаги здесь — то, чем тип управляет окном новой угоди. */
@Component({
  selector: 'tp-deal-type-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ isEdit ? 'Зміна' : 'Нове значення' }} · Тип угоди</h2>

    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="tp-form-stack">
        <mat-form-field>
          <mat-label>Код</mat-label>
          <input matInput formControlName="code" maxlength="20" autocomplete="off" />
          @if (isEdit) {
            <mat-hint>Код не змінюється</mat-hint>
          }
          @if (form.controls.code.hasError('required')) {
            <mat-error>Вкажіть код</mat-error>
          } @else if (form.controls.code.hasError('pattern')) {
            <mat-error>Латинські літери, цифри або _</mat-error>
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
          <mat-label>Строк розрахунків, днів</mat-label>
          <input matInput type="number" formControlName="settlementDays" min="0" max="30" step="1" />
          <mat-hint>T+N: нова угода підставить дату розрахунків = дата угоди + N</mat-hint>
          @if (form.controls.settlementDays.invalid) {
            <mat-error>Ціле число від 0 до 30</mat-error>
          }
        </mat-form-field>

        <mat-checkbox formControlName="requiresCounterparty">Потрібен контрагент</mat-checkbox>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button matButton type="button" [disabled]="saving()" (click)="cancel()">Скасувати</button>
        <button matButton="filled" type="submit" [disabled]="saving()">Зберегти</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class DealTypeDialog extends DictionaryDialogBase<SecurityDealType, SecurityDealTypeDraft> {
  protected readonly endpoint = inject(SecurityDictionariesApi).dealTypes;

  protected readonly form = inject(NonNullableFormBuilder).group({
    code: [
      { value: this.data.item?.code ?? '', disabled: this.isEdit },
      [Validators.required, Validators.pattern(/^[A-Za-z0-9_]{1,20}$/)],
    ],
    name: [this.data.item?.name ?? '', [Validators.required, Validators.maxLength(250)]],
    settlementDays: [
      this.data.item?.settlementDays ?? 0,
      [Validators.required, Validators.min(0), Validators.max(30), Validators.pattern(/^\d+$/)],
    ],
    requiresCounterparty: [this.data.item?.requiresCounterparty ?? true],
  });

  protected save(): void {
    this.submit(this.form, () => {
      const value = this.form.getRawValue();
      return {
        code: value.code.trim().toUpperCase(),
        name: value.name.trim(),
        settlementDays: value.settlementDays,
        requiresCounterparty: value.requiresCounterparty,
      };
    });
  }
}
