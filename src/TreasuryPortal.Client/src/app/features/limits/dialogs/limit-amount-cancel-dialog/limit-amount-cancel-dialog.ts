import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, FormRoot, form, maxLength, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';

import { AmountPipe } from '@shared/pipes/amount.pipe';
import { fieldError } from '@shared/utils/form-utils';
import { editionText, laterEditions } from '../../data/limit-utils';
import { LimitsApi } from '../../data/limits.api';
import { LimitAmount, LimitTree } from '../../data/limits.model';

export interface LimitAmountCancelDialogData {
  tree: LimitTree;
  amount: LimitAmount;
}

/** Отмена суммы введённого в действие дерева: сумма остаётся в истории вместе с причиной. */
@Component({
  selector: 'tp-limit-amount-cancel-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormField,
    FormRoot,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    AmountPipe,
  ],
  template: `
    <h2 mat-dialog-title>Скасування суми</h2>

    <form [formRoot]="form">
      <mat-dialog-content class="tp-form-stack">
        <p>
          Сума
          <strong class="tp-amount">
            {{ data.amount.amount | amount: data.tree.currencyMinorUnits }} {{ data.tree.currency }}
          </strong>
          {{ outcome }} Скасована сума залишиться в історії.
        </p>
        @for (edition of laterEditions; track edition.id) {
          <p>Є ще редакція «{{ editionText(edition) }}». Якщо ця сума є і в ній, скасуйте її там окремо.</p>
        }

        <mat-form-field>
          <mat-label>Причина</mat-label>
          <textarea matInput [formField]="form.reason" rows="2"></textarea>
          <mat-error>{{ fieldError(form.reason) }}</mat-error>
        </mat-form-field>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button matButton type="button" [disabled]="form().submitting()" (click)="dialogRef.close(false)">
          Не скасовувати
        </button>
        <button matButton="filled" type="submit" [disabled]="form().submitting()">Скасувати суму</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    p {
      margin: 0;
    }
  `,
})
export class LimitAmountCancelDialog {
  protected readonly data = inject<LimitAmountCancelDialogData>(MAT_DIALOG_DATA);
  protected readonly dialogRef = inject<MatDialogRef<LimitAmountCancelDialog, boolean>>(MatDialogRef);
  private readonly api = inject(LimitsApi);

  protected readonly fieldError = fieldError;
  protected readonly editionText = editionText;

  /** Отмена касается только этой редакции — о других напоминаем. */
  protected readonly laterEditions = laterEditions(this.data.tree);

  protected readonly outcome = {
    CURRENT: 'перестане діяти сьогодні. Діятиме сума, яку вона замінила, якщо така є.',
    WAITING: 'не повернеться, коли закінчиться тимчасова.',
    PLANNED: 'не почне діяти.',
    // Прошедшие и отменённые не отменяют: кнопки у них нет
    PAST: '',
    CANCELLED: '',
  }[this.data.amount.state];

  private readonly model = signal({ reason: '' });

  protected readonly form = form(
    this.model,
    p => {
      required(p.reason, { message: 'Вкажіть причину' });
      maxLength(p.reason, 500, { message: 'Не довше 500 символів' });
    },
    { submission: { action: () => this.save() } },
  );

  private async save(): Promise<void> {
    const { tree, amount } = this.data;
    try {
      await firstValueFrom(this.api.cancelAmount(tree.id, amount.id, this.model().reason.trim()));
      this.dialogRef.close(true);
    } catch {
      // Текст ошибки уже показал интерсептор; окно остаётся открытым вместе с введённым
    }
  }
}
