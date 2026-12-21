import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, FormRoot, disabled, form, maxLength, pattern, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { DictionaryDialogBase } from '@shared/components/dictionary-editor/dictionary-dialog-base';
import { Counterparty, CounterpartyDraft } from '../../../data/security-dictionaries.model';
import { SecurityDictionariesApi } from '../../../data/security-dictionaries.api';

/**
 * Контрагент: добавление и правка. Своё правило справочника — у резидента обязателен ЄДРПОУ;
 * то же проверяют CounterpartyDraft на сервере и ограничение таблицы в базе.
 */
@Component({
  selector: 'tp-counterparty-dialog',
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
    <h2 mat-dialog-title>{{ isEdit ? 'Зміна' : 'Нове значення' }} · Контрагент</h2>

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

        <mat-checkbox [formField]="form.isResident">Резидент України</mat-checkbox>

        <mat-form-field>
          <mat-label>Код ЄДРПОУ</mat-label>
          <input matInput [formField]="form.edrpou" inputmode="numeric" autocomplete="off" />
          @if (!form.isResident().value()) {
            <mat-hint>У нерезидента може не бути</mat-hint>
          }
          <mat-error>{{ fieldError(form.edrpou) }}</mat-error>
        </mat-form-field>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button matButton type="button" [disabled]="form().submitting()" (click)="cancel()">Скасувати</button>
        <button matButton="filled" type="submit" [disabled]="form().submitting()">Зберегти</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class CounterpartyDialog extends DictionaryDialogBase<Counterparty, CounterpartyDraft> {
  protected readonly endpoint = inject(SecurityDictionariesApi).counterparties;

  private readonly model = signal({
    code: this.data.item?.code ?? '',
    name: this.data.item?.name ?? '',
    isResident: this.data.item?.isResident ?? true,
    edrpou: this.data.item?.edrpou ?? '',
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

      // ЄДРПОУ обязателен, пока стоит «Резидент»: правило читает флаг и меняется вместе с ним
      required(p.edrpou, {
        message: 'Для резидента вкажіть код ЄДРПОУ',
        when: ({ valueOf }) => valueOf(p.isResident),
      });
      maxLength(p.edrpou, 8);
      pattern(p.edrpou, /^\d{8}$/, { message: '8 цифр' });
    },
    {
      submission: {
        action: this.saveDraft(() => {
          const value = this.model();
          return {
            code: value.code.trim().toUpperCase(),
            name: value.name.trim(),
            edrpou: value.edrpou.trim() || null,
            isResident: value.isResident,
          };
        }),
      },
    },
  );
}
