import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { DictionaryDialogBase } from '@shared/components/dictionary-editor/dictionary-dialog-base';
import { Counterparty, CounterpartyDraft } from '../../../data/security-dictionaries.model';
import { SecurityDictionariesApi } from '../../../data/security-dictionaries.api';

/** Код ЄДРПОУ — 8 цифр. */
const EDRPOU = Validators.pattern(/^\d{8}$/);

/**
 * Контрагент: добавление и правка. Своё правило справочника — у резидента обязателен ЄДРПОУ;
 * то же проверяют CounterpartyDraft на сервере и ограничение таблицы в базе.
 */
@Component({
  selector: 'tp-counterparty-dialog',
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
    <h2 mat-dialog-title>{{ isEdit ? 'Зміна' : 'Нове значення' }} · Контрагент</h2>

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

        <mat-checkbox formControlName="isResident">Резидент України</mat-checkbox>

        <mat-form-field>
          <mat-label>Код ЄДРПОУ</mat-label>
          <input matInput formControlName="edrpou" maxlength="8" inputmode="numeric" autocomplete="off" />
          @if (!form.controls.isResident.value) {
            <mat-hint>У нерезидента може не бути</mat-hint>
          }
          @if (form.controls.edrpou.hasError('required')) {
            <mat-error>Для резидента вкажіть код ЄДРПОУ</mat-error>
          } @else if (form.controls.edrpou.hasError('pattern')) {
            <mat-error>8 цифр</mat-error>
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
export class CounterpartyDialog extends DictionaryDialogBase<Counterparty, CounterpartyDraft> {
  protected readonly endpoint = inject(SecurityDictionariesApi).counterparties;

  protected readonly form = inject(NonNullableFormBuilder).group({
    code: [
      { value: this.data.item?.code ?? '', disabled: this.isEdit },
      [Validators.required, Validators.pattern(/^[A-Za-z0-9_]{1,20}$/)],
    ],
    name: [this.data.item?.name ?? '', [Validators.required, Validators.maxLength(250)]],
    isResident: [this.data.item?.isResident ?? true],
    edrpou: [this.data.item?.edrpou ?? ''],
  });

  constructor() {
    super();

    // ЄДРПОУ обязателен, пока стоит «Резидент»: правила поля меняются вместе с флагом
    const { isResident, edrpou } = this.form.controls;
    const applyResident = (resident: boolean): void => {
      edrpou.setValidators(resident ? [Validators.required, EDRPOU] : [EDRPOU]);
      edrpou.updateValueAndValidity();
    };
    applyResident(isResident.value);
    isResident.valueChanges.pipe(takeUntilDestroyed()).subscribe(applyResident);
  }

  protected save(): void {
    this.submit(this.form, () => {
      const value = this.form.getRawValue();
      return {
        code: value.code.trim().toUpperCase(),
        name: value.name.trim(),
        edrpou: value.edrpou.trim() || null,
        isResident: value.isResident,
      };
    });
  }
}
