import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormField, FormRoot, disabled, form, maxLength, pattern, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';

import { DialogService } from '@core/dialogs/dialog.service';
import { fieldError } from '@shared/utils/form-utils';
import { MEASURE, RATE_MODE, optionsOf } from '../../data/limit-utils';
import { LimitsApi } from '../../data/limits.api';
import {
  LimitMeasure,
  LimitRateMode,
  LimitTree,
  LimitTreeDraft,
  LimitTreeSummary,
} from '../../data/limits.model';

export interface LimitTreeDialogData {
  /** Правка чернетки; нет — новое дерево. */
  tree?: LimitTree;
  /** Для нового дерева: у кого можно взять готовую структуру. */
  sources?: readonly LimitTreeSummary[];
}

/**
 * «Шапка» дерева: код, название и как считать. Закрывается с id сохранённого дерева. Узлы и суммы
 * собирают уже в карточке.
 */
@Component({
  selector: 'tp-limit-tree-dialog',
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
  templateUrl: './limit-tree-dialog.html',
})
export class LimitTreeDialog {
  protected readonly data = inject<LimitTreeDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<LimitTreeDialog, number>>(MatDialogRef);
  private readonly api = inject(LimitsApi);
  private readonly dialogs = inject(DialogService);

  protected readonly fieldError = fieldError;
  protected readonly isEdit = !!this.data.tree;

  protected readonly measures = optionsOf(MEASURE);
  protected readonly rateModes = optionsOf(RATE_MODE);

  private readonly lookups = rxResource({ stream: () => this.api.getLookups() });

  /** hasValue() обязателен: у ресурса в состоянии ошибки value() бросает исключение. */
  protected readonly currencies = computed(() =>
    this.lookups.hasValue() ? this.lookups.value().currencies : [],
  );

  private readonly model = signal({
    code: this.data.tree?.code ?? '',
    name: this.data.tree?.name ?? '',
    description: this.data.tree?.description ?? '',
    currency: this.data.tree?.currency ?? 'UAH',
    measure: this.data.tree?.measure ?? ('NOMINAL' as LimitMeasure),
    rateMode: this.data.tree?.rateMode ?? ('CURRENT' as LimitRateMode),
    copyFromId: null as number | null,
  });

  protected readonly form = form(
    this.model,
    p => {
      disabled(p.code, () => this.isEdit);
      required(p.code, { message: 'Вкажіть код' });
      pattern(p.code, /^[A-Za-z0-9_]{1,30}$/, { message: 'До 30 латинських літер, цифр або _' });

      required(p.name, { message: 'Вкажіть назву' });
      maxLength(p.name, 250);

      required(p.currency, { message: 'Оберіть валюту' });
      maxLength(p.description, 500);
    },
    { submission: { action: () => this.save() } },
  );

  protected async cancel(): Promise<void> {
    if (this.form().dirty() && !(await this.dialogs.confirmLeave())) {
      return;
    }
    this.dialogRef.close();
  }

  /** Сохранение — action отправки формы: сюда доходит только форма без ошибок. */
  private async save(): Promise<void> {
    const value = this.model();
    const draft: LimitTreeDraft = {
      code: value.code.trim().toUpperCase(),
      name: value.name.trim(),
      description: value.description.trim() || null,
      currency: value.currency,
      measure: value.measure,
      rateMode: value.rateMode,
      copyFromId: value.copyFromId,
      version: this.data.tree?.version ?? null,
    };

    try {
      const response = await firstValueFrom(
        this.data.tree ? this.api.updateTree(this.data.tree.id, draft) : this.api.createTree(draft),
      );
      this.dialogRef.close(Number(response.res?.['id']));
    } catch {
      // Текст ошибки уже показал интерсептор; окно остаётся открытым вместе с введённым
    }
  }
}
