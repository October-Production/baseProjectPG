import { SelectionModel } from '@angular/cdk/collections';
import { Injectable, Signal, WritableSignal, computed, effect, signal } from '@angular/core';
import { FieldTree, form } from '@angular/forms/signals';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatSort, Sort, SortDirection } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';

import { searchPredicate } from './search';

/**
 * Что список помнит, пока пользователь уходит в карточку и возвращается: текст поиска,
 * сортировку, размер страницы и отмеченные строки. Сортировку и размер страницы таблица
 * и пагинатор берут отсюда своими входами и сюда же возвращают — шаблон в описании ListController.
 */
export interface ListState {
  searchText: WritableSignal<string>;
  sortActive: string;
  sortDirection: SortDirection;
  pageSize: number;
  selected: SelectionModel<string>;
}

/** С чего список начинается, пока пользователь ничего не менял: например, «новые угоды сверху». */
export interface ListDefaults {
  sortActive?: string;
  sortDirection?: SortDirection;
  /** Как MAT_PAGINATOR_DEFAULT_OPTIONS в app.config.ts. */
  pageSize?: number;
}

/**
 * Состояние, которое живёт, пока жив компонент. Для списков без карточек — например, справочник,
 * который правится в окне: уходить с него и возвращаться незачем, запоминать нечего.
 */
export function createListState(defaults: ListDefaults = {}): ListState {
  return {
    searchText: signal(''),
    sortActive: defaults.sortActive ?? '',
    sortDirection: defaults.sortDirection ?? '',
    pageSize: defaults.pageSize ?? 25,
    selected: new SelectionModel<string>(true),
  };
}

/**
 * Хранит состояние списков по имени. Казначей за день десятки раз ходит «список → карточка →
 * список», и каждый раз заново набирать фильтр, сортировку и размер страницы он не должен.
 */
@Injectable({ providedIn: 'root' })
export class ListStateService {
  private readonly states = new Map<string, ListState>();

  /** defaults нужны только при первом заходе: дальше список открывается таким, каким его оставили. */
  get(name: string, defaults?: ListDefaults): ListState {
    let state = this.states.get(name);
    if (!state) {
      state = createListState(defaults);
      this.states.set(name, state);
    }
    return state;
  }

  /** Сбрасывает запомненное — например, после выхода из раздела. */
  reset(name: string): void {
    this.states.delete(name);
  }
}

export interface ListOptions<T> {
  state: ListState;
  /** Идентификатор строки для отметок; нужен, только если строки можно отмечать. */
  key?: (row: T) => string;
  /**
   * Какие строки вообще попадают в таблицу — например, «только действующие». Это не поиск:
   * строка поиска фильтрует уже их, стандартным фильтром таблицы.
   */
  include?: () => (row: T) => boolean;
  /** Поля, по которым ищет строка поиска; даты не ищутся. */
  searchFields: readonly string[];
}

/**
 * Список на MatTableDataSource. Фильтрует, сортирует и режет на страницы сама таблица —
 * стандартными средствами Material: filter с filterPredicate, MatSort и MatPaginator. Здесь только
 * связка с сигналами: строки и текст поиска — сигналы, поле поиска — Signal Form, а итог фильтра
 * для счётчика «Записів» и отметок строк. Создаётся в инициализаторе поля компонента, поэтому
 * его эффекты живут ровно столько, сколько компонент.
 *
 * Применение в компоненте:
 *   private readonly paginator = viewChild(MatPaginator);
 *   private readonly sort = viewChild(MatSort);
 *   protected readonly list = new ListController<Row>(
 *     { state: inject(ListStateService).get('limits'), searchFields: ['code', 'name'] },
 *     this.paginator, this.sort);
 *
 * В шаблоне — стандартные входы и выходы Material, через которые таблица и пагинатор берут
 * сортировку и размер страницы из состояния списка и возвращают их туда:
 *   <input matInput type="search" [formField]="list.search" />
 *   <table mat-table matSort [dataSource]="list.datasource"
 *          [matSortActive]="list.state.sortActive" [matSortDirection]="list.state.sortDirection"
 *          (matSortChange)="list.onSortChange($event)">
 *     …
 *     <tr *matNoDataRow>…</tr>       ← строк нет или поиск ничего не нашёл
 *   </table>
 *   <mat-paginator [pageSize]="list.state.pageSize" (page)="list.onPage($event)" />
 */
export class ListController<T extends object> {
  /** Все строки списка, как пришли с сервера. */
  readonly rows = signal<T[]>([]);

  /** Текст поиска; живёт в состоянии списка, поэтому переживает уход в карточку. */
  readonly searchText: WritableSignal<string>;

  /** Поле поиска — Signal Form над searchText: <input matInput [formField]="list.search" />. */
  readonly search: FieldTree<string>;

  readonly datasource = new MatTableDataSource<T>([]);

  private readonly filteredRows = signal<T[]>([]);

  /** Строки, оставшиеся после фильтра таблицы (её filteredData), — сигналом. */
  readonly filtered: Signal<T[]> = this.filteredRows.asReadonly();

  readonly count = computed(() => this.filtered().length);

  /** Поиск задан: пустая таблица значит «ничего не нашлось», а не «записей нет». */
  readonly isFiltered = computed(() => this.searchText().trim() !== '');

  /** Счётчик правок отметок: по нему пересчитываются computed, читающие SelectionModel. */
  private readonly selectionVersion = signal(0);

  readonly selectedRows = computed(() => {
    this.selectionVersion();
    const key = this.options.key;
    return key ? this.filtered().filter(row => this.state.selected.isSelected(key(row))) : [];
  });

  readonly selectedCount = computed(() => this.selectedRows().length);

  readonly isAllSelected = computed(() => this.count() > 0 && this.selectedCount() === this.count());

  constructor(
    private readonly options: ListOptions<T>,
    paginator: Signal<MatPaginator | undefined>,
    sort: Signal<MatSort | undefined>,
  ) {
    this.searchText = options.state.searchText;
    this.search = form(this.searchText);
    this.datasource.filterPredicate = searchPredicate(options.searchFields);
    this.datasource.sortingDataAccessor = sortValue;

    effect(() => {
      const include = options.include?.();
      // Всегда новый массив: MatTableDataSource сортирует строки на месте, а rows — чужие
      this.datasource.data = include ? this.rows().filter(include) : [...this.rows()];
      this.datasource.filter = this.searchText().trim().toLowerCase();
      // Таблица отфильтровала синхронно, filteredData уже новые
      this.filteredRows.set(this.datasource.filteredData);
    });

    effect(() => {
      this.datasource.paginator = paginator() ?? null;
      this.datasource.sort = sort() ?? null;
    });
  }

  get state(): ListState {
    return this.options.state;
  }

  isSelected(row: T): boolean {
    this.selectionVersion();
    const key = this.options.key;
    return !!key && this.state.selected.isSelected(key(row));
  }

  toggle(row: T, checked: boolean): void {
    const key = this.options.key;
    if (!key) {
      return;
    }
    if (checked) {
      this.state.selected.select(key(row));
    } else {
      this.state.selected.deselect(key(row));
    }
    this.selectionVersion.update(version => version + 1);
  }

  toggleAll(checked: boolean): void {
    const key = this.options.key;
    if (!key) {
      return;
    }
    if (checked) {
      this.state.selected.select(...this.filtered().map(key));
    } else {
      this.state.selected.clear();
    }
    this.selectionVersion.update(version => version + 1);
  }

  clearSelection(): void {
    this.state.selected.clear();
    this.selectionVersion.update(version => version + 1);
  }

  /** (matSortChange) таблицы: запомнить сортировку — [matSortActive] и [matSortDirection] вернут её. */
  onSortChange(sort: Sort): void {
    this.state.sortActive = sort.active;
    this.state.sortDirection = sort.direction;
  }

  /** (page) пагинатора: запомнить размер страницы — [pageSize] вернёт его. */
  onPage(event: PageEvent): void {
    this.state.pageSize = event.pageSize;
  }
}

/**
 * Сортировка: даты по времени, текст без учёта регистра и по украинским правилам,
 * вложенные значения адресуются точкой — как и ключи колонок.
 */
function sortValue(row: object, column: string): string | number {
  let value: unknown = row;
  for (const part of column.split('.')) {
    value = (value as Record<string, unknown> | null | undefined)?.[part];
  }

  if (value == null) {
    return '';
  }
  if (value instanceof Date) {
    return value.getTime();
  }
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }
  return String(value).toLocaleLowerCase('uk');
}
