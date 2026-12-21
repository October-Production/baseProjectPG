import { Component, InjectionToken, inject, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';

import { ListController, ListState, createListState } from './list-controller';
import { searchPredicate } from './search';

interface Row {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
  created?: Date;
}

const ROWS: Row[] = [
  { id: 1, code: 'UAH', name: 'Гривня', isActive: true },
  { id: 2, code: 'USD', name: 'Долар США', isActive: true },
  { id: 12, code: 'RUB', name: 'Рубль', isActive: false },
];

const LIST_STATE = new InjectionToken<ListState>('LIST_STATE');

/** Список, как на экране: таблица с MatSort и пагинатор, связанные с состоянием списка. */
@Component({
  imports: [MatPaginatorModule, MatSortModule, MatTableModule],
  template: `
    <table
      mat-table
      matSort
      [dataSource]="list.datasource"
      [matSortActive]="list.state.sortActive"
      [matSortDirection]="list.state.sortDirection"
      (matSortChange)="list.onSortChange($event)"
    >
      <ng-container matColumnDef="code">
        <th mat-header-cell mat-sort-header *matHeaderCellDef>Код</th>
        <td mat-cell *matCellDef="let row">{{ row.code }}</td>
      </ng-container>
      <tr mat-header-row *matHeaderRowDef="['code']"></tr>
      <tr mat-row *matRowDef="let row; columns: ['code']"></tr>
    </table>
    <mat-paginator
      [pageSize]="list.state.pageSize"
      [pageSizeOptions]="[2, 25]"
      (page)="list.onPage($event)"
    />
  `,
})
class ListHost {
  private readonly paginatorRef = viewChild(MatPaginator);
  private readonly sortRef = viewChild(MatSort);

  readonly list = new ListController<Row>(
    { state: inject(LIST_STATE), searchFields: ['code', 'name'] },
    this.paginatorRef,
    this.sortRef,
  );

  constructor() {
    this.list.rows.set(ROWS);
  }

  get paginator(): MatPaginator {
    return this.paginatorRef()!;
  }
}

async function renderList(state: ListState): Promise<ComponentFixture<ListHost>> {
  TestBed.configureTestingModule({
    imports: [ListHost],
    providers: [{ provide: LIST_STATE, useValue: state }],
  });
  const fixture = TestBed.createComponent(ListHost);
  await fixture.whenStable();
  return fixture;
}

function shownCodes(fixture: ComponentFixture<ListHost>): string[] {
  return [...(fixture.nativeElement as HTMLElement).querySelectorAll('td')].map(
    cell => cell.textContent?.trim() ?? '',
  );
}

function createList(include?: () => (row: Row) => boolean): ListController<Row> {
  return TestBed.runInInjectionContext(
    () =>
      new ListController<Row>(
        { state: createListState(), searchFields: ['code', 'name'], include },
        signal<MatPaginator | undefined>(undefined),
        signal<MatSort | undefined>(undefined),
      ),
  );
}

describe('searchPredicate', () => {
  const matches = searchPredicate<Row>(['code', 'name']);

  it('ищет без учёта регистра в каждом перечисленном поле по отдельности', () => {
    expect(matches(ROWS[1], 'долар')).toBe(true);
    expect(matches(ROWS[1], 'usd')).toBe(true);
    // «D» в конце кода и «Д» в начале названия — разные поля, через границу не склеиваются
    expect(matches(ROWS[1], 'dдол')).toBe(false);
  });

  it('id, «діє» и даты не ищутся — их нет в списке полей', () => {
    expect(matches(ROWS[2], '12')).toBe(false);
    expect(matches(ROWS[0], 'true')).toBe(false);
    expect(matches({ ...ROWS[0], created: new Date(2026, 0, 1) }, '2026')).toBe(false);
  });
});

describe('ListController', () => {
  it('фильтрует стандартным фильтром таблицы: datasource.filter и filterPredicate', () => {
    const list = createList();
    list.rows.set(ROWS);
    list.searchText.set('  Долар ');
    TestBed.tick();

    expect(list.datasource.filter).toBe('долар');
    expect(list.datasource.filteredData.map(row => row.code)).toEqual(['USD']);
    expect(list.filtered().map(row => row.code)).toEqual(['USD']);
    expect(list.count()).toBe(1);
    expect(list.isFiltered()).toBe(true);

    list.searchText.set('');
    TestBed.tick();
    expect(list.count()).toBe(3);
    expect(list.isFiltered()).toBe(false);
  });

  it('include отбирает строки до поиска — так работает «Показати неактивні»', () => {
    const showInactive = signal(false);
    const list = createList(() => {
      const all = showInactive();
      return row => all || row.isActive;
    });
    list.rows.set(ROWS);
    TestBed.tick();
    expect(list.datasource.data.map(row => row.code)).toEqual(['UAH', 'USD']);

    list.searchText.set('руб');
    TestBed.tick();
    expect(list.count()).toBe(0);

    showInactive.set(true);
    TestBed.tick();
    expect(list.filtered().map(row => row.code)).toEqual(['RUB']);
  });

  it('поле поиска — Signal Form над текстом поиска из состояния списка', () => {
    const list = createList();
    list.search().value.set('usd');
    expect(list.searchText()).toBe('usd');
    expect(list.state.searchText()).toBe('usd');
  });

  it('отдаёт таблице копию строк: сортирует она на месте, а массив rows чужой', () => {
    const list = createList();
    const rows = [...ROWS];
    list.rows.set(rows);
    TestBed.tick();
    expect(list.datasource.data).not.toBe(rows);
    expect(list.datasource.data).toEqual(rows);
  });
});

describe('Состояние списка в таблице', () => {
  it('таблица открывается с запомненными сортировкой и размером страницы', async () => {
    const fixture = await renderList(
      createListState({ sortActive: 'code', sortDirection: 'desc', pageSize: 2 }),
    );

    // По коду по убыванию — USD, UAH, RUB; на странице из двух строк — первые две
    expect(shownCodes(fixture)).toEqual(['USD', 'UAH']);
    expect(fixture.componentInstance.paginator.pageSize).toBe(2);
  });

  it('сортировка по заголовку и размер страницы запоминаются в состоянии списка', async () => {
    const state = createListState();
    const fixture = await renderList(state);
    expect(shownCodes(fixture)).toEqual(['UAH', 'USD', 'RUB']);

    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('th[mat-sort-header]')!.click();
    await fixture.whenStable();
    expect(shownCodes(fixture)).toEqual(['RUB', 'UAH', 'USD']);
    expect([state.sortActive, state.sortDirection]).toEqual(['code', 'asc']);

    // Смена размера страницы — то, что делает выпадающий список пагинатора
    fixture.componentInstance.paginator._changePageSize(2);
    await fixture.whenStable();
    expect(state.pageSize).toBe(2);
    expect(shownCodes(fixture)).toEqual(['RUB', 'UAH']);
  });
});
