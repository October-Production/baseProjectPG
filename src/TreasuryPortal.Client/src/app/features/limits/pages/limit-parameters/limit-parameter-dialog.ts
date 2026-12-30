import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import {
  FormField,
  FormRoot,
  applyEach,
  disabled,
  form,
  hidden,
  maxLength,
  pattern,
  required,
  validate,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';

import { DictionaryDialogBase } from '@shared/components/dictionary-editor/dictionary-dialog-base';
import { VALUE_TYPE, optionsOf } from '../../data/limit-utils';
import { LimitsApi } from '../../data/limits.api';
import {
  LimitParameter,
  LimitParameterDraft,
  LimitParameterValue,
  LimitValueType,
} from '../../data/limits.model';

/** Значение своего перечня в форме. Сохранённое уже не убрать, и код у него не меняется. */
interface ValueForm extends LimitParameterValue {
  isSaved: boolean;
}

/**
 * Параметр лимитов: добавление и правка. Значения параметр берёт из справочника портала или из
 * своего перечня — его правят здесь же. Значения не удаляют, а деактивируют: на них могут
 * ссылаться условия узлов.
 */
@Component({
  selector: 'tp-limit-parameter-dialog',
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
  templateUrl: './limit-parameter-dialog.html',
  styleUrl: './limit-parameter-dialog.scss',
})
export class LimitParameterDialog extends DictionaryDialogBase<LimitParameter, LimitParameterDraft> {
  private readonly api = inject(LimitsApi);
  protected readonly endpoint = this.api.parameters;

  protected readonly valueTypes = optionsOf(VALUE_TYPE);

  private readonly dictionariesResource = rxResource({ stream: () => this.api.getDictionaries() });

  /** hasValue() обязателен: у ресурса в состоянии ошибки value() бросает исключение. */
  protected readonly dictionaries = computed(() =>
    this.dictionariesResource.hasValue() ? this.dictionariesResource.value() : [],
  );

  /** Параметр уже есть в деревьях: вид и источник значений менять нельзя. */
  protected readonly isUsed = this.data.item?.isUsed ?? false;

  private readonly model = signal({
    code: this.data.item?.code ?? '',
    name: this.data.item?.name ?? '',
    valueType: this.data.item?.valueType ?? ('LIST' as LimitValueType),
    /** Пусто — свой перечень. */
    dictionary: this.data.item?.dictionary ?? '',
    unit: this.data.item?.unit ?? '',
    description: this.data.item?.description ?? '',
    values: this.ownValues(),
  });

  protected readonly hasOwnValues = computed(
    () => this.model().valueType === 'LIST' && !this.model().dictionary,
  );

  protected readonly form = form(
    this.model,
    p => {
      disabled(p.code, () => this.isEdit);
      required(p.code, { message: 'Вкажіть поле угоди' });
      pattern(p.code, /^[a-z][A-Za-z0-9]{0,49}$/, {
        message: 'Латинські літери й цифри, перша літера мала: issuerCountry',
      });

      required(p.name, { message: 'Вкажіть назву' });
      maxLength(p.name, 250, { message: 'Не довше 250 символів' });

      disabled(p.valueType, () => this.isUsed);
      disabled(p.dictionary, () => this.isUsed);

      maxLength(p.unit, 20, { message: 'Не довше 20 символів' });
      maxLength(p.description, 500, { message: 'Не довше 500 символів' });

      // Спрятанное не проверяется: строки, которых уже не видно, не мешают сохранить
      hidden(p.values, () => !this.hasOwnValues());
      validate(p.values, ({ value }) =>
        value().length ? undefined : { kind: 'required', message: 'Додайте хоча б одне значення' },
      );
      applyEach(p.values, item => {
        // Сохранённый код уже может стоять в условиях узлов
        disabled(item.code, ({ valueOf }) => valueOf(item.isSaved));
        required(item.code, { message: 'Вкажіть код' });
        pattern(item.code, /^[A-Za-z0-9_]{1,50}$/, { message: 'Латинські літери, цифри або _' });
        validate(item.code, ({ value }) => {
          const code = value().trim().toUpperCase();
          return code && this.model().values.filter(other => sameCode(other, code)).length > 1
            ? { kind: 'duplicate', message: 'Такий код уже є' }
            : undefined;
        });
        required(item.name, { message: 'Вкажіть назву' });
        maxLength(item.name, 250, { message: 'Не довше 250 символів' });
      });
    },
    {
      submission: {
        action: this.saveDraft(() => {
          const value = this.model();
          return {
            code: value.code.trim(),
            name: value.name.trim(),
            valueType: value.valueType,
            dictionary: value.valueType === 'LIST' ? value.dictionary || null : null,
            unit: value.valueType === 'RANGE' ? value.unit.trim() || null : null,
            description: value.description.trim() || null,
            values: this.hasOwnValues()
              ? value.values.map(item => ({
                  code: item.code.trim().toUpperCase(),
                  name: item.name.trim(),
                  isActive: item.isActive,
                }))
              : [],
          };
        }),
      },
    },
  );

  protected addValue(): void {
    this.setValues(values => [...values, { code: '', name: '', isActive: true, isSaved: false }]);
  }

  protected removeValue(index: number): void {
    this.setValues(values => values.filter((_, position) => position !== index));
  }

  private setValues(change: (values: ValueForm[]) => ValueForm[]): void {
    this.model.update(value => ({ ...value, values: change(value.values) }));
  }

  /** У параметра с готовым справочником значения чужие: здесь их не правят. */
  private ownValues(): ValueForm[] {
    const item = this.data.item;
    return item && !item.dictionary ? item.values.map(value => ({ ...value, isSaved: true })) : [];
  }
}

function sameCode(value: LimitParameterValue, code: string): boolean {
  return value.code.trim().toUpperCase() === code;
}
