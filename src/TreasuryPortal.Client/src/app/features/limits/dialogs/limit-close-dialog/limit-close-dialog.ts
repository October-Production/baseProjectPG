import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, FormRoot, form, minDate, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';

import { AppDatePipe } from '@shared/pipes/app-date.pipe';
import { startOfDay, toDate, toIsoDate } from '@shared/utils/date-utils';
import { fieldError } from '@shared/utils/form-utils';
import { LimitsApi } from '../../data/limits.api';
import { LimitTree } from '../../data/limits.model';

export interface LimitCloseDialogData {
  tree: LimitTree;
}

/** Закрыть лимит без замены: последний день действия. */
@Component({
  selector: 'tp-limit-close-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormField,
    FormRoot,
    MatButtonModule,
    MatDatepickerModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    AppDatePipe,
  ],
  template: `
    <h2 mat-dialog-title>Припинення ліміту</h2>

    <form [formRoot]="form">
      <mat-dialog-content class="tp-form-stack">
        @if (planned) {
          <p>З {{ planned.validFrom | appDate }} почне діяти вже запланована редакція.</p>
        } @else {
          <p>
            Після цього дня ліміту «{{ data.tree.name }}» не буде, доки не введуть у дію нову редакцію. Щоб
            лише змінити вузли чи умови, припиняти його не треба: створіть нову редакцію.
          </p>
        }

        <mat-form-field>
          <mat-label>Останній день дії</mat-label>
          <input matInput [formField]="form.validTo" [matDatepicker]="validToPicker" />
          <mat-datepicker-toggle matIconSuffix [for]="validToPicker" />
          <mat-datepicker #validToPicker />
          <mat-error>{{ fieldError(form.validTo) }}</mat-error>
        </mat-form-field>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button matButton type="button" [disabled]="form().submitting()" (click)="dialogRef.close(false)">
          Скасувати
        </button>
        <button matButton="filled" type="submit" [disabled]="form().submitting()">Припинити</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    p {
      margin: 0;
    }
  `,
})
export class LimitCloseDialog {
  protected readonly data = inject<LimitCloseDialogData>(MAT_DIALOG_DATA);
  protected readonly dialogRef = inject<MatDialogRef<LimitCloseDialog, boolean>>(MatDialogRef);
  private readonly api = inject(LimitsApi);

  protected readonly fieldError = fieldError;

  protected readonly planned = this.data.tree.editions.find(edition => edition.status === 'PLANNED');

  private readonly today = startOfDay(new Date());

  /** Дату конца уже назначали — правят её. */
  private readonly model = signal<{ validTo: Date | null }>({
    validTo: toDate(this.data.tree.validTo) ?? this.today,
  });

  protected readonly form = form(
    this.model,
    p => {
      required(p.validTo, { message: 'Вкажіть дату' });
      minDate(p.validTo, this.today, { message: 'Не раніше сьогоднішньої дати' });
    },
    { submission: { action: () => this.save() } },
  );

  private async save(): Promise<void> {
    try {
      await firstValueFrom(this.api.closeTree(this.data.tree.id, toIsoDate(this.model().validTo)!));
      this.dialogRef.close(true);
    } catch {
      // Текст ошибки уже показал интерсептор
    }
  }
}
