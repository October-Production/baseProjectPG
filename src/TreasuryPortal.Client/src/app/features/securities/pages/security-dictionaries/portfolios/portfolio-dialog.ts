import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, FormRoot, disabled, form, maxLength, pattern, required } from '@angular/forms/signals';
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
    FormField,
    FormRoot,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ isEdit ? 'Зміна' : 'Нове значення' }} · Портфель</h2>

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
          <mat-label>Бізнес-модель МСФЗ 9</mat-label>
          <mat-select [formField]="form.ifrsCategory">
            @for (category of categories; track category.value) {
              <mat-option [value]="category.value">{{ category.value }} · {{ category.label }}</mat-option>
            }
          </mat-select>
          <mat-error>{{ fieldError(form.ifrsCategory) }}</mat-error>
        </mat-form-field>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button matButton type="button" [disabled]="form().submitting()" (click)="cancel()">Скасувати</button>
        <button matButton="filled" type="submit" [disabled]="form().submitting()">Зберегти</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class PortfolioDialog extends DictionaryDialogBase<SecurityPortfolio, SecurityPortfolioDraft> {
  protected readonly endpoint = inject(SecurityDictionariesApi).portfolios;

  protected readonly categories = IFRS_CATEGORIES;

  private readonly model = signal({
    code: this.data.item?.code ?? '',
    name: this.data.item?.name ?? '',
    ifrsCategory: (this.data.item?.ifrsCategory ?? null) as IfrsCategory | null,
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

      required(p.ifrsCategory, { message: 'Оберіть бізнес-модель' });
    },
    {
      submission: {
        action: this.saveDraft(() => {
          const value = this.model();
          return {
            code: value.code.trim().toUpperCase(),
            name: value.name.trim(),
            ifrsCategory: value.ifrsCategory!,
          };
        }),
      },
    },
  );
}
