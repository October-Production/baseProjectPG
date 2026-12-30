import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, FormRoot, applyEach, form, maxLength, required, validate } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { firstValueFrom } from 'rxjs';

import { DialogService } from '@core/dialogs/dialog.service';
import { fieldError } from '@shared/utils/form-utils';
import { buildTree, canBePerMember, flattenTree, parseCodes } from '../../data/limit-utils';
import { LimitsApi } from '../../data/limits.api';
import {
  LimitCondition,
  LimitConditionDraft,
  LimitLookups,
  LimitNode,
  LimitParameter,
  LimitParameterValue,
  LimitTree,
} from '../../data/limits.model';

export interface LimitNodeDialogData {
  tree: LimitTree;
  lookups: LimitLookups;
  /** Правка узла; нет — новый узел внутри parentId. */
  node?: LimitNode;
  parentId?: number;
}

/** Условие в форме. Какие поля заполнять, решает вид параметра; остальные остаются пустыми. */
interface ConditionForm {
  parameterId: number | null;
  isExcluded: boolean;
  /** LIST: выбранные значения. */
  values: string[];
  /** TEXT: коды одним текстом — так их удобно вставить из таблицы. */
  codes: string;
  /** RANGE: границы включительно. */
  numberFrom: number | null;
  numberTo: number | null;
}

/** Границы диапазона в базе и на сервере — integer. */
const MAX_BOUND = 2_147_483_647;

const EMPTY_CONDITION: ConditionForm = {
  parameterId: null,
  isExcluded: false,
  values: [],
  codes: '',
  numberFrom: null,
  numberTo: null,
};

/**
 * Узел дерева вместе с условиями: новый или правка. Закрывается с id сохранённого узла.
 *
 * По чему можно сузить лимит, окно не знает: параметры, их вид и значения приходят из справочника
 * «Параметри». Новый параметр появится здесь сам.
 */
@Component({
  selector: 'tp-limit-node-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormField,
    FormRoot,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatTooltipModule,
  ],
  templateUrl: './limit-node-dialog.html',
  styleUrl: './limit-node-dialog.scss',
})
export class LimitNodeDialog {
  protected readonly data = inject<LimitNodeDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<LimitNodeDialog, number>>(MatDialogRef);
  private readonly api = inject(LimitsApi);
  private readonly dialogs = inject(DialogService);

  protected readonly fieldError = fieldError;

  private readonly parameters = new Map(
    this.data.lookups.parameters.map(parameter => [parameter.id, parameter]),
  );

  /** Корень — общий лимит: он ни во что не входит. */
  protected readonly isRoot = !!this.data.node && this.data.node.parentId == null;

  protected readonly parents = flattenTree(buildTree(this.data.tree.nodes), this.data.node?.id);

  protected readonly perParameters = this.data.lookups.parameters.filter(
    parameter =>
      canBePerMember(parameter) && (parameter.isActive || parameter.id === this.data.node?.perParameterId),
  );

  private readonly model = signal({
    name: this.data.node?.name ?? '',
    parentId: this.data.node?.parentId ?? this.data.parentId ?? null,
    conditions: (this.data.node?.conditions ?? []).map(toForm),
    perParameterId: this.data.node?.perParameterId ?? null,
    countsInParent: this.data.node?.countsInParent ?? true,
    comment: this.data.node?.comment ?? '',
  });

  protected readonly form = form(
    this.model,
    p => {
      required(p.name, { message: 'Вкажіть назву' });
      maxLength(p.name, 250, { message: 'Не довше 250 символів' });
      maxLength(p.comment, 500, { message: 'Не довше 500 символів' });

      // Каждое правило — только для своего вида параметра: у остальных поле не показано
      applyEach(p.conditions, condition => {
        required(condition.parameterId, { message: 'Оберіть параметр' });

        validate(condition.values, ({ value, valueOf }) =>
          this.typeOf(valueOf(condition.parameterId)) === 'LIST' && !value().length
            ? { kind: 'required', message: 'Оберіть хоча б одне значення' }
            : undefined,
        );
        validate(condition.codes, ({ value, valueOf }) =>
          this.typeOf(valueOf(condition.parameterId)) === 'TEXT' && !parseCodes(value()).length
            ? { kind: 'required', message: 'Вкажіть хоча б один код' }
            : undefined,
        );
        validate(condition.numberFrom, ({ value, valueOf }) => {
          if (this.typeOf(valueOf(condition.parameterId)) !== 'RANGE') {
            return undefined;
          }
          const from = value();
          const to = valueOf(condition.numberTo);
          if (from == null && to == null) {
            return { kind: 'required', message: 'Вкажіть «від» або «до»' };
          }
          return from != null && to != null && from > to
            ? { kind: 'range', message: '«Від» більше за «до»' }
            : undefined;
        });
        for (const bound of [condition.numberFrom, condition.numberTo]) {
          validate(bound, ({ value }) => {
            const number = value();
            if (number == null) {
              return undefined;
            }
            if (!Number.isInteger(number)) {
              return { kind: 'integer', message: 'Ціле число' };
            }
            return Math.abs(number) > MAX_BOUND ? { kind: 'max', message: 'Завелике число' } : undefined;
          });
        }
      });
    },
    { submission: { action: () => this.save() } },
  );

  protected parameter(id: number | null): LimitParameter | undefined {
    return id == null ? undefined : this.parameters.get(id);
  }

  /** Параметры для строки: свой и те, которых в узле ещё нет, — на параметр одно условие. */
  protected parametersFor(index: number): LimitParameter[] {
    const { conditions } = this.model();
    return this.data.lookups.parameters.filter(
      parameter =>
        parameter.id === conditions[index]?.parameterId ||
        (parameter.isActive && !conditions.some(condition => condition.parameterId === parameter.id)),
    );
  }

  /** Неактивное значение видно, только если оно уже в условии. */
  protected valuesFor(condition: ConditionForm): LimitParameterValue[] {
    return (this.parameter(condition.parameterId)?.values ?? []).filter(
      value => value.isActive || condition.values.includes(value.code),
    );
  }

  protected addCondition(): void {
    this.setConditions(conditions => [...conditions, { ...EMPTY_CONDITION }]);
  }

  protected removeCondition(index: number): void {
    this.setConditions(conditions => conditions.filter((_, position) => position !== index));
  }

  /** Сменили параметр — прежние значения к нему не относятся. */
  protected resetCondition(index: number): void {
    const { parameterId: _, ...empty } = EMPTY_CONDITION;
    this.setConditions(conditions =>
      conditions.map((condition, position) => (position === index ? { ...condition, ...empty } : condition)),
    );
  }

  protected async cancel(): Promise<void> {
    if (this.form().dirty() && !(await this.dialogs.confirmLeave())) {
      return;
    }
    this.dialogRef.close();
  }

  private typeOf(parameterId: number | null): LimitParameter['valueType'] | undefined {
    return this.parameter(parameterId)?.valueType;
  }

  /** Строки добавляет и убирает код, а не поле ввода, поэтому форму помечаем изменённой сами. */
  private setConditions(change: (conditions: ConditionForm[]) => ConditionForm[]): void {
    this.model.update(value => ({ ...value, conditions: change(value.conditions) }));
    this.form.conditions().markAsDirty();
  }

  /** Сохранение — action отправки формы: сюда доходит только форма без ошибок. */
  private async save(): Promise<void> {
    const value = this.model();
    const { tree, node } = this.data;

    try {
      const response = await firstValueFrom(
        this.api.saveNode(tree.id, node?.id ?? null, {
          parentId: value.parentId,
          name: value.name.trim(),
          perParameterId: value.perParameterId,
          countsInParent: value.countsInParent,
          comment: value.comment.trim() || null,
          conditions: value.conditions.map(condition => this.toDraft(condition)),
          version: node?.version ?? null,
        }),
      );
      this.dialogRef.close(Number(response.res?.['id']));
    } catch {
      // Текст ошибки уже показал интерсептор; окно остаётся открытым вместе с введённым
    }
  }

  private toDraft(condition: ConditionForm): LimitConditionDraft {
    const parameterId = condition.parameterId!;
    const type = this.typeOf(parameterId);
    if (type === 'RANGE') {
      const { numberFrom, numberTo } = condition;
      return { parameterId, isExcluded: false, values: null, numberFrom, numberTo };
    }
    return {
      parameterId,
      isExcluded: condition.isExcluded,
      values: type === 'LIST' ? condition.values : parseCodes(condition.codes),
      numberFrom: null,
      numberTo: null,
    };
  }
}

function toForm(condition: LimitCondition): ConditionForm {
  const codes = condition.values.map(value => value.code);
  return {
    parameterId: condition.parameterId,
    isExcluded: condition.isExcluded,
    values: condition.valueType === 'LIST' ? codes : [],
    codes: condition.valueType === 'TEXT' ? codes.join('\n') : '',
    numberFrom: condition.numberFrom,
    numberTo: condition.numberTo,
  };
}
