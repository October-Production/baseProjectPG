import { ComponentHarnessConstructor, HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Provider } from '@angular/core';
import { ComponentFixture } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatCheckboxHarness } from '@angular/material/checkbox/testing';
import { DateAdapter, MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerInputHarness } from '@angular/material/datepicker/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatFormFieldControlHarness } from '@angular/material/form-field/testing/control';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';

import { UkDateAdapter } from '@core/i18n/uk-date-adapter';
import { LimitAmount, LimitCondition, LimitNode, LimitParameter, LimitTree } from '../data/limits.model';

/**
 * Заготовки данных и «руки» для тестов блока «Ліміти». Импортируют их только *.spec.ts, поэтому в
 * сборку портала файл не попадает.
 */

// --- Данные -----------------------------------------------------------------------------------------

/** По параметру каждого вида; у валюты есть деактивированное значение. */
export const PARAMETERS: readonly LimitParameter[] = [
  parameter({
    id: 1,
    code: 'currency',
    name: 'Валюта',
    values: [
      { code: 'UAH', name: 'Гривня', isActive: true },
      { code: 'USD', name: 'Долар', isActive: true },
      { code: 'EUR', name: 'Євро', isActive: false },
    ],
  }),
  parameter({ id: 2, code: 'daysToMaturity', name: 'Строк', valueType: 'RANGE', unit: 'дн.' }),
  parameter({ id: 3, code: 'isin', name: 'ISIN', valueType: 'TEXT' }),
  parameter({
    id: 4,
    code: 'counterparty',
    name: 'Контрагент',
    values: [
      { code: 'BANK_1', name: 'Перший банк', isActive: true },
      { code: 'BANK_2', name: 'Другий банк', isActive: false },
    ],
  }),
];

export function parameter(patch: Partial<LimitParameter>): LimitParameter {
  return {
    id: 1,
    code: 'currency',
    name: 'Валюта',
    valueType: 'LIST',
    dictionary: null,
    dictionaryName: null,
    unit: null,
    description: null,
    isUsed: false,
    values: [],
    isActive: true,
    version: 1,
    ...patch,
  };
}

export function condition(patch: Partial<LimitCondition>): LimitCondition {
  return {
    parameterId: 1,
    parameterName: 'Валюта',
    valueType: 'LIST',
    unit: null,
    isExcluded: false,
    values: [],
    numberFrom: null,
    numberTo: null,
    ...patch,
  };
}

export function amount(patch: Partial<LimitAmount>): LimitAmount {
  return {
    id: 1,
    memberCode: null,
    memberName: null,
    amount: 1000,
    validFrom: '2027-01-01',
    validTo: null,
    countsInParent: true,
    basis: 'Рішення № 1',
    createdBy: 'Тест',
    createdAt: '2027-01-01T09:00:00',
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
    state: 'CURRENT',
    ...patch,
  };
}

export function node(patch: Partial<LimitNode>): LimitNode {
  return {
    id: 1,
    parentId: null,
    name: 'Загальний ліміт',
    perParameterId: null,
    perParameterName: null,
    countsInParent: true,
    comment: null,
    version: 1,
    amount: null,
    amountValidTo: null,
    conditions: [],
    amounts: [],
    ...patch,
  };
}

/** Чернетка из корня и двух узлов под ним; у первого есть вложенный. */
export function tree(patch: Partial<LimitTree> = {}): LimitTree {
  const id = patch.id ?? 10;
  const status = patch.status ?? 'DRAFT';
  const validFrom = patch.validFrom ?? null;
  return {
    id,
    code: 'TEST',
    name: 'Тестовий ліміт',
    description: null,
    currency: 'UAH',
    currencyMinorUnits: 2,
    measure: 'NOMINAL',
    rateMode: 'CURRENT',
    status,
    validFrom,
    validTo: null,
    onDate: '2027-01-15',
    editions: [{ id, status, validFrom, validTo: null }],
    createdBy: 'Тест',
    createdAt: '2027-01-01T09:00:00',
    activatedBy: null,
    activatedAt: null,
    changedBy: 'Тест',
    changedAt: '2027-01-01T09:00:00',
    version: 5,
    nodes: [
      node({ id: 1 }),
      node({ id: 2, parentId: 1, name: 'Гривня' }),
      node({ id: 3, parentId: 1, name: 'Валюта' }),
      node({ id: 4, parentId: 2, name: 'До року' }),
    ],
    issues: [],
    ...patch,
  };
}

/** Сегодня — 15.01.2027. Подменяется только Date: таймеры нужны самим компонентам. */
export function freezeToday(): void {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2027, 0, 15, 12));
}

/** Даты в полях — как в портале (app.config.ts): 31.12.2026. */
export const DATE_PROVIDERS: Provider[] = [
  provideNativeDateAdapter(),
  { provide: DateAdapter, useClass: UkDateAdapter },
  { provide: MAT_DATE_LOCALE, useValue: 'uk-UA' },
];

// --- Окно ---------------------------------------------------------------------------------------------

/**
 * Окно глазами пользователя: поля находятся по подписи, кнопки — по тексту. Поле с одной подписью
 * может встретиться несколько раз (по строке на условие) — тогда нужен его номер.
 */
export class DialogDriver {
  private readonly loader: HarnessLoader;

  constructor(private readonly fixture: ComponentFixture<unknown>) {
    this.loader = TestbedHarnessEnvironment.loader(fixture);
  }

  /** Весь текст, когда окно закончило рисоваться. */
  async text(): Promise<string> {
    await this.fixture.whenStable();
    return (this.fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  async labels(): Promise<string[]> {
    const fields = await this.loader.getAllHarnesses(MatFormFieldHarness);
    return Promise.all(fields.map(async field => (await field.getLabel()) ?? ''));
  }

  async errors(): Promise<string[]> {
    const fields = await this.loader.getAllHarnesses(MatFormFieldHarness);
    return (await Promise.all(fields.map(field => field.getTextErrors()))).flat();
  }

  async type(label: string, value: string, index = 0): Promise<void> {
    const input = await this.control(label, index, MatInputHarness);
    await input.setValue(value);
    await input.blur();
  }

  async typeDate(label: string, value: string): Promise<void> {
    const input = await this.control(label, 0, MatDatepickerInputHarness);
    await input.setValue(value);
    await input.blur();
  }

  async value(label: string, index = 0): Promise<string> {
    return (await this.control(label, index, MatInputHarness)).getValue();
  }

  select(label: string, index = 0): Promise<MatSelectHarness> {
    return this.control(label, index, MatSelectHarness);
  }

  async choose(label: string, option: string, index = 0): Promise<void> {
    const select = await this.select(label, index);
    await select.clickOptions({ text: option });
    await select.close();
  }

  async options(label: string, index = 0): Promise<string[]> {
    const select = await this.select(label, index);
    await select.open();
    const texts = await Promise.all((await select.getOptions()).map(option => option.getText()));
    await select.close();
    return texts;
  }

  checkbox(label: string): Promise<MatCheckboxHarness | null> {
    return this.loader.getHarnessOrNull(MatCheckboxHarness.with({ label }));
  }

  async toggle(label: string): Promise<void> {
    await (await this.checkbox(label))!.toggle();
  }

  /** Подписи кнопок по порядку; у кнопки-значка подпись — aria-label. */
  async buttons(): Promise<string[]> {
    return Promise.all((await this.loader.getAllHarnesses(MatButtonHarness)).map(buttonName));
  }

  async button(name: string, index = 0): Promise<MatButtonHarness> {
    const buttons = await this.loader.getAllHarnesses(MatButtonHarness);
    const names = await Promise.all(buttons.map(buttonName));
    return buttons.filter((_, position) => names[position] === name)[index];
  }

  async click(name: string, index = 0): Promise<void> {
    await (await this.button(name, index)).click();
  }

  private async control<T extends MatFormFieldControlHarness>(
    label: string,
    index: number,
    type: ComponentHarnessConstructor<T>,
  ): Promise<T> {
    const fields = await this.loader.getAllHarnesses(MatFormFieldHarness.with({ floatingLabelText: label }));
    return (await fields[index].getControl(type))!;
  }
}

async function buttonName(button: MatButtonHarness): Promise<string> {
  const host = await button.host();
  return (await host.getAttribute('aria-label')) ?? (await host.text({ exclude: 'mat-icon' }));
}
