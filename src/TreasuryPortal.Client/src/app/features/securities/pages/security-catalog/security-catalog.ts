import {
  ChangeDetectionStrategy,
  Component,
  Injectable,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormField, FormRoot, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';

import { nameByCode } from '@core/dictionaries/dictionary.model';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { AmountPipe } from '@shared/pipes/amount.pipe';
import { AppDatePipe } from '@shared/pipes/app-date.pipe';
import { ListController, ListStateService } from '@shared/utils/list-controller';
import { SecuritiesApi } from '../../data/securities.api';
import { Security, SecuritySearch } from '../../data/securities.model';

/** Последний выполненный поиск: переживает уход в карточку и возвращение. */
@Injectable({ providedIn: 'root' })
export class SecurityCatalogFilters {
  readonly search = signal<SecuritySearch>({ type: '', currency: '', activeOnly: true });
}

/** Строка списка: бумага из внешней системы и название её типа из нашего справочника. */
type CatalogRow = Security & { typeName: string };

/**
 * Довідник цінних паперів: поиск во внешней системе. Щелчок по строке открывает картку.
 *
 * Перечни для формы поиска (типы, валюты) и названия типов — из справочников блока в нашей базе
 * (GET api/securities/catalog/lookups). Выбранные коды кнопка «Знайти» отправляет запросом:
 * сервер передаёт их во внешнюю систему, и бумаги отбирает она. Поле «Фільтр» — уже по найденному,
 * в браузере, без запроса.
 *
 * Справочники и бумаги грузятся независимо: не ответила база — поиск без условий всё равно
 * работает, только с кодами вместо названий.
 */
@Component({
  selector: 'tp-security-catalog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormField,
    FormRoot,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatSortModule,
    MatTableModule,
    PageHeader,
    EmptyState,
    AmountPipe,
    AppDatePipe,
  ],
  templateUrl: './security-catalog.html',
  styleUrl: './security-catalog.scss',
})
export class SecurityCatalog {
  private readonly api = inject(SecuritiesApi);
  private readonly router = inject(Router);

  private readonly filters = inject(SecurityCatalogFilters);

  /**
   * Условия поиска — Signal Form, открывается с последнего поиска. Отправка формы (кнопка «Знайти»)
   * делает их найденным: условия уходят запросом, тот же поиск ещё раз — перечитать с той стороны.
   * До «Знайти» запроса нет.
   */
  protected readonly criteria = form(signal<SecuritySearch>({ ...this.filters.search() }), {
    submission: {
      action: async field => {
        this.filters.search.set({ ...field().value() });
      },
    },
  });

  /** В форме есть условия, которых ещё нет в найденном. */
  protected readonly changed = computed(() => {
    const applied = this.filters.search();
    const current = this.criteria().value();
    return (
      applied.type !== current.type ||
      applied.currency !== current.currency ||
      applied.activeOnly !== current.activeOnly
    );
  });

  protected readonly columns = [
    'isin',
    'name',
    'typeName',
    'issuer',
    'currency',
    'nominal',
    'couponRate',
    'maturityDate',
    'status',
  ] as const;

  private readonly securities = rxResource({
    params: () => this.filters.search(),
    stream: ({ params }) => this.api.searchCatalog(params),
    defaultValue: [] as Security[],
  });

  private readonly lookups = rxResource({ stream: () => this.api.getCatalogLookups() });

  /** hasValue() обязателен: у ресурса в состоянии ошибки value() бросает исключение. */
  private readonly lookupValues = computed(() =>
    this.lookups.hasValue() ? this.lookups.value() : undefined,
  );

  protected readonly isLoading = computed(() => this.securities.isLoading() || this.lookups.isLoading());
  protected readonly hasError = computed(() => this.securities.error() !== undefined);

  /** Типы для поиска — весь справочник по названию, вместе с неактивными: бумаги таких типов остались. */
  protected readonly types = computed(() =>
    [...(this.lookupValues()?.securityTypes ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'uk')),
  );

  protected readonly currencies = computed(() => this.lookupValues()?.currencies ?? []);

  private readonly rows = computed<CatalogRow[]>(() => {
    const securities = this.securities.hasValue() ? this.securities.value() : [];
    const types = this.lookupValues()?.securityTypes;
    return securities.map(security => ({ ...security, typeName: nameByCode(types, security.type) }));
  });

  private readonly paginator = viewChild(MatPaginator);
  private readonly sort = viewChild(MatSort);

  protected readonly list = new ListController<CatalogRow>(
    {
      state: inject(ListStateService).get('securities-catalog'),
      searchFields: ['isin', 'name', 'issuer'],
    },
    this.paginator,
    this.sort,
  );

  constructor() {
    effect(() => this.list.rows.set(this.rows()));
  }

  protected open(row: Security): void {
    void this.router.navigate(['/securities/catalog', row.isin]);
  }
}
