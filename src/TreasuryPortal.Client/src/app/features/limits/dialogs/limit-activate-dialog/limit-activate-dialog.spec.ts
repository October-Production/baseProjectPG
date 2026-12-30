import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';

import { LimitsApi } from '../../data/limits.api';
import { LimitIssue } from '../../data/limits.model';
import { DATE_PROVIDERS, DialogDriver, freezeToday, tree } from '../../testing/limit-testing';
import { LimitActivateDialog } from './limit-activate-dialog';

const EMPTY: LimitIssue = { level: 'error', nodeId: 1, message: 'Жодна сума не діє' };
const GAP: LimitIssue = { level: 'warning', nodeId: 1, message: 'Немає суми' };

/** С 01.02.2027 у дерева есть суммы, раньше — нет. */
function setup() {
  const getTree = vi.fn((_: number, onDate: string) =>
    of(tree({ issues: onDate < '2027-02-01' ? [EMPTY] : [GAP] })),
  );
  const activateTree = vi.fn(() => of({ res: { result: 1 } }));
  const close = vi.fn();
  TestBed.configureTestingModule({
    imports: [LimitActivateDialog],
    providers: [
      DATE_PROVIDERS,
      { provide: MAT_DIALOG_DATA, useValue: { tree: tree() } },
      { provide: MatDialogRef, useValue: { close } },
      { provide: LimitsApi, useValue: { getTree, activateTree } },
    ],
  });
  const dialog = new DialogDriver(TestBed.createComponent(LimitActivateDialog));
  return { dialog, getTree, activateTree, close };
}

describe('LimitActivateDialog', () => {
  beforeEach(freezeToday);
  afterEach(() => vi.useRealTimers());

  it('проверяет дерево на выбранный день; пока есть ошибки, ввести нельзя', async () => {
    const { dialog, getTree } = setup();
    expect(await (await dialog.button('Ввести в дію')).isDisabled()).toBe(true);
    expect(getTree).toHaveBeenLastCalledWith(10, '2027-01-15');
    expect(await dialog.text()).toContain('Спершу виправте помилки');
    expect(await dialog.text()).toContain('Жодна сума не діє');

    await dialog.typeDate('Діє з', '01.02.2027');

    expect(getTree).toHaveBeenLastCalledWith(10, '2027-02-01');
    expect(await dialog.text()).toContain('Зверніть увагу');
    expect(await (await dialog.button('Ввести в дію')).isDisabled()).toBe(false);
  });

  it('вводит с версией, которую видели в карточке, и отдаёт дату', async () => {
    const { dialog, activateTree, close } = setup();
    await dialog.typeDate('Діє з', '01.02.2027');
    await dialog.click('Ввести в дію');
    expect(activateTree).toHaveBeenCalledWith(10, '2027-02-01', 5);
    expect(close).toHaveBeenCalledWith('2027-02-01');
  });

  it('прошедший день не принимает и на него не проверяет', async () => {
    const { dialog, getTree } = setup();
    await dialog.typeDate('Діє з', '14.01.2027');
    expect(await dialog.errors()).toEqual(['Не раніше сьогоднішньої дати']);
    expect(getTree).not.toHaveBeenCalledWith(10, '2027-01-14');
    expect(await (await dialog.button('Ввести в дію')).isDisabled()).toBe(true);
  });
});
