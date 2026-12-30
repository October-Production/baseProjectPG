import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';

import { DialogService } from '@core/dialogs/dialog.service';
import { LimitsApi } from '../../data/limits.api';
import { DialogDriver, PARAMETERS, condition, node, tree } from '../../testing/limit-testing';
import { LimitNodeDialog, LimitNodeDialogData } from './limit-node-dialog';

function setup(data: Partial<LimitNodeDialogData> = {}) {
  const saveNode = vi.fn(() => of({ res: { result: 1, id: 77 } }));
  const close = vi.fn();
  const confirmLeave = vi.fn(() => Promise.resolve(false));
  TestBed.configureTestingModule({
    imports: [LimitNodeDialog],
    providers: [
      {
        provide: MAT_DIALOG_DATA,
        useValue: { tree: tree(), lookups: { parameters: PARAMETERS, currencies: [] }, parentId: 1, ...data },
      },
      { provide: MatDialogRef, useValue: { close } },
      { provide: DialogService, useValue: { confirmLeave } },
      { provide: LimitsApi, useValue: { saveNode } },
    ],
  });
  const dialog = new DialogDriver(TestBed.createComponent(LimitNodeDialog));

  /** Новая строка условия с выбранным параметром. */
  const addCondition = async (parameter: string, index: number) => {
    await dialog.click('Додати умову');
    await dialog.choose('Параметр', parameter, index);
  };
  return { dialog, addCondition, saveNode, close, confirmLeave };
}

describe('LimitNodeDialog', () => {
  it('без назви и с пустой строкой условия не сохраняет', async () => {
    const { dialog, saveNode } = setup();
    await dialog.click('Додати умову');
    await dialog.click('Зберегти');

    expect(await dialog.errors()).toEqual(['Вкажіть назву', 'Оберіть параметр']);
    expect(saveNode).not.toHaveBeenCalled();
  });

  it('поля условия и правило для них выбирает вид параметра', async () => {
    const { dialog, addCondition } = setup();
    await dialog.type('Назва', 'Вузол');
    await addCondition('Валюта', 0);
    await addCondition('Строк', 1);
    await addCondition('ISIN', 2);

    expect((await dialog.labels()).slice(2, -2)).toEqual([
      ...['Параметр', 'Підходить', 'Значення'],
      ...['Параметр', 'Від, дн.', 'До (включно), дн.'],
      ...['Параметр', 'Підходить', 'Коди'],
    ]);

    await dialog.click('Зберегти');
    expect(await dialog.errors()).toEqual([
      'Оберіть хоча б одне значення',
      'Вкажіть «від» або «до»',
      'Вкажіть хоча б один код',
    ]);
  });

  it('диапазон: «від» не больше «до», числа целые и помещаются в базу', async () => {
    const { dialog, addCondition } = setup();
    await addCondition('Строк', 0);

    await dialog.type('Від, дн.', '366');
    await dialog.type('До (включно), дн.', '365');
    expect(await dialog.errors()).toEqual(['«Від» більше за «до»']);

    await dialog.type('Від, дн.', '1.5');
    await dialog.type('До (включно), дн.', '3000000000');
    expect(await dialog.errors()).toEqual(['Ціле число', 'Завелике число']);
  });

  it('сохраняет условия всех видов и закрывается с id узла', async () => {
    const { dialog, addCondition, saveNode, close } = setup();
    await dialog.type('Назва', '  Валютні папери ');
    await addCondition('Валюта', 0);
    await dialog.choose('Підходить', 'усі, крім');
    await dialog.choose('Значення', 'Гривня');
    await addCondition('Строк', 1);
    await dialog.type('До (включно), дн.', '365');
    await addCondition('ISIN', 2);
    await dialog.type('Коди', 'ua1, ua2\nua1');

    await dialog.click('Зберегти');

    expect(saveNode).toHaveBeenCalledWith(10, null, {
      parentId: 1,
      name: 'Валютні папери',
      perParameterId: null,
      countsInParent: true,
      comment: null,
      conditions: [
        { parameterId: 1, isExcluded: true, values: ['UAH'], numberFrom: null, numberTo: null },
        { parameterId: 2, isExcluded: false, values: null, numberFrom: null, numberTo: 365 },
        { parameterId: 3, isExcluded: false, values: ['UA1', 'UA2'], numberFrom: null, numberTo: null },
      ],
      version: null,
    });
    expect(close).toHaveBeenCalledWith(77);
  });

  it('на параметр — одно условие: занятый в другой строке не предлагается', async () => {
    const { dialog, addCondition } = setup();
    await addCondition('Валюта', 0);
    await dialog.click('Додати умову');

    expect(await dialog.options('Параметр', 0)).toContain('Валюта');
    expect(await dialog.options('Параметр', 1)).not.toContain('Валюта');
  });

  it('убрали первую строку — вторая остаётся со своими значениями', async () => {
    const { dialog, addCondition } = setup();
    await addCondition('Валюта', 0);
    await addCondition('Строк', 1);
    await dialog.type('Від, дн.', '31');

    await dialog.click('Прибрати умову', 0);

    expect(await (await dialog.select('Параметр')).getValueText()).toBe('Строк');
    expect(await dialog.value('Від, дн.')).toBe('31');
  });

  it('сменили параметр — значения прежнего не переезжают', async () => {
    const { dialog, addCondition, saveNode } = setup();
    await dialog.type('Назва', 'Вузол');
    await addCondition('Валюта', 0);
    await dialog.choose('Підходить', 'усі, крім');
    await dialog.choose('Значення', 'Гривня');

    await dialog.choose('Параметр', 'Контрагент');
    await dialog.click('Зберегти');

    expect(await dialog.errors()).toEqual(['Оберіть хоча б одне значення']);
    expect(await (await dialog.select('Підходить')).getValueText()).toBe('одне з');
    expect(saveNode).not.toHaveBeenCalled();
  });

  it('деактивированное значение видно, только если оно уже стоит в условии', async () => {
    const euro = condition({ values: [{ code: 'EUR', name: 'Євро' }] });
    const { dialog } = setup({ node: node({ id: 2, parentId: 1, conditions: [euro] }) });
    expect(await dialog.options('Значення')).toEqual(['Гривня', 'Долар', 'Євро · не діє']);

    TestBed.resetTestingModule();
    const other = setup();
    await other.addCondition('Валюта', 0);
    expect(await other.dialog.options('Значення')).toEqual(['Гривня', 'Долар']);
  });

  it('«окремо на кожного» — только параметры со значениями; внутрь себя узел не перенести', async () => {
    const { dialog } = setup({ node: tree().nodes[1] });
    expect(await dialog.options('На кого діє сума')).toEqual([
      'Одна сума на весь вузол',
      'Окремо на кожного: Валюта',
      'Окремо на кожного: ISIN',
      'Окремо на кожного: Контрагент',
    ]);
    // Сам узел 2 и вложенный в него 4 не предлагаются
    expect(await dialog.options('Входить до')).toEqual(['Загальний ліміт', 'Валюта']);
  });

  it('корень — общий лимит: он ни во что не входит', async () => {
    const { dialog } = setup({ node: tree().nodes[0] });
    expect(await dialog.labels()).toEqual(['Назва', 'На кого діє сума', 'Коментар']);
    expect(await dialog.checkbox('Враховувати в лімітах вище')).toBeNull();
  });

  it('условие добавили — это изменение: без вопроса окно не закроется', async () => {
    const { dialog, close, confirmLeave } = setup();
    await dialog.click('Додати умову');
    await dialog.click('Скасувати');
    expect(confirmLeave).toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });
});
