import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  FormField,
  FormRoot,
  form,
  hidden,
  max,
  maxLength,
  min,
  minDate,
  required,
  validate,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';

import { DialogService } from '@core/dialogs/dialog.service';
import { AmountPipe } from '@shared/pipes/amount.pipe';
import { startOfDay, toDate, toIsoDate } from '@shared/utils/date-utils';
import { fieldError } from '@shared/utils/form-utils';
import { editionText, laterEditions } from '../../data/limit-utils';
import { LimitsApi } from '../../data/limits.api';
import { LimitLookups, LimitNode, LimitTree } from '../../data/limits.model';

export interface LimitAmountDialogData {
  tree: LimitTree;
  node: LimitNode;
  lookups: LimitLookups;
}

/** Больше столбец суммы в базе и LimitAmountDraft на сервере не пропустят. */
const MAX_AMOUNT = 10_000_000_000_000;

interface AmountForm {
  /** Пусто — общая сумма узла. */
  memberCode: string;
  amount: number | null;
  isTemporary: boolean;
  validFrom: Date | null;
  validTo: Date | null;
  countsInParent: boolean;
  basis: string;
}

/**
 * Новая сумма узла. Прежнюю не правят: новая заменит её со своей даты, а прежняя останется в
 * истории. Тимчасова сумма действует только в свой период и на это время важнее основной.
 */
@Component({
  selector: 'tp-limit-amount-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormField,
    FormRoot,
    MatButtonModule,
    MatCheckboxModule,
    MatDatepickerModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    AmountPipe,
  ],
  templateUrl: './limit-amount-dialog.html',
  styleUrl: './limit-amount-dialog.scss',
})
export class LimitAmountDialog {
  protected readonly data = inject<LimitAmountDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<LimitAmountDialog, boolean>>(MatDialogRef);
  private readonly api = inject(LimitsApi);
  private readonly dialogs = inject(DialogService);

  protected readonly fieldError = fieldError;
  protected readonly editionText = editionText;

  /** Новая сумма попадёт только в эту редакцию — о других напоминаем. */
  protected readonly laterEditions = laterEditions(this.data.tree);

  /** Параметр «окремо на кожного»: у такого узла бывают индивидуальные суммы. */
  protected readonly perParameter = this.data.lookups.parameters.find(
    parameter => parameter.id === this.data.node.perParameterId,
  );
  protected readonly members = this.perParameter?.values.filter(value => value.isActive) ?? [];

  private readonly today = startOfDay(new Date());

  private readonly model = signal<AmountForm>({
    memberCode: '',
    amount: null,
    isTemporary: false,
    // День, на который смотрят дерево; прошедший — сегодня
    validFrom: this.startDate(),
    validTo: null,
    countsInParent: true,
    basis: '',
  });

  protected readonly form = form(
    this.model,
    p => {
      maxLength(p.memberCode, 50);
      validate(p.memberCode, ({ value }) =>
        /\s/.test(value().trim()) ? { kind: 'spaces', message: 'Один код, без пробілів' } : undefined,
      );

      required(p.amount, { message: 'Вкажіть суму' });
      min(p.amount, 0, { message: 'Сума не може бути від’ємною' });
      max(p.amount, MAX_AMOUNT, { message: 'Завелика сума' });
      validate(p.amount, ({ value }) => {
        const amount = value();
        return amount != null && Math.round(amount * 100) / 100 !== amount
          ? { kind: 'fraction', message: 'Не більше двох знаків після коми' }
          : undefined;
      });

      required(p.validFrom, { message: 'Вкажіть дату' });
      // В действующем дереве задним числом лимит не меняют — то же правило проверяет база
      minDate(p.validFrom, () => (this.data.tree.status === 'DRAFT' ? undefined : this.today), {
        message: 'Не раніше сьогоднішньої дати',
      });

      hidden(p.validTo, ({ valueOf }) => !valueOf(p.isTemporary));
      required(p.validTo, { message: 'Вкажіть останній день' });
      minDate(p.validTo, ({ valueOf }) => valueOf(p.validFrom) ?? undefined, {
        message: 'Не раніше початку',
      });

      required(p.basis, { message: 'Вкажіть номер і дату рішення' });
      maxLength(p.basis, 500, { message: 'Не довше 500 символів' });
    },
    { submission: { action: () => this.save() } },
  );

  private readonly memberCode = computed(() => this.model().memberCode.trim().toUpperCase());

  /** «Не враховувати» бывает только у индивидуальной суммы: у всего узла для этого свой флаг. */
  protected readonly isIndividual = computed(() => this.memberCode() !== '');

  /** Что действует сейчас у того, для кого вводят сумму. */
  protected readonly current = computed(() => {
    const member = this.memberCode() || null;
    return this.data.node.amounts.find(amount => amount.state === 'CURRENT' && amount.memberCode === member);
  });

  protected async cancel(): Promise<void> {
    if (this.form().dirty() && !(await this.dialogs.confirmLeave())) {
      return;
    }
    this.dialogRef.close(false);
  }

  /** Сохранение — action отправки формы: сюда доходит только форма без ошибок. */
  private async save(): Promise<void> {
    const value = this.model();
    try {
      await firstValueFrom(
        this.api.createAmount(this.data.tree.id, {
          nodeId: this.data.node.id,
          memberCode: this.memberCode() || null,
          amount: value.amount!,
          validFrom: toIsoDate(value.validFrom)!,
          validTo: value.isTemporary ? toIsoDate(value.validTo) : null,
          countsInParent: this.isIndividual() ? value.countsInParent : true,
          basis: value.basis.trim(),
        }),
      );
      this.dialogRef.close(true);
    } catch {
      // Текст ошибки уже показал интерсептор; окно остаётся открытым вместе с введённым
    }
  }

  private startDate(): Date {
    const shown = toDate(this.data.tree.onDate);
    return shown && shown > this.today ? shown : this.today;
  }
}
