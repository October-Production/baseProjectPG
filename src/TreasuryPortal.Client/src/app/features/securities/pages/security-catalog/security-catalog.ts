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
import { FormsModule } from '@angular/forms';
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

import { EmptyState } from '@shared/components/empty-state/empty-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { AmountPipe } from '@shared/pipes/amount.pipe';
import { AppDatePipe } from '@shared/pipes/app-date.pipe';
import { ListController, ListStateService } from '@shared/utils/list-controller';
import { SecuritiesApi } from '../../data/securities.api';
import { Security } from '../../data/securities.model';
import { isTradable } from '../../data/security-utils';

/** Фильтры списка, которые переживают уход в карточку и возвращение. */
@Injectable({ providedIn: 'root' })
export class SecurityCatalogFilters {
  readonly type = signal('');
  readonly tradableOnly = signal(true);
}

/**
 * Довідник цінних паперів: список из внешней системы. Щелчок по строке открывает картку.
 *
 * Типы для фильтра берутся из самих данных — их перечень ведёт внешняя система, а не портал.
 */
@Component({
  selector: 'tp-security-catalog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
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

  protected readonly filters = inject(SecurityCatalogFilters);

  protected readonly columns = [
    'isin',
    'name',
    'type',
    'issuer',
    'currency',
    'nominal',
    'couponRate',
    'maturityDate',
    'status',
  ] as const;

  private readonly securities = rxResource({
    stream: () => this.api.getCatalog(),
    defaultValue: [] as Security[],
  });

  protected readonly isLoading = this.securities.isLoading;
  protected readonly hasError = computed(() => this.securities.error() !== undefined);

  protected readonly types = computed(() =>
    [...new Set(this.rows().map(row => row.type))].sort((a, b) => a.localeCompare(b, 'uk')),
  );

  private readonly paginator = viewChild(MatPaginator);
  private readonly sort = viewChild(MatSort);

  protected readonly list = new ListController<Security>(
    {
      state: inject(ListStateService).get('securities-catalog'),
      searchFields: ['isin', 'name', 'issuer'],
      filter: () => {
        const type = this.filters.type();
        const tradableOnly = this.filters.tradableOnly();
        return row => (!type || row.type === type) && (!tradableOnly || isTradable(row));
      },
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

  /** hasValue() обязателен: у ресурса в состоянии ошибки value() бросает исключение. */
  private rows(): Security[] {
    return this.securities.hasValue() ? this.securities.value() : [];
  }
}
