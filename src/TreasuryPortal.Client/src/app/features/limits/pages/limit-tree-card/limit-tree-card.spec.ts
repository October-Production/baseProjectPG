import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';

import { Auth } from '@core/auth/auth';
import { DialogService } from '@core/dialogs/dialog.service';
import { Realtime } from '@core/realtime/realtime.service';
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
import { LimitTreeCard } from './limit-tree-card';

const STRUCTURE = ['Змінити', 'Додати вкладений вузол'];
const WITH_AMOUNT = [
  node({ id: 1, amounts: [amount({ id: 30 })] }),
  node({ id: 2, parentId: 1, name: 'ALM' }),
];

function setup(item: LimitTree, canWrite = true) {
  const getTree = vi.fn(() => of(item));
  const getLookups = vi.fn(() => of({ parameters: [...PARAMETERS], currencies: [] }));
  const cancelAmount = vi.fn(() => of({ res: { result: 1 } }));
  const signals = new Subject<void>();
  TestBed.configureTestingModule({
    imports: [LimitTreeCard],
    providers: [
      DATE_PROVIDERS,
      provideRouter([]),
      { provide: LimitsApi, useValue: { getTree, getLookups, cancelAmount } },
      { provide: Auth, useValue: { can: () => canWrite } },
      { provide: Realtime, useValue: { onEntity: () => signals } },
      { provide: DialogService, useValue: { confirmDelete: () => Promise.resolve(true) } },
    ],
  });
  const fixture = TestBed.createComponent(LimitTreeCard);
  fixture.componentRef.setInput('id', String(item.id));
  const page = fixture.nativeElement as HTMLElement;
  return { fixture, page, card: new DialogDriver(fixture), getTree, getLookups, cancelAmount, signals };
}

/** Кнопки шапки и панели узла — без стрелок «згорнути» в самом дереве и календаря. */
async function actions(card: DialogDriver): Promise<string[]> {
  const names = await card.buttons();
  return names.filter(name => !/^(Згорнути|Open|До переліку)/.test(name));
}

describe('LimitTreeCard', () => {
  beforeEach(freezeToday);
  afterEach(() => vi.useRealTimers());

  it('чернетка: меняется всё', async () => {
    const { card } = setup(tree({ nodes: WITH_AMOUNT }));
    expect(await actions(card)).toEqual([
      ...['Видалити', 'Налаштування', 'Ввести в дію'],
      ...STRUCTURE,
      ...['Видалити суму', 'Нова сума'],
    ]);
  });

  it('действующая: структура закрыта, суммы — открыты', async () => {
    const { card } = setup(tree({ status: 'ACTIVE', validFrom: '2027-01-01', nodes: WITH_AMOUNT }));
    expect(await actions(card)).toEqual(['Припинити', 'Нова редакція', 'Скасувати суму', 'Нова сума']);
  });

  it('новую редакцию уже готовят — вместо второй чернетки ведёт к первой', async () => {
    const { card } = setup(
      tree({
        status: 'ACTIVE',
        validFrom: '2027-01-01',
        editions: [
          { id: 11, status: 'DRAFT', validFrom: null, validTo: null },
          { id: 10, status: 'ACTIVE', validFrom: '2027-01-01', validTo: null },
        ],
      }),
    );
    expect(await actions(card)).toEqual(['Припинити', 'Відкрити чернетку', 'Нова сума']);
  });

  it('запланированную можно вернуть в чернетки, закрытую — только взять за основу новой', async () => {
    const planned = setup(tree({ status: 'PLANNED', validFrom: '2027-02-01', onDate: '2027-02-01' }));
    expect(await actions(planned.card)).toEqual(['Повернути в чернетку', 'Нова сума']);

    TestBed.resetTestingModule();
    const closed = setup(tree({ status: 'CLOSED', validFrom: '2026-01-01', nodes: WITH_AMOUNT }));
    expect(await actions(closed.card)).toEqual(['Нова редакція']);
  });

  it('за прошлый день суммы только показывает', async () => {
    const { card, page } = setup(
      tree({ status: 'ACTIVE', validFrom: '2027-01-01', onDate: '2027-01-14', nodes: WITH_AMOUNT }),
    );
    expect(await actions(card)).toEqual(['Припинити', 'Нова редакція']);
    expect(page.textContent).toContain('Показано минулий день');
  });

  it('читатель видит дерево без кнопок, списки для окон для него не запрашиваются', async () => {
    const { card, page, getLookups } = setup(tree({ nodes: WITH_AMOUNT }), false);
    expect(await actions(card)).toEqual([]);
    expect(page.textContent).toContain('ALM');
    expect(getLookups).not.toHaveBeenCalled();
  });

  it('выбранный узел остаётся выбранным, когда дерево перечитали по сигналу сервера', async () => {
    const { fixture, page, getTree, signals } = setup(tree());
    await fixture.whenStable();
    [...page.querySelectorAll<HTMLElement>('mat-tree-node')]
      .find(row => row.textContent?.includes('До року'))!
      .click();
    await fixture.whenStable();
    expect(page.querySelector('tp-limit-node-panel h2')?.textContent).toBe('До року');

    signals.next();
    await fixture.whenStable();

    expect(getTree).toHaveBeenCalledTimes(2);
    expect(page.querySelector('tp-limit-node-panel h2')?.textContent).toBe('До року');
  });

  it('в чернетке сумма удаляется после вопроса, причина не нужна', async () => {
    const { card, cancelAmount } = setup(tree({ nodes: WITH_AMOUNT }));
    await card.click('Видалити суму');
    expect(cancelAmount).toHaveBeenCalledWith(10, 30, null);
  });
});
