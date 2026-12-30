import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';

import { LimitsApi } from '../../data/limits.api';
import { LimitParameter } from '../../data/limits.model';
import { DialogDriver, PARAMETERS } from '../../testing/limit-testing';
import { LimitParameterDialog } from './limit-parameter-dialog';

function setup(item?: LimitParameter) {
  const save = vi.fn(() => of({ res: { result: 1 } }));
  const close = vi.fn();
  TestBed.configureTestingModule({
    imports: [LimitParameterDialog],
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: { item } },
      { provide: MatDialogRef, useValue: { close } },
      {
        provide: LimitsApi,
        useValue: { parameters: { save }, getDictionaries: () => of([{ code: 'currency', name: 'Валюти' }]) },
      },
    ],
  });
  return { dialog: new DialogDriver(TestBed.createComponent(LimitParameterDialog)), save, close };
}

describe('LimitParameterDialog', () => {
  it('свой перечень: нужно хотя бы одно значение, повтор кода не пропускает', async () => {
    const { dialog, save } = setup();
    await dialog.type('Назва', 'Підрозділ');
    await dialog.type('Поле угоди', 'department');
    await dialog.click('Зберегти');
    expect(await dialog.text()).toContain('Додайте хоча б одне значення');

    await dialog.click('Додати значення');
    await dialog.click('Додати значення');
    await dialog.type('Код', 'ALM', 0);
    await dialog.type('Код', 'alm', 1);
    await dialog.click('Зберегти');

    expect(await dialog.errors()).toEqual([
      'Такий код уже є',
      'Вкажіть назву',
      'Такий код уже є',
      'Вкажіть назву',
    ]);
    expect(save).not.toHaveBeenCalled();
  });

  it('сменили вид — спрятанные строки не мешают сохранить и в черновик не попадают', async () => {
    const { dialog, save, close } = setup();
    await dialog.type('Назва', 'Строк');
    await dialog.type('Поле угоди', 'daysToMaturity');
    await dialog.click('Додати значення');

    await dialog.choose('Вид', 'Числовий діапазон');
    await dialog.type('Одиниця', 'дн.');
    await dialog.click('Зберегти');

    expect(save).toHaveBeenCalledWith(undefined, {
      code: 'daysToMaturity',
      name: 'Строк',
      valueType: 'RANGE',
      dictionary: null,
      unit: 'дн.',
      description: null,
      values: [],
      version: null,
    });
    expect(close).toHaveBeenCalledWith(true);
  });

  it('значения из справочника портала здесь не правят', async () => {
    const { dialog, save } = setup();
    await dialog.type('Назва', 'Валюта');
    await dialog.type('Поле угоди', 'currency');
    await dialog.choose('Звідки значення', 'Довідник «Валюти»');
    expect(await dialog.buttons()).not.toContain('Додати значення');

    await dialog.click('Зберегти');
    expect(save).toHaveBeenCalledWith(
      undefined,
      expect.objectContaining({ valueType: 'LIST', dictionary: 'currency', values: [] }),
    );
  });

  it('параметр уже в деревьях: вид и коды заблокированы, но в черновик уходят как были', async () => {
    const item: LimitParameter = { ...PARAMETERS[0], isUsed: true, version: 3 };
    const { dialog, save } = setup(item);
    expect(await (await dialog.select('Вид')).isDisabled()).toBe(true);
    expect(await (await dialog.select('Звідки значення')).isDisabled()).toBe(true);
    // Сохранённое значение не убрать — только снять «Діє»
    expect(await dialog.buttons()).not.toContain('Прибрати');

    await dialog.type('Назва', 'Долар США', 2);
    await dialog.click('Додати значення');
    await dialog.type('Код', 'gbp', 3);
    await dialog.type('Назва', 'Фунт', 4);
    await dialog.click('Зберегти');

    expect(save).toHaveBeenCalledWith(
      item,
      expect.objectContaining({
        code: 'currency',
        valueType: 'LIST',
        values: [
          { code: 'UAH', name: 'Гривня', isActive: true },
          { code: 'USD', name: 'Долар США', isActive: true },
          { code: 'EUR', name: 'Євро', isActive: false },
          { code: 'GBP', name: 'Фунт', isActive: true },
        ],
        version: 3,
      }),
    );
  });
});
