import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';

import { DialogService } from '@core/dialogs/dialog.service';
import { LimitsApi } from '../../data/limits.api';
import { LimitTree } from '../../data/limits.model';
import {
  DATE_PROVIDERS,
  DialogDriver,
  PARAMETERS,
  amount,
  freezeToday,
  node,
  tree,
} from '../../testing/limit-testing';
import { LimitAmountDialog } from './limit-amount-dialog';

/** Узел «окремо на кожного контрагента»: общая сумма и индивидуальная у первого банка. */
const PER_BANK = node({
  id: 3,
  parentId: 1,
  name: 'На один банк',
  perParameterId: 4,
  amounts: [amount({ id: 1, amount: 500 }), amount({ id: 2, amount: 900, memberCode: 'BANK_1' })],
});

function setup(target: LimitTree = tree({ status: 'ACTIVE', validFrom: '2027-01-01' }), item = PER_BANK) {
  const createAmount = vi.fn(() => of({ res: { result: 1, id: 5 } }));
  const close = vi.fn();
  TestBed.configureTestingModule({
    imports: [LimitAmountDialog],
    providers: [
      DATE_PROVIDERS,
      {
        provide: MAT_DIALOG_DATA,
        useValue: { tree: target, node: item, lookups: { parameters: PARAMETERS, currencies: [] } },
      },
      { provide: MatDialogRef, useValue: { close } },
      { provide: DialogService, useValue: {} },
      { provide: LimitsApi, useValue: { createAmount } },
    ],
  });
  return { dialog: new DialogDriver(TestBed.createComponent(LimitAmountDialog)), createAmount, close };
}

describe('LimitAmountDialog', () => {
  beforeEach(freezeToday);
  afterEach(() => vi.useRealTimers());

  it('без суммы и подстави не сохраняет', async () => {
    const { dialog, createAmount } = setup();
    await dialog.click('Зберегти');
    expect(await dialog.errors()).toEqual(['Вкажіть суму', 'Вкажіть номер і дату рішення']);
    expect(createAmount).not.toHaveBeenCalled();
  });

  it('общая сумма: основная, с сегодняшнего дня, всегда учитывается выше', async () => {
    const { dialog, createAmount, close } = setup();
    await dialog.type('Сума, UAH', '1500.25');
    await dialog.type('Підстава', ' Рішення № 2 ');
    expect(await dialog.checkbox('Враховувати в лімітах вище')).toBeNull();

    await dialog.click('Зберегти');

    expect(createAmount).toHaveBeenCalledWith(10, {
      nodeId: 3,
      memberCode: null,
      amount: 1500.25,
      validFrom: '2027-01-15',
      validTo: null,
      countsInParent: true,
      basis: 'Рішення № 2',
    });
    expect(close).toHaveBeenCalledWith(true);
  });

  it('индивидуальная тимчасова: свой период и «не враховувати»', async () => {
    const { dialog, createAmount } = setup();
    expect(await dialog.text()).toContain('Зараз 500,00');
    // Деактивированный контрагент не предлагается
    expect(await dialog.options('Контрагент')).toEqual(['Для кожного — загальна сума', 'Перший банк']);

    await dialog.choose('Контрагент', 'Перший банк');
    expect(await dialog.text()).toContain('Зараз 900,00');
    await dialog.toggle('Враховувати в лімітах вище');
    await dialog.type('Сума, UAH', '0');
    expect(await dialog.text()).toContain('Нуль — заборона');
    await dialog.toggle('Тимчасова — лише на період');
    await dialog.typeDate('По (включно)', '31.01.2027');
    await dialog.type('Підстава', 'Рішення № 3');
    await dialog.click('Зберегти');

    expect(createAmount).toHaveBeenCalledWith(10, {
      nodeId: 3,
      memberCode: 'BANK_1',
      amount: 0,
      validFrom: '2027-01-15',
      validTo: '2027-01-31',
      countsInParent: false,
      basis: 'Рішення № 3',
    });
  });

  it('у тимчасової нужен последний день, и он не раньше начала; сняли отметку — правило ушло', async () => {
    const { dialog } = setup();
    await dialog.type('Сума, UAH', '10');
    await dialog.type('Підстава', 'Рішення');
    await dialog.toggle('Тимчасова — лише на період');

    await dialog.click('Зберегти');
    expect(await dialog.errors()).toEqual(['Вкажіть останній день']);

    await dialog.typeDate('По (включно)', '14.01.2027');
    expect(await dialog.errors()).toEqual(['Не раніше початку']);

    await dialog.toggle('Тимчасова — лише на період');
    expect(await dialog.errors()).toEqual([]);
  });

  it('в действующем дереве задним числом сумму не ввести, в чернетке — можно', async () => {
    const active = setup();
    await active.dialog.typeDate('Діє з', '14.01.2027');
    expect(await active.dialog.errors()).toEqual(['Не раніше сьогоднішньої дати']);

    TestBed.resetTestingModule();
    const draft = setup(tree());
    await draft.dialog.typeDate('Діє з', '14.01.2027');
    expect(await draft.dialog.errors()).toEqual([]);
  });

  it('копейки — не больше двух знаков, отрицательной суммы нет', async () => {
    const { dialog } = setup();
    await dialog.type('Сума, UAH', '1.005');
    expect(await dialog.errors()).toEqual(['Не більше двох знаків після коми']);
    await dialog.type('Сума, UAH', '-1');
    expect(await dialog.errors()).toEqual(['Сума не може бути від’ємною']);
  });

  it('напоминает о редакциях, куда новая сумма сама не попадёт', async () => {
    const editions: LimitTree['editions'] = [
      { id: 11, status: 'DRAFT', validFrom: null, validTo: null },
      { id: 10, status: 'ACTIVE', validFrom: '2027-01-01', validTo: null },
    ];
    const { dialog } = setup(tree({ status: 'ACTIVE', validFrom: '2027-01-01', editions }));
    expect(await dialog.text()).toContain('Є ще редакція «Чернетка»: у ній суму треба змінити окремо.');
  });
});
