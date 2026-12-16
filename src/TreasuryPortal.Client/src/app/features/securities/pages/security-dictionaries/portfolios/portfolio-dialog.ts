import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { DictionaryDialogBase } from '@shared/components/dictionary-editor/dictionary-dialog-base';
import {
  IFRS_CATEGORIES,
  IfrsCategory,
  SecurityPortfolio,
  SecurityPortfolioDraft,
} from '../../../data/security-dictionaries.model';
import { SecurityDictionariesApi } from '../../../data/security-dictionaries.api';

/** Портфель: добавление и правка. Код у существующего портфеля не меняется. */
@Component({
  selector: 'tp-portfolio-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ isEdit ? 'Зміна' : 'Нове значення' }} · Портфель</h2>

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
          <mat-label>Бізнес-модель МСФЗ 9</mat-label>
          <mat-select formControlName="ifrsCategory">
            @for (category of categories; track category.value) {
              <mat-option [value]="category.value">{{ category.value }} · {{ category.label }}</mat-option>
            }
          </mat-select>
          @if (form.controls.ifrsCategory.hasError('required')) {
            <mat-error>Оберіть бізнес-модель</mat-error>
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
export class PortfolioDialog extends DictionaryDialogBase<SecurityPortfolio, SecurityPortfolioDraft> {
  protected readonly endpoint = inject(SecurityDictionariesApi).portfolios;

  protected readonly categories = IFRS_CATEGORIES;

  protected readonly form = inject(NonNullableFormBuilder).group({
    code: [
      { value: this.data.item?.code ?? '', disabled: this.isEdit },
      [Validators.required, Validators.pattern(/^[A-Za-z0-9_]{1,20}$/)],
    ],
    name: [this.data.item?.name ?? '', [Validators.required, Validators.maxLength(250)]],
    ifrsCategory: new FormControl<IfrsCategory | null>(
      this.data.item?.ifrsCategory ?? null,
      Validators.required,
    ),
  });

  protected save(): void {
    this.submit(this.form, () => {
      const value = this.form.getRawValue();
      return {
        code: value.code.trim().toUpperCase(),
        name: value.name.trim(),
        ifrsCategory: value.ifrsCategory!,
      };
    });
  }
}
